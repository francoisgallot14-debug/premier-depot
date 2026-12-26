// Le loup : modèle (volumes lissés + touffes de fourrure à facettes) et animation calculée.
// Un seul maillage par loup, géométrie partagée entre les loups du même pelage.
import * as THREE from 'three';
import { buildRig, cle } from './rig.js';
import { LOUP } from '../core/data.js';
import { envolDe, prochainCoup } from './betes/temps.js';

const { sin, cos, abs, min, max, sign, PI, hypot, atan2, acos, exp, floor } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ───────────────────────── Couleurs ─────────────────────────

const PELAGES = [
  { // gris ardoise
    dos: 0x323b4a, flanc: 0x6d7b8e, ventre: 0xd3d4cd, tete: 0x5c697b, masque: 0x353e4d, museau: 0xdcdad0,
    pattes: 0xc2beb4, bout: 0x232933, oreille: 0x2f3745, dedans: 0x9a7f80, collier: 0x8b98a8, poitrail: 0xd9dad3,
  },
  { // gris brun
    dos: 0x43352b, flanc: 0x8b7461, ventre: 0xe3d5ba, tete: 0x7b6552, masque: 0x46382e, museau: 0xe8dcc4,
    pattes: 0xc9b495, bout: 0x2c231d, oreille: 0x3c2f27, dedans: 0xa9837a, collier: 0xa68e75, poitrail: 0xeadfc6,
  },
  { // presque noir, poitrail argenté
    dos: 0x191c25, flanc: 0x353b49, ventre: 0x7f8896, tete: 0x2c313d, masque: 0x1a1d26, museau: 0x8d96a3,
    pattes: 0x4b5261, bout: 0x12141a, oreille: 0x1a1d26, dedans: 0x73606a, collier: 0x4c5464, poitrail: 0xc3cad4,
  },
  { // loup des neiges : givre sur le dos, presque blanc
    dos: 0x8297b0, flanc: 0xb9c7d5, ventre: 0xe6edf1, tete: 0xa9b9ca, masque: 0x667a94, museau: 0xe9eff2,
    pattes: 0xdce6ec, bout: 0x55687f, oreille: 0x667a94, dedans: 0x9c8a98, collier: 0xd3dfe8, poitrail: 0xf2f6f8,
  },
  { // Croc-Gris : cendre et fer, les pattes et la gueule vidées de leur couleur
    dos: 0x1b1d24, flanc: 0x3f434c, ventre: 0x7d868d, tete: 0x3a3e46, masque: 0x16181e, museau: 0xa9b6bd,
    pattes: 0xa3b0b8, bout: 0x101116, oreille: 0x191b21, dedans: 0x5f535a, collier: 0x5d636c, poitrail: 0x98a4ab,
  },
];
export const NEIGES = 3, CROC_GRIS = 4;    // numéros des deux derniers pelages : ils ne se tirent pas au hasard
const LUEUR = new THREE.Color().setRGB(0.22, 0.80, 1.60, THREE.LinearSRGBColorSpace);  // yeux creux des bêtes blêmies ; au-delà de 1 : luit dans l'ombre
const COEUR = new THREE.Color().setRGB(0.95, 1.75, 2.30, THREE.LinearSRGBColorSpace);
const NOIR = new THREE.Color(0x14131a);
const TRUFFE = new THREE.Color(0x1d1b22);
const CROC = new THREE.Color(0xfff6e2).multiplyScalar(1.15);
const GUEULE = new THREE.Color(0x6e1f28);
const LANGUE = new THREE.Color(0xc65a62);
const GRIFFE = new THREE.Color(0x26242b);

const palettes = PELAGES.map((p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, new THREE.Color(v)])));
const mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

// ───────────────────────── Squelette ─────────────────────────
// Repère du modèle : pieds à y = 0, regarde vers +z, gauche = +x. Toutes les rotations de repos sont nulles.

const OS = [ // nom, parent, position dans le repère du modèle
  ['root', null, 0, 0, 0],
  ['core', 'root', 0, 0.78, -0.08],
  ['pelvis', 'core', 0, 0.80, -0.24],
  ['chest', 'core', 0, 0.79, 0.06],
  ['neck', 'chest', 0, 0.87, 0.36],
  ['head', 'neck', 0, 1.05, 0.56],
  ['jaw', 'head', 0, 0.985, 0.62],
  ['lip', 'head', 0, 1.00, 0.76],
  ['eyes', 'head', 0, 1.106, 0.72],
  ['earL', 'head', 0.098, 1.165, 0.585], ['earR', 'head', -0.098, 1.165, 0.585],
  ['crinN', 'neck', 0, 1.02, 0.44], ['crinG', 'chest', 0, 0.96, 0.27], ['crinD', 'chest', 0, 0.90, 0.11],
  ['tail1', 'pelvis', 0, 0.85, -0.62], ['tail2', 'tail1', 0, 0.85, -0.77],
  ['tail3', 'tail2', 0, 0.85, -0.93], ['tail4', 'tail3', 0, 0.85, -1.09],
];
const PATTES = { // articulations (x compté du côté gauche)
  avant: [['scap', 0.095, 0.84, 0.17], ['arm', 0.115, 0.655, 0.285], ['fore', 0.12, 0.475, 0.175], ['past', 0.12, 0.205, 0.205], ['fpaw', 0.12, 0.05, 0.225]],
  arriere: [['thigh', 0.10, 0.745, -0.43], ['shin', 0.115, 0.52, -0.315], ['meta', 0.115, 0.275, -0.555], ['hpaw', 0.115, 0.05, -0.515]],
};
for (const c of ['L', 'R']) {
  const s = c === 'L' ? 1 : -1;
  for (const [chaine, parent] of [[PATTES.avant, 'chest'], [PATTES.arriere, 'pelvis']]) {
    chaine.forEach(([n, x, y, z], i) => OS.push([n + c, i ? chaine[i - 1][0] + c : parent, x * s, y, z]));
  }
}
const REPOS = Object.fromEntries(OS.map(([n, , x, y, z]) => [n, new THREE.Vector3(x, y, z)]));

// ───────────────────────── Outils de modelage ─────────────────────────

/** Un point d'un anneau : [z, y, inclinaison, demi-largeur, haut, bas, position le long des os, exposant, x]. */
const RING = (r, i) => r[i] ?? (i === 7 ? 2.2 : 0);

/** Point de la surface d'un volume (k = rang de l'anneau, peut être fractionnaire ; a = angle, π/2 = dessus). */
function surface(rings, k, a) {
  const i = clamp(floor(k), 0, rings.length - 2), t = k - i, A = rings[i], B = rings[i + 1];
  const g = (j) => lerp(RING(A, j), RING(B, j), t);
  const [z, y, tau, w, up, dn, j, e, x] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(g);
  const c = cos(a), s = sin(a), q = 2 / e, h = s > 0 ? up : dn;
  const u = w * sign(c) * abs(c) ** q, v = h * sign(s) * abs(s) ** q;
  const p = new THREE.Vector3(x + u, y + v * cos(tau), z - v * sin(tau));
  const nu = c / w, nv = s / h;
  const n = new THREE.Vector3(nu, nv * cos(tau), -nv * sin(tau)).normalize();
  const d = new THREE.Vector3(0, sin(tau), cos(tau));
  return { p, n, d, j };
}

/** Volume lissé tendu sur des anneaux, coupé en morceaux là où il change d'os. */
function loft(parts, chain, base, seg, paint, o = {}) {
  // un anneau de plus à chaque passage d'un os au suivant
  const rings = [base[0]];
  for (let k = 1; k < base.length; k++) {
    const A = base[k - 1], B = base[k], j0 = RING(A, 6), j1 = RING(B, 6), m = floor(j0 + 1e-6) + 1;
    if (j1 > m + 1e-6) rings.push([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (i === 6 ? m : lerp(RING(A, i), RING(B, i), (m - j0) / (j1 - j0)))));
    rings.push(B);
  }
  const pos = [], idx = [], col = [], jj = [], R = rings.length;
  const add = (p, c, j) => { pos.push(p.x, p.y, p.z); col.push(c); jj.push(j); };
  rings.forEach((r, k) => {
    for (let i = 0; i < seg; i++) {
      const a = (i + (o.shift || 0)) / seg * PI * 2;
      const { p } = surface(rings, k, a);
      if (o.deform) o.deform(p, k, a);
      add(p, paint(p, a, k), RING(r, 6));
    }
  });
  for (let k = 0; k < R - 1; k++) for (let i = 0; i < seg; i++) {
    const a = k * seg + i, b = k * seg + (i + 1) % seg;
    idx.push(a, b, b + seg, a, b + seg, a + seg);
  }
  for (const [k, on] of [[0, o.capA ?? 0.3], [R - 1, o.capB ?? 0.3]]) { // bouts arrondis
    if (on === false) continue;
    const r = rings[k], tau = RING(r, 2), out = (k ? 1 : -1) * on * r[3], c = pos.length / 3;
    const p = new THREE.Vector3(RING(r, 8), r[1] + (RING(r, 4) - RING(r, 5)) * 0.5 * cos(tau) + sin(tau) * out, r[0] - (RING(r, 4) - RING(r, 5)) * 0.5 * sin(tau) + cos(tau) * out);
    add(p, paint(p, 0, k), RING(r, 6));
    for (let i = 0; i < seg; i++) {
      const a = k * seg + i, b = k * seg + (i + 1) % seg;
      if (k) idx.push(a, b, c); else idx.push(b, a, c);
    }
  }
  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  full.setIndex(idx);
  full.computeVertexNormals();
  // morceaux par paire d'os
  const groups = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const lo = min(jj[idx[t]], jj[idx[t + 1]], jj[idx[t + 2]]), hi = max(jj[idx[t]], jj[idx[t + 1]], jj[idx[t + 2]]);
    const b = min(floor(lo + 1e-6), chain.length - 1);
    if (hi - b > 1.0001) throw new Error(`anneaux trop écartés sur ${chain[b]} (${lo} → ${hi})`);
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b).push(idx[t], idx[t + 1], idx[t + 2]);
  }
  const N = full.attributes.normal;
  for (const [b, tri] of groups) {
    const own = REPOS[chain[b]], P = [], Q = [], map = new Map();
    for (const i of tri) {
      const v = [0, 1, 2].map((c) => Math.fround(pos[i * 3 + c] - own.getComponent(c)));
      P.push(...v); Q.push(N.getX(i), N.getY(i), N.getZ(i));
      map.set(v.join(), { c: col[i], w: jj[i] - b });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3));
    const at = (x, y, z) => map.get(`${x},${y},${z}`);
    const part = { geo: g, bone: chain[b], color: (x, y, z) => at(x, y, z).c, flat: o.flat, outline: o.outline };
    if (chain[b + 1]) part.blend = { to: chain[b + 1], weight: (x, y, z) => at(x, y, z).w };
    parts.push(part);
  }
}

/** Forme simple donnée dans le repère du modèle, collée à un os. La forme nous est donnée : on la déplace telle quelle. */
function solid(parts, bone, geo, color, o = {}) {
  const b = REPOS[bone];
  const g = geo.translate(-b.x, -b.y, -b.z);
  const c = typeof color === 'function' ? (x, y, z) => color(x + b.x, y + b.y, z + b.z) : color;
  parts.push({ geo: g, bone, color: c, ...o });
}

/**
 * Touffe de fourrure : mèche plate et pointue. Elle emprunte la lumière du corps dessous (ses normales) :
 * on lit une fourrure, pas des écailles.
 * p = racine, n = vers l'extérieur, d = direction, len/wid/thk = taille, lift = écart de la pointe,
 * doux = part de la lumière du corps (1 : fondue dans le pelage, 0 : facettes franches).
 */
