// Pièces dessinées directement en triangles : clous, boucles, lames d'épaule, écharpes, emblèmes.
// Un petit objet rond taillé dans un volume puis simplifié devient un caillou à facettes ; ici, peu de triangles et des bords nets.
import { poser, doux } from '../../src/render/sculpt.js';
import { RAC, lerp, borne, v3, normale } from './outils.js';
import { nappe } from './couture.js';

/** Réunit des maillages directs (toutes les zones gardent leur numéro). */
export function reunir(l) {
  const r = { pos: [], nor: [], tri: [], zone: [] };
  for (const m of l.flat(3)) { const d = r.pos.length / 3; for (const v of m.pos) r.pos.push(v); for (const v of m.nor) r.nor.push(v); for (const t of m.tri) r.tri.push(t + d); for (const z of m.zone) r.zone.push(z); }
  return { pos: Float32Array.from(r.pos), nor: Float32Array.from(r.nor), tri: Uint32Array.from(r.tri), zone: Uint8Array.from(r.zone) };
}
/** Repère [droite, haut, dehors] dont « dehors » est n et dont le haut reste vers le haut du monde. */
export function repere(n, angle = 0) {
  const N = v3.unite(n); let H = Math.abs(N[1]) > 0.94 ? [0, 0, -Math.sign(N[1])] : [0, 1, 0]; H = v3.unite(v3.plus(H, N, -v3.scal(H, N)));
  const X = v3.croix(H, N), a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [X.map((v, i) => v * c + H[i] * s), H.map((v, i) => v * c - X[i] * s), N];
}
/** Objet rond posé en q, tourné vers n. profil : [rayon, hauteur], du bord vers le centre (le dernier peut être sur l'axe). */
export function rond(q, n, profil, nb = 8, { angle = 0, zones = null, aplat = 1 } = {}) {
  const [X, H, N] = repere(n, angle), pos = [], nor = [], tri = [], zone = [], P = profil, m = P.length - 1, rang = [];
  const pn = P.map((_, i) => { const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, m)], d = [b[0] - a[0], b[1] - a[1]]; let r = [d[1], -d[0]]; const l = Math.hypot(...r) || 1; return r.map((v) => v / l); });
  P.forEach(([r, h], i) => {
    const seul = r < 1e-6, k = seul ? 1 : nb; rang.push([pos.length / 3, k]);
    for (let j = 0; j < k; j++) { const a = (j / nb) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a) * aplat, [nr, nh] = seul ? [0, 1] : pn[i]; pos.push(...[0, 1, 2].map((t) => q[t] + X[t] * c * r + H[t] * s * r + N[t] * h)); nor.push(...v3.unite([0, 1, 2].map((t) => (X[t] * c + H[t] * s) * nr + N[t] * nh))); }
  });
  for (let i = 0; i < m; i++) for (let j = 0; j < nb; j++) {
    const [o, k] = rang[i], [o2, k2] = rang[i + 1], a = o + (j % k), b = o + ((j + 1) % k), c = o2 + (j % k2), d = o2 + ((j + 1) % k2), z = zones ? zones(i, j) : 0;
    if (k > 1) { tri.push(a, b, k2 > 1 ? d : c); zone.push(z); } if (k2 > 1) { tri.push(a, d, c); zone.push(z); }
  }
  return { pos, nor, tri, zone };
}
/** Clou à tête ronde : huit triangles, mais un ombrage de dôme. */
export const tete = (q, n, r = 0.0075) => rond(q, n, [[r, 0], [0, r * 0.72]], 8);
/** Clous posés sur un volume. */
export const clous = (sur, pts, r) => reunir(pts.map((p) => { const q = poser(sur, p, 0); return tete(q, normale(sur, q), r); }));
/** Boucle de ceinture : cadre à coins coupés et ardillon. */
export function cadre(sur, p, { l = 0.024, h = 0.026, e = 0.0052, angle = 0, haut: H0 = 0.004 } = {}) {
  const q = poser(sur, p, H0), [X, H, N] = repere(normale(sur, q), angle), pos = [], nor = [], tri = [], zone = [], c = 0.42;
  const tour = (w, t) => [[w, t - (w * 0 + c * Math.min(l, h) * (w / l))], [w - c * Math.min(l, h) * (w / l), t], [-(w - c * Math.min(l, h) * (w / l)), t], [-w, t - c * Math.min(l, h) * (w / l)], [-w, -(t - c * Math.min(l, h) * (w / l))], [-(w - c * Math.min(l, h) * (w / l)), -t], [w - c * Math.min(l, h) * (w / l), -t], [w, -(t - c * Math.min(l, h) * (w / l))]];
  const f = 0.6, coupe = [[tour(l, h), -e, 1, 0.1], [tour(l * 0.97, h * 0.97), e * 0.6, 0.6, 0.8], [tour(l * 0.8, h * 0.82), e, 0, 1], [tour(l * f, h * (f + 0.03)), -e * 0.5, -0.8, 0.6]];
  const v = (x, y, z, nx, ny, nz) => { pos.push(...[0, 1, 2].map((t) => q[t] + X[t] * x + H[t] * y + N[t] * z)); nor.push(...v3.unite([0, 1, 2].map((t) => X[t] * nx + H[t] * ny + N[t] * nz))); return pos.length / 3 - 1; };
  const id = coupe.map(([pts, z, r, nz]) => pts.map(([x, y]) => { const d = Math.hypot(x / l, y / h) || 1; return v(x, y, z, ((x / l) / d) * r, ((y / h) / d) * r, nz); }));
  for (let i = 0; i + 1 < id.length; i++) for (let j = 0; j < 8; j++) { const a = id[i][j], b = id[i][(j + 1) % 8], cc = id[i + 1][j], d = id[i + 1][(j + 1) % 8]; tri.push(a, b, cc, b, d, cc); zone.push(0, 0); }
  const w = h * 0.13, x0 = -l * 0.9, x1 = l * 0.72, z0 = e * 1.05, A = [v(x0, -w, z0 * 0.2, -0.3, -1, 0.5), v(x0, w, z0 * 0.2, -0.3, 1, 0.5), v(x1, -w * 0.7, z0 * 0.4, 0.3, -1, 0.5), v(x1, w * 0.7, z0 * 0.4, 0.3, 1, 0.5), v(x0, 0, z0 * 1.5, -0.3, 0, 1), v(x1, 0, z0 * 1.4, 0.3, 0, 1)];
  tri.push(A[0], A[2], A[4], A[2], A[5], A[4], A[4], A[5], A[1], A[5], A[3], A[1], A[2], A[3], A[5]); zone.push(0, 0, 0, 0, 0);
  return { pos, nor, tri, zone };
}

