// Ce que l'histoire ajoute aux camps (evolutions, dans core/zones.js) : tas de peaux, forge, tour de guet, remparts, relais…
// Mêmes règles que les autres accessoires : taille 1, dimensions de ACCESSOIRES, l'avant regarde vers +z. Dessinés d'abord pour être reconnus de haut.
import { teinte, sin, cos, abs, min, max, hypot, PI, exp, mel, fois, doux } from './outils.js';
import { bloc, rondin, disque, surface, tour, caillou, plan } from './menuiserie.js';

const NOIR = [0.012, 0.010, 0.012], CUIR = teinte(0x7a4430), ACIER = teinte(0xaab4c0), PALE = teinte(0xa9e4ff);

/** Le crochet d'un relais : où pend sa lanterne, sur le côté du poteau et à quelle hauteur (m). Le reste du dessin et les étincelles s'y règlent. */
export const CROC = [0.44, 1.42];

/** Petite flamme du Guet (embleme), à plat dans le plan xy, vue des deux côtés. */
export function embleme(m, x, y, z, h, col, sway = 0) {
  const p = [[0, 0.5], [0.13, 0.28], [0.30, 0.02], [0.24, -0.30], [0, -0.45], [-0.24, -0.30], [-0.27, 0.0], [-0.10, 0.12]];
  for (const g of [1, -1]) {
    const c = m.sommet(x, y - h * 0.1, z + g * 0.012, 0, 0, g, col, sway, 0, 0, 4), e = p.map(([u, v]) => m.sommet(x + u * h, y + v * h, z + g * 0.012, 0, 0, g, col, sway, 0, 0, 4));
    for (let k = 0; k < e.length; k++) { const j = (k + 1) % e.length; if (g > 0) m.tri(c, e[j], e[k]); else m.tri(c, e[k], e[j]); }
  }
}

/** Lanterne suspendue : cage de fer et verre chaud. y : hauteur de l'anneau. vif : éclat du verre. */
export function petiteLanterne(m, C, x, y, z, k = 1, vif = 1) {
  rondin(m, [x, y - 0.10 * k, z], [x, y, z], 0.012 * k, C.fer, { cotes: 4, nature: 4 });
  tour(m, x, z, [[0.13 * k, y - 0.17 * k, C.fer], [0.02 * k, y - 0.07 * k, fois(C.fer, 1.3)]], 6, { plat: true });
  tour(m, x, z, [[0.075 * k, y - 0.40 * k, C.feu], [0.09 * k, y - 0.30 * k, fois(C.lueur, vif)], [0.075 * k, y - 0.17 * k, fois(C.lueur, vif)]], 6, { plat: true, nature: 5 });
  tour(m, x, z, [[0.06 * k, y - 0.46 * k, C.fer], [0.11 * k, y - 0.44 * k, C.fer], [0.09 * k, y - 0.39 * k, C.fer]], 6, { plat: true });
  for (let q = 0; q < 3; q++) { const a = q * 2.094; rondin(m, [x + cos(a) * 0.095 * k, y - 0.41 * k, z + sin(a) * 0.095 * k], [x + cos(a) * 0.095 * k, y - 0.17 * k, z + sin(a) * 0.095 * k], 0.010 * k, C.fer, { cotes: 3, nature: 4 }); }
}

/** Les poils : [dos, flanc, bord]. */
const GRISE = [0x4d4b4d, 0x959290, 0xd6d0c6].map(teinte), BRUNE = [0x432d21, 0x6e4c36, 0xa8835f].map(teinte), CENDRE = [0x3c3a3c, 0x67635f, 0x9c968f].map(teinte), FAUVE = [0x523625, 0x7f5a40, 0xb08c66].map(teinte);
const bois = (C, k) => fois(mel(C.planche, C.plancheSombre, 0.1 + 0.5 * ((k * 0.37) % 1)), 0.94 + 0.12 * (k % 2));

/** La moitié droite d'une peau de loup étalée, du museau (z = 1) au bout de la queue : tête et oreilles, patte avant, flanc, patte arrière, queue. */
const DEMI_PEAU = [[0.09, 1.0], [0.18, 0.86], [0.31, 0.82], [0.22, 0.64], [0.40, 0.54], [0.70, 0.66], [0.80, 0.55], [0.76, 0.44], [0.52, 0.26], [0.47, -0.06], [0.54, -0.32], [0.78, -0.44], [0.82, -0.56], [0.70, -0.66], [0.38, -0.60], [0.13, -0.68], [0.13, -1.0]];
const PEAU = [[0, 1.05], ...DEMI_PEAU, [0, -1.22], ...DEMI_PEAU.map(([x, z]) => [-x, z]).reverse()];
/** Une peau de bête : pose(x, z, r) → le point du monde, x de -0,84 à 0,84, z de -1,2 à 1, r de 0 (au milieu) à 1 (au bord). */
function peau(m, [dos, flanc, bord], pose, sway = 0) {
  const v0 = m.nb, i0 = m.i.length, N = PEAU.length, met = (x, z, r) => {
    const k = min(1, abs(x) / 0.5), c = r > 0.95 ? mel(bord, flanc, 0.25 + 0.3 * sin(x * 31 + z * 17)) : mel(dos, flanc, doux(0.12, 0.75, k));
    m.sommet(...pose(x, z, r), 0, 1, 0, abs(z) > 0.95 && r > 0.95 ? mel(dos, NOIR, 0.35) : c, sway * r, x * 0.9, z * 0.34, 1);
  };
  met(0, 0, 0);
  for (const r of [0.5, 0.82, 1]) for (const [x, z] of PEAU) met(x * r, z * r, r);
  for (let j = 0; j < N; j++) {
    const b = (j + 1) % N; m.i.push(v0, v0 + 1 + j, v0 + 1 + b);
    for (let q = 0; q < 2; q++) { const a = v0 + 1 + q * N; m.i.push(a + j, a + N + j, a + b, a + b, a + N + j, a + N + b); }
  }
  m.lisse(v0, i0);
}

/** Bûches empilées : rangs = combien par rang, de bas en haut ; r : rayon ; axe 'x' ou 'z' ; L : longueur. */
function pile(m, C, rng, rangs, r, L, axe, col) {
  rangs.forEach((n, k) => {
    for (let j = 0; j < n; j++) {
      const a = (j - (n - 1) / 2) * r * 2.02 + rng.range(-0.01, 0.01), y = r + k * r * 1.72, l = L * rng.range(0.92, 1.02) / 2, d = rng.range(-0.04, 0.04) * L, t = rng.range(-0.03, 0.03), q = (s) => (axe === 'x' ? [d + s * l, y + t * s * r, a] : [a, y + t * s * r, d + s * l]);
      const c = fois(mel(col, C.ecorceClaire, rng.range(0, 0.45)), rng.range(0.85, 1.12));
      rondin(m, q(-1), q(1), r * rng.range(0.93, 1.03), (_, an) => fois(c, 0.86 + 0.22 * sin(an * 3 + j)), { cotes: 7, bouts: fois(mel(C.bois, C.boisCerne, rng.range(0, 0.35)), 1.05) });
    }
  });
}

