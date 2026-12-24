// Coiffures et barbes : une calotte bien nette, puis de grandes mèches dessinées une par une (meches.js),
// posées sur le crâne commun à tous les visages.
import { boule, tore, champ, fondre, garder, plan, poser, courbe, doux, versRgb } from '../../src/render/sculpt.js';
import { borne, lerp, relief } from './outils.js';
import { aLaTete, MESURES } from './corps.js';
import { CRANE, hauteurFront } from './visage.js';
import { Meches } from './meches.js';

const D = Math.PI / 180, C0 = [0, 0.035, -0.012];
/** Point autour du crâne : azimut (0 devant, 90 sa gauche, 180 derrière), hauteur (90 = sommet), en degrés. */
const S = (az, el, r = 0.125) => [C0[0] + r * Math.cos(el * D) * Math.sin(az * D), C0[1] + r * Math.sin(el * D), C0[2] + r * Math.cos(el * D) * Math.cos(az * D)];
let graine = 1;
const alea = (a, b) => { graine = (graine * 16807) % 2147483647; return a + ((b - a) * graine) / 2147483647; };

/** Calotte : part de la ligne des cheveux et couvre le crâne. epais(g, v) : épaisseur au-dessus du crâne ; monte : décale la ligne. */
function calotte(m, epais = () => 0.008, { nu = 36, nv = 5, monte = () => 0, trait = 0.35 } = {}) {
  const bord = [];
  for (let i = 0; i < nu; i++) {
    const g = (i / nu) * 2 * Math.PI, ga = g > Math.PI ? 2 * Math.PI - g : g, y = hauteurFront(ga) + monte(ga); let r = 0.16;
    for (let q = 0; q < 40; q++) { const d = CRANE.d(Math.sin(g) * r, y, Math.cos(g) * r); if (Math.abs(d) < 1e-5) break; r -= d * 0.8; }
    const p = [Math.sin(g) * r, y, Math.cos(g) * r], d = [p[0] - C0[0], p[1] - C0[1], p[2] - C0[2]], h = Math.hypot(d[0], d[2]);
    bord.push({ ga, el: Math.atan2(d[1], h), az: Math.atan2(d[0], d[2]) });
  }
  return m.nappe((u, v) => {
    const b = bord[Math.round(u * nu) % nu], w = v === 0 ? 0 : v === 1 / nv ? 0.045 : 0.045 + 0.955 * ((v - 1 / nv) / (1 - 1 / nv)) ** 1.05, el = lerp(b.el, Math.PI / 2, w);
    const p = [C0[0] + 0.13 * Math.cos(el) * Math.sin(b.az), C0[1] + 0.13 * Math.sin(el), C0[2] + 0.13 * Math.cos(el) * Math.cos(b.az)];
    return [...p, v === 0 ? -0.0025 : epais(b.ga, w), v === 0 ? 0 : trait * doux(b.ga, 1.2, 1.8), 0.3 + 0.35 * (Math.round(u * nu) % 2)];
  }, nu, nv);
}

// ───────── Coiffures : elles remplissent un tas de mèches, dans le repère de la tête ─────────

