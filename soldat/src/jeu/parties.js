// Ce que le téléphone garde : les réglages et les quatre parties. Aucune règle, aucune image.
//
// Ce qu'on ne doit jamais perdre :
//   · une partie plus avancée jouée dans un autre onglet : on relit toujours la place avant d'écrire (voir garde) ;
//   · une partie que le téléphone refuse d'écrire (plein, navigation privée, cadre) : elle reste en mémoire, garde() le dit, et on réessaie ;
//   · une partie effacée par erreur, ou abîmée : la dernière effacée et la copie d'avant de chaque place restent dans le téléphone ;
//   · ce qu'une autre version du jeu ne comprend pas : une ancienne page réécrit la partie sans le camp (voir noteCamp) ; un texte abîmé, ou venu d'une version plus récente, est mis de côté avant qu'on écrive dessus (voir CLE_COTE).
import { QUETES, VERSION_SAUVEGARDE, charge, reprend, sauvePartie } from '../core/index.js';
import { NIVEAUX } from '../quality.js';
import { coffre } from '../appli.js';

export const PLACES = 4;
const CLE_OPTIONS = 'petit-soldat.options.v1';
const CLE_PARTIE = 'petit-soldat.partie.';            // suivi du numéro de la place, 0 à 3
const CLE_AVANT = 'petit-soldat.avant.';              // la copie précédente de cette place
const CLE_CAMP = 'petit-soldat.camp.';                // le camp de cette place, à part
const CLE_COTE = 'petit-soldat.cote.';                // un texte que cette version ne sait pas lire en entier : rangé une fois, jamais effacé
const CLE_EFFACEE = 'petit-soldat.effacee';           // la dernière partie effacée ou remplacée : { place, date, texte }
const CLE_ESSAI = 'petit-soldat.essai';
const TROP_LONG = 400000;                             // une partie pèse 3 à 10 Ko : au-delà, ce n'en est pas une
const memoire = new Map();                            // ce qui n'a pas pu être écrit

/** Ce qui est vraiment dans le téléphone. */
function brut(cle) { try { return coffre().getItem(cle); } catch { return null; } }
function lis(cle) { return memoire.has(cle) ? memoire.get(cle) : brut(cle); }
/** Rend true si c'est vraiment gardé dans le téléphone. Sinon rien n'a changé. */
function pose(cle, texte) {
  try {
    if (texte === null) coffre().removeItem(cle); else coffre().setItem(cle, texte);
    memoire.delete(cle);
    return true;
  } catch { return false; }
}
function ecris(cle, texte) {
  const ok = pose(cle, texte);
  if (!ok) memoire.set(cle, texte);
  return ok;
}
/** Le téléphone accepte-t-il de garder une partie ? */
export function tient() {
  const ok = pose(CLE_ESSAI, 'x'.repeat(8000));
  pose(CLE_ESSAI, null);
  memoire.delete(CLE_ESSAI);
  return ok;
}

// ───────────────────────── Réglages ─────────────────────────
export function litOptions() {
  const o = { qualite: 'auto', cran: 0, aides: [], camera: null, braises: true };   // aides : celles que le joueur a déjà vues (voir ui/ui.js) ; camera : ses réglages, avec la vue choisie (camera.js les vérifie) ; braises : le chemin de braises
  try {
    const lu = JSON.parse(lis(CLE_OPTIONS) || '{}');
    if (['auto', 'economie', 'belle'].includes(lu.qualite)) o.qualite = lu.qualite;
    if (lu.cran > 0 && lu.cran < NIVEAUX.length) o.cran = Math.floor(lu.cran);
    if (lu.camera && typeof lu.camera === 'object') o.camera = lu.camera;
    if (lu.braises === false) o.braises = false;
    if (Array.isArray(lu.aides)) o.aides = lu.aides.filter((a) => typeof a === 'string').slice(0, 40);
  } catch { /* texte abîmé : réglages de base */ }
  return o;
}
export const gardeOptions = (o) => ecris(CLE_OPTIONS, JSON.stringify(o));