function tuft(p, n, d, len, wid, thk, lift, root, tip, doux = 0.45) {
  const dir = d.clone().addScaledVector(n, -d.dot(n)).normalize();
  const s = new THREE.Vector3().crossVectors(n, dir);
  const at = (l, su, nu) => p.clone().addScaledVector(dir, l * len).addScaledVector(s, su * wid).addScaledVector(n, nu);
  const v = [ // la racine est enfoncée dans le corps : on ne voit sortir que la mèche
    at(-0.12, 0.46, -thk * 1.0), at(-0.12, 0, -thk * 0.45), at(-0.12, -0.46, -thk * 1.0), at(-0.12, 0, -thk * 1.8),
    at(0.45, 0.42, lift * 0.35 - thk * 0.25), at(0.42, 0, lift * 0.42 + thk * 0.6), at(0.45, -0.42, lift * 0.35 - thk * 0.25), at(0.45, 0, lift * 0.2 - thk * 0.9),
    at(1, 0, lift),
  ];
  const f = [];
  for (let i = 0; i < 4; i++) {
    const a = i, b = (i + 1) % 4;
    f.push(a, b, b + 4, a, b + 4, a + 4, a + 4, b + 4, 8);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flatMap((q) => [q.x, q.y, q.z]), 3));
  g.setIndex(f);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  const N = g.attributes.normal, m = new THREE.Vector3();
  for (let i = 0; i < N.count; i++) { m.fromBufferAttribute(N, i).lerp(n, doux).normalize(); N.setXYZ(i, m.x, m.y, m.z); }
  const L = len;
  const color = (x, y, z) => {
    const t = ((x - p.x) * dir.x + (y - p.y) * dir.y + (z - p.z) * dir.z) / L;
    return mix(root, tip, smooth(0.15, 1, t));
  };
  return { g, color };
}

// ───────────────────────── Modèle ─────────────────────────

// anneaux : z, y, inclinaison, demi-largeur, haut, bas, os, exposant
const CORPS = [
  [-0.645, 0.80, 0, 0.060, 0.05, 0.07, 0],
  [-0.61, 0.79, 0, 0.115, 0.085, 0.12, 0],
  [-0.53, 0.78, 0, 0.150, 0.112, 0.16, 0],
  [-0.41, 0.78, 0, 0.162, 0.122, 0.170, 0],
  [-0.29, 0.785, 0, 0.148, 0.115, 0.158, 0.35],
  [-0.17, 0.785, 0, 0.146, 0.118, 0.172, 0.8],
  [-0.08, 0.780, 0, 0.162, 0.130, 0.205, 1],
  [0.04, 0.770, 0, 0.180, 0.148, 0.245, 1.4],
  [0.16, 0.765, 0, 0.198, 0.178, 0.285, 2],
  [0.27, 0.780, 0.1, 0.205, 0.195, 0.292, 2],
  [0.36, 0.820, 0.4, 0.198, 0.192, 0.265, 2.3],
  [0.43, 0.890, 0.68, 0.182, 0.176, 0.225, 2.7],
  [0.49, 0.955, 0.7, 0.162, 0.158, 0.190, 3],
  [0.54, 1.010, 0.6, 0.140, 0.135, 0.150, 3.4],
  [0.59, 1.040, 0.4, 0.110, 0.105, 0.110, 4],
];
const HY = 1.05, HZ = 0.56; // origine de la tête
const CRANE = [
  [HZ - 0.06, HY + 0.02, 0, 0.090, 0.090, 0.085, 0, 2],
  [HZ - 0.02, HY + 0.025, 0, 0.132, 0.125, 0.115, 0, 2.1],
  [HZ + 0.05, HY + 0.03, 0, 0.156, 0.142, 0.128, 0, 2.3],
  [HZ + 0.12, HY + 0.028, 0, 0.146, 0.124, 0.122, 0, 2.4],
  [HZ + 0.170, HY + 0.008, 0, 0.104, 0.084, 0.096, 0, 2.5],
  [HZ + 0.212, HY - 0.008, 0, 0.086, 0.062, 0.070, 0, 2.8],
  [HZ + 0.280, HY - 0.016, 0, 0.077, 0.056, 0.056, 0, 3],
  [HZ + 0.345, HY - 0.020, 0, 0.071, 0.053, 0.050, 0, 3],
  [HZ + 0.390, HY - 0.021, 0, 0.058, 0.044, 0.042, 0, 2.6],
];
const MACHOIRE = [
  [HZ + 0.03, HY - 0.082, 0, 0.078, 0.02, 0.050, 0, 2.4],
  [HZ + 0.10, HY - 0.084, 0, 0.092, 0.018, 0.060, 0, 2.4],
  [HZ + 0.19, HY - 0.074, 0, 0.075, 0.012, 0.055, 0, 2.6],
  [HZ + 0.27, HY - 0.068, 0, 0.063, 0.010, 0.048, 0, 2.8],
  [HZ + 0.335, HY - 0.066, 0, 0.054, 0.009, 0.040, 0, 2.6],
  [HZ + 0.365, HY - 0.065, 0, 0.034, 0.006, 0.024, 0, 2.2],
];
const QUEUE = [ // de la pointe vers la base
  [-1.27, 0.85, 0, 0.012, 0.012, 0.012, 0],
  [-1.21, 0.85, 0, 0.046, 0.048, 0.048, 0],
  [-1.12, 0.85, 0, 0.076, 0.080, 0.080, 0.4],
  [-1.01, 0.85, 0, 0.092, 0.096, 0.098, 1],
  [-0.88, 0.85, 0, 0.088, 0.090, 0.094, 1.7],
  [-0.77, 0.85, 0, 0.070, 0.070, 0.076, 2.4],
  [-0.68, 0.85, 0, 0.056, 0.055, 0.060, 3],
  [-0.58, 0.84, 0, 0.050, 0.045, 0.055, 3.5],
];
const D = -PI / 2;
// pattes : z, y, inclinaison, demi-largeur, avant, arrière, os, exposant, x
const PATTE_AV = [
  [0.19, 0.83, D, 0.045, 0.06, 0.07, 0, 2, 0.115],
  [0.23, 0.74, D, 0.072, 0.095, 0.105, 0.3, 2, 0.135],
  [0.245, 0.64, D, 0.078, 0.098, 0.110, 1, 2, 0.142],
  [0.215, 0.55, D + 0.15, 0.066, 0.078, 0.092, 1.5, 2, 0.136],
  [0.185, 0.475, D, 0.051, 0.057, 0.068, 2, 2, 0.128],
  [0.185, 0.38, D - 0.08, 0.039, 0.045, 0.047, 2, 2.2, 0.122],
  [0.198, 0.27, D - 0.08, 0.030, 0.034, 0.033, 2.2, 2.2, 0.12],
  [0.207, 0.205, D - 0.1, 0.035, 0.039, 0.034, 2.6, 2.2, 0.12],
  [0.214, 0.14, D - 0.12, 0.030, 0.033, 0.033, 3, 2.2, 0.12],
  [0.226, 0.075, D - 0.1, 0.036, 0.039, 0.036, 3.4, 2.2, 0.12],
  [0.232, 0.04, D, 0.034, 0.038, 0.034, 4, 2.2, 0.12],
];
const PATTE_AR = [
  [-0.45, 0.83, D, 0.05, 0.10, 0.09, 0, 2, 0.095],
  [-0.425, 0.75, D, 0.080, 0.150, 0.130, 0, 2, 0.112],
  [-0.40, 0.66, D, 0.086, 0.145, 0.130, 0.15, 2, 0.122],
  [-0.375, 0.575, D - 0.1, 0.074, 0.108, 0.115, 0.6, 2, 0.124],
  [-0.385, 0.49, D - 0.75, 0.056, 0.072, 0.080, 1, 2, 0.121],
  [-0.445, 0.405, D - 0.85, 0.042, 0.050, 0.055, 1, 2, 0.117],
  [-0.505, 0.325, D - 0.75, 0.032, 0.036, 0.041, 1.3, 2.2, 0.115],
  [-0.547, 0.27, D - 0.25, 0.033, 0.036, 0.043, 1.65, 2.2, 0.115],
  [-0.545, 0.20, D + 0.15, 0.029, 0.032, 0.033, 2, 2.2, 0.115],
  [-0.527, 0.12, D + 0.2, 0.029, 0.032, 0.032, 2.2, 2.2, 0.115],
  [-0.513, 0.075, D + 0.1, 0.035, 0.038, 0.036, 2.5, 2.2, 0.115],
  [-0.505, 0.04, D, 0.034, 0.038, 0.034, 3, 2.2, 0.115],
];

