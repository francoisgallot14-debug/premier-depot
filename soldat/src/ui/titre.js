// L'écran titre : le registre du Guet, où dorment jusqu'à quatre personnages.
// En bas du fichier : les petits outils partagés par les trois écrans du personnage (titre, création, fiche).
import { ornementEpee } from './icons.js';
import { filtreFantomes, veille } from './fantomes.js';
import { poseMatieres, resteABas } from './menu.js';
import { CLASSES } from '../core/classes.js';
import { GRADES } from '../core/grades.js';
import { ZONES } from '../core/zones.js';

/**
 * @param {HTMLElement} root l'écran s'y ajoute (caché jusqu'à ouvre())
 * @param {{
 *   parties: () => Array<{ id, perso, classe, niveau, zone, date, equipement?, grade? }|null>,   4 places ; zone : id ou nom ; date : millisecondes
 *   portrait: (perso, equipement) => Promise<string>,
 *   surJoue: (id) => void, surNouveau: (place) => void, surEfface: (id) => void,
 *   surCopie: (id) => string, surColle: (place, texte) => boolean,
 *   abimee?: (place) => boolean,     une partie illisible dort à cette place libre
 *   effacee?: () => { perso, niveau }|null, surRends?: () => id|null,     la dernière partie effacée, et la remettre
 * }} on  « place » : le rang (0 à 3) d'une ligne vide ; id : celui de la partie.
 */
