// Ce que le téléphone garde : les réglages et les quatre parties. Aucune règle, aucune image.
// Stockage refusé (navigation privée, cadre) : tout reste en mémoire, on peut jouer quand même.
import { charge, reprend, sauvePartie } from '../core/index.js';
import { NIVEAUX } from '../quality.js';

export const PLACES = 4;
const CLE_OPTIONS = 'petit-soldat.options.v1';
const CLE_PARTIE = 'petit-soldat.partie.';            // suivi du numéro de la place, 0 à 3
const memoire = new Map();                            // ce qui n'a pas pu être écrit

function lis(cle) {
  if (memoire.has(cle)) return memoire.get(cle);
  try { return localStorage.getItem(cle); } catch { return null; }
}
/** Rend true si c'est vraiment gardé dans le téléphone. */
function ecris(cle, texte) {
  try {
    if (texte === null) localStorage.removeItem(cle); else localStorage.setItem(cle, texte);
    memoire.delete(cle);
    return true;
  } catch { memoire.set(cle, texte); return false; }
}

// ───────────────────────── Réglages ─────────────────────────
export function litOptions() {
  const o = { qualite: 'auto', cran: 0 };
  try {
    const lu = JSON.parse(lis(CLE_OPTIONS) || '{}');
    if (['auto', 'economie', 'belle'].includes(lu.qualite)) o.qualite = lu.qualite;
    if (lu.cran > 0 && lu.cran < NIVEAUX.length) o.cran = Math.floor(lu.cran);
  } catch { /* texte abîmé : réglages de base */ }
  return o;
}
export const gardeOptions = (o) => ecris(CLE_OPTIONS, JSON.stringify(o));

// ───────────────────────── Les quatre places ─────────────────────────
const idDe = (place) => `p${place}`, placeDe = (id) => Number(String(id).slice(1));
const cleDe = (place) => CLE_PARTIE + place;
/** Un tirage neuf à chaque ouverture : sinon les premiers monstres laisseraient toujours les mêmes objets. */
const graine = () => Math.floor(Math.random() * 2 ** 31);

/** Les quatre places, pour l'écran titre : { id, perso, classe, niveau, zone, equipement, date } ou null. */
export function liste() {
  return Array.from({ length: PLACES }, (_, place) => {
    const texte = lis(cleDe(place)), lu = texte && charge(texte);
    if (!lu) return null;
    const { perso, classe, niveau, zone, equipement } = lu;
    return { id: idDe(place), perso, classe, niveau, zone, equipement, date: Number(JSON.parse(texte).date) || 0 };
  });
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
export const texteDe = (id) => lis(cleDe(placeDe(id))) || '';
/** La partie prête à jouer, ou null. */
export const ouvre = (id) => reprend(texteDe(id), { graineButin: graine() });
export const garde = (id, state) => ecris(cleDe(placeDe(id)), sauvePartie(state, Date.now()));
export const efface = (id) => ecris(cleDe(placeDe(id)), null);
/** Range un texte copié à cette place. false s'il ne contient pas de partie. */
export function colle(place, texte) {
  const t = String(texte ?? '').trim();
  if (!charge(t)) return false;
  ecris(cleDe(place), JSON.stringify({ ...JSON.parse(t), date: Date.now() }));
  return true;
}
export { idDe, graine };
