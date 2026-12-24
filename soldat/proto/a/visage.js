// Les visages du style « Conte ». Repère de la tête : menton en y = 0, sommet du crâne en y = 0,42, le visage regarde +z.
// Un visage = un jeu de chiffres (VISAGES) ; la femme et l'homme partagent les mêmes, adoucis ou durcis (genreVisage).
import { ellipsoide, boite, boule, tube, plan, champ, union, fondre, creuser, garder, miroir, poser, meche, fabriquer, mele, doux, tache, pres, reunir, mailleMeche, normalesFaces } from '../../src/render/sculpt.js';
import { corpsDe, referenceDe } from './corps.js';
import { plisSculptes, arete, adoucir, placerPiece } from './outils.js';

const { abs, max, min, sqrt, hypot, exp } = Math;

/** Quatre visages, bien différents de silhouette. 1 = moyen ; les longueurs sont en mètres. */
export const VISAGES = {
  // ouvert et franc : grands yeux ronds, nez droit au bout rond, mâchoire nette, sourire
  franc: { machoire: 0.094, basse: 0.05, menton: 1, haut: 0, avance: 0.002, pommette: 0.9, joue: 0.45, arcade: 0.9, front: 0, nez: { l: 1, large: 1, bosse: 0, bout: 1.02, leve: 0.004 }, levre: 1, bouche: 0.05, sourire: 1, oeil: { h: 0.0245, b: 0.0185, l: 0.0425, pente: 0.03, x: 0.0655 }, oreille: 1, rides: 0, sourcil: { h: 0.242, pente: 0.04, arc: 1, large: 1.05 }, creux: 0 },
  // anguleux : long et fin, pommettes hautes, joues creuses, nez busqué, regard étroit, menton en pointe
  aigu: { machoire: 0.08, basse: 0.044, menton: 0.72, haut: 0.008, avance: 0.01, pommette: 1.4, joue: -0.25, arcade: 1.4, front: -0.002, nez: { l: 1.12, large: 0.8, bosse: 0.0095, bout: 0.78, leve: -0.006 }, levre: 0.8, bouche: 0.044, sourire: 0.6, oeil: { h: 0.0195, b: 0.0145, l: 0.043, pente: 0.15, x: 0.063 }, oreille: 1.02, rides: 0.15, sourcil: { h: 0.232, pente: 0.26, arc: 0.7, large: 0.92 }, creux: 0.6 },
  // rond : large, joues pleines, nez en bouton, grand sourire, petit double menton
  rond: { machoire: 0.114, basse: 0.056, menton: 1.12, haut: 0, avance: -0.005, pommette: 0.7, joue: 1.7, arcade: 0.6, front: 0.002, nez: { l: 0.82, large: 1.22, bosse: -0.004, bout: 1.28, leve: 0.011 }, levre: 1.15, bouche: 0.056, sourire: 1.45, oeil: { h: 0.0225, b: 0.0145, l: 0.0405, pente: -0.02, x: 0.068 }, oreille: 1.12, rides: 0, sourcil: { h: 0.246, pente: -0.12, arc: 1.3, large: 1.1 }, creux: 0 },
  // ancien : marqué par les années, mâchoire carrée, nez large et cassé, paupières lourdes, sourcils en broussaille
  ancien: { machoire: 0.108, basse: 0.036, menton: 1.4, haut: -0.004, avance: 0.008, pommette: 1.25, joue: 0.05, arcade: 1.6, front: 0.004, nez: { l: 1.14, large: 1.36, bosse: 0.0085, bout: 1.2, leve: -0.008 }, levre: 0.82, bouche: 0.049, sourire: 0.7, oeil: { h: 0.0185, b: 0.0145, l: 0.0395, pente: -0.13, x: 0.0645 }, oreille: 1.25, rides: 1, sourcil: { h: 0.235, pente: -0.02, arc: 0.85, large: 1.4 }, creux: 0.75 },
};
export const OEIL = { r: 0.056, y: 0.18, z: 0.0795 };