// ───────── Boucliers ronds ─────────
/** Profondeur d'un disque bombé à la distance d du milieu (r : rayon, b : flèche, z0 : le bord). */
export const bombe = (r, b, z0) => (x, y) => z0 + b * (1 - (x * x + y * y) / (r * r));
/** Planches côte à côte, d'un bord à l'autre d'un disque. sens 1 : devant, −1 : dos. */
export function planches(r, z, nb, { sens = 1, jeu = 0, rangs = 4, creux = 0 } = {}) {
  const l = (2 * r) / nb;
  return Array.from({ length: nb }, (_, i) => {
    const pos = [], nor = [], tri = [], zone = [], x0 = -r + i * l + jeu / 2, x1 = x0 + l - jeu;
    for (const x of [x0, x1]) { const Y = Math.sqrt(Math.max(0, r * r - x * x)); for (let j = 0; j <= rangs; j++) { const y = lerp(-Y, Y, j / rangs); pos.push(x, y, z(x, y) - creux); nor.push(...v3.unite([(z(x, y) - z(x + 0.01, y)) * 100, (z(x, y) - z(x, y + 0.01)) * 100, 1]).map((v) => v * sens)); } }
    for (let j = 0; j < rangs; j++) { const a = j, b = j + 1, c = rangs + 1 + j, d = c + 1; if (sens > 0) tri.push(a, c, b, c, d, b); else tri.push(a, b, c, c, b, d); zone.push(0, 0); }
    return { pos, nor, tri, zone };
  });
}
/** Cercle qui borde un disque : g grosseur. */
export const cercleNet = (r, z0, g, nb) => rond([0, 0, z0], [0, 0, 1], [[r - g * 1.1, -g * 0.8], [r + g * 0.35, -g * 0.75], [r + g * 0.75, g * 0.1], [r + g * 0.2, g * 0.95], [r - g * 1.1, g * 0.75]], nb);

