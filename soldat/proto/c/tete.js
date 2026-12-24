// Les visages. Repère propre à la tête : menton à y = 0, sommet du crâne à y = 0,25, le visage regarde +z, oreilles vers z = -0,012.
// Quatre visages (réglages ci-dessous), chacun en homme et en femme. L'œil est un vrai globe derrière des paupières découpées.
import {
  ellipsoide, boule, tube, plan, champ, fondre, creuser, garder, miroir, union, fabriquer, poser, pres, doux, mele, tache, capsule,
} from '../../src/render/sculpt.js';
import { MESURES } from './mesures.js';
import { corps } from './corps.js';

/**
 * Réglages d'un visage. Longueurs en mètres ; les nombres de 0 à 1 (ou -1 à 1) sont des dosages.
 *   oeil : x, y (centre), l (demi-largeur), h (ouverture haute), b (basse), tilt (degrés, coin externe vers le haut)
 */
const BASE = {
  arcade: 0.55, front: 0, pommette: 0.65, creux: 0.45, machoire: 0.0468, angle: 0.047, menton: 0.0185, avance: 0, joue: 0.4,
  nez: { l: 0.0112, saillie: 0.107, bosse: 0.2, bas: 0.0835, pont: 0.0068, pointe: 0.0088 },
  oeil: { x: 0.0322, y: 0.1255, l: 0.0174, h: 0.0066, b: 0.0047, tilt: 3, lourd: 0.35 },
  bouche: { y: 0.0548, l: 0.0255, haut: 0.005, bas: 0.0066, sourire: 0.15 }, age: 0.25, oreille: 1,
};
const plus = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' ? plus(a[k] || {}, b[k]) : b[k]; return o; };

/** Les quatre visages. */
export const VISAGES = {
  franc: {},
  rude: {
    arcade: 1, pommette: 0.85, creux: 0.9, machoire: 0.0485, angle: 0.043, menton: 0.021, avance: 0.4, joue: 0.05,
    nez: { l: 0.0118, saillie: 0.111, bosse: 1, bas: 0.0805, pont: 0.0072, pointe: 0.009 },
    oeil: { h: 0.0059, b: 0.0043, tilt: -1, lourd: 0.8 }, bouche: { l: 0.0262, haut: 0.0037, bas: 0.0054, sourire: -0.1 }, age: 1,
  },
  large: {
    arcade: 0.45, pommette: 1, creux: 0.3, machoire: 0.0485, angle: 0.044, menton: 0.0205, joue: 0.65,
    nez: { l: 0.0152, saillie: 0.1025, bosse: 0, bas: 0.0845, pont: 0.0082, pointe: 0.0105 },
    oeil: { x: 0.0338, l: 0.0177, h: 0.0068, b: 0.0048, tilt: 5, lourd: 0.25 }, bouche: { l: 0.0275, haut: 0.0062, bas: 0.0078, sourire: 0.15 }, age: 0.4,
  },
  doux: {
    arcade: 0.25, pommette: 0.4, creux: 0.05, machoire: 0.0432, angle: 0.049, menton: 0.0162, avance: -0.2, joue: 0.8, front: 0.3,
    nez: { l: 0.0104, saillie: 0.1025, bosse: -0.35, bas: 0.0862, pont: 0.006, pointe: 0.0086 },
    oeil: { l: 0.0178, h: 0.007, b: 0.0048, tilt: 4, lourd: 0.1 }, bouche: { l: 0.0245, haut: 0.0054, bas: 0.0072, sourire: 0.45 }, age: 0,
  },
};
/** Ce qui change chez une femme, quel que soit le visage. */
const FEMME = (v) => plus(v, {
  arcade: v.arcade * 0.4, machoire: v.machoire - 0.0078, angle: v.angle + 0.005, menton: v.menton - 0.0035, front: v.front + 0.35, creux: v.creux * 0.65,
  nez: { l: v.nez.l * 0.86, saillie: v.nez.saillie - 0.0025, bosse: v.nez.bosse * 0.55, bas: v.nez.bas + 0.001, pont: v.nez.pont * 0.88, pointe: v.nez.pointe * 0.9 },
  oeil: { l: v.oeil.l * 1.03, h: v.oeil.h * 1.04, b: v.oeil.b * 0.94, tilt: v.oeil.tilt + 2.5, lourd: v.oeil.lourd * 0.7 },
  bouche: { haut: v.bouche.haut * 0.98, bas: v.bouche.bas * 0.98, l: v.bouche.l * 0.93 },
});
export function reglages(g, nom) { const v = plus(BASE, VISAGES[nom]); return g === 'femme' ? FEMME(v) : v; }

