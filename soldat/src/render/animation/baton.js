// Le bâton du mage : dans la main droite, la gauche reste libre pour façonner la magie. prise : [doigts droits, doigts gauches, , main libre sur le bois, où, canne].
import { posture, geste, baton, vide, doux } from './posture.js';

const main = (doigts, pouce) => vide(1, doigts, pouce), PENDANTE = [[0.26, -1.06, 0.08], main([-0.12, -1, 0.12], [-0.2, 0.1, 1])];
const REPOS = posture({ hanches: [-0.015, -0.012, 0], bassin: [0, -0.08, 0], torse: [0.03, 0.05, 0], d: [[-0.42, -0.66, 0.62], baton([-0.03, 1, 0.05], [0.1, 0, 1])], g: PENDANTE, piedD: [-0.14, 0, 0.07, 0, -0.2], piedG: [0.15, 0, -0.06, 0, 0.42], prise: [1, 0.25, 0, 0, 0.15, 1] });
// le bâton en travers, le foyer devant ; la main gauche ouverte, prête
const PAUME = main([0.1, 0.86, 0.5], [-0.95, 0.15, 0.1]);
const GARDE = posture({ hanches: [0, -0.09, -0.01], bassin: [0.06, -0.3, 0], torse: [0.1, -0.2, 0], tete: [0.04, 0, 0], d: [[-0.42, -0.62, 0.6], baton([0.17, 0.92, 0.32], [0.1, -0.3, 0.95])], g: [[-0.02, -0.2, 0.86], PAUME], piedD: [-0.17, 0, -0.3, 0, -0.8], piedG: [0.13, 0, 0.24, 0, 0.05], prise: [1, 0.28] });
const COURSE = posture({ racine: [0, 0, 0, 0.09, 0], hanches: [0, -0.03, 0], bassin: [0.06, 0, 0], torse: [0.13, 0, 0], tete: [-0.02, 0, 0], d: [[-0.36, -0.84, 0.16], baton([-0.06, 0.42, 0.9], [-0.05, -0.9, 0.4])], g: [[0.2, -0.68, 0.36], main([-0.3, -0.1, 1], [-0.2, 1, 0])], prise: [1, 0.5] });
const COURSE_GARDE = posture({ racine: [0, 0, 0, 0.07, 0], hanches: [0, -0.05, 0], bassin: [0.06, 0, 0], torse: [0.16, -0.1, 0], d: [[-0.3, -0.7, 0.46], baton([0.02, 0.66, 0.75], [0.1, -0.6, 0.7])], g: [[0.16, -0.42, 0.7], main([0.1, 0.5, 0.86], [-0.9, 0.3, 0])], prise: [1, 0.3] });
const MISE = geste([[0, REPOS], [0.5, posture({ d: [[-0.42, -0.5, 0.74], baton([-0.02, 0.98, 0.16], [0.1, -0.1, 1])], g: [[0.3, -0.7, 0.6], main([0.2, 0.2, 1], [-0.8, 0.6, 0])], prise: [1, 0.25] }, GARDE)], [1, GARDE]]);
const MISE_COURSE = geste([[0, COURSE], [1, COURSE_GARDE]]);
/** Au calme : les deux mains croisées sur le bâton, il s'y repose. */
const FLANE = geste([[0, REPOS], [0.5, posture({ g: [[0.1, -0.7, 0.5], main([-0.4, 0, 1], [0, 1, 0])], prise: [1, 0.3, 0, 0, 0.16, 1] }, REPOS)], [1, posture({ torse: [0.07, 0, 0], d: [[-0.12, -0.56, 0.78], baton([-0.02, 1, -0.02], [0.35, 0, 1])], g: [[-0.4, -0.3, 0.7], main([-0.85, 0, 0.5], [0, 1, 0])], prise: [1, 0.9, 0, 1, 0.16, 1] }, REPOS)]]);

