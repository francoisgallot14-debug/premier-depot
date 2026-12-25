// Les armes et les boucliers, faits par code. Repère de chaque objet : la poignée à l'origine, l'objet debout le long de +y, sa belle face vers +z.
// Épée : tranchants vers ±x. Arc : la corde est du côté −z (vers l'archer). Les quatre couleurs (zones 0 à 3) viennent du jeu.
// Chaque recette rend aussi sa fiche de prise : [milieu de la poignée, axe, épaisseur] et les points utiles aux gestes et aux effets.
import { Forme, V, doux, mele, courbe } from './forme.mjs';
const { sin, cos, PI, abs, max, hypot } = Math, MAIN = { arme: 1 };

export const ARMES = {}, FICHES = {};
const neuf = (nom, fiche, f) => { const F = new Forme(); f(F); ARMES[nom] = F; FICHES[nom] = fiche; };
const dans = (o) => ({ poids: MAIN, ...o });
const arc2 = (n, a0, a1, r, c = [0, 0]) => Array.from({ length: n + 1 }, (_, i) => { const a = mele(a0, a1, i / n); return [c[0] + cos(a) * r, c[1] + sin(a) * r]; });
/** Anneau épais autour de y. */
const bague = (F, y, r, h, image, seg = 12, o = {}) => F.tour([[r - 0.004, y + h / 2], [r, y + h / 2 - 0.0025], [r, y - h / 2 + 0.0025], [r - 0.004, y - h / 2]], seg, dans({ image, ...o }));

