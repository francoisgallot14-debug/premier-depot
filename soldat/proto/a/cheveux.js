// Cheveux et barbes du style « Conte » : de grosses mèches ciselées qui suivent un mouvement, jamais une calotte lisse.
// Repère de la tête (voir visage.js). Les pièces sont peintes en dosages [clair, ombre, 0] : voir teintes.js.
import { ellipsoide, boite, tore, champ, union, fondre, creuser, garder, miroir, habit, meche, poser, courbe, fabriquer, doux, bruit, masqueCaches } from '../../src/render/sculpt.js';
import { corpsDe } from './corps.js';
import { CRANE, teteDe, surCorps, versTete } from './visage.js';
import { normaleDe, poidsFonction, rad, arete, mecheTaillee, pieceMeches, placerPiece } from './outils.js';
import { coque } from './formes.js';

const { abs, max, min, sin, cos, PI, hypot, atan2 } = Math;
const C0 = [0, 0.258, -0.028], R0 = [0.147, 0.152, 0.166];
/** Point au-dessus du crâne : lon 0 = front, 90 = gauche, 180 = nuque ; lat 90 = sommet ; h = hauteur en mètres. */
const S = (lon, lat, h = 0.012) => poser(CRANE, [C0[0] + (R0[0] + h) * cos(rad(lat)) * sin(rad(lon)), C0[1] + (R0[1] + h) * sin(rad(lat)), C0[2] + (R0[2] + h) * cos(rad(lat)) * cos(rad(lon))], h);
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };

/**
 * Touffe ciselée : n brins côte à côte qui se rejoignent à la pointe, séparés par des sillons nets.
 * large : demi-largeur de l'ensemble ; epais : demi-épaisseur ; inegal : différence de longueur entre les brins.
 */
function touffe(points, { large = 0.036, epais = 0.016, n = 3, inegal = 0.12, serre = 0.75, crane = CRANE, racine = 0.75, pointe = 0.05, sillon = 0.0035 } = {}) {
  const P = points, m = P.length, brins = [], w = large / (0.5 + n / 2) * 1.12;
  const N = P.map((p) => normaleDe(crane, p, 0.01));
  const B = P.map((p, i) => { const a = P[max(i - 1, 0)], b = P[min(i + 1, m - 1)]; return unite(croix(unite(b.map((v, k) => v - a[k])), N[i])); });
  for (let j = 0; j < n; j++) {
    const o = (j - (n - 1) / 2) * w * 1.02, court = 1 - inegal * ((j * 2 + 1) % 3) / 2;
    const Q = P.map((p, i) => { const t = i / (m - 1), e = o * (1 - (1 - serre) * 0 - serre * t * t), b = abs(o) * 0.14; return p.map((v, k) => v + B[i][k] * e - N[i][k] * b); });
    if (court < 1) { const a = Q[m - 1], b = Q[m - 2]; Q[m - 1] = a.map((v, k) => b[k] + (v - b[k]) * court); }
    brins.push(meche(Q, { crane, large: w, epais: epais * (1 - 0.18 * abs(j - (n - 1) / 2)), racine, pointe }));
  }
  return n === 1 ? brins[0] : fondre(sillon, ...brins);
}

/** Hauteur de la naissance des cheveux selon l'angle (degrés, 0 = front, 180 = nuque). */
const LIGNE = [[0, 0.322], [22, 0.318], [40, 0.304], [52, 0.268], [62, 0.21], [72, 0.168], [80, 0.17], [90, 0.2], [100, 0.2], [112, 0.165], [130, 0.112], [155, 0.086], [180, 0.082]];
function ligne(lon) { lon = abs(lon); for (let i = 1; i < LIGNE.length; i++) if (lon <= LIGNE[i][0]) { const [a, b] = [LIGNE[i - 1], LIGNE[i]]; return a[1] + (b[1] - a[1]) * doux(lon, a[0], b[0]); } return 0.074; }
const lonDe = (x, z) => (atan2(x, z - C0[2]) * 180) / PI;
const naissance = (monte = 0) => champ((x, y, z) => (ligne(lonDe(x, z)) + monte - y) * 0.8, { pente: 1.5 });
const calotte = (e = 0.013, monte = 0) => habit(CRANE, { region: naissance(monte), epaisseur: e, bord: 0.006 });

/** Peau du crâne sûrement cachée par n'importe quelle coiffure (à retirer du visage). */
export const sousCheveux = (genre) => surCorps(genre, garder(0, CRANE.gonfle(0.01), naissance(0.016)));