function courte(m) {   // raie à gauche, grandes mèches rejetées en arrière et vers sa droite, côtés courts, épis derrière
  calotte(m, (g, w) => 0.006 + 0.004 * doux(w, 0.1, 0.5));
  const k = (pts, l, colle, t, o = {}) => m.meche(pts, { l, e: l * 0.48, colle, t, n: 6, ...o }), epi = { n: 6, racine: 0.7, ventre: 0.25 };
  // nuque : deux rangs de pointes, du bas vers le haut (ceux du dessus recouvrent)
  for (const [a, da, e1, l, t] of [[182, 12, -47, 0.026, 0.45], [153, 12, -43, 0.024, 0.2], [-150, 8, -43, 0.024, 0.75], [127, 12, -31, 0.022, 0.6], [-126, 6, -29, 0.022, 0.35]]) k([S(a - da, 6), S(a - da * 0.6, -14), S(a, -30), S(a + da, e1)], l, [0.008, 0.016, 0.012, 0.005], t, epi);
  for (const [a, da, e1, l, t] of [[168, 14, -27, 0.032, 0.85], [-160, 14, -29, 0.032, 0.3], [138, 14, -20, 0.03, 0.4], [-130, 10, -20, 0.03, 0.9], [110, 12, -8, 0.024, 0.75], [-104, 6, -6, 0.022, 0.5]]) k([S(a - da * 1.4, 36), S(a - da, 14), S(a, -4), S(a + da, e1)], l, [0.01, 0.023, 0.02, 0.008], t, epi);
  // côtés : couchés vers l'arrière, au-dessus de l'oreille
  k([S(38, 21), S(58, 23), S(80, 17), S(103, 8)], 0.019, [0.002, 0.014, 0.014, 0.008], 0.5);
  k([S(-50, 18), S(-68, 18), S(-88, 13), S(-108, 5)], 0.018, [0.002, 0.014, 0.014, 0.008], 0.7);
  k([S(40, 38), S(66, 40), S(94, 29), S(120, 12)], 0.024, [0.004, 0.02, 0.02, 0.011], 0.25);
  // couronne : du sommet vers l'arrière
  k([S(46, 56), S(94, 62), S(130, 40), S(148, 10)], 0.033, [0.008, 0.025, 0.026, 0.012], 0.65, { n: 7 });
  k([S(60, 74), S(150, 74), S(172, 44), S(184, 12)], 0.036, [0.008, 0.027, 0.03, 0.013], 0.35, { n: 7 });
  k([S(-40, 84), S(-140, 70), S(-152, 40), S(-150, 6)], 0.036, [0.012, 0.029, 0.029, 0.013], 0.8, { n: 7 });
  // dessus : de la raie vers sa droite et l'arrière, la plus haute devant
  k([S(44, 50), S(10, 74), S(-76, 66), S(-108, 40), S(-120, 18)], 0.031, [0.004, 0.03, 0.032, 0.026, 0.013], 0.45, { n: 8 });
  k([S(36, 36), S(12, 58), S(-46, 62), S(-82, 42), S(-100, 20)], 0.031, [0.002, 0.034, 0.036, 0.028, 0.013], 0.9, { n: 8 });
  k([S(27, 24), S(9, 43), S(-26, 50), S(-60, 36), S(-86, 16)], 0.029, [-0.002, 0.033, 0.036, 0.027, 0.012], 0.6, { n: 8 });
  k([S(6, 21), S(-10, 34), S(-34, 36), S(-58, 24), S(-78, 8)], 0.0235, [-0.002, 0.023, 0.026, 0.019, 0.01], 0.85, { n: 7 });
  // une mèche s'échappe sur le front
  k([S(20, 26), S(6, 33), S(-7, 27), S(-15, 15, 0.13)], 0.0125, [0.012, 0.03, 0.026, 0.0135], 1, { n: 6 });
}

const pendre = (depuis, derriere) => (x, y, z) => { const f = doux(z, derriere, derriere - 0.03) * doux(y, depuis + 0.03, depuis - 0.05), W = [1 - f, 0, 0, 0], e = borne((-y - 0.02) / 0.12, 0, 1.999), j = Math.floor(e); W[1 + j] += f * (1 - (e - j)); W[2 + j] += f * (e - j); return W; };

