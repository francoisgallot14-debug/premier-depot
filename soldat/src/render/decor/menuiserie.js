// Petite menuiserie du décor : blocs rabotés, rondins, surfaces courbes. Sert aux accessoires, aux coffres et aux Veilleuses.
import * as THREE from 'three';
import { Pate, icosphere, sin, cos, abs, max, hypot, PI, fois, mel, doux } from './outils.js';

// Un bloc : 8 coins × 3 points (un par face touchée) ; faces, arêtes rabotées, coins.
const TOPO = (() => {
  const id = (a, b, c, axe) => (a + b * 2 + c * 4) * 3 + axe, faces = [], aretes = [];
  for (const s of [0, 1]) {
    faces.push([id(s, 0, 0, 0), id(s, 1, 0, 0), id(s, 1, 1, 0), id(s, 0, 1, 0)], [id(0, s, 0, 1), id(1, s, 0, 1), id(1, s, 1, 1), id(0, s, 1, 1)], [id(0, 0, s, 2), id(1, 0, s, 2), id(1, 1, s, 2), id(0, 1, s, 2)]);
    for (const t of [0, 1]) aretes.push([id(s, t, 0, 0), id(s, t, 1, 0), id(s, t, 1, 1), id(s, t, 0, 1)], [id(s, 0, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, 0, t, 2)], [id(0, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(0, s, t, 2)]);
  }
  const coins = [];
  for (let k = 0; k < 8; k++) coins.push([k * 3, k * 3 + 1, k * 3 + 2]);
  return { faces, aretes, coins };
})();
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();

/** Face plate (3 ou 4 points), toujours tournée loin du point `dedans`. uv(q) → [u, v]. */
export function plan(m, pts, dedans, col, nature = 4, uv = null, sway = 0) {
  const [a, b, c] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  const l = hypot(x, y, z) || 1, g = x * (a[0] - dedans[0]) + y * (a[1] - dedans[1]) + z * (a[2] - dedans[2]) < 0 ? -1 : 1;
  x *= g / l; y *= g / l; z *= g / l;
  const ids = pts.map((q) => { const [u, v] = uv ? uv(q) : [q[0] * 0.5 + q[2] * 0.5, q[1] * 0.5]; return m.sommet(q[0], q[1], q[2], x, y, z, typeof col === 'function' ? col(q, y) : col, sway, u, v, nature); });
  for (let k = 1; k < ids.length - 1; k++) if (g > 0) m.tri(ids[0], ids[k], ids[k + 1]); else m.tri(ids[0], ids[k + 1], ids[k]);
}

/**
 * Bloc aux arêtes rabotées (b = 0 : boîte simple, 12 triangles). c : centre, d : dimensions, r : rotation [x, y, z].
 * nature 1 : bois, le fil suit la plus grande dimension ; 3 : pierre.
 */
export function bloc(m, c, d, col, { r = [0, 0, 0], b = 0.03, nature = 1, clair = 1.22, pointe = 0 } = {}) {
  _m.makeRotationFromEuler(_e.set(...r));
  const h = d.map((v) => v / 2), long = d[1] >= d[0] && d[1] >= d[2] ? 1 : d[0] >= d[2] ? 0 : 2, dec = (c[0] * 7.3 + c[1] * 3.1 + c[2] * 5.7) % 1, P = [];
  for (let k = 0; k < 8; k++) for (let axe = 0; axe < 3; axe++) {
    const q = [0, 1, 2].map((a) => { const s = (k >> a) & 1 ? 1 : -1; return s * (h[a] - (a === axe ? 0 : b)); });
    if (pointe && q[1] > 0) { q[0] *= 1 - pointe; q[2] *= 1 - pointe; }
    _v.set(...q).applyMatrix4(_m);
    P.push([_v.x + c[0], _v.y + c[1], _v.z + c[2], ...q]);
  }
  const uv = nature === 1 ? (q) => [(q[3 + (long + 1) % 3] + q[3 + (long + 2) % 3]) * 0.8 + dec, q[3 + long] * 0.28 + dec * 3] : (q) => [q[0] * 0.45 + q[1] * 0.2 + dec, q[2] * 0.45 + q[1] * 0.4];
  for (const f of TOPO.faces) plan(m, f.map((k) => P[k]), c, col, nature, uv);
  if (!b) return;
  const vif = fois(col, clair);
  for (const f of TOPO.aretes) plan(m, f.map((k) => P[k]), c, vif, nature, uv);
  for (const f of TOPO.coins) plan(m, f.map((k) => P[k]), c, vif, nature, uv);
}

/** Rondin de a à b (points [x, y, z]). bouts : couleur des tranches (ou null). pointe : longueur taillée en pointe au bout b. */
export function rondin(m, a, b, r, col, { cotes = 7, r2 = r, bouts = null, pointe = 0, sway = 0, courbe = 0, nature = 1 } = {}) {
  const at = (t, q) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + courbe * sin(t * PI), a[2] + (b[2] - a[2]) * t, q], L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const pts = pointe ? [at(0, r), at(1 - pointe / L, r2), at(1, 0.012)] : courbe ? [at(0, r), at(0.33, r), at(0.67, r2), at(1, r2)] : [at(0, r), at(1, r2)];
  const f = typeof col === 'function' ? col : (t, an) => fois(col, 0.92 + 0.16 * sin(an * 2 + a[0] * 3) + (pointe && t > 0.9 ? 0.35 : 0));
  m.tube(pts, cotes, { couleur: f, nature, sway: () => sway, freqU: 1, freqV: 0.4 });
  if (bouts) {
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L];
    if (!pointe) disque(m, b, d, r2, cotes, bouts, sway);
    disque(m, a, d.map((v) => -v), r, cotes, bouts, sway);
  }
}