/** Ondule une mèche longue : décale les points à partir du rang r. */
const onde = (P, amp = 0.014, ph = 0, r = 3) => P.map((p, i) => (i < r ? p : [p[0] + amp * sin(i * 2.6 + ph), p[1], p[2] + amp * 0.7 * cos(i * 2.6 + ph)]));

const memo = new Map();
/** Volumes d'une coiffure : { cheveux, lien (attaches), longs }. */
export function coiffure(nom) {
  if (memo.has(nom)) return memo.get(nom);
  const r = COIFFURES[nom]();
  memo.set(nom, r);
  return r;
}
/** Une mèche taillée, de la racine à la pointe (voir mecheTaillee dans outils.js). */
const M = (pts, large, o = {}) => ({ pts, large, ...o });
/** La même mèche de l'autre côté de la tête. */
const reflet = (m) => ({ ...m, pts: m.pts.map(([x, y, z]) => [-x, y, z]), vrille: -(m.vrille ?? 0) });
const deuxCotes = (...l) => l.flatMap((m) => [m, reflet(m)]);

const COIFFURES = {
  // Courte, en bataille : une raie à droite, une grande vague vers la gauche, la nuque rase et un épi.
  courte: () => ({
    calotte: calotte(0.011),
    meches: [
      // nuque, courte et plaquée
      M([S(178, 66, 0.01), S(180, 24, 0.022), S(180, -14, 0.017), S(178, -50, 0.006)], 0.046, { ton: -0.2 }),
      M([S(160, 62, 0.01), S(150, 20, 0.023), S(148, -12, 0.018), S(154, -44, 0.007)], 0.045, { ton: 0.15 }), M([S(-160, 62, 0.01), S(-150, 20, 0.023), S(-148, -8, 0.018), S(-150, -40, 0.007)], 0.045, { ton: -0.05 }),
      M([S(140, 58, 0.01), S(122, 22, 0.024), S(118, -4, 0.019), S(128, -32, 0.008)], 0.042, { ton: -0.15 }), M([S(-140, 58, 0.01), S(-122, 22, 0.024), S(-116, -2, 0.019), S(-124, -30, 0.008)], 0.042, { ton: 0.2 }),
      M([S(168, 72, 0.016), S(168, 44, 0.032), S(172, 16, 0.031), S(-178, -8, 0.026)], 0.042, { ton: 0.35 }), M([S(-150, 74, 0.016), S(-152, 46, 0.032), S(-162, 22, 0.031), S(-172, 4, 0.032)], 0.036, { ton: 0.1 }),
      // côté droit, peigné vers le bas
      M([S(-44, 42, 0.006), S(-58, 30, 0.02), S(-64, 10, 0.02), S(-60, -10, 0.008)], 0.033, { ton: 0.1 }), M([S(-50, 58, 0.006), S(-80, 44, 0.024), S(-86, 16, 0.022), S(-78, -24, 0.006)], 0.038, { ton: -0.15 }),
      M([S(-80, 72, 0.008), S(-110, 50, 0.027), S(-108, 20, 0.024), S(-98, -4, 0.014)], 0.042, { ton: 0.25 }),
      // côté gauche, sous la vague
      M([S(110, 50, 0.01), S(92, 30, 0.022), S(84, 6, 0.019), S(74, -26, 0.006)], 0.037, { ton: -0.2 }), M([S(80, 46, 0.012), S(68, 26, 0.024), S(62, 6, 0.018), S(58, -10, 0.008)], 0.032, { ton: 0.05 }),
      // la vague
      M([S(-60, 78, 0.008), S(70, 82, 0.036), S(102, 60, 0.047), S(108, 34, 0.043), S(100, 12, 0.032)], 0.047, { ton: -0.05 }),
      M([S(-50, 64, 0.008), S(0, 72, 0.04), S(56, 62, 0.054), S(76, 40, 0.05), S(82, 18, 0.036), S(74, 2, 0.026)], 0.047, { ton: 0.25 }),
      M([S(-44, 48, 0.008), S(-14, 55, 0.042), S(22, 50, 0.057), S(48, 34, 0.053), S(60, 14, 0.038), S(60, -4, 0.024)], 0.044, { ton: 0.0 }),
      M([S(-38, 32, 0.006), S(-20, 38, 0.034), S(6, 34, 0.046), S(28, 20, 0.043), S(44, 5, 0.03)], 0.034, { ton: 0.35 }),
      // mèches rebelles
      M([S(-32, 36, 0.012), S(-24, 48, 0.046), S(-6, 50, 0.07), S(14, 42, 0.08)], 0.021, { ton: 0.45, anneaux: 6 }), M([S(170, 72, 0.014), S(-168, 80, 0.04), S(-140, 76, 0.058), S(-118, 68, 0.066)], 0.024, { ton: 0.3, anneaux: 6 }),
    ],
  }),
  // Longue, attachée haut : tirée en arrière, une frange de côté et une mèche libre sur la tempe.
  queue: () => {
    const N = [0, 0.322, -0.196], tire = (lon, lat, w, ton, haut = 0.45) => M([S(lon, lat, 0.004), S(lon + (150 - lon) * 0.24, lat + (34 - lat) * haut, 0.02), S(lon + (170 - lon) * 0.62, lat + (34 - lat) * 0.85, 0.022), N], w, { racine: 0.75, pointe: 0.3, ton, anneaux: 7 });
    return {
      calotte: calotte(0.01, 0.002),
      meches: [
        M([S(178, -52, 0.004), S(180, -20, 0.018), S(180, 8, 0.02), N], 0.036, { racine: 0.8, pointe: 0.35, ton: -0.2, anneaux: 6 }),
        ...[[24, 25, 0.036, 0.25, 0.9], [44, 18, 0.036, -0.1, 0.8], [57, -4, 0.036, 0.2, 0.7], [70, -30, 0.036, -0.15, 0.6], [108, -28, 0.034, 0.1, 0.6], [140, -46, 0.036, -0.1, 0.6]].flatMap(([lon, lat, w, ton, h]) => { const m = tire(lon, lat, w, ton, h); return [m, { ...reflet(m), ton: -ton }]; }),
        ...deuxCotes(M([S(13, 27, 0.004), S(18, 50, 0.014), S(40, 74, 0.015), S(140, 74, 0.015), S(166, 54, 0.017), N], 0.036, { racine: 0.75, pointe: 0.35, ton: -0.05, anneaux: 7 })),
        M([S(0, 27, 0.004), S(0, 50, 0.016), S(0, 78, 0.016), S(180, 78, 0.016), S(180, 56, 0.018), N], 0.036, { racine: 0.8, pointe: 0.35, ton: 0.1 }),
        // la queue : cinq grosses mèches qui rebondissent
        M([[0, 0.318, -0.2], [0, 0.362, -0.245], [0.004, 0.33, -0.318], [0.012, 0.215, -0.352], [0.02, 0.09, -0.33], [0.002, -0.03, -0.315], [-0.026, -0.1, -0.335]], 0.06, { ferme: true, epais: 0.034, racine: 0.4, ton: 0.25, anneaux: 10, haut: 1 }),
        M([[0.01, 0.32, -0.2], [0.045, 0.35, -0.24], [0.066, 0.29, -0.3], [0.066, 0.18, -0.32], [0.052, 0.075, -0.303], [0.064, 0.0, -0.31]], 0.05, { ferme: true, epais: 0.03, racine: 0.4, ton: -0.1 }),
        M([[-0.01, 0.32, -0.2], [-0.045, 0.35, -0.24], [-0.066, 0.285, -0.3], [-0.064, 0.17, -0.32], [-0.052, 0.05, -0.303], [-0.068, -0.03, -0.31]], 0.05, { ferme: true, epais: 0.03, racine: 0.4, ton: -0.25 }),
        M([[0, 0.31, -0.2], [0, 0.32, -0.23], [0.02, 0.24, -0.262], [0.03, 0.12, -0.262], [0.03, 0.0, -0.268], [0.045, -0.065, -0.285]], 0.05, { ferme: true, epais: 0.026, racine: 0.4, ton: -0.35 }),
        // la frange, ramenée vers la tempe gauche, et une mèche fine à droite
        M([S(-16, 36, 0.012), S(4, 34, 0.028), S(24, 23, 0.034), S(42, 7, 0.031), S(54, -14, 0.025), [0.146, 0.158, 0.06], [0.135, 0.115, 0.08]], 0.03, { ton: 0.35, racine: 0.7 }),
        M([S(-12, 34, 0.012), S(-26, 28, 0.027), S(-42, 13, 0.029), S(-53, -8, 0.025), [-0.143, 0.156, 0.07], [-0.13, 0.11, 0.084]], 0.019, { ton: 0.3 }),
      ],
      lien: tore([0, 0.33, -0.212], 0.03, 0.0125, { axe: [0, 0.75, -1], aplat: 1.5 }),
      longs: (x, y, z) => { if (z > -0.19 || (y > 0.3 && z > -0.235)) return { head: 1 }; const a = doux(y, 0.28, 0.2), b = doux(y, 0.16, 0.05); return { natte1: 1 - a, natte2: a * (1 - b), natte3: a * b }; },
    };
  },
  // Longue et libre : raie à droite, de grandes ondes qui tombent sur les épaules et dans le dos.
  libre: () => ({
    calotte: calotte(0.011),
    meches: [
      // rideau du dos
      ...[[178, 0.0, 0.07, 0], [146, 0.082, 0.068, -0.2], [-146, -0.082, 0.068, 0.15], [116, 0.138, 0.062, 0.1], [-116, -0.136, 0.062, -0.15]].map(([lon, x, w, ton], i) => M(onde([S(-30, 70, 0.006), S(lon, 52, 0.022), S(lon, 4, 0.032), [x * 1.04, 0.09, -0.2 + abs(x) * 0.62], [x * 1.12, -0.03, -0.205 + abs(x) * 0.6], [x * 1.05, -0.15, -0.22 + abs(x) * 0.62], [x * 1.12, -0.235 + abs(x) * 0.35, -0.24 + abs(x) * 0.62]], 0.02, i * 1.7, 3), w, { ferme: true, epais: 0.024, ton, anneaux: 10, racine: 0.4 })),
      // mèches du dessus du dos
      M(onde([S(-32, 74, 0.01), S(150, 60, 0.032), S(162, 14, 0.044), [0.03, 0.09, -0.236], [0.034, -0.02, -0.238], [0.022, -0.12, -0.248], [0.038, -0.19, -0.262]], 0.021, 0.6, 3), 0.058, { ferme: true, epais: 0.022, ton: 0.35, anneaux: 10, racine: 0.4 }),
      M(onde([S(-36, 72, 0.01), S(-150, 58, 0.032), S(-162, 14, 0.044), [-0.04, 0.09, -0.234], [-0.038, -0.02, -0.236], [-0.05, -0.11, -0.246], [-0.038, -0.17, -0.26]], 0.021, 2.4, 3), 0.058, { ferme: true, epais: 0.022, ton: 0.2, anneaux: 10, racine: 0.4 }),
      // grande vague de gauche : elle passe sur le front et retombe devant l'épaule
      M([S(-34, 62, 0.01), S(46, 68, 0.034), S(86, 38, 0.044), [0.179, 0.2, -0.03], [0.186, 0.1, -0.026], [0.164, 0.0, -0.014], [0.19, -0.085, 0.024]], 0.06, { ferme: true, epais: 0.026, ton: -0.05, anneaux: 10, racine: 0.4 }),
      M([S(-32, 48, 0.01), S(10, 56, 0.036), S(48, 40, 0.05), [0.162, 0.25, 0.058], [0.182, 0.165, 0.034], [0.162, 0.08, 0.036], [0.18, 0.0, 0.066], [0.156, -0.066, 0.1]], 0.052, { ferme: true, epais: 0.024, ton: 0.3, anneaux: 11, racine: 0.45 }),
      M([S(-26, 34, 0.008), S(2, 38, 0.032), S(30, 26, 0.042), S(50, 6, 0.036), [0.156, 0.19, 0.074], [0.15, 0.13, 0.082]], 0.028, { ton: 0.45, racine: 0.6 }),
      // côté droit : passé derrière l'oreille
      M([S(-34, 38, 0.008), S(-54, 30, 0.022), S(-74, 16, 0.026), S(-96, 8, 0.03), S(-116, -10, 0.032), [-0.164, 0.08, -0.12], [-0.154, -0.02, -0.12], [-0.178, -0.1, -0.09]], 0.045, { ferme: true, epais: 0.024, ton: 0.25, anneaux: 11, racine: 0.6 }),
      M([S(-34, 56, 0.008), S(-66, 50, 0.026), S(-100, 34, 0.034), S(-118, 6, 0.04), [-0.172, 0.09, -0.15], [-0.152, -0.02, -0.16], [-0.18, -0.12, -0.14]], 0.054, { ferme: true, epais: 0.024, ton: -0.1, anneaux: 10, racine: 0.5 }),
      M([S(-30, 32, 0.008), S(-42, 22, 0.026), S(-52, 2, 0.026), [-0.143, 0.17, 0.076], [-0.14, 0.12, 0.084]], 0.017, { ton: 0.4 }),
      // volume du dessus
      M([S(-30, 68, 0.012), S(60, 84, 0.036), S(118, 60, 0.044), S(128, 26, 0.046), [0.158, 0.13, -0.142]], 0.044, { ton: 0.15, anneaux: 7 }),
    ],
    longs: (x, y) => { const t = 0.72 * doux(y, 0.09, -0.12); return { head: 1 - t, chest: t }; },
  }),
  // Tresses : raie au milieu, deux nattes qui passent devant les épaules, quelques mèches folles au front.
  tresses: () => {
    const natte = (() => {   // grains de blé posés en chevrons le long d'une courbe
      const C = courbe([[0.146, 0.118, -0.034], [0.168, 0.06, -0.008], [0.168, 0.0, 0.058], [0.15, -0.062, 0.128], [0.134, -0.138, 0.168], [0.126, -0.215, 0.184]], 12), L = [0]; for (let i = 1; i < C.length; i++) L.push(L[i - 1] + hypot(...C[i].map((v, k) => v - C[i - 1][k])));
      const en = (l) => { let i = 0; while (i < C.length - 2 && L[i + 1] < l) i++; const f = min(1.3, (l - L[i]) / (L[i + 1] - L[i])); return C[i].map((v, k) => v + (C[i + 1][k] - v) * f); }, n = 11, pas = L.at(-1) / n, grains = [];
      for (let i = 0; i < n; i++) for (const c of [1, -1]) {
        const l = (i + (c > 0 ? 0 : 0.5)) * pas, a = en(l), b = en(l + pas * 1.35), t = unite(b.map((v, k) => v - a[k])), dev = unite([0.45, 0.2, 1].map((v, k) => v - t[k] * (0.45 * t[0] + 0.2 * t[1] + t[2]))), cote = croix(t, dev), r = 0.03 * (1 - 0.3 * (l / L.at(-1)));
        const P = [a.map((v, k) => v + cote[k] * c * r * 0.72 - t[k] * 0.004), a.map((v, k) => v + (b[k] - v) * 0.45 + cote[k] * c * r * 0.62 + dev[k] * r * 0.34), b.map((v, k) => v - cote[k] * c * r * 0.18 + dev[k] * r * 0.1)];
        grains.push(M(P, r * 0.62, { ferme: true, fine: true, epais: r * 0.66, racine: 0.6, pointe: 0.25, anneaux: 3, ton: c * 0.25, haut: dev }));
      }
      return grains;
    })();
    return {
      calotte: calotte(0.012),
      meches: [
        ...deuxCotes(
          M([S(170, 72, 0.006), S(154, 40, 0.024), S(138, 6, 0.026), S(118, -24, 0.018), [0.14, 0.112, -0.05]], 0.046, { racine: 0.75, pointe: 0.4, anneaux: 6, ton: -0.15 }),
          M([S(176, 40, 0.004), S(166, 6, 0.02), S(150, -24, 0.02), S(128, -40, 0.014), [0.136, 0.106, -0.052]], 0.04, { racine: 0.8, pointe: 0.4, anneaux: 6, ton: 0.15 }),
          M([S(178, 0, 0.004), S(172, -26, 0.016), S(152, -48, 0.012), [0.126, 0.1, -0.05]], 0.034, { racine: 0.8, pointe: 0.4, anneaux: 6, ton: -0.1 }),
          M([S(6, 76, 0.006), S(92, 66, 0.026), S(112, 32, 0.03), S(108, 0, 0.026), [0.148, 0.125, -0.042]], 0.044, { racine: 0.75, pointe: 0.4, anneaux: 6, ton: 0.1 }),
          M([S(3, 52, 0.006), S(52, 56, 0.028), S(82, 34, 0.032), S(94, 8, 0.028), [0.151, 0.135, -0.036]], 0.042, { racine: 0.75, pointe: 0.4, anneaux: 6, ton: -0.1 }),
          M([S(2, 28, 0.004), S(28, 38, 0.026), S(58, 28, 0.032), S(78, 10, 0.028), [0.153, 0.145, -0.03]], 0.036, { racine: 0.7, pointe: 0.4, anneaux: 6, ton: 0.3 }),
          ...natte,
          M([[0.127, -0.212, 0.184], [0.124, -0.25, 0.194], [0.118, -0.3, 0.192]], 0.024, { ferme: true, epais: 0.022, racine: 0.5, ton: 0.2, anneaux: 5, haut: [0.3, 0.2, 1] }),
        ),
        M([S(3, 26, 0.008), S(14, 22, 0.03), S(24, 8, 0.03), S(26, -6, 0.022)], 0.014, { ton: 0.35, anneaux: 6 }), M([S(-3, 26, 0.008), S(-18, 24, 0.03), S(-32, 12, 0.032), S(-38, -8, 0.022)], 0.016, { ton: 0.35, anneaux: 6 }),
      ],
      lien: miroir(union(tore([0.1265, -0.212, 0.1845], 0.0175, 0.0095, { axe: [0.05, -1, 0.2], aplat: 1.7 }), tore([0.149, 0.112, -0.032], 0.023, 0.009, { axe: [0.35, -1, 0.4], aplat: 1.6 }))),
      longs: (x, y) => { const t = doux(y, 0.06, -0.1); return { head: 1 - t, chest: t }; },
    };
  },
  // Crépue : dégradé court sur les côtés, volume rond et bouclé dessus.
  crepue: () => {
    const base = fondre(0.05, ellipsoide([0, 0.352, -0.028], [0.163, 0.118, 0.172]), boite([0, 0.375, -0.03], [0.122, 0.09, 0.128], 0.075));
    const boucles = [], n = 150;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 1.28, a = i * 2.39996, q = Math.sqrt(max(0, 1 - y * y)), d = [q * sin(a) * 0.2, 0.352 + y * 0.16, -0.028 + q * cos(a) * 0.2], p = poser(base, d, 0.0035 + 0.003 * bruit(i, 2, 5));
      if (p[1] < ligne(lonDe(p[0], p[2])) + 0.03) continue;
      boucles.push(ellipsoide(p, [0.0225, 0.0175, 0.0225].map((v) => v * (1 + 0.12 * bruit(i * 3.1, 1, 7))), [25 * bruit(i, 9, 1), i * 40, 20 * bruit(i, 3, 3)]));
    }
    return { cheveux: fondre(0.02, habit(CRANE, { region: naissance(0), epaisseur: (x, y) => 0.0055 + 0.012 * doux(y, 0.17, 0.3), bord: 0.004 }), garder(0.012, fondre(0.006, base, ...boucles), champ((x, y, z) => ligne(lonDe(x, z)) + 0.006 + 0.03 * doux(abs(lonDe(x, z)), 45, 80) - y, { pente: 1.6 }))), crepue: true };
  },
  // Rasée : juste l'ombre des cheveux sur le crâne.
  rasee: () => ({ cheveux: habit(CRANE, { region: naissance(0.004), epaisseur: 0.0032, bord: 0.003 }), rasee: true,
    // maillée directement : le bord suit la naissance des cheveux sans une dent
    maille: () => coque((u, v) => { const lon = u * 180, b = Math.asin(max(-0.99, min(0.99, (ligne(lon) + 0.004 - C0[1]) / R0[1]))) * 180 / PI, lat = b + (89 - b) * v; const p = S(lon, lat, 0.0052 * doux(v, -0.12, 0.05)); return v < 0.001 ? [p[0], ligne(lon) + 0.004, p[2]] : p; }, 40, 7, { centre: C0, e: 0.006, ferme: true }) }),
};
export const NOMS_COIFFURES = Object.keys(COIFFURES);