/** Globe de l'œil gauche : centre et rayon (repère de la tête). Le même pour tous, seul x change un peu. */
export const globe = (v) => ({ c: [v.oeil.x - 0.0004, v.oeil.y, 0.0598], r: 0.0174 });
/** Ligne de la bouche : hauteur selon x. */
export const ligneBouche = (v, x) => v.bouche.y + v.bouche.sourire * 7 * x * x - 0.0011 * Math.exp(-((x / 0.0052) ** 2)) + 0.0006 * Math.exp(-(((Math.abs(x) - 0.011) / 0.006) ** 2));
/** Bords des paupières de l'œil gauche : [haut, bas] en hauteur selon x, ou null hors de l'œil. */
export function paupieres(v, x) {
  const o = v.oeil, u = (x - o.x) / o.l;
  if (Math.abs(u) >= 1) return null;
  const pente = Math.tan((o.tilt * Math.PI) / 180) * (x - o.x) + (u < -0.8 ? -0.0006 : 0);
  // le point le plus haut est un peu vers le nez, le plus bas un peu vers la tempe : l'œil n'est pas une amande de papier
  const h = o.h * (1 - Math.abs(u) ** 2.3) * (1 - 0.22 * u), b = o.b * (1 - Math.abs(u) ** 2.1) * (1 + 0.28 * u);
  return [o.y + pente + h, o.y + pente - b];
}
const amande = (v) => champ((x, y, z) => {
  const o = v.oeil, u = Math.max(-0.999, Math.min(0.999, (x - o.x) / o.l)), p = paupieres(v, o.x + u * o.l), dx = Math.abs(x - o.x) - o.l;
  const d = Math.max((y - p[0]) * 0.88, (p[1] - y) * 0.88);
  return Math.max(dx > 0 ? Math.hypot(Math.max(d, 0), dx) : d, 0.056 - z);
}, { boite: [v.oeil.x - v.oeil.l, v.oeil.y - 0.01, 0.056, v.oeil.x + v.oeil.l, v.oeil.y + 0.012, 0.11] });

/** Crâne seul, commun à tous les visages : les cheveux et les casques s'y posent. */
export const crane = fondre(0.05,
  ellipsoide([0, 0.1625, -0.0145], [0.0768, 0.0875, 0.1]),
  ellipsoide([0, 0.186, 0.014], [0.064, 0.056, 0.0655]),
  ellipsoide([0, 0.118, -0.05], [0.058, 0.05, 0.052]));

function oreille(v) {
  const s = v.oreille, base = ellipsoide([0, 0, 0], [0.0062, 0.029 * s, 0.0172 * s]);
  const helix = tube([[0.0015, 0.004, 0.0135], [0.003, 0.0205, 0.0115], [0.0045, 0.0285, -0.001], [0.005, 0.018, -0.0145], [0.0045, -0.002, -0.0155], [0.002, -0.018, -0.008]], [0.0022, 0.0032, 0.0036, 0.0036, 0.003, 0.0022]);
  const o = fondre(0.004,
    creuser(0.005, base, ellipsoide([0.0062, 0.002, -0.0005], [0.0052, 0.0185, 0.0098]), ellipsoide([0.0052, -0.003, 0.003], [0.0075, 0.0095, 0.0066])),
    helix, tube([[0.003, 0.013, -0.006], [0.0045, 0.002, -0.0085], [0.003, -0.011, -0.004]], [0.0016, 0.0025, 0.0018]),
    ellipsoide([0.001, -0.0245, 0.002], [0.0048, 0.0085, 0.0078]), ellipsoide([0.0025, -0.003, 0.0125], [0.0032, 0.0055, 0.0034]));
  return o.tourne(-8, 16, -9, [0, 0, 0]).bouge(0.0782, 0.1115, -0.0155);
}