// ───────── Épées ─────────
/** Lame à gouttière : large(t) demi-largeur, ep épaisseur, creux : zone de la gouttière. */
function lame(F, y0, L, large, ep, { image = 'fer:0', creux = image, pointe = 0.16, n = 9 } = {}) {
  const T = [0, 0.12, 0.3, 0.5, 0.68, 1 - pointe, 1 - pointe * 0.55, 1 - pointe * 0.2, 1].slice(0, n);
  const S = T.map((t) => { const k = t > 1 - pointe ? 1 - ((t - 1 + pointe) / pointe) ** 1.7 : 1, w = large(t) * k, e = ep / 2 * (1 - 0.45 * t) * (0.25 + 0.75 * k), y = y0 + L * t, g = t > 0.7 ? 1 : 0.55; return t === 1 ? [[0, y, 0]] : [[w, y, 0], [w * 0.58, y, e], [w * 0.2, y, e * g], [-w * 0.2, y, e * g], [-w * 0.58, y, e], [-w, y, 0], [-w * 0.58, y, -e], [-w * 0.2, y, -e * g], [w * 0.2, y, -e * g], [w * 0.58, y, -e]]; });
  const id = S.map((r) => r.map((p) => F.point(p, MAIN)));
  for (let j = 1; j < S.length; j++) for (let i = 0; i < 10; i++) {
    const k = (i + 1) % 10, im = (i === 2 || i === 7) && T[j] <= 0.75 ? creux : image, g = [0, 1, 2, 1, 0, 5, 6, 7, 6, 5][i] + (i > 2 && i < 5 ? 10 : 0) + (i > 7 ? 10 : 0), U = (a, b) => [0.1 + 0.8 * (a % 5) / 5, T[b]];
    if (S[j].length === 1) F.tri(id[j - 1][i], id[j - 1][k], id[j][0], image, U(i, j - 1), U(i + 1, j - 1), U(i, j), g); else F.quad(id[j - 1][i], id[j - 1][k], id[j][k], id[j][i], im, U(i, j - 1), U(i + 1, j - 1), U(i + 1, j), U(i, j), g);
  }
}
/** Poignée gainée de cuir, un peu bombée. */
const fusee = (F, y0, y1, r, image = 'cuir:1') => F.tour([1, 0.8, 0.6, 0.4, 0.2, 0].map((t, i) => [r * (0.86 + 0.14 * sin(t * PI)) * (i % 2 ? 1.03 : 0.98), mele(y0, y1, t)]), 10, dans({ image, uv: (u, v) => [0.2 + u * 0.6, 0.2 + v * 0.6], sz: 0.86 }));
const pommeau = (F, y, r, image, plat = 0.62) => F.tour([[0, y + r], [r * 0.62, y + r * 0.8], [r, y], [r * 0.62, y - r * 0.8], [0, y - r]], 12, dans({ image, sz: plat }));
/** Garde : un tube le long d'une courbe. */
const garde = (F, pts, r, image) => F.tube(pts, 6, dans({ rayon: (t) => { const k = 1 + 0.35 * abs(t * 2 - 1) ** 3; return [r * k, r * 0.8 * k]; }, image, haut: [0, 0, 1] }));
const epee = (L, y0, base = 0.07) => ({ famille: 'epee', mains: 1, prise: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.031, base: [0, base, 0], pointe: [0, y0 + L, 0], longueur: y0 + L + 0.09 });
neuf('epee/emoussee', epee(0.6, 0.052), (F) => { lame(F, 0.052, 0.6, (t) => 0.0235 - 0.003 * t + 0.0016 * sin(t * 31), 0.0085, { pointe: 0.1 }); garde(F, [-0.072, -0.03, 0, 0.03, 0.072].map((x) => [x, 0.054, 0]), 0.0085, 'fer:3'); fusee(F, -0.05, 0.05, 0.0158); pommeau(F, -0.062, 0.019, 'fer:3', 0.8); });
neuf('epee/chasse', epee(0.64, 0.055), (F) => { lame(F, 0.055, 0.64, (t) => courbe([[0, 0.022], [0.25, 0.0215], [0.62, 0.0315], [1, 0.024]], t), 0.0095, { pointe: 0.26 }); garde(F, [-0.066, -0.035, 0, 0.035, 0.066].map((x) => [x, 0.055 + 5 * x * x, 0]), 0.0092, 'aplats:3'); fusee(F, -0.05, 0.052, 0.0158); bague(F, 0.05, 0.0175, 0.012, 'aplats:3', 10); pommeau(F, -0.064, 0.0215, 'aplats:3'); });
neuf('epee/guet', epee(0.74, 0.058), (F) => { lame(F, 0.058, 0.74, (t) => 0.0265 - 0.006 * t, 0.0098, { pointe: 0.18 }); garde(F, [-0.102, -0.07, -0.03, 0, 0.03, 0.07, 0.102].map((x) => [x, 0.058 - 1.6 * max(0, abs(x) - 0.03) ** 1.4 * 0.7, 0]), 0.0092, 'aplats:3'); F.gemme(0.013, 0.017, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] + 0.058, p[2] * 1.15] })); fusee(F, -0.052, 0.052, 0.0158); bague(F, 0, 0.0166, 0.006, 'aplats:3', 10, { sz: 0.9 }); pommeau(F, -0.069, 0.0245, 'aplats:3', 0.55); });
neuf('epee/chevalier', epee(0.82, 0.062), (F) => {
  lame(F, 0.062, 0.82, (t) => 0.0305 - 0.0085 * t, 0.0108, { creux: 'fer:2', pointe: 0.2 });
  garde(F, [-0.12, -0.105, -0.06, 0, 0.06, 0.105, 0.12].map((x) => [x, 0.062 + (abs(x) > 0.11 ? 0.022 : 0.9 * x * x), 0]), 0.0105, 'aplats:3'); F.plat([[-0.03, 0.05], [0.03, 0.05], [0.021, 0.095], [0, 0.125], [-0.021, 0.095]], 0.023, dans({ image: 'aplats:3', biseau: 0.004 }));
  F.gemme(0.0125, 0.017, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] + 0.077, p[2] * 1.35], groupe: 4 })); fusee(F, -0.056, 0.055, 0.016); for (const y of [-0.03, 0.02]) bague(F, y, 0.0168, 0.005, 'aplats:3', 10, { sz: 0.9 }); F.tour([[0, -0.052], [0.012, -0.055], [0.0275, -0.075], [0.0275, -0.082], [0.012, -0.1], [0, -0.103]], 14, dans({ image: 'aplats:3', sz: 0.6 })); F.gemme(0.0105, 0.0105, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] - 0.078, p[2] * 1.75], groupe: 5 }));
});
neuf('epee/veille', { ...epee(0.88, 0.07), lueur: [0, 0.4, 0] }, (F) => {
  lame(F, 0.07, 0.88, (t) => courbe([[0, 0.028], [0.1, 0.034], [0.2, 0.0285], [0.75, 0.03], [1, 0.026]], t), 0.012, { creux: 'aplats:2', pointe: 0.24 });
  // garde en flammes
  for (const s of [-1, 1]) { F.tube([[0, 0.066, 0], [0.045 * s, 0.062, 0], [0.09 * s, 0.075, 0], [0.122 * s, 0.112, 0], [0.128 * s, 0.155, 0]], 6, dans({ rayon: (t) => [0.0125 * (1 - t * 0.86), 0.0105 * (1 - t * 0.85)], image: 'aplats:3', haut: [0, 0, 1] })); F.tube([[0.05 * s, 0.062, 0], [0.085 * s, 0.05, 0], [0.112 * s, 0.022, 0]], 5, dans({ rayon: (t) => [0.0095 * (1 - t * 0.85), 0.008 * (1 - t * 0.85)], image: 'aplats:3', haut: [0, 0, 1] })); }
  F.plat([[-0.026, 0.048], [0.026, 0.048], [0.03, 0.078], [0, 0.135], [-0.03, 0.078]], 0.027, dans({ image: 'aplats:3', biseau: 0.005 })); F.gemme(0.015, 0.024, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] + 0.08, p[2] * 1.35], groupe: 4 }));
  fusee(F, -0.058, 0.052, 0.016); for (const y of [-0.035, -0.003, 0.03]) bague(F, y, 0.0168, 0.005, 'aplats:3', 10, { sz: 0.9 }); F.tour([[0.012, -0.055], [0.022, -0.066], [0.02, -0.08], [0.008, -0.092]], 8, dans({ image: 'aplats:3', sz: 0.8 })); F.gemme(0.0155, 0.021, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] - 0.094, p[2] * 0.9], groupe: 5 }));
});