export function createTitre(root, on) {
  const ecran = creeEcran(root, 'titre', 'Petit Soldat', () => ferme());
  const lignes = el('ul', 'p-registre-lignes');
  let attend = null;                  // préparation du jeu en cours : part de 0 à 1
  const jouer = bouton('p-gros', () => { if (attend == null) { if (choisie == null) on.surNouveau(premiereVide()); else on.surJoue(choisie); } });
  const coller = bouton('p-lien', ouvreColler, 'Coller une partie');
  const page = el('div', 'p-registre', el('div', 'p-papier', lignes, coller));
  const accroche = el('p', 'p-accroche', 'Cinq feux tiennent la Blême à distance. Cette nuit, l’un d’eux s’est éteint.');
  const boite = el('div', 'p-boite');
  new ResizeObserver(() => resteABas(page.firstChild)).observe(lignes);       // la ligne choisie s'ouvre, l'écran tourne
  boite.hidden = true;
  ecran.section.append(el('div', 'p-titre-haut', el('h1', '', el('span', '', 'Petit'), ' ', el('span', '', 'Soldat')), dessin('p-trait', ornementEpee()), accroche), page, jouer, boite);

  // ce qui ne va pas (« Ce téléphone ne garde pas ta partie »), sous le nom du jeu, tant que ça dure
  const alerte = el('p', 'p-alerte');
  alerte.hidden = true;
  alerte.setAttribute('role', 'status');
  ecran.section.firstChild.append(alerte);
  // une partie effacée : on peut changer d'avis pendant quelques secondes (et plus tard, dans « Coller une partie »)
  const annule = el('div', 'p-annule', el('span', ''), bouton('p-encre', () => { finAnnule(); remets(); }, 'Annuler'));
  let annuleT = 0;
  annule.hidden = true;
  annule.setAttribute('role', 'status');
  ecran.section.append(annule);
  const finAnnule = () => { clearTimeout(annuleT); annule.hidden = true; };
  function remets() {
    const id = on.surRends?.();
    rafraichis();
    const p = liste.find((x) => x && x.id === id);
    if (p) choisit(id);
    dis(ecran.section, p ? `${p.perso?.nom || 'Ton personnage'} est de retour.` : `Le registre est plein${nb}: efface d’abord un personnage.`);
  }

  let liste = [], choisie = null;
  const premiereVide = () => liste.findIndex((p) => !p);

  function ligneVide(place) {
    const li = el('li', 'p-place p-vide');
    li.append(bouton('p-qui', () => { if (attend == null) on.surNouveau(place); }, el('span', 'p-portrait', dessin('', PLUS)), el('span', 'p-mots', el('b', 'p-nom', 'Nouveau personnage'), ...(on.abimee?.(place) ? [el('span', 'p-ou', 'Une partie abîmée était ici.')] : []))));
    return li;
  }
  function lignePartie(p, place) {
    const li = el('li', 'p-place p-sans-visage'), img = el('img', ''), nom = p.perso?.nom || 'Sans nom';
    img.alt = '';
    // le portrait se peint une fois le jeu prêt : en attendant, l'écusson de la classe tient sa place
    Promise.resolve(on.portrait?.(p.perso, p.equipement)).then((url) => { if (url) { img.src = url; li.classList.remove('p-sans-visage'); } }).catch(() => {});
    const qui = bouton('p-qui', () => choisit(p.id),
      el('span', 'p-portrait', dessin('p-attente', ecusson(p.classe)), img),
      el('span', 'p-mots', el('b', 'p-nom', nom),
        el('span', 'p-etat', quiEst(p)),
        el('span', 'p-ou', ZONES[p.zone]?.nom || p.zone), el('span', 'p-quand', quand(p.date)), ...(p.secours ? [el('span', 'p-secours', `La dernière était abîmée${nb}: voici celle d’avant.`)] : [])),
      dessin('p-blason', ecusson(p.classe)));
    const rouge = bouton('p-encre p-rouge', () => {
      on.surEfface(p.id); choisie = null; rafraichis();
      annule.firstChild.textContent = `${nom} est effacé du registre.`;
      annule.hidden = false;
      clearTimeout(annuleT); annuleT = setTimeout(finAnnule, 12000);
    }, 'Effacer');
    const sur = el('div', 'p-sur', el('p', '', `Effacer ${nom}${nb}?`), bouton('p-encre', () => li.classList.remove('p-efface'), 'Garder'), rouge);
    /** Le bouton rouge attend une seconde : un toucher de trop n'efface personne. */
    const demande = () => { li.classList.add('p-efface'); rouge.disabled = true; setTimeout(() => { rouge.disabled = false; }, 1000); };
    li.append(qui, el('div', 'p-gestes', bouton('p-lien', () => ouvreCopie(p.id, nom), 'Copier ma partie'), bouton('p-lien', demande, 'Effacer')), sur);
    li.dataset.id = p.id;
    li.dataset.place = place;
    return li;
  }
  function choisit(id) {
    choisie = id;
    for (const li of lignes.children) {
      const oui = id != null && li.dataset.id === String(id);
      li.classList.toggle('p-choisie', oui);
      li.classList.remove('p-efface');
      if (li.dataset.id) li.firstChild.setAttribute('aria-pressed', oui);
    }
  }
  function rafraichis() {
    liste = [...(on.parties() || [])];
    while (liste.length < 4) liste.push(null);
    const pleines = liste.filter(Boolean);
    lignes.replaceChildren(...liste.map((p, i) => (p ? lignePartie(p, i) : ligneVide(i))));
    ecran.section.classList.toggle('p-premiere', !pleines.length);
    coller.hidden = premiereVide() < 0;
    ditJouer();
    // par défaut, la partie la plus récente : un seul toucher pour reprendre
    const recente = pleines.reduce((a, b) => (!a || (b.date || 0) > (a.date || 0) ? b : a), null);
    choisit(pleines.some((p) => p.id === choisie) ? choisie : recente ? recente.id : null);
  }

  /** Le mot du grand bouton ; pendant la préparation, il se remplit. */
  function ditJouer() {
    jouer.textContent = attend != null ? 'Chargement…' : liste.some(Boolean) ? 'Jouer' : 'Commencer';
    jouer.classList.toggle('p-attend', attend != null);
    jouer.setAttribute('aria-disabled', String(attend != null));
    jouer.style.setProperty('--part', `${Math.round((attend || 0) * 100)}%`);
  }

  // ───────── Copier, coller : un texte à garder dans ses notes ─────────
  const fermeBoite = () => { boite.hidden = true; boite.replaceChildren(); };
  function ouvreBoite(titre, phrase, champ, ...boutons) {
    const f = el('div', 'p-papier', el('h2', '', titre), phrase, champ, el('div', 'p-rang', ...boutons));
    f.setAttribute('role', 'dialog');
    f.setAttribute('aria-label', titre);
    boite.replaceChildren(f);
    boite.hidden = false;
  }
  function champTexte(valeur) {
    const t = el('textarea', '');
    t.value = valeur;
    t.spellcheck = false;
    t.setAttribute('autocapitalize', 'off');
    return t;
  }
  function ouvreCopie(id, nom) {
    const champ = champTexte(on.surCopie(id) || ''), mot = el('p', '', 'Ce texte contient toute ta partie.');
    champ.readOnly = true;
    champ.setAttribute('aria-label', 'Le texte de ta partie');
    const copie = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(champ.value); ok = true; } catch { /* le téléphone refuse : on essaie l'ancienne façon */ }
      if (!ok) { champ.focus({ preventScroll: true }); champ.select(); try { ok = document.execCommand('copy'); } catch { /* tant pis */ } }
      mot.textContent = ok ? 'C’est copié. Colle ce texte dans tes notes ou dans un message : il contient toute ta partie.'
        : 'Ton téléphone refuse la copie automatique. Garde le doigt appuyé sur le texte, puis «\u00a0Copier\u00a0».';
    };
    ouvreBoite(`La partie de ${nom}`, mot, champ, bouton('p-encre', copie, 'Copier encore'), bouton('p-encre p-plein', fermeBoite, 'C’est noté'));
    copie();
  }
  function ouvreColler() {
    const champ = champTexte(''), mot = el('p', '', 'Colle ici le texte que tu avais gardé.');
    champ.setAttribute('aria-label', 'Le texte à coller');
    const refuse = (t) => { mot.textContent = t; mot.className = 'p-refuse'; };
    const essaie = () => {
      const place = premiereVide(), avant = liste.map((p) => p?.id);
      if (!champ.value.trim()) { refuse('Il n’y a encore rien à lire. Garde le doigt appuyé sur le cadre, puis «\u00a0Coller\u00a0».'); return; }
      if (!on.surColle(place, champ.value.trim())) { refuse('Ce texte n’est pas une partie de Petit Soldat. Vérifie qu’il est entier, du premier au dernier signe.'); return; }
      fermeBoite();
      rafraichis();
      const neuve = liste.find((p) => p && !avant.includes(p.id)) || liste[place];
      if (neuve) { choisit(neuve.id); dis(ecran.section, `${neuve.perso?.nom || 'Ton personnage'} est de retour.`); }
    };
    ouvreBoite('Coller une partie', mot, champ, bouton('p-encre', fermeBoite, 'Annuler'), bouton('p-encre p-plein', essaie, 'Reprendre cette partie'));
    const cote = on.effacee?.();
    if (cote) boite.firstChild.append(bouton('p-lien', () => { fermeBoite(); finAnnule(); remets(); }, `Reprendre ${cote.perso?.nom || 'le personnage'}, niveau${nb}${cote.niveau}, laissé de côté`));
    navigator.clipboard?.readText?.().then((t) => { if (!champ.value && /petit-soldat/.test(t)) champ.value = t; }).catch(() => {});
  }

  const ferme = () => { finAnnule(); ecran.ferme(); };
  return {
    ouvre() { rafraichis(); fermeBoite(); ecran.ouvre(); },
    ferme, rafraichis,
    /** Préparation du jeu : part de 0 à 1, puis null quand on peut jouer. */
    attente(part) { attend = part; ditJouer(); },
    /** Un souci à montrer tant qu'il dure ('' : aucun). */
    alerte(t) { alerte.textContent = t || ''; alerte.hidden = !t; },
    get ouvert() { return ecran.ouvert; },
    /** Bouton « retour » du téléphone : ferme ce qui est ouvert par-dessus. false : il n'y avait rien. */
    retour() { const oui = !boite.hidden; fermeBoite(); return oui; },
    dispose: ecran.dispose,
  };
}

