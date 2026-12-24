// Les visages : une même ossature, quatre caractères, au masculin et au féminin.
// Tout est dessiné dans le repère de la tête (origine entre les yeux, y vers le haut, +z devant) puis mis à l'échelle du corps.
import { ellipsoide, boule, tube, champ, fondre, union, creuser, garder, miroir, plan, poser, meche, fabriquer, doux, pres, filtrer, gradient } from '../../src/render/sculpt.js';
import { borne, lerp, relief, devant } from './outils.js';
import { aLaTete } from './corps.js';

// Chaque visage : l (largeur du bas du visage), mach (angle de mâchoire : x, y), menton (largeur, hauteur, avancée),
// pom (pommettes : force, hauteur), arc (arcades), nez, bouche, oeil (demi-largeur, haut, bas, pente), sourcil, joue (creux), age.
export const VISAGES = {
  franc: {
    l: 0.97, mach: [0.066, -0.068], r: 0.0165, menton: [0.0215, 0.003, 0.002], pom: [1, 0], arc: 0.8, joue: 0.25, age: 0,
    nez: { large: 0.92, long: -0.003, bosse: 0, pointe: 0.95, releve: 0.003 }, bouche: { large: 0.027, haut: 0.7, bas: 0.95, coin: 0.0022 },
    oeil: { w: 0.0292, h: 0.0166, b: 0.0126, pente: 0.0014 }, sourcil: { epais: 1.1, y: 0, pente: 0.0004, arc: 0.0042 },
  },
  anguleux: {
    l: 0.92, mach: [0.063, -0.073], r: 0.0135, menton: [0.0175, -0.004, 0.004], pom: [1.35, 0.003], arc: 1.0, joue: 1.0, age: 0.6,
    nez: { large: 0.84, long: 0.003, bosse: 0.0036, pointe: 0.84, releve: -0.0015 }, bouche: { large: 0.0275, haut: 0.55, bas: 0.72, coin: 0.0002 },
    oeil: { w: 0.0286, h: 0.0146, b: 0.0106, pente: 0.0034 }, sourcil: { epais: 1.0, y: -0.001, pente: 0.0016, arc: 0.0062 },
  },
  doux: {
    l: 1.0, mach: [0.0645, -0.062], r: 0.021, menton: [0.0195, 0.008, -0.001], pom: [1.15, -0.004], arc: 0.4, joue: 0, age: 0,
    nez: { large: 1.08, long: -0.006, bosse: -0.001, pointe: 1.12, releve: 0.0045 }, bouche: { large: 0.0265, haut: 1.0, bas: 1.2, coin: 0.0028 },
    oeil: { w: 0.03, h: 0.0182, b: 0.0138, pente: 0.0004 }, sourcil: { epais: 1.0, y: 0.002, pente: -0.0006, arc: 0.0058 },
  },
  carre: {
    l: 1.04, mach: [0.073, -0.074], r: 0.0205, menton: [0.029, 0, 0.005], pom: [0.9, 0.001], arc: 1.3, joue: 0.3, age: 0.35,
    nez: { large: 1.14, long: 0, bosse: 0.0026, pointe: 1.08, releve: -0.0005 }, bouche: { large: 0.0298, haut: 0.62, bas: 0.86, coin: 0.0004 },
    oeil: { w: 0.0284, h: 0.0146, b: 0.0112, pente: 0.0006 }, sourcil: { epais: 1.5, y: -0.0015, pente: 0.0014, arc: 0.0026 },
  },
};
/** Adoucit un caractère pour un visage de femme : même personnage, os plus fins. */
function feminin(v) {
  return { ...v, l: lerp(v.l, 0.86, 0.6), mach: [v.mach[0] * 0.84, v.mach[1] + 0.008], r: v.r * 0.8, menton: [v.menton[0] * 0.64, v.menton[1] * 0.7 + 0.008, v.menton[2] - 0.001], pom: [v.pom[0] * 0.92, v.pom[1]], arc: v.arc * 0.14, joue: v.joue * 0.35, age: v.age * 0.3,
    nez: { ...v.nez, large: v.nez.large * 0.78, long: v.nez.long * 0.6 - 0.0035, bosse: v.nez.bosse * 0.4 - 0.0014, pointe: v.nez.pointe * 0.78, releve: v.nez.releve + 0.003 },
    bouche: { ...v.bouche, large: v.bouche.large * 0.88, haut: v.bouche.haut * 1.0 + 0.1, bas: v.bouche.bas * 0.95 + 0.08, coin: v.bouche.coin + 0.0008 },
    oeil: { w: v.oeil.w * 1.05, h: v.oeil.h * 1.14, b: v.oeil.b * 1.08, pente: v.oeil.pente + 0.0016 },
    sourcil: { epais: v.sourcil.epais * 0.66, y: v.sourcil.y + 0.0035, pente: v.sourcil.pente * 0.6 + 0.0005, arc: v.sourcil.arc * 0.75 + 0.0016 } };
}