// ───────────────────────── Les quatre places ─────────────────────────
const idDe = (place) => `p${place}`, placeDe = (id) => Number(String(id).slice(1));
const cleDe = (place) => CLE_PARTIE + place;
/** Un tirage neuf à chaque ouverture : sinon les premiers monstres laisseraient toujours les mêmes objets. */
const graine = () => Math.floor(Math.random() * 2 ** 31);
/** Ce que dit ce texte, ou null s'il n'y a pas de partie dedans. */
function lisible(texte) { try { return texte ? charge(texte) : null; } catch { return null; } }
const dateDe = (texte) => { try { return Number(JSON.parse(texte).date) || 0; } catch { return 0; } };
/** Le même texte sans sa date : a-t-on joué depuis ? */
const sansDate = (texte) => texte.replace(/"date":\d+\}$/, '');

/** Le texte de chaque place tel que cet onglet l'a lu ou écrit en dernier : s'il a changé, un autre onglet est passé par là. */
const connus = new Map();

/** Le camp et ses quêtes, qu'une page d'avant le camp ne connaît pas : elle les enlève en gardant la partie, mais ne touche pas à cette clé. */
function noteCamp(place, texte) {
  const { perso, classe, camp, quetes } = JSON.parse(texte);
  if (!camp) return;
  const mot = JSON.stringify({ nom: perso.nom, classe, camp, faites: quetes.faites, encours: Object.fromEntries(Object.entries(quetes.encours).filter(([id]) => QUETES[id]?.camp)) });
  if (brut(CLE_CAMP + place) !== mot) pose(CLE_CAMP + place, mot);
}
/** Le texte de cette place, avec son camp s'il l'a perdu : c'est le même personnage, et il a fait au moins tout ce qu'il avait fait. */
function rendCamp(place, texte) {
  try {
    const lu = JSON.parse(texte), n = !lu.camp && JSON.parse(lis(CLE_CAMP + place)), Q = lu.quetes, duCamp = (id) => !!QUETES[id]?.camp;
    if (!n || lu.perso.nom !== n.nom || lu.classe !== n.classe || !n.faites.every((id) => duCamp(id) || Q.faites.includes(id))) return texte;
    return JSON.stringify({ ...lu, camp: n.camp, quetes: { ...Q, faites: [...Q.faites, ...n.faites.filter((id) => duCamp(id) && !Q.faites.includes(id))], encours: { ...n.encours, ...Q.encours } } });
  } catch { return texte; }
}

/** La partie de cette place : { texte, lu, secours }, ou null. secours : la dernière était illisible, c'est la copie d'avant. */
function trouve(place) {
  const texte = rendCamp(place, lis(cleDe(place))), lu = lisible(texte);
  if (lu) return { texte, lu, secours: false };
  const avant = texte ? rendCamp(place, lis(CLE_AVANT + place)) : null, luAvant = lisible(avant);
  return luAvant ? { texte: avant, lu: luAvant, secours: true } : null;
}
/** Y a-t-il ici un texte dont on ne tire rien, même pas la copie d'avant ? La place est libre, mais on dit pourquoi. */
export const abimee = (place) => !!lis(cleDe(place)) && !trouve(place);
/** Ce qu'il faut savoir d'une partie pour la montrer. */
function resume({ texte, lu, secours = false }) {
  const { perso, classe, niveau, xp, zone, equipement, quetes, camp } = lu;
  return { perso, classe, niveau, xp, zone, equipement, secours, grade: camp?.grade ?? null, faites: Array.isArray(quetes?.faites) ? quetes.faites.length : 0, date: dateDe(texte) };
}
/** Laquelle est la plus avancée ? Positif : la première. */
export const plusLoin = (a, b) => a.niveau - b.niveau || a.faites - b.faites || a.xp - b.xp;