/** La tête sans le cou, dans son repère. */
export function visage(g, nom, avecOreilles = true) {
  const v = reglages(g, nom), h = g === 'homme', N = v.nez, O = v.oeil, B = v.bouche, J = v.machoire, A = v.angle, G = globe(v), a = v.arcade, m = v.menton, av = v.avance * 0.004;
  const oy = O.y, by = B.y, zl = 0.0885;
  let f = fondre(0.03, crane,
    ellipsoide([0, 0.098, 0.016], [0.0565, 0.08, 0.0685]).fondu(0.036),                                          // masque
    miroir(tube([[J + 0.007, 0.085, -0.012], [J, A, 0.0], [J * 0.68, 0.0195, 0.042], [m * 0.55, 0.0145, 0.069 + av]], [0.012, 0.0145, 0.0135, 0.0135])).fondu(0.028),   // mâchoire
    ellipsoide([0, 0.047, 0.014], [J * 0.82, 0.03, 0.054]).fondu(0.034),
    ellipsoide([0, 0.0165, 0.0705 + av], [m, 0.0155, 0.0185]).fondu(0.02),                                         // menton
    ellipsoide([0, 0.0565, 0.0525], [0.0345, 0.0295, 0.0365]).fondu(0.028),                                       // autour des dents
    miroir(tube([[0.0645, 0.1135, -0.004], [0.0585, 0.1075, 0.036], [0.0415, 0.1, 0.062]], [0.0075, 0.0095 + 0.0025 * v.pommette, 0.0105 + 0.002 * v.pommette])).fondu(0.03),   // pommettes
    miroir(ellipsoide([0.034, 0.074, 0.05], [0.0205, 0.029, 0.0205 + 0.006 * v.joue])).fondu(0.036),             // joues
    miroir(tube([[0.006, 0.1445, 0.0755 + 0.0055 * a], [0.031, 0.1485, 0.0735 + 0.006 * a], [0.056, 0.141, 0.0535 + 0.003 * a]], [0.0085, 0.0088, 0.0068])).fondu(0.026),   // arcades
    ellipsoide([0, 0.178, 0.036 + 0.004 * v.front], [0.05, 0.03, 0.044]).fondu(0.03));                             // front
  // creux : tempes, joues, orbites
  f = creuser(0.03, f,
    miroir(ellipsoide([0.089, 0.148, 0.036], [0.018, 0.024, 0.03])).fondu(0.03),
    miroir(ellipsoide([O.x - 0.001, oy + 0.0012, 0.0935], [0.0245, 0.0152, 0.0205], [6, 14, 0])).fondu(0.02),
    miroir(ellipsoide([0.0125, oy + (h ? 0.0035 : 0.001), 0.0945], h ? [0.007, 0.012, 0.0125] : [0.006, 0.0085, 0.0115])).fondu(0.014));
  // nez
  const zn = N.saillie, yb = N.bas + 0.0045;
  f = fondre(0.012, f,
    tube([[0, 0.1385, 0.0765 + 0.003 * a], [0, 0.1255, 0.0815 + 0.0022 * N.bosse + 0.001 * a], [0, 0.109, 0.0895 + 0.0036 * N.bosse + (zn - 0.106) * 0.6], [0, yb + 0.004, zn - 0.0095]], [N.pont * 0.9, N.pont, N.pont * 1.08, N.pointe * 0.9]).fondu(0.017),
    ellipsoide([0, yb - 0.0012, zn - N.pointe], [N.pointe * 1.02, N.pointe * 0.94, N.pointe]).fondu(0.01),
    miroir(ellipsoide([N.l - 0.0002, N.bas + 0.0022, 0.0893], [0.0053 + (N.l - 0.011) * 0.35, 0.0062, 0.0092], [10, 20, 0])).fondu(0.007),
    ellipsoide([0, N.bas - 0.0025, 0.094], [0.0042, 0.0045, 0.0085]).fondu(0.006));
  f = creuser(0.0028, f, miroir(ellipsoide([N.l * 0.55, N.bas - 0.0052, 0.0958], [0.0034 + (N.l - 0.011) * 0.25, 0.0036, 0.0052], [-20, 22, 0])),
    tube([[0, N.bas - 0.0055, 0.0985], [0, B.y + 0.0115, 0.097]], [0.0018, 0.0026]).fondu(0.006));             // narines, gouttière
  // globe et paupières : la peau passe sur l'œil, puis on ouvre l'amande
  const cg = G.c, coussin = boule(cg, G.r + 0.0026);
  f = fondre(0.006, f, miroir(coussin).fondu(0.008));
  const pli = [-0.72, -0.35, 0.05, 0.45, 0.85, 1.12].map((u, i) => {   // pli de la paupière du haut
    const p = paupieres(v, O.x + Math.max(-0.99, Math.min(0.99, u)) * O.l);
    return poser(f, [O.x + u * O.l, p[0] + [0.002, 0.0036, 0.0042, 0.0038, 0.0026, 0.0014][i] * (1 - 0.35 * O.lourd), 0.085 - 9 * (u * O.l) ** 2], 0.0004);
  });
  f = creuser(0.0032, f, miroir(tube(pli, [0.0005, 0.0013, 0.0016, 0.0016, 0.0013, 0.0004])).fondu(0.004));
  if (O.lourd > 0.3) {   // paupière tombante : un bourrelet de peau passe devant, côté tempe
    const b = [[-0.2, 0.0072], [0.4, 0.0066], [0.95, 0.0036], [1.25, 0.0002]].map(([u, dy]) => poser(f, [O.x + u * O.l, O.y + Math.tan(O.tilt * 0.0175) * u * O.l + O.h * 0.35 + dy, 0.08], -0.0008));
    f = fondre(0.006, f, miroir(tube(b, [0.0012, 0.0028 * O.lourd + 0.001, 0.003 * O.lourd + 0.001, 0.0012])).fondu(0.008));
  }
  f = creuser(0.0007, f, miroir(amande(v)));
  // caroncule : petit coin rose, côté nez
  f = fondre(0.002, f, miroir(ellipsoide([O.x - O.l + 0.0014, oy - 0.0012, G.c[2] + 0.0085], [0.0022, 0.0019, 0.0035])));
  // lèvres
  const yh = by + 0.0042;
  f = fondre(0.006, f,
    miroir(ellipsoide([B.l * 0.33, yh + B.haut * 0.1, zl - 0.0052], [B.l * 0.5, B.haut * 0.98, 0.0078], [-8, 24, -9])).fondu(0.005),
    ellipsoide([0, yh - 0.0008, zl - 0.0015], [0.0048, B.haut * 0.72, 0.0058]).fondu(0.004),
    miroir(ellipsoide([B.l * 0.25, by - B.bas * 0.88, zl - 0.0038], [B.l * 0.46, B.bas * 0.88, 0.0072], [6, 20, 5])).fondu(0.005));
  const coin = B.l * 1.04, bords = [-1, -0.86, -0.5, -0.2, 0, 0.2, 0.5, 0.86, 1].map((u) => { const x = u * coin; return poser(f, [x, ligneBouche(v, x), 0.093 - 14 * x * x], Math.abs(u) > 0.9 ? 0.0012 : 0.0003); });
  f = creuser(0.0032, f, tube(bords, [0.0008, 0.0018, 0.0019, 0.002, 0.0021, 0.002, 0.0019, 0.0018, 0.0008]),
    ellipsoide([0, by - B.bas * 2.05 - 0.004, 0.0985 + av * 0.5], [0.0165, 0.0042, 0.0095]).fondu(0.012),                                                  // sous la lèvre
    miroir(boule(poser(f, [coin + 0.002, ligneBouche(v, coin) - 0.0004, 0.082], 0.0012), 0.0014)).fondu(0.008));                          // commissures
  // âge : sillons du nez à la bouche, poches, pattes d'oie
  if (v.age > 0.15) {
    const s = [[N.l + 0.0065, N.bas + 0.0035, 0.09], [N.l + 0.0125, N.bas - 0.0085, 0.085], [B.l + 0.0065, by + 0.0085, 0.08], [B.l + 0.0085, by + 0.0015, 0.077]].map((p, i) => poser(f, p, [0.001, 0.0005, 0.0009, 0.0016][i]));
    f = creuser(0.009, f, miroir(tube(s, [0.0006, 0.0011, 0.0011, 0.0004].map((r) => r * (0.55 + 0.9 * v.age)))));
    const c = [[O.x - 0.0125, oy - 0.0085, 0.08], [O.x - 0.001, oy - 0.0128, 0.079], [O.x + 0.0125, oy - 0.0098, 0.072]].map((p, i) => poser(f, p, [0.0009, 0.0002, 0.0008][i]));
    f = creuser(0.005, f, miroir(tube(c, [0.0004, 0.0008 + 0.0008 * v.age, 0.0004])));
    if (v.age > 0.7) for (const [yy, l] of [[0.171, 0.024], [0.1815, 0.027], [0.1915, 0.021]]) f = creuser(0.005, f, tube([-1, -0.5, 0, 0.5, 1].map((u) => poser(f, [u * l, yy - 0.0016 * Math.cos(u * 4), 0.085], Math.abs(u) > 0.9 ? 0.0008 : 0.0003)), [0.0004, 0.0009, 0.0007, 0.0009, 0.0004]));
  }
  if (!h) f = f.gonfle(-0.0006);
  return avecOreilles ? fondre(0.005, f, miroir(oreille(v)).fondu(0.006)) : f;
}

