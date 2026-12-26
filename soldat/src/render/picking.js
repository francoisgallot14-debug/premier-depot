// Toucher quelqu'un, ennemi ou ami : qui est sous le doigt ? Tout se calcule en pixels, avec une marge large.
// La place que prend chaque espèce vient de betes/especes.js (rayon, hauteur). Les relais du Guet se touchent aussi (pickRelais).
import { Vector3 } from 'three';
import { gabarit } from './betes/especes.js';
import { CROC } from './decor/ouvrages.js';

const MARGE_PX = 58;       // un doigt vise mal, surtout quand l'image tourne : on accepte jusqu'à 58 px à côté
const MARGE_GENS = 42;      // les gens ne bougent pas : on les vise mieux, et ils ne prennent pas le doigt destiné au décor
const MARGE_CORPS = 1.3;   // ou 1,3 fois sa demi-largeur à l'écran
const LOIN = 45;           // au-delà, on ne peut pas le choisir (mètres depuis la caméra)
const _a = new Vector3(), _b = new Vector3(), _vu = { ecart: 0, score: 0 };

/** Un corps debout sous le doigt : { ecart (pixels à côté de lui, 0 : dessus), score (le plus petit gagne) }, ou null. */
function vise(state, camera, inv, focal, x, z, haut, rayon, hauteur, marge, xPx, yPx, wPx, hPx) {
  const y = state.map.height(x, z) + haut;
  _a.set(x, y + 0.1, z).applyMatrix4(inv);
  const depth = -_a.z;
  if (depth < 0.4 || _a.length() > LOIN) return null;
  _b.set(x, y + hauteur, z).applyMatrix4(inv);
  if (_b.z > -0.4) return null;
  const r = (rayon * focal) / depth;                    // demi-largeur à l'écran
  toPx(_a, camera, wPx, hPx);
  toPx(_b, camera, wPx, hPx);
  const d = segment(xPx, yPx, _a.x, _a.y, _b.x, _b.y);
  if (d > Math.max(marge, r * MARGE_CORPS)) return null;
  // le plus près du doigt ; si plusieurs corps sont sous le doigt, celui de devant
  _vu.ecart = Math.max(0, d - r * 0.7); _vu.score = _vu.ecart + depth * 0.8;
  return _vu;
}

/**
 * Qui est sous le doigt : un monstre (son numéro), une personne (son nom de code), ou null.
 * Un ennemi qui nous attaque passe avant une personne ; sinon, le plus près du doigt.
 * @param {object} state partie en cours
 * @param {import('three').PerspectiveCamera} camera (matrices à jour)
 * @param {number} xPx @param {number} yPx doigt, en pixels depuis le coin haut gauche du canvas
 * @param {number} wPx @param {number} hPx taille du canvas dans la même unité
 * @param {number|string|null} [choisi] déjà choisi : le toucher ne sert à rien, un autre sous le doigt passe avant
 * @param {boolean} [gens] false : seulement les monstres
 * @param {Map<string, {x: number, z: number}>} [ou] où l'on voit chacun (quelqu'un qui change de place y va à pied) ; sinon, sa place dans la partie
 */
export function pickQui(state, camera, xPx, yPx, wPx, hPx, choisi = null, gens = true, ou = null) {
  const inv = camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  // pixels par mètre à 1 m devant la caméra
  const focal = (hPx / 2) * camera.projectionMatrix.elements[5];
  let best = null, bestScore = Infinity, autre = null, autreScore = Infinity, menace = null, menaceScore = Infinity;
  const note = (id, v) => {
    if (v.score < bestScore) { bestScore = v.score; best = id; }
    if (!v.ecart && id !== choisi && v.score < autreScore) { autreScore = v.score; autre = id; }
  };
  for (const w of state.mobs || state.wolves) {
    if (w.mode === 'dead') continue;
    const size = w.size || 1, g = gabarit(w.espece), v = vise(state, camera, inv, focal, w.x, w.z, w.haut || 0, g.rayon * size, g.hauteur * size, MARGE_PX, xPx, yPx, wPx, hPx);
    if (!v) continue;
    note(w.id, v);
    if ((w.mode === 'chase' || w.mode === 'alert') && v.score < menaceScore) { menaceScore = v.score; menace = w.id; }
  }
  if (gens && state.pnj) for (const p of state.pnj) {
    const l = ou?.get(p.id) || p, v = vise(state, camera, inv, focal, l.x, l.z, 0, 0.42, 1.8, MARGE_GENS, xPx, yPx, wPx, hPx);
    if (v) note(p.id, v);
  }
  const qui = best === choisi && autre != null ? autre : best;
  return typeof qui === 'string' && menace != null ? menace : qui;
}
/**
 * Le relais sous le doigt (son identifiant), ou null. À n'appeler que s'il n'y a personne : la sentinelle postée à côté passe avant son poteau.
 * relais : ceux de la zone, { id, x, z, yaw }.
 */
export function pickRelais(state, relais, camera, xPx, yPx, wPx, hPx) {
  const inv = camera.matrixWorldInverse.copy(camera.matrixWorld).invert(), focal = (hPx / 2) * camera.projectionMatrix.elements[5];
  let best = null, score = Infinity;
  for (const r of relais || []) {
    const x = r.x + Math.cos(r.yaw) * CROC[0] / 2, z = r.z - Math.sin(r.yaw) * CROC[0] / 2, v = vise(state, camera, inv, focal, x, z, 0, 0.4, 1.6, MARGE_GENS, xPx, yPx, wPx, hPx);      // entre le poteau et la lanterne qui pend à côté
    if (v && v.score < score) { score = v.score; best = r.id; }
  }
  return best;
}
/** Seulement les monstres : le numéro de celui qui est sous le doigt, ou null. */
export const pickWolf = (state, camera, xPx, yPx, wPx, hPx, cible = null) => pickQui(state, camera, xPx, yPx, wPx, hPx, cible, false);

function toPx(v, camera, w, h) {
  v.applyMatrix4(camera.projectionMatrix);
  v.set((v.x + 1) * 0.5 * w, (1 - v.y) * 0.5 * h, 0);
}

function segment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