export const OEIL = [0.0405, -0.001, 0.0535], RO = 0.0338, RP = 0.0378;   // centre et rayon de l'œil, rayon de la paupière
export const CRANE = fondre(0.045, ellipsoide([0, 0.043, -0.014], [0.0945, 0.106, 0.119]), ellipsoide([0, 0.012, 0.02], [0.083, 0.088, 0.0785]));

export function tete(nom, genre) {
  const v = genre === 'femme' ? feminin(VISAGES[nom]) : VISAGES[nom], F = genre === 'femme', { nez: n, bouche: b, oeil: o } = v;
  // ── fente de l'œil, vue de face : bord du haut et bord du bas selon u (−1 coin du nez, 1 coin des tempes)
  const haut = (u) => o.h * Math.max(0, 1 - Math.abs(u + 0.12) ** 2.3 / 1.12 ** 2.3) ** 0.72 + o.pente * u, bas = (u) => -o.b * Math.max(0, 1 - Math.abs(u - 0.12) ** 2.2 / 1.12 ** 2.2) ** 0.75 + o.pente * u;
  const fente = champ((x, y, z) => { const u = (x - OEIL[0]) / o.w; if (z < OEIL[2] - 0.006) return 0.02; const c = Math.min(Math.max(u, -1), 1); return Math.max((y - haut(c)) * 0.86, (bas(c) - y) * 0.9, (Math.abs(u) - 1) * o.w); }, { boite: [0, -0.03, 0.05, 0.075, 0.03, 0.12], pente: 1.6 });

  // ── masses
  const ybas = -0.113 + v.menton[1], [jx, jy] = v.mach;
  const masse = fondre(0.04, CRANE,
    ellipsoide([0, -0.05, 0.026], [(F ? 0.0625 : 0.064) * v.l, 0.058, 0.0655]),
    miroir(ellipsoide([0.0575 * v.l, -0.026 + v.pom[1], 0.0565], [0.0265, 0.0165 * v.pom[0], 0.0265], [0, 32, -14])).fondu(0.034),
    miroir(tube([[0.081, -0.02, -0.008], [jx * 1.02, jy, 0.002], [lerp(jx, 0.02, 0.48), lerp(jy, ybas, 0.62), 0.046], [v.menton[0] * 0.6, ybas, 0.08 + v.menton[2]]], [0.0125, v.r, v.r * 0.96, 0.0165])).fondu(0.028),
    ellipsoide([0, ybas + 0.004, 0.083 + v.menton[2]], [v.menton[0], 0.0155, 0.0195]).fondu(0.022));
  const joues = v.joue > 0 ? creuser(0.035, masse, miroir(ellipsoide([0.079, -0.062, 0.066], [0.02 + 0.006 * v.joue, 0.026, 0.026], [0, 30, -12]))) : masse;
  // ── arcades, orbites, nez, bouche
  const arcade = miroir(tube([[0.009, 0.024, 0.0955], [0.036, 0.033, 0.097], [0.069, 0.025, 0.0745]], [0.0055 + 0.0022 * v.arc, 0.0065 + 0.0035 * v.arc, 0.005 + 0.002 * v.arc])).fondu(0.018);
  const orbites = miroir(fondre(0.01, ellipsoide([0.0395, 0.0, 0.1055], [0.0315, 0.02, 0.0165], [0, 16, 0]), ellipsoide([0.0195, 0.004, 0.1085], [0.0105, 0.014, 0.0135])));
  const yN = -0.0415 - n.long, zN = 0.1245 + (F ? -0.0035 : 0);
  const arete = tube([[0, 0.022, 0.0945], [0, 0.004, 0.1005 + n.bosse * 0.6], [0, -0.016, 0.1095 + n.bosse], [0, yN + 0.002 + n.releve, zN - 0.0085]], [0.0066 * n.large, 0.0062 * n.large, 0.0078 * n.large, 0.0092 * n.pointe], { aplat: [0.9, 1.05, 1.05, 1] }).fondu(0.016);
  const bout = fondre(0.007, ellipsoide([0, yN + n.releve, zN - 0.0095], [0.0104 * n.pointe, 0.0092 * n.pointe, 0.0105]), miroir(ellipsoide([0.0123 * n.large, yN - 0.002, 0.1045], [0.0072 * n.large, 0.0082, 0.0105], [0, 24, 0])), ellipsoide([0, yN - 0.006, 0.108], [0.0045, 0.005, 0.011]));
  const yB = -0.0735 - n.long * 0.6 + v.menton[1] * 0.4, zB = F ? 0.0935 : 0.0952;
  const levreH = fondre(0.006, miroir(tube([[0.0015, yB + 0.0048 * b.haut, zB + 0.0016], [0.009, yB + 0.0054 * b.haut, zB - 0.0004], [b.large, yB + 0.0008 + b.coin, zB - 0.0125]], [0.0049 * (0.5 + b.haut * 0.5), 0.0051 * (0.5 + b.haut * 0.5), 0.0022]), 0.004));
  const levreB = tube([[-b.large * 0.92, yB - 0.001 + b.coin, zB - 0.0125], [-0.011, yB - 0.0058 * b.bas, zB - 0.0012], [0, yB - 0.0064 * b.bas, zB], [0.011, yB - 0.0058 * b.bas, zB - 0.0012], [b.large * 0.92, yB - 0.001 + b.coin, zB - 0.0125]], [0.002, 0.0062 * (0.4 + b.bas * 0.6), 0.0068 * (0.4 + b.bas * 0.6), 0.0062 * (0.4 + b.bas * 0.6), 0.002]);
  const ligne = (x) => yB + 0.0004 * Math.cos((x / 0.0055) * 1.6) + b.coin * (x / b.large) ** 2 - 0.0006;
  // ── oreille
  const oP = (a, b, h = 0) => { const q = a - 0.22 * b; return [0.0955 + 0.47 * q + 0.88 * h, -0.002 + b, -0.0075 - 0.88 * q + 0.47 * h]; }, tO = F ? 0.92 : 1.04, oT = (l) => l.map(([a, b, h]) => oP(a * tO, b * tO, h));
  const ore = creuser(0.004, fondre(0.006,
    tube(oT([[-0.013, 0.004, 0.002], [-0.011, 0.021, 0.005], [0.002, 0.0325, 0.006], [0.0165, 0.024, 0.006], [0.0185, 0.004, 0.006], [0.0115, -0.015, 0.004], [0.001, -0.0285, 0.003]]), [0.0034, 0.0042, 0.0046, 0.0047, 0.0044, 0.004, 0.0052]),
    ellipsoide(oP(0.002, 0.004, 0), [0.0045, 0.025 * tO, 0.0165 * tO], [0, -28, -4]),
    ellipsoide(oP(-0.003, -0.026, 0.001), [0.0052, 0.0105, 0.0085], [0, -28, 0])),
    ellipsoide(oP(0.0015, 0.0, 0.0075), [0.0062, 0.0155, 0.0105], [0, -28, -6]));
  const sousLevre = ellipsoide([0, yB - 0.0205, 0.1055 + v.menton[2] * 0.5], [0.016, 0.0055, 0.0085]);
  let visage = creuser(0.016, fondre(0.02, joues, arcade), orbites, sousLevre.fondu(0.014));
  visage = fondre(0.012, visage, arete, bout.fondu(0.009), levreH.fondu(0.006), levreB.fondu(0.006));
  visage = fondre(0.012, visage, miroir(boule(OEIL, RP)).fondu(0.011), miroir(ore).fondu(0.007));
  // pli de la paupière, sillon de la bouche, rides
  const surP = (u, dy) => { const x = OEIL[0] + u * o.w, y = haut(Math.max(-1, Math.min(1, u))) + dy; return [x, y, OEIL[2] + Math.sqrt(Math.max(RP * RP - (x - OEIL[0]) ** 2 - (y - OEIL[1]) ** 2, 1e-5))]; };
  const pli = tube([-1.0, -0.6, 0, 0.6, 1.05].map((u, i) => poser(visage, surP(u, [0.003, 0.0048, 0.0052, 0.0046, 0.0022][i]), 0.0006)), [0.0008, 0.0018, 0.002, 0.0019, 0.0009]);
  const sillon = tube([-1, -0.72, -0.36, 0, 0.36, 0.72, 1].map((t, i) => { const x = t * b.large * 1.04; return devant(visage, x, ligne(x), [0.0012, 0.0002, 0, 0, 0, 0.0002, 0.0012][i]); }), [0.0009, 0.0018, 0.002, 0.0021, 0.002, 0.0018, 0.0009]);
  const rides = v.age > 0.2 ? [
    miroir(tube([[0.0185, yN + 0.001, 0.097], [0.03, yB + 0.013, 0.09], [0.0335, yB - 0.002, 0.082]].map((p) => poser(visage, p, 0.0008)), [0.0008, 0.0026, 0.001])).fondu(0.007),
    miroir(tube([[0.0185, -0.0135, 0.09], [0.0315, -0.0185, 0.09], [0.046, -0.0155, 0.083]].map((p) => poser(visage, p, 0.001)), [0.0008, 0.0019, 0.0008])).fondu(0.005),
    ...(v.age > 0.6 ? [miroir(tube([[0.004, 0.0355, 0.1], [0.0062, 0.044, 0.1]].map((p) => poser(visage, p, 0.0008)), [0.0012, 0.0009])).fondu(0.004)] : []),
  ] : [];
  visage = creuser(0.003, visage, miroir(fente).fondu(0.0022), miroir(pli).fondu(0.003), sillon.fondu(0.003), ...rides);
  return { v, volume: visage, masse, ligne, yB, zB, b, haut, bas, o, surP, yN, n, F, ybas, feminin: F };
}