/** Disque plat tourné vers n, un peu plus sombre au bord. */
export function disque(m, c, n, r, cotes, col, sway = 0, nature = 4) {
  const N = _v.set(...n).normalize().clone(), A = abs(N.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  A.addScaledVector(N, -A.dot(N)).normalize();
  const B = new THREE.Vector3().crossVectors(N, A), o = m.sommet(...c, N.x, N.y, N.z, fois(col, 0.85), sway, 0.5, 0.5, nature);
  const e = Array.from({ length: cotes }, (_, k) => { const w = (k / cotes) * PI * 2, x = cos(w) * r, y = sin(w) * r; return m.sommet(c[0] + A.x * x + B.x * y, c[1] + A.y * x + B.y * y, c[2] + A.z * x + B.z * y, N.x, N.y, N.z, col, sway, 0.5 + x, 0.5 + y, nature); });
  for (let k = 0; k < cotes; k++) m.tri(o, e[k], e[(k + 1) % cotes]);
}

/** Surface courbe : f(u, v) → [x, y, z], u et v de 0 à 1. couleur(u, v), sway(u, v). Normales lissées. */
export function surface(m, nu, nv, f, couleur, { nature = 4, sway = () => 0, uv = (u, v) => [u, v] } = {}) {
  const v0 = m.nb, i0 = m.i.length;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, q = f(u, v); m.sommet(q[0], q[1], q[2], 0, 1, 0, couleur(u, v), sway(u, v), ...uv(u, v), nature); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * (nu + 1) + i, b = a + nu + 1; m.i.push(a, b, a + 1, a + 1, b, b + 1); }
  m.lisse(v0, i0);
}