/** Peinture commune : pointes et dessus clairs, creux sombres, arêtes éclaircies, une nuance par mèche. */
const peintureCheveux = (V, genre) => (s) => {
  const [x, y, z] = versTete(genre, s.x, s.y, s.z), brin = bruit(x * 34, y * 7, z * 34) * 0.5 + bruit(x * 14 + 5, y * 5, z * 14) * 0.5;
  const t = 0.3 + 0.16 * brin + 0.3 * doux(s.ny, -0.2, 0.9) * doux(s.ao, 0.4, 0.95) + 0.5 * arete(V, s, 0.007) - 0.2 * (1 - s.ao) + 0.12 * doux(y, 0.1, -0.15);
  return [max(0, min(1, t)), max(0, min(1, (s.ao - 0.12) / 0.8)), 0];
};

/** Peinture d'une mèche taillée : racine et bords sombres, arête et pointe claires, une nuance par mèche. */
const peintMeche = (p, t, c, ton, n) => {
  const v = bruit(p[0] * 30, p[1] * 9, p[2] * 30), clair = 0.16 + 0.34 * c + 0.2 * ton + 0.24 * doux(t, 0.3, 1) + 0.08 * v + 0.12 * doux(n[1], 0, 0.9);
  return [max(0, min(1, clair)), max(0, min(1, (0.42 + 0.58 * doux(t, 0, 0.35)) * (0.5 + 0.5 * doux(c, 0, 0.5)))), 0];
};
const OS_CHEVEUX = ['head', 'neck', 'chest', 'natte1', 'natte2', 'natte3'];