/** « Joué aujourd’hui », « Joué hier », « Joué il y a 4 jours », « Joué le 12 mars ». */
function quand(date) {
  if (!date) return '';
  const jour = (t) => new Date(t).setHours(0, 0, 0, 0), n = Math.round((jour(Date.now()) - jour(date)) / 864e5);
  if (n <= 0) return 'Joué aujourd’hui';
  if (n === 1) return 'Joué hier';
  if (n < 7) return `Joué il y a ${n}${nb}jours`;
  return `Joué le ${new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }).replace(' ', nb)}`;
}

// ───────────────────────── Les écussons des classes ─────────────────────────

const TEINTES = { soldat: '#9c3126', rodeur: '#4b6f31', mage: '#45508f' };
const O = 'stroke="#1c110a" stroke-width="5" stroke-linejoin="round" paint-order="stroke"';
const MOTIFS = {
  soldat: `<g ${O}><circle cx="30" cy="35" r="21" fill="#c4ccd3"/><circle cx="30" cy="35" r="16.5" fill="#f1e2bd" stroke="none"/></g>
    <path d="M30 18.5A16.5 16.5 0 0 1 46.5 35H30ZM30 51.5A16.5 16.5 0 0 1 13.5 35H30Z" fill="#9c3126"/>
    <g transform="rotate(42 32 32)" ${O}><path d="M28.2 40L28.6 3L32 -4L35.4 3L35.8 40Z" fill="#fbfaf4"/><path d="M22 39.5h20v5H22Z" fill="#e2b04a"/><path d="M29.8 44.5h4.4v11h-4.4Z" fill="#7d4c2a"/><circle cx="32" cy="58" r="3.8" fill="#e2b04a"/></g>
    <path transform="rotate(42 32 32)" d="M32 -4L35.4 3L35.8 39.5H32Z" fill="#b9c4ce"/>`,
  rodeur: `<g transform="rotate(-45 32 32)"><path d="M24 2L13 32L24 62" fill="none" stroke="#1c110a" stroke-width="5.5" stroke-linejoin="round"/>
    <path d="M22 0C50 8 52 56 22 64" fill="none" stroke="#1c110a" stroke-width="11" stroke-linecap="round"/><path d="M22 0C50 8 52 56 22 64" fill="none" stroke="#c98a4b" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M42.5 24V40" stroke="#6b3d20" stroke-width="6.5"/><path d="M24 2L13 32L24 62" fill="none" stroke="#f1e2bd" stroke-width="2" stroke-linejoin="round"/>
    <g ${O}><path d="M8 30.3H58V33.7H8Z" fill="#f1e2bd"/><path d="M55 24.5L70 32L55 39.5L58 32Z" fill="#fbfaf4"/><path d="M3 24.5H12L17 32L12 39.5H3L8 32Z" fill="#c8453a"/></g></g>`,
  mage: `<g transform="rotate(28 32 32)"><path d="M32 66V22C32 8 46 6 46 -3C46 -11 32 -13 25 -6" fill="none" stroke="#1c110a" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 66V22C32 8 46 6 46 -3C46 -11 32 -13 25 -6" fill="none" stroke="#b98150" stroke-width="6" stroke-linecap="round"/><path d="M28.5 40H35.5M28.5 46H35.5" stroke="#f1e2bd" stroke-width="2.6"/>
    <path d="M27 -5C35 4 37 9 32.5 15.5C29 20 21 20 18.5 14.5C16.5 9.5 20 6 21.5 1.5C24 4 24.5 5.5 24.5 7.5C26.5 4 27.5 0 27 -5Z" fill="#ffb43c" ${O}/><path d="M26 8.5C29 11.5 28.5 16 25 16C21.5 16 21 12.5 23 10.5C24 11.5 25.5 10.5 26 8.5Z" fill="#fff3c4"/></g>
    <g fill="#f1e2bd" ${O}><path d="M54 32L56 37L61 39L56 41L54 46L52 41L47 39L52 37Z"/><path d="M14 38L15.5 41.5L19 43L15.5 44.5L14 48L12.5 44.5L9 43L12.5 41.5Z"/></g>`,
};
/** L'écusson de drap cousu d'une classe (sans motif si la classe est inconnue d'ici). */
export function ecusson(id) {
  const forme = 'M7 8C17 10 27 8 36 3C45 8 55 10 65 8C68 40 62 62 36 77C10 62 4 40 7 8Z', dedans = 'M11 12.5C19.5 13.6 28 12 36 7.8C44 12 52.5 13.6 61 12.5C62.5 39 57.5 58.5 36 72.3C14.5 58.5 9.5 39 11 12.5Z';
  return `<svg viewBox="0 0 72 80" aria-hidden="true"><path d="${forme}" fill="${TEINTES[id] || '#5a4a3a'}" stroke="#1c110a" stroke-width="3" stroke-linejoin="round"/>
    <path d="M36 3C45 8 55 10 65 8C68 40 62 62 36 77Z" fill="#000" opacity=".13"/>
    <path d="${dedans}" fill="none" stroke="#f0dcae" stroke-width="1.5" stroke-dasharray="4.2 2.8" opacity=".75"/>
    <g transform="translate(36 38.5) scale(.68) translate(-32 -32)">${MOTIFS[id] || ''}</g></svg>`;
}

