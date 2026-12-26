// Les accessoires posés par les règles (map.props) : tentes, feux, palissades, ruines, tombes, huttes, cristaux…
// Chaque modèle est bâti une fois, à la taille 1, avec les dimensions de ACCESSOIRES (core/zones.js) ; l'avant regarde vers +z.
// Ce que les camps gagnent avec l'histoire est dessiné dans ouvrages.js, et mis en place par camp.js.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { champignon } from './pierres.js';
import { Pate, teinte, sin, cos, abs, min, max, hypot, PI, sqrt, exp, borne, doux, mel, fois } from './outils.js';
import { bloc, rondin, disque, surface, tour, caillou, roue, plan } from './menuiserie.js';
import { OUVRAGES, embleme, petiteLanterne } from './ouvrages.js';

export { embleme, petiteLanterne };

const NOIR = [0.012, 0.010, 0.012];

/** Rangs de pierres taillées, avec un haut cassé. hauteur(u) : 0 à 1 le long du mur. */
function mur(m, C, rng, l, p, h, haut, rangs = 6) {
  const hr = h / rangs;
  for (let k = 0; k < rangs; k++) {
    let x = -l / 2 + (k % 2 ? -0.2 : 0);
    while (x < l / 2 - 0.1) {
      const w = rng.range(0.55, 0.95), x0 = max(x, -l / 2), x1 = min(x + w, l / 2), c = (x0 + x1) / 2, top = haut((c + l / 2) / l) * h;
      x += w;
      if (x1 - x0 < 0.12 || (k + 0.6) * hr > top) continue;
      const seul = (k + 1.6) * hr > top, t = rng.range(0.82, 1.12), vert = rng.next() < 0.3 || k === 0;
      const col = fois(mel(mel(C.pierreSombre, C.pierre, 0.65), vert ? C.mousseSombre : C.pierreClaire, vert ? 0.3 : 0.25), t);
      bloc(m, [c, (k + 0.5) * hr - 0.06, rng.range(-0.04, 0.04)], [x1 - x0 - 0.02, hr - 0.02, p * rng.range(0.9, 1.08)], seul ? mel(col, C.mousse, 0.25) : col, { b: seul ? 0.05 : 0, nature: 3, r: seul ? [rng.range(-0.05, 0.05), rng.range(-0.08, 0.08), rng.range(-0.05, 0.05)] : [0, 0, 0] });
    }
  }
}

/** Frange de chaume ou de roseaux : une rangée de brins épais au bord d'un toit. */
function frange(m, a, b, n, long, vers, col, rng) {
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1.15) / n, L = long * rng.range(0.65, 1.2), c = fois(col, rng.range(0.78, 1.18));
    const p = (t, e) => [a[0] + (b[0] - a[0]) * t + vers[0] * e, a[1] + (b[1] - a[1]) * t + vers[1] * e, a[2] + (b[2] - a[2]) * t + vers[2] * e];
    const q = [p(t0, 0), p(t1, 0), p((t0 + t1) / 2 + rng.range(-0.3, 0.3) / n, L)], nn = [vers[0] * 0.6, 0.75, vers[2] * 0.6];
    m.tri(...q.map((o, j) => m.sommet(...o, ...nn, j === 2 ? fois(c, 0.72) : c, 0.03, o[0] * 0.8 + o[2] * 0.8, L * (j === 2 ? 0.4 : 0), 1)));
  }
}

/** Toit à deux pentes en chaume : long selon z, faîte à la hauteur y1, bords à y0, demi-largeur l. */
function toit(m, C, rng, y0, y1, l, z0, z1, { rangs = 3, col = C.chaume, ech = 1 } = {}) {
  for (const g of [1, -1]) {
    surface(m, 6, 4, (u, v) => { const z = z0 + (z1 - z0) * u, s = v; return [g * l * s, y1 + (y0 - y1) * (s * 0.86 + s * s * 0.14) + 0.05 * sin(u * 9 + s * 5) - 0.12 * sin(u * PI) * (1 - s), z]; },
      (u, v) => fois(mel(col, C.plancheSombre, 0.12 + 0.35 * v), 0.92 + 0.14 * sin(u * 23 + v * 7)), { nature: 1, uv: (u, v) => [u * 3, v * 0.9] });
    for (let k = 1; k <= rangs; k++) {
      const s = k / rangs, y = y1 + (y0 - y1) * (s * 0.86 + s * s * 0.14) + 0.07;
      frange(m, [g * l * (s - 0.06), y + 0.05, z0 - 0.06], [g * l * (s - 0.06), y + 0.05, z1 + 0.06], Math.round((z1 - z0) * 9 / ech), 0.36 * ech, [g * 0.72, -0.7, 0], mel(col, C.plancheSombre, 0.1 + 0.12 * (k % 2)), rng);
    }
  }
  // pignons : la tranche épaisse du toit
  for (const z of [z0, z1]) for (const g of [1, -1]) {
    const e = 0.22 * ech, d = z === z0 ? -0.05 : 0.05;
    plan(m, [[0, y1 + 0.02, z + d], [g * l, y0 + 0.02, z + d], [g * l, y0 - e, z + d], [0, y1 - e, z + d]], [0, (y0 + y1) / 2 - 0.2, (z0 + z1) / 2], fois(col, 0.6), 1);
  }
  rondin(m, [0, y1 + 0.03, z0 - 0.2], [0, y1 + 0.03, z1 + 0.2], 0.09 * ech, C.plancheSombre, { cotes: 6, bouts: C.bois });
  for (let z = z0 + 0.25; z < z1; z += 0.7) for (const g of [1, -1]) rondin(m, [g * 0.32 * ech, y1 - 0.22 * ech, z - 0.06], [-g * 0.18 * ech, y1 + 0.26 * ech, z + 0.06], 0.035 * ech, C.plancheSombre, { cotes: 4 });
}

/** Fenêtre éclairée : quatre carreaux qui brillent, un cadre. */
function fenetre(m, C, c, l, h, face) {
  const [nx, nz] = face, t = [nz, -nx], at = (u, v, e) => [c[0] + t[0] * u + nx * e, c[1] + v, c[2] + t[1] * u + nz * e];
  plan(m, [at(-l / 2, -h / 2, 0.03), at(l / 2, -h / 2, 0.03), at(l / 2, h / 2, 0.03), at(-l / 2, h / 2, 0.03)], at(0, 0, -1), (q) => mel(C.feu, C.lueur, borne((q[1] - c[1]) / h + 0.6, 0, 1)), 5);
  const ry = Math.atan2(nx, nz);
  for (const g of [-1, 1]) { bloc(m, at(g * l / 2, 0, 0.05), [0.09, h + 0.16, 0.1], C.plancheSombre, { b: 0, r: [0, ry, 0] }); bloc(m, at(0, g * h / 2, 0.05), [l + 0.12, 0.09, 0.11], C.plancheSombre, { b: 0, r: [0, ry, 0] }); }
  bloc(m, at(0, 0, 0.05), [0.045, h, 0.06], C.plancheSombre, { b: 0, r: [0, ry, 0] }); bloc(m, at(0, 0, 0.05), [l, 0.045, 0.06], C.plancheSombre, { b: 0, r: [0, ry, 0] });
}

/** Une cage de pieux : cadres, barreaux, plancher, toit. ouverte : le côté −z n'a plus que ses deux montants. */
function barreaux(m, C, ouverte) {
  for (const y of [0.09, 1.55]) for (const g of [1, -1]) { rondin(m, [-0.64, y, g * 0.55], [0.64, y, g * 0.55], 0.06, C.planche, { cotes: 5, bouts: C.bois }); rondin(m, [g * 0.55, y + 0.06, -0.64], [g * 0.55, y + 0.06, 0.64], 0.06, C.plancheSombre, { cotes: 5, bouts: C.bois }); }
  for (let k = 0; k < 5; k++) for (const g of [1, -1]) {
    const t = -0.5 + k * 0.25; rondin(m, [g * 0.55, 0.1, t], [g * 0.55, 1.6, t + 0.02 * (k % 2)], 0.032, k % 2 ? C.plancheSombre : C.planche, { cotes: 4 });
    if (!ouverte || g > 0 || k % 4 === 0) rondin(m, [t, 0.1, g * 0.55], [t + 0.02 * (k % 2), 1.6, g * 0.55], 0.032, k % 2 ? C.planche : C.plancheSombre, { cotes: 4 });
  }
  for (let k = 0; k < 4; k++) bloc(m, [-0.42 + k * 0.28, 0.12, 0], [0.26, 0.04, 1.08], C.planche, { b: 0 });
  for (let k = 0; k < 4; k++) bloc(m, [-0.45 + k * 0.3, 1.66, 0], [0.24, 0.05, 1.2], C.plancheSombre, { b: 0.012, r: [0, 0.03 * k, 0] });
  tour(m, 0.35, 0.1, [[0.11, 0.15, C.toileOmbre], [0.14, 0.24, C.toile], [0.10, 0.22, C.toileOmbre]], 8, { plat: true });
}
/** Le cadenas de Mahaut : un bloc de fer et son anse. r : sa rotation. */
function cadenas(m, C, x, y, z, r = [0, 0, 0]) {
  bloc(m, [x, y, z], [0.15, 0.17, 0.08], fois(C.fer, 1.25), { b: 0.02, nature: 4, r });
  if (!r[0]) m.tube([[x - 0.05, y + 0.07, z, 0.014], [x - 0.045, y + 0.17, z, 0.014], [x + 0.045, y + 0.17, z, 0.014], [x + 0.05, y + 0.07, z, 0.014]], 4, { couleur: () => C.fer, nature: 4 });
}

/**
 * Table des modèles. variantes : nombre de versions. direct : le camp change l'un pour l'autre d'un coup, sans chantier (camp.js). petit : on ne le dessine plus au loin. ombre : [rayon, hauteur] de l'ombre peinte au sol.
 * lumieres : [genre, x, y, z, taille] à la taille 1 (voir GENRES dans feux.js).
 */