/** Place un volume du repère de la tête sur le corps. */
export const surTete = (g, v) => v.echelle(MESURES[g].tete, [0, 0, 0]).bouge(0, MESURES[g].yTete, MESURES[g].zTete);
export const tetePos = (g, p) => [p[0] * MESURES[g].tete, p[1] * MESURES[g].tete + MESURES[g].yTete, p[2] * MESURES[g].tete + MESURES[g].zTete];

/** Pièce « tête » : visage, oreilles, cou et haut de poitrine (caché sous le col). Couleur blanche : le teint est mis après. */
export function pieceTete(g, nom, ref) {
  const M = MESURES[g], C = corps(g), v = reglages(g, nom), t = surTete(g, visage(g, nom)), s = M.tete, O = v.oeil;
  const dessous = surTete(g, ellipsoide([0, 0.036, -0.022], [0.04, 0.026, 0.042]));   // le dessous du menton reste creux : la mâchoire se détache du cou
  const tout = fondre(0.018, C.tronc, dessous.fondu(0.02), t.fondu(0.012));
  const yBas = M.neck[1] - 0.075;
  const champT = garder(0, tout, plan([0, -1, 0], -yBas), champ((x, y, z) => Math.hypot(x, z + 0.01) - 0.128 * s - Math.max(0, y - M.yTete) * 0.4));
  const P = (p) => tetePos(g, p), fin = pres([P([0.018, O.y, 0.08]), P([0.034, O.y, 0.08]), P([0.05, O.y, 0.068])], 0.013, 9), moyen = pres([P([0, 0.088, 0.1]), P([0.012, 0.053, 0.09]), P([0.0, 0.053, 0.09]), P([0.024, 0.052, 0.08])], 0.015, 5), oreilles = pres([P([0.078, 0.115, -0.012])], 0.024, 3.4);
  return fabriquer({
    nom: 'tete', champ: champT, maille: 0.0021 * s, triangles: 2750, symetrie: true, finesse: 0.0009, importance: (x, y, z) => { x = Math.abs(x); return Math.max(fin(x, y, z), moyen(x, y, z), oreilles(x, y, z)) * (0.35 + 0.65 * doux(z, -0.05, 0.04)) * (y < M.yTete - 0.01 ? 0.5 : 1); },
    ao: tout, portee: 0.055, ombre: 0.72, teinteOmbre: 0xa05a48, nomZone: 'peau', couleur: 0xffffff,
    contour: (q) => { const l = Math.hypot(Math.abs(q.x) / s - O.x, (q.y - M.yTete) / s - O.y, (q.z - M.zTete) / s - 0.078), b = Math.hypot(q.x / s * 0.6, (q.y - M.yTete) / s - 0.053, (q.z - M.zTete) / s - 0.09); const f = doux(q.z / s, 0.03, 0.075) * doux((q.y - M.yTete) / s, 0.02, 0.035);   // presque pas de trait au milieu du visage : la lumière suffit
      return doux(q.ao, 0.4, 0.85) * doux(l, 0.018, 0.034) * doux(b, 0.02, 0.034) * (1 - 0.6 * f) * (q.y < yBas + 0.03 ? 0 : 1); },
    poids: { de: ref, lisse: 0.004 },
  });
}
/** Les deux globes, dans le repère du corps : petites calottes de sphère (l'iris est dessiné par la matière). */
export function pieceYeux(g, nom) {
  const v = reglages(g, nom), G = globe(v);
  return fabriquer({
    nom: 'yeux', champ: surTete(g, miroir(garder(0, boule(G.c, G.r), plan([0, 0, -1], -(G.c[2] + 0.003))))), maille: 0.0026 * MESURES[g].tete, triangles: 140, symetrie: true, contour: false, ao: false,
    nomZone: 'oeil', couleur: 0xffffff, poids: { seul: 'head' },
  });
}
export { capsule, mele, tache, union };