/** Coiffure finie, posée sur un genre. casque, bonnet : volumes qui la recouvrent (les triangles cachés sont notés dans masques). */
export function pieceCheveux(nom, genre, { casque = null, calotte: bonnet = null } = {}) {
  const c = coiffure(nom), m = corpsDe(genre).m, crane = surCorps(genre, CRANE), pieces = [], poids = { seul: 'head' }, k = m.tete, place = (p) => [p[0] * k, p[1] * k + m.menton, p[2] * k + 0.012];
  const masques = casque ? { 'tete/plaques': casque, 'tete/depart': bonnet } : undefined, cheveux = c.cheveux || c.calotte, V = surCorps(genre, cheveux), visage = surCorps(genre, ellipsoide([0, 0.15, 0.03], [0.12, 0.13, 0.1]));
  const bord = (x, y, z) => { const q = versTete(genre, x, y, z); return abs(q[1] - ligne(lonDe(q[0], q[2]))) < 0.02 ? 8 : 0.6; };
  const p = c.maille ? placerPiece(fabriquer({ nom: 'cheveux', maillage: c.maille(), ao: false, ombre: 0, nomZone: 'crane', contour: 0, poids, couleur: (s) => [0, 0, 0.2 * doux(s.ny, 0.3, 1)] }), { s: k, t: [0, m.menton, 0.012] }) : fabriquer({
    nom: 'cheveux', champ: V, maille: c.meches || c.rasee ? 0.0045 : 0.0052, triangles: c.rasee ? 760 : c.crepue ? 1900 : 420, ao: c.crepue ? union(V, corpsDe(genre).torse, visage) : c.rasee ? undefined : false, portee: 0.045, ombre: 0,
    nomZone: c.rasee ? 'crane' : c.crepue ? 'boucles' : 'cheveux', importance: c.crepue ? undefined : bord, caches: [crane.gonfle(c.rasee ? 0.0005 : 0.004)], poids, masques, marge: 0, contour: c.rasee ? 0 : c.crepue ? null : 0.35,
    couleur: c.rasee ? (s) => [0, 0.5 * (1 - s.ao), 0.2 * doux(s.ny, 0.3, 1)] : c.crepue ? peintureCheveux(V, genre) : (s) => [0.16 + 0.14 * doux(s.ny, 0.2, 0.9), 0.42 + 0.3 * doux(s.ny, 0.1, 0.9), 0],
  });
  if (masques && c.maille) p.masques = Object.fromEntries(Object.entries(masques).map(([n, v]) => [n, masqueCaches(p, v, 0)]));
  pieces.push(p);
  if (c.meches) {
    const q = pieceMeches('meches', c.meches.map((t) => mecheTaillee(t.haut && t.haut.length ? t.haut : CRANE, t)), { zone: 'cheveux', peint: peintMeche, place });
    if (masques) q.masques = Object.fromEntries(Object.entries(masques).map(([n, v]) => [n, masqueCaches(q, v, 0)]));
    pieces.push(q);
  }
  if (c.lien) pieces.push(fabriquer({ nom: 'lien', champ: surCorps(genre, c.lien), maille: 0.004, triangles: nom === 'tresses' ? 140 : 80, couleur: 0x8c4a2c, nomZone: 'cuir', ao: false, poids }));
  if (c.longs) for (const q of pieces) if (q !== p) poidsFonction(q, OS_CHEVEUX, (x, y, z) => c.longs(...versTete(genre, x, y, z)));
  return pieces;
}