/** Corde entre deux points : trois côtés, elle pend de `creux`. */
const corde = (m, C, a, b, creux = 0, r = 0.013, col = C.toile) => rondin(m, a, b, r, col, { cotes: 3, courbe: -creux, nature: 4 });

export const OUVRAGES = {
  tas_buches: { variantes: 1, ombre: [0.42, 0.7], etire: 0.4, fab(m, C, v, rng) {
    pile(m, C, rng, [5, 4, 3], 0.145, 0.86, 'z', C.ecorce);
    for (const g of [1, -1]) for (const z of [-0.26, 0.26]) rondin(m, [g * 0.79, -0.15, z], [g * 0.74, 0.62, z], 0.034, C.plancheSombre, { cotes: 5, bouts: C.bois });
  } },

  tas_peaux: { variantes: 1, ombre: [0.62, 0.45], fab(m, C, v, rng) {      // des peaux pliées, une par couche, et une entière jetée dessus, avec sa tête
    [[BRUNE, 0.08, 0.60, 0.44, 0], [CENDRE, -0.12, 0.56, 0.42, 0.03], [FAUVE, 0.10, 0.53, 0.40, -0.03]].forEach(([poil, a, l, p, dx], n) => surface(m, 22, 5, (u, t) => {
      const b = a + u * PI * 2, k = [0.90, 1.0, 1.03, 0.94, 0.62, 0][Math.round(t * 5)] * (1 + (0.035 * cos(u * 22 * PI) + 0.03 * sin(u * 19 + n * 2)) * (t < 0.7 ? 1 : 0)), X = cos(b), Z = sin(b), s = k / (abs(X) ** 3.2 + abs(Z) ** 3.2) ** (1 / 3.2);
      return [X * s * l + dx, 0.115 * n + [0, 0.02, 0.075, 0.125, 0.14, 0.145][Math.round(t * 5)], Z * s * p];
    }, (u, t) => fois(t < 0.3 ? poil[0] : t < 0.5 ? poil[1] : t < 0.7 ? mel(poil[1], poil[2], 0.55) : poil[1], 1 + 0.16 * cos(u * 22 * PI)), { nature: 4 }));
    const poil = GRISE, a = 0.12, c = cos(a), s = sin(a), au = (x, z, r) => { const X = z * 0.60 * c + x * 0.63 * s, Z = z * 0.60 * s - x * 0.63 * c, d = max(0, abs(X) - 0.46, abs(Z) - 0.32); return [X, max(0.03, 0.505 - 0.1 * (X * X + Z * Z) - 1.5 * d + 0.012 * sin(x * 11 + z * 7) - (r > 0.95 ? 0.012 : 0)), Z]; };
    peau(m, poil, au);
    const [tx, ty, tz] = au(0, 0.80, 0); m.masse({ c: [tx, ty + 0.035, tz], r: [0.13, 0.08, 0.105], detail: 1, bosses: 2, relief: 0.05, graine: 8, couleur: (x, y, z, nx, ny) => mel(poil[1], poil[0], 0.2 + 0.8 * max(0, ny)), nature: 4, sway: 0 });
    caillou(m, [tx + 0.13, ty + 0.012, tz - 0.012], [0.08, 0.045, 0.055], poil[2], rng, { detail: 0, nature: 4 }); bloc(m, [tx + 0.205, ty + 0.03, tz - 0.02], [0.035, 0.03, 0.035], NOIR, { b: 0, nature: 6 });
    for (const g of [1, -1]) tour(m, tx - 0.05, tz + g * 0.075, [[0.042, ty + 0.07, poil[1]], [0.03, ty + 0.13, poil[0]], [0, ty + 0.19, poil[0]]], 5);
  } },

  sechoir: { variantes: 1, ombre: [0.24, 1.5], etire: 0.95, fab(m, C) {    // deux peaux tendues, penchées en arrière : de haut, on les voit de face
    const z = (y) => 0.24 - y * 0.27;
    for (const x of [-1.04, 0, 1.04]) { rondin(m, [x, -0.12, z(0)], [x * 0.99, 1.84, z(1.84)], 0.05, C.planche, { cotes: 5, bouts: C.bois }); if (x) rondin(m, [x, -0.1, -0.52], [x, 1.45, z(1.45)], 0.036, C.plancheSombre, { cotes: 5 }); }
    for (const [y, r] of [[1.72, 0.045], [0.3, 0.036]]) rondin(m, [-1.16, y, z(y)], [1.16, y, z(y)], r, C.plancheSombre, { cotes: 5, bouts: C.bois });
    [[GRISE, -0.52], [BRUNE, 0.52]].forEach(([poil, cx], k) => {
      const f = (x, w) => { const y = 1.03 + w * 0.60; return [cx - x * 0.50, y, z(y) + 0.045]; };
      peau(m, poil, (x, w, r) => { const q = f(x, w); q[2] += 0.05 * sin(PI * (1 - r)); return q; }, 0.12);
      for (const [x, w, X, Y] of [[0.8, 0.6, 0.98, 1.72], [-0.8, 0.6, -0.98, 1.72], [0.8, -0.62, 0.98, 0.3], [-0.8, -0.62, -0.98, 0.3], [0, 1.02, 0.1, 1.72]]) corde(m, C, f(x, w), [cx - X * 0.5, Y, z(Y) + 0.02], 0, 0.011, k ? C.toile : C.toileOmbre);
    });
  } },

  marmite: { variantes: 1, fab(m, C) {                                    // sur le feu : trépied, chaîne, chaudron plein
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; rondin(m, [cos(a) * 0.64, -0.06, sin(a) * 0.64], [-cos(a) * 0.09, 1.62, -sin(a) * 0.09], 0.036, C.plancheSombre, { cotes: 5, r2: 0.028, bouts: C.bois }); }
    tour(m, 0, 0, [[0.055, 1.36, C.toileOmbre], [0.075, 1.42, C.toile], [0.055, 1.48, C.toileOmbre]], 6); rondin(m, [0, 0.98, 0], [0, 1.4, 0], 0.014, C.fer, { cotes: 4, nature: 4 });
    const f = mel(C.fer, NOIR, 0.55), soupe = teinte(0xc7722f);
    tour(m, 0, 0, [[0.02, 0.44, fois(f, 0.6)], [0.21, 0.47, f], [0.315, 0.58, f], [0.33, 0.7, fois(f, 1.3)], [0.27, 0.84, f], [0.315, 0.9, fois(f, 1.9)], [0.265, 0.885, fois(f, 1.2)], [0.25, 0.8, fois(f, 0.6)]], 11);
    disque(m, [0, 0.82, 0], [0, 1, 0], 0.262, 11, soupe); for (let k = 0; k < 6; k++) { const a = k * 2.4, d = 0.07 + 0.022 * k; bloc(m, [cos(a) * d, 0.825, sin(a) * d], [0.06, 0.03, 0.05], k % 2 ? teinte(0xe8b04c) : teinte(0x7f9b45), { b: 0, nature: 4, r: [0, a, 0] }); }
    m.tube([[-0.27, 0.88, 0, 0.012], [-0.16, 1.02, 0, 0.012], [0.16, 1.02, 0, 0.012], [0.27, 0.88, 0, 0.012]], 4, { couleur: () => C.fer, nature: 4 });
    rondin(m, [0.08, 0.8, 0.05], [0.34, 1.16, 0.2], 0.016, C.bois, { cotes: 4 });
  } },

  chevalet: { variantes: 1, ombre: [0.3, 0.8], etire: 0.5, fab(m, C, v, rng) {
    const n = 11, sciure = (k) => { const a = (k / n) * PI * 2, r = 0.52 * (0.8 + 0.3 * sin(k * 2.7)); return [0.12 + cos(a) * r * 1.1, 0.022, 0.06 + sin(a) * r * 0.72]; }; for (let k = 0; k < n; k++) plan(m, [[0.12, 0.045, 0.06], sciure(k), sciure(k + 1)], [0, -9, 0], (q) => fois(C.bois, q[1] > 0.03 ? 1.1 : 0.85));
    for (const x of [-0.62, 0.62]) { for (const g of [1, -1]) rondin(m, [x + g * 0.03, -0.1, g * 0.38], [x + g * 0.03, 1.02, -g * 0.24], 0.05, C.planche, { cotes: 5, bouts: C.bois }); }
    rondin(m, [-0.62, 0.36, 0.0], [0.62, 0.36, 0.0], 0.038, C.plancheSombre, { cotes: 5 });
    rondin(m, [-0.92, 0.83, -0.05], [0.28, 0.84, -0.05], 0.15, (t, an) => mel(C.ecorce, C.ecorceClaire, 0.3 + 0.3 * sin(an * 3)), { cotes: 9, bouts: C.bois }); rondin(m, [0.31, 0.835, -0.05], [0.9, 0.80, -0.05], 0.148, (t, an) => mel(C.ecorce, C.ecorceClaire, 0.3 + 0.3 * sin(an * 3)), { cotes: 9, bouts: C.bois });
    bloc(m, [0.295, 1.0, 0.12], [0.014, 0.17, 0.74], ACIER, { b: 0, nature: 4, r: [0.14, 0, 0] }); tour(m, 0.295, 0.5, [[0.03, 0.88, C.boisCerne], [0.05, 0.96, C.bois], [0.03, 1.06, C.boisCerne]], 6);
    for (const [x, z, h] of [[-0.3, 0.42, 0.17], [-0.62, 0.36, 0.24], [0.62, -0.42, 0.2]]) rondin(m, [x, -0.03, z], [x, h, z], 0.14, C.ecorce, { cotes: 8, bouts: C.bois });
  } },

  tas_rondins: { variantes: 2, ombre: [0.72, 1.1], etire: 0.95, fab(m, C, v, rng) {
    pile(m, C, rng, [3, 2, 1], 0.225, 2.9, 'x', C.ecorce);
    for (const x of [-0.85, 0.85]) { for (const g of [1, -1]) rondin(m, [x, -0.2, g * 0.76], [x, 0.66, g * 0.70], 0.05, C.plancheSombre, { cotes: 5, bouts: C.bois }); rondin(m, [x, 0.03, -0.8], [x, 0.03, 0.8], 0.05, C.plancheSombre, { cotes: 5, bouts: C.bois }); }
    if (v) rondin(m, [0.5, 0.06, 0.95], [-1.1, 0.07, 1.05], 0.07, C.ecorceClaire, { cotes: 6, bouts: C.bois });
  } },

  forge: { variantes: 1, ombre: [0.75, 1.6], etire: 0.75, lumieres: [['forge', -0.72, 0.86, -0.22, 1]], fab(m, C, v, rng) {      // à gauche le foyer et sa hotte, à droite le soufflet sous l'auvent, devant l'enclume
    const P = (k) => fois(mel(C.pierreSombre, C.pierre, 0.35 + 0.5 * ((k * 0.61) % 1)), 0.92 + 0.1 * (k % 3)), X = -0.72;
    for (let k = 0; k < 2; k++) for (const [x, z, l, p] of k ? [[-0.36, -0.36, 0.70, 1.24], [0.37, -0.36, 0.66, 1.2]] : [[-0.32, 0, 0.78, 0.5], [0.40, -0.02, 0.64, 0.46], [0, -0.62, 1.42, 0.72]]) bloc(m, [X + x, 0.18 + k * 0.36, z], [l, 0.36, p], P(k * 5 + x * 7 + z * 3 + 9), { b: k ? 0.035 : 0, nature: 3 });
    for (const [x, z, l, p] of [[-0.58, -0.3, 0.26, 1.0], [0.58, -0.3, 0.26, 1.0], [0, 0.16, 0.92, 0.2]]) bloc(m, [X + x, 0.79, z], [l, 0.16, p], fois(C.pierre, 1.02), { b: 0.03, nature: 3 });
    disque(m, [X, 0.75, -0.3], [0, 1, 0], 0.52, 9, [0.05, 0.012, 0.008], 0, 6);
    for (let k = 0; k < 11; k++) { const a = k * 2.4, d = 0.10 + 0.028 * k; caillou(m, [X + cos(a) * d * 1.05, 0.79, -0.24 + sin(a) * d * 0.9], [0.115, 0.075, 0.10], k < 9 ? mel(teinte(0xff4a14), teinte(0xffc04a), doux(9, 0, k)) : [0.09, 0.02, 0.012], rng, { detail: 0, nature: k < 9 ? 5 : 6 }); }
    // la hotte et la cheminée, en retrait : de haut, on voit les braises
    bloc(m, [X, 1.0, -0.98], [1.36, 0.62, 0.24], P(3), { b: 0.03, nature: 3 });
    const f = (y, l, p) => [[X - l, y, -0.84 - p], [X + l, y, -0.84 - p], [X + l, y, -0.84 + p], [X - l, y, -0.84 + p]], bas = f(1.30, 0.66, 0.30), haut = f(1.86, 0.25, 0.21), top = f(2.56, 0.21, 0.19), k9 = (a, b, c) => { for (let j = 0; j < 4; j++) plan(m, [a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j]], [X, 1.6, -0.84], (q) => fois(c, 0.85 + 0.12 * q[1]), 3); };
    k9(bas, haut, C.pierreSombre); k9(haut, top, mel(C.pierreSombre, C.pierre, 0.5)); bloc(m, [X, 2.56, -0.84], [0.54, 0.12, 0.48], C.pierre, { b: 0.03, nature: 3 }); plan(m, f(2.625, 0.15, 0.13), [X, 0, -0.84], NOIR, 6);
    // le soufflet : deux planches en goutte, du cuir plissé entre les deux, la tuyère dans le foyer
    const large = (t) => 0.05 + 0.27 * sin(PI * min(1, t * 0.62 + 0.03)) ** 1.3, gonfle = (t) => 0.05 + 0.17 * t;
    surface(m, 12, 6, (u, t) => { const a = u * PI * 2, pli = 1 - 0.13 * (0.5 + 0.5 * cos(a * 6)); return [-0.06 + 0.98 * t, 0.98 + sin(a) * gonfle(t) * pli, -0.36 + cos(a) * large(t) * pli]; }, (u) => fois(CUIR, 0.75 + 0.35 * abs(sin(u * PI * 6))));
    for (const g of [1, -1]) surface(m, 2, 6, (u, t) => [-0.06 + 1.0 * t, 0.98 + g * (gonfle(t) + 0.012), -0.36 + (u * 2 - 1) * (large(t) + 0.02)], (u, t) => fois(C.bois, 0.75 + 0.2 * t), { nature: 1 });
    rondin(m, [0.9, 1.2, -0.36], [1.24, 1.36, -0.36], 0.03, C.bois, { cotes: 5, bouts: C.bois }); rondin(m, [-0.34, 0.86, -0.32], [0.0, 0.97, -0.36], 0.045, C.fer, { cotes: 6, nature: 4 }); for (const z of [-0.62, -0.1]) rondin(m, [0.62, -0.1, z], [0.62, 0.86, z], 0.045, C.plancheSombre, { cotes: 5 });
    // l'auvent : quatre pieux, une toile rouge tendue
    for (const [x, z, h] of [[0.06, -1.08, 2.28], [1.36, -1.08, 2.28], [0.06, 0.02, 1.86], [1.36, 0.02, 1.86]]) rondin(m, [x, -0.2, z], [x, h, z], 0.05, C.planche, { cotes: 5, bouts: C.bois });
    surface(m, 5, 4, (u, t) => [-0.04 + 1.5 * u, 2.30 - 0.46 * t - 0.09 * sin(t * PI) * sin(u * PI), -1.2 + 1.36 * t], (u, t) => fois(abs(u - 0.5) > 0.42 || t > 0.9 ? C.toileOmbre : C.guet, 0.9 + 0.12 * sin(u * 14 + t * 5)), { sway: (u, t) => 0.25 * sin(t * PI) });
    // l'enclume sur son billot, le marteau, un fer encore rouge ; le baquet
    rondin(m, [0.02, -0.08, 0.72], [0.02, 0.44, 0.72], 0.23, C.ecorce, { cotes: 9, bouts: C.bois }); const e = mel(C.fer, ACIER, 0.35);
    bloc(m, [0.02, 0.49, 0.72], [0.34, 0.1, 0.22], e, { b: 0.02, nature: 4 }); bloc(m, [0.02, 0.59, 0.72], [0.2, 0.12, 0.13], e, { b: 0, nature: 4 }); bloc(m, [0.04, 0.72, 0.72], [0.52, 0.14, 0.22], fois(e, 1.25), { b: 0.02, nature: 4, clair: 1.5 }); rondin(m, [-0.2, 0.72, 0.72], [-0.52, 0.76, 0.72], 0.085, fois(e, 1.25), { cotes: 6, r2: 0.012, nature: 4 });
    bloc(m, [0.08, 0.805, 0.70], [0.24, 0.026, 0.05], teinte(0xff7a2a), { b: 0, nature: 5, r: [0, 0.3, 0] }); rondin(m, [0.22, 0.81, 0.78], [0.5, 0.83, 0.96], 0.018, C.bois, { cotes: 4 }); bloc(m, [0.2, 0.83, 0.765], [0.08, 0.08, 0.17], C.fer, { b: 0.01, nature: 4, r: [0, 1.0, 0] });
    tour(m, 1.02, 0.66, [[0.24, 0, fois(C.planche, 0.7)], [0.29, 0.46, C.planche], [0.25, 0.46, C.bois], [0.24, 0.38, C.plancheSombre]], 9, { plat: true, nature: 1 }); tour(m, 1.02, 0.66, [[0.283, 0.3, C.fer], [0.292, 0.37, C.fer]], 9, { plat: true }); disque(m, [1.02, 0.39, 0.66], [0, 1, 0], 0.25, 9, teinte(0x2f5a6a), 0, 6);
  } },

  mannequin: { variantes: 2, ombre: [0.26, 1.5], fab(m, C, v) {
    for (const a of [0.4, 1.97]) rondin(m, [-cos(a) * 0.36, 0.04, -sin(a) * 0.3], [cos(a) * 0.36, 0.04, sin(a) * 0.3], 0.05, C.plancheSombre, { cotes: 5, bouts: C.bois });
    rondin(m, [0, -0.2, 0], [0, 1.5, 0], 0.055, C.planche, { cotes: 6 }); rondin(m, [-0.52, 1.24, 0], [0.52, 1.28, 0], 0.045, C.planche, { cotes: 5, bouts: C.bois });
    const p = (t) => fois(C.chaume, 0.8 + 0.4 * t); tour(m, 0, 0, [[0.03, 0.6, p(0)], [0.21, 0.66, p(0.2)], [0.25, 0.9, p(0.7)], [0.24, 1.18, p(1)], [0.17, 1.36, p(0.8)], [0.06, 1.42, p(0.5)]], 9, { nature: 1, relief: (k, an) => 1 + 0.06 * sin(an * 4 + k) });
    for (const y of [0.76, 1.1]) tour(m, 0, 0, [[0.262, y - 0.03, C.toileOmbre], [0.275, y, C.toile], [0.262, y + 0.03, C.toileOmbre]], 9);
    for (const g of [1, -1]) tour(m, g * 0.36, 0, [[0.03, 1.13, p(0.2)], [0.085, 1.2, p(0.8)], [0.085, 1.32, p(1)], [0.03, 1.38, p(0.6)]], 6, { nature: 1 });
    m.masse({ c: [0, 1.62, 0], r: [0.165, 0.19, 0.165], detail: 1, bosses: 4, relief: 0.08, graine: 31 + v, couleur: (x, y, z, nx, ny) => mel(C.toileOmbre, C.toile, 0.45 + 0.5 * ny), nature: 4, sway: 0 });
    disque(m, [0, 0.95, 0.262], [0, 0, 1], 0.15, 10, C.guet); disque(m, [0, 0.95, 0.268], [0, 0, 1], 0.095, 9, C.toile); disque(m, [0, 0.95, 0.274], [0, 0, 1], 0.045, 7, C.guet);
    if (v) { tour(m, 0, 0, [[0.2, 1.66, C.fer], [0.19, 1.74, ACIER], [0.11, 1.84, ACIER], [0, 1.88, ACIER]], 9); } else { const f = (u, w) => [0.5 + 0.02 * u, 1.02 + 0.5 * w, 0.06]; disque(m, f(0, 0.4), [0.25, 0.3, 1], 0.25, 11, C.plancheSombre); disque(m, [0.505, 1.224, 0.075], [0.25, 0.3, 1], 0.2, 11, C.guet); disque(m, [0.51, 1.23, 0.095], [0.25, 0.3, 1], 0.065, 7, ACIER); }
  } },

  ratelier: { variantes: 1, ombre: [0.24, 1.1], etire: 0.65, fab(m, C) {
    const z = (y) => 0.2 - y * 0.28;                                      // tout s'appuie en arrière
    for (const x of [-0.82, 0.82]) { rondin(m, [x, -0.1, z(0)], [x, 1.24, z(1.24)], 0.055, C.planche, { cotes: 5, bouts: C.bois }); rondin(m, [x, -0.1, -0.42], [x, 1.0, z(1.0)], 0.045, C.plancheSombre, { cotes: 5 }); }
    for (const y of [0.42, 1.06]) bloc(m, [0, y, z(y)], [1.84, 0.085, 0.11], C.bois, { b: 0.014 });
    for (const [x, h] of [[-0.62, 1.42], [-0.40, 1.5], [0.66, 1.46]]) { rondin(m, [x, 0.03, z(0) + 0.12], [x, h, z(h) + 0.09], 0.022, C.boisCerne, { cotes: 5 }); const y = h + 0.12, w = [[x, h + 0.24], [x + 0.06, h + 0.04], [x, h - 0.02], [x - 0.06, h + 0.04]].map(([a, b]) => [a, b, z(b) + 0.09]); plan(m, w, [x, y, -9], ACIER); }
    for (const x of [-0.14, 0.12]) { const q = (y) => [x, y, z(y) + 0.12]; bloc(m, q(0.52), [0.055, 0.92, 0.018], ACIER, { b: 0, nature: 4, r: [-0.27, 0, 0] }); bloc(m, q(1.0), [0.25, 0.05, 0.05], C.lueur, { b: 0, nature: 4 }); rondin(m, q(1.02), q(1.2), 0.026, CUIR, { cotes: 5, bouts: C.lueur, nature: 4 }); }
    const s = [0.40, 0.70, z(0.70) + 0.11], n = [0, 0.28, 1]; disque(m, s, n, 0.27, 12, C.plancheSombre); disque(m, [s[0], s[1] + 0.006, s[2] + 0.02], n, 0.225, 12, C.guet); disque(m, [s[0], s[1] + 0.012, s[2] + 0.045], n, 0.07, 7, ACIER);
  } },

  tour_guet: { variantes: 1, ombre: [0.5, 5], lumieres: [['guet', 0, 7.72, 0, 1]], fab(m, C, v, rng) {      // quatre pieds, une plateforme couverte, une corbeille de feu tout en haut
    const H = 5.05, w = (y) => 1.12 - 0.032 * y, pied = (y) => [[w(y), w(y)], [w(y), -w(y)], [-w(y), -w(y)], [-w(y), w(y)]];
    for (let j = 0; j < 4; j++) {
      const [x0, z0] = pied(-0.4)[j], [x1, z1] = pied(6.5)[j]; rondin(m, [x0, -0.4, z0], [x1, 6.5, z1], 0.155, (t, an) => mel(fois(C.planche, 0.9 + 0.16 * sin(an * 2 + j)), C.mousseSombre, t < 0.5 && abs(sin(an)) > 0.4 ? 0 : 0), { cotes: 7, r2: 0.12 });
      caillou(m, [w(0) * [1, 1, -1, -1][j], 0.05, w(0) * [1, -1, -1, 1][j]], [0.36, 0.2, 0.34], C.pierre, rng, { detail: 0, clair: C.pierreClaire });
      // croix et traverses, un côté après l'autre
      for (const [y0, y1] of [[0.55, 2.55], [2.75, 4.75]]) for (const g of j === 0 ? [0] : [0, 1]) { const a = pied(g ? y1 : y0)[j], b = pied(g ? y0 : y1)[(j + 1) % 4]; rondin(m, [a[0], g ? y1 : y0, a[1]], [b[0], g ? y0 : y1, b[1]], 0.05, C.plancheSombre, { cotes: 5 }); }
      const a = pied(2.65)[j], b = pied(2.65)[(j + 1) % 4]; rondin(m, [a[0], 2.65, a[1]], [b[0], 2.65, b[1]], 0.075, C.planche, { cotes: 5 });
    }
    // la plateforme : poutres, planches claires, garde-corps de planches debout
    for (const g of [1, -1]) { rondin(m, [-1.62, H - 0.17, g * 0.86], [1.62, H - 0.17, g * 0.86], 0.1, C.plancheSombre, { cotes: 6, bouts: C.bois }); }
    for (let k = 0; k < 8; k++) bloc(m, [-1.33 + k * 0.38, H, 0], [0.365, 0.08, 2.95], bois(C, k), { b: 0 });
    for (let j = 0; j < 4; j++) {
      const c = [1, 0, -1, 0][j], s = [0, 1, 0, -1][j], q = (u, e, y) => [c * u + s * e, y, -s * u + c * e], r = [0, j * PI / 2, 0];       // q : le long du côté, vers dehors, en haut
      for (let k = 0; k < 7; k++) { const u = -1.29 + k * 0.43; if (j === 0 && k > 1 && k < 5) continue; bloc(m, q(u, 1.44, H + 0.42), [0.36, 0.82 + 0.05 * (k % 2), 0.05], bois(C, k + j * 3), { b: 0, r }); }
      for (const g of j ? [0] : [-1, 1]) bloc(m, q(g * 1.02, 1.47, H + 0.62), [j ? 3.0 : 0.95, 0.09, 0.07], C.bois, { b: 0, r });
    }
    // le toit : quatre pans de bardeaux, trois rangs qui se recouvrent, un bord clair
    for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) {
      const c = [1, 0, -1, 0][j], s = [0, 1, 0, -1][j], q = (u, e, y) => [c * u + s * e, y, -s * u + c * e], y = (e) => 7.42 - e * 0.60, e0 = 1.82 - k * 0.56, e1 = max(0.1, e0 - 0.64), n = 5 - k;
      for (let i = 0; i < n; i++) { const a = (i / n) * 2 - 1, b = ((i + 1) / n) * 2 - 1, d = 0.05 * k + 0.02 * (i % 2); plan(m, [q(a * e0, e0, y(e0) + d), q(b * e0, e0, y(e0) + d), q(b * e1, e1, y(e1) + d), q(a * e1, e1, y(e1) + d)], [0, 5, 0], (p) => fois(mel(C.guet, C.plancheSombre, 0.18 + 0.22 * ((i * 3 + k + j) % 3)), p[1] < y(e0) + d + 0.02 ? 0.82 : 1.12), 1, (p) => [(p[0] * c + p[2] * -s) * 0.6 + i * 0.3, p[1] * 0.5]); }
    }
    // la corbeille : un mât, des lames de fer, des braises
    rondin(m, [0, 7.0, 0], [0, 7.5, 0], 0.09, C.plancheSombre, { cotes: 6 }); tour(m, 0, 0, [[0.05, 7.42, C.fer], [0.26, 7.56, C.fer], [0.36, 7.84, fois(C.fer, 1.4)], [0.31, 7.83, C.fer], [0.24, 7.66, NOIR]], 8, { plat: true });
    for (let k = 0; k < 7; k++) { const a = k * 2.4, d = 0.06 + 0.022 * k; caillou(m, [cos(a) * d, 7.76, sin(a) * d], [0.1, 0.08, 0.1], mel(teinte(0xff5a1e), teinte(0xffc24a), rng.next()), rng, { detail: 0, nature: 5 }); }
    // l'échelle, sous la trappe de devant
    for (const g of [1, -1]) rondin(m, [g * 0.24, -0.1, 0.62], [g * 0.22, H + 0.75, 1.36], 0.042, C.bois, { cotes: 4 }); for (let k = 0; k < 11; k++) { const y = 0.28 + k * 0.48, z = 0.62 + (y + 0.1) * 0.1254; rondin(m, [-0.26, y, z], [0.26, y, z], 0.03, C.bois, { cotes: 3 }); }
    tour(m, -0.35, -0.4, [[0.3, 0, C.plancheSombre], [0.36, 0.4, C.planche], [0.3, 0.8, C.plancheSombre], [0, 0.8, C.bois]], 9, { nature: 1 });      // un tonneau de sable, au pied
  } },

  rempart: { variantes: 3, ombre: [0.5, 2.6], etire: 1.3, fab(m, C, v, rng) {      // devant (+z) : le bois brut ; derrière : le chemin de ronde
    for (let k = 0; k < 7; k++) {
      const x = -1.41 + k * 0.47, h = (k + v) % 3 === 2 ? 2.62 : 3.22 + rng.range(-0.05, 0.08), r = rng.range(0.245, 0.27), c = fois(mel(C.ecorceClaire, C.planche, rng.range(0.35, 0.9)), rng.range(0.86, 1.08));
      rondin(m, [x, -0.5, rng.range(-0.03, 0.03)], [x + rng.range(-0.02, 0.02), h, 0], r, (t, an) => (t < 0.5 ? mel(fois(c, 0.62), C.mousseSombre, 0.45) : fois(c, 0.96 + 0.16 * sin(an * 2 + k))), { cotes: 8, r2: r * 0.95 });
      disque(m, [x, h, 0], [0, 1, 0], r * 0.95, 8, fois(mel(C.bois, C.boisCerne, rng.range(0, 0.4)), 1.08));
    }
    for (const y of [0.85, 2.2]) rondin(m, [-1.66, y, 0.27], [1.66, y, 0.27], 0.085, C.plancheSombre, { cotes: 5 });
    for (const x of [-0.94, 0.47]) for (const y of [0.85, 2.2]) bloc(m, [x, y, 0.31], [0.1, 0.3, 0.13], C.fer, { b: 0, nature: 4 });
    ronde(m, C, v);
  } },

  rempart_pierre: { variantes: 3, ombre: [0.5, 2.6], etire: 1.3, fab(m, C, v, rng) {      // un cœur sombre (les joints), et des pierres qui n'ont que leurs deux faces : le reste ne se voit jamais
    const clair = mel(C.pierreClaire, teinte(0xd8d2c0), 0.45), hr = 0.44, X = 1.66, i0 = m.i.length;
    bloc(m, [0, 0.99, 0], [X * 2 + 0.14, 3.22, 0.5], mel(C.pierreSombre, C.pierre, 0.25), { b: 0, nature: 3 });      // il dépasse un peu dans le mur d'à côté
    for (let k = 0; k < 6; k++) for (let x = -X - (k % 2 ? 0.34 : 0) - 0.12 * v; x < X - 0.02;) {
      const w = rng.range(0.70, 1.06), a = max(x, -X), b = x + w > X - 0.3 ? X : x + w; x = b === X ? X : x + w; if (b - a < 0.16) continue;
      const y0 = k * hr - (k ? 0.03 : 0.4), y1 = (k + 1) * hr - 0.05, e = (k ? 0.29 : 0.35) + rng.range(0, 0.03), col = fois(mel(mel(C.pierre, clair, rng.range(0.25, 0.95)), C.mousseSombre, k ? 0.02 : 0.4), rng.range(0.86, 1.08));
      for (const g of [1, -1]) plan(m, [[a + 0.012, y0, g * (e + 0.015)], [b - 0.012, y0, g * (e + 0.015)], [b - 0.012, y1, g * e], [a + 0.012, y1, g * e]], [0, 0, -g * 9], (q) => fois(col, q[1] === y1 ? 1.06 : 0.92), 3);
    }
    bloc(m, [0, 2.59, 0], [X * 2, 0.06, 0.62], fois(clair, 0.92), { b: 0, nature: 3 });
    for (let k = 0; k < 3; k++) { const x = -1.1 + k * 1.1; bloc(m, [x, 2.87, 0.06], [0.66, 0.56, 0.46], fois(clair, rng.range(0.84, 0.98)), { b: 0, nature: 3 }); bloc(m, [x, 3.2, 0.06], [0.76, 0.1, 0.56], fois(clair, 1.12), { b: 0, nature: 3 }); }
    rase(m, i0, -0.62, 2.60, 2.56, 2.59, 3.15);
    ronde(m, C, v);
  } },

  porte_rempart: { variantes: 1, ombre: [0.5, 3], etire: 2.15, fab(m, C, v, rng) {      // on passe dessous : 3,4 m entre les montants, 3,3 m sous le linteau
    for (const g of [1, -1]) {
      bloc(m, [g * 2.12, 1.75, 0], [0.62, 4.5, 0.74], mel(C.planche, C.ecorceClaire, 0.4), { b: 0.05 }); rondin(m, [g * 2.56, -0.5, 0], [g * 2.56, 3.2, 0], 0.26, (t, an) => fois(t < 0.5 ? mel(C.ecorce, C.mousseSombre, 0.4) : C.ecorceClaire, 0.96 + 0.14 * sin(an * 2)), { cotes: 8, bouts: C.bois });
      for (const y of [0.7, 2.6]) bloc(m, [g * 2.12, y, 0], [0.68, 0.16, 0.8], C.fer, { b: 0, nature: 4 });
      bloc(m, [g * 2.12, 0.05, 0], [0.86, 0.5, 1.0], mel(C.pierreSombre, C.pierre, 0.6), { b: 0, nature: 3 });
      rondin(m, [g * 1.86, 2.72, 0], [g * 1.05, 3.42, 0], 0.085, C.plancheSombre, { cotes: 5 });
      // le battant, ouvert en grand vers le dehors, presque à plat contre le mur (les ronds de porte_rempart, dans zones.js, le suivent)
      const a = g * 1.42, dx = sin(a), dz = cos(a), q = (t, y) => [g * 1.86 + dx * t, y, 0.42 + dz * t];
      for (let k = 0; k < 4; k++) bloc(m, q(0.2 + k * 0.38, 1.56), [0.07, 2.9 + 0.08 * (k % 2), 0.37], bois(C, k * 2 + 1), { b: 0, r: [0, a, 0] });
      for (const y of [0.62, 2.5]) bloc(m, q(0.76, y), [0.12, 0.17, 1.52], C.fer, { b: 0, nature: 4, r: [0, a, 0] });
      rondin(m, q(0.1, 0.74), q(1.42, 2.38), 0.085, C.plancheSombre, { cotes: 4 });      // l'écharpe, d'un coin à l'autre du battant
    }
    for (const [y, z, l] of [[3.5, 0.2, 5.1], [3.5, -0.2, 5.1], [3.84, 0, 4.7]]) bloc(m, [0, y, z], [l, 0.36, 0.36], mel(C.planche, C.plancheSombre, z ? 0.35 : 0), { b: 0 });
    // son petit toit rouge, et la flamme du Guet des deux côtés
    for (const g of [1, -1]) for (let k = 0; k < 7; k++) { const x = -2.31 + k * 0.77; plan(m, [[x - 0.385, 4.42 + 0.01 * (k % 2), 0], [x + 0.385, 4.42 + 0.01 * (k % 2), 0], [x + 0.385, 4.02, g * 0.74], [x - 0.385, 4.02, g * 0.74]], [0, 0, 0], (q) => fois(mel(C.guet, C.plancheSombre, 0.18 + 0.2 * ((k * 2 + (g > 0)) % 3)), abs(q[2]) > 0.5 ? 0.85 : 1.1), 1, (q) => [q[0] * 0.6, q[2] * 0.5]); }
    rondin(m, [-2.78, 4.44, 0], [2.78, 4.44, 0], 0.07, C.plancheSombre, { cotes: 5, bouts: C.bois });
    for (const z of [0.42, -0.42]) embleme(m, 0, 3.66, z, 0.62, C.lueur);
  } },

  piquet: { variantes: 1, petit: true, fab(m, C) {                        // « ici, on va bâtir »
    for (const [x, h, p] of [[-0.74, 0.7, 0.05], [0.74, 0.66, -0.06]]) { rondin(m, [x, -0.15, 0], [x + p, h, 0.02], 0.05, C.bois, { cotes: 5, bouts: C.toile }); tour(m, x + p * 0.75, 0.015, [[0.055, h - 0.17, C.toile], [0.07, h - 0.13, C.toile], [0.055, h - 0.09, C.toile]], 5); }
    corde(m, C, [-0.70, 0.55, 0.015], [0.70, 0.52, 0.015], 0.09, 0.02);
    surface(m, 1, 3, (u, t) => [0.02 + 0.24 * (u - 0.5) * (1 - 0.3 * t), 0.445 - 0.27 * t, 0.03 + 0.05 * sin(t * 4 + u)], (u, t) => fois(C.guet, 1.15 - 0.2 * t), { sway: (u, t) => t });
    for (let k = 0; k < 5; k++) bloc(m, [-0.6 + k * 0.3, 0.02, 0.16 + 0.03 * (k % 2)], [0.2, 0.02, 0.07], C.toile, { b: 0, nature: 4, r: [0, 0.2 * (k - 2), 0] });      // le tracé, à la craie
  } },

  chandelles: { variantes: 2, petit: true, ombre: [0.34, 0.4], lumieres: [['chandelle', 0, 0.62, 0, 1]], fab(m, C, v, rng) {
    caillou(m, [0, 0.08, 0], [0.40, 0.16, 0.36], fois(C.pierreSombre, 0.8), rng, { detail: 1, clair: C.pierreSombre }); const cire = teinte(0xd9b67c);
    [[0, 0, 0.62, 0.075], [0.17, 0.09, 0.45, 0.06], [-0.16, 0.12, 0.5, 0.062], [0.08, -0.17, 0.4, 0.055], [-0.14, -0.12, 0.34, 0.06], [0.28, -0.08, 0.26, 0.05]].forEach(([x, z, h, r], k) => {
      if (v && k === 3) return;
      tour(m, x, z, [[r * 1.4, 0.12, fois(cire, 0.72)], [r, h - 0.05, cire], [r * 0.8, h, fois(cire, 1.3)], [0, h - 0.015, mel(cire, C.feu, 0.5)]], 6);
      tour(m, x, z, [[0, h + 0.005, C.feu], [0.026, h + 0.045, C.lueur], [0, h + 0.13, teinte(0xfff0b0)]], 4, { nature: 5 });
    });
  } },

  chapelet: { variantes: 1, petit: true, ombre: [0.14, 1.6], etire: 0.5, fab(m, C) {      // des saucisses en guirlande
    for (const g of [1, -1]) { rondin(m, [g * 0.6, -0.15, 0], [g * 0.52, 1.9, 0], 0.045, C.planche, { cotes: 5, bouts: C.bois }); rondin(m, [g * 0.55, 1.5, 0], [g * 0.28, 1.8, 0], 0.026, C.plancheSombre, { cotes: 4 }); }
    rondin(m, [-0.68, 1.8, 0], [0.68, 1.8, 0], 0.04, C.plancheSombre, { cotes: 5, bouts: C.bois });
    const S = [teinte(0x9a4630), teinte(0xb8613c)];
    for (const [z, bas, n] of [[0.07, 0.62, 8], [-0.05, 0.36, 6]]) for (let k = 0; k < n; k++) {
      const p = (t) => { const u = t * 2 - 1; return [u * 0.46, 1.76 - bas * (1 - u * u) + 0.0, z]; }, a = p((k + 0.06) / n), b = p((k + 0.94) / n), c = p((k + 0.5) / n); m.tube([[...a, 0.012], [...mel(a, c, 0.4), 0.05], [...mel(c, b, 0.6), 0.05], [...b, 0.012]], 5, { couleur: (t, an) => fois(S[(k + (z > 0)) % 2], 0.9 + 0.35 * max(0, sin(an))), nature: 4, sway: () => 0.15 });
    }
  } },

  gamelle: { variantes: 1, petit: true, fab(m, C) {
    tour(m, 0, 0, [[0.13, 0, fois(C.boisCerne, 0.7)], [0.2, 0.04, C.boisCerne], [0.215, 0.12, C.bois], [0.175, 0.12, C.bois], [0.14, 0.06, C.plancheSombre]], 9, { nature: 1 }); disque(m, [0, 0.075, 0], [0, 1, 0], 0.155, 8, teinte(0x7c4a2c));
    const os = teinte(0xeee5cf); rondin(m, [-0.1, 0.1, 0.03], [0.11, 0.13, -0.04], 0.02, os, { cotes: 5, nature: 4 }); for (const g of [1, -1]) for (const s of [1, -1]) tour(m, g * 0.115 + s * 0.012, -g * 0.04 + s * 0.025, [[0, 0.085 + g * 0.015, os], [0.028, 0.115 + g * 0.015, os], [0, 0.145 + g * 0.015, os]], 5);
  } },

  bouteilles: { variantes: 1, ombre: [0.3, 1.2], etire: 0.4, lumieres: [['bouteilles', 0, 0.95, 0.12, 1]], fab(m, C, v, rng) {      // des fioles qui luisent bleu pâle
    for (const g of [1, -1]) bloc(m, [g * 0.66, 0.8, 0], [0.07, 1.66, 0.42], C.plancheSombre, { b: 0.012 }); bloc(m, [0, 0.8, -0.2], [1.3, 1.5, 0.03], fois(C.plancheSombre, 0.8), { b: 0 });
    for (const y of [0.18, 0.66, 1.14, 1.58]) bloc(m, [0, y, 0.0], [1.38, 0.05, 0.46], C.planche, { b: 0.01 });
    for (const [y, n] of [[0.205, 4], [0.685, 5], [1.165, 5], [1.605, 3]]) for (let k = 0; k < n; k++) {
      const x = -0.5 + (k + 0.5) * (1 / n) + rng.range(-0.03, 0.03), t = rng.range(0.75, 1.1), h = 0.32 * t, r = 0.075 * t, c = mel(teinte(0x4f9fd8), PALE, rng.next()), z = 0.05 + rng.range(-0.05, 0.05);
      tour(m, x, z, [[r * 0.8, y, fois(c, 0.7)], [r, y + h * 0.18, c], [r * 0.95, y + h * 0.55, fois(c, 1.1)], [r * 0.36, y + h * 0.75, c], [r * 0.4, y + h, fois(c, 0.8)]], 5, { nature: 5 }); tour(m, x, z, [[r * 0.4, y + h * 0.96, C.boisCerne], [r * 0.3, y + h * 1.15, C.bois]], 4);
    }
  } },

  insignes: { variantes: 1, petit: true, ombre: [0.26, 1.2], etire: 1.4, fab(m, C, v, rng) {      // ceux des gardes déchus, rapportés : six insignes tordus, cloués sur une planche penchée comme un pupitre, qu'on les voie d'en haut
    const cp = cos(0.5), sp = sin(0.5), P = (x, u, e) => [x, 1.12 + u * cp + e * sp, 0.05 - u * sp + e * cp], or = teinte(0xd9a441);
    for (const g of [1, -1]) { rondin(m, [g * 0.5, -0.2, -0.02], [g * 0.47, 1.3, -0.14], 0.065, C.planche, { cotes: 6, bouts: C.bois }); rondin(m, [g * 0.5, 0.0, -0.42], [g * 0.47, 0.95, -0.08], 0.04, C.plancheSombre, { cotes: 4 }); }
    for (let k = 0; k < 3; k++) bloc(m, P(0.02 * (k % 2), (k - 1) * 0.29, 0), [1.42 - 0.06 * (k % 2), 0.275, 0.05], mel(C.planche, C.bois, 0.2 + 0.25 * (k % 3)), { b: 0.012, r: [-0.5, 0, 0] });
    for (const u of [-0.45, 0.45]) bloc(m, P(0, u, 0.01), [1.5, 0.06, 0.08], C.plancheSombre, { b: 0, r: [-0.5, 0, 0] });
    // l'écu du Guet : un bord de fer, un cœur de laiton, la flamme ; chacun a sa bosse et penche à sa façon
    const ecu = [[-0.5, 0.5], [0, 0.56], [0.5, 0.5], [0.47, 0], [0.26, -0.36], [0, -0.58], [-0.26, -0.36], [-0.47, 0]], flamme = [[0, 0.36], [0.2, -0.02], [0, -0.32], [-0.2, -0.02]];
    [[-0.45, 0.2, 0.1], [0.01, 0.23, -0.08], [0.46, 0.19, 0.05], [-0.42, -0.21, -0.16], [0.04, -0.2, 0.28], [0.47, -0.22, -0.05]].forEach(([x, u, pen], k) => {
      const c = cos(pen), s = sin(pen), t = 0.3 * rng.range(0.94, 1.08), plie = k === 4 ? 0.05 : 0.015;
      const pt = (e) => ([a, b]) => P(x + (a * c - b * s) * t, u + (a * s + b * c) * t, 0.034 + e + plie * abs(a) * 2);
      for (const [l, taille, e, col] of [[ecu, 1, 0, fois(C.fer, 1.15)], [ecu, 0.78, 0.01, mel(or, C.boisCerne, k === 3 ? 0.45 : 0.1 * (k % 3))], [flamme, 1, 0.02, k === 3 ? C.fer : C.guet]]) plan(m, l.map(([a, b]) => pt(e)([a * taille, b * taille])), P(x, u, -1), (q) => fois(col, 0.92 + 0.5 * (q[1] - P(x, u, 0)[1]) / t), 6);      // 6 : la neige n'y tient pas, Éloi les essuie
      disque(m, P(x, u + 0.1 * t, 0.066), [0, sp, cp], 0.016, 5, C.fer, 0, 6);
    });
  } },

  relais: { variantes: 1, ombre: [0.14, 1.2], fab(m, C, v, rng) {         // un vieux poteau penché, un crochet vide
    for (let k = 0; k < 5; k++) { const a = k * 1.26; caillou(m, [cos(a) * 0.2, 0.03, sin(a) * 0.2], [0.16, 0.13, 0.15], C.pierre, rng, { detail: 0, clair: C.pierreClaire }); }
    m.tube([[0.04, -0.15, 0, 0.115], [0.01, 0.6, 0.01, 0.1], [-0.03, 1.44, 0, 0.092], [-0.035, 1.59, 0, 0.034]], 7, { couleur: (t, an) => mel(fois(C.planche, 0.92 + 0.2 * sin(an * 2 + t * 3)), C.mousse, t < 0.45 ? 0.4 : 0.05) });
    m.tube([[-0.07, 1.20, 0, 0.026], [0.14, 1.42, 0, 0.028], [CROC[0] - 0.04, 1.48, 0, 0.024], [CROC[0] + 0.05, 1.41, 0, 0.018]], 5, { couleur: () => C.fer, nature: 4 });
    for (const [y, x] of [[0.42, 0.018], [1.16, -0.02]]) tour(m, x, 0.0, [[0.103, y - 0.04, C.fer], [0.118, y, fois(C.fer, 1.3)], [0.103, y + 0.04, C.fer]], 7);
    bloc(m, [-0.01, 0.8, 0.105], [0.3, 0.23, 0.03], C.bois, { b: 0.008, r: [0, 0, 0.05] }); embleme(m, -0.01, 0.8, 0.127, 0.17, C.guet);
  } },
  /** La lanterne qu'on y accroche : assez grosse pour qu'on la reconnaisse vue du ciel, et sa lueur est par terre, autour du poteau. */
  relais_lanterne: { variantes: 1, eclot: [CROC[0], 1.0, 0], lumieres: [['relais', CROC[0], CROC[1] - 0.56, 0, 1], ['flaque', CROC[0], 0.06, 0, 1]], fab(m, C) { petiteLanterne(m, C, CROC[0], CROC[1], 0, 1.9, 0.86); } },
};