// ───────── Pièces ─────────

const OVALE = fondre(0.07, ellipsoide([0, 0.043, -0.014], [0.0945, 0.106, 0.119]), ellipsoide([0, -0.04, 0.022], [0.07, 0.086, 0.074]));
/** La lumière glisse sur les joues et le front comme sur un ovale simple : de grandes ombres nettes, sans taches. */
function adoucirVisage(p, M, t) {
  const g = [0, 0, 0];
  for (let i = 0; i < p.pos.length / 3; i++) {
    const x = p.pos[i * 3] / M.tete, y = (p.pos[i * 3 + 1] - M.yeux) / M.tete, z = (p.pos[i * 3 + 2] - M.zTete) / M.tete, ax = Math.abs(x);
    let w = (t.F ? 0.86 : 0.68) * doux(z, 0.0, 0.03) * doux(y, -0.116, -0.096) * doux(ax, 0.094, 0.086);
    w *= 1 - 0.75 * doux(Math.hypot(ax * 1.2, (y + 0.03) * 0.55, (z - 0.115) * 0.8), 0.03, 0.013);                // le nez garde ses plans
    w *= 1 - 0.55 * doux(Math.hypot(ax - 0.04, (y - 0.004) * 1.2), 0.034, 0.02);                                    // le tour des yeux aussi
    w *= 1 - 0.6 * doux(Math.hypot(ax * 0.7, (y - t.yB) * 1.4), 0.024, 0.014);
    if (w < 0.01) continue;
    gradient(OVALE, x, y, z, 0.002, g);
    const l = Math.hypot(...g) || 1, n = [0, 1, 2].map((k) => p.nor[i * 3 + k] * (1 - w) + (g[k] / l) * w), m = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) p.nor[i * 3 + k] = n[k] / m;
  }
}