const HORS = { hanches: [0, 0, 0], bassin: [0, 0, 0], piedD: [0, 0, 0, 0, 0], piedG: [0, 0, 0, 0, 0] }, PRET = posture(HORS, GARDE);
/** Étincelle, trois façons : pointer le foyer, fouetter de côté, pousser de la paume. */
const POINTE = geste([
  [0, PRET],
  [0.12, posture({ hanches: [0, 0.01, -0.06], bassin: [0, -0.16, 0], torse: [-0.05, -0.5, 0], tete: [0.03, 0.05, 0], d: [[-0.3, -0.28, 0.1], baton([0.1, 0.96, 0.05], [0.1, -0.1, 1])], g: [[0.02, -0.04, 0.92], PAUME], piedG: [0, 0.05, 0.05, 0, 0], prise: [1, 0.25] })],
  [0.23, posture({ hanches: [0, -0.06, 0.13], bassin: [0, 0.1, 0], torse: [0.18, 0.2, 0], tete: [0.03, 0, 0], d: [[0.1, -0.06, 0.96], baton([0.04, 0.42, 0.9], [0.05, -0.7, 0.7])], g: [[0.4, -0.46, 0.3], main([0.3, -0.2, 0.9], [-0.7, 0.7, 0])], piedD: [0, 0, 0, 0.3, 0], piedG: [0, 0, 0.24, 0, 0], prise: [1, 0.35] }), 1],
  [0.32, posture({ hanches: [0, -0.05, 0.11], bassin: [0, 0.1, 0], torse: [0.16, 0.18, 0], d: [[0.08, -0.08, 0.92], baton([0.04, 0.5, 0.86], [0.05, -0.7, 0.7])], g: [[0.4, -0.46, 0.3], main([0.3, -0.2, 0.9], [-0.7, 0.7, 0])], piedD: [0, 0, 0, 0.3, 0], piedG: [0, 0, 0.24, 0, 0], prise: [1, 0.35] })],
  [0.52, PRET],
]);
const FOUETTE = geste([
  [0, PRET],
  [0.12, posture({ hanches: [0, 0, -0.04], bassin: [0, 0.14, 0], torse: [0, 0.5, 0], tete: [0.03, -0.05, 0], d: [[0.5, 0.12, 0.5], baton([0.5, 0.8, -0.3], [0.6, 0.1, 0.7]), 0.2], g: [[0.5, -0.6, 0.3], main([0.4, -0.4, 0.8], [-0.7, 0.7, 0])], piedD: [0, 0.05, 0.1, 0, 0], prise: [1, 0.3] })],
  [0.23, posture({ hanches: [0, -0.06, 0.1], bassin: [0, -0.1, 0], torse: [0.14, -0.16, 0], tete: [0.03, 0, 0], d: [[-0.12, 0, 0.98], baton([0.06, 0.58, 0.82], [-0.3, -0.6, 0.7])], g: [[0.52, -0.5, 0.05], main([0.6, -0.3, 0.6], [-0.5, 0.8, 0])], piedD: [0.02, 0, 0.36, 0, 0.3], piedG: [0, 0, -0.05, 0.2, 0], prise: [1, 0.3] })],
  [0.32, posture({ hanches: [0, -0.06, 0.1], bassin: [0, -0.18, 0], torse: [0.12, -0.42, 0], d: [[-0.62, -0.08, 0.68], baton([-0.2, 0.72, 0.66], [-0.4, -0.5, 0.6])], g: [[0.44, -0.4, 0.3], main([0.5, 0, 0.8], [-0.7, 0.6, 0])], piedD: [0.02, 0, 0.36, 0, 0.3], piedG: [0, 0, -0.05, 0.2, 0], prise: [1, 0.3] })],
  [0.52, PRET],
]);
const POUSSE = geste([
  [0, PRET],
  [0.12, posture({ hanches: [0, 0, -0.05], bassin: [0, 0.12, 0], torse: [-0.03, 0.34, 0], d: [[-0.36, -0.44, 0.5], baton([-0.2, 0.95, 0.2], [0, -0.1, 1])], g: [[0.2, -0.24, 0.12], main([-0.1, 0.9, 0.35], [-0.95, 0, 0.1])], prise: [1, 0.4] })],
  [0.23, posture({ hanches: [0, -0.06, 0.13], bassin: [0, -0.12, 0], torse: [0.16, -0.36, 0], tete: [0.03, 0, 0], d: [[-0.56, -0.4, 0.16], baton([-0.06, 0.99, -0.06], [-0.2, 0, 1])], g: [[-0.22, 0.02, 1.08], main([0, 0.96, 0.28], [-0.95, 0.1, 0])], piedG: [0, 0, 0.22, 0, 0], piedD: [0, 0, 0, 0.3, 0], prise: [1, 0.05] }), 1],
  [0.34, posture({ hanches: [0, -0.05, 0.1], bassin: [0, -0.12, 0], torse: [0.14, -0.32, 0], d: [[-0.56, -0.4, 0.16], baton([-0.06, 0.99, -0.06], [-0.2, 0, 1])], g: [[-0.2, 0, 1.04], main([0, 0.96, 0.28], [-0.95, 0.1, 0])], piedG: [0, 0, 0.22, 0, 0], piedD: [0, 0, 0, 0.3, 0], prise: [1, 0.05] })],
  [0.52, PRET],
]);
/** Longue incantation (de 0 à 1) : le bâton se dresse, la main libre façonne le feu devant le foyer. */
const tisse = (a, haut) => ({ d: [[-0.24, 0.02 + haut * 0.24, 0.74], baton([0.12, 0.98, 0.16], [0.1, 0, 1]), 0.1], g: [[-0.16 + 0.24 * Math.cos(a), 0.34 + haut * 0.24 + 0.2 * Math.sin(a), 0.86], main([-0.7, 0.5 + 0.2 * Math.sin(a), 0.4], [-0.2, 0.5, -0.8]), 0.15], prise: [1, 0.3 + 0.2 * Math.sin(a)] });
const corps = (k) => ({ hanches: [0, -0.05 + 0.05 * k, -0.04 * k], bassin: [-0.03 * k, -0.06, 0], torse: [-0.1 * k, -0.12, 0], tete: [-0.1 * k, 0.02, 0], piedG: [0, 0, 0.06, 0, 0] });
const TISSE = geste([[0, PRET], ...[0.2, 0.34, 0.48, 0.62, 0.76, 0.88].map((t, i) => [t, posture({ ...corps(i / 5), ...tisse(2.4 - i * 1.5, doux(i, 0, 5)) })]), [1, posture({ ...corps(1), hanches: [0, 0, -0.09], torse: [-0.16, -0.3, 0], d: [[-0.3, 0.34, 0.5], baton([0, 0.95, -0.25], [0.1, 0.2, 1]), 0.2], g: [[-0.1, 0.5, 0.8], main([-0.4, 0.8, 0.3], [-0.6, 0, -0.7])], prise: [1, 0.3] })]]);
/** …et le bâton s'abat vers la cible : la boule part tout de suite. */
const JETTE = geste([
  [0, posture({ hanches: [0, 0, -0.04], torse: [-0.06, -0.2, 0], d: [[-0.16, 0.34, 0.7], baton([0, 0.94, 0.3], [0.1, 0, 1]), 0.15], g: [[-0.1, 0.4, 0.86], main([-0.3, 0.8, 0.5], [-0.8, 0, -0.4])], prise: [1, 0.2] })],
  [0.07, posture({ hanches: [0, -0.1, 0.16], bassin: [0.05, 0.1, 0], torse: [0.3, 0.12, 0], tete: [0, 0, 0], d: [[0.04, 0.04, 1], baton([0.06, 0.2, 0.98], [0, -0.9, 0.3])], g: [[0.44, -0.3, 0.4], main([0.5, 0, 0.8], [-0.7, 0.7, 0])], piedG: [0, 0, 0.26, 0, 0], piedD: [0, 0, 0, 0.35, 0], prise: [1, 0.15] })],
  [0.2, posture({ hanches: [0, -0.1, 0.15], bassin: [0.05, 0.1, 0], torse: [0.28, 0.12, 0], d: [[0.04, -0.02, 0.96], baton([0.06, 0.16, 0.98], [0, -0.9, 0.3])], g: [[0.46, -0.36, 0.34], main([0.5, 0, 0.8], [-0.7, 0.7, 0])], piedG: [0, 0, 0.26, 0, 0], piedD: [0, 0, 0, 0.35, 0], prise: [1, 0.2] }), 1],
  [0.44, PRET],
]);
/** Autour de soi : le bâton levé à deux mains frappe la terre. */
const FRAPPE = geste([
  [0, PRET],
  [0.09, posture({ hanches: [0, 0.05, -0.02], torse: [-0.12, 0, 0], tete: [-0.08, 0, 0], d: [[0.12, 0.12, 0.76], baton([0, 1, 0.08], [0.45, 0, 1]), 0.2], g: [[-0.12, 0.3, 0.76], main([-0.45, 0, 1], [0, 1, 0]), 0.2], piedD: [0, 0, 0.04, 0.4, 0], piedG: [0, 0, -0.04, 0.4, 0], prise: [1, 0.95, 0, 1, 0.18] })],
  [0.16, posture({ hanches: [0, -0.24, 0.02], bassin: [0.1, 0, 0], torse: [0.24, 0, 0], tete: [0.05, 0, 0], d: [[0.14, -0.42, 0.72], baton([0, 1, 0.02], [0.45, 0, 1]), 0.2], g: [[-0.12, -0.2, 0.7], main([-0.45, 0, 1], [0, 1, 0]), 0.2], prise: [1, 0.95, 0, 1, 0.18, 1] })],
  [0.3, posture({ hanches: [0, -0.22, 0.02], bassin: [0.1, 0, 0], torse: [0.2, 0, 0], tete: [0.02, 0, 0], d: [[0.14, -0.42, 0.72], baton([0, 1, 0.02], [0.45, 0, 1]), 0.2], g: [[-0.12, -0.2, 0.7], main([-0.45, 0, 1], [0, 1, 0]), 0.2], prise: [1, 0.95, 0, 1, 0.18, 1] }), 1],
  [0.52, PRET],
]);
/** Vers le sol, là-bas : le foyer montre l'endroit, la main libre arrache le feu de la terre. */
const APPELLE = geste([
  [0, PRET],
  [0.1, posture({ hanches: [0, -0.16, 0.02], bassin: [0.08, 0.1, 0], torse: [0.36, 0.1, 0], tete: [0.05, 0, 0], d: [[-0.36, -0.5, 0.5], baton([0, 0.5, 0.85], [0, -0.8, 0.5])], g: [[-0.16, -0.7, 0.76], main([-0.2, -0.3, 0.95], [0.9, 0.3, 0])], piedG: [0, 0, 0.12, 0, 0], prise: [1, 0.15] })],
  [0.24, posture({ hanches: [0, 0.02, 0.04], bassin: [-0.05, -0.06, 0], torse: [-0.14, -0.1, 0], tete: [-0.02, 0, 0], d: [[-0.42, -0.36, 0.46], baton([-0.1, 0.8, 0.6], [0, -0.5, 0.85])], g: [[-0.02, 0.72, 0.82], main([-0.1, 0.95, 0.3], [0.7, 0, -0.7]), 0.1], piedD: [0, 0, 0, 0.25, 0], piedG: [0, 0, 0.12, 0, 0], prise: [1, 0.55] })],
  [0.38, posture({ hanches: [0, 0.01, 0.04], torse: [-0.12, -0.1, 0], d: [[-0.42, -0.36, 0.46], baton([-0.1, 0.8, 0.6], [0, -0.5, 0.85])], g: [[0, 0.74, 0.76], main([-0.1, 0.95, 0.3], [0.7, 0, -0.7]), 0.1], piedD: [0, 0, 0, 0.25, 0], piedG: [0, 0, 0.12, 0, 0], prise: [1, 0.6] })],
  [0.6, PRET],
]);
/** Emprisonner : la main libre se tend, puis se ferme. */
const ENFERME = geste([
  [0, PRET],
  [0.1, posture({ hanches: [0, 0, -0.03], torse: [0, 0.2, 0], d: [[-0.44, -0.5, 0.4], baton([-0.2, 0.95, 0.2], [0, -0.1, 1])], g: [[0.2, 0.1, 0.5], main([0, 0.8, 0.6], [-0.95, 0, 0.1])], prise: [1, 0.1] })],
  [0.2, posture({ hanches: [0, -0.06, 0.1], bassin: [0, -0.1, 0], torse: [0.14, -0.34, 0], d: [[-0.55, -0.46, 0.24], baton([-0.04, 0.99, 0.06], [-0.1, 0, 1])], g: [[-0.18, 0.12, 1.08], main([0, 0.25, 1], [-0.1, 1, -0.2])], piedG: [0, 0, 0.2, 0, 0], prise: [1, 0.05] })],
  [0.27, posture({ hanches: [0, -0.07, 0.1], bassin: [0, -0.1, 0], torse: [0.12, -0.3, 0], d: [[-0.55, -0.46, 0.24], baton([-0.04, 0.99, 0.06], [-0.1, 0, 1])], g: [[-0.14, 0.16, 0.96], main([0, 0.5, 0.86], [0.3, 0.8, -0.5])], piedG: [0, 0, 0.2, 0, 0], prise: [1, 1] })],
  [0.56, PRET],
]);
/** Voile : le bâton droit devant lui, à deux mains. */
const VOILE = posture({ hanches: [0, -0.13, 0], bassin: [0.05, -0.05, 0], torse: [0.1, 0, 0], tete: [0.04, 0, 0], d: [[0.14, -0.4, 0.76], baton([0, 1, 0], [0.45, 0, 1]), 0.15], g: [[-0.14, -0.1, 0.78], main([-0.45, 0, 1], [0, 1, 0]), 0.15], piedD: [-0.16, 0, -0.2, 0, -0.6], piedG: [0.15, 0, 0.18, 0, 0.3], prise: [1, 0.95, 0, 1, 0.2] });
const VOILE_SEUL = posture(HORS, VOILE), PARADE = geste([[0, PRET], [0.12, posture({ hanches: [0, 0.02, 0], torse: [-0.06, 0, 0], d: [[0.14, -0.08, 0.76], baton([0, 1, 0], [0.45, 0, 1]), 0.2], g: [[-0.14, 0.2, 0.78], main([-0.45, 0, 1], [0, 1, 0]), 0.2] }, VOILE_SEUL)], [0.24, posture({ hanches: [0, -0.08, 0] }, VOILE_SEUL)], [0.42, VOILE_SEUL], [0.6, PRET]]);