export const MODELES = {
  tente: { variantes: 2, ombre: [1.15, 1.5], fab(m, C, v, rng) {
    const toile = v ? mel(C.toile, C.guet, 0.16) : C.toile, H = 2, L = 1.45, W = 1.3, bande = v ? C.guet : mel(C.guet, C.toileOmbre, 0.3);
    for (const g of [1, -1]) surface(m, 8, 7, (u, t) => {              // deux pans qui pendent entre les mâts
      const z = -L + 2 * L * u, creux = sin(u * PI), pan = sin(t * PI);
      return [g * (0.04 + W * (t ** 1.12) - 0.10 * pan * (0.4 + creux)), H * (1 - t) + 0.03 - 0.16 * creux * (1 - t) - 0.05 * pan, z * (1 + 0.05 * t)];
    }, (u, t) => { const pli = 0.94 + 0.1 * sin(u * 25) * t, c = t > 0.80 ? bande : t > 0.72 ? mel(toile, C.toileOmbre, 0.6) : mel(toile, C.toileOmbre, 0.35 * t + 0.15 * (u < 0.08 || u > 0.92)); return fois(c, pli); }, { sway: (u, t) => 0.35 * sin(t * PI) * sin(u * PI) });
    // fond fermé, devant ouvert : deux rabats relevés
    surface(m, 6, 5, (u, t) => { const x = (u * 2 - 1) * W * (t ** 1.12); return [x, H * (1 - t) + 0.02, -L - 0.12 * sin(t * PI)]; }, (u, t) => mel(toile, C.toileOmbre, 0.45 + 0.2 * t));
    for (const g of [1, -1]) surface(m, 3, 6, (u, t) => [g * (W * (t ** 1.12) * (1 - 0.52 * u * doux(0.05, 0.6, t)) + 0.02), H * (1 - t) + 0.02, L + 0.05 + 0.34 * u * t], (u, t) => mel(toile, C.toileOmbre, 0.2 + 0.4 * u), { sway: (u, t) => 0.3 * u * t });
    plan(m, [[-W, 0.03, L - 0.1], [W, 0.03, L - 0.1], [W, 0.03, -L], [-W, 0.03, -L]], [0, -1, 0], fois(C.toileOmbre, 0.18), 6);
    plan(m, [[-W * 0.9, 0.02, -L + 0.5], [W * 0.9, 0.02, -L + 0.5], [0, H - 0.2, -L + 0.5]], [0, 0.5, -9], NOIR, 6);
    bloc(m, [0.35, 0.12, 0.2], [0.75, 0.16, 1.5], mel(C.guet, C.toileOmbre, 0.45), { b: 0.05, nature: 6 }); bloc(m, [0.35, 0.22, -0.4], [0.5, 0.14, 0.3], C.toile, { b: 0.05, nature: 6 });
    for (const z of [L + 0.03, -L - 0.03]) for (const g of [1, -1]) rondin(m, [g * 0.5 * W, 0, z * 1.02], [-g * 0.12, H + 0.32, z], 0.045, C.planche, { cotes: 5, r2: 0.03, bouts: C.bois });
    rondin(m, [0, H + 0.04, -L - 0.2], [0, H + 0.04, L + 0.2], 0.04, C.planche, { cotes: 5, bouts: C.bois });
    for (const z of [-1, 0, 1]) for (const g of [1, -1]) { const x = g * (W + 0.55); rondin(m, [g * W * 0.96, 0.16, z * L * 0.95], [x, 0.03, z * L * 1.1], 0.012, C.toile, { cotes: 3, nature: 4 }); rondin(m, [x + g * 0.06, 0.2, z * L * 1.1], [x - g * 0.02, -0.1, z * L * 1.1], 0.03, C.bois, { cotes: 4 }); }
  } },

  feu_camp: { variantes: 1, lumieres: [['feu', 0, 0.16, 0, 1]], fab(m, C, v, rng) {
    disque(m, [0, 0.025, 0], [0, 1, 0], 0.5, 12, [0.022, 0.018, 0.018], 0, 6);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * PI * 2 + rng.range(-0.1, 0.1), t = rng.range(0.85, 1.2); caillou(m, [cos(a) * 0.55, 0.06, sin(a) * 0.55], [0.17 * t, 0.13 * t, 0.15 * t], mel(C.pierreSombre, C.pierre, rng.next()), rng, { detail: 0, clair: C.pierreClaire, nature: 6 }); }
    for (let k = 0; k < 5; k++) { const a = k * 1.257 + 0.3; rondin(m, [cos(a) * 0.42, 0.04, sin(a) * 0.42], [-cos(a) * 0.05, 0.42, -sin(a) * 0.05], 0.062, (t) => mel(C.planche, NOIR, doux(0.25, 0.75, t)), { cotes: 6, r2: 0.05, bouts: C.bois }); }
    for (let k = 0; k < 7; k++) { const a = k * 2.4, d = 0.07 + 0.03 * k; caillou(m, [cos(a) * d, 0.05, sin(a) * d], [0.06, 0.045, 0.05], [0.10, 0.03, 0.02], rng, { detail: 0, nature: 6 }); }
  } },

  palissade: { variantes: 3, ombre: [0.35, 1.4], etire: 1.1, fab(m, C, v, rng) {
    for (let k = 0; k < 7; k++) {
      const x = -1.14 + k * 0.38, h = 2.0 + rng.range(-0.16, 0.2), l = rng.range(-0.04, 0.04), r = rng.range(0.165, 0.195), c = fois(mel(C.planche, C.plancheSombre, rng.range(0.1, 0.7)), rng.range(0.9, 1.1));
      rondin(m, [x, -0.3, rng.range(-0.03, 0.03)], [x + l, h, rng.range(-0.04, 0.04)], r, (t, an) => mel(fois(c, 0.9 + 0.14 * sin(an * 2 + k)), t > 0.95 ? C.bois : t < 0.1 ? C.mousseSombre : c, t > 0.95 ? 0.85 : t < 0.1 ? 0.7 : 0), { cotes: 7, pointe: 0.36 });
    }
    for (const [y, z] of [[0.62, -0.2], [1.42, -0.2]]) rondin(m, [-1.3, y + rng.range(-0.04, 0.04), z], [1.3, y + rng.range(-0.04, 0.04), z], 0.075, C.plancheSombre, { cotes: 6, bouts: C.bois });
    for (const x of [-0.76, 0.38]) for (const y of [0.62, 1.42]) tour(m, x, -0.03, [[0.215, y - 0.07, C.toileOmbre], [0.225, y, C.toile], [0.215, y + 0.07, C.toileOmbre]], 7);
  } },

  tonneau: { variantes: 2, petit: true, ombre: [0.36, 0.8], fab(m, C, v) {
    const c = (k) => (k % 2 ? C.planche : mel(C.planche, C.bois, 0.28)), R = (y) => 0.31 + 0.095 * sin((y / 1.0) * PI), ys = [0, 0.17, 0.5, 0.83, 1.0], N = 10;
    for (let j = 0; j < N; j++) for (let k = 0; k < 4; k++) {
      const a0 = (j / N) * PI * 2, a1 = ((j + 1) / N) * PI * 2, p = (a, y) => [cos(a) * R(y), y, sin(a) * R(y)];
      plan(m, [p(a0, ys[k]), p(a1, ys[k]), p(a1, ys[k + 1]), p(a0, ys[k + 1])], [0, 0.5, 0], fois(c(j), k === 0 ? 0.75 : 1), 1, (q) => [j * 0.37 + (q[0] + q[2]) * 0.3, q[1] * 0.35]);
    }
    for (const y of [0.13, 0.36, 0.67, 0.88]) tour(m, 0, 0, [[R(y) + 0.02, y - 0.03, C.fer], [R(y) + 0.022, y + 0.02, fois(C.fer, 1.35)], [R(y) + 0.004, y + 0.032, C.fer]], N, { plat: true });
    if (v) { disque(m, [0, 0.82, 0], [0, 1, 0], 0.32, N, [0.015, 0.017, 0.02]); } else { disque(m, [0, 0.95, 0], [0, 1, 0], 0.31, N, C.bois, 0, 1); bloc(m, [0, 0.965, 0], [0.56, 0.03, 0.12], C.planche, { b: 0.01, r: [0, 0.6, 0] }); }
    tour(m, 0, 0, [[0.315, 0.99, C.bois], [0.275, 0.99, C.bois], [0.275, v ? 0.82 : 0.95, C.plancheSombre]], N, { plat: true, nature: 1 });
  } },

  caisse: { variantes: 2, petit: true, ombre: [0.42, 0.6], fab(m, C, v) {
    const L = 0.86, H = 0.78, e = 0.09;
    for (let k = 0; k < 4; k++) for (const g of [1, -1]) { const y = 0.11 + k * 0.187, c = fois(mel(C.planche, C.bois, ((k * 3 + g + 5) % 4) * 0.12), 0.92 + 0.05 * k); bloc(m, [0, y, g * (L / 2 - 0.04)], [L - 0.05, 0.175, 0.04], c, { b: 0 }); bloc(m, [g * (L / 2 - 0.04), y, 0], [0.04, 0.175, L - 0.05], c, { b: 0 }); }
    for (let k = 0; k < 4; k++) bloc(m, [-0.32 + k * 0.213, H - 0.03, 0], [0.2, 0.05, L], mel(C.planche, C.bois, 0.2 + 0.15 * (k % 2)), { b: 0.012, r: [0, v ? 0.03 * (k - 1) : 0, 0] });
    for (const x of [-1, 1]) for (const z of [-1, 1]) bloc(m, [x * (L / 2 - 0.02), H / 2, z * (L / 2 - 0.02)], [e, H, e], C.plancheSombre, { b: 0.015 });
    for (const g of [1, -1]) { bloc(m, [0, 0.06, g * (L / 2)], [L, e, 0.06], C.plancheSombre, { b: 0 }); bloc(m, [g * L / 2, 0.06, 0], [0.06, e, L], C.plancheSombre, { b: 0 }); bloc(m, [0, H / 2, g * L / 2], [0.09, 0.98, 0.045], C.plancheSombre, { b: 0, r: [0, 0, 0.82] }); }
  } },

  charrette: { variantes: 1, ombre: [0.85, 0.9], fab(m, C, v, rng) {
    const y = 0.72, penche = 0.10;
    for (let k = 0; k < 5; k++) bloc(m, [-0.5 + k * 0.25, y, -0.25], [0.235, 0.05, 2.1], mel(C.planche, C.bois, rng.range(0, 0.35)), { b: 0.01, r: [penche, 0, 0] });
    for (const g of [1, -1]) {
      for (const h of [0.22, 0.44]) bloc(m, [g * 0.64, y + h, -0.25], [0.045, 0.16, 2.05], mel(C.planche, C.plancheSombre, 0.2 + rng.next() * 0.3), { b: 0.012, r: [penche, 0, 0] });
      for (const z of [-1.15, -0.25, 0.66]) bloc(m, [g * 0.67, y + 0.26 + (-0.25 - z) * -penche * 0, z], [0.06, 0.66, 0.07], C.plancheSombre, { b: 0.01, r: [penche, 0, 0] });
      roue(m, [g * 0.86, 0.56, -0.35], 0.56, C.planche, C.fer);
      rondin(m, [g * 0.5, y - 0.12, 0.5], [g * 0.36, 0.16, 1.5], 0.045, C.plancheSombre, { cotes: 5, bouts: C.bois });
    }
    rondin(m, [-0.9, 0.56, -0.35], [0.9, 0.56, -0.35], 0.06, C.plancheSombre, { cotes: 6 });
    bloc(m, [0, y + 0.42, -1.27], [1.25, 0.55, 0.05], C.planche, { b: 0.012, r: [penche, 0, 0] });
    for (const [x, z, t] of [[-0.25, -0.75, 1], [0.28, -0.55, 0.85], [0.02, 0.05, 0.9]]) m.masse({ c: [x, y + 0.24, z], r: [0.27 * t, 0.24 * t, 0.26 * t], detail: 1, bosses: 6, relief: 0.2, graine: 40 + Math.round(x * 9), couleur: (a, b, c, nx, ny) => mel(C.toileOmbre, C.toile, 0.4 + 0.5 * ny), nature: 4, sway: 0 });
  } },

  banniere: { variantes: 1, ombre: [0.1, 2.6], fab(m, C) {
    rondin(m, [0, -0.2, 0], [0, 3.15, 0], 0.05, C.planche, { cotes: 6, r2: 0.036 });
    tour(m, 0, 0, [[0.03, 3.13, C.lueur], [0.07, 3.2, C.lueur], [0.0, 3.36, fois(C.lueur, 1.2)]], 5, { plat: true });
    rondin(m, [-0.46, 2.92, 0.03], [0.46, 2.92, 0.03], 0.028, C.plancheSombre, { cotes: 5, bouts: C.bois });
    const f = (u, t) => { const x = (u - 0.5) * 0.82 * (1 - 0.06 * t), y = 2.90 - 1.62 * t * (1 + (t > 0.9 ? 0.16 * abs(u * 2 - 1) - 0.12 : 0)); return [x, y, 0.05 + 0.07 * sin(t * 5 + u * 2.4) * t]; };
    surface(m, 6, 9, f, (u, t) => fois(abs(u - 0.5) > 0.40 || t > 0.93 ? C.toile : C.guet, 0.9 + 0.16 * sin(u * 7 + t * 5)), { sway: (u, t) => 1.5 * t * t });
    embleme(m, 0, 2.24, 0.075, 0.44, C.toile, 0.28);
  } },

  pierre_levee: { variantes: 3, ombre: [0.5, 2.0], fab(m, C, v, rng) {
    const N = 9, ys = [-0.3, 0.05, 0.6, 1.2, 1.8, 2.3, 2.6], lean = [0.12, -0.2, 0.05][v], rayons = [1.16, 1.1, 1.0, 0.94, 0.84, 0.62, 0.1], dec = Array.from({ length: N }, () => rng.range(0.84, 1.12));
    const pt = (k, j) => { const a = (j / N) * PI * 2, r = rayons[k] * dec[j % N] * (1 + 0.05 * sin(k * 2.3 + j * 1.7)); return [cos(a) * r * 0.55 + lean * (ys[k] / 2.6), ys[k] + (k > 4 ? 0.22 * cos(a + v) : 0), sin(a) * r * 0.33]; };
    for (let k = 0; k < ys.length - 1; k++) for (let j = 0; j < N; j++) plan(m, [pt(k, j), pt(k, j + 1), pt(k + 1, j + 1), pt(k + 1, j)], [0, (ys[k] + ys[k + 1]) / 2, 0], (q, ny) => {
      const c = mel(C.pierreSombre, mel(C.pierre, C.pierreClaire, 0.35 + 0.4 * ny), 0.45 + 0.55 * doux(0, 1.4, q[1])); return mel(c, C.mousse, 0.75 * max(doux(0.55, 0.05, q[1] + 0.2 * sin(j)), doux(0.35, 0.8, ny)));
    }, 3, (q) => [q[0] * 0.45 + q[2] * 0.4, q[1] * 0.4]);
    // spirale gravée, presque effacée
    for (let k = 0; k < 15; k++) { const a = k * 0.62, r = 0.05 + k * 0.0125, x = cos(a) * r + lean * 0.6, y = 1.52 + sin(a) * r; bloc(m, [x, y, 0.315 - 0.02 * abs(x)], [0.05, 0.028, 0.03], fois(C.pierreSombre, 0.55), { b: 0, nature: 6, r: [0, 0, a + PI / 2] }); }
    for (let k = 0; k < 3; k++) { const a = rng.range(0, 6.28); caillou(m, [cos(a) * 0.72, 0.02, sin(a) * 0.5], [0.18, 0.12, 0.15], C.pierre, rng, { detail: 0, clair: C.pierreClaire }); }
  } },

  colonne: { variantes: 1, ombre: [0.42, 3.6], fab(m, C, v, rng) { fut(m, C, rng, 4); } },
  colonne_brisee: { variantes: 2, ombre: [0.42, 1.4], fab(m, C, v, rng) {
    fut(m, C, rng, v ? 1.25 : 1.7, true);
    const c = mel(C.pierre, C.pierreClaire, 0.4);                         // un tambour tombé à côté
    const a = v ? 0.5 : -0.7, x = v ? 0.95 : -0.85, z = 0.45, n = 10, dx = cos(a) * 0.32, dz = sin(a) * 0.32;
    m.tube([[x - dx, 0.28, z - dz, 0.36], [x + dx, 0.30, z + dz, 0.35]], n, { couleur: (t, an) => mel(fois(c, 0.85 + 0.2 * abs(sin(an * 5))), C.mousse, 0.6 * doux(0.4, 1, sin(an))), nature: 3 });
    disque(m, [x + dx, 0.30, z + dz], [dx, 0.02, dz], 0.35, n, fois(c, 0.95), 0, 3); disque(m, [x - dx, 0.28, z - dz], [-dx, 0, -dz], 0.36, n, fois(c, 0.8), 0, 3);
  } },

  mur_ruine: { variantes: 3, ombre: [0.4, 1.8], etire: 1.5, fab(m, C, v, rng) {
    const f = [(u) => 1 - 0.62 * doux(0.35, 0.95, u) - 0.1 * sin(u * 9), (u) => 0.45 + 0.55 * doux(0.2, 0.62, u) - 0.12 * sin(u * 11), (u) => 0.62 + 0.3 * abs(sin(u * 5 + 0.6))][v];
    mur(m, C, rng, 3.4, 0.6, 2.4, f);
    if (v === 1) bloc(m, [0.75, 1.32, 0], [0.5, 0.62, 0.72], NOIR, { b: 0, nature: 6 });          // meurtrière
    for (let k = 0; k < 4; k++) { const x = rng.range(-1.5, 1.5), g = k % 2 ? 1 : -1; caillou(m, [x, 0.06, g * rng.range(0.5, 0.85)], [0.2, 0.15, 0.17], C.pierre, rng, { detail: 0, clair: C.pierreClaire }); }
  } },

  arche: { variantes: 1, ombre: [0.5, 3.4], etire: 2, fab(m, C, v, rng) {
    const pierre = () => fois(mel(C.pierre, C.pierreClaire, rng.range(0, 0.7)), rng.range(0.86, 1.08));
    for (const g of [1, -1]) {
      bloc(m, [g * 2, 0.12, 0], [1.05, 0.5, 1.0], mel(C.pierreSombre, C.mousse, 0.35), { b: 0.06, nature: 3 });
      for (let k = 0; k < 4; k++) bloc(m, [g * 2 + rng.range(-0.02, 0.02), 0.62 + k * 0.52, 0], [0.8 + (k % 2) * 0.07, 0.5, 0.78], mel(pierre(), C.mousse, k ? 0.06 : 0.3), { b: 0.045, nature: 3, r: [0, rng.range(-0.04, 0.04), 0] });
      bloc(m, [g * 2, 2.55, 0], [1.02, 0.18, 0.95], mel(pierre(), C.mousse, 0.3), { b: 0.04, nature: 3 });
    }
    for (let k = 0; k < 9; k++) {                          // voussoirs, la clef un peu plus haute, gravée d'une flamme
      const a0 = (k / 9) * PI, a1 = ((k + 1) / 9) * PI, clef = k === 4 ? 0.16 : 0, R0 = 1.58, R1 = 2.32 + clef, z = 0.36 + (k === 4 ? 0.06 : 0), e = 0.012, p = (a, r, g) => [cos(a) * r * 1.0, 2.62 + sin(a) * r * 0.80, g * z];
      const cen = p((a0 + a1) / 2, (R0 + R1) / 2, 0), c = mel(pierre(), C.mousse, k > 2 && k < 6 ? 0.22 : 0.1), P = [p(a0 + e, R0, 1), p(a1 - e, R0, 1), p(a1 - e, R1, 1), p(a0 + e, R1, 1), p(a0 + e, R0, -1), p(a1 - e, R0, -1), p(a1 - e, R1, -1), p(a0 + e, R1, -1)];
      for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) plan(m, f.map((q) => P[q]), cen, (q, ny) => mel(c, C.mousse, 0.6 * doux(0.5, 0.95, ny)), 3, (q) => [q[0] * 0.4 + q[2] * 0.3, q[1] * 0.4]);
    }
    embleme(m, 0, 4.24, 0.43, 0.4, C.lueur); embleme(m, 0, 4.24, -0.43, 0.4, C.lueur);
    // lierre ou glace qui pend
    for (let k = 0; k < 9; k++) { const x = rng.range(-1.9, 1.9), y = 2.62 + 0.8 * sqrt(max(0, 1 - (x / 2.3) ** 2)) * 2.25, L = rng.range(0.35, 1.1), z = (k % 2 ? 1 : -1) * 0.44, c = mel(C.mousseSombre, C.mousse, rng.next()); plan(m, [[x - 0.1, y, z], [x + 0.1, y, z], [x + 0.02, y - L, z * 1.05]], [x, y - 0.3, 0], (q) => fois(c, q[1] < y - 0.1 ? 1.2 : 0.8), 0, null, 0.3); }
  } },

  barque: { variantes: 2, petit: true, ombre: [0.62, 0.12], etire: 1.1, fab(m, C, v) {
    const L = 1.5, demi = (t) => 0.56 * (1 - abs(t) ** 2.6) ** 0.7 * (t > 0 ? 1 : 0.96) + 0.015, fond = (t) => 0.02 + 0.30 * abs(t) ** 3, bord = (t) => 0.56 + 0.26 * t * t;
    const P = (e) => (u, w) => { const t = u * 2 - 1, a = (w * 2 - 1), s = abs(a) ** 0.72 * Math.sign(a), k = abs(a); return [s * (demi(t) - e * 0.9), fond(t) + e + (bord(t) - fond(t) - e) * k ** 1.7, t * (L - e)]; };
    surface(m, 12, 8, P(0), (u, w) => fois(mel(C.plancheSombre, C.planche, 0.35 + 0.65 * abs(w * 2 - 1)), 0.9 + 0.16 * (Math.round(abs(w * 2 - 1) * 5) % 2)), { nature: 1, uv: (u, w) => [w * 2, u * 1.2] });
    surface(m, 12, 8, P(0.05), (u, w) => fois(mel(C.plancheSombre, C.bois, 0.25 + 0.4 * abs(w * 2 - 1)), 0.8), { nature: 1, uv: (u, w) => [w * 2.3, u * 1.2] });
    for (const g of [1, -1]) for (let k = 0; k < 10; k++) { const t0 = k / 5 - 1, t1 = (k + 1) / 5 - 1; rondin(m, [g * demi(t0), bord(t0), t0 * L], [g * demi(t1), bord(t1), t1 * L], 0.04, C.bois, { cotes: 4 }); }
    for (const z of [-0.65, 0.35]) bloc(m, [0, 0.36, z], [0.98, 0.05, 0.24], C.planche, { b: 0.012 });
    if (v) { bloc(m, [0.12, 0.18, 0.9], [0.4, 0.2, 0.3], C.toileOmbre, { b: 0.05, nature: 4 }); } else rondin(m, [-0.1, 0.42, -1.1], [0.5, 0.72, 1.4], 0.024, C.bois, { cotes: 4 });
    rondin(m, [0.3, 0.60, -0.9], [-0.35, 0.55, 1.2], 0.022, C.bois, { cotes: 4 }); bloc(m, [-0.42, 0.55, 1.42], [0.14, 0.02, 0.42], C.bois, { b: 0, r: [0.02, -0.3, 0] });
  } },

  hutte: { variantes: 2, ombre: [2.0, 2.4], lumieres: [['fenetre', 0.95, 1.45, 2.05, 1]], fab(m, C, v, rng, T) {
    const pil = T.id === 'marais', y0 = pil ? 0.62 : 0.16, H = y0 + 1.72, W = 1.62, L = 1.72, bois = (k) => fois(mel(C.planche, C.plancheSombre, 0.15 + 0.4 * ((k * 0.37) % 1)), 0.95 + 0.1 * (k % 2));
    if (pil) { for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) rondin(m, [x * 1.65, -0.9, z * 1.8], [x * 1.6, y0, z * 1.75], 0.11, C.plancheSombre, { cotes: 6 }); for (let k = 0; k < 10; k++) bloc(m, [-1.86 + k * 0.413, y0 - 0.03, 0.15], [0.39, 0.07, 4.4], bois(k), { b: 0.012 }); } else {
      bloc(m, [0, 0.02, 0], [W * 2 + 0.3, 0.42, L * 2 + 0.3], mel(C.pierreSombre, C.pierre, 0.6), { b: 0.07, nature: 3 });
      for (let k = 0; k < 9; k++) { const a = k * 0.7, x = cos(a) * 1.85, z = sin(a) * 1.95; if (z < 1.6) caillou(m, [borne(x, -1.8, 1.8), 0.1, borne(z, -1.9, 1.9)], [0.24, 0.2, 0.22], C.pierre, rng, { detail: 0, clair: C.pierreClaire }); }
    }
    // murs de rondins couchés, croisés aux angles
    const N = 8, r = (H - y0) / N / 2;
    for (let k = 0; k < N; k++) {
      const y = y0 + r + k * r * 2, c = bois(k * 3 + 1);
      for (const g of [1, -1]) { rondin(m, [g * W, y, -L - 0.2], [g * W, y, L + 0.2], r * 1.06, c, { cotes: 6, bouts: C.bois }); }
      rondin(m, [-W - 0.2, y + r * 0.5, -L], [W + 0.2, y + r * 0.5, -L], r * 1.06, c, { cotes: 6, bouts: C.bois });
      if (k < 6) { rondin(m, [-W - 0.2, y + r * 0.5, L], [-0.72, y + r * 0.5, L], r * 1.06, c, { cotes: 6, bouts: C.bois }); rondin(m, [0.08, y + r * 0.5, L], [W + 0.2, y + r * 0.5, L], r * 1.06, c, { cotes: 6, bouts: C.bois }); } else rondin(m, [-W - 0.2, y + r * 0.5, L], [W + 0.2, y + r * 0.5, L], r * 1.06, c, { cotes: 6, bouts: C.bois });
    }
    for (const z of [L, -L]) plan(m, [[-W, H, z], [W, H, z], [0, H + 1.35, z]], [0, H, 0], (q) => fois(C.plancheSombre, q[1] > H + 0.5 ? 0.7 : 1), 1);
    // porte entrouverte et marche, fenêtre éclairée
    plan(m, [[-0.7, y0, L - 0.04], [0.06, y0, L - 0.04], [0.06, y0 + 1.36, L - 0.04], [-0.7, y0 + 1.36, L - 0.04]], [0, 1, 0], mel(NOIR, C.feu, 0.16), 6);
    for (let k = 0; k < 3; k++) bloc(m, [-0.58 + k * 0.235, y0 + 0.68, L + 0.10 + k * 0.03], [0.225, 1.32, 0.055], mel(C.guet, C.plancheSombre, 0.35 + 0.1 * k), { b: 0.012, r: [0, -0.12, 0] });
    for (const x of [-0.76, 0.12]) bloc(m, [x, y0 + 0.72, L + 0.06], [0.12, 1.48, 0.16], C.plancheSombre, { b: 0.02 });
    bloc(m, [-0.32, y0 + 1.46, L + 0.06], [1.1, 0.13, 0.18], C.plancheSombre, { b: 0.02 });
    bloc(m, [-0.32, y0 * 0.45, L + 0.42], [1.0, y0 * 0.8, 0.45], pil ? C.planche : C.pierre, { b: 0.03, nature: pil ? 1 : 3 });
    fenetre(m, C, [0.95, y0 + 0.92, L + 0.12], 0.56, 0.56, [0, 1]); fenetre(m, C, [W + 0.12, y0 + 0.95, -0.2], 0.56, 0.52, [1, 0]);
    toit(m, C, rng, H - 0.30, H + 1.5, 2.28, -L - 0.42, L + 0.48);
    if (v) { petiteLanterne(m, C, -1.25, y0 + 1.62, L + 0.36); } else for (let k = 0; k < 3; k++) rondin(m, [1.85, 0.12 + k * 0.17, -0.9 + (k % 2) * 0.1], [1.85, 0.12 + k * 0.17, 0.3], 0.085, C.ecorce, { cotes: 5, bouts: C.bois });
    if (!pil) { for (let k = 0; k < 5; k++) bloc(m, [-0.95, H + 0.15 + k * 0.32, -0.9], [0.56 - k * 0.03, 0.33, 0.52 - k * 0.03], fois(C.pierre, 0.85 + 0.1 * (k % 2)), { b: 0.04, nature: 3, r: [0, k * 0.1, 0] }); disque(m, [-0.95, H + 1.61, -0.9], [0, 1, 0], 0.17, 6, NOIR, 0, 6); }
  } },

  panneau: { variantes: 2, petit: true, ombre: [0.12, 1.4], fab(m, C, v) {
    for (const x of v ? [0] : [-0.6, 0.6]) rondin(m, [x, -0.2, 0], [x, 1.86, 0], 0.07, C.planche, { cotes: 6, bouts: C.bois });
    if (v) { for (const [y, g, w] of [[1.52, 1, 0.95], [1.16, -1, 0.82]]) { bloc(m, [g * 0.14, y, 0.08], [w, 0.27, 0.05], C.bois, { b: 0.015, r: [0, 0, g * 0.05] }); plan(m, [[g * (0.14 + w / 2), y + 0.135, 0.09], [g * (0.14 + w / 2 + 0.17), y, 0.09], [g * (0.14 + w / 2), y - 0.135, 0.09]], [0, y, -1], C.bois, 1); for (let k = 0; k < 4; k++) bloc(m, [g * (-0.12 + k * 0.17), y, 0.11], [0.1, 0.03, 0.01], C.plancheSombre, { b: 0, nature: 4 }); } return; }
    for (let k = 0; k < 4; k++) bloc(m, [0, 0.72 + k * 0.245, 0.03], [1.4, 0.235, 0.05], mel(C.planche, C.bois, 0.15 + 0.12 * (k % 3)), { b: 0.012 });
    for (const g of [1, -1]) bloc(m, [g * 0.42, 1.90, 0.05], [0.98, 0.06, 0.42], C.plancheSombre, { b: 0.015, r: [0, 0, -g * 0.28] });
    for (const [x, y, a, w, h] of [[-0.40, 1.30, 0.06, 0.30, 0.38], [0.02, 1.12, -0.05, 0.34, 0.44], [0.44, 1.32, 0.09, 0.27, 0.32], [0.42, 0.88, -0.1, 0.24, 0.24]]) { bloc(m, [x, y, 0.07], [w, h, 0.012], C.toile, { b: 0, nature: 4, r: [0, 0, a] }); for (let k = 0; k < 3; k++) bloc(m, [x, y + h * (0.22 - k * 0.2), 0.08], [w * (0.7 - k * 0.12), 0.018, 0.006], C.toileOmbre, { b: 0, nature: 4, r: [0, 0, a] }); bloc(m, [x, y + h * 0.42, 0.085], [0.035, 0.035, 0.02], C.guet, { b: 0, nature: 4 }); }
  } },

  tombe: { variantes: 4, petit: true, ombre: [0.3, 0.7], fab(m, C, v, rng) {
    const c = mel(C.pierre, C.pierreClaire, 0.3 + 0.2 * v), pen = [0.05, -0.08, 0.02, 0.12][v];
    if (v === 3) { for (const [x, y, w, h, a] of [[0, 0.5, 0.13, 1.2, 0.06], [0, 0.78, 0.62, 0.12, 0.02]]) bloc(m, [x, y, 0], [w, h, 0.09], C.planche, { b: 0.015, r: [0, 0, a] }); rondin(m, [-0.06, 0.70, 0.05], [0.07, 0.86, 0.05], 0.02, C.toileOmbre, { cotes: 4 }); } else {
      const N = 8, W = 0.34, H = [0.62, 0.58, 0.74][v], prof = 0.09, bord = [[-W, -0.1], [W, -0.1], ...Array.from({ length: N + 1 }, (_, k) => { const a = (k / N) * PI; return v === 1 ? [cos(a) * W, H + sin(a) * W * 0.42] : v === 2 ? [cos(a) * W * (1 - 0.35 * sin(a)), H + sin(a) * W * 0.8] : [cos(a) * W, H + sin(a) * W]; })];
      const R = (q, z) => [q[0] * cos(pen) - q[1] * sin(pen), q[0] * sin(pen) + q[1] * cos(pen), z + q[1] * pen * 0.8], cen = R([0, 0.4], 0);
      const teint = (q, ny) => mel(mel(c, C.pierreSombre, 0.5 * doux(0.4, 0, q[1])), C.mousse, 0.8 * max(doux(0.3, 0.0, q[1] + 0.1 * sin(q[0] * 9)), doux(0.3, 0.8, ny)));
      for (const z of [prof, -prof]) for (let k = 1; k < bord.length - 1; k++) plan(m, [R(bord[0], z), R(bord[k], z), R(bord[k + 1], z)], cen, teint, 3);
      bord.forEach((q, k) => { const s = bord[(k + 1) % bord.length]; plan(m, [R(q, prof), R(s, prof), R(s, -prof), R(q, -prof)], cen, (p, ny) => fois(teint(p, ny), 1.15), 3); });
      const o = R([0, H + 0.02], prof + 0.005); embleme(m, o[0], o[1], o[2], 0.26, fois(C.pierreSombre, 0.8));
      for (let k = 0; k < 2; k++) { const p = R([0, H - 0.24 - k * 0.09], prof + 0.01); bloc(m, p, [0.34 - k * 0.1, 0.025, 0.012], fois(C.pierreSombre, 0.8), { b: 0, nature: 6 }); }
    }
    m.masse({ c: [0, -0.06, 0.62], r: [0.42, 0.2, 0.72], detail: 1, bosses: 8, relief: 0.15, graine: 60 + v, couleur: (x, y, z, nx, ny) => mel(C.ecorceSombre, C.mousseSombre, 0.35 + 0.6 * ny), nature: 3, sway: 0, sousSol: 0 });
    if (v === 0) for (let k = 0; k < 5; k++) { const a = k * 1.3; bloc(m, [0.1 + cos(a) * 0.07, 0.16, 0.35 + sin(a) * 0.06], [0.05, 0.05, 0.05], C.toile, { b: 0, nature: 4, r: [a, a, 0] }); }
  } },

  statue: { variantes: 1, ombre: [0.5, 2.5], lumieres: [['veilleur', 0, 1.98, 0.46, 1]], fab(m, C, v, rng) {      // un veilleur de pierre qui tient un feu dans ses mains
    const c = mel(C.pierre, C.pierreClaire, 0.45), col = (t) => (u, w) => { const k = 0.78 + 0.32 * w; return mel(fois(c, k * t), C.mousse, 0.65 * doux(0.35, 0.0, w)); };
    bloc(m, [0, 0.16, 0], [1.15, 0.46, 1.15], mel(C.pierreSombre, C.mousse, 0.3), { b: 0.06, nature: 3 }); bloc(m, [0, 0.52, 0], [0.92, 0.3, 0.92], C.pierre, { b: 0.05, nature: 3 });
    const plis = (k, an) => 1 + (k < 4 ? 0.10 * cos(an * 7 + 0.5) * (1 - k * 0.2) : 0);
    tour(m, 0, 0, [[0.44, 0.66, mel(c, C.mousse, 0.4)], [0.38, 0.95, fois(c, 0.85)], [0.31, 1.45, c], [0.33, 1.9, c], [0.36, 2.15, fois(c, 1.1)], [0.2, 2.34, c], [0.14, 2.4, fois(c, 0.7)]], 14, { nature: 3, relief: plis });
    // capuche penchée, visage dans l'ombre
    m.masse({ c: [0, 2.56, 0.02], r: [0.25, 0.31, 0.27], detail: 2, bosses: 5, relief: 0.1, graine: 71, couleur: (x, y, z, nx, ny) => mel(fois(c, 0.8), fois(c, 1.15), doux(-0.2, 0.9, ny)), nature: 3, sway: 0 });
    m.masse({ c: [0, 2.51, 0.185], r: [0.145, 0.185, 0.12], detail: 1, bosses: 3, relief: 0.05, graine: 72, couleur: () => fois(C.pierreSombre, 0.35), nature: 6, sway: 0 });
    for (const g of [1, -1]) m.tube([[g * 0.31, 2.12, 0.0, 0.13], [g * 0.36, 1.82, 0.16, 0.125], [g * 0.17, 1.80, 0.42, 0.10], [g * 0.09, 1.84, 0.48, 0.07]], 7, { couleur: (t, an) => fois(c, 0.85 + 0.2 * sin(an)), nature: 3 });
    tour(m, 0, 0.46, [[0.06, 1.80, c], [0.19, 1.86, c], [0.23, 1.97, fois(c, 1.2)], [0.17, 1.95, fois(c, 0.4)], [0.0, 1.92, fois(c, 0.25)]], 9, { nature: 6 });
  } },

  cristal: { variantes: 3, ombre: [0.4, 1.2], lumieres: [['glace', 0, 0.75, 0, 1]], fab(m, C, v, rng) {
    const A = teinte(0x2f74c8), B = teinte(0x7fd0f5), D = teinte(0xeafaff), n = 6 + v;
    for (let k = 0; k < n; k++) {
      const a = k * 2.399 + v, d = k ? 0.16 + 0.07 * (k % 3) : 0, h = k ? rng.range(0.55, 1.25) : 1.8, r = k ? rng.range(0.10, 0.17) : 0.24, o = [cos(a) * d, -0.12, sin(a) * d], l = k ? 0.32 + 0.25 * (k % 2) : 0.08, X = cos(a) * l * h, Z = sin(a) * l * h;
      const pt = (q, t, e) => { const w = (q / 6) * PI * 2 + a; return [o[0] + X * t + cos(w) * r * e, o[1] + (h + 0.12) * t, o[2] + Z * t + sin(w) * r * e]; }, top = [o[0] + X, h, o[2] + Z];
      for (let q = 0; q < 6; q++) {
        const facette = (q % 2 ? 0.82 : 1.12) * rng.range(0.92, 1.08), c = (p) => fois(mel(mel(A, B, borne(p[1] / h * 1.3, 0, 1)), D, 0.75 * doux(0.62, 1, p[1] / h)), facette), cen = [o[0] + X * 0.5, h * 0.5, o[2] + Z * 0.5];
        plan(m, [pt(q, 0, 0.85), pt(q + 1, 0, 0.85), pt(q + 1, 0.76, 1), pt(q, 0.76, 1)], cen, c, 5); plan(m, [pt(q, 0.76, 1), pt(q + 1, 0.76, 1), top], cen, c, 5);
      }
    }
    for (let k = 0; k < 5; k++) { const a = k * 1.3 + v; caillou(m, [cos(a) * 0.5, 0.02, sin(a) * 0.48], [0.2, 0.14, 0.18], C.pierreSombre, rng, { detail: 0, clair: C.pierre }); }
  } },

  champignon_geant: { variantes: 3, ombre: [0.9, 2.1], lumieres: [['spores', 0, 1.7, 0, 1]], fab(m, C, v, rng) {
    const cha = [teinte(0x5a3f7d), teinte(0x7a3f63), teinte(0x3f5a80)][v], clair = [teinte(0xb07ad0), teinte(0xd98aa0), teinte(0x7fb4d8)][v], lu = teinte(0x7dffd8), pied = teinte(0xcbb8b4), X = [0.12, -0.16, 0.06][v], R = 1.1, y = 2.0;
    m.tube([[0, -0.15, 0, 0.34], [X * 0.2, 0.3, 0, 0.24], [X * 0.8, 1.0, 0.05, 0.19], [X, 1.7, 0, 0.2], [X, 2.0, 0, 0.26]], 9, { couleur: (t, an) => mel(fois(pied, 0.45 + 0.35 * t), lu, 0.18 * doux(0.75, 1, t)), relief: (t, an) => 1 + 0.07 * sin(an * 5), nature: 4 });
    tour(m, X, 0, [[0.22, 1.42, pied], [0.44, 1.18, fois(pied, 0.8)], [0.40, 1.22, fois(pied, 0.55)], [0.21, 1.40, fois(pied, 0.5)]], 10, { relief: (k, an) => (k === 1 || k === 2 ? 1 + 0.1 * sin(an * 5) : 1) });
    const N = 16, prof = [[0, y + 0.86, clair], [0.34, y + 0.80, clair], [0.66, y + 0.60, mel(cha, clair, 0.5)], [0.92, y + 0.28, cha], [1.0, y - 0.02, fois(cha, 0.8)], [0.94, y - 0.14, fois(cha, 0.6)]].map(([r, h, c]) => [r * R, h, c]).reverse();
    tour(m, X, 0, prof, N, { relief: (k, an) => 1 + 0.035 * sin(an * 3 + v) });
    for (let k = 0; k < N; k++) {                          // lamelles lumineuses sous le chapeau
      const a = (k / N) * PI * 2, b = ((k + 1) / N) * PI * 2, p = (w, r, h) => [X + cos(w) * r, h, sin(w) * r], c = k % 2 ? 0.55 : 0.95;
      plan(m, [p(a, 0.92 * R, y - 0.12), p(b, 0.92 * R, y - 0.12), p(b, 0.2, y - 0.02), p(a, 0.2, y - 0.02)], [X, y + 1, 0], (q) => fois(mel(lu, cha, hypot(q[0] - X, q[2]) > 0.6 ? 0.65 : 0.1), c * 0.62), 5);
    }
    for (let k = 0; k < 9; k++) {                          // taches luisantes
      const a = k * 2.399 + v, e = 0.25 + 0.6 * ((k * 0.37) % 1), r = R * sin(e * 1.45), h = y + 0.86 * cos(e * 1.38), q = 0.07 + 0.06 * ((k * 0.61) % 1), n = [cos(a) * sin(e * 1.3), cos(e * 1.2), sin(a) * sin(e * 1.3)];
      disque(m, [X + cos(a) * r + n[0] * 0.02, h + 0.02, sin(a) * r + n[2] * 0.02], n, q, 6, fois(lu, 0.85), 0, 5);
    }
    const petit = createRng(9 + v); champignon(m, 0.42, 0, 0.3, 0.42, 0.2, cha, petit, 8); champignon(m, -0.38, 0, 0.36, 0.28, 0.14, cha, petit, 7);
  } },

  /** Le siège de quelqu'un d'assis : un billot de 0,45 m, un peu en arrière de ses pieds. */
  billot: { variantes: 1, petit: true, ombre: [0.26, 0.4], fab(m, C) {
    rondin(m, [0, -0.12, -0.2], [0, 0.44, -0.2], 0.27, (t, an) => mel(C.ecorceSombre, C.ecorceClaire, 0.3 + 0.3 * sin(an * 5 + t * 4)), { cotes: 10, r2: 0.25, bouts: null });
    disque(m, [0, 0.441, -0.2], [0, 1, 0], 0.25, 10, C.bois); disque(m, [0, 0.446, -0.2], [0, 1, 0], 0.16, 9, C.boisCerne); disque(m, [0, 0.451, -0.2], [0, 1, 0], 0.08, 8, C.bois);
  } },

  tronc_mort: { variantes: 2, petit: true, ombre: [0.34, 0.5], etire: 1.5, fab(m, C, v, rng) {
    const f = (t, an) => mel(mel(C.ecorceSombre, C.ecorceClaire, 0.35 + 0.35 * sin(an * 4 + t * 6)), C.mousse, 0.85 * doux(0.25, 0.85, -cos(an + 0.0) * 0.2 + sin(an) * 0.9 + 0.25 * sin(t * 13)));
    m.tube([[-1.7, 0.26, 0.05, 0.36], [-1.0, 0.27, 0, 0.35], [0.1, 0.28, -0.05, 0.32], [1.0, 0.26, 0.02, 0.29], [1.7, 0.24, 0.08, 0.27]], 10, { couleur: f, relief: (t, an) => 1 + 0.08 * sin(an * 4 + t * 3) + (t < 0.1 || t > 0.9 ? 0.05 * sin(an * 7) : 0), nature: 1, freqU: 2, freqV: 0.3 });
    disque(m, [1.7, 0.24, 0.08], [1, -0.02, 0.08], 0.26, 10, C.bois); disque(m, [1.71, 0.24, 0.08], [1, -0.02, 0.08], 0.17, 9, C.boisCerne); disque(m, [1.72, 0.24, 0.08], [1, -0.02, 0.08], 0.09, 8, C.bois);
    disque(m, [-1.69, 0.26, 0.05], [-1, 0, 0], 0.30, 10, fois(C.ecorceSombre, 0.3), 0, 6);
    for (const [x, a, l] of [[-0.7, 0.9, 0.55], [0.55, -0.8, 0.7], [1.15, 0.5, 0.35]]) m.tube([[x, 0.42, 0, 0.09], [x + 0.12, 0.42 + l * 0.6, sin(a) * l * 0.5, 0.06], [x + 0.28, 0.42 + l, sin(a) * l, 0.012]], 5, { couleur: (t, an) => mel(C.ecorceSombre, C.ecorceClaire, 0.4 + 0.3 * sin(an)) });
    const r2 = createRng(33 + v); for (const [x, z, h] of [[-1.2, 0.36, 0.2], [-1.0, 0.42, 0.13], [0.3, -0.38, 0.17], [0.45, 0.4, 0.15]]) champignon(m, x, 0.1, z, h, h * 0.62, v ? C.baie : teinte(0xc98a4a), r2, 7);
  } },

  os: { variantes: 2, petit: true, fab(m, C, v, rng) {
    const A = teinte(0x9c9080), B = teinte(0xe9e0cc), os = (t, an) => mel(A, B, 0.45 + 0.5 * sin(an + 1) * 0.5 + 0.2 * t);
    if (!v) {                                              // cage thoracique à demi enfouie
      m.tube([[-0.5, 0.10, 0, 0.05], [0, 0.40, 0, 0.055], [0.55, 0.26, 0.02, 0.035]], 6, { couleur: os, nature: 4, relief: (t, an) => 1 + 0.25 * sin(t * 40) });
      for (let k = 0; k < 4; k++) for (const g of [1, -1]) { const x = -0.28 + k * 0.2, h = 0.36 + 0.06 * sin(k), w = 0.36 - 0.04 * k; m.tube([[x, h, 0, 0.035], [x + 0.03, h * 0.85, g * w * 0.8, 0.032], [x + 0.06, h * 0.3, g * w, 0.026], [x + 0.08, -0.05, g * w * 0.75, 0.018]], 5, { couleur: os, nature: 4 }); }
    } else for (const [x, z, a] of [[-0.3, 0.25, 0.4], [0.1, 0.35, 2.0]]) { const dx = cos(a) * 0.3, dz = sin(a) * 0.3; rondin(m, [x - dx, 0.05, z - dz], [x + dx, 0.06, z + dz], 0.035, B, { cotes: 5, nature: 4 }); for (const g of [1, -1]) for (const s of [1, -1]) caillou(m, [x + g * dx + s * dz * 0.13, 0.06, z + g * dz - s * dx * 0.13], [0.055, 0.05, 0.055], B, rng, { detail: 0, nature: 4 }); }
    const sx = v ? 0.15 : 0.62, sz = v ? -0.12 : 0.36;     // un crâne de bête, orbites sombres
    m.masse({ c: [sx, 0.14, sz], r: [0.14, 0.13, 0.17], detail: 1, bosses: 4, relief: 0.1, graine: 81, couleur: (x, y, z, nx, ny) => mel(A, B, 0.5 + 0.5 * ny), nature: 4, sway: 0 });
    m.tube([[sx, 0.11, sz + 0.1, 0.10], [sx, 0.08, sz + 0.26, 0.07], [sx, 0.065, sz + 0.36, 0.045]], 6, { couleur: os, nature: 4, bout: true });
    for (const g of [1, -1]) { disque(m, [sx + g * 0.085, 0.17, sz + 0.125], [g * 0.6, 0.25, 0.8], 0.042, 6, NOIR); m.tube([[sx + g * 0.08, 0.22, sz - 0.05, 0.03], [sx + g * 0.24, 0.32, sz - 0.1, 0.024], [sx + g * 0.3, 0.46, sz - 0.04, 0.006]], 5, { couleur: os, nature: 4 }); }
  } },

  // une cage de pieux. La porte est du côté −z, là d'où l'on arrive quand on vient ouvrir celle de Mahaut, et par où elle sort. direct : fermée puis ouverte, on change l'une pour l'autre sans rien sortir de terre
  cage: { variantes: 1, ombre: [0.5, 1.3], direct: true, fab(m, C) { barreaux(m, C, false); cadenas(m, C, -0.12, 0.85, -0.61); } },
  cage_ouverte: { variantes: 1, ombre: [0.5, 1.3], direct: true, fab(m, C) {
    barreaux(m, C, true);
    // la porte, rabattue contre le flanc, sur ses deux charnières de corde ; le cadenas est resté dans l'herbe
    const a = 0.82, P = (u, y) => [0.60 + u * cos(a), y, -0.60 + u * sin(a)];
    for (const y of [0.24, 0.82, 1.42]) rondin(m, P(0.02, y), P(1.0, y), 0.045, C.plancheSombre, { cotes: 5, bouts: C.bois });
    for (let k = 0; k < 5; k++) rondin(m, P(0.06 + k * 0.22, 0.14), P(0.06 + k * 0.22, 1.54), 0.036, k % 2 ? C.planche : C.plancheSombre, { cotes: 4, bouts: C.bois });
    for (const y of [0.32, 1.32]) tour(m, 0.57, -0.57, [[0.07, y - 0.05, C.toileOmbre], [0.085, y, C.toile], [0.07, y + 0.05, C.toileOmbre]], 6, { plat: true });
    cadenas(m, C, 0.32, 0.075, -1.02, [1.45, 0.5, 0]);
  } },

  puits: { variantes: 1, ombre: [0.95, 0.8], fab(m, C, v, rng) {
    const N = 11; for (let k = 0; k < 2; k++) for (let j = 0; j < N; j++) { const a = ((j + k * 0.5) / N) * PI * 2, c = fois(mel(C.pierre, k ? C.pierreClaire : C.mousseSombre, 0.35), rng.range(0.86, 1.1)); bloc(m, [cos(a) * 0.78, 0.17 + k * 0.35, sin(a) * 0.78], [0.28, 0.34, 0.43], c, { b: 0.035, nature: 3, r: [0, -a, 0] }); }
    disque(m, [0, 0.34, 0], [0, 1, 0], 0.66, 12, [0.02, 0.05, 0.07], 0, 6);
    for (const g of [1, -1]) { bloc(m, [g * 0.82, 1.05, 0], [0.13, 1.7, 0.13], C.planche, { b: 0.02 }); bloc(m, [g * 0.82, 1.62, 0.2], [0.07, 0.6, 0.07], C.plancheSombre, { b: 0, r: [0.8, 0, 0] }); bloc(m, [g * 0.82, 1.62, -0.2], [0.07, 0.6, 0.07], C.plancheSombre, { b: 0, r: [-0.8, 0, 0] }); }
    rondin(m, [-0.95, 1.42, 0], [1.05, 1.42, 0], 0.055, C.plancheSombre, { cotes: 6, bouts: C.bois }); 
    m.tube([[-0.24, 1.42, 0, 0.085], [0.24, 1.42, 0, 0.085]], 7, { couleur: (t, an) => fois(C.toileOmbre, 0.9 + 0.2 * sin(an * 3)), nature: 4 });
    rondin(m, [0.1, 1.4, 0.07], [0.1, 1.0, 0.07], 0.014, C.toile, { cotes: 4, nature: 4 }); tour(m, 0.1, 0.07, [[0.11, 0.72, C.planche], [0.14, 0.95, C.bois]], 8, { plat: true, nature: 1 }); tour(m, 0.1, 0.07, [[0.146, 0.88, C.fer], [0.15, 0.93, C.fer]], 8, { plat: true });
    toit(m, C, rng, 1.74, 2.36, 1.02, -0.8, 0.8, { rangs: 2, ech: 0.5 });
  } },

  etal: { variantes: 2, ombre: [0.6, 1.8], etire: 1, fab(m, C, v, rng) {
    for (const x of [-1.12, 1.12]) { rondin(m, [x, -0.1, 0.5], [x, 1.92, 0.5], 0.05, C.planche, { cotes: 5, bouts: C.bois }); rondin(m, [x, -0.1, -0.48], [x, 2.28, -0.48], 0.05, C.planche, { cotes: 5, bouts: C.bois }); }
    const N = 8, c = (u) => (Math.floor(u * N - 1e-4) % 2 ? C.toile : C.guet);
    for (let k = 0; k < N; k++) {                          // auvent rayé, une bande à la fois : les couleurs restent nettes
      const x0 = -1.28 + k * 0.32, col = c((k + 0.5) / N), f = (u, t) => [x0 + 0.32 * u, 2.32 - 0.46 * t - 0.08 * sin(t * PI) - 0.03 * sin(u * PI) * t, -0.6 + 1.42 * t];
      surface(m, 1, 5, f, (u, t) => fois(col, 1.05 - 0.2 * t), { sway: (u, t) => 0.3 * t });
      const p = [[x0, 1.86, 0.82], [x0 + 0.32, 1.86, 0.82], [x0 + 0.27, 1.66, 0.84], [x0 + 0.16, 1.60, 0.84], [x0 + 0.05, 1.66, 0.84]]; plan(m, p, [x0 + 0.16, 1.8, 0], fois(col, 0.92), 4, null, 0.5);
    }
    for (let k = 0; k < 4; k++) bloc(m, [0, 0.84, -0.36 + k * 0.25], [2.3, 0.06, 0.24], mel(C.planche, C.bois, 0.2 + 0.15 * (k % 2)), { b: 0.014 });
    for (const x of [-1, 0, 1]) bloc(m, [x, 0.42, 0.42], [0.08, 0.8, 0.08], C.plancheSombre, { b: 0 });
    for (let k = 0; k < 3; k++) bloc(m, [0, 0.2 + k * 0.23, 0.47], [2.2, 0.21, 0.03], mel(C.plancheSombre, C.planche, 0.3 * k), { b: 0 });
    // marchandises : pots, miches, bottes d'herbes
    for (const [x, t, col] of [[-0.85, 1, C.guet], [-0.58, 0.75, C.pierre], [0.85, 0.9, C.boisCerne]]) tour(m, x, 0.05, [[0.09 * t, 0.87, fois(col, 0.7)], [0.14 * t, 0.87 + 0.14 * t, col], [0.08 * t, 0.87 + 0.27 * t, fois(col, 0.9)], [0.10 * t, 0.87 + 0.31 * t, fois(col, 1.3)], [0.0, 0.87 + 0.29 * t, fois(col, 0.3)]], 9);
    for (let k = 0; k < 4; k++) m.masse({ c: [-0.2 + (k % 2) * 0.24, 0.93 + (k > 1 ? 0.0 : 0), -0.1 + (k > 1 ? 0.24 : 0)], r: [0.13, 0.08, 0.10], detail: 1, bosses: 4, relief: 0.1, graine: 90 + k, couleur: (x, y, z, nx, ny) => mel(teinte(0x8a5a30), teinte(0xe0a860), 0.4 + 0.6 * ny), nature: 6, sway: 0 });
    for (let k = 0; k < 3; k++) { const x = 0.4 + k * 0.02; rondin(m, [x, 0.9 + k * 0.05, -0.15 + k * 0.1], [x + 0.32, 0.93 + k * 0.05, -0.05 + k * 0.1], 0.045, C.mousse, { cotes: 5, r2: 0.07, nature: 0 }); }
    if (v) petiteLanterne(m, C, 0.7, 1.86, 0.55, 0.9);
  } },

  lanterne: { variantes: 1, ombre: [0.09, 2.1], lumieres: [['lanterne', 0.37, 1.83, 0, 1]], fab(m, C, v, rng) {
    for (let k = 0; k < 4; k++) { const a = k * 1.6; caillou(m, [cos(a) * 0.15, 0.02, sin(a) * 0.15], [0.13, 0.12, 0.12], C.pierre, rng, { detail: 0, clair: C.pierreClaire }); }
    m.tube([[0, -0.1, 0, 0.07], [0.02, 1.1, 0.01, 0.058], [-0.01, 2.0, 0, 0.05], [0.02, 2.3, 0, 0.045]], 6, { couleur: (t, an) => fois(C.planche, 0.9 + 0.2 * sin(an * 2)) });
    m.tube([[-0.14, 2.0, 0, 0.03], [0.02, 2.19, 0, 0.036], [0.24, 2.24, 0, 0.03], [0.40, 2.14, 0, 0.02]], 5, { couleur: () => C.plancheSombre });
    rondin(m, [0.03, 1.72, 0], [0.24, 2.2, 0], 0.02, C.plancheSombre, { cotes: 4 });
    petiteLanterne(m, C, 0.37, 2.15, 0, 1.12);
    surface(m, 2, 3, (u, t) => [0.02 + 0.05 * u, 1.5 - 0.34 * t, 0.06 + 0.02 * sin(t * 4)], () => C.guet, { sway: (u, t) => t });
  } },
};