// ───────── Lames d'épaule ─────────
/** Place un point dessiné bras pendant (x : dehors, −y : le long du bras) sur l'épaule gauche au repos. */
const auBras = (M, [x, y, z]) => [M.epaule[0] + (x - y) * RAC, M.epaule[1] + (x + y) * RAC, M.epaule[2] + z];
const dirBras = ([x, y, z]) => [(x - y) * RAC, (x + y) * RAC, z];
/**
 * Lames qui coiffent l'épaule et descendent le long du bras. t0 → t1 : début et fin le long du bras ; t0 < 0 : dôme, qui commence
 * à t0 degrés au-delà du sommet, côté cou. r0 → r1 : rayons en haut et en bas ; bombe : ventre de la lame ; pointe : le bas descend au milieu.
 * Rend, pour chaque lame, { maillage, point(angle, t) } ; zone 2 : le galon du bord.
 */
export function lamesEpaule(M, k, l, { galon = 0.012, large = 64, bas = 0.13, cols = 7, centre = 0.004, cotes = true } = {}) {
  const D = Math.PI / 180;
  return l.map(({ t0, t1, r0, r1 = r0, e = 0.008, bombe = 0.003, large: G = large, aplat = 1, rangs = 3 }, n) => {
    const A = G * D, dome = t0 < 0, th0 = -t0 * D, arc = dome ? th0 * r0 : 0, tot = arc + t1 - (dome ? 0 : t0), S = r0 * A;
    const f = (u, v) => {
      const a = lerp(-A, A, u), c = Math.cos(a), s = Math.sin(a), fin = 1 - (bas * r0 * s * s) / tot, d = v * tot * fin;
      if (d < arc) { const th = (arc - d) / r0, R = r0 + bombe * Math.sin((d / tot) * Math.PI); return auBras(M, [(centre + Math.cos(th) * c * R) * k, Math.sin(th) * (0.35 + 0.65 * c) * R * aplat * k, s * R * 1.05 * k]); }
      const t = d - arc + (dome ? 0 : t0), q = borne((t - Math.max(t0, 0)) / (t1 - Math.max(t0, 0))), R = lerp(r0, r1, q ** 1.4) + bombe * Math.sin(borne(d / tot) * Math.PI);
      return auBras(M, [(centre + c * R) * k, -t * k, s * R * 1.05 * k]);
    };
    const us = Array.from({ length: cols + 1 }, (_, i) => i / cols), vs = Array.from({ length: rangs + 1 }, (_, i) => i / rangs), g = galon / tot, gu = galon / (2 * S);
    const U = galon && cotes ? [0, gu, ...us.slice(1, -1).map((u) => lerp(gu, 1 - gu, u)), 1 - gu, 1] : us, V = galon ? [...vs.slice(0, -1).map((v) => v * (1 - g) / (1 - 1 / rangs) * (1 - 1 / rangs) * 1), 1 - g, 1] : vs;
    if (galon) { for (let i = 0; i < V.length - 1; i++) V[i] = (i / (V.length - 2)) * (1 - g); }
    const c0 = auBras(M, [centre * k, 0, 0]);
    const m = nappe(f, U, V, { epais: e, envers: V.length - 2, dehors: (p) => { const q = v3.moins(p, c0); return v3.plus(q, dirBras([0, 1, 0]), dome ? 0 : -v3.scal(q, dirBras([0, 1, 0]))); }, zones: galon ? (i, j, nu, nv) => (j === nv - 1 || (cotes && (i === 0 || i === nu - 1)) ? 2 : 0) : null });
    const point = (deg, t) => { const u = borne((deg * D + A) / (2 * A)), d = dome ? arc + t : t - t0, a = lerp(-A, A, u), v = borne(d / (tot * (1 - (bas * r0 * Math.sin(a) ** 2) / tot))), h = 0.004, p = f(u, v), x = v3.moins(f(Math.min(u + h, 1), v), f(Math.max(u - h, 0), v)), y = v3.moins(f(u, Math.min(v + h, 1)), f(u, Math.max(v - h, 0))); let N = v3.unite(v3.croix(x, y)); if (v3.scal(N, v3.moins(p, c0)) < 0) N = N.map((q) => -q); return [v3.plus(p, N, e / 2), N]; };
    return { maillage: m, point, f };
  });
}

