// Formes construites point par point, en complément de src/render/sculpt.js : disques bombés, cerclages, lames, capes, feuilles.
// Là où il faut un cercle parfait ou un bord de couleur net avec peu de triangles, c'est plus juste qu'un volume simplifié.
// Chaque fonction rend une liste de parties { pos, tri } ; assembler() en fait un maillage prêt pour fabriquer({ maillage }).
import * as THREE from 'three';
import { importer, reunir, normalesFaces, champ } from '../../src/render/sculpt.js';

const { PI, sin, cos, abs, max, min, hypot } = Math;

const partie = (pos, tri, envers = false) => ({ pos, tri: envers ? tri.flatMap((_, i) => (i % 3 ? [] : [tri[i + 1], tri[i], tri[i + 2]])) : tri });
/** Réunit des parties [partie, numéro de zone] en un maillage ; les zones 1, 2… se déclarent avec zonesDe(). */
export function assembler(parties) {
  const M = parties.map(([p, z = 0]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos.flat(), 3)); g.setIndex(p.tri);
    const m = importer(g); m.zone.fill(z); return m;
  });
  return M.length > 1 ? reunir(M) : M[0];
}
/** Zones déjà posées dans le maillage : [[nom, couleur]…] → option zones de fabriquer (le trait n'y touche pas). */
export const zonesDe = (...l) => l.map(([nom, couleur]) => ({ nom, couleur, champ: champ(() => 1) }));

/** Surface de révolution autour de z. profil : [[rayon, z]…] ; un profil qui s'écarte du centre regarde vers +z. */
export function tour(profil, n = 24, { ferme = false, envers = false, phase = 0 } = {}) {
  const pos = [], tri = [], ids = profil.map(([r, z]) => { const k = pos.length; if (r < 1e-6) { pos.push([0, 0, z]); return () => k; } for (let a = 0; a < n; a++) { const t = (a / n) * 2 * PI + phase; pos.push([cos(t) * r, sin(t) * r, z]); } return (a) => k + (a % n); });
  for (let i = 0; i < profil.length - (ferme ? 0 : 1); i++) {
    const A = ids[i], B = ids[(i + 1) % profil.length];
    for (let a = 0; a < n; a++) { const q = [A(a), B(a), B(a + 1), A(a + 1)]; if (q[1] !== q[2]) tri.push(q[0], q[1], q[2]); if (q[0] !== q[3]) tri.push(q[0], q[2], q[3]); }
  }
  return partie(pos, tri, envers);
}
/** Boudin le long d'une courbe fermée. section : [[vers l'extérieur, vers +z]…] ; dehors(i) : direction extérieure au point i. */
export function boudin(points, section) {
  const n = points.length, s = section.length, pos = [], tri = [];
  points.forEach((p, i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n], t = [b[0] - a[0], b[1] - a[1]], l = hypot(...t), d = [t[1] / l, -t[0] / l];
    for (const [e, z] of section) pos.push([p[0] + d[0] * e, p[1] + d[1] * e, p[2] + z]);
  });
  for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const A = i * s + j, B = i * s + ((j + 1) % s), C = ((i + 1) % n) * s + ((j + 1) % s), D = ((i + 1) % n) * s + j; tri.push(A, C, D, A, B, C); }
  return partie(pos, tri);
}
/** Surface tendue dans un contour [x, y] : anneaux de k0 à k1 (parts du contour, 0 = centre). z(x, y) : hauteur. */
export function voile(contour, parts, z, envers = false) {
  const n = contour.length, pos = [], tri = [], c = [0, contour.reduce((a, p) => a + p[1], 0) / n];
  const ids = parts.map((k) => { const d = pos.length; if (!k) { pos.push([c[0], c[1], z(c[0], c[1])]); return () => d; } contour.forEach(([x, y]) => { const X = c[0] + (x - c[0]) * k, Y = c[1] + (y - c[1]) * k; pos.push([X, Y, z(X, Y)]); }); return (a) => d + (a % n); });
  for (let i = 0; i < parts.length - 1; i++) for (let a = 0; a < n; a++) { const A = ids[i](a), B = ids[i + 1](a), C = ids[i + 1](a + 1), D = ids[i](a + 1); tri.push(A, B, C); if (A !== D) tri.push(A, C, D); }
  return partie(pos, tri, envers);
}