/** Lieux de quête (zone.points) qui n'ont pas d'accessoire dans la carte : on leur en dessine un. */
export const POINTS = { cloche: 'cloche', grotte_cerise: 'abri' };
/** Celle du cimetière est plus grande que celle du bac. */
const TAILLE_POINT = { cloche: 1.22 };
Object.assign(MODELES, OUVRAGES, {
  cloche: { variantes: 1, ombre: [0.24, 1.3], etire: 0.4, fab(m, C) {
    for (const g of [1, -1]) rondin(m, [g * 0.51, -0.2, 0], [g * 0.41, 1.72, 0], 0.062, C.planche, { cotes: 6, bouts: C.bois });
    rondin(m, [-0.64, 1.65, 0], [0.64, 1.65, 0], 0.058, C.plancheSombre, { cotes: 6, bouts: C.bois });
    for (const g of [1, -1]) bloc(m, [0, 1.83, g * 0.165], [1.4, 0.04, 0.41], C.planche, { b: 0.01, r: [g * 0.5, 0, 0] });
    const c = mel(C.fer, C.lueur, 0.45);
    tour(m, 0, 0, [[0.22, 0.98, fois(c, 1.2)], [0.24, 1.02, c], [0.165, 1.16, c], [0.14, 1.36, fois(c, 1.1)], [0.08, 1.47, fois(c, 1.2)], [0, 1.49, c]], 12); tour(m, 0, 0, [[0, 1.39, NOIR], [0.12, 1.31, NOIR], [0.205, 0.99, NOIR]], 12);
    rondin(m, [0, 1.48, 0], [0, 1.61, 0], 0.04, C.fer, { cotes: 5, nature: 4 }); caillou(m, [0, 0.96, 0], [0.05, 0.057, 0.05], C.fer, createRng(2), { detail: 0, nature: 4 }); rondin(m, [0, 0.94, 0], [0.04, 0.51, 0.02], 0.013, C.toile, { cotes: 4, nature: 4 });
  } },
  abri: { variantes: 1, ombre: [1.6, 2.4], fab(m, C, v, rng) {            // trois grands rochers appuyés : on peut se glisser dessous
    const c = mel(C.pierreSombre, C.pierre, 0.7);
    caillou(m, [-1.7, 0.7, -0.6], [1.0, 1.9, 1.3], c, rng, { detail: 1, clair: C.pierreClaire }); caillou(m, [1.7, 0.6, -0.7], [1.0, 1.7, 1.3], fois(c, 0.92), rng, { detail: 1, clair: C.pierreClaire });
    caillou(m, [0, 2.5, -0.7], [2.5, 0.75, 1.7], fois(c, 1.06), rng, { detail: 1, clair: C.pierreClaire }); caillou(m, [0, 0.8, -2.1], [2.0, 1.8, 0.8], fois(C.pierreSombre, 0.5), rng, { detail: 1 });
    bloc(m, [0.1, 0.06, -0.7], [1.3, 0.12, 0.9], C.chaume, { b: 0.05 });
  } },
});

