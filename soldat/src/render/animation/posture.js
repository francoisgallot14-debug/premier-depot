// Une posture = un tableau de nombres, le même pour tous les corps. Rien n'est en mètres :
//   les mains en longueurs de bras (épaule → poignet = 1), les pieds et les hanches en longueurs de jambe (hanche → cheville = 1), les angles en radians.
// Axes du personnage : x vers sa gauche, y en haut, z devant. Une main est donnée depuis SON épaule : elle suit le buste, et le bras n'est jamais trop court.
import * as THREE from 'three';
import { orienteObjet } from '../humains/prises.js';

/** Où commence chaque morceau dans le tableau. */
export const RACINE = 0, HANCHES = 5, BASSIN = 8, TORSE = 11, TETE = 14, MAIN_D = 17, MAIN_G = 25, PIED_D = 33, PIED_G = 38, PRISE = 43, N = 51;
export const QUAT = 3, COUDE = 7;                                                     // dans une main : 3 nombres de place, 4 d'orientation, 1 pour lever le coude
export const DOIGTS_D = PRISE, DOIGTS_G = PRISE + 1, CORDE = PRISE + 2, LIBRE = PRISE + 3, OU = PRISE + 4, CANNE = PRISE + 5, POSEE = PRISE + 6, BOUCHE = PRISE + 7;
//                                                                                       CORDE : arc tendu (0 à 1). LIBRE : l'autre main rejoint l'arme (0 à 1), à la hauteur OU (m) de la poignée.
//                                                                                       CANNE : le bâton glisse dans la main jusqu'à toucher le sol (0 à 1).
//                                                                                       POSEE : l'épée. 0 : en main ; 1 : la main la plante à sa droite ; 2 : elle y reste, la main est libre.
//                                                                                       BOUCHE : la main porte le pain à la bouche. 1 : la droite ; −1 : la gauche.
const CHAMPS = { racine: RACINE, hanches: HANCHES, bassin: BASSIN, torse: TORSE, tete: TETE, piedD: PIED_D, piedG: PIED_G, prise: PRISE };
const QUATS = [MAIN_D + QUAT, MAIN_G + QUAT];

// ───────── Orienter une main ─────────
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
const contre = (famille, cote) => orienteObjet(famille, cote, new THREE.Quaternion()).invert(), droit = (a, b) => a.addScaledVector(b, -a.dot(b)).normalize();
const AU_REPOS = { epee: contre('epee', 'r'), baton: contre('baton', 'r'), arc: contre('arc', 'l'), bouclier: contre('bouclier', 'l') };
const fin = (famille) => Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(AU_REPOS[famille]).toArray();
/** L'épée ou le bâton : `dir` = vers la pointe, `poing` = où vont les phalanges (dans le prolongement de l'avant-bras). */
const tige = (famille) => (dir, poing) => { Y.fromArray(dir).normalize(); droit(X.fromArray(poing), Y); Z.crossVectors(X, Y); return fin(famille); };
export const epee = tige('epee'), baton = tige('baton');
/** Le bouclier : `face` = vers où il protège, `haut` = son bord du haut (côté du pouce). L'avant-bras est couché derrière. */
export const bouclier = (face, haut = [0, 1, 0]) => { Z.fromArray(face).normalize(); droit(Y.fromArray(haut), Z); X.crossVectors(Y, Z); return fin('bouclier'); };
/** L'arc : `vise` = là où part la flèche, `haut` = la branche du haut. */
export const arc = (vise, haut = [0, 1, 0]) => { Z.fromArray(vise).normalize(); droit(Y.fromArray(haut), Z); X.crossVectors(Y, Z); return fin('arc'); };
/** Une main vide : `doigts` = là où ils pointent, `pouce` = son côté. cote : −1 à droite, 1 à gauche. */
export function vide(cote, doigts, pouce) { X.fromArray(doigts).normalize(); droit(Z.fromArray(pouce), X); if (cote < 0) X.negate(); Y.crossVectors(Z, X); return Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)).toArray(); }

// ───────── Fabriquer une posture ─────────
/**
 * Ce qui n'est pas précisé vient de `base` (ou 0).
 * d, g : la main droite, la gauche : [place, orientation, coude]. coude > 0 : il se lève. prise : [doigts droits, doigts gauches, corde, main libre, où, canne, posée, bouche].
 */