// ───────── Jambes et pieds ─────────
/** Rayon de la jambe gauche autour de son axe, à la hauteur y, dans la direction a (0 devant, π/2 dehors) ; rend aussi l'axe. */
export function tourJambe(c) {
  const M = c.M, P = [M.cheville, M.genou, M.hanche], axe = (y) => { const [a, b] = y < M.genou[1] ? [P[0], P[1]] : [P[1], P[2]], t = (y - a[1]) / (b[1] - a[1]); return [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)]; };
  return (y, a, ep = 0) => { const o = axe(y), s = Math.sin(a), k = Math.cos(a); let r = 0.2; for (let i = 0; i < 50; i++) { const d = c.jambe.d(o[0] + s * r, y, o[2] + k * r); if (d < 2e-4) break; r -= d * 0.8; if (r < 0.02) break; } return [o[0] + s * (r + ep), y, o[2] + k * (r + ep)]; };
}
/**
 * Fourreau autour de la jambe gauche : rangs = [hauteur, épaisseur, zone ?]… de haut en bas. biais : pente des rangs ; arete : pli devant.
 * bord : épaisseur de la lèvre du haut, retournée vers l'intérieur.
 */
export function fourreau(c, rangs, { cols = 12, biais = null, arete = 0, bord = 0.008, fermeBas = true } = {}) {
  const T = tourJambe(c), R = [[rangs[0][0] - 0.004, rangs[0][1] - bord, rangs[0][2]], ...rangs, ...(fermeBas ? [[rangs.at(-1)[0] + 0.004, rangs.at(-1)[1] - bord, rangs.at(-1)[2]]] : [])], pos = [], nor = [], tri = [], zone = [], n = R.length;
  const P = R.map(([y, e], j) => Array.from({ length: cols }, (_, i) => { const a = (i / cols) * 2 * Math.PI; return T(y + (biais ? biais(a, y, j) : 0), a, e + arete * Math.max(0, 1 - Math.abs(Math.sin(a / 2)) * 5)); }));
  P.forEach((l, j) => l.forEach((p, i) => {
    const h = v3.moins(l[(i + 1) % cols], l[(i + cols - 1) % cols]), v = v3.moins(P[Math.max(j - 1, 0)][i], P[Math.min(j + 1, n - 1)][i]); let m = v3.unite(v3.croix(v, h));
    const a = (i / cols) * 2 * Math.PI, dehors = [Math.sin(a), 0, Math.cos(a)]; if (v3.scal(m, dehors) < 0 && j > 0 && (j < n - 1 || !fermeBas)) m = m.map((q) => -q); if (j === 0) m = v3.unite([dehors[0] * 0.2, 1, dehors[2] * 0.2]); if (fermeBas && j === n - 1) m = v3.unite([dehors[0] * 0.2, -1, dehors[2] * 0.2]);
    pos.push(...p); nor.push(...m);
  }));
  for (let j = 0; j + 1 < n; j++) for (let i = 0; i < cols; i++) { const a = j * cols + i, b = j * cols + ((i + 1) % cols), d = a + cols, e = b + cols; tri.push(a, d, b, b, d, e);   // vu de dehors, de haut en bas
    zone.push(R[j + 1][2] || 0, R[j + 1][2] || 0); }
  return { pos, nor, tri, zone };
}
/** Botte gauche d'un seul tenant : la tige (rangs, comme un fourreau) puis le pied. lames : pied en écailles d'acier. Rend { cuir, semelle }. */
export function botteNette(c, rangs, { cols = 12, lames = false, gros = 1 } = {}) {
  const M = c.M, [ax, , az] = M.cheville, kz = M.pied / 0.265, kw = c.genre === 'homme' ? 1 : 0.9, tige = fourreau(c, rangs, { cols, fermeBas: false }), { pos, nor, tri, zone } = tige;
  // anneaux du pied : [haut y, z ; bas y, z ; demi-largeur]
  let F = [[0.106, 0.047, 0.044, -0.0665, 0.0465], [0.09, 0.07, 0.012, -0.058, 0.0445], [0.073, 0.098, 0.009, 0.035, 0.047], [0.059, 0.138, 0.009, 0.118, 0.0555], [0.045, 0.182, 0.011, 0.172, 0.048]];
  if (lames) F = F.flatMap((r, i) => (i < 2 ? [r] : [r, [r[0] - 0.006, r[1] + 0.002, r[2], r[3] + 0.002, r[4] - 0.005]]));
  let av = pos.length / 3 - cols;
  const P = (i) => pos.slice(i * 3, i * 3 + 3), face = (a, b, d) => { const n = v3.croix(v3.moins(P(b), P(a)), v3.moins(P(d), P(a))), m = [0, 1, 2].map((q) => nor[a * 3 + q] + nor[b * 3 + q] + nor[d * 3 + q]); if (v3.scal(n, m) < 0) tri.push(a, d, b); else tri.push(a, b, d); zone.push(0); };
  for (const [yt, zt, yb, zb, w0] of F) {
    const w = w0 * kw * gros, ici = pos.length / 3, h = [yt * lerp(1, kw, 0.5), az + zt * kz], b = [yb, az + zb * kz], x0 = ax + 0.05 * ((zt + zb) / 2 + 0.01);
    const d = v3.unite([0, h[0] - b[0], h[1] - b[1]]);
    for (let i = 0; i < cols; i++) { const a = (i / cols) * 2 * Math.PI, k = Math.cos(a), s = Math.sin(a), K = k < 0 ? -(Math.abs(k) ** 0.55) : k ** 1.15, S = Math.sign(s) * Math.abs(s) ** 0.8, t = 0.5 + 0.5 * K; pos.push(x0 + S * w, lerp(b[0], h[0], t), lerp(b[1], h[1], t)); nor.push(...v3.unite([s * 1.1, d[1] * k, d[2] * k])); }
    for (let i = 0; i < cols; i++) { const j = (i + 1) % cols; face(av + i, av + j, ici + i); face(av + j, ici + j, ici + i); }
    av = ici;
  }
  const bout = pos.length / 3; pos.push(ax + 0.0095, 0.023, az + 0.208 * kz); nor.push(0, 0.25, 0.97); for (let i = 0; i < cols; i++) face(av + i, av + ((i + 1) % cols), bout);
  // semelle : contour vu de dessus, un peu plus large que le pied
  const demi = [[0.024, -0.071], [0.04, -0.048], [0.041, 0.01], [0.048, 0.07], [0.058, 0.122], [0.05, 0.172], [0.024, 0.209]], C = [...demi, ...demi.slice().reverse().map(([x, z]) => [-x, z])], sp = [], sn = [], st = [], sz = [], N = C.length;
  for (const [y, e] of [[0.016, 0.0], [0.012, 0.0022], [0, 0.0008]]) C.forEach(([x, z]) => { const l = Math.hypot(x / 0.05, (z - 0.07) / 0.14); sp.push(ax + 0.05 * (z + 0.01) + (x + Math.sign(x) * e) * kw * gros, y, az + (z + Math.sign(z - 0.06) * e) * kz); sn.push(...v3.unite([x / 0.05 / l, y > 0.014 ? 1.2 : y < 0.01 ? -0.4 : 0.3, (z - 0.07) / 0.14 / l])); });
  for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + ((i + 1) % N); st.push(a, a + N, b, b, a + N, b + N); sz.push(0, 0); }
  // sens des faces d'après les normales
  for (let t = 0; t < st.length; t += 3) { const q = (i) => sp.slice(i * 3, i * 3 + 3), n = v3.croix(v3.moins(q(st[t + 1]), q(st[t])), v3.moins(q(st[t + 2]), q(st[t]))), m = [0, 1, 2].map((k) => sn[st[t] * 3 + k] + sn[st[t + 1] * 3 + k] + sn[st[t + 2] * 3 + k]); if (v3.scal(n, m) < 0) [st[t + 1], st[t + 2]] = [st[t + 2], st[t + 1]]; }
  for (let i = 1; i + 1 < N; i++) { st.push(2 * N, 2 * N + i, 2 * N + i + 1); sz.push(0); }
  return { cuir: { pos, nor, tri, zone }, semelle: { pos: sp, nor: sn, tri: st, zone: sz } };
}