/** Forme tournée autour de y : profil = [[rayon, y, couleur], …] de bas en haut. */
export function tour(m, cx, cz, profil, cotes, { nature = 4, relief = null, plat = false, sway = 0 } = {}) {
  const pt = (k, j) => { const an = (j / cotes) * PI * 2, r = profil[k][0] * (relief ? relief(k, an) : 1); return [cx + cos(an) * r, profil[k][1], cz + sin(an) * r]; };
  if (plat) {
    for (let k = 0; k < profil.length - 1; k++) for (let j = 0; j < cotes; j++) {
      const c0 = profil[k][2], c1 = profil[k + 1][2], y0 = profil[k][1];
      plan(m, [pt(k, j), pt(k, j + 1), pt(k + 1, j + 1), pt(k + 1, j)], [cx, (y0 + profil[k + 1][1]) / 2, cz], (q) => (q[1] <= y0 + 1e-6 ? c0 : c1), nature, (q) => [(j + (q === 0 ? 0 : 0.5)) * 0.21 + q[1] * 0.02, q[1] * 0.35], sway);
    }
    return;
  }
  const v0 = m.nb, i0 = m.i.length, n = cotes + 1;
  profil.forEach((p, k) => { for (let j = 0; j <= cotes; j++) m.sommet(...pt(k, j), 0, 1, 0, p[2], sway, (j / cotes) * 2, p[1] * 0.35, nature); });
  for (let k = 0; k < profil.length - 1; k++) for (let j = 0; j < cotes; j++) { const a = v0 + k * n + j; m.i.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  m.lisse(v0, i0);
  for (let k = 0; k < profil.length; k++) {
    const a = (v0 + k * n) * 3, b = a + cotes * 3, x = m.n[a] + m.n[b], y = m.n[a + 1] + m.n[b + 1], z = m.n[a + 2] + m.n[b + 2], l = hypot(x, y, z) || 1;
    for (const q of [a, b]) { m.n[q] = x / l; m.n[q + 1] = y / l; m.n[q + 2] = z / l; }
  }
}

/** Caillou anguleux. d : demi-dimensions. */
export function caillou(m, c, d, col, rng, { detail = 1, clair = null, nature = 3 } = {}) {
  const ico = icosphere(detail), n = ico.p.length / 3, P = [];
  const plans = Array.from({ length: 7 }, (_, k) => { const y = rng.range(-0.3, 1), a = k * 2.4 + rng.range(-0.5, 0.5), q = Math.sqrt(max(0, 1 - y * y)); return [cos(a) * q, y, sin(a) * q, rng.range(0.66, 0.92)]; });
  for (let k = 0; k < n; k++) {
    const x = ico.p[k * 3], y = ico.p[k * 3 + 1], z = ico.p[k * 3 + 2];
    let r = 1.05;
    for (const q of plans) { const s = x * q[0] + y * q[1] + z * q[2]; if (s > 0.05) r = Math.min(r, q[3] / s); }
    P.push([c[0] + x * r * d[0], c[1] + y * r * d[1], c[2] + z * r * d[2]]);
  }
  for (let k = 0; k < ico.i.length; k += 3) plan(m, [P[ico.i[k]], P[ico.i[k + 1]], P[ico.i[k + 2]]], c, (q, ny) => (clair ? mel(col, clair, doux(0.2, 0.9, ny)) : fois(col, 0.9 + 0.3 * ny)), nature, (q) => [q[0] * 0.5 + q[1] * 0.3, q[2] * 0.5 + q[1] * 0.3]);
}

/** Roue à rayons, dans le plan yz, centrée en c. */
export function roue(m, c, r, col, fer, n = 12) {
  const R = [[r, -0.045], [r, 0.045], [r * 0.84, 0.035], [r * 0.84, -0.035]], pt = (k, q) => { const a = (k / n) * PI * 2; return [c[0] + q[1], c[1] + cos(a) * q[0], c[2] + sin(a) * q[0]]; };
  for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) {
    const a = ((k + 0.5) / n) * PI * 2, dd = [c[0], c[1] + cos(a) * r * 0.92, c[2] + sin(a) * r * 0.92];
    plan(m, [pt(k, R[q]), pt(k + 1, R[q]), pt(k + 1, R[(q + 1) % 4]), pt(k, R[(q + 1) % 4])], dd, q === 0 ? fer : col, q === 0 ? 4 : 1);
  }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * PI + 0.2, dy = cos(a) * r * 0.86, dz = sin(a) * r * 0.86; rondin(m, [c[0], c[1] - dy, c[2] - dz], [c[0], c[1] + dy, c[2] + dz], 0.028, col, { cotes: 4 }); }
  rondin(m, [c[0] - 0.09, c[1], c[2]], [c[0] + 0.09, c[1], c[2]], 0.085, col, { cotes: 7, bouts: fer });
}

export { Pate };