/** Contour droit de la feuille de chêne (emblème du jeu) : [demi-largeur, hauteur], de la queue à la pointe, pour une hauteur 1. */
const FEUILLE = [[0.017, 0], [0.019, 0.1], [0.026, 0.15], [0.07, 0.175], [0.125, 0.21], [0.146, 0.255], [0.128, 0.3], [0.092, 0.33], [0.12, 0.36], [0.2, 0.395], [0.24, 0.445], [0.225, 0.5], [0.165, 0.54], [0.128, 0.565], [0.155, 0.595], [0.225, 0.635], [0.252, 0.685], [0.23, 0.74], [0.165, 0.775], [0.122, 0.795], [0.14, 0.83], [0.142, 0.88], [0.112, 0.94], [0.06, 0.982], [0, 1]];
/** Feuille de chêne tendue sur une surface. sur(x, y) → [x, y, z] ; h : hauteur ; la nervure est en léger relief ou en creux. */
export function feuilleSur(sur, h, { envers = false, nervure = 0, col = [-1, 0, 1] } = {}) {
  const pos = [], tri = [], n = col.length;
  for (const [w, y] of FEUILLE) for (const k of col) { const p = sur(w * h * k, (y - 0.5) * h + 0.36 * w * h * abs(k) ** 1.5); if (k === 0) p[2] += nervure; pos.push(p); }
  for (let i = 0; i < FEUILLE.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = b + n, d = a + n; if (i < FEUILLE.length - 2) tri.push(a, b, c, a, c, d); else tri.push(a, b, c); }
  return partie(pos, tri, envers);
}
/** Petites têtes de clou : pyramides à cinq pans. */
export function clous(points, r = 0.009, h = 0.007) {
  const pos = [], tri = [];
  for (const p of points) { const k = pos.length; for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; pos.push([p[0] + cos(a) * r, p[1] + sin(a) * r, p[2]]); } pos.push([p[0], p[1], p[2] + h]); for (let i = 0; i < 5; i++) tri.push(k + i, k + ((i + 1) % 5), k + 5); }
  return partie(pos, tri);
}

/** Lame le long de +z : tranchants clairs, méplats, gouttière. l : longueur, w : demi-largeur, e : demi-épaisseur. Zones : 0 méplat, 1 tranchant, 2 gouttière. */
export function lameEpee({ z0 = 0.05, l = 0.72, w = 0.036, e = 0.0105, pointe = 0.11 } = {}) {
  const S = [[z0, 1], [z0 + (l - pointe) * 0.5, 0.94], [z0 + (l - pointe) * 0.74, 0.9], [z0 + l - pointe, 0.86], [z0 + l - pointe * 0.45, 0.58]], fin = [0, 0, z0 + l], P = [];
  const bande = (a, b, ea, eb, n0 = 0, n1 = S.length) => { for (const sx of [1, -1]) for (const sy of [1, -1]) { const pos = [], tri = []; for (let i = n0; i < n1; i++) { const [z, k] = S[i]; pos.push([ea * sx * (0.6 + 0.4 * k), a * w * k * sy, z], [eb * sx * (0.6 + 0.4 * k), b * w * k * sy, z]); } for (let i = 0; i < n1 - n0 - 1; i++) { const q = i * 2; tri.push(q, q + 1, q + 3, q, q + 3, q + 2); } if (n1 === S.length) { const q = pos.length; pos.push(fin); tri.push(q - 2, q - 1, q); } P.push(partie(pos, tri, sx * sy < 0)); } return P.splice(0).reduce((r, p) => { const d = r.pos.length; r.pos.push(...p.pos); r.tri.push(...p.tri.map((v) => v + d)); return r; }, { pos: [], tri: [] }); };
  return [[bande(0.24, 0.6, e, e), 0], [bande(0.6, 1, e, 0.0006), 1], [bande(0, 0.24, e * 0.55, e, 0, 3), 2], [bande(0, 0.24, e, e, 2), 0]];
}