function attachee(m) {   // tirée en arrière, queue de cheval, deux mèches libres devant
  calotte(m, (g, w) => 0.006 + 0.003 * doux(w, 0.1, 0.5));
  const no = S(180, 27), k = (pts, l, colle, t, o = {}) => m.meche(pts, { l, e: l * 0.42, colle, t, n: 7, pointe: 0.35, racine: 0.6, ...o });
  for (const s of [-1, 1]) {
    k([S(150 * s, -46), S(164 * s, -30), S(174 * s, -4), no], 0.021, [-0.001, 0.011, 0.012, 0.011], s > 0 ? 0.3 : 0.6, { n: 5 });
    k([S(122 * s, -26), S(140 * s, -12), S(162 * s, 8), no], 0.022, [-0.001, 0.012, 0.013, 0.012], s > 0 ? 0.7 : 0.2, { n: 5 });
    k([S(92 * s, 0), S(112 * s, 12), S(146 * s, 22), no], 0.022, [-0.001, 0.013, 0.014, 0.013], s > 0 ? 0.4 : 0.8, { n: 6 });
    k([S(56 * s, 13), S(82 * s, 28), S(128 * s, 36), no], 0.026, [-0.002, 0.015, 0.016, 0.014], s > 0 ? 0.9 : 0.35);
    k([S(38 * s, 22), S(58 * s, 44), S(124 * s, 54), no], 0.028, [-0.002, 0.018, 0.018, 0.015], s > 0 ? 0.25 : 0.7);
    k([S(17 * s, 23), S(24 * s, 50), S(150 * s, 74), no], 0.027, [-0.002, 0.021, 0.021, 0.016], s > 0 ? 0.65 : 0.45);
  }
  k([S(0, 21), S(0, 50), S(180, 84), no], 0.022, [-0.002, 0.024, 0.024, 0.018], 0.95);
  // la queue : grosse, en trois mèches de longueurs différentes
  const q = (x, l, L, z, t, e) => m.meche([[x * 0.2, no[1] + 0.004, no[2] - 0.004], [x * 0.8, no[1] + 0.018, no[2] - 0.05 + z * 0.5], [x * 1.5 + 0.004, no[1] - 0.07, no[2] - 0.084 + z], [x * 1.6 - 0.008, no[1] - L * 0.62, no[2] - 0.058 + z], [x * 0.6 + 0.022, no[1] - L, no[2] - 0.044 + z * 0.3]], { l, e: l * e, haut: [x * 10, 0.25, -1], racine: 0.45, t, n: 8, trait: 0.7 });
  q(-0.022, 0.024, 0.3, 0.008, 0.8, 0.7); q(0.024, 0.024, 0.33, 0.006, 0.25, 0.7); q(0.001, 0.031, 0.385, -0.006, 0.55, 0.75);
  const lien = tore([0, no[1] + 0.003, no[2] - 0.012], 0.0165, 0.0095, { axe: [0, 0.28, -1], aplat: 1.5 });
  m.volume(lien, { maille: 0.0045, triangles: 130, couleur: versRgb(0x8a4f2a), zone: 'lien', trait: 0.8 });
  // mèches libres devant le visage
  m.meche([S(24, 23), S(42, 30), S(58, 17), [0.102, -0.006, 0.05], [0.09, -0.066, 0.062]], { l: 0.0125, e: 0.006, colle: [-0.001, 0.026, 0.019, null, null], t: 0.85, n: 8 });
  m.meche([S(-26, 23), S(-46, 28), S(-62, 14), [-0.103, -0.03, 0.05]], { l: 0.0105, e: 0.0055, colle: [-0.001, 0.024, 0.017, null], t: 0.6, n: 7 });
  return { os: pendre(0.05, -0.15) };
}