/** Fût de colonne cannelé, cassé en haut si `casse`. */
function fut(m, C, rng, H, casse = false) {
  const c = mel(C.pierre, C.pierreClaire, 0.45);
  bloc(m, [0, 0.10, 0], [1.02, 0.34, 1.02], mel(C.pierreSombre, C.mousse, 0.35), { b: 0.05, nature: 3 }); tour(m, 0, 0, [[0.48, 0.26, c], [0.52, 0.34, c], [0.44, 0.44, c], [0.38, 0.48, fois(c, 0.8)]], 12, { nature: 3 });
  const haut = casse ? H : H - 0.42, n = casse ? 3 : 6, prof = Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [0.37 * (1 - 0.13 * t), 0.46 + (haut - 0.46) * t, mel(fois(c, 0.86 + 0.18 * t), C.mousse, 0.45 * doux(0.3, 0, t))]; });
  tour(m, 0, 0, prof, 16, { nature: 3, relief: (k, an) => 1 - 0.07 * (0.5 + 0.5 * cos(an * 8)) });
  if (casse) { for (let k = 0; k < 7; k++) { const a = k * 0.9, r = k ? 0.17 : 0; caillou(m, [cos(a) * r, H - 0.05 + 0.16 * sin(k * 2.1), sin(a) * r], [0.17, 0.2, 0.17], c, rng, { detail: 0, clair: fois(c, 1.15) }); } return; }
  tour(m, 0, 0, [[0.33, haut - 0.02, fois(c, 0.8)], [0.38, haut + 0.05, c], [0.50, haut + 0.2, fois(c, 1.1)]], 12, { nature: 3 }); bloc(m, [0, H - 0.12, 0], [1.02, 0.24, 1.02], fois(c, 1.05), { b: 0.05, nature: 3 });
}