// ───────── Boucliers ─────────
// Repère : la poignée à l'origine, le plateau devant (+z), debout le long de y ; l'avant-bras passe derrière, du côté +x vers la poignée.
const zP = 0.05, BRAS = 0.105;   // face du plateau devant la main ; milieu du plateau, sur l'avant-bras
const bouclier = (rayon) => ({ famille: 'bouclier', poignee: { centre: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.024 }, milieu: [BRAS, 0, zP], rayon });
/** L'arrière : planches, poignée et sangle. */
const revers = (F, l = 0.1) => { F.tube([[0, -0.075, 0.026], [0, -0.052, 0.002], [0, 0, 0], [0, 0.052, 0.002], [0, 0.075, 0.026]], 7, dans({ rayon: () => 0.0118, image: 'cuir:1', haut: [1, 0, 0], uv: (u, v) => [u * 0.6 + 0.2, v] })); const c = BRAS + l, A = Array.from({ length: 9 }, (_, i) => { const a = mele(-0.12, PI + 0.12, i / 8); return [c, cos(a) * 0.056, 0.028 - sin(a) * 0.074]; }); F.tube(A, 4, dans({ rayon: () => [0.0045, 0.02], image: 'cuir:1', haut: [1, 0, 0], uv: (u, v) => [v, u * 0.4 + 0.3] })); };
/** Plateau bombé de contour r(a). image(a, k) : ce qui est peint. */
function plateau(F, r, { bombe = 0.045, image, uv, anneaux = 4, seg = 32, ep = 0.014, dos = 'bois:1' }) {
  const P = (a, k, z) => [BRAS + sin(a) * r(a) * k, cos(a) * r(a) * k, zP + bombe * (1 - k * k) + z];
  const id = []; for (let j = 1; j <= anneaux; j++) id.push(Array.from({ length: seg }, (_, i) => F.point(P(i / seg * 2 * PI, j / anneaux, 0), MAIN))); const c = F.point(P(0, 0, 0), MAIN), cd = F.point(P(0, 0, -ep), MAIN), D = Array.from({ length: seg }, (_, i) => F.point(P(i / seg * 2 * PI, 1, -ep), MAIN));
  const U = uv || ((a, k) => [0.5 + sin(a) * k * 0.48, 0.5 - cos(a) * k * 0.48]);
  for (let i = 0; i < seg; i++) {
    const k = (i + 1) % seg, a = i / seg * 2 * PI, b = (i + 1) / seg * 2 * PI, m = (a + b) / 2; F.tri(c, id[0][k], id[0][i], image(m, 0), U(m, 0), U(b, 1 / anneaux), U(a, 1 / anneaux));
    for (let j = 1; j < anneaux; j++) F.quad(id[j - 1][i], id[j - 1][k], id[j][k], id[j][i], image(m, (j + 0.5) / anneaux), U(a, j / anneaux), U(b, j / anneaux), U(b, (j + 1) / anneaux), U(a, (j + 1) / anneaux));
    const W = (q, k2) => [0.5 + sin(q) * k2 * 0.48, 0.5 - cos(q) * k2 * 0.48]; F.tri(cd, D[i], D[k], dos, W(0, 0), W(a, 1), W(b, 1), 1);
  }
  return P;
}
const cercleFer = (F, r, z, e, image, seg = 32, haut = 1.25) => F.tube(Array.from({ length: seg + 1 }, (_, i) => { const a = i / seg * 2 * PI; return [BRAS + sin(a) * r(a), cos(a) * r(a), z]; }), 6, dans({ rayon: () => [e, e * haut], image, haut: [0, 0, 1], boucle: true, bouts: false, uv: (u, v) => [(v * 6) % 0.999, u] }));
const umbo = (F, r, h, image, z = 0) => F.tour([[0, h], [r * 0.42, h * 0.86], [r * 0.74, h * 0.5], [r * 0.82, h * 0.16], [r, h * 0.1], [r, -0.01]], 16, dans({ image, place: (p) => [BRAS + p[0], -p[2], zP + z + p[1]] }));
const clou = (F, P, a, k, r, image) => { const c = P(a, k, 0); F.tour([[0, r * 0.75], [r * 0.7, r * 0.5], [r, -0.003]], 6, dans({ image, place: (p) => [c[0] + p[0], c[1] - p[2], c[2] + p[1]] })); };
neuf('bouclier/bois', bouclier(0.27), (F) => { const r = (a) => 0.262 + 0.005 * sin(a * 7) + 0.004 * sin(a * 3 + 1), P = plateau(F, r, { image: () => 'bois:0', bombe: 0.02, seg: 26, anneaux: 3, uv: (a, k) => [((0.5 + sin(a) * k * 0.5) * 3) % 0.999, 0.5 - cos(a) * k * 0.5] }); cercleFer(F, (a) => r(a) + 0.002, zP - 0.006, 0.008, 'cuir:1', 26, 1.5); for (const y of [-0.11, 0.11]) F.tube([-0.225, -0.1, 0, 0.1, 0.225].map((x) => [BRAS + x, y, zP + 0.024 - 0.2 * x * x]), 4, dans({ rayon: () => [0.0045, 0.017], image: 'fer:3', haut: [0, 0, 1] })); umbo(F, 0.052, 0.03, 'fer:3', 0.017); revers(F); void P; });
neuf('bouclier/rondache', bouclier(0.285), (F) => { const r = () => 0.275, P = plateau(F, r, { image: (a, k) => (k > 0.55 ? 'cuir:0' : 'cuir:2'), bombe: 0.05, seg: 30, uv: (a, k) => [0.5 + sin(a) * k * 0.4, 0.5 - cos(a) * k * 0.4] }); cercleFer(F, r, zP - 0.005, 0.0095, 'cuir:1', 30, 1.4); cercleFer(F, () => 0.152, zP + 0.036, 0.005, 'aplats:3', 24); for (let i = 0; i < 12; i++) clou(F, P, (i + 0.5) / 12 * 2 * PI, 0.8, 0.009, 'aplats:3'); umbo(F, 0.066, 0.052, 'aplats:3', 0.044); revers(F); });
neuf('bouclier/ferre', bouclier(0.305), (F) => { const r = () => 0.292, P = plateau(F, r, { image: (a, k) => (k > 0.24 && Math.floor(a / (PI / 4)) % 2 ? 'bois:2' : 'bois:0'), bombe: 0.055, seg: 32, uv: (a, k) => [((0.5 + sin(a) * k * 0.5) * 3) % 0.999, 0.5 - cos(a) * k * 0.5] }); cercleFer(F, r, zP - 0.004, 0.0125, 'fer:3', 32, 1.3); cercleFer(F, () => 0.1, zP + 0.05, 0.0055, 'fer:3', 22); for (let i = 0; i < 16; i++) clou(F, P, (i + 0.5) / 16 * 2 * PI, 0.925, 0.0085, 'aplats:3'); umbo(F, 0.076, 0.058, 'fer:3', 0.05); revers(F); });
/** Écu : haut presque droit, pointe en bas. */
const ecu = (l, h, bas) => (a) => { const s = sin(a), c = cos(a); let k = 9; for (let q = 0; q < 48; q++) { const t = q / 47, r = 0.05 + t * 0.6, x = abs(s * r), y = c * r, w = y > h - 0.03 ? -1 : y > 0 ? l * (1 - 0.06 * (y / h)) : l * Math.sqrt(max(0, 1 - (-y / bas) ** 2.1)); if (x > w || y > h - 0.03 + 0.03 * cos(x / l * 1.6)) { k = r; break; } } return k; };
neuf('bouclier/ecu', bouclier(0.4), (F) => { const r = ecu(0.225, 0.29, 0.42), P = plateau(F, r, { image: () => 'cape', bombe: 0.05, seg: 36, anneaux: 5, uv: (a, k) => [0.5 + sin(a) * r(a) * k * 0.72, 0.42 - cos(a) * r(a) * k * 0.54] }); cercleFer(F, r, zP - 0.003, 0.0125, 'fer:3', 36, 1.4); for (let i = 0; i < 14; i++) clou(F, P, (i + 0.5) / 14 * 2 * PI, 0.9, 0.0085, 'aplats:3'); revers(F); });
neuf('bouclier/matin', { ...bouclier(0.43), lueur: [BRAS, 0, zP + 0.07] }, (F) => {
  const r = ecu(0.24, 0.31, 0.45), P = plateau(F, r, { image: (a, k) => (k < 0.8 ? 'plaque:0' : 'aplats:2'), bombe: 0.06, seg: 36, anneaux: 5, uv: (a, k) => [0.5 + sin(a) * k * 0.4, 0.5 - cos(a) * k * 0.4] }); cercleFer(F, r, zP - 0.002, 0.015, 'aplats:3', 36, 1.35);
  // un soleil levant : rayons d'or autour d'une pierre chaude
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, L = i % 2 ? 0.145 : 0.225, d = [sin(a), cos(a)], n = [d[1], -d[0]], at = (q, w, z) => [BRAS + d[0] * q + n[0] * w, d[1] * q + n[1] * w, zP + 0.06 * (1 - (q / r(a)) ** 2) + z]; if (L > r(a) - 0.03) continue; const id = [at(0.05, 0.015, 0), at(L, 0, 0.002), at(0.05, -0.015, 0), at(0.075, 0, 0.012)].map((p) => F.point(p, MAIN)); F.tri(id[0], id[3], id[1], 'aplats:3', [0, 0], [0.5, 0], [0.5, 1]); F.tri(id[3], id[2], id[1], 'aplats:3', [0.5, 0], [1, 0], [0.5, 1]); }
  cercleFer(F, () => 0.056, zP + 0.062, 0.0085, 'aplats:3', 20); F.tour([[0, 0.034], [0.025, 0.028], [0.042, 0.012], [0.048, -0.01]], 14, dans({ image: 'aplats:2', place: (p) => [BRAS + p[0], -p[2], zP + 0.058 + p[1]], groupe: 9 })); revers(F); void P;
});