// ───────── Barbes ─────────

/** Barbe posée sur un visage d'homme : 'courte' ou 'longue'. */
export function volumeBarbe(nom, visage) {
  const t = teteDe(visage, 'homme'), V = t.avecLevres, { bouche, L } = t, longue = nom === 'longue';
  const bord = champ((x, y, z) => {
    const ax = abs(x), joue = 0.099 + 0.42 * max(0, ax - 0.052) + 1.5 * max(0, ax - 0.118);                       // haut : de la moustache aux favoris
    const h = y - bouche(x), trou = max(abs(h + 0.0045) - 0.0155 * Math.sqrt(max(0, 1 - (x / (L * 0.96)) ** 2)) , ax - L * 0.96);
    return max(max((y - joue) * 0.8, -0.05 - z), -trou, 0.0 - y - 0.03);
  }, { pente: 1.6 });
  const peau = habit(V, { region: bord, epaisseur: (x, y, z) => 0.0115 - 0.0085 * doux(y, 0.115, 0.165) + 0.012 * doux(y, 0.075, 0.015) * doux(z, 0.02, 0.09), bord: 0.005 });
  const M = (pts, large, o = {}) => touffe(pts.map((p) => (p.length > 3 ? poser(V, p.slice(0, 3), p[3]) : p)), { large, epais: large * 0.55, crane: V, ...o });
  const bx = L + 0.012;
  const moustache = [1, -1].map((k) => M([[0.006 * k, min(0.106, t.yNez - 0.021), 0.15, 0.007], [0.024 * k, min(0.104, t.yNez - 0.021), 0.145, 0.012], [bx * k, 0.088 + 0.002, 0.13, 0.013], [(bx + 0.014) * k, 0.06, 0.115, longue ? 0.02 : 0.01]], 0.0145, { n: 2, racine: 0.7, serre: 0.5 }));
  const cote = [1, -1].flatMap((k) => [
    M([[0.143 * k, 0.182, 0.0, 0.0005], [0.134 * k, 0.12, 0.02, 0.014], [0.115 * k, 0.06, 0.035, 0.018], [0.09 * k, 0.012, 0.055, longue ? 0.034 : 0.018]], 0.03, { n: 2, racine: 0.22 }),
    M([[0.113 * k, 0.122, 0.07, 0.004], [0.1 * k, 0.076, 0.075, 0.015], [0.078 * k, 0.03, 0.085, 0.02], [0.056 * k, -0.012, 0.095, longue ? 0.04 : 0.016]], 0.031, { n: 3 }),
    M([[0.078 * k, 0.1, 0.11, 0.004], [0.068 * k, 0.056, 0.11, 0.015], [0.046 * k, 0.012, 0.115, 0.02], [0.03 * k, -0.026, 0.115, longue ? 0.034 : 0.012]], 0.028, { n: 2 }),
  ]);
  const B = ellipsoide([0, 0.0, 0.04], [0.09, 0.2, 0.09]);
  const menton = longue
    ? [touffe([[0, 0.034, 0.138], [0, 0.0, 0.156], [0.0, -0.07, 0.162], [0.0, -0.15, 0.165], [0, -0.2, 0.168]], { large: 0.05, epais: 0.034, n: 3, crane: B, serre: 0.55, inegal: 0.16 }),
      ...[1, -1].map((k) => touffe([[0.045 * k, 0.03, 0.128], [0.052 * k, -0.03, 0.138], [0.044 * k, -0.09, 0.146], [0.024 * k, -0.15, 0.154]], { large: 0.032, epais: 0.026, n: 2, crane: B, serre: 0.5 }))]
    : [touffe([[0, 0.036, 0.138], [0, 0.01, 0.153], [0, -0.024, 0.143], [0, -0.042, 0.13]], { large: 0.036, epais: 0.017, n: 3, crane: V, serre: 0.5 })];
  // la bouche reste libre : ni poil ni touffe devant les lèvres
  const libre = champ((x, y, z) => { if (z < 0.09) return 0.05; const h = y - bouche(x); return max(abs(h + 0.006) - 0.0145 * Math.sqrt(max(0, 1 - (x / (L * 0.98)) ** 2)), abs(x) - L * 0.98); }, { pente: 1.6 });
  return { barbe: creuser(0.004, fondre(0.004, peau, ...moustache, ...cote, ...menton), libre), lien: longue ? tore([0, -0.118, 0.158], 0.041, 0.0085, { axe: 'y', aplat: 1.8 }).etire(1.12, 1, 0.98) : null };
}
export function pieceBarbe(nom, visage) {
  const b = volumeBarbe(nom, visage), V = surCorps('homme', b.barbe), t = surCorps('homme', teteDe(visage, 'homme').avecLevres);
  const r = [fabriquer({ nom: 'barbe', champ: V, maille: 0.0046, triangles: 600, ao: union(V, t), portee: 0.04, ombre: 0, nomZone: 'cheveux', caches: [t], couleur: peintureCheveux(V, 'homme'), poids: { seul: 'head' } })];
  if (b.lien) r.push(fabriquer({ nom: 'anneau', champ: surCorps('homme', b.lien), maille: 0.004, triangles: 90, couleur: 0xd9a24a, nomZone: 'laiton', ao: false, poids: { seul: 'head' } }));
  return r;
}