// ───────── Plaques : métal et cuir épais ─────────
/** Colonnes ou rangs d'une plaque de −1 à 1 (ou 0 à 1) : n parts égales, avec un rebord de largeur b à chaque bout voulu. */
export function pas(n, { de = -1, a = 1, b = 0, debut = true, fin = true, net = true } = {}) {
  const L = [], i0 = b && debut ? de + b : de, i1 = b && fin ? a - b : a, f = b * 0.3;
  if (b && debut) L.push(de, i0); if (b && debut) { if (net) L.push(i0 + f); } else L.push(i0);
  for (let i = 1; i < n; i++) L.push(i0 + ((i1 - i0) * i) / n);
  if (b && fin) { if (net) L.push(i1 - f); L.push(i1, a); } else L.push(i1);
  return L;
}
/**
 * Plaque épaisse tendue sur f(u, v) → point, avec un rebord en relief : arêtes nettes, reflets lisses, peu de triangles.
 * centre : un point du côté intérieur. e : épaisseur vue sur la tranche. b : { u: largeur du rebord en u, v: … , haut: relief,
 * u0, u1, v0, v1 : quels bords en ont un, net : relief à arête vive (deux rangs de plus) } — il forme la zone 1. ferme : la plaque fait le tour (u et −u se rejoignent).
 */