/** Formes d'yeux au choix : facteurs appliqués à la fente du visage. */
export const FORMES_YEUX = { vifs: { h: 1, b: 1, pente: 0 }, doux: { h: 0.9, b: 0.96, pente: -0.12 }, percants: { h: 0.78, b: 0.88, pente: 0.09 } };
/** Chiffres d'un visage pour un genre. */
export function reglages(nom, genre, yeux = 'vifs') {
  const q = FORMES_YEUX[yeux], v0 = VISAGES[nom], v = { ...v0, oeil: { ...v0.oeil, h: v0.oeil.h * q.h, b: v0.oeil.b * q.b, pente: v0.oeil.pente + q.pente } }, F = genre === 'femme';
  return F ? {
    ...v, F, machoire: v.machoire * 0.84, menton: v.menton * 0.66, arcade: v.arcade * 0.35, pommette: v.pommette * 1.05, joue: v.joue + 0.15, levre: v.levre * 1.3, bouche: v.bouche * 0.9, oreille: v.oreille * 0.86, rides: v.rides * 0.7, creux: v.creux * 0.3,
    nez: { ...v.nez, l: v.nez.l * 0.88, large: v.nez.large * 0.76, bosse: v.nez.bosse * 0.55, bout: v.nez.bout * 0.8, leve: v.nez.leve + 0.006 },
    oeil: { ...v.oeil, h: v.oeil.h * 1.14, b: v.oeil.b * 1.08, l: v.oeil.l * 1.05, pente: v.oeil.pente + 0.07 }, sourcil: { ...v.sourcil, large: v.sourcil.large * 0.66, h: v.sourcil.h + 0.005, arc: v.sourcil.arc * 1.3 },
  } : { ...v, F };
}

/** Crâne seul (sans visage) : base des cheveux, la même pour tous. */
export const CRANE = fondre(0.05, ellipsoide([0, 0.258, -0.028], [0.147, 0.152, 0.166]), ellipsoide([0, 0.19, -0.05], [0.126, 0.115, 0.13]));

/** Contour de la fente de l'œil : distance (négative dans l'ouverture). */
export function fente(o, bord = 0) {
  return champ((x, y, z) => {
    if (z < OEIL.z - 0.012) return 0.02;
    const u = (abs(x) - o.x) / o.l, e = u * o.l * o.pente, a = min(abs(u), 1), dy = y - OEIL.y - e;
    const haut = o.h * sqrt(max(0, 1 - a ** 2.3)) * (1 + 0.1 * u), bas = -o.b * sqrt(max(0, 1 - a ** 2.6)) * (1 + 0.12 * u);
    return max(dy - haut, bas - dy, (abs(u) - 1) * o.l) - bord;
  }, { pente: 2.2, boite: [-0.12, OEIL.y - 0.04, OEIL.z - 0.03, 0.12, OEIL.y + 0.045, 0.2] });
}

