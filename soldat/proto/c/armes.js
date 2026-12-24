// Épées et boucliers, posés dans la main droite et sur l'avant-bras gauche. Maillage direct : c'est du dur, à facettes.
import { versRgb, mele, bruit, doux } from '../../src/render/sculpt.js';
import { MESURES, tourneZ, ANGLE_BRAS } from './mesures.js';
import { Bati, unite, croix } from './outils.js';
import { T, nuance } from './tenues.js';

const { sin, cos, PI, hypot, abs, max, min } = Math;
export const ARMES = {};

/** Repère de l'épée (os sword) : lame vers +z, tranchants selon y. → modèle */
function dansLaMain(g) {
  const M = MESURES[g], s = M.taille / 1.8, o = [0.022, -0.085 * s, 0.002];
  return (p) => { const q = tourneZ([p[0] + o[0], p[1] + o[1] - M.bras - M.avant, p[2] + o[2]], -ANGLE_BRAS); return [q[0] - M.epaule[0], q[1] + M.epaule[1], q[2] + M.epaule[2]]; };
}
/** Repère du bouclier (os shield) : face vers +z, haut vers +y. → modèle */
function surLeBras(g) {
  const M = MESURES[g], o = [0, -M.avant * 0.64, 0];
  return (p) => { const q = tourneZ([p[0] + o[0], p[1] + o[1] - M.bras, p[2] + o[2]], ANGLE_BRAS); return [q[0] + M.epaule[0], q[1] + M.epaule[1], q[2] + M.epaule[2]]; };
}
const EPEE = [['sword', 1]], BOUCLIER = [['shield', 1]], osE = () => EPEE, osB = () => BOUCLIER;
/** Facette à normale plate. */
function facette(B, P, W, ext, coul, zone, os, trait = 1, uv = null) {
  const Q = P.map(W), u = Q[1].map((v, i) => v - Q[0][i]), v = Q[Q.length - 1].map((w, i) => w - Q[0][i]); let n = croix(u, v); if (hypot(...n) < 1e-10) n = croix(Q[2].map((w, i) => w - Q[1][i]), u.map((c) => -c)); n = unite(n);
  const e = W(ext).map((w, i) => w - W([0, 0, 0])[i]); if (n[0] * e[0] + n[1] * e[1] + n[2] * e[2] < 0) n = n.map((c) => -c);
  const id = Q.map((q, i) => B.sommet(q, n, typeof coul === 'function' ? coul(P[i], i) : coul, zone, os, trait, uv ? uv(P[i]) : null)); for (let i = 1; i < id.length - 1; i++) B.face(id[0], id[i], id[i + 1]);
}
function epee(g, { L, l0, l1, ep = 0.0048, garde, gardeCourbe = 0, coulGarde, fusee, coulFusee, pommeau, acier = T.acier, use = 0, z0 = 0.062, zoneGarde = 'acier:garde' }) {
  const B = new Bati(), W = dansLaMain(g), S = [[z0, l0, 1], [z0 + L * 0.5, l0 + (l1 - l0) * 0.45, 0.92], [z0 + L * 0.86, l1, 0.75], [z0 + L, 0.0005, 0.25]], ac = (p) => nuance(acier, 0.95 + 0.25 * bruit(p[1] * 60, p[2] * 21, 3) - use * max(0, bruit(p[2] * 40, p[1] * 90, 7)) * 0.7);
  for (let i = 0; i < 3; i++) for (const sx of [1, -1]) for (const sy of [1, -1]) {   // deux pans par face, une arête au milieu
    const [za, la, ea] = S[i], [zb, lb, eb] = S[i + 1]; facette(B, [[sx * ep * ea, 0, za], [0, sy * la, za], [0, sy * lb, zb], [sx * ep * eb, 0, zb]], W, [sx, sy * 0.3, 0], (p, k) => nuance(ac(p), k === 1 || k === 2 ? 1.22 : 0.92), 'acier:lame', EPEE, 0.8);
  }
  const C = (z, y, x = 0) => W([x, y, z]), H = W([1, 0, 0]).map((v, i) => v - W([0, 0, 0])[i]);
  B.tube([-1, -0.55, 0, 0.55, 1].map((u) => C(z0 - 0.006 + gardeCourbe * u * u, u * garde)), [[0.0078, 0.0068], [0.0062, 0.0062], [0.0105, 0.0098], [0.0062, 0.0062], [0.0078, 0.0068]], { cotes: 6, haut: H, zone: zoneGarde, coul: () => coulGarde, os: osE });
  B.tube([z0 - 0.012, z0 - 0.045, z0 - 0.08, z0 - 0.012 - fusee].map((z) => C(z, 0)), [[0.0145, 0.0118], [0.0158, 0.013], [0.0148, 0.0122], [0.012, 0.0102]], { cotes: 6, haut: H, zone: 'cuir:fusee', coul: (i) => nuance(coulFusee, i % 2 ? 1.15 : 0.8), os: osE, bouts: [false, false] });
  for (const z of [z0 - 0.03, z0 - 0.062]) B.tube([C(z, 0), C(z - 0.007, 0)], [[0.0172, 0.0144], [0.0172, 0.0144]], { cotes: 6, haut: H, zone: 'cuir:fusee', coul: () => nuance(coulFusee, 0.62), os: osE, trait: 0.3 });
  const zp = z0 - 0.012 - fusee - pommeau * 0.72, N = 10;   // pommeau en roue
  for (const s of [1, -1]) { const c = []; for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI; c.push([[s * 0.0065, cos(a) * pommeau, zp + sin(a) * pommeau], [s * 0.0125, cos(a) * pommeau * 0.55, zp + sin(a) * pommeau * 0.55]]); } for (let i = 0; i < N; i++) { const [a, b] = c[i], [d, e] = c[(i + 1) % N]; facette(B, [a, d, e, b], W, [s, a[1] * 20, (a[2] - zp) * 20], nuance(coulGarde, 1), zoneGarde, EPEE, 0.8); facette(B, [b, e, [s * 0.0125, 0, zp]], W, [s, 0, 0], nuance(coulGarde, 1.2), zoneGarde, EPEE, 0.8); if (s > 0) facette(B, [a, d, [-0.0065, d[1], d[2]], [-0.0065, a[1], a[2]]], W, [0, a[1] * 30, (a[2] - zp) * 30], nuance(coulGarde, 0.85), zoneGarde, EPEE); } }
  return B.piece('arme');
}
ARMES['arme/depart'] = (g) => epee(g, { L: 0.62, l0: 0.0215, l1: 0.0165, garde: 0.075, coulGarde: 0x5d5a55, fusee: 0.098, coulFusee: 0x5a3b26, pommeau: 0.019, acier: 0x7d8286, use: 1 });
ARMES['arme/cuir'] = (g) => epee(g, { L: 0.7, l0: 0.0255, l1: 0.018, garde: 0.092, gardeCourbe: 0.014, coulGarde: 0x6f7478, fusee: 0.105, coulFusee: 0x3b2418, pommeau: 0.022, use: 0.3 });
ARMES['arme/plaques'] = (g) => epee(g, { L: 0.79, l0: 0.0275, l1: 0.0165, garde: 0.112, gardeCourbe: 0.02, coulGarde: T.laiton, zoneGarde: 'laiton:garde', fusee: 0.118, coulFusee: 0x27333f, pommeau: 0.0245, acier: 0x949ca2 });

