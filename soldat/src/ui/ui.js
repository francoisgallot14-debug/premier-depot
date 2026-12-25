// L'interface : cadres, barre de sorts, joysticks dessinés, quêtes suivies, boussole, bouton d'action, écrans.
// Elle lit l'état du jeu et n'écrit dans la page que quand une valeur affichée change.
// Elle ne connaît aucune règle : tout vient de src/core (voir REGLES).
import * as coeur from '../core/index.js';
import * as quetes from '../core/quetes.js';
import * as gens from '../core/dialogues.js';
import * as icones from './icons.js';
import { nb, propre, el, bouton, un, memo, texte, classe, auToucher, poseMatieres, createTiroir, createCarnet, createPause } from './menu.js';
import { createAnnonces } from './annonces.js';
import { createBoussole, createCarte } from './carte.js';
import { createJournal, butOuvert } from './journal.js';
import { createTalents } from './talents.js';
import { createDialogue } from './dialogue.js';

const PAS = 1 / 31;                  // l'interface est relue ~30 fois par seconde de jeu
const PAS_LENT = 0.2;                // quêtes suivies et bouton d'action : cinq fois par seconde suffisent
/** Tout ce que l'interface demande aux règles : les vraies fonctions, sous leur vrai nom. `on.regles` peut en remplacer (démonstrations, essais). */
const REGLES = { ...coeur, ...quetes, ...gens };
const { RAISONS } = coeur;

// L'icône du bouton d'action selon ce qu'on a devant soi
const ACTIONS = { pnj: 'parler', coffre: 'ouvrir', objet: 'ramasser', butin: 'butin', passage: 'passer', veilleuse: 'rallumer', point: 'activer' };
// Les effets montrés à côté des barres de vie, les plus importants d'abord
const ORDRE_EFFETS = ['etourdi', 'racine', 'gele', 'mur', 'ralenti', 'marque', 'poison', 'brule', 'saigne'];

/**
 * @param {HTMLElement} root conteneur vide au-dessus du canvas
 * @param {{
 *   regles?: object,                     voir REGLES
 *   onSpell: (id:string) => {ok:boolean, code?:string, reason?:string},
 *   onNextTarget?: () => boolean, onReleaseTarget?: () => void,
 *   onInteract?: (quoi) => any,          remplace interagit(state) du cœur ; doit renvoyer la même chose
 *   onZone?: (id) => any,                derrière le rideau, juste après changeZone : refaire la 3D (peut être async)
 *   onSac?: () => void,                  « Sac » dans le tiroir : ouvrir la fiche
 *   onPlay?, onRevive?, onRestart?, onTitre?: () => void, onCopie?: () => string,
 *   onTalents?: () => void,              talents ou voie validés : c'est le moment d'enregistrer
 *   onChapitre?: () => void,             l'écran de fin de chapitre est refermé
 *   onPause?: (paused:boolean) => void,
 *   onQuality?: (q:'auto'|'economie'|'belle') => void, quality?: string,
 *   onScreen?: (ecran:string) => void,
 *   portraitPnj?: (id) => string|Promise<string>|null,   image d'un personnage (vignettes.portrait)
 *   vignette?: (objet) => string|Promise<string>|null,   image d'un objet (vignettes.objet)
 *   titre?: boolean,                     false : l'écran titre est fait ailleurs
 * }} on
 *   onSpell : appelle castSpell et renvoie son résultat.
 *   onScreen : à chaque changement d'écran, y compris 'titre' à la création. Sert à couper le toucher hors du jeu.
 */
