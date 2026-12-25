// Vu de haut, ce sont les cimes qui cachent le combat. Une cime qui se trouve entre l'œil et le rond de sol que l'on doit voir
// s'efface en entier, arbre par arbre : pas de trou dans un feuillage, pas de nuage de petits points. Il reste le pied du tronc et
// l'ombre au sol, et la forêt garde ses cimes tout autour. Vue du sol, la règle ne touche à rien : une cime ne cache que le ciel.
// Le fondu suit le temps, pas la distance (voir Lot.cimer) : quand on s'arrête, chaque arbre est entier ou effacé, jamais entre les deux.
import { shared } from '../materials.js';

/** Une cime va de BAS à HAUT mètres au-dessus du pied, sur LARGE mètres de rayon (arbre à l'échelle 1). TRONC : le tronc s'efface entre ces deux hauteurs. */
const BAS = 3.6, HAUT = 9.5, LARGE = 2.2;
export const TRONC = [2.4, 3.7];
/** Le rond à dégager : son rayon, et de combien il est décalé vers là où l'on regarde (mètres). */
const ROND = { rayon: 12.5, avance: 4, x: 0, z: 0 };

/** À chaque image. dx, dz : là où l'on regarde (longueur quelconque). */
export function regleRond(dx, dz) {
  const h = shared.uHero.value, l = Math.hypot(dx, dz) || 1;
  ROND.x = h.x + (dx / l) * ROND.avance; ROND.z = h.z + (dz / l) * ROND.avance;
}

/** De combien de mètres la cime de cet arbre (pied en x, y, z, à l'échelle s) est loin de cacher le rond : 0 ou moins, elle en cache un bout. ex, ey, ez : l'œil. */
export function ecartCime(x, y, z, s, ex, ey, ez) {
  let dx = x - ex, dz = z - ez;
  const cx = ROND.x - ex, cz = ROND.z - ez, l = Math.max(Math.sqrt(dx * dx + dz * dz), 0.01), e = ey - y; dx /= l; dz /= l;
  // le bout de sol que la cime cache va de a à b mètres devant l'œil ; plus haute que l'œil, elle cache jusqu'à l'horizon
  const a = e > BAS * s + 0.05 ? (l * e) / (e - BAS * s) : 1e3, b = e > HAUT * s + 0.05 ? (l * e) / (e - HAUT * s) : 1e3;
  const t = Math.max(a, Math.min(Math.max(a, b), cx * dx + cz * dz)), u = cx - dx * t, v = cz - dz * t;
  return Math.sqrt(u * u + v * v) - LARGE * s - ROND.rayon;
}