function ellipsoid(x, y, z, sx, sy, sz, a = 8, b = 6, rx = 0, ry = 0, rz = 0) {
  return new THREE.SphereGeometry(1, a, b).scale(sx, sy, sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
}

/** Croc-Gris a son corps à lui : poitrail et garrot énormes, pattes épaisses. */
const large = (rings, f) => rings.map((r) => { const k = f(r), q = [...r]; for (const i of [3, 4, 5]) q[i] *= k; return q; });
const CORPS_CROC = large(CORPS, (r) => 1.04 + 0.26 * smooth(-0.15, 0.2, r[0]) * smooth(0.62, 0.42, r[0])), AV_CROC = large(PATTE_AV, () => 1.26), AR_CROC = large(PATTE_AR, () => 1.16);

function buildParts(C, croc = false) {
  const parts = [], CORPS_ = croc ? CORPS_CROC : CORPS;
  // hachage stable pour varier les mèches
  let seed = 5;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

  // ── corps, cou
  const paintBody = (p, a) => {
    const h = sin(a), z = p.z;
    const light = mix(C.ventre, C.poitrail, smooth(0.1, 0.4, z));
    const c = mix(C.flanc, C.dos, smooth(0.42, 0.88, h + smooth(-0.3, -0.62, z) * 0.12));
    return c.lerp(light, smooth(-0.35, -0.8, h));
  };
  const body = ['pelvis', 'core', 'chest', 'neck', 'head'];
  loft(parts, body, CORPS_, 14, paintBody);
  const onBody = (k, a, len, wid, o = {}) => {
    const s = surface(CORPS_, k, a);
    const back = s.d.clone().multiplyScalar(-1).addScaledVector(DOWN, o.down ?? 0.3);
    if (o.side) back.x += o.side * sign(cos(a));
    const base = o.root || paintBody(s.p, a);
    const { g, color } = tuft(s.p, s.n, back, len, wid, o.thk ?? 0.03, o.lift ?? 0.05, base, o.tip || base, o.doux ?? 0.9);
    const j = o.bone ? null : s.j, b = o.bone || body[floor(j + 1e-6)];
    const w = j == null ? 0 : j - floor(j + 1e-6);
    solid(parts, b, g, color, { meche: true, outline: o.outline, ...(w > 0.02 ? { blend: { to: body[floor(j + 1e-6) + 1], weight: () => w } } : {}) });
  };

  // ── collier : deux rangs de grosses mèches, plus longues vers le poitrail
  const rows = croc ? [[7.4, 11, 0.36, 0.17, 0], [8.4, 13, 0.42, 0.17, 0.5], [9.4, 13, 0.46, 0.17, 0], [10.4, 13, 0.46, 0.16, 0.5], [11.4, 11, 0.40, 0.15, 0], [12.4, 9, 0.30, 0.14, 0.5]] : [[9.7, 7, 0.34, 0.25, 0.5], [11.6, 7, 0.30, 0.22, 0]];
  for (const [k, n, len, wid, shift] of rows) {
    for (let i = 0; i < n; i++) {
      const a = (i + shift) / n * PI * 2 + PI / 2;
      const h = sin(a), low = smooth(0.2, -0.9, h);
      if (h > 0.86) continue; // le dessus est pris par l'échine
      const bord = h < -0.55;  // le trait sombre ne garde que les mèches qui dépassent du corps
      const tip = mix(mix(C.collier, C.dos, smooth(0.2, 0.9, h)), C.poitrail, smooth(0.05, -0.6, h));
      const root = mix(C.flanc, C.collier, 0.2).lerp(mix(C.poitrail, C.collier, 0.55), smooth(-0.2, -0.8, h)).lerp(C.dos, smooth(0.4, 0.95, h));
      onBody(k + rnd(-0.1, 0.1), a, len * (0.9 + low * 0.35) * rnd(0.92, 1.1), wid * rnd(0.95, 1.1), { down: 0.55 + low * 0.5, lift: croc ? 0.075 : 0.045, thk: 0.032, root: croc ? mix(root, C.dos, 0.45) : root, tip: mix(tip, root, 0.35), outline: bord });
    }
  }
  // ── échine : mèches qui se dressent quand il grogne
  for (const [k, len, wid, deg, bone] of [
    [12.4, 0.21, 0.13, 9, 'crinN'], [11.6, 0.21, 0.13, -10, 'crinN'],
    [10.6, 0.23, 0.14, 9, 'crinG'], [9.7, 0.23, 0.14, -10, 'crinG'],
    [8.7, 0.23, 0.135, 9, 'crinD'], [7.8, 0.22, 0.13, -9, 'crinD'],
  ]) {
    onBody(k, (90 - deg) * PI / 180, len * rnd(0.92, 1.08) * (croc ? 1.65 : 1), wid * (croc ? 1.15 : 1), { bone, down: 0.05, lift: croc ? 0.12 : 0.035, thk: 0.026, doux: 0.3, root: C.dos, tip: C.bout });
  }
  // ── quelques mèches sur les flancs, le ventre, la croupe
  for (const s of [1, -1]) {
    const A = (deg) => (s > 0 ? deg : 180 - deg) * PI / 180;
    // manteau sombre du dos : son bord en dents de scie
    for (const [k, deg, len, wid] of [[8.0, 52, 0.23, 0.17], [6.9, 47, 0.23, 0.17], [5.8, 52, 0.22, 0.17], [4.7, 47, 0.20, 0.16], [3.6, 52, 0.17, 0.14]]) {
      onBody(k, A(deg), len, wid, { down: 1.1, lift: 0.012, thk: 0.02, tip: mix(C.dos, C.flanc, 0.3), outline: false });
    }
    onBody(7.8, A(-52), 0.20, 0.14, { down: 0.4, tip: C.ventre });
    onBody(6.4, A(-64), 0.18, 0.12, { down: 0.45, tip: C.ventre });
  }

  // ── tête
  const paintHead = (p, a) => {
    const h = sin(a), z = p.z - HZ, x = abs(p.x);
    let c = mix(C.tete, C.masque, smooth(0.45, 0.95, h) * 0.85);
    c.lerp(C.museau, smooth(0.22, -0.35, h) * smooth(0.0, 0.12, z));            // joues claires
    if (z > 0.18) c = mix(C.museau, C.masque, smooth(0.6, 0.97, h) * 0.9);       // chanfrein sombre
    if (z > 0.12 && z < 0.37 && h < -0.8) c = GUEULE.clone();                              // palais
    return c.lerp(C.masque, smooth(0.06, 0.02, x) * smooth(0.5, 0.8, h) * 0.6);
  };
  loft(parts, ['head'], CRANE, 12, paintHead, { capB: 0.25 });
  loft(parts, ['jaw'], MACHOIRE, 8, (p, a) => (sin(a) > 0.3 ? GUEULE : mix(C.museau, C.ventre, 0.4)), { capA: 0.1, capB: 0.3 });
  solid(parts, 'jaw', ellipsoid(0, HY - 0.056, HZ + 0.22, 0.040, 0.011, 0.11, 6, 4), LANGUE, { outline: false });
  solid(parts, 'head', ellipsoid(0, HY + 0.008, HZ + 0.400, 0.042, 0.032, 0.028, 8, 6), (x, y, z) => (y > HY + 0.021 && z > HZ + 0.40 ? new THREE.Color(0x5b5966) : TRUFFE));

  for (const s of [1, -1]) {
    // yeux : creux sombre, lueur pâle sans pupille ; posés sur le crâne
    const q = surface(CRANE, 3.70, s > 0 ? 0.66 : PI - 0.66);
    const n = q.n.clone().lerp(new THREE.Vector3(0.22 * s, 0.05, 1), 0.42).normalize();
    const turn = new THREE.Matrix4().lookAt(n, new THREE.Vector3(), new THREE.Vector3(-0.44 * s, 1, 0));
    const eye = (bone, out, sx, sy, sz, a, b, dx, color) => solid(parts, bone, new THREE.SphereGeometry(1, a, b).scale(sx, sy, sz)
      .translate(dx, 0, 0).applyMatrix4(turn).translate(q.p.x + n.x * out, q.p.y + n.y * out, q.p.z + n.z * out), color, { outline: false });
    eye('head', -0.006, 0.054, 0.035, 0.015, 8, 4, 0, NOIR);
    eye('eyes', 0.0055, 0.035, 0.0180, 0.0110, 8, 5, 0, LUEUR);
    eye('eyes', 0.0125, 0.0165, 0.0095, 0.0060, 6, 4, -0.004 * s, COEUR);
    // arcade froncée
    const brow = tuft(new THREE.Vector3(0.026 * s, q.p.y + 0.004, q.p.z + 0.036), new THREE.Vector3(0.35 * s, 0.70, 0.75).normalize(), new THREE.Vector3(s, 0.50, -0.42).normalize(), 0.135, 0.058, 0.030, 0.014, C.masque, C.dos);
    solid(parts, 'head', brow.g, brow.color, { flat: true, outline: false });
    // joues : mèches larges qui encadrent la face
    for (const [x, y, z, dx, dy, dz, len, wid, root, tip] of [
      [0.140, 0.075, 0.050, 0.75, 0.05, -1, 0.17, 0.095, 'tete', 'tete'],
      [0.146, 0.015, 0.070, 0.62, -0.28, -1, 0.19, 0.120, 'museau', 'collier'],
      [0.130, -0.050, 0.085, 0.45, -0.45, -1, 0.17, 0.120, 'museau', 'collier'],
      [0.085, -0.095, 0.085, 0.25, -0.40, -1, 0.13, 0.100, 'museau', 'poitrail'],
    ]) {
      const m = new THREE.Vector3(x * s, y * 0.6, 0.03).normalize();
      const t = tuft(new THREE.Vector3(x * s * 0.95, HY + y, HZ + z), m, new THREE.Vector3(dx * s, dy, dz), len, wid, 0.032, 0.050, C[root], C[tip]);
      solid(parts, 'head', t.g, t.color, { meche: true });
    }
    ear(parts, s, C, croc && s < 0);
    // babines : cachent les dents, se retroussent (os « lip »)
    const lip = [[0.155, 0.090, -0.030, -0.058], [0.215, 0.087, -0.008, -0.070], [0.285, 0.079, -0.012, -0.070], [0.348, 0.072, -0.016, -0.066], [0.390, 0.056, -0.018, -0.058]];
    const v = [], f = [];
    for (const [z, x, top, bot] of lip) {
      v.push((x - 0.006) * s, HY + top, HZ + z, (x + 0.005) * s, HY + (top + bot) / 2, HZ + z, (x + 0.002) * s, HY + bot, HZ + z, (x - 0.014) * s, HY + bot + 0.004, HZ + z);
    }
    for (let i = 0; i < lip.length - 1; i++) for (let j = 0; j < 3; j++) {
      const a = i * 4 + j, b = a + 1, c = b + 4, d = a + 4;
      if (s > 0) f.push(a, c, b, a, d, c); else f.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals();
    solid(parts, 'lip', g, (x, y) => (y < HY - 0.052 ? NOIR : C.museau), { outline: false });
    // crocs
    const fang = (bone, x, y, z, h, r, up) => solid(parts, bone, new THREE.ConeGeometry(r, h, 4, 1, true).rotateX(up ? 0 : PI).translate(x * s, y + (up ? h / 2 : -h / 2), z), CROC, { flat: true, outline: false });
    fang('head', 0.048, HY - 0.050, HZ + 0.350, croc ? 0.105 : 0.050, croc ? 0.021 : 0.0145);
    fang('head', 0.022, HY - 0.052, HZ + 0.376, 0.026, 0.010);
    fang('head', 0.057, HY - 0.050, HZ + 0.300, 0.030, 0.013);
    fang('head', 0.062, HY - 0.050, HZ + 0.252, 0.032, 0.015);
    fang('head', 0.067, HY - 0.050, HZ + 0.205, 0.028, 0.015);
    fang('jaw', croc ? 0.062 : 0.039, HY - 0.062, HZ + 0.325, croc ? 0.085 : 0.042, croc ? 0.019 : 0.013, true);
    fang('jaw', 0.047, HY - 0.062, HZ + 0.270, 0.024, 0.012, true);
    fang('jaw', 0.053, HY - 0.062, HZ + 0.220, 0.025, 0.013, true);
  }

  // ── queue touffue
  const paintTail = (p, a) => {
    const z = p.z, top = sin(a);
    return mix(mix(C.flanc, C.ventre, smooth(0.1, -0.8, top) * 0.8), C.dos, smooth(0.2, 0.8, top)).lerp(C.bout, smooth(-1.02, -1.14, z));
  };
  const tailChain = ['tail4', 'tail3', 'tail2', 'tail1', 'pelvis'];
  loft(parts, tailChain, QUEUE, 8, paintTail);
  for (const [k, deg, len, wid] of [[4.6, 160, 0.17, 0.09], [4.6, 20, 0.17, 0.09], [4.2, -90, 0.18, 0.10], [3.6, 60, 0.18, 0.10], [3.4, 200, 0.17, 0.10], [3.4, -20, 0.17, 0.10], [2.6, -70, 0.17, 0.09], [2.5, 120, 0.17, 0.09], [2.2, 30, 0.15, 0.08], [2.0, -140, 0.15, 0.08]]) {
    const a = deg * PI / 180, s = surface(QUEUE, k, a);
    const root = paintTail(s.p, a), tip = mix(root, C.bout, smooth(-0.8, -1.05, s.p.z) * 0.9);
    const t = tuft(s.p, s.n, s.d.clone().negate(), len, wid, 0.028, 0.02, root, tip);
    const b = floor(s.j + 1e-6), w = s.j - b;
    solid(parts, tailChain[b], t.g, t.color, { meche: true, blend: { to: tailChain[b + 1], weight: () => w } });
  }

  // ── pattes
  for (const c of ['L', 'R']) {
    const s = c === 'L' ? 1 : -1;
    const mir = (r) => r.map((v, i) => (i === 8 ? v * s : v));
    const paintLeg = (front) => (p, a) => {
      const inner = -cos(a) * s, y = p.y;
      const up = mix(C.flanc, C.pattes, smooth(0.56, 0.34, y));
      const r = up.lerp(C.ventre, smooth(0.2, 0.8, inner) * 0.85);
      return front ? r.lerp(C.flanc, smooth(0.6, 0.95, sin(a)) * smooth(0.16, 0.3, y) * 0.5) : r.lerp(C.flanc, smooth(-0.5, -0.95, sin(a)) * smooth(0.2, 0.34, y) * 0.5);
    };
    const AV = (croc ? AV_CROC : PATTE_AV).map(mir), AR = (croc ? AR_CROC : PATTE_AR).map(mir);
    const av = PATTES.avant.map(([n]) => n + c), ar = PATTES.arriere.map(([n]) => n + c);
    loft(parts, av, AV, 8, paintLeg(true), { capA: 0.6, capB: false });
    loft(parts, ar, AR, 8, paintLeg(false), { capA: 0.6, capB: false });
    paw(parts, 'fpaw' + c, 0.12 * s, 0.225, croc ? 1.4 : 1.12, C);
    paw(parts, 'hpaw' + c, 0.115 * s, -0.515, croc ? 1.22 : 1.03, C);
    const onLeg = (rings, chain, k, a, len, wid, dir, root, tip, lift = 0.03) => {
      const q = surface(rings, k, a), t = tuft(q.p, q.n, dir, len, wid, 0.026, lift, root, tip);
      const b = floor(q.j + 1e-6), w = q.j - b;
      solid(parts, chain[b], t.g, t.color, { meche: true, ...(w > 0.02 ? { blend: { to: chain[b + 1], weight: () => w } } : {}) });
    };
    const V = (x, y, z) => new THREE.Vector3(x * s, y, z);
    // coude et culotte
    onLeg(AV, av, 3.6, -PI / 2, 0.15, 0.075, V(0, -1, -0.5), C.flanc, C.collier);
    onLeg(AV, av, 2.2, s > 0 ? -0.5 : PI + 0.5, 0.17, 0.11, V(0, -1, -0.7), C.flanc, C.collier, 0.02);
    onLeg(AR, ar, 1.6, -PI / 2, 0.19, 0.10, V(0, -1, -0.45), mix(C.flanc, C.ventre, 0.3), C.ventre, 0.04);
    onLeg(AR, ar, 2.9, -PI / 2, 0.15, 0.08, V(0, -1, -0.6), C.flanc, C.ventre, 0.03);
    onLeg(AR, ar, 2.0, s > 0 ? -0.35 : PI + 0.35, 0.18, 0.11, V(0, -1, -0.6), C.flanc, C.collier, 0.02);
  }
  if (croc) vecu(parts, onBody, C);
  return parts;
}
/** Ce que Croc-Gris a traversé : deux flèches brisées dans l'épaule, une entaille sur l'œil, du lichen sur le garrot. */
function vecu(parts, onBody, C) {
  const bois = new THREE.Color(0x5a4632), plume = new THREE.Color(0xb9b2a2), chair = new THREE.Color(0x8fb4c6), lichen = [new THREE.Color(0x46543f), new THREE.Color(0x93a487)];
  const V = (x, y, z) => new THREE.Vector3(x, y, z), droit = V(0, 1, 0);
  const baton = (bone, a, b, r, c) => { const d = V().subVectors(b, a), l = d.length(); solid(parts, bone, new THREE.CylinderGeometry(r * 0.9, r, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(droit, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), c, { flat: true }); return d; };
  for (const [k, deg, dx, dy, dz, l, empenne] of [[8.3, 48, 0.75, 0.6, -0.55, 0.42, 1], [7.4, 30, 0.9, 0.35, -0.15, 0.26, 0], [8.8, 128, -0.7, 0.75, -0.3, 0.3, 0]]) {
    const s = surface(CORPS_CROC, k, deg * PI / 180), a = s.p.clone().addScaledVector(s.n, -0.05), b = a.clone().add(V(dx, dy, dz).normalize().multiplyScalar(l + 0.05)), d = baton('chest', a, b, 0.011, bois);
    if (empenne) for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(0.05, 0.13).translate(0.026, 0, 0).rotateY(i * 2.09).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(droit, d)).translate(b.x - d.x * 0.075, b.y - d.y * 0.075, b.z - d.z * 0.075), dos = g.clone(); dos.setIndex([...dos.index.array].reverse()); solid(parts, 'chest', g, plume, { flat: true, outline: false }); solid(parts, 'chest', dos, plume, { flat: true, outline: false }); }
  }
  // l'entaille : deux traits pâles, du front à la joue
  for (const [x, dx] of [[0.052, 0.018], [0.078, 0.026]]) for (let i = 0; i < 4; i++) {
    const at = (t) => { const a = lerp(1.25, 0.12, t), q = surface(CRANE, 3.35 + 0.35 * t, a); return q.p.addScaledVector(q.n, 0.004).add(V((x - 0.06) * 0.8, 0, dx - 0.02)); };
    baton('head', at(i / 4), at((i + 1) / 4), 0.0055, chair);
  }
  for (const [k, deg, l] of [[10.2, 100, 0.2], [9.2, 78, 0.24], [8.2, 104, 0.2], [7.2, 82, 0.18], [9.7, 60, 0.18]]) onBody(k, deg * PI / 180, l, 0.075, { down: 0.9, lift: 0.05, thk: 0.014, root: lichen[0], tip: lichen[1], outline: false });
}
const DOWN = new THREE.Vector3(0, -1, 0);

function ear(parts, s, C, dechire = false) {
  const bone = s > 0 ? 'earL' : 'earR';
  // profil [hauteur, demi-largeur, épaisseur arrière, creux avant, dévers x, recul z]
  const L = [[-0.03, 0.058, 0.038, 0.006, 0, 0], [0.05, 0.059, 0.036, 0.022, 0.012, -0.004], [0.115, 0.036, 0.022, 0.016, 0.024, -0.010]];
  const v = [], f = [], q = REPOS[bone];
  const yaw = 0.42 * s, cy = cos(yaw), sy = sin(yaw);
  const put = (x, y, z) => v.push(q.x + x * cy + z * sy, q.y + y, q.z - x * sy + z * cy);
  for (const [h, w, b, cr, ox, oz] of L) {
    put(ox * s + w, h, oz); put(ox * s + w * 0.55, h, oz - b); put(ox * s - w * 0.55, h, oz - b); put(ox * s - w, h, oz); put(ox * s, h, oz - cr + 0.004);
  }
  if (dechire) put(-0.02 * s, 0.128, 0.004); else put(0.036 * s, 0.19, -0.018);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) {
    const a = k * 5 + i, b = k * 5 + (i + 1) % 5;
    f.push(a, b, b + 5, a, b + 5, a + 5);
  }
  for (let i = 0; i < 5; i++) f.push(10 + i, 10 + (i + 1) % 5, 15);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals();
  const inner = new Set([4, 9, 14].map((i) => [0, 1, 2].map((c) => Math.fround(v[i * 3 + c]).toFixed(4)).join()));
  solid(parts, bone, g, (x, y, z) => (inner.has([x, y, z].map((n) => n.toFixed(4)).join()) ? C.dedans : C.oreille), { flat: true });
}

