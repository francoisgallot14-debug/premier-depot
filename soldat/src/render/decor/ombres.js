// Silhouettes d'ombre des arbres.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { sin, cos, hypot, PI } from './outils.js';

// ───────────────────────── Silhouettes d'ombre ─────────────────────────
// Vu du soleil, un feuillage est un disque dentelé et un tronc un rectangle : très peu de triangles.

/** Repère face au soleil S : [axe horizontal, axe vertical]. */
export function axesSoleil(S) { const X = new THREE.Vector3(0, 1, 0).cross(S).normalize(); return [X, S.clone().cross(X)]; }

/** Matrice d'une silhouette. Avec `tour`, disque face au soleil ; sinon rectangle debout. */
export function matSilhouette(S, [X, Y], x, y, z, r, ry, tour) {
  if (tour === undefined) return [X.x * r, X.y * r, X.z * r, 0, 0, ry, 0, 0, S.x, S.y, S.z, 0, x, y, z, 1];
  const h = hypot(r * hypot(Y.x, Y.z), ry * Y.y), c = cos(tour), s = sin(tour);
  const a = [X.x * r, X.y * r, X.z * r], b = [Y.x * h, Y.y * h, Y.z * h];
  return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s, 0, b[0] * c - a[0] * s, b[1] * c - a[1] * s, b[2] * c - a[2] * s, 0, S.x, S.y, S.z, 0, x, y, z, 1];
}

export function disqueFeuillu() {
  const rng = createRng(61), p = [0, 0, 0], idx = [], K = 7;
  for (let k = 0; k < K; k++) { const a = (k / K) * PI * 2, r = rng.range(0.66, 0.9); p.push(cos(a) * r, sin(a) * r, 0); idx.push(0, 1 + k, 1 + ((k + 1) % K)); }
  for (let k = 0; k < 12; k++) {       // feuilles détachées sur le pourtour : la lumière passe entre elles
    const a = (k / 12) * PI * 2 + rng.range(-0.15, 0.15), r = rng.range(0.82, 1.08), t = rng.range(0.13, 0.24), b = rng.range(0, 6.28), n = p.length / 3;
    for (const [q, w] of [[0, 1], [2.3, 0.75], [4.0, 0.75]]) p.push(cos(a) * r + cos(b + q) * t * w, sin(a) * r + sin(b + q) * t * w, 0);
    idx.push(n, n + 1, n + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}

/**
 * Matières de la carte d'ombres, une par façon de dessiner (en série, à l'unité). Sans elles, three.js prête la même à tout le monde,
 * corps animés compris, et refait sa fiche à chaque changement, donc à chaque image.
 */
const profondeur = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
export const OMBRE_SERIE = profondeur(), OMBRE_SIMPLE = profondeur();