/** Poids des os du visage, posés à la main : paupières et coins de la bouche. */
function animerVisage(p, M, t) {
  const noms = ['lidL', 'lidR', 'mouthL', 'mouthR'], i0 = p.os.length;
  p.os = [...p.os, ...noms];
  for (let i = 0; i < p.pos.length / 3; i++) {
    const X = p.pos[i * 3] / M.tete, y = (p.pos[i * 3 + 1] - M.yeux) / M.tete, z = (p.pos[i * 3 + 2] - M.zTete) / M.tete, x = Math.abs(X), g = X > 0 ? 0 : 1;
    let os = -1, w = 0;
    const u = (x - OEIL[0]) / t.o.w, d = Math.hypot(x - OEIL[0], y, z - OEIL[2]);
    if (Math.abs(u) < 1.12 && d < RP + 0.006 && z > 0.05) {
      const e = y - t.haut(borne(u, -1, 1));
      if (e > -0.003) { os = i0 + g; w = doux(e, 0.012, 0.002) * borne(1.25 - Math.abs(u) ** 3 * 1.1); }
    }
    const m = Math.exp(-(((x - t.b.large) / 0.017) ** 2 + ((y - t.yB) / 0.015) ** 2 + ((z - 0.085) / 0.025) ** 2)) * 0.95;
    if (m > w && m > 0.03) { os = i0 + 2 + g; w = m; }
    if (os >= 0 && w > 0.02) { for (let k = 0; k < 4; k++) p.sw[i * 4 + k] *= 1 - w; let k = 3; p.si[i * 4 + k] = os; p.sw[i * 4 + k] = w; }
  }
  return p;
}