function paw(parts, bone, x, z, k, C) {
  const c = mix(C.pattes, C.ventre, 0.35);
  solid(parts, bone, ellipsoid(x, 0.045 * k, z + 0.012, 0.050 * k, 0.040 * k, 0.062 * k, 8, 5), c);
  for (const [dx, dz, r] of [[-0.031, 0.050, 0.026], [0, 0.064, 0.029], [0.031, 0.050, 0.026]]) {
    solid(parts, bone, ellipsoid(x + dx * k, 0.027 * k, z + dz * k, r * k, 0.027 * k, 0.034 * k, 5, 4), (px, py, pz) => (pz > z + (dz + 0.024) * k ? GRIFFE : c));
  }
}

// ───────────────────────── Géométries partagées ─────────────────────────

const TRAIT_MECHES = 0.5; // épaisseur du trait sur les mèches, par rapport au contour
const cache = [];
/** Un pelage : la même géométrie que les autres, seules les couleurs changent (sauf Croc-Gris, qui a son corps à lui). Construit la première fois qu'on le demande. */
function pelage(coat, bones, opts) {
  if (cache[coat]) return cache[coat];
  if (coat === CROC_GRIS || !coat) {
    const parts = buildParts(palettes[coat], coat === CROC_GRIS), g = buildRig(bones, parts, opts).mesh.geometry;
    weldOutline(g, parts);
    return (cache[coat] = g);
  }
  const base = pelage(0, bones, opts), col = new Float32Array(base.attributes.position.count * 3), c = new THREE.Color();
  let o = 0;
  for (const { geo, color } of buildParts(palettes[coat])) {
    const P = geo.attributes.position, idx = geo.index;
    for (let i = 0, n = (idx || P).count; i < n; i++, o += 3) {
      const j = idx ? idx.getX(i) : i;
      c.set(typeof color === 'function' ? color(P.getX(j), P.getY(j), P.getZ(j)) : color).toArray(col, o);
    }
  }
  const g = cache[coat] = new THREE.BufferGeometry();
  for (const n in base.attributes) g.setAttribute(n, n === 'color' ? new THREE.BufferAttribute(col, 3) : base.attributes[n]);
  g.boundingSphere = base.boundingSphere;
  return g;
}
const MATIERE = { outline: 0.013, outlineColor: 0x15161d, material: { rim: 0.4 } };
const squelette = () => OS.map(([name, parent, x, y, z]) => {
  const p = parent ? REPOS[parent] : null;
  return { name, parent: parent || undefined, pos: p ? [x - p.x, y - p.y, z - p.z] : [x, y, z] };
});
function wolfRig(coat) {
  const rig = buildRig(squelette(), [], MATIERE); // squelette et matières propres, géométrie partagée
  for (let i = 0; i < 3; i++) pelage(i, squelette(), MATIERE);
  setCoat(rig, coat);
  return rig;
}
function setCoat(rig, coat) { rig.mesh.geometry = rig.outline.geometry = pelage(coat, squelette(), MATIERE); }

/** Le contour suit les volumes coupés entre deux os sans marche ni trou ; il est plus fin sur les mèches (facettes). */
function weldOutline(geo, parts) {
  const P = geo.attributes.position, S = geo.attributes.aSmooth, sum = new Map(), n = new THREE.Vector3(), rond = (v) => Math.round(v * 1e4);
  const key = (i) => cle(rond(P.getX(i)), rond(P.getY(i)), rond(P.getZ(i)));
  for (let i = 0; i < P.count; i++) {
    n.fromBufferAttribute(S, i);
    if (n.lengthSq() < 0.1) continue;
    const k = key(i), s = sum.get(k);
    if (s) s.add(n); else sum.set(k, n.clone());
  }
  for (let i = 0; i < P.count; i++) {
    if (n.fromBufferAttribute(S, i).lengthSq() < 0.1) continue;
    n.copy(sum.get(key(i))).normalize();
    S.setXYZ(i, n.x, n.y, n.z);
  }
  let i = 0;
  for (const p of parts) {
    const end = i + (p.geo.index || p.geo.attributes.position).count;
    for (; i < end; i++) if ((p.flat || p.meche) && p.outline !== false) { n.fromBufferAttribute(S, i).multiplyScalar(TRAIT_MECHES); S.setXYZ(i, n.x, n.y, n.z); }
  }
}


// ───────────────────────── Animation ─────────────────────────

const FEET = ['L', 'R'].flatMap((c) => ['avant', 'arriere'].map((k) => {
  // longueurs et angles de repos de chaque segment (angle 0 = vers le bas, positif = vers l'avant)
  const side = c === 'L' ? 1 : -1, front = k === 'avant';
  const names = PATTES[k].map(([n]) => n + c), pts = names.map((n) => REPOS[n]), parent = REPOS[front ? 'chest' : 'pelvis'];
  const seg = pts.slice(1).map((q, i) => ({ l: hypot(q.y - pts[i].y, q.z - pts[i].z), a: atan2(q.z - pts[i].z, pts[i].y - q.y) }));
  const paw = pts[pts.length - 1], j0 = pts[0];
  return {
    side, front, names, seg, ox: j0.x - parent.x, oy: j0.y - parent.y, oz: j0.z - parent.z,
    homeX: paw.x, homeZ: paw.z, dz0: paw.z - j0.z, abd0: atan2(paw.x - j0.x, j0.y - paw.y),
  };
})); // ordre : avant gauche, arrière gauche, avant droite, arrière droite

// allures : foulée (m) à la vitesse `ref`, part du temps au sol, moment où chaque patte se pose, hauteur du pas, centre du balayage
const ALLURES = [
  { ref: 1.3, stride: 1.05, duty: 0.62, land: [0.25, 0, 0.75, 0.5], lift: [0.085, 0.07], cz: [0.02, 0.03] },    // pas, à quatre temps
  { ref: 7, stride: 2.5, duty: 0.29, land: [0.5, 0, 1, 0.5], lift: [0.17, 0.15], cz: [0.05, 0.05] },            // trot, par diagonales
  { ref: 6.3, stride: 2.75, duty: 0.24, land: [0.58, 0, 0.47, 0.11], lift: [0.22, 0.19], cz: [0.09, 0.15] },     // galop, deux temps en l'air
];

