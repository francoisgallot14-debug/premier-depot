// L'interface : cadres, barre de sorts, les deux joysticks dessinés, aides, titre, menu, mort.
// Elle lit l'état du jeu et n'écrit dans la page que quand une valeur affichée change.
import { SOLDAT, SORTS, ORDRE_SORTS, RAISONS } from '../core/data.js';
import { spellStatus, getTarget, targetDistance, faitFace } from '../core/game.js';
import * as icones from './icons.js';

const PAS = 1 / 31;                  // l'interface est relue ~30 fois par seconde de jeu
const QUALITES = [['auto', 'Auto'], ['economie', 'Économie'], ['belle', 'Belle']];
const nb = '\u00a0';                 // espace insécable

/** Crée un élément. `attrs` : attributs ; `html` : contenu. */
function el(tag, cls, attrs, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (html != null) e.innerHTML = html;
  return e;
}
const bouton = (cls, label, html) => el('button', cls, { type: 'button', 'aria-label': label }, html);

/** Colle les nombres à leur unité : « 3 s » ne se coupe pas en fin de ligne. */
const insecable = (t) => t.replace(/(\d) (?=\S)/g, `$1${nb}`);

/** Garde la dernière valeur écrite : n'écrit que si elle change. */
function memo(ecrire) {
  let avant;
  return (v) => { if (v !== avant) { avant = v; ecrire(v); } };
}
const texte = (e) => memo((v) => { e.textContent = v; });
const classe = (e, nom) => memo((v) => { e.classList.toggle(nom, !!v); });

/** Un bouton qui répond au doigt même si d'autres doigts sont posés (l'événement click, lui, ne vient pas toujours). */
function auToucher(b, f) {
  let id = null, fait = -1e9;
  b.addEventListener('pointerdown', (e) => { if (e.button) return; id = e.pointerId; b.classList.add('appui'); });
  const fin = (e, ok) => {
    if (e.pointerId !== id) return;
    id = null;
    b.classList.remove('appui');
    if (!ok) return;
    const r = b.getBoundingClientRect(), m = 14;
    if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) return;
    fait = e.timeStamp;
    f(e);
  };
  b.addEventListener('pointerup', (e) => fin(e, true));
  b.addEventListener('pointercancel', (e) => fin(e, false));
  b.addEventListener('click', (e) => { if (e.timeStamp - fait > 700) f(e); });   // clavier, lecteur d'écran
}

/**
 * @param {HTMLElement} root conteneur vide au-dessus du canvas
 * @param {{
 *   onNextTarget?: () => boolean,
 *   onSpell: (id:string) => {ok:boolean, code?:string, reason?:string},
 *   onPlay?: () => void, onRevive?: () => void, onRestart?: () => void,
 *   onReleaseTarget?: () => void, onPause?: (paused:boolean) => void,
 *   onQuality?: (q:'auto'|'economie'|'belle') => void, quality?: string,
 *   onScreen?: (ecran:'titre'|'jeu'|'menu'|'mort') => void,
 * }} on
 *   onSpell : appelle castSpell et renvoie son résultat.
 *   onScreen : à chaque changement d'écran, y compris 'titre' à la création. Sert à couper le toucher hors du jeu.
 */