export function createUi(root, on = {}) {
  const R = { ...REGLES, ...on.regles };
  const reduit = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController();
  root.classList.add('ui');
  root.replaceChildren();
  poseMatieres(root);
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
  const joue = (e, images, opts) => { if (!reduit) e.animate(images, opts); };
  const secoue = (e, x, duration) => joue(e, [0, -x, x, -x / 2, 0].map((v) => ({ transform: `translateX(${v}px)` })), { duration });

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
  const cadre = el('div', 'cadre soldat', { role: 'group', 'aria-label': 'Ton personnage' }, `
    <div class="portrait"><span class="peint">${icones.portraitSoldat()}</span><i class="feu"></i><b class="grade"></b><b class="insigne">${icones.iconeCombat()}</b></div>
    <div class="corps">
      <div class="jauge pv" role="img"><i class="perte"></i><i class="plein"></i><i class="glace"></i><span class="nombre"></span></div>
      <div class="jauge-xp" role="img"><i></i></div>
      <div class="ligne"><span class="puce absorbe">${icones.iconeEcu()}<b></b></span></div>
    </div><b class="gain"></b>`);
  // ───────────────────────── Cadre de la cible ─────────────────────────
  const cible = el('div', 'cadre cible', { role: 'group', 'aria-label': 'La cible' }, `
    <div class="portrait"><span class="peint"></span><b class="grade"></b><b class="rang"></b></div>
    <div class="corps">
      <div class="entete"><span class="nom"></span></div>
      <div class="jauge pv" role="img"><i class="perte"></i><i class="plein"></i><span class="nombre"></span></div>
      <div class="ligne"><span class="puce danger"></span><span class="puce portee"></span></div>
    </div>`);
  const lacher = bouton('rond lacher', 'Lâcher la cible', icones.iconeFermer());
  cible.append(lacher);
  // à droite, sous le pouce : passer à l'ennemi suivant
  const echange = bouton('echange', 'Cible suivante', `<span class="medaillon">${icones.medaillonCible()}</span>`);
  const tiroir = createTiroir(ouvrePage);
  jeu.append(cadre, cible, tiroir.tiroir, tiroir.bouton, echange);
  // un doigt posé ailleurs referme le tiroir
  addEventListener('pointerdown', (e) => { if (tiroir.ouvert && !tiroir.tiroir.contains(e.target) && !tiroir.bouton.contains(e.target)) tiroir.bascule(false); }, { signal: stop.signal, capture: true });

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
  /** Les petits ronds des effets en cours (4 au plus), avec le temps qui reste. */
  function rangeeEffets(ligne) {
    const places = Array.from({ length: 4 }, () => {
      const e = el('span', 'effet', {}, '<i></i><b></b>');
      ligne.append(e);
      const dessin = un(e, 'i');
      return {
        type: memo((v) => {
          e.classList.toggle('la', !!v);
          if (!v) return;
          dessin.innerHTML = icones.iconeEffet(v);
          e.classList.toggle('bon', !!icones.EFFETS[v]?.bon);
          e.setAttribute('aria-label', (icones.EFFETS[v] || icones.EFFETS.autre).nom);
        }),
        temps: texte(un(e, 'b')),
      };
    });
    let i = 0;
    const pose = (type, t) => { if (i < places.length) { places[i].type(type); places[i].temps(t > 0 && t < 100 ? String(Math.ceil(t)) : ''); i++; } };
    return (qui, plus, plusT) => {
      i = 0;
      const ef = qui?.effets;
      if (plus) pose(plus, plusT);
      if (ef) for (const type of ORDRE_EFFETS) if (ef[type]) pose(type, ef[type].t);
      while (i < places.length) places[i++].type('');
    };
  }
  const pvSoldat = jauge(cadre), pvCible = jauge(cible);
  const effetsSoldat = rangeeEffets(un(cadre, '.ligne')), effetsCible = rangeeEffets(un(cible, '.ligne'));
  const glace = un(cadre, '.glace'), portraitH = un(cadre, '.portrait'), portraitC = un(cible, '.portrait');
  const metGlace = memo((v) => { glace.style.transform = `translateX(${v - 100}%)`; });
  const metAbsorbe = texte(un(cadre, '.absorbe b')), aBouclier = classe(cadre, 'a-bouclier');
  let photo = '';
  const classeH = memo((c) => { if (c && !photo) un(cadre, '.peint').innerHTML = icones.portraitClasse(c); });
  const enCombat = classe(cadre, 'en-combat'), pvBas = classe(root, 'pv-bas'), pvMoyen = classe(cadre, 'pv-moyen');
  // niveau et expérience
  const barreXp = un(cadre, '.jauge-xp'), remplitXp = un(barreXp, 'i'), gain = un(cadre, '.gain');
  const metNiveau = memo((v) => { const g = un(cadre, '.grade'); g.textContent = v || ''; g.hidden = !v; barreXp.hidden = !v; });
  const metXp = memo((v) => { remplitXp.style.transform = `translateX(${v / 10 - 100}%)`; });
  const labelXp = memo((v) => barreXp.setAttribute('aria-label', v));
  // cible
  const cibleVisible = memo((v) => { cible.classList.toggle('visible', v); jeu.classList.toggle('avec-cible', v); cible.inert = !v; });
  const cibleMorte = classe(cible, 'morte');
  const malTourne = classe(cible, 'mal-tourne'), aPortee = classe(cible, 'a-portee'), porteeTxt = texte(un(cible, '.portee')), dangerTxt = texte(un(cible, '.danger'));
  const nomCible = texte(un(cible, '.nom')), gradeCible = memo((v) => { const g = un(cible, '.grade'); g.textContent = v || ''; g.hidden = !v; });
  const teinteCible = memo((v) => { cible.dataset.ecart = v; });
  const rangCible = memo((v) => {
    cible.dataset.rang = v;
    un(cible, '.rang').innerHTML = v === 'elite' ? icones.icone('elite') : v === 'chef' ? icones.icone('chef') : '';
  });
  const especeCible = memo((v) => { un(cible, '.peint').innerHTML = icones.portraitMob(v); });
  cibleVisible(false);

  // ───────────────────────── Boussole, quêtes suivies, bouton d'action ─────────────────────────
  const boussole = createBoussole();
  const suivi = el('div', 'suivi', {}, `<div class="suivi-liste">${'<p class="suivi-quete"><i></i><b></b><small></small></p>'.repeat(3)}</div>`);
  const suiviTete = bouton('suivi-tete', 'Replier les quêtes', `${icones.flamme('doree')}<b></b>`);   // seul ce petit bouton prend le doigt
  suivi.prepend(suiviTete);
  const lignesSuivi = [...suivi.querySelectorAll('.suivi-quete')].map((e) => ({
    la: classe(e, 'la'), prete: memo((v) => { e.classList.toggle('prete', !!v); un(e, 'i').innerHTML = v ? icones.flamme('bleue') : ''; }),
    titre: texte(un(e, 'b')), but: texte(un(e, 'small')), e,
  }));
  const nombreSuivi = texte(un(suivi, '.suivi-tete b')), suiviVisible = classe(suivi, 'la'), suiviPlie = classe(suivi, 'plie');
  let plie = false;
  auToucher(suiviTete, () => { plie = !plie; suiviPlie(plie); suiviTete.setAttribute('aria-expanded', String(!plie)); });

  const action = bouton('action', 'Agir', `<span class="medaillon">${icones.medaillonAction()}</span><i></i><small></small>`);
  const actionDessin = memo((v) => { un(action, 'i').innerHTML = icones.icone(v); });
  const actionMot = texte(un(action, 'small')), actionLabel = memo((v) => action.setAttribute('aria-label', v));
  const actionVisible = memo((v) => { action.classList.toggle('la', v); action.inert = !v; });
  let devant = null, actionNeuve = true;
  auToucher(action, agit);
  /** Le bouton d'action (ou la touche E) : parler ouvre le dialogue, le reste est fait par les règles. */
  function agit() {
    if (ecran !== 'jeu' || !devant || !dernier) return;
    actionNeuve = false;
    action.classList.remove('invite');
    joue(action, [{ transform: 'scale(.9)' }, { transform: 'scale(1.06)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
    const { type, id } = devant;
    if (type === 'passage' && porteOuverte(id)) { voyage(id); return; }
    const ecoute = type === 'pnj' && !!R.attendParole(dernier, id);     // une quête nous envoyait l'écouter
    const res = on.onInteract ? on.onInteract(devant) : R.interagit(dernier);
    if (res?.dialogue) parle({ ...res.dialogue, ecoute });
    else if (res && res.ok === false && res.reason) dit(res.reason);
    lentT = -1;
  }
  /** La porte laisse-t-elle passer ? (sinon, interagit() du cœur dit pourquoi) */
  function porteOuverte(vers) {
    const p = R.ZONES[dernier.zone].passages.find((x) => x.vers === vers);
    return !!p && !dernier.hero.inCombat && (!p.veilleuse || dernier.veilleuses.includes(p.veilleuse));
  }
  /** Passe dans une autre zone derrière le rideau : d'abord les règles, puis la 3D. */
  function voyage(vers) {
    const z = R.ZONES[vers];
    return change({ ...z, allumee: dernier.veilleuses.includes(vers) }, () => { if (on.onInteract) on.onInteract(devant); else R.interagit(dernier); return on.onZone?.(vers); });
  }
  async function change(z, pendant) {
    va('zone');
    await annonces.ouvreRideau(z, pendant);
    if (ecran === 'zone') va('jeu');
  }
  jeu.append(boussole.e, suivi, action);
  actionVisible(false);

  // ───────────────────────── Barre de sorts ─────────────────────────
  const barre = el('div', 'barre', { role: 'toolbar', 'aria-label': 'Sorts' });
  const raison = el('div', 'raison', { role: 'status', 'aria-live': 'polite' });
  const incante = el('div', 'incante', { role: 'status' }, '<span class="incante-fond"><i></i></span><b></b>');
  const rail = el('div', 'rail', { 'aria-hidden': 'true' });
  let sorts = [], cleBarre = '', partieBarre = null;
  jeu.append(barre, raison, incante);

  /** Refait la barre quand la classe, la voie ou le niveau change. Une partie qu'on reprend ne fait pas briller les sorts déjà connus. */
  function refaitBarre(state) {
    const h = state.hero, cle = `${h.classe}/${h.spe}/${h.niveau}/${h.sorts.length}`;
    if (state === partieBarre && cle === cleBarre) return;
    const places = R.barreSorts(state), memes = sorts.length === places.length && places.every((p, i) => p.id === sorts[i].id), brille = state === partieBarre;
    partieBarre = state; cleBarre = cle;
    if (!memes) {
      sorts = places.map(creeSort);
      barre.replaceChildren(rail, ...sorts.map((s) => s.b), aides.sort);
      requestAnimationFrame(mesure);
    }
    places.forEach((p, i) => { if (p.id) sorts[i].appris(p.appris, brille); });
    pause.sorts(places.filter((p) => p.appris).map((p) => ({ id: p.id, nom: R.SORTS[p.id].nom, texte: R.SORTS[p.id].texte })));
  }

  function creeSort(place, i) {
    const { id, niveau } = place;
    if (!id) {                                           // la signature viendra avec la voie choisie
      const b = bouton('sort ferme', `Sort signature, niveau ${niveau}`, `<span class="douille">${icones.douille()}</span><b class="plus-tard">${niveau}</b>`);
      return { id: null, i, b, nom: '', niveau, connu: false };
    }
    const s = R.SORTS[id];
    const b = bouton('sort', s.nom, `
      <span class="douille">${icones.douille()}</span><b class="plus-tard">${niveau}</b>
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
    let su = null;
    const sort = {
      id, i, b, nom: s.nom, niveau, connu: false, porteeMin: s.porteeMin,
      onde: un(b, '.onde'), eclat: un(b, '.eclat'),
      tour: horloge(un(voile, '.d u'), un(voile, '.g u'), un(voile, 'em')),
      duree: horloge(un(reste, '.d svg'), un(reste, '.g svg'), null),
      etat: memo((v) => {
        b.dataset.etat = v;
        b.setAttribute('aria-label', `${s.nom}, ${{ pret: 'prêt', actif: 'en cours', recharge: 'en recharge', impossible: 'impossible pour l’instant', ferme: `à apprendre au niveau ${niveau}` }[v]}`);
        b.setAttribute('aria-disabled', String(v === 'impossible' || v === 'recharge' || v === 'ferme'));
      }),
      compte: texte(un(b, '.compte')), fin: classe(b, 'fin'), mot: texte(un(b, '.mot')),
      avantCd: 0,
      appris(v, brille) {
        if (v === su) return;
        su = sort.connu = v;
        b.classList.toggle('ferme', !v);
        if (!v) { sort.etat('ferme'); sort.tour.suis(-1); sort.duree.suis(-1); sort.compte(''); sort.mot(''); }
        else if (brille) {                               // on vient de l'apprendre : il se forge sous les yeux
          b.classList.add('forge');
          setTimeout(() => b.classList.remove('forge'), 1500);
        }
      },
    };
    return sort;
  }

  /**
   * Horloge circulaire : deux demi-disques qui tournent. L'animation est lancée une fois et avance seule
   * (transform, donc sans repeindre) ; on ne la recale que si elle s'écarte du temps du jeu.
   */
  function horloge(droite, gauche, aiguille) {
    const r = (a) => ({ transform: `rotate(${a}deg)` });
    let anims = null, marche = false, dureeS = 0;
    const arrete = () => { if (anims) { for (const a of anims) a.cancel(); anims = null; marche = false; } };
    return {
      /** t : temps écoulé en secondes, ou -1 pour arrêter. `duree` : le tour complet, en secondes (un talent peut la changer). */
      suis(t, avance, duree) {
        if (t < 0) { arrete(); return; }
        if (duree !== dureeS) { arrete(); dureeS = duree; }
        if (!anims) {
          const opts = { duration: dureeS * 1000, fill: 'both' };
          anims = [
            droite.animate([r(0), { ...r(180), offset: 0.5 }, { transform: 'rotate(180deg)', visibility: 'hidden', offset: 0.5 }, { ...r(180), visibility: 'hidden' }], opts),
            gauche.animate([r(0), { ...r(0), offset: 0.5 }, r(180)], opts),
          ];
          if (aiguille) anims.push(aiguille.animate([r(0), r(360)], opts));
          for (const a of anims) { a.pause(); a.currentTime = t * 1000; }
          marche = false;
        }
        if (Math.abs(Number(anims[0].currentTime) - t * 1000) > 140) for (const a of anims) a.currentTime = t * 1000;
        if (marche !== avance) { marche = avance; for (const a of anims) if (avance) a.play(); else a.pause(); }
      },
    };
  }

  let sortDoux = 0;
  /** Un sort demandé (doigt ou clavier) : réaction tout de suite, puis lancement. */
  function pressSpell(quoi) {
    const s = typeof quoi === 'number' ? sorts[quoi] : sorts.find((x) => x.id === quoi);
    if (!s || ecran !== 'jeu') return null;
    if (!s.connu) {
      secoue(s.b, 4, 260);
      dit(s.id ? `${s.nom}${nb}: au niveau ${s.niveau}` : `Ton sort signature viendra au niveau ${s.niveau}`);
      return { ok: false, code: 'pas_appris', reason: '' };
    }
    const res = on.onSpell?.(s.id) || { ok: false, reason: '' };
    joue(s.b, [{ transform: 'scale(.88)' }, { transform: 'scale(1.05)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    if (res.ok) {
      s.onde.animate([{ opacity: 0.95, transform: 'scale(.92)' }, { opacity: 0, transform: 'scale(1.62)' }], { duration: 420, easing: 'cubic-bezier(.15,.7,.3,1)' });
      cacheRaison();
      aideFaite('sort');
    } else {
      secoue(s.b, 6, 300);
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
    const duree = Math.max(1500, 700 + t.length * 42);
    raisonAnim = raison.animate([
      { opacity: 0, transform: 'translate(-50%, 8px) scale(.94)' }, { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.09 },
      { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.82 }, { opacity: 0, transform: 'translate(-50%, -4px) scale(1)' },
    ], { duration: duree, fill: 'both' });
    raisonFin = setTimeout(cacheRaison, duree);
  }
  function cacheRaison() {
    clearTimeout(raisonFin);
    raisonAnim?.cancel(); raisonAnim = null;
    raison.textContent = '';
    barre.classList.remove('parle');
  }

  // La barre d'incantation, au-dessus des sorts
  const incanteVisible = classe(incante, 'la'), incanteNom = texte(un(incante, 'b')), incantePlein = un(incante, 'i');
  const incanteTeinte = memo((id) => { if (id) incante.style.setProperty('--halo', icones.TEINTES[id]?.halo || '#ffe08a'); });
  const metIncante = memo((v) => { incantePlein.style.transform = `translateX(${v - 100}%)`; });
  function montreIncantation(c) {
    incanteVisible(!!c);
    if (!c) return;
    incanteNom(R.SORTS[c.id]?.nom || '');
    incanteTeinte(c.id);
    metIncante(Math.min(100, Math.round((c.t / c.dur) * 200) / 2));
  }

  // Toute la bande de la barre répond : entre deux boutons, c'est le plus proche qui part
  const appuis = new Map();
  barre.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (e.cancelable) e.preventDefault();
    let s = sorts.find((x) => x.b.contains(e.target));
    if (!s && sorts.length) s = sorts.reduce((a, x) => (Math.abs(x.cx - e.clientX) < Math.abs(a.cx - e.clientX) ? x : a));
    if (!s) return;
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
    if (on.onNextTarget?.() === false) dit('Personne d’autre à viser');
    joue(echange, [{ transform: 'scale(.86)' }, { transform: 'scale(1.06)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 230, easing: 'ease-out' });
    force = true;
  };
  echange.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.cancelable) e.preventDefault(); suivante(e); });
  echange.addEventListener('click', (e) => { if (e.timeStamp - echangeT > 700) suivante(e); });

  // ───────────────────────── Aides de la première fois ─────────────────────────
  const aides = {
    marcher: el('div', 'aide aide-marcher', {}, `<span>Joystick gauche${nb}: avance, recule, pas de côté</span>`),
    tourner: el('div', 'aide aide-tourner', {}, `<span>Joystick droit${nb}: tourne et regarde</span>`),
    loup: el('div', 'aide aide-loup', {}, `${icones.iconeMain()}<span>Touche un ennemi pour le viser</span>`),
    approche: el('div', 'aide aide-approche', {}, `<span>Approche et fais-lui face${nb}: tu frappes tout seul</span>`),
    sort: el('div', 'aide aide-sort', {}, '<span>Touche un sort pour le lancer</span>'),
  };
  const faites = new Set();          // ne reviennent jamais pendant la session
  let aide = null, marche = 0, vire = 0;
  jeu.append(aides.marcher, aides.tourner, aides.loup, aides.approche);
  const montre = memo((nom) => {
    for (const k in aides) aides[k].classList.toggle('visible', k === nom);
    jeu.classList.toggle('avec-aide', !!nom && nom !== 'sort');
    manches.gauche.e.classList.toggle('invite', nom === 'marcher');
    manches.droite.e.classList.toggle('invite', nom === 'tourner');
    barre.classList.toggle('invite', nom === 'sort');
  });
  function aideFaite(nom) { faites.add(nom); }
  function choisisAide(state, loup, dist, loupVu, portee) {
    const h = state.hero;
    if (loup) { faites.add('loup'); if (dist <= portee && R.faitFace(state)) faites.add('approche'); }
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

  const mort = el('section', 'ecran mort', { 'aria-label': 'Tu es à terre' }, '<h2>Tu es à terre</h2><p>Le refuge n’est jamais loin. Reprends ton souffle.</p>');
  const relever = bouton('gros', 'Se relever', '<span>Se relever</span>');
  mort.append(relever);

  const pause = createPause({
    quality: on.quality, onQuality: on.onQuality, signal: stop.signal, onReprend: () => fermeMenu(),
    onRestart: on.onRestart && (() => { va('jeu'); on.onRestart(); }), onTitre: on.onTitre, onCopie: on.onCopie,
  });

  // Le carnet : journal, carte, talents
  const outils = { regles: R, on, dit: (t) => annonces.petite({ titre: t }), reduit };
  const journal = createJournal({ ...outils, surCarte: (quete) => carnet.ouvre('carte', dernier, quete), surSuit: () => { lentT = -1; } });
  const carte = createCarte(outils), talents = createTalents(outils);
  const carnet = createCarnet({ pages: [journal, carte, talents], onFerme: () => va('jeu') });
  /** Un choix du tiroir. */
  function ouvrePage(id, quoi) {
    if (id === 'pause') ouvreMenu();
    else if (id === 'sac') { if (ecran === 'jeu') { tiroir.pastille('sac', false); on.onSac?.(); } }
    else if (ecran === 'carnet' && carnet.page === id && quoi === undefined) va('jeu');      // la même touche ouvre et referme
    else if ((ecran === 'jeu' || ecran === 'carnet') && dernier) { va('carnet'); carnet.ouvre(id, dernier, quoi); }
  }

  let chapitre = false;               // la fin d'un chapitre attend que la conversation soit finie
  const dialogue = createDialogue({ ...outils, dit, surFini: () => {
    if (ecran === 'dialogue') va('jeu');
    lentT = -1; force = true;
    if (chapitre) finitChapitre();
  } });
  function parle(quoi) {
    if (!dernier) return;
    va('dialogue');
    dialogue.ouvre(dernier, quoi);
  }
  /** Une page trouvée, une inscription : on la lit, sauf si ce n'est pas le moment (les pages restent dans le journal). */
  function lis(e, state) {
    if (!e.texte) return;
    if (e.veilleuse) { annonces.grande({ sous: e.texte, duree: 9000, rang: 3.5 }); return; }     // le grand moment : on lit sans rien lâcher
    if ((ecran === 'jeu' || ecran === 'dialogue') && !state.hero.inCombat) { va('dialogue'); dialogue.lit(e); }
    else if (e.page) annonces.petite({ sur: 'Page trouvée', titre: e.titre, dessin: icones.icone('lire') });
  }
  /** Une page de récit : { sur, titre, lignes, bouton, theme, feux } (voir annonces.js). */
  async function raconte(o) {
    va('fin');
    await annonces.montreFin(o);
    if (ecran === 'fin') va('jeu');
  }
  async function finitChapitre() {
    chapitre = false;
    const f = R.FIN_CHAPITRE;
    await raconte({ sur: f.sousTitre, titre: f.titre, lignes: f.texte });
    on.onChapitre?.();
  }

  // voile sombre qui s'ouvre (le soldat se relève, nouvelle partie) et message quand l'image ne peut pas s'afficher
  const voile = el('div', 'rideau', { 'aria-hidden': 'true' });
  const panne = el('section', 'panne', { role: 'alert', hidden: '' }, '<div><h2></h2><p></p></div>');
  const recharger = bouton('gros', 'Recharger', '<span>Recharger</span>');
  panne.firstChild.append(recharger);
  auToucher(recharger, () => location.reload());
  const annonces = createAnnonces({ regles: R, reduit });
  jeu.append(annonces.e, annonces.lueur);
  if (on.titre !== false) root.append(titre);
  root.append(mort, dialogue.e, carnet.e, pause.e, annonces.rideau, annonces.fin, voile, panne);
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

  // Au clavier : Entrée lance le bouton principal de l'écran, même si rien n'est sélectionné
  const principal = () => ({ titre: jouer, menu: pause.reprendre, mort: relever, carnet: carnet.fermer, dialogue: dialogue.principal }[ecran]);
  let clavier = false;
  addEventListener('pointerdown', () => { clavier = false; }, { signal: stop.signal, capture: true });
  addEventListener('keydown', (e) => {
    clavier = true;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const but = principal();
    if (!but || !root.contains(but)) return;
    if (e.code === 'Enter' && !root.contains(document.activeElement)) { e.preventDefault(); but.click(); }
    else if (e.code === 'Tab' && !root.contains(document.activeElement)) { e.preventDefault(); but.focus(); }
  }, { signal: stop.signal });

  /**
   * Les écrans : 'titre' 'jeu' 'menu' (pause) 'mort' 'carnet' 'dialogue' 'zone' (rideau) 'fin' (de chapitre)
   * 'autre' (un écran fait ailleurs : fiche, création…).
   */
  const ECRANS = { titre, mort, menu: pause.e, carnet: carnet.e, dialogue: dialogue.e, zone: annonces.rideau, fin: annonces.fin };
  /** Écrans pendant lesquels le monde s'arrête. En parlant, il continue : un coup reçu referme le dialogue. */
  const ARRETE = new Set(['menu', 'carnet', 'zone', 'fin', 'autre']);
  let ecran = '';
  function va(nom) {
    if (nom === ecran) return;
    const avant = ecran, etaitArrete = ARRETE.has(avant);
    ecran = nom;
    root.dataset.ecran = nom;
    for (const n in ECRANS) ECRANS[n].inert = n !== nom;
    jeu.inert = nom !== 'jeu';
    if (nom !== 'jeu') { cacheRaison(); repos(); tiroir.bascule(false); for (const s of sorts) s.b.classList.remove('appui'); appuis.clear(); }
    if (nom === 'titre' || nom === 'mort') montre(null);
    if (nom !== 'menu') pause.pasSur();
    if (avant === 'carnet') carnet.quitte();
    annonces.gele(nom !== 'jeu' && nom !== 'zone');
    // le clavier arrive sur le bon bouton ; en jeu, plus rien n'est sélectionné
    const but = clavier && principal();
    if (but) setTimeout(() => but.focus({ preventScroll: true }), nom === 'mort' ? 500 : 60);
    else document.activeElement?.blur?.();
    force = true; lentT = -1;
    if (ARRETE.has(nom) !== etaitArrete) on.onPause?.(ARRETE.has(nom));
    on.onScreen?.(nom);
  }
  const ouvreMenu = () => { if (ecran === 'jeu' || ecran === 'dialogue') va('menu'); };
  const fermeMenu = () => { if (ecran === 'menu') va('jeu'); };
  auToucher(jouer, () => { if (ecran === 'titre' && !attend) { va('jeu'); on.onPlay?.(); } });
  auToucher(relever, () => { if (ecran === 'mort') { va('jeu'); on.onRevive?.(); } });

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
    if (ecran === 'carnet') carnet.rafraichit(dernier);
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
  let force = true, vu = -1, tAvant = -1, immobile = 0, lentT = -1, dernier = null;
  let hpAvant = null, absAvant = 0, cibleId = null, cibleHp = 0, adieu = 0, metres = 0;
  let objectif = null, aRendre = false, refuge = null, combatAvant = false;

  /** Cinq fois par seconde : les quêtes suivies, ce qu'on peut faire ici, les pastilles. */
  function relisLent(state) {
    const q = R.suivi(state), n = Math.min(3, q.length), pas = n ? null : R.prochainPas(state);
    objectif = n ? q[0].ou : pas;
    aRendre = n > 0 && q[0].prete;
    refuge = R.ZONES[state.zone].refuge;
    suiviVisible(n > 0 || !!pas);
    nombreSuivi(n ? String(n) : '');
    for (let i = 0; i < 3; i++) {
      const l = lignesSuivi[i], s = q[i];
      l.la(i < n || (!i && !!pas));
      if (s) {
        const b = s.prete ? null : butOuvert(s);
        l.prete(s.prete);
        l.titre(s.titre);
        l.but(b ? (b.n > 1 ? `${b.texte}  ${b.compte}/${b.n}` : b.texte) : `Retourne voir ${s.rend}`);
      } else if (!i && pas) { l.prete(false); l.titre(pas.titre); l.but(`Va voir ${pas.nom}`); }
    }
    devant = ecran === 'jeu' && state.hero.alive ? R.interactionProche(state) : null;
    actionVisible(!!devant);
    if (devant) {
      actionDessin(devant.action === 'Lire' ? 'lire' : ACTIONS[devant.type] || 'activer');
      actionMot(devant.action || 'Agir');
      actionLabel(devant.nom ? `${devant.action}, ${devant.nom}` : devant.action);
      action.classList.toggle('invite', actionNeuve);
    }
    const h = state.hero, neuf = h.points > 0 || (h.niveau >= R.PROGRESSION.niveauSpe && !h.spe);
    tiroir.pastille('talents', neuf);
    carnet.pastille('talents', neuf);
  }

  /**
   * À appeler à chaque image, après update() du jeu.
   * @param {object} state @param {{move?: {x:number,y:number}, look?: {x:number,y:number}, wolfSeen?: boolean, yaw?: number}} [extra]
   *   move, look : joysticks gauche et droit (pour les deux premières aides)
   *   wolfSeen : un ennemi proche est à l'écran (pour l'aide « touche un ennemi »)
   *   yaw : direction où regarde la caméra, pour la boussole (sinon, celle du personnage)
   */
  function update(state, extra) {
    dernier = state;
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
    refaitBarre(state);
    if (lentT < 0 || Math.abs(state.time - lentT) >= PAS_LENT) { lentT = state.time; relisLent(state); }

    // soldat
    pvSoldat.met(h.hp, h.maxHp, false);
    const part = h.hp / h.maxHp;
    pvMoyen(part < 0.55);
    pvBas(h.alive && part < 0.3);
    enCombat(h.inCombat);
    metNiveau(h.niveau);
    classeH(h.classe);
    if (h.niveau) {
      metXp(h.xpMax ? Math.round((h.xp / h.xpMax) * 1000) : 1000);
      labelXp(h.xpMax ? `Niveau ${h.niveau}, ${h.xp} points d’expérience sur ${h.xpMax}` : `Niveau ${h.niveau}, le plus haut`);
    }
    const abs = h.shield ? h.shield.amount : 0;
    if (h.shield) { metGlace(Math.round((abs / h.shield.max) * 1000) / 10); metAbsorbe(String(Math.ceil(abs))); }
    aBouclier(!!h.shield);
    effetsSoldat(h, h.mur ? 'mur' : '', h.mur?.t);
    if (hpAvant != null && h.hp < hpAvant - 0.5) {
      vignette.animate([{ opacity: 0.85 }, { opacity: part < 0.3 ? 0.55 : 0 }], { duration: 420, easing: 'ease-out' });
      secoue(portraitH, 4, 260);
      if (ecran === 'dialogue') dialogue.ferme();        // on nous attaque : la conversation attendra
    } else if (abs && abs < absAvant - 0.5) {
      glace.animate([{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: 260 });
    }
    hpAvant = h.hp; absAvant = abs;
    montreIncantation(h.incante);
    boussole.met(extra?.yaw ?? h.yaw, h.x, h.z, objectif, refuge, aRendre);
    if (h.inCombat !== combatAvant) { combatAvant = h.inCombat; annonces.combat(h.inCombat); }

    // cible
    const portee = R.porteeAuto(h), mobs = state.mobs;
    const loup = R.getTarget(state), d = R.targetDistance(state);
    if (loup) {
      const neuf = loup.id !== cibleId;
      if (neuf) {
        cibleId = loup.id; cibleHp = loup.hp;
        especeCible(loup.espece);
        nomCible(loup.nom);
        rangCible(loup.rang);
        joue(portraitC, [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      }
      gradeCible(loup.niveau);
      teinteCible(R.couleurNiveau(state, loup));
      cibleMorte(false);
      cibleVisible(true);
      adieu = 0;
      pvCible.met(loup.hp, loup.maxHp, neuf);
      if (loup.hp < cibleHp - 0.5) secoue(portraitC, 3, 200);
      cibleHp = loup.hp;
      const pres = d <= portee, ok = pres && R.faitFace(state);
      aPortee(ok); malTourne(pres && !ok);
      if (Math.abs(d - metres) > 0.6) metres = d;       // le chiffre ne tremble pas entre deux valeurs
      porteeTxt(ok ? 'À portée' : pres ? 'Pas en face' : `Trop loin · ${Math.round(metres)}${nb}m`);
      dangerTxt(loup.technique?.def?.nom || '');           // l'attaque qu'il prépare : le sol la dessine, son nom est ici
      effetsCible(loup);
    } else if (cibleId != null) {
      // la cible vient de mourir : on laisse voir la barre vide un instant
      let w = null;
      for (let i = 0; i < mobs.length; i++) if (mobs[i].id === cibleId) w = mobs[i];
      if (w && w.mode === 'dead' && w.deadT < 0.9 && h.alive) {
        if (!adieu) { adieu = 1; pvCible.met(0, w.maxHp, false); cibleMorte(true); effetsCible(null); aPortee(false); malTourne(false); porteeTxt('Vaincu'); dangerTxt(''); }
      } else { cibleId = null; adieu = 0; cibleVisible(false); }
    }

    // sorts
    for (const s of sorts) {
      if (!s.connu) continue;
      const st = R.spellStatus(state, s.id);
      const actif = st.activeMax > 0 && st.active > 0;
      const etat = actif ? 'actif' : st.cd > 0 ? 'recharge' : st.usable ? 'pret' : 'impossible';
      s.etat(etat);
      s.tour.suis(etat === 'recharge' ? st.cdMax - st.cd : -1, avance, st.cdMax);
      s.duree.suis(actif ? st.activeMax - st.active : -1, avance, st.activeMax);
      s.compte(actif ? String(Math.ceil(st.active)) : etat !== 'recharge' ? '' : st.cd >= 1 ? String(Math.ceil(st.cd)) : `0,${Math.max(1, Math.min(9, Math.ceil(st.cd * 10)))}`);
      s.fin(etat === 'recharge' && st.cd < 1);
      s.mot(s.porteeMin && etat === 'impossible' ? (st.code === 'trop_pres' || st.code === 'trop_loin' ? RAISONS[st.code] : '') : '');
      if (s.avantCd > 0 && st.cd <= 0) {
        s.eclat.animate([{ opacity: 1, transform: 'scale(.6)' }, { opacity: 0.9, transform: 'scale(1)', offset: 0.35 }, { opacity: 0, transform: 'scale(1.32)' }], { duration: 520, easing: 'ease-out' });
        joue(s.b, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
      }
      s.avantCd = st.cd;
    }

    choisisAide(state, loup, d, extra?.wolfSeen !== false, portee);
    if ((ecran === 'jeu' || ecran === 'dialogue') && !h.alive && h.deadT > 1.3) va('mort');
    else if (ecran === 'mort' && h.alive) va('jeu');
  }

  // ───────────────────────── Ce qui arrive dans le monde ─────────────────────────
  let gainTotal = 0, gainFin = 0;
  function onEvent(e, state) {
    switch (e.type) {
      case 'xp': {                                       // les petits gains rapprochés s'additionnent
        gainTotal += e.amount;
        gain.textContent = `+${gainTotal}`;
        gain.getAnimations().forEach((a) => a.cancel());
        gain.animate([{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none', offset: 0.12 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'translateX(4px)' }], { duration: 1700 });
        clearTimeout(gainFin);
        gainFin = setTimeout(() => { gainTotal = 0; }, 1300);
        break;
      }
      case 'niveau':
        cadre.classList.remove('monte'); void cadre.offsetWidth; cadre.classList.add('monte');
        break;
      case 'quete_avance': case 'quete_prise': case 'quete_prete': case 'quete_rendue': case 'quete_abandonnee': {
        lentT = -1; force = true;
        if (e.objets?.length) tiroir.pastille('sac', true);
        const i = e.type === 'quete_avance' ? R.suivi(state).findIndex((q) => q.id === e.id) : -1;
        if (i >= 0 && i < 3) joue(lignesSuivi[i].e, [{ filter: 'brightness(1.8)', transform: 'translateX(5px)' }, { filter: 'none', transform: 'none' }], { duration: 520, easing: 'ease-out' });
        break;
      }
      case 'lecture': lis(e, state); break;
      case 'chapitre': chapitre = true; if (ecran !== 'dialogue') finitChapitre(); break;
      case 'loot_take': case 'coffre_ouvert': tiroir.pastille('sac', true); break;
      default:
    }
    annonces.evenement(e, state);
  }

  va('titre');
  mesure();

  return {
    update,
    /** À appeler pour chaque événement du jeu : annonces, quêtes, expérience, pastilles. */
    onEvent,
    /** Lance un sort comme si on touchait son bouton (index 0-5 ou nom). */
    pressSpell,
    /** Le bouton d'action (touche E). */
    interact: agit,
    /** Joysticks : `stick.zone` et `stick.draw` se branchent sur createTouch. */
    stick,
    /** Une aide a servi, elle ne reviendra pas : 'marcher' | 'tourner' | 'loup' | 'approche' | 'sort'. */
    helpDone: aideFaite,
    /** Petite phrase au-dessus de la barre. */
    say: dit,
    openMenu: ouvreMenu, closeMenu: fermeMenu,
    /** Échap ou bouton retour : ferme ce qui est ouvert, sinon ouvre la pause. */
    toggleMenu() {
      if (ecran === 'menu') fermeMenu();
      else if (ecran === 'carnet') va('jeu');
      else if (ecran === 'dialogue') dialogue.ferme();
      else if (tiroir.ouvert) tiroir.bascule(false);
      else ouvreMenu();
    },
    /** Ouvre une page : 'journal' | 'carte' | 'talents' | 'sac' | 'pause'. */
    openPage: ouvrePage,
    /** Ouvre la conversation : ce que renvoie dialogue(state, pnj) du cœur. */
    talk: parle,
    /** Point rouge dans le tiroir : pastille('sac', true). */
    badge: (id, oui) => tiroir.pastille(id, oui),
    /** Image du personnage dans son cadre (vignettes.portrait) ; sans argument, le dessin de sa classe. */
    portrait(url) { photo = url || ''; classeH(''); if (photo) un(cadre, '.peint').innerHTML = `${icones.cadreVide()}<img alt="" src="${propre(photo)}">`; },
    /** Annonces à la main : annonces.grande({ sur, titre, sous, dessin }), annonces.petite({ sur, titre, dessin }). */
    annonces,
    /** Change de zone derrière un rideau qui porte son nom ; `pendant` (peut être async) fait le travail. Renvoie une promesse. */
    changeZone: change,
    /** Page de récit : { sur, titre, lignes:[…], bouton, theme, feux }. La promesse finit quand le joueur continue. La fin du chapitre s'ouvre toute seule. */
    story: raconte,
    /** Un écran fait ailleurs prend la place (true), ou la rend au jeu (false). */
    other: (oui) => va(oui ? 'autre' : 'jeu'),
    /** Préparation du jeu : part de 0 à 1, puis null. */
    loading: chargement,
    /** Message qui recouvre tout (image perdue, téléphone trop ancien) ; message(null) l'enlève. 3e valeur : secondes avant le bouton « Recharger ». */
    message,
    /** Rideau sombre qui s'ouvre, pour cacher un changement de lieu. */
    curtain() { voile.animate([{ opacity: 1 }, { opacity: 1, offset: 0.15 }, { opacity: 0 }], { duration: 750, easing: 'ease-out' }); },
    showTitle: () => va('titre'),
    play: () => va('jeu'),
    setQuality: pause.metQualite,
    get screen() { return ecran; },
    /** Le monde doit-il s'arrêter ? (pause, carnet, rideau, écran fait ailleurs ; pas pendant un dialogue) */
    get paused() { return ARRETE.has(ecran); },
    /** Couche vide sous l'interface, au-dessus de la 3D (nombres de dégâts…). */
    overlay,
    layout: zone,
    dispose() {
      stop.abort(); ro.disconnect(); annonces.dispose();
      for (const t of [sortie, raisonFin, gainFin]) clearTimeout(t);
      root.replaceChildren(); root.classList.remove('ui');
    },
  };
}