export function coque(f, nu, nv, { centre, e = 0.012, b = null, ferme = false } = {}) {
  const r = { u: 0, v: 0, haut: 0.004, net: true, u0: true, u1: true, v0: true, v1: true, ...b }, U = ferme ? Array.from({ length: nu }, (_, i) => -1 + (2 * i) / nu) : Array.isArray(nu) ? nu : pas(nu, { b: r.u, debut: r.u0, fin: r.u1, net: r.net }), V = pas(nv, { de: 0, b: r.v, debut: r.v0, fin: r.v1, net: r.net });
  const N = U.length, M = V.length, dansU = (u) => !ferme && r.u && ((r.u0 && u < -1 + r.u * 1.1) || (r.u1 && u > 1 - r.u * 1.1)), dansV = (v) => r.v && ((r.v0 && v < r.v * 1.1) || (r.v1 && v > 1 - r.v * 1.1));
  const G = V.map((v) => U.map((u) => f(u, v))), pos = [], tri = [], zone = [], h = 0.02;
  const nor = V.map((v) => U.map((u) => {   // normale lue sur la forme elle-même
    const a = f(u - h, v), c = f(u + h, v), d = f(u, max(0, v - h)), g = f(u, min(1, v + h)), A = c.map((q, k) => q - a[k]), B = g.map((q, k) => q - d[k]);
    let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = hypot(...n) || 1, p = f(u, v), C = typeof centre === 'function' ? centre(u, v) : centre; n = n.map((q) => q / l);
    return n[0] * (p[0] - C[0]) + n[1] * (p[1] - C[1]) + n[2] * (p[2] - C[2]) < 0 ? n.map((q) => -q) : n;
  }));
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const n = nor[j][i], q = dansU(U[i]) || dansV(V[j]) ? r.haut : 0; pos.push(G[j][i].map((p, k) => p + n[k] * q)); }
  // sens des triangles : on suit l'avis de la majorité des cases
  const id = (i, j) => j * N + (i % N); let avis = 0;
  for (let j = 0; j < M - 1; j++) for (let i = 0; i < N - 1; i++) { const a0 = pos[id(i, j)], c0 = pos[id(i + 1, j)].map((q, k) => q - a0[k]), c1 = pos[id(i, j + 1)].map((q, k) => q - a0[k]), n0 = nor[j][i]; avis += (c0[1] * c1[2] - c0[2] * c1[1]) * n0[0] + (c0[2] * c1[0] - c0[0] * c1[2]) * n0[1] + (c0[0] * c1[1] - c0[1] * c1[0]) * n0[2]; }
  const droit = avis > 0;
  const quad = (a, c, d, g, z) => { if (droit) tri.push(a, c, d, a, d, g); else tri.push(a, d, c, a, g, d); zone.push(z, z); };
  for (let j = 0; j < M - 1; j++) for (let i = 0; i < (ferme ? N : N - 1); i++) { const i2 = (i + 1) % N, um = ferme ? 0 : (U[i] + U[i2]) / 2, vm = (V[j] + V[j + 1]) / 2; quad(id(i, j), id(i2, j), id(i2, j + 1), id(i, j + 1), dansU(um) || dansV(vm) ? 1 : 0); }
  // la tranche : les bords rentrent vers l'intérieur
  const dedans = (i, j) => { pos.push(G[j][i % N].map((p, k) => p - nor[j][i % N][k] * e)); return pos.length - 1; };
  const bande = (L, z, envers) => { const k = L.map(([i, j]) => dedans(i, j)); for (let q = 0; q < L.length - 1; q++) { const A = id(...L[q]), B = id(...L[q + 1]); if (envers) quad(A, k[q], k[q + 1], B, z); else quad(A, B, k[q + 1], k[q], z); } };
  const tourU = Array.from({ length: ferme ? N + 1 : N }, (_, i) => i), tourV = Array.from({ length: M }, (_, j) => j);
  bande(tourU.map((i) => [i, 0]), r.v && r.v0 ? 1 : 0, true); bande(tourU.map((i) => [i, M - 1]), r.v && r.v1 ? 1 : 0, false);
  if (!ferme) { bande(tourV.map((j) => [0, j]), r.u && r.u0 ? 1 : 0, false); bande(tourV.map((j) => [N - 1, j]), r.u && r.u1 ? 1 : 0, true); }
  return normalesFaces({ pos: Float32Array.from(pos.flat()), nor: null, tri: Uint32Array.from(tri), zone: Uint8Array.from(zone) });
}
/** Image d'un maillage de l'autre côté du corps, réunie avec lui. */
export function deuxCotes(m) {
  const pos = Float32Array.from(m.pos), nor = Float32Array.from(m.nor), tri = Uint32Array.from(m.tri);
  for (let i = 0; i < pos.length; i += 3) { pos[i] *= -1; nor[i] *= -1; }
  for (let i = 0; i < tri.length; i += 3) { const v = tri[i]; tri[i] = tri[i + 1]; tri[i + 1] = v; }
  return reunir([m, { pos, nor, tri, zone: m.zone }]);
}
export const enUn = (...l) => reunir(l.flat());
/** Distance de l'axe d'un repère à la surface d'un volume, dans la direction (dx, dz), à la hauteur y ; versMonde : passage au repère du volume. */
export function rayonA(volume, versMonde, y, dx, dz, r0 = 0.32) {
  let r = r0;
  for (let i = 0; i < 40; i++) { const d = volume.d(...versMonde([dx * r, y, dz * r])); if (d < 4e-4) break; r -= d * 0.9; if (r < 0.01) return 0.01; }
  return r;
}