// ───────── Arcs ─────────
/** Demi-arc : points (y, z) du haut de la poignée à la pointe. Le bas en est l'image. */
function branches(F, pts, rayon, image, o = {}) {
  const [Y, Z] = [pts.map((p) => p[0]), pts.map((p) => p[1])], N = o.n || 12, C = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, h = (A) => { const a = A[Math.max(0, k - 1)], b = A[k], c = A[k + 1], d = A[Math.min(A.length - 1, k + 2)]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }; return [0, h(Y), h(Z)]; });
  for (const s of [1, -1]) F.tube(C.map((p, i) => [(o.noueux || 0) * sin(i * 2.1 + s), s * p[1], p[2]]), o.cotes || 7, { rayon: (t) => rayon(t), image, uv: (u, v) => [u, v], poids: (t) => { const q = doux(t, 0, 0.35); return q > 0 ? { [s > 0 ? 'arc_haut' : 'arc_bas']: q, ...(q < 1 ? { arme: 1 - q } : {}) } : MAIN; }, haut: [1, 0, 0], groupe: s });
  return C[N];
}
/** Corde : deux brins, le milieu suit l'os « corde ». */
const corde = (F, y, z, image = 'aplats:2') => { const P = [[y, 'arc_haut'], [y * 0.5, null], [0, 'corde'], [-y * 0.5, null], [-y, 'arc_bas']]; F.tube(P.map(([q]) => [0, q, z]), 4, { rayon: () => 0.0028, image, poids: (t, i) => (P[i][1] ? { [P[i][1]]: 1 } : { corde: 0.5, [i < 2 ? 'arc_haut' : 'arc_bas']: 0.5 }), haut: [0, 0, 1], bouts: false, groupe: 30 }); F.tour([[0.0042, 0.035], [0.0042, -0.035]], 5, { image: 'aplats:1', poids: { corde: 1 }, place: (p) => [p[0], p[1], p[2] + z] }); };
const fiche = (y, z, allonge = 0.5) => ({ famille: 'arc', mains: 2, prise: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.033, corde: [0, 0, z], pointes: [[0, y, z], [0, -y, z]], allonge, repos: [0, 0.03, 0.012], longueur: y * 2 });
const poigneeArc = (F, h, r, image = 'cuir:1') => F.tour([1, 0.75, 0.5, 0.25, 0].map((t) => [r * (1 + 0.1 * abs(t * 2 - 1)), mele(-h, h, t)]), 10, dans({ image, uv: (u, v) => [0.2 + u * 0.6, 0.2 + v * 0.6], sz: 1.1 }));
const ligature = (F, pts, image) => { for (const [y, z, r, h] of pts) for (const s of [1, -1]) F.tour([[r, h / 2], [r * 1.05, 0], [r, -h / 2]], 8, { image, poids: { [s > 0 ? 'arc_haut' : 'arc_bas']: 1 }, place: (p) => [p[0], s * y + p[1], z + p[2]], groupe: 40 }); };
neuf('arc/noueux', fiche(0.6, -0.15, 0.44), (F) => { branches(F, [[0.05, 0], [0.2, -0.012], [0.4, -0.058], [0.62, -0.155]], (t) => { const r = 0.0165 * (1 - 0.55 * t) * (1 + 0.14 * sin(t * 23)); return [r, r * 0.9]; }, 'bois:0', { noueux: 0.004, n: 14 }); poigneeArc(F, 0.062, 0.0165, 'fourrure:1'); ligature(F, [[0.22, -0.016, 0.0165, 0.02]], 'cuir:1'); for (const [s, y, l] of [[1, 0.31, 0.05], [-1, 0.42, 0.04]]) F.tube([[0, s * y, -0.045], [0.018, s * (y + l * 0.5), -0.03], [0.02, s * (y + l), -0.012]], 5, { rayon: (t) => 0.0075 * (1 - t * 0.7), image: 'bois:0', poids: { [s > 0 ? 'arc_haut' : 'arc_bas']: 1 } }); corde(F, 0.6, -0.15); });
neuf('arc/frene', fiche(0.67, -0.165, 0.48), (F) => { branches(F, [[0.055, 0], [0.24, -0.012], [0.46, -0.062], [0.63, -0.145], [0.69, -0.168]], (t) => [0.0165 * (1 - 0.6 * t), 0.0125 * (1 - 0.45 * t)], 'bois:0'); poigneeArc(F, 0.066, 0.0162); bague(F, 0.068, 0.0185, 0.012, 'aplats:3', 10); bague(F, -0.068, 0.0185, 0.012, 'aplats:3', 10); ligature(F, [[0.3, -0.021, 0.0145, 0.03], [0.62, -0.14, 0.0095, 0.03]], 'cuir:1'); corde(F, 0.67, -0.16); });
neuf('arc/affut', fiche(0.68, -0.17, 0.52), (F) => {
  branches(F, [[0.06, 0], [0.2, 0.022], [0.38, -0.012], [0.56, -0.12], [0.67, -0.178], [0.745, -0.145]], (t) => [0.0185 * (1 - 0.55 * t), 0.0125 * (1 - 0.35 * t)], 'bois:0', { n: 16 }); poigneeArc(F, 0.068, 0.0162);
  for (const y of [0.074, -0.074]) bague(F, y, 0.02, 0.016, 'aplats:3', 10); ligature(F, [[0.24, 0.0215, 0.0165, 0.022], [0.29, 0.016, 0.0162, 0.012], [0.63, -0.162, 0.0115, 0.03]], 'cuir:1');
  for (const [y, z, l] of [[0.6, -0.15, 0.1], [0.585, -0.145, 0.075]]) { const id = [[0, 0], [0.014, -l * 0.35], [0.008, -l * 0.85], [0, -l], [-0.008, -l * 0.85], [-0.014, -l * 0.35]].map(([a, b]) => F.point([0.004 + (l < 0.09 ? 0.006 : 0), y + b, z + 0.02 + a], { arc_haut: 1 })), T = [[0.5, 0], [1, 0.3], [0.85, 0.85], [0.5, 1], [0.15, 0.85], [0, 0.3]]; for (let k = 1; k < 5; k++) { F.tri(id[0], id[k], id[k + 1], 'plumes:2', T[0], T[k], T[k + 1], 50); F.tri(id[0], id[k + 1], id[k], 'plumes:2', T[0], T[k + 1], T[k], 51); } }
  corde(F, 0.69, -0.172);
});
neuf('arc/nuit', fiche(0.66, -0.19, 0.54), (F) => {
  branches(F, [[0.06, 0], [0.17, 0.045], [0.33, 0.03], [0.5, -0.085], [0.6, -0.19], [0.69, -0.205], [0.76, -0.15]], (t) => [0.021 * (1 - 0.5 * t), 0.0125 * (1 - 0.35 * t)], 'aplats:0', { n: 18 }); poigneeArc(F, 0.068, 0.0162);
  for (const s of [1, -1]) { const w = { [s > 0 ? 'arc_haut' : 'arc_bas']: 1 }; for (const [y, z, h, d] of [[0.2, 0.066, 0.12, 0.055], [0.36, 0.04, 0.1, 0.05]]) { const pl = (p) => [p[2], s * (y + p[1]), z + p[0]]; F.plat(s > 0 ? [[-0.018, -h * 0.4], [d * 0.55, -h * 0.05], [d, h * 0.75], [d * 0.2, h * 0.42], [-0.028, h * 0.35]] : [[-0.028, h * 0.35], [d * 0.2, h * 0.42], [d, h * 0.75], [d * 0.55, -h * 0.05], [-0.018, -h * 0.4]].map(([a, b]) => [a, b]), 0.008, { image: 'fer:3', poids: w, biseau: 0.003, place: pl }); } }
  for (const y of [0.074, -0.074]) bague(F, y, 0.0205, 0.018, 'fer:3', 10); F.gemme(0.013, 0.02, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] + 0.095, p[2] + 0.025] })); ligature(F, [[0.62, -0.197, 0.0125, 0.03]], 'fer:3'); corde(F, 0.655, -0.19);
});
neuf('arc/murmure', { ...fiche(0.7, -0.19, 0.56), lueur: [0, 0.1, 0.03] }, (F) => {
  branches(F, [[0.06, 0], [0.18, 0.05], [0.36, 0.035], [0.54, -0.08], [0.65, -0.185], [0.75, -0.2], [0.83, -0.13]], (t) => [0.0205 * (1 - 0.55 * t), 0.0132 * (1 - 0.4 * t)], 'bois:0', { n: 20, cotes: 8 }); poigneeArc(F, 0.068, 0.0162);
  // un rameau enroulé, qui garde un peu de lumière
  for (const s of [1, -1]) { const w = { [s > 0 ? 'arc_haut' : 'arc_bas']: 1 }, Q = [[0.09, 0.012], [0.18, 0.05], [0.27, 0.05], [0.36, 0.035], [0.45, -0.012], [0.54, -0.08], [0.6, -0.14]]; F.tube(Q.flatMap(([y, z], i) => { const a = i * 2.2; return [[cos(a) * 0.021, s * y, z + sin(a) * 0.019]]; }), 5, { rayon: (t) => 0.0052 * (1 - 0.6 * t), image: 'aplats:2', poids: w, groupe: 5 }); for (const [y, z, k] of [[0.2, 0.066, 1], [0.33, 0.052, -1], [0.47, -0.008, 1], [0.8, -0.16, -1]]) { const pl = (p) => [k * (0.008 + p[2] + p[0] * 0.5), s * (y + p[1]), z + 0.004 + p[0] * 0.85]; const L = [[0, -0.012], [0.02, 0.008], [0.026, 0.034], [0.012, 0.062], [0.0, 0.03]]; F.plat(s * k > 0 ? L.slice().reverse() : L, 0.004, { image: 'aplats:3', poids: w, place: pl, bombe: 0.003 }); } }
  for (const y of [0.074, -0.074]) bague(F, y, 0.0205, 0.018, 'aplats:3', 10); corde(F, 0.71, -0.192);
});