const D = baton, G = main;
export const BATON = {
  repos: REPOS, garde: GARDE, mise: MISE, miseCourse: MISE_COURSE, parade: PARADE, tenue: VOILE, flane: FLANE, bras: [0.45, 0.9],
  autos: [POINTE, FOUETTE, POUSSE],
  gestes: { pointe: [POINTE, 0.23], fouette: [FOUETTE, 0.23], pousse: [POUSSE, 0.23], jette: [JETTE, 0], frappe: [FRAPPE, 0.16], appelle: [APPELLE, 0.24], enferme: [ENFERME, 0.2], lancer: [POUSSE, 0.23] },
  incante: { tisse: TISSE },
  /** Il se ramasse sur lui-même, et n'est plus là. */
  bond: posture({ torse: [0.34, 0.2, 0], tete: [0.1, 0, 0], d: [[0, -0.4, 0.5], baton([0.35, 0.92, 0.1], [0.2, 0, 1])], g: [[-0.4, -0.3, 0.5], main([-0.8, 0.5, 0.3], [0, 0.4, -0.9])], prise: [1, 0.7] }),
  mort: [[[[-0.5, -0.1, 0.5], D([-0.3, 0.9, 0.2], [0, -0.2, 1])], [[0.6, 0, 0.5], G([0.6, 0.5, 0.5], [-0.2, 0.8, -0.4])]], [[[-0.4, -0.84, 0.36], D([-0.2, 0.6, 0.75], [0, -0.8, 0.6])], [[0.3, -0.96, 0.16], G([-0.1, -1, 0.1], [-0.3, 0, 1])]], [[[-0.8, -0.36, 0.3], D([-0.35, 0.9, 0.3], [-0.6, -0.2, 0.7])], [[0.86, -0.3, 0.3], G([0.9, -0.1, 0.4], [0, 0.3, 1])]], [[[-0.96, -0.3, -0.06], D([0.12, 0.99, 0], [-1, 0.1, 0.05])], [[1.02, -0.36, -0.1], G([1, -0.2, 0.05], [0, 1, 0])]]],
  releve: [[[0, -0.2, 0.86], D([0, 1, 0.03], [0.2, 0, 1])], [[0.06, -0.62, 0.86], G([-0.3, -0.3, 0.8], [-0.9, 0.3, 0])]],
};
