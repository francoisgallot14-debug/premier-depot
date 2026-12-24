// La banque de pièces : chaque pièce sculptée a une clé (« homme/torse/cuir »). Elle vient de banque.json si elle y est
// déjà (fabriquée d'avance par fab.mjs), sinon elle est sculptée sur place (quelques secondes).
import { lire, depuisTexte } from '../../src/render/sculpt.js';

const pretes = new Map(), recettes = new Map();
let reserve = {};
/** Donne les pièces déjà fabriquées : { clé: texte base64 }. */
export function remplir(json) { reserve = { ...reserve, ...json }; }
/** Déclare une recette : fn() → pièce. vive : assez rapide pour être faite au chargement, jamais rangée dans banque.json. */
export function recette(cle, fn, vive = false) { recettes.set(cle, fn); if (vive) vives.add(cle); }
const vives = new Set();
export const cles = () => [...recettes.keys()].filter((c) => !vives.has(c));
export const existe = (cle) => recettes.has(cle);
/** Rend une pièce (la même à chaque appel : ne pas la modifier, la copier). */
export function prendre(cle) {
  let p = pretes.get(cle);
  if (p) return p;
  if (reserve[cle]) p = lire(depuisTexte(reserve[cle]));
  else if (recettes.has(cle)) p = recettes.get(cle)();
  else throw new Error(`pièce inconnue : ${cle}`);
  pretes.set(cle, p);
  return p;
}