// ───────────────────────── Outils partagés ─────────────────────────

/** Espace insécable. */
export const nb = '\u00a0';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

/** Crée un élément. Tout texte passe par append : jamais lu comme du HTML. */
export function el(tag, cls, ...contenu) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...contenu.filter((c) => c != null));
  return e;
}
/** Un dessin SVG écrit dans ce jeu. */
export function dessin(cls, svg) {
  const e = el('i', `p-dessin ${cls}`);
  e.innerHTML = svg;
  return e;
}
const gestes = new WeakMap();
export function bouton(cls, f, ...contenu) {
  const b = el('button', cls, ...contenu);
  b.type = 'button';
  gestes.set(b, f);
  return b;
}
export const nomme = (e, label) => { e.setAttribute('aria-label', label); return e; };
/** « Garde du Guet, niveau 4 » (sur deux lignes s'il le faut, sans signe perdu au bout). Sans grade (une partie d'avant le camp, pas encore reprise) : « Soldat, niveau 4 ». La classe, elle, se voit à l'écusson. */
export const quiEst = ({ classe, niveau, grade }) => (GRADES[grade] ? `${GRADES[grade].nom}${nb}du${nb}Guet, niveau${nb}${niveau}` : `${CLASSES[classe]?.nom || classe}, niveau${nb}${niveau}`);