// ───────── Capes ─────────
const BRUIT = [0.31, -0.42, 0.18, 0.47, -0.25, 0.12, -0.38, 0.4, -0.1, 0.28, -0.33, 0.05, 0.22];
/** Nœuds d'une cape : crêtes (pairs) et creux (impairs) des plis, espacés sans régularité, de u = −1 à 1. */
export function noeudsCape(n) { const N = n * 2; return Array.from({ length: N + 1 }, (_, i) => (i === 0 ? -1 : i === N ? 1 : -1 + (2 * (i + BRUIT[i % 13] * 0.62)) / N)); }
/** Forme des plis : −1 au fond d'un creux, 1 sur une crête ; crêtes plus étroites que les creux. */
export function pliCape(N, u) {
  let i = 0; while (i < N.length - 2 && u > N[i + 1]) i++;
  const t = max(0, min(1, (u - N[i]) / (N[i + 1] - N[i]))), q = i % 2 ? 1 - t : t, f = 0.7 + 0.5 * abs(BRUIT[(i + (i % 2)) % 13]) * 1.4;   // q : 0 sur la crête, 1 au fond
  return (1 - 2 * sin((q * PI) / 2) ** 0.85) * f;
}
/** Cape épaisse. f(u, v) → point ; colonnes et rangs donnés ; bord(u, v) vrai = zone 1. Rend les parties extérieure et intérieure. */
export function nappe(f, U, V, { e = 0.011, bord = () => false } = {}) {
  const nu = U.length - 1, nv = V.length - 1, id = (s, i, j) => (s * (nv + 1) + j) * (nu + 1) + i, pos = [], G = V.map((v) => U.map((u) => f(u, v)));
  for (const s of [1, 0]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = G[j][i], a = G[j][max(i - 1, 0)], b = G[j][min(i + 1, nu)], c = G[max(j - 1, 0)][i], d = G[min(j + 1, nv)][i], A = b.map((q, k) => q - a[k]), B = d.map((q, k) => q - c[k]);
    const n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = hypot(...n) || 1, k0 = Math.sign(-n[2] || 1) || 1;
    pos.push(p.map((q, k) => q + (n[k] / l) * k0 * (s ? 0.5 : -0.5) * e));
  }
  const T = [[], []], q = (z, a, b, c, d) => T[z].push(a, b, c, a, c, d);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const z = bord((U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2) ? 1 : 0;
    q(z, id(0, i, j), id(0, i + 1, j), id(0, i + 1, j + 1), id(0, i, j + 1)); q(z, id(1, i, j), id(1, i, j + 1), id(1, i + 1, j + 1), id(1, i + 1, j));
  }
  for (let j = 0; j < nv; j++) { q(bord(-1, (V[j] + V[j + 1]) / 2) ? 1 : 0, id(0, 0, j), id(0, 0, j + 1), id(1, 0, j + 1), id(1, 0, j)); q(bord(1, (V[j] + V[j + 1]) / 2) ? 1 : 0, id(0, nu, j), id(1, nu, j), id(1, nu, j + 1), id(0, nu, j + 1)); }
  for (let i = 0; i < nu; i++) { q(bord((U[i] + U[i + 1]) / 2, 1) ? 1 : 0, id(0, i, nv), id(0, i + 1, nv), id(1, i + 1, nv), id(1, i, nv)); q(0, id(0, i, 0), id(1, i, 0), id(1, i + 1, 0), id(0, i + 1, 0)); }
  // un seul maillage soudé, pour que la lumière glisse d'une zone à l'autre
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.flat(), 3)); g.setIndex([...T[0], ...T[1]]);
  const m = importer(g); for (let t = 0; t < m.zone.length; t++) m.zone[t] = t * 3 >= T[0].length ? 1 : 0;
  return m;
}
/** Point sur les facettes d'une cape déjà construite, écarté de h vers l'extérieur : pour y coudre un emblème sans qu'il s'enfonce. */
export function surNappe(f, U, V, h) {
  const G = V.map((v) => U.map((u) => f(u, v))), rang = (L, x) => { let i = 0; while (i < L.length - 2 && x > L[i + 1]) i++; return [i, max(0, min(1, (x - L[i]) / (L[i + 1] - L[i])))]; };
  return (u, v) => {
    const [i, a] = rang(U, u), [j, b] = rang(V, v), P = (k) => G[j][i][k] * (1 - a) * (1 - b) + G[j][i + 1][k] * a * (1 - b) + G[j + 1][i][k] * (1 - a) * b + G[j + 1][i + 1][k] * a * b, p = [P(0), P(1), P(2)], l = hypot(p[0], p[2] + 0.022) || 1;
    return [p[0] + (p[0] / l) * h, p[1], p[2] + ((p[2] + 0.022) / l) * h];
  };
}