// ce que l'humeur du loup règle en continu (chaque valeur glisse vers sa cible)
const CH = ['y', 'z', 'pitch', 'pelvis', 'chest', 'neck', 'head', 'look', 'tilt', 'jaw', 'lip', 'ear', 'hackle', 'tail', 'curl', 'eye', 'sit', 'wide', 'limp', 'cabre', 'abat', 'sonne'];
const NEUTRE = { y: 0, z: 0, pitch: 0, pelvis: 0, chest: 0, neck: 0.12, head: 0.12, look: 0, tilt: 0, jaw: 0, lip: 0, ear: 0, hackle: 0, tail: 1.05, curl: -0.13, eye: 1, sit: 0, wide: 0, limp: 0, cabre: 0, abat: 0, sonne: 0 };

/** Courbe par points [t, valeur, t, valeur…] ; `raide` = indices de segments qui accélèrent jusqu'au bout. */
function curve(keys, t, raide = -1) {
  if (t <= keys[0]) return keys[1];
  for (let i = 2; i < keys.length; i += 2) {
    if (t <= keys[i]) {
      let u = (t - keys[i - 2]) / (keys[i] - keys[i - 2]);
      u = i / 2 - 1 === raide ? u ** 1.6 : u * u * (3 - 2 * u);
      return lerp(keys[i - 1], keys[i + 1], u);
    }
  }
  return keys[keys.length - 1];
}
// la morsure : temps du geste ramené à impact = 1, fin = 2
const MORSURE = {
  z: [0, 0, 0.58, -1, 0.72, -1, 1, 1, 1.2, 1, 2, 0],         // -1 = recul complet, 1 = élan complet
  y: [0, 0, 0.6, -0.075, 0.8, -0.04, 1, 0.05, 1.3, -0.03, 2, 0],
  pitch: [0, 0, 0.6, 0.13, 0.84, -0.17, 1, -0.10, 1.35, 0.06, 2, 0],
  neck: [0, 0, 0.6, -0.42, 0.74, -0.42, 1, 0.12, 1.25, 0.16, 2, 0],
  head: [0, 0, 0.6, 0.20, 0.86, -0.32, 1, 0.12, 1.3, 0.22, 2, 0],
  jaw: [0, 0, 0.4, 0.16, 0.82, 0.92, 0.94, 0.86, 1, -0.02, 1.5, -0.02, 2, 0],
  pawZ: [0.66, 0, 1.02, 1, 1.35, 1, 1.8, 0],
};

const _v = new THREE.Vector3(), _e = new THREE.Euler(), _root = new THREE.Matrix4(), _core = new THREE.Matrix4();
const _pel = new THREE.Matrix4(), _che = new THREE.Matrix4(), _pelI = new THREE.Matrix4(), _cheI = new THREE.Matrix4();
const pose = (bone, x, y, z) => bone.quaternion.setFromEuler(_e.set(x, y, z, 'YXZ'));
const wrap = (a) => { a = (a + PI) % (PI * 2); return a < 0 ? a + PI : a - PI; };
const frac = (v) => v - floor(v);
/** Hasard stable (0 à 1) et bruit doux (-1 à 1). */
const hash = (a, b) => frac(sin(a * 127.1 + b * 311.7) * 43758.5453);
const noise = (id, t) => { const i = floor(t), f = t - i; return lerp(hash(id, i), hash(id, i + 1), f * f * (3 - 2 * f)) * 2 - 1; };
const ease = (k, dt) => 1 - exp(-k * dt);
/** q = Rx(a) · Rz(b) · Rx(c) */
function setXZX(q, a, b, c) {
  const cb = cos(b / 2), sb = sin(b / 2);
  q.set(cb * sin((a + c) / 2), sb * sin((c - a) / 2), sb * cos((a - c) / 2), cb * cos((a + c) / 2));
}

const CHUTE = { // pattes du corps couché : [écart, os 1…5] ; patte du dessous puis du dessus
  avant: [[0.02, -0.30, -0.25, 0.55, 0.45, 0.3], [0.33, 0.05, -0.05, 0.35, 0.55, 0.4]],
  arriere: [[0.02, -0.15, 0.35, -0.15, 0.4, 0], [0.36, 0.25, 0.10, -0.25, 0.45, 0]],
};
const MUSEAU = 1.06; // du centre du loup au bout du nez, tête basse (taille 1)
const DEBUT_DISPARITION = LOUP.cadavre - 1.5;

/**
 * Un loup animé.
 * @param {{coat?: number, size?: number, id?: number, pelage?: number|null}} [o] coat : 0 à 4 (voir PELAGES) ; pelage : le même, mais il passe avant celui du monstre
 * `group` appartient à l'appelant pour la visibilité (loup lointain : group.visible = false) ;
 * le loup cache lui-même son corps (rig.group) quand il a disparu.
 */