/** Le chemin de ronde, le même derrière le bois et la pierre : des planches claires sur des consoles. Vu de haut, c'est lui qui dessine l'enceinte. */
/** Retire, depuis le triangle i0, les faces à plat à l'une de ces hauteurs : une autre pièce les cache. */
function rase(m, i0, ...ys) {
  const l = m.i.slice(i0); m.i.length = i0;
  for (let k = 0; k < l.length; k += 3) if (!ys.some((y) => [0, 1, 2].every((n) => abs(m.p[l[k + n] * 3 + 1] - y) < 1e-3))) m.i.push(l[k], l[k + 1], l[k + 2]);
}
function ronde(m, C, v) {
  const i0 = m.i.length;
  for (const [z, k] of [[-0.40, 0], [-0.65, 1], [-0.90, 2]]) bloc(m, [0, 2.02, z], [3.34, 0.07, 0.235], fois(mel(C.bois, C.planche, 0.25 + 0.25 * ((k + v) % 3)), 1.02), { b: 0 });
  rase(m, i0, 1.985);
  for (const x of [-1.15, 1.15]) { rondin(m, [x, -0.3, -0.86], [x, 1.98, -0.86], 0.08, C.planche, { cotes: 4 }); rondin(m, [x, 1.1, -0.28], [x, 1.94, -0.8], 0.05, C.plancheSombre, { cotes: 4 }); }
}