const memo = new Map();
/** Volumes d'une tête : { r, peau, oeil (globe gauche), crane, bouche(x) }. */
export function teteDe(nom, genre, yeux = 'vifs') {
  const cle = nom + genre + yeux;
  if (memo.has(cle)) return memo.get(cle);
  const r = reglages(nom, genre, yeux), { nez, oeil: o, F } = r, J = r.machoire, s = r.sourire, yb = r.basse;
  const globe = boule([o.x, OEIL.y, OEIL.z], OEIL.r);
  const zNez = 0.2 + 0.016 * (nez.l - 1), yNez = 0.126 - 0.03 * (nez.l - 1) + nez.leve;
  const masse = fondre(0.05, CRANE,
    ellipsoide([0, 0.186, 0.028 + r.front], [0.13, 0.112, 0.106]),                                                     // masque du visage, sous le front
    miroir(tube([[0.119, 0.158, -0.004], [J + 0.008, yb + 0.03, 0.002], [J * 0.7, yb - 0.01, 0.05], [0.024 * r.menton, 0.021, 0.092 + r.avance]], [0.02, 0.026, 0.028, 0.022]), 0.05).fondu(0.055),   // os de la mâchoire
    ellipsoide([0, 0.105, 0.05], [0.098 + (J - 0.094) * 0.6, 0.088, 0.084]).fondu(0.055),                                                  // chair au milieu, sous les joues
    miroir(ellipsoide([J * 0.76, 0.078, 0.062], [0.036, 0.046, 0.044])).fondu(0.05),                                   // entre la joue et la mâchoire
    ellipsoide([0, 0.076, 0.105], [0.052, 0.04, 0.037]).fondu(0.04),                                                   // masse de la bouche
    boite([0, 0.024 + r.haut * 0.4, 0.108 + r.avance], [0.032 * r.menton, 0.022, 0.024], 0.02).fondu(0.032));          // menton
  const plein = fondre(0.03, masse,
    miroir(ellipsoide([0.092, 0.14, 0.078], [0.04, 0.026, 0.034], [0, 0, -14])).fondu(0.045 - 0.008 * (r.pommette - 1)),
    ...(r.pommette > 1.1 ? [miroir(ellipsoide([0.102, 0.15, 0.076], [0.03, 0.015, 0.03], [0, 20, -20])).fondu(0.034)] : []),
    miroir(ellipsoide([0.069 + 0.008 * r.joue, 0.106, 0.092], [0.034 + 0.01 * r.joue, 0.03 + 0.01 * r.joue, 0.028 + 0.012 * r.joue])).fondu(0.04),   // joues
    ...(r.joue > 1.2 ? [ellipsoide([0, 0.0, 0.075], [0.07, 0.024, 0.05]).fondu(0.03)] : []),                            // double menton
    miroir(tube([[0.014, 0.218, 0.136], [0.05, 0.237, 0.1375 + 0.004 * r.arcade], [0.09, 0.231, 0.111], [0.12, 0.205, 0.066]], [0.008, 0.013, 0.013, 0.008].map((v) => v * (0.72 + 0.28 * r.arcade)))).fondu(0.032),   // arcades
    boite([0, 0.276, 0.092 + r.front], [0.062, 0.036, 0.03], 0.028).fondu(0.05));                                       // front
  // nez : arête aplatie sur le dessus, bout rond, ailes
  const nw = 0.5 + 0.5 * nez.large;
  const nezV = fondre(0.018,
    tube([[0, 0.224, 0.116], [0, 0.196, 0.1225 + nez.bosse * 0.5], [0, 0.164, 0.137 + nez.bosse], [0, yNez + 0.006, zNez - 0.042]], [0.011, 0.0135, 0.018, 0.0225].map((v) => v * nw), { aplat: [2.1, 2.05, 1.85, 1.3], haut: [0, 0.3, 1] }),   // l'arête : un coin plein, large à la base
    ellipsoide([0, yNez + 0.001, zNez - 0.0235], [0.0245 * nez.bout, 0.0205 * nez.bout, 0.0235 * (0.7 + 0.3 * nez.bout)]),
    miroir(ellipsoide([0.0225 * nez.large, yNez - 0.005, zNez - 0.046], [0.0145 * nez.large, 0.0145, 0.022], [0, 16, 0])).fondu(0.012),
    ...(nez.l > 1.1 ? [ellipsoide([0, yNez - 0.014, zNez - 0.024], [0.0125 * nez.large, 0.012, 0.0135]).fondu(0.014)] : []));   // pointe qui plonge
  const L = r.bouche, yB = 0.0725 + (F ? 0.002 : 0) + r.haut, bouche = (x) => yB + (s * 4.4 - 0.2) * x * x;             // ligne de la bouche
  const zB = (x) => 0.1465 - 10 * x * x + r.avance * 0.6, e = r.levre;
  const levres = fondre(0.006,
    tube([-1, -0.62, -0.24, 0, 0.24, 0.62, 1].map((t) => [t * L, bouche(t * L) + [0.0015, 0.0052, 0.0072, 0.006, 0.0072, 0.0052, 0.0015][Math.round((t < 0 ? -1 : 1) * (abs(t) > 0.9 ? 3 : abs(t) > 0.5 ? 2 : abs(t) > 0.1 ? 1 : 0)) + 3] * e, zB(t * L) - 0.0015]), [0.002, 0.0052, 0.0072, 0.0066, 0.0072, 0.0052, 0.002].map((v) => v * (0.7 + 0.3 * e))),
    tube([-0.86, -0.5, 0, 0.5, 0.86].map((t) => [t * L, bouche(t * L) - (0.0085 * (1 - t * t) + 0.002) * e, zB(t * L) - 0.0005]), [0.003, 0.0078, 0.0095, 0.0078, 0.003].map((v) => v * (0.7 + 0.3 * e))));
  // l'oreille suit la largeur de la tête à cet endroit
  const [ox, oy, oz] = poser(plein, [0.2, 0.162, 0.0], 0), range = (v) => v.tourne(0, -24, -7, [0, 0, 0]).echelle(1.08 * r.oreille, [0, 0, 0]).bouge(ox + 0.003, oy, oz + 0.002);
  const oreille = range(creuser(0.007,
    fondre(0.01, ellipsoide([0, 0.006, 0], [0.0125, 0.036, 0.0255], [8, 0, 0]), ellipsoide([-0.002, -0.027, 0.006], [0.0105, 0.0155, 0.0145])),
    ellipsoide([0.0145, 0.008, 0.003], [0.0105, 0.0235, 0.0155], [8, 0, 0]), ellipsoide([0.012, -0.008, 0.012], [0.009, 0.0125, 0.0095])));
  // traits creusés ou gonflés : sillons du sourire, cernes, rides
  const R = r.rides, k = r.creux;
  const plis = plisSculptes([
    { p: [[0.032, 0.122, 0.15], [L + 0.008, 0.103, 0.14], [L + 0.018, 0.078, 0.122], [L + 0.012, 0.06, 0.118]], l: 0.014, f: -0.0022 - 0.0014 * s - 0.0026 * R },
    { p: [[0.04, 0.149, 0.133], [0.064, 0.143, 0.134], [0.09, 0.15, 0.12]], l: 0.012, f: -0.001 - 0.003 * R },
    { p: [[0.102, 0.12, 0.08], [0.09, 0.088, 0.085], [0.07, 0.056, 0.093]], l: 0.042, f: -0.0125 * k },               // joue creuse
    { p: [[L + 0.004, bouche(L) + 0.002, 0.13], [L + 0.006, bouche(L) - 0.005, 0.128]], l: 0.0125, f: -0.005 },          // coin de la bouche
    { p: [[-0.026, 0.0455, 0.14], [0, 0.0425, 0.146], [0.026, 0.0455, 0.14]], l: 0.013, f: -0.0044, sym: false },         // creux sous la lèvre
    { p: [[0, 0.113, 0.16], [0, 0.092, 0.155]], l: 0.0085, f: -0.0022, sym: false },                                     // sillon sous le nez
    ...(R > 0.1 ? [
      { p: [[-0.058, 0.279, 0.13], [0, 0.283, 0.14], [0.058, 0.279, 0.13]], l: 0.0085, f: -0.0036 * R, sym: false },
      { p: [[-0.047, 0.299, 0.12], [0, 0.303, 0.135], [0.047, 0.299, 0.12]], l: 0.008, f: -0.003 * R, sym: false },
      { p: [[0.112, 0.182, 0.1], [0.127, 0.189, 0.075]], l: 0.0075, f: -0.0034 * R }, { p: [[0.111, 0.171, 0.1], [0.126, 0.166, 0.075]], l: 0.0075, f: -0.0034 * R },
      { p: [[0.0095, 0.212, 0.147], [0.0115, 0.234, 0.15]], l: 0.0075, f: -0.0036 * R },
      { p: [[0.054, 0.046, 0.125], [0.066, 0.026, 0.09]], l: 0.018, f: 0.0045 * R },                                      // bajoue
    ] : []),
  ]);
  const visage = fondre(0.02, plein, nezV.fondu(0.018)).deplace(plis, 0.02, 1.2);
  const avecLevres = fondre(0.008, visage, levres);
  // orbites, puis paupières : une coque autour du globe, percée par la fente
  const orbite = miroir(fondre(0.02, ellipsoide([o.x + 0.001, OEIL.y + 0.003, 0.152], [0.05, 0.034, 0.027]), boule([0.026, 0.194, 0.158], 0.009)));
  const paupieres = miroir(union(
    boule([o.x, OEIL.y + 0.0012, OEIL.z + 0.0012], OEIL.r + 0.009).et(plan([0, -1, 0.0], -(OEIL.y - 0.0)), 0.004),
    boule([o.x, OEIL.y - 0.001, OEIL.z], OEIL.r + 0.0062).et(plan([0, 1, 0], OEIL.y + 0.001), 0.004)).et(plan([0, 0, -1], -(OEIL.z + 0.012)), 0.01));
  const sillon = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((t) => poser(avecLevres, [t * L * 1.05, bouche(t * L * 1.05), zB(t * L) + 0.004], abs(t) > 0.9 ? 0.0016 : 0.0002));
  const peau = creuser(0.003,
    fondre(0.0095, creuser(0.022, avecLevres, orbite), paupieres.fondu(0.0095), miroir(oreille).fondu(0.01)),
    fente(o).fondu(0.0025), tube(sillon, [0.0016, 0.0028, 0.0036, 0.0038, 0.0036, 0.0028, 0.0016]).fondu(0.004));
  const conque = range(fondre(0.004, ellipsoide([0.0145, 0.008, 0.003], [0.0105, 0.0235, 0.0155], [8, 0, 0]), ellipsoide([0.012, -0.008, 0.012], [0.009, 0.0125, 0.0095])));
  const t = { r, peau, globe, conque, bouche, visage: plein, avecLevres, zB, L, yB, yNez, zNez, oreille: [ox, oy, oz], nom, genre };
  memo.set(cle, t);
  return t;
}