/** Les quatre places, pour l'écran titre : { id, perso, classe, niveau, grade, zone, equipement, date, secours } ou null. */
export function liste() {
  return Array.from({ length: PLACES }, (_, place) => { const p = trouve(place); return p && { id: idDe(place), ...resume(p) }; });
}
/** Cette place si elle est vraiment libre, sinon la première qui l'est : un nouveau personnage n'efface jamais une partie. */
export function libre(place) {
  const l = liste();
  if (!l[place]) return place;
  const k = l.indexOf(null);
  return k < 0 ? place : k;
}
/** La dernière jouée, ou null. */
export const derniere = () => liste().reduce((a, p) => (p && (!a || p.date > a.date) ? p : a), null);
export const texteDEtat = (state) => sauvePartie(state, Date.now());
export const texteDe = (id) => trouve(placeDe(id))?.texte || '';
/** La partie prête à jouer, ou null. À partir d'ici, cet onglet connaît ce texte. */
export function ouvre(id) {
  const place = placeDe(id);
  connus.set(place, brut(cleDe(place)));
  for (const texte of [texteDe(id), rendCamp(place, lis(CLE_AVANT + place))]) {
    try { const state = texte && reprend(texte, { graineButin: graine() }); if (state) return state; } catch (e) { console.warn('partie illisible', e); }
  }
  return null;
}

/** Cette version du jeu ne sait pas lire ce texte, ou pas en entier. */
const etranger = (texte) => { const lu = lisible(texte); return !lu || JSON.parse(texte).version > VERSION_SAUVEGARDE; };
/** Écrit une partie à sa place ; l'ancienne devient la copie d'avant. Téléphone plein : les copies cèdent la place à la partie. */
function ecrisPartie(place, texte) {
  const cle = cleDe(place), la = brut(cle);
  if (la && la !== texte && brut(CLE_COTE + place) === null && etranger(la)) pose(CLE_COTE + place, la);
  let ok = pose(cle, texte);
  if (!ok) {
    const copies = [CLE_AVANT + place, CLE_EFFACEE].map((c) => [c, brut(c)]);
    for (const [c] of copies) pose(c, null);
    ok = pose(cle, texte);
    if (!ok) for (const [c, t] of copies) if (t !== null) pose(c, t);
  }
  if (!ok) { memoire.set(cle, texte); return false; }
  connus.set(place, texte);
  noteCamp(place, texte);
  if (la !== null && la !== texte && lisible(la)) pose(CLE_AVANT + place, la);
  return true;
}
/** Un autre onglet a-t-il écrit une partie ici depuis notre dernière lecture ? */
function ailleurs(place) {
  const la = brut(cleDe(place));
  return la !== null && la !== (connus.get(place) ?? null) && !!lisible(la);
}
export const aJour = (id) => !ailleurs(placeDe(id));

/**
 * Garde la partie. Rend 'ok' ; 'refus' : le téléphone n'en veut pas, elle n'est qu'en mémoire ;
 * 'ailleurs' : un autre onglet a joué cette partie depuis, rien n'est écrit (voir deuxVersions).
 * siJoue : ne rien écrire si rien n'a changé depuis la dernière fois.
 */
export function garde(id, state, { siJoue = false } = {}) {
  const place = placeDe(id), cle = cleDe(place);
  if (ailleurs(place)) return 'ailleurs';
  const texte = sauvePartie(state, Date.now()), connu = connus.get(place);
  if (siJoue && connu && !memoire.has(cle) && brut(cle) === connu && sansDate(connu) === sansDate(texte)) return 'ok';
  return ecrisPartie(place, texte) ? 'ok' : 'refus';
}