function libre(m) {   // longue, raie de côté, en grandes ondes jusqu'aux omoplates
  calotte(m, (g, w) => 0.006 + 0.004 * doux(w, 0.1, 0.5), { nv: 4 });
  const r = 22, k = (pts, l, colle, t, o = {}) => m.meche(pts, { l, e: l * 0.4, colle, t, n: 9, racine: 0.8, ventre: 0.4, trait: 0.6, ...o }), nn = null;
  // derrière : un rang profond, puis quatre grandes mèches ondulées par-dessus
  for (const [x, L, t] of [[-0.07, 0.31, 0.1], [0.07, 0.325, 0.2], [0, 0.36, 0.15]]) k([S(180 - x * 700, 40), S(180 - x * 640, 2), [x * 1.1, -0.09, -0.125], [x * 1.3, -0.2, -0.135], [x * 0.9, 0.035 - L, -0.128]], 0.0538, [0, 0.018, nn, nn, nn], t, { n: 6 });
  k([S(-100, 74), S(-150, 44), S(-148, 6), [-0.082, -0.09, -0.118], [-0.098, -0.19, -0.13], [-0.066, -0.29, -0.132]], 0.0417, [0, 0.026, 0.025, nn, nn, nn], 0.45);
  k([S(100, 70), S(146, 44), S(144, 6), [0.086, -0.08, -0.116], [0.078, -0.18, -0.134], [0.092, -0.275, -0.128]], 0.0417, [0, 0.026, 0.025, nn, nn, nn], 0.85);
  k([S(-150, 84), S(-168, 48), S(-164, 4), [-0.034, -0.1, -0.146], [-0.05, -0.2, -0.163], [-0.018, -0.315, -0.146]], 0.0430, [0, 0.03, 0.028, nn, nn, nn], 0.7);
  k([S(150, 82), S(172, 50), S(166, 8), [0.04, -0.09, -0.147], [0.026, -0.2, -0.166], [0.05, -0.345, -0.144]], 0.0444, [0, 0.03, 0.028, nn, nn, nn], 0.3);
  // sa droite, côté large de la raie
  k([S(r + 6, 58), S(-60, 72), S(-104, 40), [-0.119, -0.03, -0.05], [-0.13, -0.14, -0.078], [-0.09, -0.255, -0.09]], 0.0417, [0, 0.032, 0.028, nn, nn, nn], 0.6);
  k([S(r + 3, 42), S(-16, 58), S(-68, 38), [-0.119, -0.012, 0.004], [-0.13, -0.11, -0.014], [-0.098, -0.225, -0.018]], 0.0403, [0, 0.036, 0.03, nn, nn, nn], 0.3);
  k([S(r, 26), S(-2, 40), S(-38, 30), [-0.1, 0.006, 0.054], [-0.113, -0.075, 0.042], [-0.09, -0.135, 0.05], [-0.1, -0.19, 0.066]], 0.0329, [0, 0.032, 0.029, nn, nn, nn, nn], 0.85, { n: 9 });
  // sa gauche, côté court
  k([S(r + 12, 60), S(88, 60), S(108, 30), [0.119, -0.04, -0.056], [0.128, -0.15, -0.082], [0.086, -0.265, -0.096]], 0.0403, [0, 0.028, 0.025, nn, nn, nn], 0.45);
  k([S(r + 7, 42), S(56, 46), S(82, 26), [0.118, -0.03, 0.0], [0.129, -0.12, -0.018], [0.096, -0.232, -0.024]], 0.0383, [0, 0.03, 0.025, nn, nn, nn], 0.9);
  k([S(r + 3, 26), S(44, 30), S(62, 18), [0.1, -0.012, 0.048], [0.107, -0.085, 0.042], [0.084, -0.14, 0.05], [0.095, -0.185, 0.066]], 0.0289, [0, 0.024, 0.021, nn, nn, nn, nn], 0.2, { n: 9 });
  return { os: pendre(-0.08, -0.04) };
}