/** Ponton : p = {l, p, y…}. Planches un peu de travers, pieux, corde. Repère local : y = 0 au niveau où l'on marche. */
export function ponton(C, l, p, graine) {
  const m = new Pate(), rng = createRng(graine), n = Math.round(p / 0.31);
  for (let k = 0; k < n; k++) { const z = -p / 2 + (k + 0.5) * (p / n), w = l + rng.range(-0.12, 0.14); bloc(m, [rng.range(-0.04, 0.04), -0.035 + rng.range(-0.008, 0.008), z], [w, 0.07, p / n - 0.02], fois(mel(C.planche, rng.next() < 0.3 ? C.mousseSombre : C.bois, rng.range(0.05, 0.35)), rng.range(0.82, 1.1)), { b: 0.012, r: [0, rng.range(-0.025, 0.025), rng.range(-0.012, 0.012)] }); }
  for (const g of [1, -1]) {
    rondin(m, [g * l * 0.36, -0.14, -p / 2], [g * l * 0.36, -0.14, p / 2], 0.08, C.plancheSombre, { cotes: 5 });
    const pieux = [-p / 2 + 0.25, p / 2 - 0.25].map((z, k) => { const h = 0.62 + rng.range(-0.08, 0.14), x = g * (l / 2 + 0.03); rondin(m, [x, -1.1, z], [x + g * 0.03, h, z], 0.085, (t) => mel(C.planche, C.plancheSombre, t < 0.5 ? 0.8 : 0.2), { cotes: 6, r2: 0.075, bouts: C.bois }); tour(m, x + g * 0.03, z, [[0.092, h - 0.2, C.toileOmbre], [0.1, h - 0.15, C.toile], [0.092, h - 0.1, C.toileOmbre]], 6); return [x + g * 0.03, h - 0.15, z]; });
    rondin(m, pieux[0], pieux[1], 0.018, C.toile, { cotes: 4, courbe: -0.24, nature: 4 });
  }
  return m;
}