// ───────── Emblèmes cousus ─────────
/** Coupe un polygone plat par le triangle abc (2D) : ce qui reste à l'intérieur. */
function decouper(P, [a, b, c]) {
  const sens = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? 1 : -1;
  for (const [p, q] of [[a, b], [b, c], [c, a]]) {
    const d = (m) => sens * ((q[0] - p[0]) * (m[1] - p[1]) - (q[1] - p[1]) * (m[0] - p[0])), r = [];
    for (let i = 0; i < P.length; i++) { const m = P[i], n = P[(i + 1) % P.length], dm = d(m), dn = d(n); if (dm >= -1e-9) r.push(m); if (dm * dn < -1e-16) { const t = dm / (dm - dn); r.push([m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t]); } }
    P = r; if (P.length < 3) return [];
  }
  return P;
}
/** Pose un dessin plat (triangles de points [x, y]) sur le dos d'une cape : il est découpé sur ses triangles, donc il la suit exactement. */
export function broder(m, tris, e = 0.0022) {
  const pos = [], nor = [], tri = [], zone = [], vus = new Map(), origine = new Map();   // origine : les trois coins de la cape qui portent ce point
  for (let t = 0; t < m.tri.length; t += 3) {
    if (m.zone[t / 3] === 1) continue;
    const T = [0, 1, 2].map((k) => [0, 1, 2].map((c) => m.pos[m.tri[t + k] * 3 + c])), N = [0, 1, 2].map((k) => [0, 1, 2].map((c) => m.nor[m.tri[t + k] * 3 + c])), [a, b, c] = T;
    if (N[0][2] + N[1][2] + N[2][2] > -0.6 || Math.max(a[2], b[2], c[2]) > 0) continue;
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    const id = ([x, y]) => { const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, w = 1 - u - v, k = `${Math.round(x * 2e4)},${Math.round(y * 2e4)}`; if (!vus.has(k)) { const n = v3.unite([0, 1, 2].map((q) => u * N[0][q] + v * N[1][q] + w * N[2][q])); vus.set(k, pos.length / 3); pos.push(x + n[0] * e, y + n[1] * e, u * a[2] + v * b[2] + w * c[2] + n[2] * e); nor.push(...n); origine.set(cleDe(...pos.slice(-3)), [[a, u], [b, v], [c, w]]); } return vus.get(k); };
    for (const P of tris) { const q = decouper(P, T); for (let i = 1; i + 1 < q.length; i++) { const s = (q[i][0] - q[0][0]) * (q[i + 1][1] - q[0][1]) - (q[i][1] - q[0][1]) * (q[i + 1][0] - q[0][0]); if (Math.abs(s) < 2e-7) continue; const f = (s < 0 ? [q[0], q[i], q[i + 1]] : [q[0], q[i + 1], q[i]]).map(id); if (new Set(f).size < 3) continue; tri.push(...f); zone.push(0); } }
  }
  return { pos, nor, tri, zone, origine };
}
export const cleDe = (x, y, z) => `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
/** Feuille à cinq lobes, avec sa nervure en creux. */
export function dessinFeuille(cx, cy, h) {
  const d = [[0.07, -1.34], [0.07, -0.9], [0.4, -0.88], [0.5, -0.7], [0.36, -0.46], [0.62, -0.36], [0.72, -0.14], [0.46, 0.1], [0.58, 0.24], [0.58, 0.46], [0.33, 0.62], [0.24, 0.9], [0, 1.08]], P = ([x, y], s = 1) => [cx + x * h * s, cy + y * h], t = [];
  for (const s of [-1, 1]) for (let i = 0; i + 1 < d.length; i++) {
    const n = i > 0 && i < 10 ? 0.05 : 0, n1 = i + 1 > 0 && i + 1 < 10 ? 0.05 : 0, a = P([Math.min(n, d[i][0]), d[i][1]], s), b = P(d[i], s), c = P([Math.min(n1, d[i + 1][0]), d[i + 1][1]], s), e = P(d[i + 1], s);
    t.push([a, b, e]); if (d[i + 1][0] > 0) t.push([a, e, c]);
  }
  return t;
}
/** Soleil à huit rayons droits, un long, un court. */
export function dessinSoleil(cx, cy, k) {
  const P = (r, a) => [cx + Math.sin(a) * r * k, cy + Math.cos(a) * r * k], t = [], n = 12;
  for (let i = 0; i < n; i++) t.push([P(0, 0), P(0.036, (i / n) * 2 * Math.PI), P(0.036, ((i + 1) / n) * 2 * Math.PI)]);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, L = i % 2 ? 0.084 : 0.112, w = 0.32; t.push([P(0.048, a - w), P(0.05, a), P(L, a)], [P(0.05, a), P(0.048, a + w), P(L, a)]); }
  return t;
}

// ───────── Écharpe ─────────
/** Écharpe enroulée : un seul tissu à trois bourrelets, plus bas devant. sur : ce qu'elle recouvre ; bavette : pointe qui descend devant. */
export function echarpe(M, k, { gros = 1, cols = 18, sur = null, bavette = 0 } = {}) {
  const [, ny, nz] = M.neck, P = [[0.057, 0.03], [0.069, 0.056], [0.086, 0.05], [0.091, 0.029], [0.085, 0.014], [0.106, 0.008], [0.112, -0.014], [0.103, -0.029], [0.12, -0.036], [0.121, -0.056], [0.1, -0.068]], c = [P.length - 1];
  const f = (u, v) => {
    const a = u * 2 * Math.PI, q = v * c[0], i = Math.min(Math.floor(q), c[0] - 1), t = q - i, devant = bavette * Math.max(0, Math.cos(a)) ** 3 * doux(v, 0.45, 0.95), dv = 0.4 * Math.sin(a * 2 + 0.7), r = lerp(P[i][0], P[i + 1][0], t), y = lerp(P[i][1], P[i + 1][1], t), av = Math.cos(a), g = 1 + 0.045 * Math.sin(a * 3 + v * 7) * doux(v, 0.1, 0.4) + 0.02 * dv;
    const p = [Math.sin(a) * r * k * g * lerp(1.03, 0.84, doux(v, 0.25, 0.7)) * gros, ny + (y + 0.006 * Math.sin(a * 2 + v * 5) + 0.012 * Math.sin(a + 0.6) * v) * k * gros - 0.026 * av * (0.35 + 0.65 * v) + 0.004 - devant, nz + 0.006 + av * r * k * g * gros];
    if (sur) { const H = 0.003 * doux(v, 0.2, 0.4) + 0.009 * (v > 0.45 && v < 0.97 ? 1 : 0); for (let n = 0; n < 10; n++) { const d = sur.d(...p) - H; if (d > -1e-4) break; const g = normale(sur, p, 0.006); for (let q = 0; q < 3; q++) p[q] -= g[q] * d * 0.9; } }   // posée sur le col, jamais dedans
    return p;
  };
  return { f, maillage: nappe(f, Array.from({ length: cols }, (_, i) => i / cols), P.length - 1, { ferme: true, simple: true, zones: (i, j) => (j === 3 || j === 6 ? 2 : 0), dehors: (p, u, v) => { const a = u * 2 * Math.PI, i = Math.round(v * c[0]), A = P[Math.max(i - 1, 0)], B = P[Math.min(i + 1, c[0])], d = [B[0] - A[0], B[1] - A[1]]; return [-Math.sin(a) * d[1], d[0], -Math.cos(a) * d[1]]; } }) };
}