export function createWolf({ coat = 0, size = 1, id = null, pelage: force = null } = {}) {
  coat = force ?? coat;
  const rig = wolfRig(coat), B = rig.bones;
  const group = new THREE.Group();
  group.add(rig.group);
  const want = { ...NEUTRE }, cur = { ...NEUTRE }, bite = { z: 0, y: 0, pitch: 0, neck: 0, head: 0, jaw: 0, pawZ: 0 };
  const feet = FEET.map((f, i) => ({
    ...f, i, bones: f.names.map((n) => B[n]), chute: null,
    x: 0, z: 0, s: 0, swing: false, air: 0, lift: 0.06, up: 0, lx: 0, ly: 0, lz: 0, tx: 0, tz: 0, fold: 0, reach: 0, heel: 0, r: new Float32Array(6),
  }));
  const st = {
    id: id ?? 1, coat, size, fresh: true, time: 0, mode: 'idle', modeT: 0,
    x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, yawRate: 0, accel: 0, dip: 0, dipV: 0, slope: 0, bank: 0,
    phase: 0, moving: false, mv: 0, g: [1, 0, 0], lean: 0, bend: 0, tailYaw: 0, tailV: 0, still: 0,
    act: 0, actT: 0, actDur: 0, actN: 0, stomp: 9, biteSide: 1, lunge: 0.4, wasBite: false,
    flT: 9, flK: 0, flX: 0, flZ: 0, flNew: false, flash: 0, flashShown: 0, dissolve: 0, nait: 1, fixe: 0, side: 1,
    shake: 0, crumple: 0, haut: 0, vole: 0, saut: 0, hx: 0, hy: 1.4, hz: 0, headReady: false,
  };

  function reset(w, map) { // apparition : tout est remis d'aplomb d'un coup
    Object.assign(st, { x: w.x, z: w.z, yaw: w.yaw, vx: 0, vz: 0, speed: 0, yawRate: 0, accel: 0, dip: 0, dipV: 0, mv: 0, moving: false,
      lean: 0, bend: 0, tailYaw: 0, tailV: 0, flT: 9, flash: 0, stomp: 9, headReady: false, fresh: false, mode: w.mode, modeT: 0, act: 0, actT: 0, actDur: 0 });
    Object.assign(cur, NEUTRE);
    for (const k in bite) bite[k] = 0;
    st.y = map ? map.height(w.x, w.z) : 0; st.haut = w.haut || 0; st.vole = 0;
    const c = cos(w.yaw), s = sin(w.yaw);
    for (const f of feet) {
      f.x = w.x + (f.homeX * c + f.homeZ * s) * st.size;
      f.z = w.z + (-f.homeX * s + f.homeZ * c) * st.size;
      f.swing = false; f.s = f.up = f.air = f.fold = f.reach = f.heel = 0; f.lz = f.homeZ;
    }
    rig.group.visible = true;
    rig.mesh.castShadow = true;
    setDissolve(1 - st.nait);
    rig.setFlash(0); st.flashShown = 0;
    if (w.mode === 'dead') setFall();
  }
  function setFall() { // de quel côté il tombe, et quelles pattes se retrouvent dessous
    st.side = st.flT < 0.5 && abs(st.flX) > 0.25 ? sign(st.flX) : (st.id % 2 ? 1 : -1);
    for (const f of feet) f.chute = CHUTE[f.front ? 'avant' : 'arriere'][f.side === st.side ? 0 : 1];
  }
  function setDissolve(v) { if (v !== st.dissolve) { st.dissolve = v; rig.setDissolve(v); } }

  // ── humeur : ce que le loup veut faire de son corps
  function mood(w, state, dt) {
    Object.assign(want, NEUTRE);
    const t = st.time, me = st.id, hero = state?.hero;
    const toHero = hero ? clamp(wrap(atan2(hero.x - st.x, hero.z - st.z) - st.yaw), -1.2, 1.2) : 0;
    let k = 6;
    const m = w.mode;
    if (m === 'idle') {
      st.actT += dt;
      if (st.actT >= st.actDur) { // petite occupation suivante
        const r = hash(me, st.actN++), left = w.modeT ?? 4;
        st.act = r < 0.30 ? 1 : r < 0.55 ? 2 : r < 0.82 && left > 3.2 ? 3 : r < 0.9 ? 4 : 0;
        st.actT = 0;
        st.actDur = st.act === 3 ? max(3, left - 0.5) : st.act === 4 ? 1.1 : 1.8 + hash(me, st.actN + 50) * 1.6;
      }
      const u = st.actT / st.actDur, env = smooth(0, 0.18, u) * smooth(1, 0.85, u);
      want.look = noise(me + 3, t * 0.35) * 0.35;
      if (st.act === 1) { // flaire le sol
        want.neck = lerp(0.12, 1.15, env); want.head = lerp(0.12, 1.0, env); want.chest = 0.26 * env; want.y = -0.07 * env;
        want.look = 0.4 * sin(t * 0.9 + me) * env;
        want.head += 0.05 * sin(t * 17) * env * smooth(-0.2, 0.4, sin(t * 2.1));
      } else if (st.act === 2) { // regarde autour, tête haute
        want.neck = -0.12; want.head = 0.02;
        want.look = 0.85 * smooth(0.1, 0.25, u) * smooth(0.48, 0.4, u) - 0.8 * smooth(0.5, 0.62, u) * smooth(0.95, 0.85, u);
        if (me % 2) want.look *= -1;
        want.tilt = want.look * 0.15;
      } else if (st.act === 3) { // assis
        want.sit = 1; want.neck = 0.02; want.head = 0.1; want.look = noise(me + 9, t * 0.45) * 0.75; want.tail = -0.10; want.curl = 0;
        k = 4.5;
      }
    } else if (m === 'wander') {
      const nose = smooth(0.1, 0.5, noise(me + 21, t * 0.3)); // de temps en temps, le nez au sol
      want.neck = 0.42 + 0.5 * nose; want.head = 0.22 + 0.5 * nose; want.look = noise(me + 5, t * 0.4) * 0.3; want.tail = 0.95;
    } else if (m === 'alert') {
      k = 13;
      want.y = -0.085; want.pitch = 0.06; want.neck = 0.92; want.head = 0.10; want.look = toHero; want.jaw = 0.20 + 0.04 * sin(t * 31); want.lip = 1; want.ear = 1;
      want.hackle = 1; want.tail = 0.25; want.curl = 0.02; want.wide = 1; want.eye = 0.8;
    } else if (m === 'chase') {
      k = 14;
      const run = smooth(2, 4.5, st.speed), low = 1 - run;
      want.y = -0.10 * low; want.pitch = 0.05 * low; want.neck = 0.62 * low + 0.52 * run; want.head = 0.10; want.look = toHero * (0.5 + 0.5 * low);
      want.jaw = 0.13 + 0.09 * run + 0.10 * max(0, sin(t * 2.7 + me * 2)) ** 6; want.lip = 0.75; want.ear = 0.85; want.hackle = 0.75; want.wide = low; want.eye = 0.85;
      // tout près du soldat, il se tient un peu en retrait : le museau ne rentre pas dans le bouclier
      if (hero) want.z = -clamp(MUSEAU + 0.60 - hypot(hero.x - w.x, hero.z - w.z) / st.size, 0, 0.34) * low;
      want.tail = lerp(0.45, 0.10, run); want.curl = lerp(-0.02, 0.06, run); want.tilt = 0.07 * sin(t * 1.9 + me) * low;
    } else if (m === 'return') {
      want.neck = 0.30; want.head = 0.10; want.look = noise(me + 5, t * 0.5) * 0.2; want.tail = 0.75; want.curl = -0.05; want.ear = 0.3; want.jaw = 0.16; k = 8;
    }
    const q = w.technique;
    if (q && m === 'chase') { // il prépare un grand coup : le corps entier l'annonce
      const c = prochainCoup(q), vol = envolDe(q.def), arme = c.avant && c.reste > (vol || 0.17);
      k = 13; want.wide = 1; want.hackle = 1; want.ear = 1; want.lip = 1; want.eye = 1.15;
      if (q.def.forme === 'appel') { // le hurlement : la gorge vers le ciel
        want.neck = -0.55; want.head = -0.95; want.jaw = 0.42 + 0.06 * sin(t * 23); want.chest = -0.12; want.pitch = -0.10; want.look = 0; want.lip = 0.2; want.tail = 0.35; k = 7;
      } else if (vol && arme) { // ramassé, le poids en arrière, il tremble
        want.y = -0.25; want.z = -0.17; want.pitch = 0.07; want.neck = 0.85; want.head = -0.02; want.jaw = 0.32; want.tail = 0.95; want.curl = 0.10; want.look = toHero * 0.6;
      } else if (vol) { want.neck = 0.30; want.head = 0.05; want.jaw = 0.75; want.tail = 0.2; k = 22; }
      else if (arme) { // dressé, les pattes avant levées
        want.cabre = 1; want.neck = 0.55; want.head = 0.30; want.jaw = 0.55; want.tail = 0.9; want.look = toHero * 0.5; k = 9;
      } else { want.abat = 1; want.neck = 0.9; want.head = 0.2; want.jaw = 0.8; want.y = -0.10; k = 30; }
    } else if (m === 'chase' && (w.effets?.etourdi || w.recup > 0)) { // sonné, ou essoufflé d'avoir manqué
      const e = w.effets?.etourdi || w.desequilibre > 0 ? 1 : 0.4;
      want.sonne = e; want.neck = 0.95; want.head = 0.55; want.y = -0.06 - 0.04 * e; want.look = 0.35 * e * sin(t * 2.3); want.jaw = 0.30 + 0.08 * sin(t * 9); want.lip = 0; want.ear = 0.7; want.hackle = 0; want.tail = 1.1; want.eye = 0.6; want.wide = 1; k = 7;
    }
    if (w.bleed) { want.limp = 1; want.neck += 0.10; want.y -= 0.02; }
    const f = ease(k, dt);
    for (const c of CH) cur[c] += (want[c] - cur[c]) * f;
  }

  // ── pattes : posées dans le monde, elles ne bougent qu'en faisant un pas
  function stepFeet(w, map, dt) {
    const S = st.size, sp = st.speed, c = cos(st.yaw), s = sin(st.yaw);
    st.moving = st.moving ? sp > 0.35 : sp > 0.55;
    const kind = w.mode === 'return' ? 1 : sp > 3.4 ? 2 : sp > 2.1 ? 1 : 0;
    if (st.moving && st.mv < 0.05) { st.phase = kind === 2 ? 0.03 : 0.55; for (let i = 0; i < 3; i++) st.g[i] = i === kind ? 1 : 0; }
    const kg = ease(9, dt);
    let stride = 0, duty = 0, lf = 0, lh = 0, cf = 0, ch = 0;
    for (let i = 0; i < 3; i++) {
      const a = ALLURES[i], g = st.g[i] += ((i === kind ? 1 : 0) - st.g[i]) * kg;
      stride += g * a.stride * Math.sqrt(clamp(sp / a.ref, 0.15, 1.6)); duty += g * a.duty;
      lf += g * a.lift[0]; lh += g * a.lift[1]; cf += g * a.cz[0]; ch += g * a.cz[1];
    }
    st.mv += ((st.moving ? 1 : 0) - st.mv) * ease(st.moving ? 14 : 8, dt);
    if (st.moving) st.phase = frac(st.phase + sp * dt / (stride * S));
    st.still = st.moving ? 0 : st.still + dt;

    const ux = sp > 0.01 ? st.vx / sp : 0, uz = sp > 0.01 ? st.vz / sp : 0;
    const spin = abs(st.yawRate), wide = cur.wide;
    let busy = -1, worst = -1, worstD = 0;
    for (const f of feet) { // où la patte voudrait être
      let hx = f.homeX * (1 + wide * (f.front ? 0.28 : 0.22) + cur.sit * (f.front ? -0.1 : 0.35)), hz = f.homeZ + cur.z + wide * (f.front ? 0.06 : -0.05) + cur.sit * (f.front ? -0.06 : 0.22);
      if (f.front && f.side === st.biteSide) hz += st.stomp < 9 && cur.wide > 0.3 ? 0.10 : 0;
      let gx = 0, gz = 0;
      if (st.moving) {
        hz += f.front ? cf : ch;
        const reach = stride * duty * S * 0.5;
        hx *= 1 - 0.18 * st.g[2] - 0.12 * st.g[1]; // à grande vitesse, les pattes se posent plus au centre
        const da = clamp(st.yawRate * reach / sp, -0.5, 0.5), ca = cos(da), sa = sin(da), a = hx; // en virage, viser où sera le corps au milieu de l'appui
        gx = (ux * ca + uz * sa) * reach; gz = (uz * ca - ux * sa) * reach;
        hx = hx * ca + hz * sa; hz = hz * ca - a * sa;
      } else if (spin > 0.5 && f.swing) { // il pivote : viser où sera la patte à la fin du pas
        const da = st.yawRate * (1 - f.s) * 0.14, a = hx;
        hx = hx + hz * da; hz = hz - a * da;
      }
      f.tx = st.x + (hx * c + hz * s) * S + gx;
      f.tz = st.z + (-hx * s + hz * c) * S + gz;
      if (f.swing) busy = f.i;
      else { const d = hypot(f.tx - f.x, f.tz - f.z) / S; if (d > worstD) { worstD = d; worst = f.i; } }
    }
    const limit = w.mode === 'chase' || w.mode === 'alert' ? 0.10 : st.still > 0.35 ? 0.05 : 0.13;
    for (const f of feet) {
      let s1;
      if (st.moving) {
        const land = st.g[0] * ALLURES[0].land[f.i] + st.g[1] * ALLURES[1].land[f.i] + st.g[2] * ALLURES[2].land[f.i];
        const p = frac(st.phase - land);
        const swing = p > duty;
        if (swing && !f.swing) { f.swing = true; f.air = 0; f.s = (p - duty) / (1 - duty); f.lift = f.front ? lf : lh; }
        s1 = (p - duty) / (1 - duty);
        if (!swing && f.swing) { // il est temps de se poser : sur-le-champ, ou en finissant vite un pas mal engagé
          if (f.s > 0.85) f.swing = false; else s1 = f.s + dt / 0.11;
        }
      } else {
        if (!f.swing) { // un pas à la fois, ou deux en diagonale (0-3 et 1-2)
          const free = busy < 0 || busy + f.i === 3;
          const d = hypot(f.tx - f.x, f.tz - f.z) / S;
          if (free && d > limit && (f.i === worst || worst + f.i === 3)) { f.swing = true; f.s = 0; f.air = 0; f.lift = min(0.05 + d * 0.22, 0.12); }
        }
        s1 = f.s + dt / (spin > 1.5 || w.mode === 'chase' ? 0.15 : 0.24);
      }
      if (f.swing) {
        s1 = clamp(s1, f.s, 1);
        f.air += dt;
        const e0 = f.s * f.s * (3 - 2 * f.s), e1 = s1 * s1 * (3 - 2 * s1), k = e0 >= 0.9999 ? 1 : (e1 - e0) / (1 - e0);
        const bx = st.vx * dt, bz = st.vz * dt, ex = (f.tx - f.x) * k - bx, ez = (f.tz - f.z) * k - bz;
        const cap = min(1, (sp > 1 ? 10 : 6) * S * dt / (hypot(ex, ez) + 1e-6)); // par rapport au corps, une patte ne se téléporte jamais
        f.x += bx + ex * cap; f.z += bz + ez * cap;
        f.s = s1;
        f.up = f.lift * sin(PI * s1 ** 0.85) * min(1, f.air / 0.05);
        if (s1 >= 1) f.swing = false;
      } else f.up *= exp(-40 * dt);
      const kf = ease(38, dt);
      f.fold += ((f.swing ? sin(PI * f.s ** 0.62) * clamp(f.lift / 0.16, 0.25, 1) : 0) - f.fold) * kf;
      f.reach += ((f.swing ? smooth(0.6, 1, f.s) * f.lift * 2 : 0) - f.reach) * kf;
      f.heel += ((f.swing ? 0 : clamp((f.homeZ - f.lz - 0.16) * 2.2, 0, 0.6)) - f.heel) * kf;
      const dx = f.x - st.x, dz = f.z - st.z;
      f.lx = (dx * c - dz * s) / S;
      f.lz = (dx * s + dz * c) / S;
      f.ly = ((map ? map.height(f.x, f.z) : 0) - st.y) / S + f.up;
    }
  }

  // ── une patte : cinématique inverse dans le repère du bassin ou du poitrail
  function leg(f, inv, pitch, roll, fall) {
    const rel = f.lz - f.homeZ - cur.sit * (f.front ? 0 : 0.2); // avance (+) ou retard (-) de la patte
    const L = f.seg, last = f.front ? L[3] : L[2];
    const { fold, reach, heel } = f;
    let a3 = last.a + clamp(rel * 1.5, -0.62, 0.5) - fold * (f.front ? 1.35 : 0.95) + reach * (f.front ? 0.3 : 0.5);
    if (!f.front) a3 = lerp(a3, 1.28, cur.sit);
    const pawP = fold * 1.15 - reach * 0.5 + heel * 0.9;
    _v.set(f.lx, f.ly + 0.05 + heel * 0.05, f.lz).applyMatrix4(inv);
    const x = _v.x - f.ox, y = _v.y - f.oy, z = _v.z - f.oz;
    const open = atan2(x, max(-y, 0.32)), abd = open - f.abd0, Y = y * cos(open) - x * sin(open);
    a3 += pitch;
    let sy = 0, sz = 0, d0 = 0;
    if (f.front) { // l'omoplate accompagne
      d0 = clamp((z - f.dz0) * 0.95, -0.42, 0.42);
      sy = -L[0].l * cos(L[0].a + d0); sz = L[0].l * sin(L[0].a + d0);
    }
    const A = f.front ? L[1] : L[0], C = f.front ? L[2] : L[1];
    const wy = Y + last.l * cos(a3) - sy, wz = z - last.l * sin(a3) - sz;
    // limites douces : la patte ne se tend ni ne se replie d'un coup sec
    const top = (A.l + C.l) * 0.998, hi = top * 0.93, lo = top * 0.38, lo2 = lo * 1.35, at = atan2(wz, -wy);
    let dist = hypot(wy, wz);
    if (dist > hi) dist = hi + (top - hi) * (1 - exp((hi - dist) / (top - hi)));
    else if (dist < lo2) dist = lo + (lo2 - lo) * exp((dist - lo2) / (lo2 - lo));
    const al = acos(clamp((A.l * A.l + dist * dist - C.l * C.l) / (2 * A.l * dist), -1, 1));
    const a1 = at + (f.front ? -al : al);
    const a2 = atan2(dist * sin(at) - A.l * sin(a1), dist * cos(at) - A.l * cos(a1));
    const d1 = a1 - A.a, d2 = wrap(a2 - C.a), d3 = a3 - last.a, r = f.r;
    let i = 0;
    r[i++] = abd;
    if (f.front) r[i++] = -d0;
    r[i++] = wrap(d0 - d1); r[i++] = wrap(d1 - d2); r[i++] = wrap(d2 - d3);
    const nb = f.bones.length;
    if (fall > 0) {
      const F = f.chute;
      const plie = fall * st.crumple; // les genoux lâchent pendant la chute
      for (let j = 0; j < nb; j++) r[j] = lerp(r[j], j ? F[j] : F[0] * st.side, fall);
      if (f.front) { r[2] += 0.8 * plie; r[3] -= 1.75 * plie; r[4] += 1.2 * plie; } else { r[1] -= 0.35 * plie; r[2] += 0.75 * plie; r[3] -= 0.4 * plie; }
    }
    const ab = r[0] * 1;
    f.bones[0].quaternion.set(cos(ab / 2) * sin(r[1] / 2), sin(ab / 2) * sin(r[1] / 2), sin(ab / 2) * cos(r[1] / 2), cos(ab / 2) * cos(r[1] / 2));
    let sum = r[1];
    for (let j = 1; j < nb - 1; j++) { f.bones[j].quaternion.set(sin(r[j + 1] / 2), 0, 0, cos(r[j + 1] / 2)); sum += r[j + 1]; }
    const q = f.bones[nb - 1].quaternion;
    if (fall < 1) setXZX(q, -sum, (-ab - roll) * (1 - fall), lerp(pawP - pitch, sum + 0.5, fall)); else q.set(sin(0.25), 0, 0, cos(0.25));
  }

  function update(dt, w, state) {
    const map = state?.map;
    st.id = w.id ?? st.id;
    // réapparition avec un autre pelage ou une autre taille
    const robe = force ?? w.coat ?? st.coat;
    if (robe !== st.coat) { st.coat = robe; setCoat(rig, robe); }
    if ((w.size ?? st.size) !== st.size || st.fresh) { st.size = w.size ?? st.size; rig.group.scale.setScalar(st.size); }
    if (!group.visible) { // loup hors de vue : on ne calcule rien, il se remettra en place en revenant
      st.fresh = true;
      group.position.set(w.x, map ? map.height(w.x, w.z) : 0, w.z); group.rotation.y = w.yaw;
      st.x = w.x; st.z = w.z; st.y = group.position.y; st.hx = st.hz = 0; st.hy = 1.5 * st.size;
      return;
    }
    if (st.mode === 'dead' && w.mode !== 'dead') { st.nait = st.fresh ? 1 : 0; reset(w, map); } // hors de vue : déjà là quand on arrive
    else if (st.fresh || hypot(w.x - st.x, w.z - st.z) > 2.5) reset(w, map);
    if (st.flNew) { // coup reçu : le corps part à l'opposé du soldat
      st.flNew = false; st.flT = 0;
      const h = state?.hero, d = h ? atan2(w.x - h.x, w.z - h.z) - w.yaw : PI;
      st.flX = sin(d); st.flZ = cos(d);
    }
    st.time += dt;
    if (dt <= 0) dt = 1e-4;
    if (w.mode !== st.mode) {
      if (w.mode === 'alert') { st.stomp = 0; st.biteSide = hash(st.id, 7) > 0.5 ? 1 : -1; }
      if (w.mode === 'idle') { st.actT = 0; st.actDur = 0.6 + hash(st.id, st.actN) * 0.5; st.act = 0; }
      if (w.mode === 'dead') setFall();
      st.mode = w.mode; st.modeT = 0;
    }
    st.modeT += dt; st.stomp += dt;

    // position lissée (sans retard à vitesse constante) : c'est elle qui donne la vitesse aux pattes
    const a = 1 - exp(-24 * dt), b = 2 * (2 - a) - 4 * Math.sqrt(1 - a), oldSpeed = st.speed;
    const rx = w.x - st.x - st.vx * dt, rz = w.z - st.z - st.vz * dt;
    st.x += st.vx * dt + rx * a; st.z += st.vz * dt + rz * a;
    st.vx += rx * b / dt; st.vz += rz * b / dt;
    st.speed = hypot(st.vx, st.vz);
    st.yawRate += (clamp(wrap(w.yaw - st.yaw) / dt, -14, 14) - st.yawRate) * ease(18, dt);
    const guette = w.mode === 'alert' || w.mode === 'chase';
    if (guette) cur.look = clamp(cur.look - wrap(w.yaw - st.yaw), -1.2, 1.2); // le corps tourne, le regard reste sur le soldat
    st.fixe += ((guette ? 1 : 0) - st.fixe) * ease(14, dt);
    st.yaw = w.yaw;
    st.accel += ((st.speed - oldSpeed) / dt - st.accel) * ease(12, dt);
    const S = st.size;
    st.y = map ? map.height(st.x, st.z) : 0;
    if (map) { // pente du terrain : le corps la suit, devant-derrière et un peu sur le côté
      const c = cos(st.yaw) * 0.5, s = sin(st.yaw) * 0.5;
      const f = map.height(st.x + s, st.z + c), d = map.height(st.x - s, st.z - c), l = map.height(st.x + c, st.z - s), q = map.height(st.x - c, st.z + s);
      st.slope = atan2(d - f, 1); st.bank = atan2(l - q, 1);
    }
    // bond : la hauteur vient du jeu ; tué en l'air, il retombe
    st.haut += ((w.mode === 'dead' ? 0 : w.haut || 0) - st.haut) * ease(w.mode === 'dead' ? 9 : 34, dt);
    if (st.haut < 0.004) st.haut = 0;
    st.vole += ((st.haut > 0.12 ? 1 : 0) - st.vole) * ease(st.haut > 0.12 ? 30 : 16, dt);
    st.saut = w.saut && w.saut.t > 0 ? min(1, w.saut.t / w.saut.dur) : st.haut > 0.02 ? st.saut : 0;
    group.position.set(st.x, st.y + st.haut, st.z);
    group.rotation.y = st.yaw;

    // éclair et choc
    st.flash *= exp(-25 * dt);
    if (st.flash < 0.01) st.flash = 0;
    if (st.flash !== st.flashShown) { st.flashShown = st.flash; rig.setFlash(st.flash); }

    const dead = w.mode === 'dead', T = w.deadT || 0;
    if (dead) {
      const gone = clamp((T - DEBUT_DISPARITION) / (LOUP.cadavre - DEBUT_DISPARITION), 0, 1);
      setDissolve(gone);
      rig.mesh.castShadow = gone < 0.45;
      rig.group.visible = gone < 1;
      if (gone >= 1) return;
    } else if (st.nait < 1) { // il réapparaît comme il a disparu, en plus vif
      st.nait = min(1, st.nait + dt / 0.45);
      setDissolve(1 - st.nait);
      rig.mesh.castShadow = st.nait > 0.55;
    } else if (w.renfort && w.mode === 'return') setDissolve(clamp(1 - w.modeT / 1.2, 0, 1)); // appelé en renfort, il s'efface en repartant
    else setDissolve(0);

    if (w.effets?.etourdi?.glace && !dead) { headPoint(w, dt, dead); return; } // pris dans un bloc de glace : plus un poil ne bouge
    mood(w, state, dt);
    stepFeet(w, map, dt);

    // morsure
    if (w.bite) {
      if (!st.wasBite) {
        st.biteSide = -st.biteSide;
        const h = state?.hero, d = h ? hypot(h.x - w.x, h.z - w.z) : 1.75;
        st.lunge = clamp(d / S - MUSEAU - 0.24, -0.06, 0.55); // le museau arrive sur le soldat, sans le traverser
      }
      const u = w.bite.t < w.bite.hitAt ? w.bite.t / w.bite.hitAt : 1 + (w.bite.t - w.bite.hitAt) / (w.bite.dur - w.bite.hitAt);
      for (const k in bite) bite[k] = curve(MORSURE[k], u, k === 'z' ? 2 : k === 'jaw' ? 3 : -1);
      st.shake = u > 1 && u < 1.7 ? sin((u - 1) * 24) * (1.7 - u) * 0.45 : 0;
      cur.lip = max(cur.lip, smooth(0, 0.3, u)); cur.ear = max(cur.ear, smooth(0, 0.4, u));
    } else {
      const k = exp(-14 * dt);
      for (const c of BITE_KEYS) bite[c] *= k;
      st.shake = 0;
    }
    st.wasBite = !!w.bite;
    const bz = bite.z > 0 ? bite.z * (st.lunge - cur.z) : bite.z * clamp(0.52 - st.lunge + cur.z, 0.14, 0.26);
    const pawZ = bite.pawZ * (st.lunge - cur.z) * 0.95;

    st.flT += dt;
    const fl = st.flT < 0.6 ? st.flK * exp(-st.flT * 10) * min(1, st.flT / 0.035) * 1.35 : 0;

    animate(w, dt, bz, pawZ, fl, dead, T);
    headPoint(w, dt, dead);
  }

  function animate(w, dt, bz, pawZ, fl, dead, T) {
    const t = st.time, S = st.size, mv = st.mv, g = st.g, P = st.phase * PI * 2, me = st.id;
    const walk = mv * g[0], trot = mv * g[1], run = mv * g[2];
    const calm = 1 - mv, fight = cur.wide * calm;

    dt = min(dt, 0.04); // les ressorts restent stables si le téléphone rame
    // élan et freinage : le corps se tasse puis se relève (ressort)
    st.dipV += (clamp(-st.accel * 0.010, -0.16, 0.20) - st.dip) * 170 * dt - st.dipV * 17 * dt;
    st.dip += st.dipV * dt;
    st.lean += (clamp(st.yawRate * st.speed * 0.028, -0.34, 0.34) - st.lean) * ease(9, dt);
    st.bend += (clamp(st.yawRate * 0.13, -0.5, 0.5) - st.bend) * ease(10, dt);

    // cycle : galop (dos qui se plie et s'étire), trot, pas
    const flex = cos(P - 5.65);                         // 1 = ramassé, -1 = étiré
    const breath = sin(t * (w.mode === 'idle' ? 2.1 : 5.5) + me);
    let y = cur.y + bite.y - 0.035 * fl
      + run * (0.045 * cos(2 * P - 5.4) + 0.03 * flex - 0.035)
      + trot * (0.035 * cos(2 * P - 4.96) - 0.01)
      + walk * (0.012 * cos(2 * P - 1.2) - 0.012)
      + calm * 0.006 * breath
      + fight * 0.022 * abs(sin(t * 4.6 + me)) * (w.bite ? 0 : 1)
      - cur.sit * 0.215 - abs(st.dip) * 0.25 - abs(st.lean) * 0.12;
    let pitch = cur.pitch + bite.pitch + st.dip + st.slope
      - run * 0.10 * cos(P - 1.15) - cur.sit * 0.86 - fl * 0.12 * st.flZ;
    let pelvis = cur.pelvis - run * 0.42 * flex - 0.12 * run + cur.sit * 0.02;
    let chest = cur.chest + run * 0.24 * flex + calm * 0.012 * breath + cur.sit * 0.50;
    let roll = -st.lean + st.bank * 0.5 - fl * 0.20 * st.flX + walk * 0.035 * sin(P + 0.6);
    let x = sin(st.lean) * 0.5 + fl * 0.09 * st.flX + fight * 0.022 * sin(t * 2.3 + me * 1.7);
    let z = cur.z + bz * 0.80 + fl * 0.10 * st.flZ + cur.sit * 0.03;
    // claudication et frissons quand il saigne
    const limp = cur.limp;
    if (limp > 0.01) {
      y -= limp * mv * 0.03 * max(0, sin(P + 1)); pitch += limp * mv * 0.05 * max(0, sin(P + 1));
      x += limp * calm * 0.004 * sin(t * 47); roll += limp * 0.03 * sin(t * 1.3 + me);
    }
    const sonne = cur.sonne, cabre = cur.cabre, abat = cur.abat, vole = st.vole;
    if (sonne > 0.01) { roll += 0.09 * sonne * sin(t * 2.3 + me); x += 0.03 * sonne * sin(t * 2.3 + me + 0.6); chest += 0.03 * sonne * sin(t * 8); }
    if (cabre > 0.001) { pitch -= 0.62 * cabre; y += 0.10 * cabre; z -= 0.10 * cabre; roll += 0.02 * cabre * sin(t * 52); }
    if (abat > 0.001) { pitch += 0.16 * abat; z += 0.20 * abat; }
    if (vole > 0.001) { pitch = lerp(pitch, lerp(-0.50, 0.42, st.saut), vole); y = lerp(y, 0.04, vole); chest += lerp(-0.10, 0.18, st.saut) * vole; pelvis += lerp(0.35, -0.35, st.saut) * vole; }
    if (w.technique && cur.y < -0.18) x += 0.006 * sin(t * 74);     // ramassé avant le bond : il vibre
    if (w.mode === 'alert' || fight > 0.3) x += 0.0035 * sin(t * 88) * cur.lip;           // grondement
    if (w.mode === 'idle' && st.act === 4) roll += 0.22 * sin(st.actT * 46) * sin(PI * clamp(st.actT / 0.9, 0, 1)); // s'ébroue

    // la chute
    let fall = 0, lie = 0, mou = 0;
    if (dead) {
      const k = smooth(0, 0.24, T), q = clamp((T - 0.10) / 0.40, 0, 1);
      lie = q * q * (1.6 - 0.6 * q) + (T > 0.5 ? 0.045 * sin((T - 0.5) * 22) * exp(-(T - 0.5) * 11) * -1 : 0);
      fall = smooth(0.08, 0.5, T); mou = smooth(0.06, 0.26, T); st.crumple = sin(PI * clamp((T - 0.04) / 0.46, 0, 1));
      y = lerp(y - 0.20 * k, 0.20 - 0.78, smooth(0.10, 0.5, T)) + (T > 0.5 ? 0.05 * abs(sin((T - 0.5) * 19)) * exp(-(T - 0.5) * 12) : 0);
      const up = 1 - fall;
      pitch = pitch * up + 0.22 * k * up; pelvis = pelvis * up - 0.12 * fall; chest = chest * up + 0.10 * fall;
      roll = roll * up - st.side * 1.52 * lie;
      x = x * up + st.side * 0.34 * fall; z = z * up;
    }

    pose(B.root, dead ? st.slope * fall : 0, 0, dead ? st.bank * fall : 0);
    B.core.position.set(x, REPOS.core.y + y, REPOS.core.z + z);
    pose(B.core, pitch, -st.shake * 0.05, roll);
    const bp = 1 - fall;
    pose(B.pelvis, pelvis, -st.bend * 0.45 * bp + walk * 0.06 * sin(P), walk * -0.05 * sin(P));
    pose(B.chest, chest, st.bend * 0.40 * bp, walk * 0.04 * sin(P + 1.6));
    // étirement du buste pendant l'élan
    const reach = max(0, bz) * 0.22;
    B.chest.position.z = REPOS.chest.z - REPOS.core.z + reach * 0.5 - run * 0.02 * flex;
    B.neck.position.z = REPOS.neck.z - REPOS.chest.z + reach * 0.5;

    // cou et tête
    // en virage la tête devance le corps ; s'il fixe le soldat, elle compense au contraire la torsion du poitrail
    const look = cur.look * bp + st.bend * lerp(0.6, -0.4, st.fixe) * bp - fl * 0.55 * st.flX;
    const trunk = pitch + chest;
    let neck = cur.neck + bite.neck - fl * 0.25 - chest * 0.55 - run * 0.10 * cos(P - 1.15) + walk * 0.05 * cos(2 * P) + calm * 0.02 * sin(t * 1.7 + me) + cur.sit * 0.10;
    let head = cur.head + bite.head - fl * 0.28 + run * 0.05 * cos(P - 0.4) + walk * 0.03 * cos(2 * P + 0.7);
    if (dead) { neck = lerp(neck, 0.30, fall); head = lerp(head, 0.55, fall); }
    pose(B.neck, neck, look * 0.45 + fall * st.side * -0.12, cur.tilt * 0.4 * bp);
    pose(B.head, dead ? lerp(head - trunk - neck, 0.12, fall) : head - trunk - neck, look * 0.55 + st.shake + fall * st.side * -0.10,
      cur.tilt * bp - roll * 0.5 * bp + (bite.z > 0 ? bite.z * 0.22 * st.biteSide : 0) + st.lean * 0.3);
    const jaw = max(0, cur.jaw + bite.jaw + fl * 0.35);
    pose(B.jaw, dead ? lerp(jaw, 0.26, fall) : w.bite && bite.jaw <= 0 && w.bite.t >= w.bite.hitAt ? 0 : jaw, 0, 0);
    const lip = clamp(cur.lip + fl * 0.8, 0, 1) * (1 - fall * 0.6);
    B.lip.position.set(0, REPOS.lip.y - REPOS.head.y + 0.024 * lip, REPOS.lip.z - REPOS.head.z);
    pose(B.lip, -0.10 * lip, 0, 0);
    // paupières
    const bl = frac(t * 0.23 + hash(me, 3)), blink = bl < 0.03 ? 0.05 : 1;
    B.eyes.scale.y = max(0.02, min(cur.eye * (1 - fl * 0.9), blink) * (1 - fall));
    // oreilles : couchées quand il menace, sinon elles cherchent les bruits
    const back = clamp(cur.ear + fl * 0.8, 0, 1) * bp + fall * 0.35;
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, n = noise(me * 3 + i, t * 1.4), tw = frac(t * 0.31 + i * 0.37 + hash(me, 9)) < 0.05 ? 0.35 * sin(t * 40) : 0;
      pose(i ? B.earR : B.earL, -back * 1.0 - run * 0.1 * flex, ((1 - back) * (0.25 * n * bp + tw * bp) + back * 0.35) * s, -s * back * 0.42);
    }
    // échine hérissée
    const hk = cur.hackle * bp;
    pose(B.crinN, 0.62 * hk, 0, 0); pose(B.crinG, 0.55 * hk, 0, 0); pose(B.crinD, 0.42 * hk, 0, 0);

    // queue : traîne derrière les mouvements
    st.tailV += (clamp(-st.yawRate * 0.10, -0.6, 0.6) - st.tailYaw) * 60 * dt - st.tailV * 8 * dt;
    st.tailYaw += st.tailV * dt;
    const sway = (calm * (w.mode === 'idle' ? 0.16 : 0.05) + walk * 0.12), sf = w.mode === 'idle' ? 1.6 : 2.4;
    const base = lerp(cur.tail, 0.25, fall), comp = (pitch + pelvis) * 0.7 * bp;
    for (let i = 0; i < 4; i++) {
      const wave = run * 0.16 * sin(P - 0.8 - i * 0.7) + trot * 0.07 * sin(2 * P - i * 0.7) - fl * 0.12;
      const yaw = (st.tailYaw * (0.35 + 0.15 * i) + sway * sin(t * sf + me - i * 0.6) + cur.sit * 0.30) * bp - st.side * fall * (i ? 0.10 : 0.22);
      pose(TAIL[i](B), i ? -cur.curl + wave * 0.8 : -base - comp + wave, yaw, 0);
    }

    // matrices du bassin et du poitrail, puis les pattes
    B.root.updateMatrix(); B.core.updateMatrix(); B.pelvis.updateMatrix(); B.chest.updateMatrix();
    _core.multiplyMatrices(B.root.matrix, B.core.matrix);
    _pel.multiplyMatrices(_core, B.pelvis.matrix); _che.multiplyMatrices(_core, B.chest.matrix);
    _pelI.copy(_pel).invert(); _cheI.copy(_che).invert();
    for (const f of feet) {
      const lx = f.lx, ly = f.ly, lz = f.lz;
      if (!f.front && bite.pawZ > 0) f.lz += pawZ * 0.35; // l'arrière suit un peu
      if (f.front && w.bite) { // les pattes avant se soulèvent pendant l'élan
        const u = w.bite.t < w.bite.hitAt ? w.bite.t / w.bite.hitAt : 1 + (w.bite.t - w.bite.hitAt) / (w.bite.dur - w.bite.hitAt);
        f.lz += pawZ;
        f.ly += 0.20 * bump(u, 0.62, 1.04) + 0.06 * bump(u, 1.32, 1.82) * (f.i ? 1 : 0.6);
      } else if (f.front) f.lz += pawZ;
      if (st.stomp < 0.34 && f.front && f.side === st.biteSide) f.ly += 0.13 * sin(PI * clamp(st.stomp / 0.28, 0, 1));
      if (f.front && (cabre > 0.001 || abat > 0.001)) { const a = f.side === st.biteSide ? 1 : 0.72; f.ly += (0.62 * a + 0.04 * sin(t * 6 + f.i)) * cabre; f.lz += 0.14 * cabre * a + 0.34 * abat * a; }
      if (vole > 0.001) { // en l'air : étiré au départ, ramassé, puis les pattes avant cherchent le sol
        const u = st.saut, h = f.front ? 0.34 * sin(PI * min(1, u * 1.15)) + 0.12 : lerp(0.02, 0.34, sin(PI * min(1, u * 0.8 + 0.1))), zz = f.front ? lerp(0.10, 0.46, u) : lerp(-0.46, 0.20, u);
        f.lx = lerp(f.lx, f.homeX, vole); f.lz = lerp(f.lz, f.homeZ + zz, vole); f.ly = lerp(f.ly, h, vole);
      }
      leg(f, f.front ? _cheI : _pelI, f.front ? trunk : pitch + pelvis, roll * bp, mou);
      f.lx = lx; f.ly = ly; f.lz = lz;
    }
    if (dead && T < 0.8) { // pendant la chute, les pattes portent encore le corps : aucune ne passe sous le sol
      let sink = 0;
      for (const f of feet) {
        const b = f.bones[f.bones.length - 1];
        b.updateWorldMatrix(true, false);
        sink = max(sink, 0.045 * S - (b.matrixWorld.elements[13] - st.y));
      }
      B.core.position.y += sink / S;
    }
  }

  // point stable au-dessus de la tête, pour la barre de vie et les chiffres
  function headPoint(w, dt, dead) {
    B.head.updateWorldMatrix(true, false);
    _v.set(0, 0.10, 0.08).applyMatrix4(B.head.matrixWorld);
    const dx = _v.x - st.x, dz = _v.z - st.z, dy = max(_v.y - st.y + (st.coat === CROC_GRIS ? 0.32 : 0.20) * st.size, dead ? 0.55 : 0.95 * st.size);
    const k = st.headReady ? ease(9, dt) : 1;
    st.hx += (dx * 0.75 - st.hx) * k; st.hz += (dz * 0.75 - st.hz) * k; st.hy += (dy - st.hy) * k;
    st.headReady = true;
  }

  return {
    group, rig, update,
    onEvent(e) {
      if (e.type === 'hit' && e.target === st.id) {
        const soft = e.source === 'saignement' || e.source === 'brulure' || e.source === 'poison';
        const k = soft ? 0.3 : e.source === 'entaille' ? 1.15 : e.source === 'tourbillon' ? 0.75 : 0.9;
        st.flash = max(st.flash, soft ? 0.22 : 0.5);
        if (st.flT > 0.18 || k > st.flK) { st.flNew = true; st.flK = e.kill ? 1.2 : k; }
      } else if (e.type === 'mob_apparait' && e.id === st.id) st.nait = 0;
    },
    headPosition(out) { return out.set(st.x + st.hx, st.y + st.hy, st.z + st.hz); },
    /** Milieu du corps : gerbes, gouttes de sang, anneau de cible. */
    bodyPosition(out) { return B.chest.getWorldPosition(out); },
    dispose() { rig.dispose(); group.removeFromParent(); },
  };
}
const BITE_KEYS = Object.keys(MORSURE);
const TAIL = [(B) => B.tail1, (B) => B.tail2, (B) => B.tail3, (B) => B.tail4];
const bump = (u, a, b) => (u <= a || u >= b ? 0 : sin(PI * (u - a) / (b - a)));