/** Les deux versions d'une partie jouée dans deux onglets : { la (dans le téléphone), ici, autre (ce n'est plus le même personnage), perdrait (« ici » a quelque chose de plus) }. */
export function deuxVersions(id, state) {
  const place = placeDe(id), t = brut(cleDe(place)), texte = sauvePartie(state, Date.now()), connu = connus.get(place);
  const la = resume({ texte: t, lu: lisible(t) }), ici = resume({ texte, lu: lisible(texte) });
  return { la, ici, autre: la.perso.nom !== ici.perso.nom || la.classe !== ici.classe, perdrait: plusLoin(ici, la) > 0 || !connu || sansDate(connu) !== sansDate(texte) };
}
/** Garde cette version-ci à la place de celle de l'autre onglet, qu'on met de côté (voir effacee). */
export function impose(id, state) {
  const place = placeDe(id), la = brut(cleDe(place));
  if (lisible(la)) metDeCote(place, la);
  return ecrisPartie(place, sauvePartie(state, Date.now())) ? 'ok' : 'refus';
}
/** Met de côté la partie de cet onglet, avant de reprendre l'autre. */
export const ecarte = (id, state) => metDeCote(placeDe(id), sauvePartie(state, Date.now()));

// ───────────────────────── Effacer, et changer d'avis ─────────────────────────
function metDeCote(place, texte) {
  const mot = JSON.stringify({ place, date: Date.now(), texte });
  if (pose(CLE_EFFACEE, mot)) return;
  pose(CLE_AVANT + place, null);                      // plein : la copie d'avant cède la place
  ecris(CLE_EFFACEE, mot);
}
export function efface(id) {
  const place = placeDe(id), p = trouve(place);
  if (p) metDeCote(place, p.texte);
  ecris(cleDe(place), null);
  ecris(CLE_AVANT + place, null);
  pose(CLE_CAMP + place, null);
  connus.delete(place);
}
/** La dernière partie effacée ou mise de côté : { perso, classe, niveau, …, quand }, ou null. */
export function effacee() {
  try {
    const { place, date, texte } = JSON.parse(lis(CLE_EFFACEE)), lu = lisible(texte);
    return lu && { ...resume({ texte, lu }), place, texte, quand: date };
  } catch { return null; }
}
/** Remet la dernière partie effacée à sa place, ou à la première libre. Rend son id, ou null (aucune place). */
export function rends() {
  const e = effacee(), k = e ? libre(e.place) : -1;
  if (!e || liste()[k]) return null;
  ecrisPartie(k, e.texte);
  ecris(CLE_EFFACEE, null);
  return idDe(k);
}

// ───────────────────────── Coller une partie ─────────────────────────
/**
 * Le texte d'une partie retrouvé dans ce qu'on a collé, ou null. Les messageries ajoutent des mots autour,
 * des retours à la ligne, des guillemets « jolis », des espaces invisibles : on les enlève.
 */
export function nettoie(texte) {
  const t = String(texte ?? '');
  if (t.length > TROP_LONG) return null;
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  const coeur = t.slice(a, b + 1), droits = (x) => x.replace(/«\s*|\s*»|[“”„‟″]/g, '"'), propre = (x) => x.replace(/[\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, '');
  // du plus prudent au plus insistant ; un retour à la ligne peut avoir pris la place d'une espace, ou coupé un mot
  const essais = [coeur, propre(coeur).replace(/[\r\n]+/g, ''), propre(coeur).replace(/\s*[\r\n]+[\s>]*/g, ''), propre(coeur).replace(/[\r\n]+/g, ' ')];
  for (const e of [...essais, ...essais.map(droits), ...essais.map((x) => x.replace(/\\"/g, '"')), ...essais.map((x) => x.replace(/&quot;/g, '"').replace(/&amp;/g, '&'))]) if (lisible(e)) return e;
  return null;
}
/** Range un texte copié à cette place. false s'il ne contient pas de partie. */
export function colle(place, texte) {
  const t = nettoie(texte);
  if (!t) return false;
  ecrisPartie(place, JSON.stringify({ ...JSON.parse(t), date: Date.now() }));
  return true;
}

/** Prévient quand un autre onglet change une partie : f(id de la place, ou null si tout a changé). */
export function ecoute(f) {
  globalThis.addEventListener?.('storage', (e) => {
    if (e.key === null) f(null);
    else if (e.key.startsWith(CLE_PARTIE)) f(idDe(Number(e.key.slice(CLE_PARTIE.length))));
  });
}
export { idDe, graine };