// ───────────────────────── Mise en place ─────────────────────────

/** Ceux qui restent assis toute la journée (voir HABITUDES dans figurant.js) : il leur faut un siège. */
const ASSIS = new Set(['brune', 'vaur']);
/** Ces accessoires suivent la pente du sol ; les autres restent droits, posés sur leur point le plus bas. */
const SUIT = new Set(['tente', 'feu_camp', 'palissade', 'mur_ruine', 'tombe', 'tronc_mort', 'os', 'etal', 'charrette', 'caisse', 'tonneau', 'pierre_levee',
  'tas_buches', 'tas_peaux', 'sechoir', 'marmite', 'chevalet', 'tas_rondins', 'mannequin', 'ratelier', 'rempart', 'rempart_pierre', 'piquet', 'chandelles', 'chapelet', 'gamelle', 'bouteilles']);
const LARGE = { tour_guet: 1.2, porte_rempart: 2.2, forge: 1.2 };      // m : là où les droits touchent le sol, s'ils sont plus larges que 60 cm
export const PAQUET = 24;                // un paquet de décor = tout ce qui tient dans un carré de 24 m = un appel de dessin
/** Le carré où tombe cet endroit. */
export const caseDe = (x, z) => `${Math.floor(x / PAQUET)},${Math.floor(z / PAQUET)}`;

