// Mains dessinées directement : paume, quatre doigts et pouce en anneaux. Les anneaux tombent sur les articulations, donc le poing
// se ferme proprement. La même forme, un peu gonflée, sert de gant.
import { lerp, v3 } from './outils.js';
import { brasDe } from './corps.js';

const PAUME = [[1, 0.52], [0.5, 1], [-0.5, 1], [-1, 0.52], [-1, -0.52], [-0.5, -1], [0.5, -1], [1, -0.52]];   // [dos/paume, pouce/petit doigt]
const DOIGT = [[0.95, 0.55], [0, 1.04], [-0.95, 0.6], [-0.95, -0.6], [0, -1.04], [0.95, -0.55]];
const LONGS = [[0.0305, -0.165, 0.0112], [0.0103, -0.177, 0.0117], [-0.0098, -0.168, 0.0112], [-0.029, -0.147, 0.0101]];   // z, bout, rayon

/**
 * Main gauche posée au bout du bras. g : épaisseur du gant ; fin : largeur ; poignet : élargit le premier anneau.
 * Rend un maillage direct avec, par sommet, les poids des os des doigts [doigts, bouts des doigts, pouce].
 */
export function mailleMain(c, { g = 0, fin = 1 } = {}) {
  const M = c.M, B = brasDe(M), L = M.bras + M.avant, k = M.main, pos = [], nor = [], tri = [], zone = [], poids = [];
  const W = (x, y, z) => B(L - y * k, x * k, z * k), D = ([x, y, z]) => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2, z];
  const v = (p, n, w) => { pos.push(...W(...p)); nor.push(...v3.unite(D(v3.unite(n)))); poids.push(w); return pos.length / 3 - 1; };
  const lie = (a, b) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; face(a[i], a[j], b[i]); face(a[j], b[j], b[i]); } };
  const P = (i) => pos.slice(i * 3, i * 3 + 3), face = (a, b, d) => { const n = v3.croix(v3.moins(P(b), P(a)), v3.moins(P(d), P(a))), m = [0, 1, 2].map((q) => nor[a * 3 + q] + nor[b * 3 + q] + nor[d * 3 + q]); if (v3.scal(n, m) < 0) tri.push(a, d, b); else tri.push(a, b, d); zone.push(0); };
  const coiffe = (a, s) => { for (let i = 0; i < a.length; i++) face(a[i], a[(i + 1) % a.length], s); };
  // paume : [y, x, demi-épaisseur, z, demi-largeur]
  let avant = null;
  for (const [y, x, ex, z, ez] of [[0.024, 0, 0.0215, 0, 0.0285], [0.002, 0, 0.0195, 0.0005, 0.0295], [-0.034, -0.002, 0.0185, 0.0025, 0.0385], [-0.082, 0.001, 0.0148, 0.0005, 0.041], [-0.097, 0.0005, 0.0098, 0.0005, 0.036]]) {
    const r = PAUME.map(([a, b]) => v([x + a * (ex * lerp(1, fin, 0.5) + g), y, z + b * (ez * fin + g)], [a * 1.3, y < -0.09 ? -0.7 : 0, b], [0, 0, 0]));
    if (avant) lie(avant, r); avant = r;
  }
  coiffe(avant, v([0, -0.099, 0], [0, -1, 0], [0, 0, 0]));
  for (const [z0, bout, r0] of LONGS) {
    const z = z0 * fin, r = r0 * lerp(1, fin, 0.7) + g * 0.75, e = z0 * 1.1, fin2 = bout + 0.007, l = [];
    for (const [y, x, q, w] of [[-0.076, 0.0015, 1.06, [0, 0, 0]], [-0.0965, 0.002, 1.08, [0.7, 0, 0]], [-0.128, 0, 1.05, [0.5, 0.5, 0]], [fin2, -0.0045, 0.8, [0, 1, 0]]]) {
      const zz = z + e * (y + 0.09) * -0.55; l.push(DOIGT.map(([a, b]) => v([x + a * r * q, y, zz + b * r * q], [a, y === fin2 ? -0.5 : 0, b], w)));
    }
    for (let i = 0; i + 1 < l.length; i++) lie(l[i], l[i + 1]);
    coiffe(l.at(-1), v([-0.006, bout - g, z + e * (bout + 0.09) * -0.55], [-0.2, -1, 0], [0, 1, 0]));
  }
  // pouce
  const T = [[-0.004, -0.018, 0.022], [-0.011, -0.046, 0.0445], [-0.018, -0.073, 0.056], [-0.0225, -0.0975, 0.0565]], R = [0.0165, 0.0155, 0.0132, 0.0092], w = [0, 0.5, 1, 1], l = [];
  for (let i = 0; i < T.length; i++) {
    const d = v3.unite(v3.moins(T[Math.min(i + 1, T.length - 1)], T[Math.max(i - 1, 0)])), a = v3.unite(v3.croix(d, [0.75, 0, 0.65])), b = v3.croix(a, d), r = R[i] * lerp(1, fin, 0.7) + g * 0.8;
    l.push(DOIGT.map(([x, y]) => { const n = v3.plus(a.map((q) => q * y), b, x); return v(v3.plus([T[i][0], T[i][1], T[i][2] * lerp(1, fin, 0.6)], n, r), i === T.length - 1 ? v3.plus(n, d, 0.6) : n, [0, 0, w[i]]); }));
  }
  for (let i = 0; i + 1 < l.length; i++) lie(l[i], l[i + 1]);
  coiffe(l.at(-1), v([-0.0235, -0.1055 - g, 0.055 * lerp(1, fin, 0.6)], [-0.2, -1, 0], [0, 0, 1]));
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), tri: Uint32Array.from(tri), zone: Uint8Array.from(zone), poids };
}

/** Ajoute aux poids hérités ceux des os des doigts et du pouce (retrouvés par la position du sommet). */
export function poidsMain(p, m) {
  const cle = (x, y, z) => `${Math.round(Math.abs(x) * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`, table = new Map(), noms = p.os, num = (n) => { let i = noms.indexOf(n); if (i < 0) { i = noms.length; noms.push(n); } return i; };
  m.poids.forEach((w, i) => table.set(cle(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]), w));
  for (let i = 0; i < p.pos.length / 3; i++) {
    const w = table.get(cle(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2])); if (!w) continue;
    const s = w[0] + w[1] + w[2], c = p.pos[i * 3] > 0 ? 'L' : 'R'; if (s <= 0) continue;
    const main = num(`hand${c}`), l = [[main, 1 - s], [num(`fing${c}`), w[0]], [num(`fing2${c}`), w[1]], [num(`thumb${c}`), w[2]]].filter((e) => e[1] > 0.004);
    for (let q = 0; q < 4; q++) { p.si[i * 4 + q] = l[q] ? l[q][0] : 0; p.sw[i * 4 + q] = l[q] ? l[q][1] : 0; }
  }
  return p;
}