export function createUi(root, on = {}) {
  const reduit = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController();
  root.classList.add('ui');
  root.replaceChildren();
  // Après un doigt, le navigateur envoie encore un « click » au même endroit de l'écran. Tout répond déjà au
  // doigt : ce clic-là toucherait ce qui vient d'apparaître dessous (« Jouer » lançait un sort). On le jette.
  let doigt = -1e9;
  const vuDoigt = (e) => { if (e.pointerType === 'touch') doigt = e.timeStamp; };
  addEventListener('pointerup', vuDoigt, { signal: stop.signal, capture: true });
  root.addEventListener('click', (e) => {
    if (e.pointerType === 'touch' || (e.pointerType !== 'mouse' && e.detail > 0 && e.timeStamp - doigt < 700)) { e.stopPropagation(); e.preventDefault(); }
  }, { signal: stop.signal, capture: true });

  const overlay = el('div', 'surcouche', { 'aria-hidden': 'true' });
  const vignette = el('div', 'vignette', { 'aria-hidden': 'true' });
  const jeu = el('div', 'jeu');
  root.append(overlay, vignette, jeu);

  // ───────────────────────── Joysticks ─────────────────────────
  /** cx, cy : où il est dessiné au repos (calculé au redimensionnement). */
  function creeManche(cote) {
    const e = el('div', `manche ${cote}`, { 'aria-hidden': 'true' }, `<div class="manche-base">${icones.mancheBase()}</div><div class="manche-bouton">${icones.mancheBouton(cote === 'droite')}</div>`);
    jeu.append(e);
    return { e, base: e.children[0], bouton: e.children[1], cx: 0, cy: 0 };
  }
  const manches = { gauche: creeManche('gauche'), droite: creeManche('droite') };
  const zone = { gauche: 0, droite: 0, haut: 0, bas: 0 };   // où le pouce prend un joystick (calculé au redimensionnement)

  // ───────────────────────── Cadre du soldat ─────────────────────────
  const cadre = el('div', 'cadre soldat', { role: 'group', 'aria-label': 'Le soldat' }, `
    <div class="portrait">${icones.portraitSoldat()}<i class="feu"></i><b class="insigne">${icones.iconeCombat()}</b></div>
    <div class="corps">
      <div class="jauge pv" role="img"><i class="perte"></i><i class="plein"></i><i class="glace"></i><span class="nombre"></span></div>
      <div class="ligne"><span class="puce absorbe">${icones.iconeEcu()}<b></b></span><span class="puce combat">En combat</span></div>
    </div>`);
  // ───────────────────────── Cadre de la cible ─────────────────────────
  const cible = el('div', 'cadre cible', { role: 'group', 'aria-label': 'La cible' }, `
    <div class="portrait">${icones.portraitLoup()}</div>
    <div class="corps">
      <div class="entete"><span class="nom">Loup</span><span class="puce saigne">${icones.iconeSaignement()}<b></b></span><span class="puce ralenti">${icones.iconeBolas()}<b></b></span></div>
      <div class="jauge pv" role="img"><i class="perte"></i><i class="plein"></i><span class="nombre"></span></div>
      <div class="ligne"><span class="puce portee"></span></div>
    </div>`);
  const lacher = bouton('rond lacher', 'Lâcher la cible', icones.iconeFermer());
  cible.append(lacher);
  const btnMenu = bouton('rond btn-menu', 'Menu', icones.iconeMenu());
  // à droite, sous le pouce : passer au loup suivant
  const echange = bouton('echange', 'Cible suivante', `<span class="medaillon">${icones.medaillonCible()}</span>`);
  jeu.append(cadre, cible, btnMenu, echange);

  const un = (p, s) => p.querySelector(s);
  /** Barre de vie : le vert part d'un coup, la part perdue se vide juste après (transition CSS). */
  function jauge(cadreEl) {
    const j = un(cadreEl, '.jauge'), plein = un(j, '.plein'), perte = un(j, '.perte');
    const nombre = texte(un(j, '.nombre'));
    const label = memo((v) => j.setAttribute('aria-label', v));
    let avant = -1;
    return {
      met(pv, max, sec) {
        const v = Math.ceil(pv - 1e-6);
        nombre(String(v));
        label(`${v} points de vie sur ${max}`);
        const f = Math.round((pv / max) * 1000) / 10;   // au dixième de pour cent
        if (f === avant) return;
        const t = `translateX(${f - 100}%)`;
        if (sec || avant < 0) {                         // nouvelle cible : pas d'effet
          perte.style.transition = plein.style.transition = 'none';
          requestAnimationFrame(() => requestAnimationFrame(() => { perte.style.transition = plein.style.transition = ''; }));
        }
        plein.style.transform = perte.style.transform = t;
        avant = f;
      },
    };
  }
  const pvSoldat = jauge(cadre), pvCible = jauge(cible);
  const glace = un(cadre, '.glace'), portraitH = un(cadre, '.portrait'), portraitC = un(cible, '.portrait');
  const metGlace = memo((v) => { glace.style.transform = `translateX(${v - 100}%)`; });
  const metAbsorbe = texte(un(cadre, '.absorbe b')), aBouclier = classe(cadre, 'a-bouclier');
  const enCombat = classe(cadre, 'en-combat'), pvBas = classe(root, 'pv-bas'), pvMoyen = classe(cadre, 'pv-moyen');
  const cibleVisible = memo((v) => { cible.classList.toggle('visible', v); cible.inert = !v; });
  const cibleMorte = classe(cible, 'morte');
  const malTourne = classe(cible, 'mal-tourne'), aPortee = classe(cible, 'a-portee'), porteeTxt = texte(un(cible, '.portee'));
  const saigne = classe(cible, 'saigne-on'), saigneTxt = texte(un(cible, '.saigne b'));
  const ralenti = classe(cible, 'ralenti-on'), ralentiTxt = texte(un(cible, '.ralenti b'));
  cibleVisible(false);

  // ───────────────────────── Barre de sorts ─────────────────────────
  const barre = el('div', 'barre', { role: 'toolbar', 'aria-label': 'Sorts' });
  const raison = el('div', 'raison', { role: 'status', 'aria-live': 'polite' });
  const sorts = ORDRE_SORTS.map((id, i) => creeSort(id, i));
  barre.append(el('div', 'rail', { 'aria-hidden': 'true' }), ...sorts.map((s) => s.b));
  jeu.append(barre, raison);

  function creeSort(id, i) {
    const s = SORTS[id];
    const b = bouton('sort', s.nom, `
      <span class="onde"></span>
      <span class="medaillon">${icones.medaillonSort(id, false)}<span class="dessin">${icones.motifSort(id)}</span></span>
      <span class="voile"><i class="d"><u></u></i><i class="g"><u></u></i><em></em></span>
      <span class="reste"><i class="d">${icones.demiAnneau()}</i><i class="g">${icones.demiAnneau()}</i></span>
      <span class="eclat"></span>
      <b class="compte"></b><small class="mot"></small>`);
    b.dataset.sort = id;
    b.style.setProperty('--halo', icones.TEINTES[id].halo);
    b.title = s.texte;
    const voile = un(b, '.voile'), reste = un(b, '.reste');
    return {
      id, i, b, nom: s.nom,
      onde: un(b, '.onde'), eclat: un(b, '.eclat'),
      tour: horloge(un(voile, '.d u'), un(voile, '.g u'), un(voile, 'em'), s.recharge),
      duree: s.duree ? horloge(un(reste, '.d svg'), un(reste, '.g svg'), null, s.duree) : null,
      etat: memo((v) => {
        b.dataset.etat = v;
        b.setAttribute('aria-label', `${s.nom}, ${{ pret: 'prêt', actif: 'en cours', recharge: 'en recharge', impossible: 'impossible pour l’instant' }[v]}`);
        b.setAttribute('aria-disabled', String(v === 'impossible' || v === 'recharge'));
      }),
      compte: texte(un(b, '.compte')), fin: classe(b, 'fin'), mot: texte(un(b, '.mot')),
      avantCd: 0,
    };
  }

  /**
   * Horloge circulaire : deux demi-disques qui tournent. L'animation est lancée une fois et avance seule
   * (transform, donc sans repeindre) ; on ne la recale que si elle s'écarte du temps du jeu.
   */
  function horloge(droite, gauche, aiguille, dureeS) {
    const ms = dureeS * 1000, opts = { duration: ms, fill: 'both' };
    const r = (a) => ({ transform: `rotate(${a}deg)` });
    let anims = null, marche = false;
    return {
      /** t : temps écoulé en secondes, ou -1 pour arrêter. */
      suis(t, avance) {
        if (t < 0) { if (anims) { anims.forEach((a) => a.cancel()); anims = null; marche = false; } return; }
        if (!anims) {
          anims = [
            droite.animate([r(0), { ...r(180), offset: 0.5 }, { transform: 'rotate(180deg)', visibility: 'hidden', offset: 0.5 }, { ...r(180), visibility: 'hidden' }], opts),
            gauche.animate([r(0), { ...r(0), offset: 0.5 }, r(180)], opts),
          ];
          if (aiguille) anims.push(aiguille.animate([r(0), r(360)], opts));
          anims.forEach((a) => { a.pause(); a.currentTime = t * 1000; });
          marche = false;
        }
        if (Math.abs(Number(anims[0].currentTime) - t * 1000) > 140) for (const a of anims) a.currentTime = t * 1000;
        if (marche !== avance) { marche = avance; for (const a of anims) if (avance) a.play(); else a.pause(); }
      },
    };
  }

  const joue = (e, images, opts) => { if (!reduit) e.animate(images, opts); };
  let sortDoux = 0;
  /** Un sort demandé (doigt ou clavier) : réaction tout de suite, puis lancement. */
  function pressSpell(quoi) {
    const s = typeof quoi === 'number' ? sorts[quoi] : sorts.find((x) => x.id === quoi);
    if (!s || ecran !== 'jeu') return null;
    const res = on.onSpell?.(s.id) || { ok: false, reason: '' };
    joue(s.b, [{ transform: 'scale(.88)' }, { transform: 'scale(1.05)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    if (res.ok) {
      s.onde.animate([{ opacity: 0.95, transform: 'scale(.92)' }, { opacity: 0, transform: 'scale(1.62)' }], { duration: 420, easing: 'cubic-bezier(.15,.7,.3,1)' });
      cacheRaison();
      aideFaite('sort');
    } else {
      joue(s.b, [0, -6, 6, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 300 });
      s.onde.animate([{ opacity: 0.8, transform: 'scale(1.04)', borderColor: '#ff6a55' }, { opacity: 0, transform: 'scale(1.3)', borderColor: '#ff6a55' }], { duration: 380, easing: 'ease-out' });
      if (res.reason) dit(res.reason);
    }
    force = true;
    return res;
  }

  let raisonAnim = null, raisonFin = 0;
  function dit(t) {
    raison.textContent = t;
    raison.classList.toggle('haut', t === RAISONS.pas_en_face);   // couché, elle cacherait le loup qui est dans son dos
    clearTimeout(raisonFin);
    barre.classList.add('parle');
    raisonAnim?.cancel();
    raisonAnim = raison.animate([
      { opacity: 0, transform: 'translate(-50%, 8px) scale(.94)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.09 },
      { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.82 }, { opacity: 0, transform: 'translate(-50%, -4px) scale(1)' },
    ], { duration: 1500, fill: 'both' });
    raisonFin = setTimeout(cacheRaison, 1500);
  }
  function cacheRaison() {
    clearTimeout(raisonFin);
    raisonAnim?.cancel(); raisonAnim = null;
    raison.textContent = '';
    barre.classList.remove('parle');
  }

  // Toute la bande de la barre répond : entre deux boutons, c'est le plus proche qui part
  const appuis = new Map();
  barre.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (e.cancelable) e.preventDefault();
    let s = sorts.find((x) => x.b.contains(e.target));
    if (!s) s = sorts.reduce((a, x) => (Math.abs(x.cx - e.clientX) < Math.abs(a.cx - e.clientX) ? x : a));
    s.b.classList.add('appui');
    appuis.set(e.pointerId, s.b);
    sortDoux = e.timeStamp;
    pressSpell(s.i);
  });
  const leveSort = (e) => { const b = appuis.get(e.pointerId); if (b) { appuis.delete(e.pointerId); b.classList.remove('appui'); } };
  addEventListener('pointerup', leveSort, { signal: stop.signal });
  addEventListener('pointercancel', leveSort, { signal: stop.signal });
  barre.addEventListener('click', (e) => {               // clavier ou lecteur d'écran
    const s = sorts.find((x) => x.b.contains(e.target));
    if (s && e.timeStamp - sortDoux > 700) pressSpell(s.i);
  });

  auToucher(lacher, () => on.onReleaseTarget?.());
  let echangeT = -1e9;                                   // dès que le doigt se pose : en plein combat, chaque instant compte
  const suivante = (e) => {
    if (ecran !== 'jeu' || e.timeStamp - echangeT < 60) return;
    echangeT = e.timeStamp;
    if (on.onNextTarget?.() === false) dit('Pas d’autre loup');
    joue(echange, [{ transform: 'scale(.86)' }, { transform: 'scale(1.06)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 230, easing: 'ease-out' });
    force = true;
  };
  echange.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.cancelable) e.preventDefault(); suivante(e); });
  echange.addEventListener('click', (e) => { if (e.timeStamp - echangeT > 700) suivante(e); });
  auToucher(btnMenu, () => ouvreMenu());

  // ───────────────────────── Aides de la première fois ─────────────────────────
  const aides = {
    marcher: el('div', 'aide aide-marcher', {}, '<span>Joystick gauche\u00a0: avance, recule, pas de côté</span>'),
    tourner: el('div', 'aide aide-tourner', {}, '<span>Joystick droit\u00a0: tourne et regarde</span>'),
    loup: el('div', 'aide aide-loup', {}, `${icones.iconeMain()}<span>Touche un loup pour l’attaquer</span>`),
    approche: el('div', 'aide aide-approche', {}, '<span>Approche et fais-lui face\u00a0: tu frappes tout seul</span>'),
    sort: el('div', 'aide aide-sort', {}, '<span>Touche un sort pour le lancer</span>'),
  };
  const faites = new Set();          // ne reviennent jamais pendant la session
  let aide = null, marche = 0, vire = 0;
  jeu.append(aides.marcher, aides.tourner, aides.loup, aides.approche);
  barre.append(aides.sort);
  const montre = memo((nom) => {
    for (const k in aides) aides[k].classList.toggle('visible', k === nom);
    manches.gauche.e.classList.toggle('invite', nom === 'marcher');
    manches.droite.e.classList.toggle('invite', nom === 'tourner');
    barre.classList.toggle('invite', nom === 'sort');
  });
  function aideFaite(nom) { faites.add(nom); }
  function choisisAide(state, loup, dist, loupVu) {
    const h = state.hero;
    if (loup) { faites.add('loup'); if (dist <= SOLDAT.portee && faitFace(state)) faites.add('approche'); }
    if (!faites.has('marcher')) aide = 'marcher';
    else if (!faites.has('tourner')) aide = 'tourner';
    else if (!faites.has('loup')) aide = loupVu ? 'loup' : null;
    else if (!faites.has('approche')) aide = loup ? 'approche' : null;
    else aide = !faites.has('sort') && h.inCombat ? 'sort' : null;
    montre(ecran === 'jeu' && h.alive ? aide : null);
  }

  // ───────────────────────── Écrans ─────────────────────────
  const titre = el('section', 'ecran titre', { 'aria-label': 'Petit Soldat' }, `
    <div class="enseigne"><h1><span>Petit</span> <span>Soldat</span></h1>${icones.ornementEpee()}
    <p>Une épée, un bouclier et une forêt pleine de loups.</p></div>`);
  const jouer = bouton('gros jouer', 'Jouer', '<span>Jouer</span>');
  titre.append(jouer);
  let attend = false;
  /** Pendant la préparation : part de 0 à 1, puis null quand on peut jouer. Le bouton se remplit. */
  function chargement(part) {
    attend = part != null;
    jouer.classList.toggle('attend', attend);
    jouer.setAttribute('aria-disabled', String(attend));
    un(jouer, 'span').textContent = attend ? 'Chargement…' : 'Jouer';
    if (attend) jouer.style.setProperty('--part', `${Math.round(part * 100)}%`);
  }

  const mort = el('section', 'ecran mort', { 'aria-label': 'Le soldat est à terre' }, '<h2>Le soldat est à terre</h2><p>La forêt attend. Reprends ton souffle.</p>');
  const relever = bouton('gros', 'Se relever', '<span>Se relever</span>');
  mort.append(relever);

  const menu = el('section', 'ecran menu', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' });
  const planche = el('div', 'planche', {}, '<i class="coin a"></i><i class="coin b"></i><i class="coin c"></i><i class="coin d"></i><h2>Pause</h2>');
  const reprendre = bouton('gros', 'Reprendre', '<span>Reprendre</span>');
  const reglage = el('div', 'reglage', { role: 'radiogroup', 'aria-label': 'Qualité de l’image' }, '<label>Qualité</label><div class="choix"></div>');
  const choix = QUALITES.map(([v, t]) => {
    const b = el('button', '', { type: 'button', role: 'radio' }, t);
    auToucher(b, () => { metQualite(v); on.onQuality?.(v); });
    un(reglage, '.choix').append(b);
    return [v, b];
  });
  const metQualite = memo((q) => { for (const [v, b] of choix) b.setAttribute('aria-checked', String(v === q)); });
  metQualite(on.quality || 'auto');
  const rangee = el('div', 'rangee');
  const plein = bouton('petit', 'Plein écran', `${icones.iconePleinEcran()}<span>Plein écran</span>`);
  const recommencer = bouton('petit', 'Recommencer', '<span>Recommencer</span>');
  rangee.append(plein, recommencer);
  const colonne = el('div', 'colonne');
  colonne.append(reprendre, reglage, rangee);
  const gestes = `Joystick gauche${nb}: avancer, reculer, pas de côté. Joystick droit${nb}: tourner et regarder. En haut de l’écran${nb}: glisse pour regarder autour de toi sans te tourner, pince pour zoomer.`;
  colonne.append(el('p', 'gestes', {}, gestes));       // couché ; debout, ce texte est sous les sorts
  const rappel = el('ul', 'rappel', { 'aria-label': 'Tes sorts' }, ORDRE_SORTS.map((id) => `<li><i>${icones.medaillonSort(id)}</i><span><b>${SORTS[id].nom}</b>${insecable(SORTS[id].texte)}</span></li>`).join('')
    + `<li class="gestes"><span>${gestes}</span></li>`);
  planche.append(colonne, rappel);
  menu.append(planche);
  // voile sombre qui s'ouvre (le soldat se relève, nouvelle partie) et message quand l'image ne peut pas s'afficher
  const voile = el('div', 'rideau', { 'aria-hidden': 'true' });
  const panne = el('section', 'panne', { role: 'alert', hidden: '' }, '<div><h2></h2><p></p></div>');
  const recharger = bouton('gros', 'Recharger', '<span>Recharger</span>');
  panne.firstChild.append(recharger);
  auToucher(recharger, () => location.reload());
  root.append(titre, mort, menu, voile, panne);
  let sortie = 0;
  /** `delai` : secondes avant de proposer « Recharger » (absent : jamais). */
  function message(titreMsg, texteMsg, delai) {
    clearTimeout(sortie);
    recharger.hidden = delai !== 0;
    if (titreMsg && delai > 0) sortie = setTimeout(() => { recharger.hidden = false; }, delai * 1000);
    panne.hidden = !titreMsg;
    un(panne, 'h2').textContent = titreMsg || '';
    un(panne, 'p').textContent = texteMsg || '';
  }

  const docu = document.documentElement;
  const enPlein = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let pleinPossible = false;
  try { pleinPossible = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); } catch { /* cadre isolé */ }
  plein.hidden = !pleinPossible;
  auToucher(plein, () => {
    try {
      const p = enPlein() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
        : (docu.requestFullscreen || docu.webkitRequestFullscreen).call(docu, { navigationUI: 'hide' });
      // couché, c'est plus confortable à deux pouces ; tous les téléphones ne l'acceptent pas
      p?.then?.(() => { try { if (enPlein()) screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch { /* refusé */ } }, () => { plein.hidden = true; });
    } catch { plein.hidden = true; }
  });
  document.addEventListener('fullscreenchange', () => { un(plein, 'span').textContent = enPlein() ? 'Réduire' : 'Plein écran'; }, { signal: stop.signal });

  let sur = 0;
  const pasSur = () => { clearTimeout(sur); sur = 0; recommencer.classList.remove('sur'); un(recommencer, 'span').textContent = 'Recommencer'; };
  auToucher(recommencer, () => {
    if (!sur) {
      recommencer.classList.add('sur');
      un(recommencer, 'span').textContent = `Vraiment${nb}?`;
      sur = setTimeout(pasSur, 2600);
      return;
    }
    pasSur(); va('jeu'); on.onRestart?.();
  });

  // Au clavier : Entrée lance le bouton principal de l'écran, même si rien n'est sélectionné
  let clavier = false;
  addEventListener('pointerdown', () => { clavier = false; }, { signal: stop.signal, capture: true });
  addEventListener('keydown', (e) => {
    clavier = true;
    const but = { titre: jouer, menu: reprendre, mort: relever }[ecran];
    if (!but || e.repeat) return;
    if (e.code === 'Enter' && !root.contains(document.activeElement)) { e.preventDefault(); but.click(); }
    else if (e.code === 'Tab' && !root.contains(document.activeElement)) { e.preventDefault(); but.focus(); }
  }, { signal: stop.signal });

  let ecran = '';
  /** Change d'écran : 'titre' | 'jeu' | 'menu' | 'mort'. */
  function va(nom) {
    if (nom === ecran) return;
    const avant = ecran, pause = nom === 'menu', pauseAvant = avant === 'menu';
    ecran = nom;
    root.dataset.ecran = nom;
    for (const [n, e] of [['titre', titre], ['mort', mort], ['menu', menu]]) e.inert = n !== nom;
    jeu.inert = nom !== 'jeu';
    if (nom !== 'jeu') { cacheRaison(); repos(); for (const s of sorts) s.b.classList.remove('appui'); appuis.clear(); }
    if (nom === 'titre' || nom === 'mort') montre(null);
    if (nom !== 'menu') pasSur();
    // le clavier arrive sur le bon bouton ; en jeu, plus rien n'est sélectionné
    const but = clavier && { titre: jouer, menu: reprendre, mort: relever }[nom];
    if (but) setTimeout(() => but.focus({ preventScroll: true }), nom === 'mort' ? 500 : 60);
    else document.activeElement?.blur?.();
    force = true;
    if (pause !== pauseAvant) on.onPause?.(pause);
    on.onScreen?.(nom);
  }
  const ouvreMenu = () => { if (ecran === 'jeu') va('menu'); };
  const fermeMenu = () => { if (ecran === 'menu') va('jeu'); };
  auToucher(jouer, () => { if (ecran === 'titre' && !attend) { va('jeu'); on.onPlay?.(); } });
  auToucher(relever, () => { if (ecran === 'mort') { va('jeu'); on.onRevive?.(); } });
  auToucher(reprendre, fermeMenu);
  menu.addEventListener('pointerup', (e) => { if (e.target === menu) fermeMenu(); });

  // ───────────────────────── Géométrie (lue seulement au redimensionnement) ─────────────────────────
  function mesure() {
    const W = root.clientWidth, H = root.clientHeight, debout = H >= W;
    root.classList.toggle('debout', debout);       // d'abord la mise en page, ensuite les mesures
    repos();
    for (const m of Object.values(manches)) { const r = m.e.getBoundingClientRect(); m.cx = r.left + r.width / 2; m.cy = r.top + r.height / 2; }
    zone.gauche = W * (debout ? 0.5 : 0.44); zone.droite = W * (debout ? 0.5 : 0.56);
    zone.haut = H * (debout ? 0.55 : 0.34);
    zone.bas = debout ? barre.getBoundingClientRect().top : H;
    for (const s of sorts) { const r = s.b.getBoundingClientRect(); s.cx = r.left + r.width / 2; }
  }
  function repos(seul) {
    for (const m of seul ? [seul] : Object.values(manches)) {
      m.e.classList.remove('tenu');
      m.base.style.transform = m.bouton.style.transform = '';
    }
  }
  const ro = new ResizeObserver(mesure);
  ro.observe(root);
  // téléphone retourné tête-bêche : même taille, mais l'encoche change de côté
  addEventListener('orientationchange', () => setTimeout(mesure, 250), { signal: stop.signal });

  const stick = {
    /** Le doigt posé ici prend-il un joystick, et lequel ? À la souris, seulement sur le joystick lui-même. */
    zone(x, y, type) {
      if (ecran !== 'jeu') return null;
      if (type === 'mouse') return Object.keys(manches).find((c) => Math.hypot(x - manches[c].cx, y - manches[c].cy) < 70) || null;
      if (y < zone.haut || y > zone.bas) return null;
      return x <= zone.gauche ? 'gauche' : x >= zone.droite ? 'droite' : null;
    },
    /** Dessine un joystick (à brancher sur onStick de createTouch). */
    draw(cote, p) {
      const m = manches[cote];
      if (!p.active) { repos(m); return; }
      m.e.classList.add('tenu');
      const dx = p.x - p.x0, dy = p.y - p.y0, d = Math.hypot(dx, dy), k = d > 56 ? 56 / d : 1;
      m.base.style.transform = `translate(${p.x0 - m.cx}px,${p.y0 - m.cy}px)`;
      m.bouton.style.transform = `translate(${p.x0 - m.cx + dx * k}px,${p.y0 - m.cy + dy * k}px)`;
    },
  };

  // ───────────────────────── À chaque image ─────────────────────────
  let force = true, vu = -1, tAvant = -1, immobile = 0;
  let hpAvant = null, absAvant = 0, cibleId = null, cibleHp = 0, adieu = 0, metres = 0;

  /**
   * À appeler à chaque image, après update() du jeu.
   * @param {object} state @param {{move?: {x:number,y:number}, look?: {x:number,y:number}, wolfSeen?: boolean}} [extra]
   *   move, look : joysticks gauche et droit (pour les deux premières aides)
   *   wolfSeen : un loup proche est à l'écran (pour l'aide « touche un loup »)
   */
  function update(state, extra) {
    // le jeu avance-t-il ? sinon les horloges s'arrêtent aussi
    immobile = state.time === tAvant ? immobile + 1 : 0;
    const dt = Math.max(0, state.time - tAvant);
    tAvant = state.time;
    const avance = immobile < 2;
    if (extra?.move && ecran === 'jeu') {
      if (Math.hypot(extra.move.x, extra.move.y) > 0.3) marche += Math.min(dt, 0.1);
      if (marche > 0.7) aideFaite('marcher');
      if (extra.look && Math.hypot(extra.look.x, extra.look.y) > 0.3) vire += Math.min(dt, 0.1);
      if (vire > 0.5) aideFaite('tourner');
    }
    if (!force && avance && Math.abs(state.time - vu) < PAS) return;
    if (!force && !avance && immobile > 3) return;
    force = false;
    vu = state.time;

    const h = state.hero;
    // soldat
    pvSoldat.met(h.hp, h.maxHp, false);
    const part = h.hp / h.maxHp;
    pvMoyen(part < 0.55);
    pvBas(h.alive && part < 0.3);
    enCombat(h.inCombat);
    const abs = h.shield ? h.shield.amount : 0;
    if (h.shield) { metGlace(Math.round((abs / h.shield.max) * 1000) / 10); metAbsorbe(String(Math.ceil(abs))); }
    aBouclier(!!h.shield);
    if (hpAvant != null && h.hp < hpAvant - 0.5) {
      vignette.animate([{ opacity: 0.85 }, { opacity: part < 0.3 ? 0.55 : 0 }], { duration: 420, easing: 'ease-out' });
      joue(portraitH, [0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260 });
    } else if (abs && abs < absAvant - 0.5) {
      glace.animate([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 260 });
    }
    hpAvant = h.hp; absAvant = abs;

    // cible
    const loup = getTarget(state), d = targetDistance(state);
    if (loup) {
      const neuf = loup.id !== cibleId;
      if (neuf) { cibleId = loup.id; cibleHp = loup.hp; if (!reduit) portraitC.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }
      cibleMorte(false);
      cibleVisible(true);
      adieu = 0;
      pvCible.met(loup.hp, loup.maxHp, neuf);
      if (loup.hp < cibleHp - 0.5) joue(portraitC, [0, 3, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 200 });
      cibleHp = loup.hp;
      const pres = d <= SOLDAT.portee, ok = pres && faitFace(state);
      aPortee(ok); malTourne(pres && !ok);
      if (Math.abs(d - metres) > 0.6) metres = d;       // le chiffre ne tremble pas entre deux valeurs
      porteeTxt(ok ? 'À portée' : pres ? 'Pas en face' : `Trop loin · ${Math.round(metres)}${nb}m`);
      saigne(!!loup.bleed);
      if (loup.bleed) saigneTxt(`${Math.ceil(loup.bleed.t)}${nb}s`);
      ralenti(!!loup.slow);
      if (loup.slow) ralentiTxt(`${Math.ceil(loup.slow.t)}${nb}s`);
    } else if (cibleId != null) {
      // la cible vient de mourir : on laisse voir la barre vide un instant
      const w = state.wolves.find((x) => x.id === cibleId);
      if (w && w.mode === 'dead' && w.deadT < 0.9 && h.alive) {
        if (!adieu) { adieu = 1; pvCible.met(0, w.maxHp, false); cibleMorte(true); saigne(false); ralenti(false); aPortee(false); malTourne(false); porteeTxt('Vaincu'); }
      } else { cibleId = null; adieu = 0; cibleVisible(false); }
    }

    // sorts
    for (const s of sorts) {
      const st = spellStatus(state, s.id);
      const actif = st.activeMax > 0 && st.active > 0;
      const etat = actif ? 'actif' : st.cd > 0 ? 'recharge' : st.usable ? 'pret' : 'impossible';
      s.etat(etat);
      s.tour.suis(etat === 'recharge' ? st.cdMax - st.cd : -1, avance);
      s.duree?.suis(actif ? st.activeMax - st.active : -1, avance);
      s.compte(actif && st.activeMax ? String(Math.ceil(st.active)) : etat !== 'recharge' ? '' : st.cd >= 1 ? String(Math.ceil(st.cd)) : `0,${Math.max(1, Math.min(9, Math.ceil(st.cd * 10)))}`);
      s.fin(etat === 'recharge' && st.cd < 1);
      s.mot(s.id === 'charge' && etat === 'impossible' ? (st.code === 'trop_pres' || st.code === 'trop_loin' ? RAISONS[st.code] : '') : '');
      if (s.avantCd > 0 && st.cd <= 0) {
        s.eclat.animate([{ opacity: 1, transform: 'scale(.6)' }, { opacity: 0.9, transform: 'scale(1)', offset: 0.35 }, { opacity: 0, transform: 'scale(1.32)' }], { duration: 520, easing: 'ease-out' });
        joue(s.b, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
      }
      s.avantCd = st.cd;
    }

    choisisAide(state, loup, d, extra?.wolfSeen !== false);
    if (ecran === 'jeu' && !h.alive && h.deadT > 1.3) va('mort');
    else if (ecran === 'mort' && h.alive) va('jeu');
  }

  va('titre');
  mesure();

  return {
    update,
    /** Lance un sort comme si on touchait son bouton (index 0-4 ou nom). */
    pressSpell,
    /** Joysticks : `stick.zone` et `stick.draw` se branchent sur createTouch. */
    stick,
    /** Une aide a servi, elle ne reviendra pas : 'marcher' | 'tourner' | 'loup' | 'approche' | 'sort'. */
    helpDone: aideFaite,
    /** Petite phrase au-dessus de la barre. */
    say: dit,
    openMenu: ouvreMenu, closeMenu: fermeMenu,
    toggleMenu() { if (ecran === 'menu') fermeMenu(); else ouvreMenu(); },
    /** Préparation du jeu : part de 0 à 1, puis null. */
    loading: chargement,
    /** Message qui recouvre tout (image perdue, téléphone trop ancien) ; message(null) l'enlève. 3e valeur : secondes avant le bouton « Recharger ». */
    message,
    /** Rideau sombre qui s'ouvre, pour cacher un changement de lieu. */
    curtain() { voile.animate([{ opacity: 1 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 750, easing: 'ease-out' }); },
    showTitle: () => va('titre'),
    play: () => va('jeu'),
    setQuality: metQualite,
    /** 'titre' | 'jeu' | 'menu' | 'mort' */
    get screen() { return ecran; },
    get paused() { return ecran === 'menu'; },
    /** Couche vide sous l'interface, au-dessus de la 3D (nombres de dégâts…). */
    overlay,
    layout: zone,
    dispose() { stop.abort(); ro.disconnect(); clearTimeout(sortie); clearTimeout(raisonFin); clearTimeout(sur); root.replaceChildren(); root.classList.remove('ui'); },
  };
}
