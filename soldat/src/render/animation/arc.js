// L'arc : tenu de la main gauche, tiré de la droite. prise : [doigts droits, doigts gauches, corde tendue, main sur la corde].
import { posture, geste, arc, vide } from './posture.js';

const main = (doigts, pouce) => vide(-1, doigts, pouce), TIRE = main([0.08, 0.02, 1], [0, 1, 0.05]);
const REPOS = posture({ hanches: [0.02, -0.012, 0], bassin: [0, 0.1, 0], torse: [0.02, -0.06, 0], d: [[-0.26, -1.06, 0.08], main([0.12, -1, 0.12], [0.2, 0.1, 1])], g: [[0.3, -1.04, 0.24], arc([0.12, -0.86, 0.45], [-0.05, 0.42, 0.9])], piedD: [-0.17, 0, -0.06, 0, -0.42], piedG: [0.13, 0, 0.09, 0, 0.16], prise: [0.3, 1, 0, 0] });
// de profil, une flèche déjà encochée, l'arc bas
const GARDE = posture({ hanches: [0, -0.09, -0.01], bassin: [0.05, -0.5, 0], torse: [0.12, -0.4, 0], tete: [0.04, 0, 0], d: [[0.1, -0.5, 0.5], main([0.45, -0.15, 0.9], [0.1, 1, 0.1])], g: [[-0.02, -0.5, 0.78], arc([0.05, -0.3, 1], [-0.5, 0.85, 0.2])], piedD: [-0.17, 0, -0.32, 0, -1], piedG: [0.12, 0, 0.26, 0, -0.05], prise: [0.72, 1, 0.12, 1] });
const COURSE = posture({ racine: [0, 0, 0, 0.09, 0], hanches: [0, -0.03, 0], bassin: [0.06, 0, 0], torse: [0.14, 0, 0], tete: [-0.02, 0, 0], d: [[-0.2, -0.66, 0.34], main([0.3, -0.1, 1], [0.2, 1, 0])], g: [[0.34, -0.84, 0.12], arc([0.25, -0.75, 0.55], [-0.05, 0.6, 0.8])], prise: [0.55, 1, 0, 0] });
const COURSE_GARDE = posture({ racine: [0, 0, 0, 0.07, 0], hanches: [0, -0.05, 0], bassin: [0.06, 0, 0], torse: [0.18, -0.3, 0], d: [[0.1, -0.56, 0.44], main([0.5, -0.2, 0.85], [0.1, 1, 0.1])], g: [[0.02, -0.56, 0.68], arc([0.02, -0.45, 0.9], [-0.6, 0.75, 0.3])], prise: [0.72, 1, 0.12, 1] });
/** La main va prendre une flèche par-dessus l'épaule droite, puis l'encoche. */
const PREND = { d: [[0.08, 0.42, -0.2], main([0.2, -0.15, -1], [1, 0.25, 0.1]), 0.5] };
const MISE = geste([[0, REPOS], [0.45, posture({ ...PREND, hanches: [0, -0.06, 0], bassin: [0.03, -0.3, 0], torse: [0.12, -0.2, 0], g: [[0.1, -0.66, 0.66], arc([0.1, -0.5, 0.8], [-0.4, 0.8, 0.3])], prise: [0.5, 1, 0, 0] }, GARDE)], [1, GARDE]]);
const MISE_COURSE = geste([[0, COURSE], [0.45, posture({ ...PREND, g: [[0.16, -0.7, 0.5], arc([0.12, -0.6, 0.7], [-0.3, 0.7, 0.5])], prise: [0.5, 1, 0, 0] }, COURSE)], [1, COURSE_GARDE]]);