/** Couleurs codées : rouge = lumière (1 à l'air libre), vert = part de rose, bleu = part de clair. perso.js les traduit selon le teint. */
export function codePeau(volume, plus = () => [0, 0]) {
  return (s) => { const r = relief(volume, s, 0.007), [rose, clair] = plus(s); return [borne(0.25 + 0.75 * s.ao - borne(-r * 1.1 - 0.1) * 0.35), borne(rose), borne(clair + borne(r * 1.3 - 0.25) * 0.55)]; };
}

export function piecesVisage(nom, genre, corps, { masques = {} } = {}) {
  const t = tete(nom, genre), { M } = corps, k = M.tete, y0 = M.yeux, z0 = M.zTete, F = genre === 'femme', P = (x, y, z) => [x * k, y0 + y * k, z0 + z * k], loc = (s) => [Math.abs(s.x) / k, (s.y - y0) / k, (s.z - z0) / k];
  const V = aLaTete(M, t.volume), plein = fondre(0.026, garder(0.012, corps.tronc, plan([0, 1, 0], M.neck[1] + 0.09)), V.fondu(0.02), ellipsoide(P(0, -0.086, -0.052), [0.047 * (F ? 0.82 : 1), 0.045, 0.036]).fondu(0.035));
  const coupe = garder(0, plein, plan([0, -1, 0], -(M.neck[1] - 0.1)), champ((x) => Math.abs(x) - 0.13));
  const zoneLevres = champ((x, y, z) => {
    x /= k; y = (y - y0) / k; z = (z - z0) / k; if (z < 0.07) return 1;
    const b = t.b, q = Math.sqrt(Math.max(0, 1 - (x / b.large) ** 2)), h = y - t.ligne(x);
    const hautL = (t.F ? 0.0088 : 0.0092) * b.haut ** 0.8 * q ** 1.15 - 0.0022 * Math.exp(-((x / 0.0042) ** 2)), basL = (t.F ? -0.0104 : -0.0108) * b.bas ** 0.8 * q;
    return Math.max(h - hautL, basL - h, Math.abs(x) - b.large);
  });
  const zoneBouche = champ((x, y, z) => { x /= k; y = (y - y0) / k; z = (z - z0) / k; return z < 0.07 ? 1 : Math.max(Math.abs(y - t.ligne(x)) - 0.0016 * Math.sqrt(Math.max(0, 1 - (x / (t.b.large * 1.03)) ** 2)) - 0.0002, Math.abs(x) - t.b.large * 1.03); });
  // cuir chevelu : ligne de naissance des cheveux
  const cuir = champ((x, y, z) => { x = Math.abs(x) / k; y = (y - y0) / k; z = (z - z0) / k; return naissance(x, y, z); });
  const T = (l, c, r) => doux(Math.hypot(l[0] - c[0], l[1] - c[1], l[2] - c[2]), r, 0);
  const peauOeil = (f) => (s) => { const l = loc(s), c = f(s), w = T(l, [0.04, 0.006, 0.088], 0.036);
    const nez = 0.4 * T(l, [0.0062 * t.n.large, t.yN - 0.0085, 0.108], 0.0075) * borne(-s.ny * 2), cou = 0.3 * doux(l[1] - 0.55 * Math.max(0, 0.055 - l[2]), t.ybas - 0.008, t.ybas - 0.02) * doux(l[1], t.ybas - 0.11, t.ybas - 0.05);   // narines, ombre sous la mâchoire
    return [Math.max(c[0], lerp(c[0], 0.93, borne(w * 1.6))) * (1 - nez) * (1 - cou), c[1] + cou * 0.8, c[2] * (1 - cou)]; };   // paupières claires : pas de cernes
  const peau = peauOeil(codePeau(V, (s) => {
    const l = loc(s);
    const rose = 0.7 * T(l, [0.05, -0.034, 0.08], 0.034) + 0.55 * T(l, [0, t.yN, 0.12], 0.022) + 0.6 * T(l, [0.103, -0.005, -0.01], 0.034) + 0.3 * T(l, [0, t.ybas, 0.09], 0.025) + 0.2 * T(l, [0.04, 0.018, 0.09], 0.02) * (t.F ? 1.3 : 0.4) + 0.2 * borne(1 - s.ao);
    const clair = 0.5 * T(l, [0, 0.06, 0.1], 0.045) + 0.35 * T(l, [0.05, -0.012, 0.085], 0.02) + 0.4 * T(l, [0, -0.01, 0.112], 0.02);
    return [rose, clair];
  }));
  // le trait suit la mâchoire, le crâne et l'oreille ; rien au milieu du visage : c'est la peinture qui y dessine
  const contour = (s) => { const [x, y, z] = loc(s); return doux(s.ao, 0.42, 0.85) * doux(z - 0.35 * Math.max(0, -y - 0.05), 0.088, 0.07) * doux(Math.hypot(x - 0.04, y * 0.85, z - 0.09), 0.03, 0.05); };
  const piece = fabriquer({
    nom: 'tete', champ: coupe, maille: 0.0027, triangles: 2560, symetrie: true, ao: union(plein, corps.torse || corps.tronc), portee: 0.045, ombre: 0, contour, finesse: 0.0011,
    importance: pres([P(0.04, 0, 0.09), P(0.022, 0, 0.09), P(0.058, 0, 0.08), P(0, -0.045, 0.12), P(0, t.yB, 0.1), P(0.022, t.yB, 0.09)], 0.021, 9), caches: [miroir(aLaTete(M, boule(OEIL, RO + 0.0004)))], marge: 0,
    couleur: peau, nomZone: 'peau', poids: { de: corps.ref, lisse: 0, regions: [{ volume: champ((x, y, z) => { const l = (y - y0) / k, a = (z - z0) / k; return Math.min(-0.075 - l + 0.55 * Math.max(0, -a), 1) * k; }), os: 'head', fondu: 0.055 }] },
    masques, zones: [{ nom: 'cuirChevelu', champ: cuir, couleur: peau }, { nom: 'levres', champ: zoneLevres, couleur: (s) => { const c = peau(s), l = loc(s); return [c[0], 0, borne(c[2] + 0.55 * T(l, [0.004, t.yB - 0.0075, 0.104], 0.012))]; } }, { nom: 'bouche', champ: zoneBouche, couleur: [1, 0, 0] }],
  });
  adoucirVisage(piece, M, t);
  animerVisage(piece, M, t);
  piece.zones[piece.zones.indexOf('peau')] = 'peau';
  return { tete: piece, t, V, plein };
}

