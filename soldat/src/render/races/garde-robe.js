// De l'objet porté à la pièce 3D. Une pièce s'appelle <genre>/<place>/<modèle> dans la banque (homme/torse/cuir) ;
// un objet tenu, le même pour tous : arme/<modèle>, bouclier/<modèle>. Le modèle est l'ensemble de l'objet (voir OBJETS), sauf mention contraire.
import { baseDe } from '../../core/objets.js';

/** Emplacement d'équipement → place dans la banque (« tete » y désigne le visage). */
export const PLACES = { tete: 'coiffe', cou: 'cou', epaules: 'epaules', dos: 'dos', torse: 'torse', mains: 'mains', taille: 'taille', jambes: 'jambes', pieds: 'pieds', arme: 'arme', bouclier: 'bouclier' };
export const TENUS = { arme: 'sword', bouclier: 'shield' };
/** Emplacement vide : jamais nu. */
const LINGE = { torse: 'linge', jambes: 'linge' };
/** Modèle pas encore sculpté : on montre le plus proche. */
const PROCHES = { mailles: ['plaques', 'cuir', 'depart'], plaques: ['mailles', 'cuir'], cuir: ['depart', 'mailles'], depart: ['cuir', 'linge'] };

/** Coiffes qui couvrent tout le crâne : les cheveux sont cachés dessous, les longs sont serrés sur la nuque. */
export const COUVRE_TETE = new Set(['coiffe/plaques']);
/** Tissus posés sur le dos : l'habit de dessous se tasse un peu pour ne pas les percer. */
export const CAPES = new Set(['dos/cuir', 'dos/plaques']);

/** Modèle 3D d'un objet : { base } de la partie, identifiant du catalogue, ou { modele } directement (démos). */
export const modeleDe = (objet) => (objet && objet.modele) || baseDe(objet)?.modele || baseDe(objet)?.ensemble || null;

const dits = new Set();
const avertit = (t) => { if (!dits.has(t)) { dits.add(t); console.warn(t); } };
/** Nom de la pièce dans la banque pour cet emplacement et ce modèle, ou la plus proche, ou null. existe(id) : la banque l'a-t-elle ? */
export function pieceProche(existe, genre, emplacement, modele) {
  const nom = (m) => (TENUS[emplacement] ? `${PLACES[emplacement]}/${m}` : `${genre}/${PLACES[emplacement]}/${m}`);
  if (existe(nom(modele))) return modele;
  const m = (PROCHES[modele] || []).find((q) => existe(nom(q))) || null;
  avertit(`pièce « ${nom(modele)} » absente de la banque : ${m ? `« ${m} » à la place` : 'rien à montrer'}`);
  return m;
}
/** Ce qui est porté : { emplacement: modèle }. */
export function tenue(existe, genre, equipement) {
  const porte = {};
  for (const e in PLACES) {
    const voulu = modeleDe(equipement && equipement[e]), m = voulu && pieceProche(existe, genre, e, voulu);
    if (m) porte[e] = m; else if (LINGE[e]) porte[e] = LINGE[e];
  }
  return porte;
}
/** Un ensemble complet, pour les démos et les tests : equipementDe('cuir') ; sauf : { dos: null, cou: 'plaques' }. */
export const equipementDe = (modele, sauf = {}) => Object.fromEntries(Object.keys(PLACES).map((e) => { const m = sauf[e] !== undefined ? sauf[e] : modele === 'linge' ? null : modele; return [e, m ? { modele: m } : null]; }));