/** Un mot en haut de l'écran, qui s'efface seul. */
export function dis(section, texte) {
  let m = section.querySelector(':scope > .p-mot-dit');
  if (!m) { m = el('div', 'p-mot-dit'); m.setAttribute('role', 'status'); section.append(m); }
  m.textContent = texte;
  m.getAnimations?.().forEach((a) => a.cancel());
  m.animate?.([{ opacity: 0, transform: 'translate(-50%, -8px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.07 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.88 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: 2900, fill: 'forwards' });
}

/**
 * Un écran plein, ajouté à root et caché. Il s'occupe du sens du téléphone (classe « debout ») et des boutons :
 * ils répondent au doigt levé, sauf si le doigt a glissé (défilement). Les touchers qui ne comptent pas : voir fantomes.js.
 */
export function creeEcran(root, nom, label, surEchap) {
  filtreFantomes();
  const section = el('section', `pe pe-${nom}`), stop = new AbortController(), o = { signal: stop.signal };
  section.hidden = true;
  section.setAttribute('aria-label', label);
  poseMatieres(section);
  root.append(section);

  const taille = () => {
    if (section.hidden) return;
    // le clavier qui s'ouvre raccourcit la page : ce n'est pas le téléphone qui se couche
    if (!section.contains(document.activeElement) || !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) section.classList.toggle('debout', innerHeight >= innerWidth);
  };
  addEventListener('resize', taille, o);

  let b = null, doigt = null, x = 0, y = 0, fait = -1e9;
  section.addEventListener('pointerdown', (e) => {
    if (b || e.button) return;
    b = e.target.closest?.('button') || null;
    if (!b || b.disabled) { b = null; return; }
    doigt = e.pointerId; x = e.clientX; y = e.clientY;
    b.classList.add('p-appui');
  }, o);
  const leve = (e, ok) => {
    if (!b || e.pointerId !== doigt) return;
    const c = b;
    b = null;
    c.classList.remove('p-appui');
    if (!ok || Math.hypot(e.clientX - x, e.clientY - y) > 16) return;
    fait = e.timeStamp;
    gestes.get(c)?.(e);
  };
  addEventListener('pointerup', (e) => leve(e, true), o);
  addEventListener('pointercancel', (e) => leve(e, false), o);
  section.addEventListener('click', (e) => {        // clavier, souris, lecteur d'écran
    const c = e.target.closest?.('button');
    if (c && !c.disabled && e.timeStamp - fait > 700) gestes.get(c)?.(e);
  }, o);
  section.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') surEchap?.(); }, o);

  return {
    section,
    ouvre() { if (section.hidden) veille(section); section.hidden = false; taille(); },
    ferme() { section.hidden = true; document.activeElement?.blur?.(); },
    get ouvert() { return !section.hidden; },
    dispose() { stop.abort(); section.remove(); },
  };
}

/**
 * L'endroit laissé au personnage : un doigt le tourne, deux doigts (ou la molette) l'approchent.
 * on.surZone reçoit son rectangle à l'ouverture et chaque fois qu'il change.
 */
export function creeVitrine(on) {
  const v = el('div', 'p-vitrine'), doigts = new Map();
  const ecart = () => { const [a, b] = [...doigts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  v.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); v.setPointerCapture?.(e.pointerId); });
  v.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId);
    if (!d) return;
    const avant = doigts.size === 2 ? ecart() : 0, dx = e.clientX - d.x;
    d.x = e.clientX; d.y = e.clientY;
    if (doigts.size === 1) on.surTourne?.(dx);
    else if (avant > 20) on.surZoom?.(ecart() / avant);
  });
  const fini = (e) => doigts.delete(e.pointerId);
  v.addEventListener('pointerup', fini);
  v.addEventListener('pointercancel', fini);
  v.addEventListener('wheel', (e) => { e.preventDefault(); on.surZoom?.(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
  new ResizeObserver(() => { const z = rectangle(v); if (z.w && z.h) on.surZone?.(z); }).observe(v);
  return v;
}
/** Un rectangle de la page, en pixels, pour studio.zone(). */
export function rectangle(e) {
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