/** Le corps d'un tireur. vise : hauteur visée (−1 à 1) ; k : arc tendu ; plus : ce qui change. */
const EPAULES = -0.62;
function bande(vise, k, plus = {}) {
  const c = Math.cos(vise), s = Math.sin(vise);
  return posture({ hanches: [0, -0.05, 0.02], bassin: [0, -0.22, 0], torse: [0.02 - vise * 0.45, EPAULES, 0], tete: [-vise * 0.6, -0.04, 0.05], d: [[0.02, 0.2 - s * 0.35, 0.36], TIRE, 0.12], g: [[-0.2, 0.17 + s * 0.8, 0.34 + 0.62 * c], arc([0, s, c], [-0.1, c, -s])], piedG: [0, 0, 0.06, 0, 0], prise: [0.75, 1, k, 1], ...plus });
}
/** Juste après : la corde claque, la main file en arrière, l'arc bascule en avant. */
function lache(vise, plus = {}) {
  const c = Math.cos(vise), s = Math.sin(vise);
  return posture({ hanches: [0, -0.05, 0.03], bassin: [0, -0.24, 0], torse: [-vise * 0.45, EPAULES - 0.1, 0], tete: [-vise * 0.5, -0.04, 0.03], d: [[-0.24, 0.24 - s * 0.4, -0.04], main([0.1, 0.3, 1], [0, 1, 0]), 0.2], g: [[-0.2, 0.15 + s * 0.8, 0.36 + 0.64 * c], arc([0, s - 0.12, c], [-0.16, c, 0.25 - s])], piedG: [0, 0, 0.06, 0, 0], prise: [0.35, 1, 0, 0], ...plus });
}
const HORS = { hanches: [0, 0, 0], bassin: [0, 0, 0], piedD: [0, 0, 0, 0, 0], piedG: [0, 0, 0, 0, 0] };
const REPREND = posture({ ...HORS, ...PREND, torse: [0.08, -0.35, 0], g: [[-0.02, -0.32, 0.78], arc([0.05, -0.2, 1], [-0.4, 0.85, 0.2])], prise: [0.6, 1, 0, 0] }), PRET = posture(HORS, GARDE);
/** Un tir : lever, tendre, lâcher à `t`, reprendre une flèche. */
export const tir = (vise, t, bout, plus) => geste([[0, PRET], [t * 0.55, bande(vise * 0.7, 0.55, plus)], [t * 0.9, bande(vise, 1, plus)], [t, bande(vise, 1, plus), 1], [t + 0.03, lache(vise, plus), 1], [t + 0.12, lache(vise * 0.8, plus)], [t + (bout - t) * 0.72, REPREND], [bout, PRET]]);
const VIF = tir(0, 0.28, 0.62), BAS = tir(-0.16, 0.2, 0.52, { hanches: [0, -0.12, 0.04] }), CIEL = tir(0.98, 0.22, 0.62, { hanches: [0, -0.1, -0.03], piedG: [0, 0, 0.1, 0, 0] }), FILET = tir(0.5, 0.25, 0.62);
/** Viser longuement : de 0 à 1 pendant l'incantation. PERCE : plus bas, plus tendu, tout le corps dans la ligne. */
const VISE = geste([[0, PRET], [0.2, bande(0.08, 0.35)], [0.5, bande(0.02, 0.92)], [0.8, bande(0, 1)], [1, bande(0, 1.02), 1]]);
/** Bas sur ses jambes : tout le corps dans la ligne. */
export const ACCROUPI = { hanches: [0, -0.18, 0], bassin: [0.03, -0.26, 0], piedD: [0, 0, -0.12, 0, 0], piedG: [0, 0, 0.16, 0, 0] };
const PLUS = ACCROUPI, PERCE = geste([[0, PRET], [0.16, bande(-0.35, 0.2, PLUS)], [0.42, bande(-0.04, 0.8, PLUS)], [0.75, bande(0, 1.04, PLUS)], [1, bande(0, 1.1, PLUS), 1]]);
const LACHE = geste([[0, bande(0, 1), 1], [0.025, lache(0), 1], [0.14, lache(0)], [0.32, REPREND], [0.45, PRET]]);
/** Poser un piège : un genou presque à terre, la main droite au sol. */
const POSE = geste([
  [0, PRET],
  [0.09, posture({ hanches: [0, -0.24, 0.05], bassin: [0.2, -0.1, 0], torse: [0.4, -0.1, 0], tete: [0.25, 0, 0], ...PREND, g: [[0.4, -0.7, 0.2], arc([0.4, -0.3, 0.85], [-0.2, 0.8, 0.2])], piedD: [0, 0, -0.16, 0.5, 0.4], piedG: [0, 0, 0.14, 0, 0], prise: [0.5, 1, 0, 0] })],
  [0.19, posture({ hanches: [0, -0.52, 0.1], bassin: [0.34, 0.1, 0], torse: [0.72, 0.14, 0], tete: [0.55, 0, 0], d: [[0.16, -1.02, 0.5], main([0.15, -0.85, 0.5], [0.95, 0.1, 0.1])], g: [[0.66, -0.3, 0.04], arc([0.86, -0.1, 0.5], [-0.1, 0.8, -0.3])], piedD: [0, 0, -0.2, 1, 0.5], piedG: [0, 0, 0.16, 0, 0], prise: [0.25, 1, 0, 0] })],
  [0.28, posture({ hanches: [0, -0.5, 0.1], bassin: [0.33, 0.1, 0], torse: [0.7, 0.1, 0], tete: [0.4, 0, 0], d: [[0.14, -1, 0.5], main([0.15, -0.85, 0.5], [0.95, 0.1, 0.1])], g: [[0.66, -0.3, 0.04], arc([0.86, -0.1, 0.5], [-0.1, 0.8, -0.3])], piedD: [0, 0, -0.2, 0.95, 0.5], piedG: [0, 0, 0.16, 0, 0], prise: [0.1, 1, 0, 0] }), 1],
  [0.55, REPREND], [0.68, PRET],
]);
/** Bouclier de fortune : l'arc en travers, le corps effacé. */
const PARADE = geste([[0, PRET], [0.1, posture({ hanches: [0, -0.1, -0.06], torse: [0.05, -0.5, 0.05], d: [[-0.3, -0.5, 0.1], main([0.3, 0.3, 0.9], [0.1, 1, 0])], g: [[-0.4, 0.05, 0.8], arc([0.9, 0.1, 0.5], [0.1, 1, 0.1])], prise: [0.6, 1, 0, 0] })], [0.35, posture({ hanches: [0, -0.1, -0.06], torse: [0.05, -0.5, 0.05], d: [[-0.3, -0.5, 0.1], main([0.3, 0.3, 0.9], [0.1, 1, 0])], g: [[-0.4, 0, 0.8], arc([0.9, 0.1, 0.5], [0.1, 1, 0.1])], prise: [0.6, 1, 0, 0] })], [0.6, PRET]]);