// ───────── Bâtons ─────────
const baton = (haut, foyer, bas = -0.95) => ({ famille: 'baton', mains: 1, prise: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.033, base: [0, bas, 0], pointe: [0, haut, 0], foyer, longueur: haut - bas });
/** Hampe un peu vivante, de y0 à y1. */
const hampe = (F, y0, y1, r, image, vie = 0.004, n = 14) => F.tube(Array.from({ length: n + 1 }, (_, i) => { const y = mele(y0, y1, i / n), k = doux(abs(y), 0.08, 0.3); return [vie * k * sin(y * 9), y, vie * k * cos(y * 7 + 1)]; }), 8, dans({ rayon: (t) => r(mele(y0, y1, t)), image, uv: (u, v) => [u, (v * 2) % 0.999], haut: [1, 0, 0] }));
const gaine = (F, r = 0.0172, h = 0.075, image = 'cuir:1') => F.tour([1, 0.75, 0.5, 0.25, 0].map((t) => [r * (0.97 + 0.06 * abs(t * 2 - 1)), mele(-h, h, t)]), 10, dans({ image, uv: (u, v) => [0.2 + u * 0.6, 0.2 + v * 0.6] }));
neuf('baton/marche', baton(0.62, [0.02, 0.6, 0.02], -0.93), (F) => { hampe(F, -0.93, 0.5, (y) => 0.0158 + 0.003 * doux(y, 0.1, 0.5) + 0.0012 * sin(y * 26), 'bois:0', 0.008, 18); F.tube([[0, 0.49, 0], [0.004, 0.54, 0.008], [0.028, 0.585, 0.014], [0.066, 0.602, 0.012], [0.096, 0.585, 0.006]], 8, dans({ rayon: (t) => 0.0195 + 0.006 * sin(t * PI) - 0.004 * t, image: 'bois:0', haut: [0, 0, 1] })); F.tube([[0.004, 0.44, 0.008], [-0.022, 0.475, 0.016], [-0.032, 0.505, 0.02]], 6, dans({ rayon: (t) => 0.009 - 0.003 * t, image: 'bois:0' })); gaine(F, 0.0172, 0.06, 'fourrure:1'); bague(F, -0.92, 0.0175, 0.04, 'fer:3', 8); });
neuf('baton/coudrier', baton(0.74, [0.045, 0.64, 0], -0.95), (F) => {
  hampe(F, -0.95, 0.5, (y) => 0.0155 + 0.002 * doux(y, 0.1, 0.5) + 0.001 * sin(y * 22), 'bois:0', 0.006, 16); const S = Array.from({ length: 19 }, (_, i) => { const t = i / 18, a = PI - t * 6.6, r = 0.074 * (1 - t * 0.78); return [0.0 + 0.068 + cos(a) * r - 0.0, 0.62 + sin(a) * r * 1.1, 0.012 * sin(t * 5)]; }); F.tube([[0, 0.49, 0], [-0.004, 0.555, 0], ...S], 7, dans({ rayon: (t) => 0.0172 * (1 - t * 0.62), image: 'bois:0', haut: [0, 0, 1] }));
  gaine(F); for (const y of [0.085, -0.085]) bague(F, y, 0.0185, 0.012, 'aplats:3', 10); F.gemme(0.0135, 0.021, dans({ image: 'aplats:2', place: (p) => [p[0] + 0.066, p[1] + 0.625, p[2]] }));
  for (const [x, y, z, a, L] of [[-0.012, 0.57, 0.012, 2.4, 0.052], [0.012, 0.715, 0.004, 1.2, 0.06], [-0.01, 0.42, -0.01, 2.2, 0.045]]) { const pl = (p) => [x + cos(a) * p[1] - sin(a) * p[0], y + sin(a) * p[1] + cos(a) * p[0], z + p[2] + 0.2 * p[1]]; F.plat([[-0.0, 0], [0.013, L * 0.35], [0.009, L * 0.75], [0, L], [-0.009, L * 0.75], [-0.013, L * 0.35]].map(([p, q]) => [p, q]), 0.004, dans({ image: 'aplats:1', place: pl, bombe: 0.003 })); }
  bague(F, -0.935, 0.0175, 0.04, 'aplats:3', 8);
});
neuf('baton/copiste', baton(0.8, [0, 0.685, 0], -0.95), (F) => {
  hampe(F, -0.95, 0.54, () => 0.0158, 'bois:0', 0, 12); gaine(F); for (const y of [0.088, -0.088, 0.34, 0.37, -0.5]) bague(F, y, 0.0195, 0.014, 'aplats:3', 12); F.tour([[0.012, 0.6], [0.026, 0.575], [0.02, 0.545], [0.024, 0.52], [0.0165, 0.49]], 12, dans({ image: 'aplats:3' }));
  F.tube(Array.from({ length: 25 }, (_, i) => { const a = -PI / 2 + i / 24 * 2 * PI; return [cos(a) * 0.082, 0.685 + sin(a) * 0.092, 0]; }), 6, dans({ rayon: () => [0.009, 0.0065], image: 'aplats:3', haut: [0, 0, 1], boucle: true, bouts: false }));
  for (const [a, L] of [[PI / 2, 0.05], [0.35, 0.034], [PI - 0.35, 0.034]]) { const c = [cos(a) * 0.082, 0.685 + sin(a) * 0.092, 0]; F.tube([c, V.plus(c, [cos(a), sin(a), 0], L)], 5, dans({ rayon: (t) => 0.0085 * (1 - t * 0.9), image: 'aplats:3' })); }
  F.gemme(0.029, 0.052, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] + 0.685, p[2]] })); F.tour([[0, -0.99], [0.01, -0.965], [0.019, -0.93], [0.019, -0.9]].reverse(), 8, dans({ image: 'aplats:3' }));
});
neuf('baton/givrelune', { ...baton(0.92, [0, 0.72, 0], -0.95), lueur: [0, 0.72, 0] }, (F) => {
  hampe(F, -0.95, 0.56, (y) => 0.0155 + 0.003 * doux(y, 0.3, 0.55), 'aplats:0', 0, 12); gaine(F); for (const y of [0.088, -0.088, 0.36, -0.46]) bague(F, y, 0.0195, 0.013, 'aplats:3', 12); F.tour([[0.01, 0.6], [0.027, 0.57], [0.019, 0.54], [0.0165, 0.5]], 10, dans({ image: 'aplats:3' }));
  // croissant de lune
  const ext = arc2(16, -PI * 0.5 - 1.95 + PI, -PI * 0.5 + 1.95 + PI, 0.118, [0, 0.715]).map(([x, y]) => [y - 0.715, 0.715 - x]), T = Array.from({ length: 17 }, (_, i) => { const a = mele(-2.35, 2.35, i / 16) - PI / 2; return [cos(a) * 0.112, 0.725 + sin(a) * 0.112, 0]; }); void ext; F.tube(T, 6, dans({ rayon: (t) => { const k = sin(t * PI) ** 0.7; return [0.0225 * k + 0.0008, 0.0095 * k + 0.0008]; }, image: 'fer:3', haut: [0, 0, 1] }));
  for (const [x, h, r, i] of [[0, 0.1, 0.021, 0], [-0.026, 0.064, 0.0145, -0.35], [0.026, 0.072, 0.0145, 0.32], [0.012, 0.05, 0.012, 0.75], [-0.012, 0.046, 0.0115, -0.8]]) F.tour([[0, h], [r * 0.8, h * 0.62], [r, 0], [r * 0.5, -0.03]], 5, dans({ image: 'aplats:2', place: (p) => [x + p[0] + i * p[1] * 0.7, 0.655 + p[1], p[2] + (abs(i) > 0.5 ? 0.016 * Math.sign(i) : 0)], groupe: 4 }));
  F.tour([[0, -1.0], [0.009, -0.975], [0.0185, -0.93], [0.0185, -0.9]].reverse(), 5, dans({ image: 'aplats:2' }));
});
neuf('baton/braise', { ...baton(0.9, [0, 0.7, 0], -0.95), lueur: [0, 0.7, 0] }, (F) => {
  hampe(F, -0.95, 0.56, (y) => 0.0158 + 0.002 * doux(y, 0.3, 0.55), 'bois:0', 0.003, 14); gaine(F); for (const y of [0.088, -0.088, 0.38, 0.41, -0.48]) bague(F, y, 0.02, 0.014, 'aplats:3', 12); F.tour([[0.03, 0.62], [0.046, 0.612], [0.034, 0.585], [0.02, 0.56], [0.024, 0.535], [0.0165, 0.5]], 12, dans({ image: 'aplats:3' }));
  for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI, C = [[0.03, 0.6], [0.062, 0.64], [0.07, 0.7], [0.05, 0.765], [0.042, 0.81], [0.062, 0.87 + 0.02 * (k % 2)]].map(([r, y]) => [cos(a + (y - 0.6) * 1.6) * r, y, sin(a + (y - 0.6) * 1.6) * r]); F.tube(C, 5, dans({ rayon: (t) => 0.0092 * (1 - t * 0.85), image: 'aplats:3', groupe: k })); }
  F.gemme(0.036, 0.062, dans({ image: 'aplats:2', place: (p) => [p[0], p[1] + 0.695, p[2]] })); F.tour([[0, -1.0], [0.01, -0.97], [0.02, -0.93], [0.02, -0.9]].reverse(), 8, dans({ image: 'aplats:3' }));
});

// ───────── Flèche (os « fleche » : la pointe vers +z, l'encoche à l'origine) ─────────
neuf('fleche', { longueur: 0.7 }, (F) => {
  const o = { poids: { fleche: 1 } }; F.tube([[0, 0, 0], [0, 0, 0.66]], 5, { rayon: () => 0.0036, image: 'bois:0', ...o }); F.tour([[0, 0.04], [0.0085, 0.012], [0.004, 0], [0.004, -0.012]], 4, { image: 'fer:3', place: (p) => [p[0], -p[2], 0.67 + p[1]], ...o });
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5, id = [[0.003, 0.02], [0.018, 0.03], [0.018, 0.085], [0.003, 0.11]].map(([r, z]) => F.point([cos(a) * r, sin(a) * r, z], o.poids)), T = [[0.5, 1], [1, 0.8], [1, 0.2], [0.5, 0]]; F.quad(...id, 'plumes:2', ...T, k + 3); F.quad(...id.slice().reverse(), 'plumes:2', ...T.slice().reverse(), k + 8); }
});
void hypot;