/** Placement de la tête sur un corps : volume du repère de la tête → repère du modèle. */
export const surCorps = (genre, v) => { const m = corpsDe(genre).m; return v.echelle(m.tete, [0, 0, 0]).bouge(0, m.menton, 0.012); };
export const versTete = (genre, x, y, z) => { const m = corpsDe(genre).m, k = 1 / m.tete; return [x * k, (y - m.menton) * k, (z - 0.012) * k]; };


/** La tête et le cou (jusque sous l'encolure), peints en dosages [rouge, ombre, clair] (voir teintes.js). */
export function pieceTete(nom, genre, { triangles = 2440, ao = null, yeux = 'vifs', masques } = {}) {
  const t = teteDe(nom, genre, yeux), c = corpsDe(genre), { r, L, bouche } = t, o = r.oeil, k = c.m.tete;
  const entier = fondre(0.028, surCorps(genre, t.peau), c.cou.fondu(0.026), c.torse.fondu(0.045));
  const Y = c.m.cou - 0.115;
  const loc = (f) => champ((x, y, z) => { const q = versTete(genre, x, y, z); return f(...q) * k; });
  const levres = loc((x, y, z) => {
    if (z < 0.09) return 1;
    const q = sqrt(max(0, 1 - (x / (L * 0.98)) ** 2)), h = y - bouche(x), e = r.levre;
    return max(h - (0.0118 * q ** 0.75 - 0.0024 * exp(-((x / 0.0075) ** 2))) * (0.72 + 0.28 * e), -(0.0178 * q ** 0.9) * (0.72 + 0.28 * e) - h, abs(x) - L * 0.97);
  });
  const ligne = loc((x, y, z) => (z < 0.09 ? 1 : max(abs(y - bouche(x)) - 0.0021 - 0.0014 * max(0, 1 - (x / L) ** 2), abs(x) - L * 1.05)));
  const G = entier, [ox, oy, oz] = t.oreille;
  const couleur = (s) => {
    const [x, y, z] = versTete(genre, s.x, s.y, s.z), q = { x, y, z };
    const rouge = 0.62 * tache(q, [0.08, 0.122, 0.11], 0.06) + 0.55 * tache(q, [0, t.yNez, 0.19], 0.042) + 0.4 * tache(q, [ox, oy, oz], 0.055) + 0.2 * tache(q, [0, 0.02, 0.13], 0.045) + 0.25 * (1 - s.ao);
    const ombre = 0.16 * doux(y, 0.11, -0.08) + 0.12 * doux(z, 0.05, -0.05) * doux(y, 0.26, 0.12) + 0.3 * tache(q, [0.058, 0.208, 0.128], 0.046) + 0.12 * r.rides * tache(q, [0.06, 0.142, 0.13], 0.035)
      + 0.7 * doux(t.conque.d(abs(x), y, z), 0.003, -0.001) + (r.F ? 0 : 0.15 * doux(y, 0.09, 0.055) * doux(z, 0.0, 0.08) * doux(y, -0.03, 0.01)) + 0.8 * (1 - s.ao);
    const ax = abs(x), pli = (p, l) => { let d = 1; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], u = [b[0] - a[0], b[1] - a[1]], w = max(0, min(1, ((ax - a[0]) * u[0] + (y - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2))); d = min(d, hypot(ax - a[0] - u[0] * w, y - a[1] - u[1] * w)); } return z > 0.04 ? doux(d, l, 0) : 0; };
    const trait = 0.62 * tache(q, [0, t.yNez - 0.02, 0.168], 0.026) + (0.14 + 0.6 * r.rides) * pli([[0.034, 0.118], [L + 0.008, 0.1], [L + 0.018, 0.066]], 0.012) + 0.6 * r.rides * (pli([[0, 0.283], [0.058, 0.279]], 0.008) + pli([[0, 0.303], [0.047, 0.299]], 0.007) + pli([[0.106, 0.183], [0.127, 0.192]], 0.007) + pli([[0.106, 0.172], [0.126, 0.164]], 0.007) + pli([[0.038, 0.149], [0.064, 0.142], [0.09, 0.15]], 0.008));
    const clair = 0.55 * tache(q, [0, t.yNez + 0.012, 0.2], 0.022) + 0.34 * tache(q, [0.094, 0.154, 0.105], 0.034) + 0.22 * tache(q, [0, 0.275, 0.135], 0.075) + 0.25 * arete(G, s, 0.01) * doux(s.ny, -0.4, 0.4);
    return [min(rouge, 1), min(ombre + trait, 1), min(clair, 1)];
  };
  const contour = (s) => { const [x, y, z] = versTete(genre, s.x, s.y, s.z), ax = abs(x), h = 0.022, plat = z > -0.04 && s.y > c.m.cou ? doux(G.d(s.x + s.nx * h, s.y + s.ny * h, s.z + s.nz * h) / h, 0.88, 0.985) : 1; return plat * (z > -0.012 && ax > 0.09 ? doux(hypot(y - 0.2, z - 0.035), 0.055, 0.085) : 1) * (z > 0.004 && ax > 0.085 ? doux(s.nz, -0.32, -0.06) : 1) * doux(s.ao, 0.35, 0.8) * (z < 0.0 || y < 0.004 ? 1 : doux(abs(s.nz), 0.94, 0.55) * doux(hypot(ax - o.x, (y - OEIL.y) * 1.05), 0.046, 0.066) * doux(hypot(x * 0.62, y - t.yB), 0.026, 0.042) * doux(hypot(x, y - t.yNez + 0.016), 0.022, 0.034)); };
  const V = (x, y, z) => [x * k, y * k + c.m.menton, z * k + 0.012];
  const imp1 = pres([V(o.x, OEIL.y, 0.13), V(-o.x, OEIL.y, 0.13), V(0, t.yB, 0.145)], 0.05, 6), imp2 = pres([V(0, t.yNez, 0.19), V(ox, oy, oz), V(-ox, oy, oz)], 0.045, 3);
  const traits = (x, y, z) => { const ax = abs(x); return min(hypot(ax - o.x, (y - OEIL.y) * 1.25) - 0.042, hypot(x, y - t.yNez) - 0.028, hypot(x * 0.7, y - t.yB) - 0.032, hypot(ax - ox, y - oy, z - oz) - 0.045); };
  const piece = fabriquer({
    nom: 'tete', champ: garder(0, entier, plan([0, -1, 0], -Y), champ((x) => abs(x) - 0.142 * k - 0.045)), maille: 0.0034, triangles, symetrie: true, importance: (x, y, z) => imp1(x, y, z) * imp2(x, y, z) * (y < c.m.cou ? 0.35 : 1), ao: ao || entier, portee: 0.05,
    couleur, nomZone: 'peau', ombre: 0, contour,
    zones: [{ nom: 'levres', champ: levres, couleur: (s) => [(r.F ? 0.05 : 0.38) + 0.22 * doux(s.ny, 0.2, 0.9), 0.6 * (1 - s.ao), 0] }, { nom: 'bouche', champ: ligne, couleur: 0 }],
    poids: { de: referenceDe(genre) }, masques, marge: 0.03,
  });
  return adoucir(piece, entier, (x, y, z) => { const q = versTete(genre, x, y, z); return 0.018 * doux(traits(...q), 0, 0.03); });
}