/**
 * De quoi poser des accessoires dans ce monde. modeles : les formes déjà faites pour ce monde, à compléter. sol(x, z) : hauteur où l'on pose ; nu(x, z) : le terrain, pour la pente ; eau(x, z) : niveau ou -Infinity.
 * Rend pose(p, v, clair, ton) → une pièce : ses sommets à leur place dans le monde, sa hauteur, ses lumières, ses ombres peintes.
 *   p : { type, x, z, rot, s } ; v : la version du modèle ; clair : plus ou moins de lumière ; ton : une couleur à la place du rouge du Guet.
 */
/** Les triangles qu'on ne verra jamais, retirés : sous la terre, à ras de terre et tournés vers elle, ou sans surface. */
function elague(p, i) {
  const l = [];
  for (let k = 0; k < i.length; k += 3) {
    const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.sqrt(nx * nx + ny * ny + nz * nz), haut = max(p[a + 1], p[b + 1], p[c + 1]);
    if (L > 1e-9 && haut > -0.02 && (haut > 0.35 || ny > -0.95 * L)) l.push(i[k], i[k + 1], i[k + 2]);
  }
  return Uint32Array.from(l);
}

export function creerPoseur(T, C, { sol, nu, eau, modeles = {} }) {
  const modele = (p, v, ton) => (modeles[p.ponton ? `pont${Math.round(p.x * 9)}${Math.round(p.z * 9)}` : p.type + v + ton] ||= (() => {
    let m = new Pate();
    if (p.ponton) m = ponton(C, p.ponton.l, p.ponton.p, Math.round(p.x * 7 + p.z * 3 + 500)); else MODELES[p.type].fab(m, ton ? { ...C, guet: teinte(ton) } : C, v, createRng(900 + v * 17 + p.type.length), T);
    return { nb: m.nb, haut: m.p.reduce((a, y, k) => (k % 3 === 1 ? max(a, y) : a), 0), p: Float32Array.from(m.p), n: Float32Array.from(m.n), c: Float32Array.from(m.c), s: Float32Array.from(m.s), u: Float32Array.from(m.u), i: p.ponton ? Uint32Array.from(m.i) : elague(m.p, m.i) };
  })());
  return function pose(p, v = 0, clair = 1, ton = '') {
    const M = MODELES[p.type], mo = modele(p, v, ton), c = cos(p.rot), s = sin(p.rot), S = p.s || 1, G = p.large || 1, e = (LARGE[p.type] || 0.6) * S;      // large : un pan de mur s'élargit pour toucher son voisin
    let { x, z } = p; if (p.recule) { x -= s * p.recule; z -= c * p.recule; }
    let y = sol(x, z), gx = 0, gz = 0;
    if (p.ponton) y = p.ponton.y;
    else if (SUIT.has(p.type) && y - nu(x, z) < 0.05) { gx = (nu(x + e, z) - nu(x - e, z)) / (2 * e); gz = (nu(x, z + e) - nu(x, z - e)) / (2 * e); } else if (y - nu(x, z) < 0.05) for (const [a, b] of [[e, 0], [-e, 0], [0, e], [0, -e]]) y = min(y, nu(x + a, z + b) + 0.05);
    const ne = eau(x, z); if (p.type === 'barque' && ne > y) y = ne - 0.13;
    const P = new Float32Array(mo.nb * 3), N = new Float32Array(mo.nb * 3), K = new Float32Array(mo.nb * 3);
    for (let k = 0; k < mo.nb * 3; k += 3) {
      const a = mo.p[k] * S * G, b = mo.p[k + 2] * S, X = a * c + b * s, Z = b * c - a * s, nx = mo.n[k], ny = mo.n[k + 1], nz = mo.n[k + 2];
      P[k] = x + X; P[k + 1] = y + mo.p[k + 1] * S + gx * X + gz * Z; P[k + 2] = z + Z;
      N[k] = nx * c + nz * s - gx * ny * 0.7; N[k + 1] = ny; N[k + 2] = nz * c - nx * s - gz * ny * 0.7;
      K[k] = mo.c[k] * clair; K[k + 1] = mo.c[k + 1] * clair; K[k + 2] = mo.c[k + 2] * clair;
    }
    const la = (lx, ly, lz) => [x + (lx * G * c + lz * s) * S, y + ly * S, z + (lz * c - lx * G * s) * S], ombres = [], h = p.type === 'hutte' ? (T.id === 'marais' ? 0.09 : -0.37) : 0;
    if (M?.ombre) { const [r, haut] = M.ombre; for (const d of M.etire ? [-M.etire, -M.etire / 2, 0, M.etire / 2, M.etire] : [0]) { const [ox, , oz] = p.type === 'barque' ? la(0, 0, d) : la(d, 0, 0); ombres.push({ x: ox, z: oz, r: r * S, h: haut * S }); } }
    const lumieres = (M?.lumieres || []).map(([genre, lx, ly, lz, taille]) => { const [X, Y, Z] = la(lx, ly + h, lz); return { genre, type: p.type, x: X, y: Y, z: Z, px: x, pz: z, taille: taille * S }; });
    return { type: p.type, x, y, z, haut: mo.haut * S, petit: !!M?.petit, nb: mo.nb, p: P, n: N, c: K, s: mo.s, u: mo.u, i: mo.i, v0: 0, i0: 0, lumieres, ombres };
  };
}

