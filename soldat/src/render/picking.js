// Toucher un loup : quel loup est sous le doigt ? Tout se calcule en pixels, avec une marge large.
import { Vector3 } from 'three';

const MARGE_PX = 58;       // un doigt vise mal, surtout quand l'image tourne : on accepte jusqu'à 58 px à côté
const MARGE_CORPS = 1.3;   // ou 1,3 fois la taille du loup à l'écran
const LOIN = 45;           // au-delà, on ne peut pas le choisir (mètres depuis la caméra)
const _a = new Vector3(), _b = new Vector3();

/**
 * @param {object} state partie en cours
 * @param {import('three').PerspectiveCamera} camera (matrices à jour)
 * @param {number} xPx @param {number} yPx doigt, en pixels depuis le coin haut gauche du canvas
 * @param {number} wPx @param {number} hPx taille du canvas dans la même unité
 * @param {number|null} [cible] loup déjà visé : le toucher ne sert à rien, un autre loup sous le doigt passe avant
 * @returns {number|null} id du loup, ou null
 */
export function pickWolf(state, camera, xPx, yPx, wPx, hPx, cible = null) {
  const inv = camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  // pixels par mètre à 1 m devant la caméra
  const focal = (hPx / 2) * camera.projectionMatrix.elements[5];
  let best = null, bestScore = Infinity, autre = null, autreScore = Infinity;
  for (const w of state.wolves) {
    if (w.mode === 'dead') continue;
    const size = w.size || 1, y = state.map.height(w.x, w.z);
    _a.set(w.x, y + 0.1, w.z).applyMatrix4(inv);
    const depth = -_a.z;
    if (depth < 0.4 || _a.length() > LOIN) continue;
    _b.set(w.x, y + 1.05 * size, w.z).applyMatrix4(inv);
    if (_b.z > -0.4) continue;
    const r = (0.8 * size * focal) / depth;             // demi-longueur du loup à l'écran
    toPx(_a, camera, wPx, hPx);
    toPx(_b, camera, wPx, hPx);
    const d = segment(xPx, yPx, _a.x, _a.y, _b.x, _b.y);
    if (d > Math.max(MARGE_PX, r * MARGE_CORPS)) continue;
    // le plus près du doigt ; si plusieurs corps sont sous le doigt, celui de devant
    const ecart = Math.max(0, d - r * 0.7), score = ecart + depth * 0.8;
    if (score < bestScore) { bestScore = score; best = w.id; }
    if (!ecart && w.id !== cible && score < autreScore) { autreScore = score; autre = w.id; }
  }
  return best === cible && autre != null ? autre : best;
}

function toPx(v, camera, w, h) {
  v.applyMatrix4(camera.projectionMatrix);
  v.set((v.x + 1) * 0.5 * w, (1 - v.y) * 0.5 * h, 0);
}

function segment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