/** Mèche ou tube posé tel quel sur la tête : peu de triangles, courbes parfaites. */
function traitDirect(nom, volumes, genre, { cotes = 6, anneaux = 9, zone, couleur, contour = false }) {
  const k = corpsDe(genre).m.tete, p = fabriquer({ nom, maillage: reunir(volumes.map((v) => mailleMeche(v, { cotes, anneaux }))), ao: false, contour, nomZone: zone, ombre: 0, couleur, poids: { seul: 'head' } });
  return placerPiece(p, { s: k, t: [0, corpsDe(genre).m.menton, 0.012] });
}

/** Les deux yeux et le trait des cils. regard : décalage de l'iris [x, y] en mètres. */
export function pieceYeux(nom, genre, { regard = [0, 0], yeux = 'vifs' } = {}) {
  const t = teteDe(nom, genre, yeux), o = t.r.oeil, F = t.r.F, k = corpsDe(genre).m.tete, C = [o.x - 0.0025, OEIL.y - 0.0005], ri = F ? 0.0288 : 0.0268;
  // globe : des cercles parfaits, tracés autour de l'iris, jusqu'au bord de la fente
  const Rg = OEIL.r - 0.0004, [gx, gy] = [C[0] + regard[0], C[1] + regard[1]], nt = 20, F0 = fente(o), pos = [], tri = [], zone = [];
  const surGlobe = (x, y, h = 0) => { const dx = x - o.x, dy = y - OEIL.y, r = Rg + h, d = hypot(dx, dy), q = d > r * 0.96 ? (r * 0.96) / d : 1; return [o.x + dx * q, OEIL.y + dy * q, OEIL.z + sqrt(max(0, r * r - (dx * q) ** 2 - (dy * q) ** 2))]; };
  const eventail = (cx, cy, r, h, z, n) => { const c0 = pos.length; pos.push(surGlobe(cx, cy, h)); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; pos.push(surGlobe(cx + r * Math.cos(a), cy + r * Math.sin(a), h)); } for (let i = 0; i < n; i++) { tri.push(c0, c0 + 1 + i, c0 + 1 + ((i + 1) % n)); zone.push(z); } };
  const bordBlanc = Array.from({ length: nt }, (_, i) => { const a = (i / nt) * 2 * Math.PI; let r = ri * 1.04; while (r < 0.06 && F0.d(gx + r * Math.cos(a), gy + r * Math.sin(a), 0.14) < 0.0045) r += 0.001; return r; });
  for (const c of [1, -1]) {
    const d0 = pos.length, t0 = tri.length, dxr = c > 0 ? 0 : -2 * regard[0];
    eventail(gx + dxr, gy, ri * 0.47, 0, 3, nt); const rangs = [d0 + 1];
    for (const [r, z] of [[ri * 0.88, 2], [ri, 1], [null, 0]]) { const d = pos.length; for (let i = 0; i < nt; i++) { const a = (i / nt) * 2 * Math.PI, q = r ?? bordBlanc[i]; pos.push(surGlobe(gx + dxr + q * Math.cos(a), gy + q * Math.sin(a))); } const A = rangs.at(-1); for (let i = 0; i < nt; i++) { const j = (i + 1) % nt; tri.push(A + i, d + i, d + j, A + i, d + j, A + j); zone.push(z, z); } rangs.push(d); }
    eventail(gx + dxr + ri * 0.34 * c, gy + ri * 0.4, ri * 0.27, 0.0007, 4, 10); eventail(gx + dxr - ri * 0.42 * c, gy - ri * 0.46, ri * 0.13, 0.0007, 4, 7);
    if (c < 0) { for (let i = d0; i < pos.length; i++) pos[i][0] *= -1; for (let i = t0; i < tri.length; i += 3) { const v = tri[i]; tri[i] = tri[i + 1]; tri[i + 1] = v; } }
  }
  const Yt = (s) => s.y, blanc = (s) => mele(0xfdf6ea, 0x9c8790, 0.85 * doux(Yt(s), OEIL.y + o.h * 0.25, OEIL.y + o.h * 0.95) + 0.25 * doux(abs(abs(s.x) - o.x), 0.026, 0.042)), un = (nom, couleur) => ({ nom, couleur, champ: champ(() => 1) });
  const globes = placerPiece(fabriquer({
    nom: 'yeux', maillage: normalesFaces({ pos: Float32Array.from(pos.flat()), nor: null, tri: Uint32Array.from(tri), zone: Uint8Array.from(zone) }), contour: false, ao: false, ombre: 0, nomZone: 'oeil', couleur: blanc, poids: { seul: 'head' },
    zones: [un('iris', 0), un('iris2', (s) => [doux(Yt(s), OEIL.y + 0.013, OEIL.y - 0.016), 0, 0]), un('pupille', 0x0c0809), un('reflet', 0xffffff)],
  }), { s: k, t: [0, corpsDe(genre).m.menton, 0.012] });
  // bord de la paupière du haut : un trait plein et net, qui s'épaissit vers l'extérieur
  const paupiere = boule([o.x, OEIL.y + 0.0012, OEIL.z + 0.0012], OEIL.r + 0.009), bout = F ? 1.2 : 1.04, U = [-0.98, -0.8, -0.45, 0, 0.45, 0.8, bout];
  const bord = U.map((u) => { const a = min(abs(u), 1), y = OEIL.y + u * o.l * o.pente + o.h * sqrt(max(0, 1 - a ** 2.3)) * (1 + 0.1 * u) + (u > 1 ? (F ? 0.009 : 0.002) : 0); return poser(paupiere, [o.x + u * o.l, y, OEIL.z + 0.06], u > 1 ? (F ? 0.004 : 0.0022) : 0.0004); });
  const e = F ? 1.45 : 1, R = [0.0012, 0.0024, 0.0034, 0.004, 0.0044, 0.0042, 0.0008].map((v) => v * e);
  const cil = (c) => tube(bord.map(([x, y, z]) => [x * c, y, z]), R, { aplat: 0.62, haut: [0, 0, 1] });
  // bord du bas : une fine paupière de peau, qui cache la coupe du globe
  const dessous = boule([o.x, OEIL.y - 0.001, OEIL.z], OEIL.r + 0.0056), bas = [-0.99, -0.8, -0.4, 0, 0.4, 0.8, 1.01].map((u) => { const a = min(abs(u), 1); return poser(dessous, [o.x + u * o.l, OEIL.y + u * o.l * o.pente - o.b * sqrt(max(0, 1 - a ** 2.6)) * (1 + 0.12 * u), OEIL.z + 0.06], 0.0002); });
  const pli = (c) => tube(bas.map(([x, y, z]) => [x * c, y, z]), [0.002, 0.0023, 0.0025, 0.0026, 0.0025, 0.0025, 0.0022], { aplat: 0.8, haut: [0, 0, 1] });
  return [globes, traitDirect('cils', [cil(1), cil(-1)], genre, { cotes: 4, anneaux: 8, zone: 'cils', couleur: 0 }), traitDirect('paupieres', [pli(1), pli(-1)], genre, { cotes: 4, anneaux: 6, zone: 'peau', couleur: (s) => [0.5, 0.42 - 0.3 * doux(s.ny, -0.2, 0.8), 0] })];
}

/** Sourcils : une mèche épaisse posée sur l'arcade de chaque côté, en broussaille quand le visage est âgé. */
export function pieceSourcils(nom, genre) {
  const t = teteDe(nom, genre), q = t.r.sourcil, V = t.visage, w = q.large;
  const un = (cote) => {
    const y = (u) => q.h + 0.0105 * q.arc * (1 - (2 * u - 0.8) ** 2) - q.pente * 0.05 * (0.5 - u);
    const P = [[0.017, y(0), 0.155], [0.045, y(0.34), 0.152], [0.078, y(0.7), 0.13], [0.113, y(1) - 0.008, 0.1]].map(([x, yy, z]) => poser(V, [x * cote, yy, z], 0.0045));
    return meche(P, { crane: V, large: [0.0088, 0.0128, 0.0105, 0.0016].map((v) => v * w), epais: [0.0055, 0.0085, 0.007, 0.0016].map((v) => v * (0.45 + 0.55 * w)) });
  };
  return traitDirect('sourcils', [un(1), un(-1)], genre, { cotes: 5, anneaux: 7, zone: 'cheveux', contour: 0.3, couleur: (s) => [0.34 * doux(s.ny, -0.1, 0.9), 0.85, 0] });
}