/** Fond des pièces en une seule géométrie, les petites à la fin (on ne les dessine plus au loin). Chaque pièce apprend où sont ses sommets (v0) et ses triangles (i0). */
export function fondre(pieces) {
  const l = [...pieces.filter((q) => !q.petit), ...pieces.filter((q) => q.petit)]; let nv = 0, ni = 0, gros = 0;
  for (const q of l) { q.v0 = nv; q.i0 = ni; nv += q.nb; ni += q.i.length; if (!q.petit) gros = ni; }
  const geo = new THREE.BufferGeometry(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  for (const [nom, cle, k] of [['position', 'p', 3], ['normal', 'n', 3], ['color', 'c', 3], ['aSway', 's', 1], ['aUvk', 'u', 3]]) {
    const t = new Float32Array(nv * k); for (const q of l) t.set(q[cle], q.v0 * k);
    geo.setAttribute(nom, new THREE.BufferAttribute(t, k));
  }
  for (const q of l) for (let j = 0; j < q.i.length; j++) idx[q.i0 + j] = q.i[j] + q.v0;
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
  const b = geo.boundingSphere;
  return { geo, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, gros, total: ni };
}

/**
 * Fond tous les accessoires fixes de la carte en paquets. pose : voir creerPoseur (fait avec sol, nu, eau s'il n'est pas donné).
 * eteint(p) : vrai si ce feu ou cette lanterne est éteint au départ.
 * Rend { paquets: [{ geo, x, y, z, r, gros, total }], lumieres: [{ genre, x, y, z, taille, type, px, pz, geo, de, a, allume }], ombres }.
 */
export function batir(map, T, C, { sol, nu, eau, eteint, pose = creerPoseur(T, C, { sol, nu, eau }) }) {
  const cases = {}, lumieres = [], ombres = [], rng = createRng(map.seed * 7 + 9);
  const props = map.props.filter((p) => MODELES[p.type]).map((p, k) => ({ ...p, k }));
  for (const q of map.zone?.points || []) if (POINTS[q.id]) props.push({ type: POINTS[q.id], x: q.x, z: q.z, rot: Math.atan2(-q.x, -q.z), s: TAILLE_POINT[q.id] || 1, k: 3, recule: 1.1 });
  for (const p of map.zone?.pnj || []) if (ASSIS.has(p.id)) props.push({ type: 'billot', x: p.x, z: p.z, rot: p.yaw, s: 1, k: 0 });
  for (const p of map.pontons || []) props.push({ type: 'pont_bois', ponton: p, x: p.x, z: p.z, rot: p.rot, s: 1, k: 0 });
  for (const p of props) {
    const M = MODELES[p.type], q = pose(p, M ? p.k % M.variantes : 0, p.ponton ? 1 : rng.range(0.92, 1.08)), P = (cases[caseDe(q.x, q.z)] ||= { pieces: [] });
    P.pieces.push(q); ombres.push(...q.ombres);
    for (const l of q.lumieres) lumieres.push(Object.assign(l, { q, P, allume: !eteint(p) }));
  }
  const paquets = Object.values(cases).map((P) => (P.fait = fondre(P.pieces)));
  for (const l of lumieres) { l.geo = l.P.fait.geo; l.de = l.q.v0; l.a = l.q.v0 + l.q.nb; delete l.P; delete l.q; }
  return { paquets, lumieres, ombres };
}

/** Allume ou éteint ce qui brille entre deux sommets d'une géométrie (nature 5 : brille, 7 : éteint). */
export function basculer(geo, de, a, allume) {
  const u = geo.attributes.aUvk, c = geo.attributes.color, voulu = allume ? 5 : 7;
  for (let k = de; k < a; k++) {
    if (u.array[k * 3 + 2] !== 12 - voulu) continue;
    u.array[k * 3 + 2] = voulu;
    for (let q = 0; q < 3; q++) c.array[k * 3 + q] *= allume ? 8 : 1 / 8;
  }
  for (const t of [u, c]) { t.addUpdateRange(de * 3, (a - de) * 3); t.needsUpdate = true; }
}