export function posture(o, base = null) {
  const p = new Float32Array(N);
  if (base) p.set(base); else { for (const q of QUATS) p[q + 3] = 1; p[DOIGTS_D] = p[DOIGTS_G] = 1; }
  for (const k in CHAMPS) if (o[k]) p.set(o[k], CHAMPS[k]);
  for (const [k, m] of [['d', MAIN_D], ['g', MAIN_G]]) if (o[k]) { p.set(o[k][0], m); if (o[k][1]) p.set(o[k][1], m + QUAT); p[m + COUDE] = o[k][2] || 0; }
  return p;
}
/** Longueur d'un vecteur (Math.hypot alloue à chaque appel, une racine non). */
export const norme = (x, y = 0, z = 0, w = 0) => Math.sqrt(x * x + y * y + z * z + w * w);
export function normalise(p) { for (const q of QUATS) { const l = norme(p[q], p[q + 1], p[q + 2], p[q + 3]) || 1; p[q] /= l; p[q + 1] /= l; p[q + 2] /= l; p[q + 3] /= l; } }

/** Suite de postures dans le temps, reliées par une courbe douce. `cles` : [[temps, posture, arrêt ?], …]. */
export function geste(cles) {
  const t = cles.map((c) => c[0]), p = cles.map((c) => Float32Array.from(c[1])), n = t.length;
  for (let i = 1; i < n; i++) for (const q of QUATS) {   // toujours par le plus court chemin
    let d = 0; for (let k = 0; k < 4; k++) d += p[i][q + k] * p[i - 1][q + k];
    if (d < 0) for (let k = 0; k < 4; k++) p[i][q + k] *= -1;
  }
  const m = p.map((_, i) => { const v = new Float32Array(N); if (i > 0 && i < n - 1 && !cles[i][2]) for (let k = 0; k < N; k++) v[k] = (p[i + 1][k] - p[i - 1][k]) / (t[i + 1] - t[i - 1]); return v; });
  return { t, p, m, fin: t[n - 1] };
}
/** Change la vitesse d'un geste : l'instant `de` tombe à `a`, et la fin `fin0` à `fin1`. */
export const etire = (t, de, a, fin0, fin1) => (t <= de ? t * a / de : a + (t - de) * (fin1 - a) / Math.max(1e-3, fin0 - de));
export function lis(g, time, out) {
  const { t, p, m } = g, n = t.length;
  if (time <= t[0]) { out.set(p[0]); return out; }
  if (time >= t[n - 1]) { out.set(p[n - 1]); return out; }
  let i = 0; while (time > t[i + 1]) i++;
  const h = t[i + 1] - t[i], s = (time - t[i]) / h, s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s) * h, c = -2 * s3 + 3 * s2, d = (s3 - s2) * h;
  const p0 = p[i], p1 = p[i + 1], m0 = m[i], m1 = m[i + 1];
  for (let k = 0; k < N; k++) out[k] = a * p0[k] + b * m0[k] + c * p1[k] + d * m1[k];
  normalise(out);
  return out;
}

// ───────── Mélanger : un poids par morceau du corps ─────────
export function mele(p, s, a, b, w) { for (let k = a; k < b; k++) p[k] += (s[k] - p[k]) * w; }
export function meleMain(p, s, m, w) {
  mele(p, s, m, m + QUAT, w); p[m + COUDE] += (s[m + COUDE] - p[m + COUDE]) * w;
  const q = m + QUAT, sg = p[q] * s[q] + p[q + 1] * s[q + 1] + p[q + 2] * s[q + 2] + p[q + 3] * s[q + 3] < 0 ? -1 : 1;
  for (let k = q; k < q + 4; k++) p[k] += (s[k] * sg - p[k]) * w;
}
/** Le haut du corps. */
export function meleHaut(p, s, w, tete = 1) {
  if (w <= 0) return;
  mele(p, s, TORSE, TETE, w); mele(p, s, TETE, MAIN_D, w * tete); meleMain(p, s, MAIN_D, w); meleMain(p, s, MAIN_G, w); mele(p, s, PRISE, N, w); normalise(p);
}
export function meleTout(p, s, w) { if (w > 0) { mele(p, s, RACINE, TORSE, w); meleHaut(p, s, w); mele(p, s, PIED_D, PRISE, w); } }
export function ajoute(p, s, a, b, w) { for (let k = a; k < b; k++) p[k] += s[k] * w; }

// ───────── Petits outils ─────────
export const TAU = Math.PI * 2;
export const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
export const doux = (x, a, b) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const tour = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
export const vers = (dt, vitesse) => 1 - Math.exp(-dt * vitesse);