const R = main, G = arc;
export const ARC = {
  repos: REPOS, garde: GARDE, mise: MISE, miseCourse: MISE_COURSE, parade: PARADE, bras: [0.9, 0.35],
  autos: [VIF],
  gestes: { vif: [VIF, 0.28], bas: [BAS, 0.2], ciel: [CIEL, 0.22], filet: [FILET, 0.25], lache: [LACHE, 0], pose: [POSE, 0.19], lancer: [POSE, 0.19] },
  incante: { vise: VISE, perce: PERCE },
  /** Saut en arrière : l'arc devant, la main droite en balancier. */
  bond: posture({ d: [[-0.6, -0.1, -0.5], main([-0.6, -0.1, -0.8], [0.3, 1, 0])], g: [[0.02, -0.1, 0.92], arc([0.15, -0.1, 1], [-0.7, 0.7, 0.1])], torse: [0.3, -0.3, 0], tete: [-0.05, 0, 0], prise: [0.4, 1, 0, 0] }),
  mort: [[[[-0.6, 0.05, 0.4], R([-0.5, 0.5, 0.6], [0.2, 0.8, -0.4])], [[0.5, -0.3, 0.8], G([0.3, -0.2, 0.9], [-0.5, 0.8, 0.2])]], [[[-0.3, -0.96, 0.16], R([0.1, -1, 0.1], [0.3, 0, 1])], [[0.44, -0.9, 0.1], G([0.3, -0.8, 0.4], [-0.1, 0.4, 0.9])]], [[[-0.86, -0.3, 0.3], R([-0.9, -0.1, 0.4], [0, 0.3, 1])], [[0.8, -0.4, 0.4], G([0.9, 0, 0.4], [-0.2, 0.8, 0.5])]], [[[-1.02, -0.3, -0.1], R([-1, -0.2, 0.05], [0, 1, 0])], [[0.9, -0.4, 0], G([0.9, -0.3, 0.1], [0.4, 0.9, 0.1])]]],
  releve: [[[-0.06, -0.5, 0.86], R([0.3, -0.4, 0.8], [0.9, 0.3, 0])], [[0.4, -0.66, 0.5], G([0.7, -0.5, 0.4], [-0.1, 0.6, 0.8])]],
};