function tresses(m) {   // raie au milieu, deux nattes devant les épaules et une grosse tresse dans le dos
  calotte(m, (g, w) => 0.007 + 0.003 * doux(w, 0.1, 0.5));
  const k = (pts, l, colle, t, o = {}) => m.meche(pts, { l, e: l * 0.42, colle, t, n: 6, racine: 0.55, pointe: 0.3, trait: 0.5, ...o });
  const no = S(180, -12);
  for (const s of [-1, 1]) {
    k([S(150 * s, -44), S(164 * s, -32), no], 0.022, [-0.001, 0.011, 0.011], s > 0 ? 0.3 : 0.6, { n: 4 });
    k([S(110 * s, 4), S(126 * s, 0), S(152 * s, -6), no], 0.025, [0.002, 0.013, 0.014, 0.012], s > 0 ? 0.7 : 0.25, { n: 5 });
    k([S(6 * s, 41), S(48 * s, 48), S(84 * s, 28), S(94 * s, 8)], 0.028, [0.008, 0.022, 0.019, 0.013], s > 0 ? 0.85 : 0.5);
    k([S(5 * s, 25), S(28 * s, 36), S(54 * s, 23), S(74 * s, 3)], 0.026, [-0.001, 0.022, 0.019, 0.013], s > 0 ? 0.45 : 0.7);
    k([S(3 * s, 60), S(74 * s, 64), S(126 * s, 32), S(156 * s, 6), no], 0.03, [0.011, 0.022, 0.02, 0.017, 0.013], s > 0 ? 0.3 : 0.85, { n: 7 });
    k([S(0, 72), S(120 * s, 82), S(163 * s, 40), S(170 * s, 12), no], 0.03, [0.013, 0.024, 0.023, 0.019, 0.014], s > 0 ? 0.65 : 0.4, { n: 7, racine: 0.8 });
    const l = courbe([[0.098 * s, 0.028, 0.03], [0.107 * s, -0.026, 0.036], [0.107 * s, -0.09, 0.048], [0.098 * s, -0.165, 0.064]], 8);
    m.tresse(l, 0.0195, 5, { fin: 0.72, trait: 0.6, face: [0.75 * s, 0, 0.66], ronde: true });
    m.meche([[0.099 * s, -0.16, 0.063], [0.097 * s, -0.187, 0.068], [0.088 * s, -0.214, 0.068]], { l: 0.0135, e: 0.011, haut: [s, 0, 0.5], racine: 0.7, t: 0.9, n: 4 });
  }
  const axe = courbe([[0, 0.0, -0.132], [0, -0.07, -0.15], [0.004, -0.17, -0.166], [0.01, -0.27, -0.164], [0.012, -0.335, -0.152]], 8);
  m.tresse(axe, 0.037, 6, { fin: 0.6, trait: 0.7, anneaux: 4 });
  m.meche([[0.012, -0.325, -0.153], [0.013, -0.37, -0.154], [0.006, -0.42, -0.142]], { l: 0.021, e: 0.015, haut: [0, 0, -1], racine: 0.6, t: 0.9, n: 5 });
  const z = { maille: 0.0045, couleur: versRgb(0xa23c2c), zone: 'lien', trait: 0.8 };
  m.volume(tore([0.012, -0.335, -0.152], 0.0145, 0.0072, { aplat: 1.5 }), { ...z, triangles: 110 });
  for (const s of [-1, 1]) m.volume(tore([0.099 * s, -0.163, 0.0635], 0.0085, 0.0055, { aplat: 1.4 }), { ...z, maille: 0.0035, triangles: 80 });
  return { os: pendre(-0.06, -0.1) };
}

function crepue(m) {   // un gros volume rond, en nuages doux
  graine = 21;
  calotte(m, () => 0.012, { nv: 3 });
  const l = [], pose = (p, h, r) => l.push(boule(poser(CRANE, p, h), r + alea(-0.0045, 0.004)).teinte([alea(0.1, 0.9), 0, 0]));
  // un rang serré le long de la ligne des cheveux, puis de grosses boules réparties sur tout le crâne
  for (let i = 0; i < 26; i++) { const g = (i / 26) * 2 * Math.PI, y = hauteurFront(g > Math.PI ? 2 * Math.PI - g : g) + 0.013, q = Math.sqrt(Math.max(0, 1 - ((y - 0.043) / 0.106) ** 2)); pose([Math.sin(g) * 0.0945 * q, y, -0.014 + Math.cos(g) * 0.119 * q], 0.01, 0.026); }
  const N = 62, or = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const h = 1 - ((i + 0.5) / N) * 1.55, r = Math.sqrt(Math.max(0, 1 - h * h)), g = i * or, p = [Math.sin(g) * r * 0.0945, 0.043 + h * 0.106, -0.014 + Math.cos(g) * r * 0.119];
    if (p[1] > hauteurFront(Math.atan2(Math.abs(p[0]), p[2])) + 0.024) pose(p, 0.016 + 0.016 * doux(p[1], 0.0, 0.1), 0.0335);
  }
  const v = fondre(0.011, ...l);
  m.volume(v, { maille: 0.005, triangles: 1750, trait: 0.45, caches: [CRANE.gonfle(-0.002)], couleur: (s) => { const r = relief(v, s, 0.008), t = s.teinte ? s.teinte[0] : 0.5; return [borne(0.5 * (0.7 + 0.3 * s.ao) * (0.92 + 0.16 * t)), borne(0.1 + 0.42 * borne(r * 1.5) + 0.24 * borne(s.ny)), borne(0.5 * borne(-r * 1.5) + 0.25 * (1 - s.ao))]; } });
}