/** Bouclier rond bombé : planches, bande de fer, bosse au centre. face(p) → [couleur, zone] */
function rond(g, { R, bombe = 0.05, face, dos = 0x51402f, fer = 0x5b6066, bosse = 0.066, planches = 7, clous = 8, zoneBord = 'acier:cercle', seg = 20 }) {
  const B = new Bati(), W = surLeBras(g), z = (r) => 0.066 + bombe * (1 - (r / R) ** 2), uv = (p) => [((p[0] / R) * planches) / 2 + 20.5, p[1] * 1.0 + 3], anneaux = [0, 0.38, 0.72, 1].map((k) => k * R);
  for (const [cote, dz] of [[1, 0], [-1, -0.011]]) {
    const id = anneaux.map((r, i) => (i ? Array.from({ length: seg }, (_, k) => { const a = (k / seg) * 2 * PI, p = [cos(a) * r, sin(a) * r, z(r) + dz], n = unite([cos(a) * 2 * bombe * r / R / R, sin(a) * 2 * bombe * r / R / R, 1]), nn = W(n.map((c) => c * cote)).map((c, m) => c - W([0, 0, 0])[m]), [co, zo] = cote > 0 ? face(p, r / R, a) : [dos, 'bois:dos']; return B.sommet(W(p), nn, co, zo, BOUCLIER, 1, uv(p)); }) : [B.sommet(W([0, 0, z(0) + dz]), W([0, 0, cote]).map((c, m) => c - W([0, 0, 0])[m]), cote > 0 ? face([0, 0, 0], 0, 0)[0] : dos, cote > 0 ? face([0, 0, 0], 0, 0)[1] : 'bois:dos', BOUCLIER, 1, uv([0, 0]))]));
    for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; B.face(id[0][0], id[1][k], id[1][j]); for (let i = 1; i < 3; i++) B.face(id[i][k], id[i][j], id[i + 1][j], id[i + 1][k]); }
  }
  const P = Array.from({ length: seg }, (_, k) => { const a = (k / seg) * 2 * PI; return W([cos(a) * R, sin(a) * R, z(R) - 0.005]); }), c = W([0, 0, z(R)]);
  B.tube(P, P.map(() => [0.0105, 0.0085]), { cotes: 5, ferme: true, haut: (i, p) => unite(p.map((q, m) => q - c[m])), zone: zoneBord, coul: (i) => nuance(fer, 0.85 + 0.3 * abs(sin(i * 2.7))), os: osB });
  const N = 10, H = [[bosse * 1.28, 0.0], [bosse * 0.98, 0.006], [bosse * 0.8, 0.028], [bosse * 0.42, 0.045]], zb = z(bosse) + 0.002, id = H.map(([r, h], i) => Array.from({ length: N }, (_, k) => { const a = (k / N) * 2 * PI, n = unite([cos(a) * [0.4, 0.8, 1, 0.5][i], sin(a) * [0.4, 0.8, 1, 0.5][i], [1, 0.7, 0.5, 1][i]]); return B.sommet(W([cos(a) * r, sin(a) * r, zb + h]), W(n).map((q, m) => q - W([0, 0, 0])[m]), nuance(fer, 1 + 0.12 * i), 'acier:bosse', BOUCLIER, 1); }));
  const h = B.sommet(W([0, 0, zb + 0.05]), W([0, 0, 1]).map((q, m) => q - W([0, 0, 0])[m]), nuance(fer, 1.4), 'acier:bosse', BOUCLIER, 1);
  for (let k = 0; k < N; k++) { const j = (k + 1) % N; for (let i = 0; i < 3; i++) B.face(id[i][k], id[i][j], id[i + 1][j], id[i + 1][k]); B.face(id[3][k], id[3][j], h); }
  for (let k = 0; k < clous; k++) { const a = ((k + 0.5) / clous) * 2 * PI, r = R * 0.86; const p = [cos(a) * r, sin(a) * r, z(r)], q = 0.0075, m = [0, 1, 2, 3].map((i) => { const t = (i / 4) * 2 * PI; return [p[0] + cos(t) * q, p[1] + sin(t) * q, p[2]]; }); for (let i = 0; i < 4; i++) facette(B, [m[i], m[(i + 1) % 4], [p[0], p[1], p[2] + 0.006]], W, [cos(((i + 0.5) / 4) * 2 * PI) * 0.6, sin(((i + 0.5) / 4) * 2 * PI) * 0.6, 1], nuance(fer, 1.2), 'acier:clou', BOUCLIER, 0.4); }
  sangles(B, W, R * 0.5);
  return B.piece('bouclier');
}
/** Les énarmes : une sangle autour de l'avant-bras, une poignée dans le poing. */
function sangles(B, W, l) { for (const y of [-0.12, 0.055]) { const e = y < 0 ? 0.03 : 0.058; B.tube([[-e - 0.03, y, 0.075], [-e, y, 0.0], [-e * 0.55, y, y < 0 ? -0.012 : -0.052], [e * 0.55, y, y < 0 ? -0.012 : -0.052], [e, y, 0.0], [e + 0.03, y, 0.075]].map(W), Array(6).fill([0.013, 0.003]), { cotes: 4, depart: 0.5, haut: W([0, 0, 1]).map((q, m) => q - W([0, 0, 0])[m]), zone: 'cuir:sangle', coul: () => T.cuir, os: osB, trait: 0.5 }); } }
ARMES['bouclier/depart'] = (g) => rond(g, { R: 0.255, bombe: 0.032, planches: 6, bosse: 0.056, clous: 8, face: (p) => [mele(mele(0x6e5947, 0x4d3f32, 0.5 + 0.5 * bruit(p[0] * 9, p[1] * 5, 2)), 0x33475a, 0.55 * doux(bruit(p[0] * 7 + 3, p[1] * 7, 9), -0.1, 0.25) * (p[1] > 0.02 ? 1 : 0.2)), 'bois:planches'] });
ARMES['bouclier/cuir'] = (g) => rond(g, { R: 0.285, bombe: 0.05, bosse: 0.064, clous: 12, seg: 22, face: (p, t, a) => { const q = (Math.floor(((a + 0.0001) / (PI / 2)) % 4) + 4) % 4; return [nuance(q % 2 ? 0x7a3530 : 0xa39478, (0.86 + 0.25 * bruit(p[0] * 12, p[1] * 12, 4)) * (t > 0.95 ? 0.8 : 1)), 'cuir:face']; } });
ARMES['bouclier/plaques'] = (g) => {   // écu : parti d'azur et de crème, une bande de laiton
  const B = new Bati(), W = surLeBras(g), Hh = 0.27, Hb = -0.42, l = (v) => { const t = max(0, (v - 0.36) / 0.64); return 0.225 * (1 - t ** 2.1) ** 0.72; }, y = (v) => Hh + (Hb - Hh) * v, f = (u, v, dz = 0) => { const x = u * l(v); return [x, y(v) + (v < 0.02 ? 0.014 * u * u : 0), 0.122 - 1.15 * x * x - 0.02 * v * v + dz]; };
  const vs = [0, 0.16, 0.34, 0.5, 0.65, 0.78, 0.89, 0.96, 1], us = [0, 0.34, 0.68, 1], N0 = W([0, 0, 0]);
  const nor = (u, v, s) => { const x = u * l(v), n = unite([2.3 * x * s, 0.06 * s, s]); return W(n).map((q, m) => q - N0[m]); };
  for (const s of [1, -1]) for (const c of [1, -1]) { const id = vs.map((v) => us.map((u) => { const p = f(u * c, v, s > 0 ? 0 : -0.012), bord = u > 0.9 || v < 0.02 || v > 0.95; let k = s > 0 ? (c > 0 ? 0x33495c : 0xa89c86) : 0x51402f; k = nuance(k, (bord ? 0.82 : 1) * (0.92 + 0.22 * bruit(p[0] * 11, p[1] * 11, 5))); return B.sommet(W(p), nor(u * c, v, s), k, s > 0 ? 'cuir:champ' : 'bois:dos', BOUCLIER, 1); })); for (let i = 0; i < vs.length - 1; i++) for (let j = 0; j < 3; j++) B.face(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]); }
  const tour = [...[-1, -0.5, 0, 0.5].map((u) => f(u, 0)), ...vs.slice(0, -1).map((v) => f(1, v)), f(0, 1), ...vs.slice(0, -1).reverse().map((v) => f(-1, v)).slice(0, -1)].map((p) => W([p[0], p[1], p[2] - 0.006])), c = W([0, 0, 0.06]);
  B.tube(tour, tour.map(() => [0.0095, 0.0075]), { cotes: 5, ferme: true, haut: (i, p) => unite(p.map((q, m) => q - c[m])), zone: 'acier:cercle', coul: () => 0x757d83, os: osB });
  // chevron de laiton, posé en relief sur le champ
  for (const s of [1, -1]) { const P = [0, 0.33, 0.66, 0.97].map((u) => { const v = 0.3 + 0.17 * u, x = u * s; return f(x, v, 0.003); }); B.tube(P.map(W), P.map(() => [0.017, 0.0045]), { cotes: 4, depart: 0.5, haut: W([0, 0, 1]).map((q, m) => q - N0[m]), zone: 'laiton:chevron', coul: () => T.laiton, os: osB, trait: 0.5 }); }
  sangles(B, W, 0.13);
  return B.piece('bouclier');
};
export { versRgb, min };