// Ligne de naissance des cheveux : hauteur selon la direction g (0 devant, π/2 à l'oreille, π derrière).
const LIGNE = [[0, 0.0795], [0.3, 0.083], [0.55, 0.079], [0.78, 0.062], [0.98, 0.046], [1.15, 0.022], [1.34, 0.0], [1.5, 0.014], [1.66, 0.034], [1.88, 0.018], [2.12, -0.028], [2.45, -0.058], [2.8, -0.066], [3.15, -0.064]];
export function hauteurFront(g) { let i = 0; while (i < LIGNE.length - 2 && g > LIGNE[i + 1][0]) i++; return lerp(LIGNE[i][1], LIGNE[i + 1][1], doux(g, LIGNE[i][0], LIGNE[i + 1][0])); }
/** Négatif là où poussent les cheveux (repère de la tête, x ≥ 0). */
export const naissance = (x, y, z) => (hauteurFront(Math.atan2(x, z)) - y) * 0.7;

/** Yeux, cils et sourcils : trois petites pièces suivies par leurs propres os. */
export function piecesYeux(nom, genre, corps) {
  const { t, V } = corps.visages[nom], { M } = corps, k = M.tete, y0 = M.yeux, z0 = M.zTete, F = genre === 'femme';
  const centre = [OEIL[0] * k, y0, z0 + OEIL[2] * k];
  const l = (s) => { const g = s.x > 0 ? 1 : -1; return [(s.x - g * centre[0]) / k, (s.y - centre[1]) / k, (s.z - centre[2]) / k, g]; };
  const disque = (r, dx = 0, dy = 0, symetrique = true) => champ((x, y, z) => { const g = x > 0 ? 1 : -1; if (z < centre[2]) return 1; return (Math.hypot((x - g * centre[0]) / k - dx * (symetrique ? g : 1), (y - centre[1]) / k - dy) - r) * k; });
  const rI = F ? 0.0186 : 0.0166, yI = 0.0022, xI = -0.0016;
  let yeux = fabriquer({
    nom: 'yeux', champ: miroir(aLaTete(M, boule(OEIL, RO))), maille: 0.0026, triangles: 950, contour: false, ao: false, nomZone: 'blanc', poids: { seul: 'head' },
    couleur: (s) => { const [x, y] = l(s), h = t.haut(borne(x * (s.x > 0 ? 1 : -1) / t.o.w, -1, 1)); const c = doux(h - y, 0.001, 0.0085); return [0.5 + 0.34 * c, 0.52 + 0.34 * c, 0.62 + 0.26 * c]; },
    zones: [
      { nom: 'anneau', champ: disque(rI, xI, yI), couleur: 0x1d1512 },
      { nom: 'iris', champ: disque(rI - 0.0018, xI, yI), couleur: (s) => { const [, y] = l(s), q = doux(y, 0.009, -0.012); return [0.16 + 1.0 * q, 0.16 + 1.0 * q, 0.16 + 1.0 * q]; } },
      { nom: 'pupille', champ: disque(rI * 0.46, xI, yI), couleur: 0x0c0908 },
      { nom: 'reflet', champ: disque(0.0047, 0.0056, 0.0078, false), couleur: 0xffffff },
      { nom: 'reflet', champ: disque(0.0023, -0.0062, -0.0052, false), couleur: 0xe8f2ff },
    ],
  });
  // seul le devant de l'œil sert
  const { masques, ...y2 } = yeux; yeux = filtrer(y2, Uint8Array.from({ length: y2.tri.length / 3 }, (_, i) => (y2.pos[y2.tri[i * 3] * 3 + 2] > centre[2] + 0.35 * RO * k && Math.abs(y2.pos[y2.tri[i * 3] * 3 + 1] - centre[1]) < 0.0235 * k ? 1 : 0)));
  yeux = Object.assign(y2, yeux); yeux.stats = { brut: 0, triangles: yeux.tri.length / 3 };
  const cote = (p, L, R) => { p.os = [L, R]; for (let i = 0; i < p.pos.length / 3; i++) { p.si.fill(0, i * 4, i * 4 + 4); p.sw.fill(0, i * 4, i * 4 + 4); p.si[i * 4] = p.pos[i * 3] > 0 ? 0 : 1; p.sw[i * 4] = 1; } return p; };
  cote(yeux, 'eyeL', 'eyeR');
  // cils : le bord de la paupière du haut, qui s'épaissit vers la tempe
  const bord = [-0.98, -0.72, -0.3, 0.15, 0.6, 0.92, F ? 1.2 : 1.07].map((u, i) => { const p = t.surP(Math.min(u, 1), 0.0004); if (u > 1) { p[0] += (u - 1) * t.o.w * 1.1; p[1] += (u - 1) * (F ? 0.02 : 0.004); p[2] -= 0.0022; } return [p[0], p[1], p[2] - 0.0012]; });
  const cils = miroir(tube(bord, [0.0008, 0.0018, 0.0023, 0.0026, 0.0029, 0.0027, 0.0006].map((r) => r * (F ? 1.7 : 1.2)), { aplat: 1.1 }));
  const piedCils = cote(fabriquer({ nom: 'cils', champ: aLaTete(M, cils), maille: 0.0014, triangles: 210, contour: false, ao: false, couleur: 0x1e1412, nomZone: 'cil', poids: { seul: 'head' } }), 'lidL', 'lidR');
  // sourcils
  const q = t.v.sourcil, yS = 0.0312 + q.y, pts = [[0.0145, yS - q.pente * 0.8 - 0.001], [0.033, yS + q.arc * 0.55], [0.053, yS + q.arc], [0.0755, yS + q.arc * 0.05 - 0.0035]];
  const src = meche(pts.map(([x, y], i) => devant(t.volume, x, y, [0.0014, 0.0018, 0.0018, 0.0012][i])), { crane: t.volume, large: 0.0066 * q.epais ** 0.9, epais: 0.0042, racine: 0.8, pointe: 0.14 });
  const sourcils = cote(fabriquer({ nom: 'sourcils', champ: aLaTete(M, miroir(src)), maille: 0.0019, triangles: 170, contour: false, ao: false, nomZone: 'cheveux', couleur: [0.5, 0, 0], poids: { seul: 'head' } }), 'browL', 'browR');
  return { yeux, cils: piedCils, sourcils };
}