export const COIFFURES = { courte, attachee, libre, tresses, crepue };
export function pieceCheveux(nom, genre) {
  const m = new Meches(CRANE), Mo = MESURES[genre], c = COIFFURES[nom](m) || {};
  return m.piece('cheveux', Mo, { os: c.os, casque: aLaTete(Mo, casqueInterieur()) });
}
// ───────── Barbes ─────────

export const BARBES = ['courte', 'longue'];
const suite = (L, g) => { let i = 0; while (i < L.length - 2 && g > L[i + 1][0]) i++; return lerp(L[i][1], L[i + 1][1], doux(g, L[i][0], L[i + 1][0])); };
/** Bord du haut (joue, tour de la bouche) et bord du bas (sous la mâchoire) d'une barbe, selon la direction g (0 : menton, 1,4 : oreille). */
const bords = (t) => ({
  haut: [[0, t.yB - 0.0165], [0.16, t.yB - 0.0165], [0.3, t.yB - 0.0125], [0.39, t.yB + 0.004], [0.47, t.yB + 0.0135], [0.6, t.yB + 0.0095], [0.82, t.yB + 0.0105], [1.08, -0.036], [1.24, -0.004], [1.4, 0.012], [1.52, 0.012]],
  bas: [[0, t.ybas - 0.004], [0.45, t.ybas - 0.002], [1.1, t.v.mach[1] - 0.016], [1.36, t.v.mach[1] + 0.02], [1.52, -0.028]],
});
/** Ce que la barbe cache sûrement du visage. */
export function basBarbe(nom, t) { const b = bords(t); return champ((x, y, z) => { const g = Math.atan2(Math.abs(x), z); return Math.max(y - suite(b.haut, g) + 0.006, suite(b.bas, g) + 0.01 - y, (g - 1.3) * 0.08, 0.02 - z) * 0.8 - 0.003; }); }
export function pieceBarbe(nom, visage, corps) {
  const { t } = corps.visages[visage], Mo = corps.M, longue = nom === 'longue', b = bords(t), m = new Meches(t.masse.gonfle(0.0015)), G = 1.52, lisse = fondre(0.01, t.masse.gonfle(0.0015), t.volume.gonfle(-0.002));
  const vers = (g, y, h, V = t.volume) => { let r = 0.16; for (let q = 0; q < 60; q++) { const d = V.d(Math.sin(g) * r, y, Math.cos(g) * r) - h; if (d < 1e-5) break; r -= d * 0.8; } return [Math.sin(g) * r, y, Math.cos(g) * r]; };   // surface à cette hauteur, vue de l'extérieur
  const pointAt = (g, v) => { const y1 = suite(b.haut, Math.abs(g)), y0 = suite(b.bas, Math.abs(g)), w = Math.min(v / 0.8, 1), sous = borne((v - 0.8) / 0.2), R = lerp(0.13, 0.07, sous); return [Math.sin(g) * R, lerp(y1, y0, w) - 0.012 * sous, Math.cos(g) * R]; };
  m.nappe((u, v) => {
    const g = (u * 2 - 1) * G, a = Math.abs(g), plein = (0.0066 + (longue ? 0 : 0.005) * doux(a, 0.8, 0.15)) * doux(v, 0, 0.24) * lerp(1, 1.5, doux(v, 0.3, 0.75)), bout = doux(a, G, G - 0.2), q = pointAt(g, v);
    if (v > 0 && v < 0.75 && a < G - 0.001) return [...vers(g, q[1], lerp(0.0015, plein, 0.25 + 0.75 * bout), v < 0.2 ? t.volume : lisse), null, doux(v, 0.35, 0.6) * 0.8, 0.5];
    if (v === 0 || a > G - 0.001) return [...vers(g, q[1], -0.0015), null, 0, 0.5];   // le bord s'enfonce dans la peau
    return [...q, v === 1 ? -0.001 : lerp(0.0015, plein, 0.25 + 0.75 * bout), doux(v, 0.35, 0.6) * 0.8, 0.5];
  }, 28, 5, { ferme: false, dehors: (p, v) => [p[0], v > 0.7 ? -0.05 : 0, p[2]], couleur: (u, v) => { const raie = Math.round(u * 28) % 2; return [borne(0.5 * (0.88 + 0.1 * raie) * lerp(1, 0.86, v)), borne(0.16 + 0.12 * raie + 0.2 * doux(v, 0.1, 0.5) * (1 - v)), borne(0.24 * (1 - doux(v, 0, 0.2)) + 0.1 * (1 - raie) + 0.28 * doux(v, 0.7, 1))]; } });
  const surP = (x, y, z, h) => poser(t.volume, [x, y, z], h), yB = t.yB, bL = t.b.large;
  if (longue) for (const [x, L, w, dz, c] of [[0.052, 0.05, 0.0235, -0.02, 0.2], [-0.052, 0.05, 0.0235, -0.02, 0.45], [0.028, 0.085, 0.0255, -0.006, 0.75], [-0.028, 0.082, 0.0255, -0.006, 0.3], [0, 0.115, 0.027, 0.004, 0.55]]) {
    const y0 = yB - 0.022 + Math.abs(x) * 0.3, p = surP(x * 0.8, y0, 0.1 - 6 * x * x, -0.006), p1 = surP(x * 0.95, y0 - 0.02, 0.1 - 6 * x * x, 0.0135);
    m.meche([p, p1, [x * 1.02, t.ybas - 0.012, p1[2] - 0.001 + dz * 0.4], [x * 0.8, t.ybas - 0.012 - L * 0.5, p1[2] - 0.004 + dz * 0.5], [x * 0.35 + 0.004, t.ybas - 0.012 - L, p1[2] - 0.016 + dz * 0.4]], { l: w, e: w * 0.55, haut: [x * 9, 0, 1], racine: 0.45, ventre: 0.4, pointe: 0.05, t: c, n: 7, trait: 0.6 });
  }
  // moustache : une grande mèche de chaque côté, par-dessus
  for (const s of [-1, 1]) m.meche([surP(-0.004 * s, yB + 0.014, 0.112, 0.0015), surP(0.011 * s, yB + 0.0125, 0.106, 0.0042), surP(bL * 0.95 * s, yB + 0.006, 0.092, 0.0045), [bL * (longue ? 1.4 : 1.3) * s, yB - (longue ? 0.034 : 0.0135), longue ? 0.088 : 0.0835]], { l: longue ? 0.0092 : 0.0076, e: 0.0052, haut: [0.25 * s, 0.1, 1], racine: 0.75, pointe: 0.08, t: 0.75, n: 6, trait: 0.35 });
  return m.piece('barbe', Mo);
}
/** Ce que cache un casque : tout le haut du crâne, un peu gonflé. */
export const casqueInterieur = () => garder(0, CRANE.gonfle(0.14), plan([0, -1, 0], 0.035));
