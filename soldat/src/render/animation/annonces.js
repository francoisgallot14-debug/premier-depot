// Les coups des humains ennemis. Chacun se lit en deux temps : il ARME (lentement, un grand geste qu'on reconnaît de loin), puis il frappe à la vitesse d'un vrai coup.
//   { g : le geste, arme : l'instant où il est armé, impact : l'instant où il touche }   (instants du geste ; quand() les cale sur l'annonce du jeu)
import { posture, geste, epee, bouclier, arc, vide, borne } from './posture.js';
import { EPEE } from './epee.js';
import { ARC, tir, ACCROUPI } from './arc.js';

const G = (doigts, pouce) => vide(1, doigts, pouce), HORS = { hanches: [0, 0, 0], bassin: [0, 0, 0], piedD: [0, 0, 0, 0, 0], piedG: [0, 0, 0, 0, 0] }, SEUL = posture(HORS, EPEE.garde), EC = [[0.5, -0.56, 0.36], bouclier([0.95, 0.1, 0.1])];

/** Grande taillade à deux mains : la lame monte au-dessus de la tête, puis tout le corps tombe avec elle. */
const TAILLADE = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, 0.03, -0.1], bassin: [-0.06, -0.2, 0], torse: [-0.24, -0.34, 0.05], tete: [0.02, 0.06, 0], d: [[0.2, 0.86, 0.22], epee([-0.2, 0.62, -0.76], [-0.1, 0.9, 0.5]), 0.25], g: [[-0.3, 0.7, 0.3], bouclier([0, 0.4, 1])], piedD: [0, 0, -0.08, 0.35, 0], piedG: [0, 0, 0.1, 0, 0], prise: [1, 1, 0, 1, -0.08] })],
  [0.5, posture({ hanches: [0, 0.035, -0.13], bassin: [-0.08, -0.24, 0], torse: [-0.3, -0.42, 0.06], tete: [0.04, 0.08, 0], d: [[0.18, 0.92, 0.14], epee([-0.22, 0.5, -0.84], [-0.1, 0.9, 0.45]), 0.28], g: [[-0.3, 0.7, 0.25], bouclier([0, 0.4, 1])], piedD: [0, 0, -0.1, 0.4, 0], piedG: [0, 0.02, 0.1, 0, 0], prise: [1, 1, 0, 1, -0.08] }), 1],
  [0.61, posture({ hanches: [0, -0.06, 0.12], bassin: [0.05, -0.05, 0], torse: [0.14, -0.16, 0.02], tete: [0.05, 0, 0], d: [[0.1, 0.48, 0.86], epee([-0.5, 0.66, 0.56], [0.1, -0.2, 1]), 0.15], g: [[-0.4, 0.3, 0.8], bouclier([0, 0.3, 1])], piedD: [0, 0, 0, 0.4, 0], piedG: [0, 0.08, 0.36, -0.12, 0], prise: [1, 1, 0, 0.9, -0.08] })],
  [0.67, posture({ hanches: [0, -0.18, 0.28], bassin: [0.12, 0.14, 0], torse: [0.4, 0.2, -0.02], tete: [0, 0, 0], d: [[0.4, -0.2, 0.9], epee([0.04, -0.2, 1], [0.7, -0.6, 0.2])], g: [[-0.1, -0.3, 0.9], bouclier([0, 0.3, 1])], piedD: [0, 0, 0, 0.55, 0], piedG: [0, 0, 0.44, 0, 0], prise: [1, 1, 0, 0.8, -0.08] })],
  [0.75, posture({ hanches: [0.02, -0.25, 0.3], bassin: [0.16, 0.26, 0], torse: [0.52, 0.52, -0.06], tete: [-0.04, 0.04, 0], d: [[0.76, -0.66, 0.46], epee([0.72, -0.5, 0.45], [0.4, -0.6, -0.7])], g: [[0.3, -0.7, 0.5], bouclier([0.4, 0.3, 0.8])], piedD: [0, 0.02, 0, 0.8, 0.1], piedG: [0, 0, 0.44, 0, 0], prise: [1, 1, 0, 0.4, -0.08] }), 1],
  [1.02, posture({ hanches: [0.02, -0.23, 0.28], bassin: [0.15, 0.25, 0], torse: [0.48, 0.5, -0.06], d: [[0.76, -0.66, 0.44], epee([0.74, -0.5, 0.42], [0.4, -0.6, -0.7])], g: [[0.34, -0.66, 0.48], bouclier([0.4, 0.3, 0.8])], piedD: [0, 0.02, 0, 0.75, 0.1], piedG: [0, 0, 0.44, 0, 0] })],
  [1.45, SEUL],
]);
/** Coup large, au bouclier : la lame part de loin derrière, à plat, et balaie tout devant lui. */
const LARGE = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, -0.1, -0.12], bassin: [0.02, -0.4, 0], torse: [0.02, -0.85, 0.1], tete: [0.05, 0.1, 0], d: [[-0.86, 0.34, -0.14], epee([-0.72, 0.62, -0.32], [-0.6, 0, -0.7]), 0.2], g: [[-0.06, -0.12, 0.88], bouclier([0.16, 0.08, 1])], piedD: [-0.04, 0, -0.12, 0, -0.1], piedG: [0, 0.03, 0.06, 0, 0] })],
  [0.5, posture({ hanches: [0, -0.13, -0.16], bassin: [0.02, -0.46, 0], torse: [0.02, -0.98, 0.12], tete: [0.05, 0.12, 0], d: [[-0.86, 0.42, -0.24], epee([-0.66, 0.62, -0.42], [-0.6, 0, -0.7]), 0.2], g: [[-0.04, -0.1, 0.9], bouclier([0.16, 0.08, 1])], piedD: [-0.04, 0, -0.14, 0, -0.1], piedG: [0, 0.03, 0.06, 0, 0] }), 1],
  [0.63, posture({ hanches: [0, -0.12, 0.08], bassin: [0, -0.1, 0], torse: [0.14, -0.4, 0.04], tete: [0.06, 0.06, 0], d: [[-0.66, 0.02, 0.74], epee([-0.96, 0.1, 0.25], [0.1, 0, 1]), 0.1], g: [[0.24, -0.4, 0.66], bouclier([0.6, 0.05, 0.8])], piedG: [0, 0.06, 0.34, -0.1, 0] })],
  [0.73, posture({ hanches: [0, -0.17, 0.24], bassin: [0, 0.2, 0], torse: [0.24, 0.3, -0.03], tete: [0.08, 0, 0], d: [[0.3, -0.16, 1.02], epee([-0.08, -0.04, 1], [1, -0.1, 0.2])], g: EC, piedD: [0, 0, -0.03, 0.4, 0], piedG: [0, 0, 0.42, 0, 0] })],
  [0.86, posture({ hanches: [0.03, -0.18, 0.26], bassin: [0, 0.36, 0], torse: [0.26, 0.86, -0.08], tete: [0.1, 0.08, 0], d: [[0.9, -0.24, 0.42], epee([0.9, -0.1, -0.3], [0.4, -0.3, -0.8])], g: [[0.6, -0.6, 0.2], bouclier([0.95, 0.1, -0.25])], piedD: [0, 0, 0, 0.6, 0.1], piedG: [0, 0, 0.42, 0, 0] }), 1],
  [1.1, posture({ hanches: [0.03, -0.17, 0.24], bassin: [0, 0.35, 0], torse: [0.25, 0.84, -0.08], d: [[0.88, -0.28, 0.4], epee([0.88, -0.14, -0.3], [0.4, -0.3, -0.8])], g: [[0.58, -0.6, 0.22], bouclier([0.95, 0.1, -0.2])], piedD: [0, 0, 0, 0.55, 0.1], piedG: [0, 0, 0.42, 0, 0] })],
  [1.5, SEUL],
]);
/** Grand revers : enroulé sur lui-même, la lame contre la hanche gauche, puis il se déroule d'un coup. */
const REVERS = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, -0.16, -0.08], bassin: [0.06, 0.34, 0], torse: [0.18, 0.86, -0.06], tete: [0.02, -0.1, 0], d: [[0.86, -0.36, 0.3], epee([0.66, 0.3, -0.7], [0.75, 0.1, -0.5]), 0.1], g: [[0.46, -0.6, 0.3], bouclier([0.95, 0.1, -0.1])], piedD: [0.03, 0, 0.12, 0, 0.1] })],
  [0.5, posture({ hanches: [0, -0.2, -0.1], bassin: [0.07, 0.4, 0], torse: [0.2, 0.98, -0.08], tete: [0, -0.12, 0], d: [[0.88, -0.4, 0.2], epee([0.56, 0.26, -0.8], [0.75, 0.1, -0.5]), 0.1], g: [[0.48, -0.62, 0.24], bouclier([0.95, 0.1, -0.2])], piedD: [0.03, 0, 0.12, 0, 0.1] }), 1],
  [0.6, posture({ hanches: [0, -0.12, 0.1], bassin: [0, 0.1, 0], torse: [0.12, 0.4, -0.02], tete: [0.05, -0.05, 0], d: [[0.72, 0, 0.84], epee([0.92, 0.1, 0.36], [0.1, 0.1, 1]), 0.1], g: [[0.52, -0.6, 0.12], bouclier([0.95, 0.1, -0.1])], piedD: [0.06, 0.07, 0.5, -0.1, 0.3] })],
  [0.66, posture({ hanches: [-0.02, -0.14, 0.24], bassin: [0, -0.12, 0], torse: [0.16, -0.16, 0.03], tete: [0.06, 0, 0], d: [[0.06, 0, 1.1], epee([-0.05, 0, 1], [-0.9, 0, 0.4])], g: [[0.52, -0.6, 0], bouclier([0.95, 0.1, -0.1])], piedD: [0.06, 0, 0.72, 0, 0.45], piedG: [0, 0, -0.1, 0.5, 0] })],
  [0.74, posture({ hanches: [-0.04, -0.12, 0.22], bassin: [0, -0.36, 0], torse: [0.06, -0.8, 0.08], tete: [0.05, -0.08, 0], d: [[-0.98, 0.1, 0.2], epee([-0.8, 0.3, -0.6], [-0.7, 0.1, -0.2])], g: [[0.4, -0.44, 0.44], bouclier([0.7, 0.1, 0.7])], piedD: [0.06, 0, 0.72, 0, 0.45], piedG: [0, 0, -0.1, 0.6, 0] }), 1],
  [1.0, posture({ hanches: [-0.04, -0.11, 0.2], bassin: [0, -0.35, 0], torse: [0.06, -0.78, 0.08], d: [[-0.96, 0.06, 0.22], epee([-0.8, 0.32, -0.56], [-0.7, 0.1, -0.2])], g: [[0.38, -0.44, 0.46], bouclier([0.7, 0.1, 0.7])], piedD: [0.06, 0, 0.72, 0, 0.45], piedG: [0, 0, -0.1, 0.55, 0] })],
  [1.4, SEUL],
]);
/** Estoc : la garde de la bête, la pointe à hauteur d'œil, puis tout droit. Le bras reste tendu tant qu'il fonce. */
const ESTOC = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, -0.14, -0.14], bassin: [0.02, -0.42, 0], torse: [0.06, -0.8, 0.05], tete: [0.06, 0.1, 0], d: [[-0.36, 0.42, -0.1], epee([0.18, -0.06, 1], [-0.1, 0.8, 0.6]), 0.45], g: [[-0.1, -0.02, 0.96], bouclier([0.3, 0.1, 1])], piedD: [-0.03, 0, -0.16, 0, -0.1], piedG: [0, 0, 0.06, 0, 0] })],
  [0.5, posture({ hanches: [0, -0.18, -0.18], bassin: [0.02, -0.46, 0], torse: [0.06, -0.88, 0.05], tete: [0.06, 0.12, 0], d: [[-0.36, 0.44, -0.22], epee([0.2, -0.08, 1], [-0.1, 0.8, 0.6]), 0.45], g: [[-0.08, 0, 0.98], bouclier([0.3, 0.1, 1])], piedD: [-0.03, 0, -0.18, 0, -0.1], piedG: [0, 0, 0.06, 0, 0] }), 1],
  [0.6, posture({ hanches: [0, -0.1, 0.2], bassin: [0.04, 0.2, 0], torse: [0.34, 0.5, 0], tete: [0.02, 0, 0], d: [[0.36, 0.08, 1.12], epee([0.01, -0.06, 1], [0.5, -0.6, 0.6])], g: [[0.5, -0.5, -0.1], bouclier([0.9, 0.1, -0.4])], piedD: [0, 0, 0, 0.4, 0], piedG: [0, 0, 0.36, 0, 0] }), 1],
  [1.1, posture({ hanches: [0, -0.1, 0.2], bassin: [0.04, 0.2, 0], torse: [0.32, 0.48, 0], d: [[0.34, 0.04, 1.1], epee([0.01, -0.08, 1], [0.5, -0.6, 0.6])], g: [[0.5, -0.5, -0.1], bouclier([0.9, 0.1, -0.4])], piedD: [0, 0, 0, 0.4, 0], piedG: [0, 0, 0.36, 0, 0] }), 1],
  [1.45, SEUL],
]);
/** Trois couteaux : la main gauche va les prendre à l'épaule droite, puis s'ouvre en éventail. */
const COUTEAUX = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, -0.06, -0.08], bassin: [0, -0.2, 0], torse: [0.04, -0.62, 0.04], tete: [0.04, 0.1, 0], d: [[-0.46, -0.5, 0.2], epee([-0.6, 0.5, -0.5], [-0.3, 0.1, 0.9])], g: [[-0.72, 0.24, 0.32], G([-0.8, 0.6, -0.2], [-0.2, 0, 1]), 0.35], piedG: [0, 0.04, 0.06, 0, 0], prise: [1, 0.8] })],
  [0.5, posture({ hanches: [0, -0.08, -0.12], bassin: [0, -0.24, 0], torse: [0.04, -0.72, 0.04], tete: [0.04, 0.12, 0], d: [[-0.46, -0.52, 0.16], epee([-0.6, 0.5, -0.5], [-0.3, 0.1, 0.9])], g: [[-0.76, 0.26, 0.24], G([-0.8, 0.6, -0.3], [-0.2, 0, 1]), 0.35], piedG: [0, 0.05, 0.06, 0, 0], prise: [1, 0.85] }), 1],
  [0.6, posture({ hanches: [0, -0.1, 0.14], bassin: [0, 0.1, 0], torse: [0.24, 0.24, 0], tete: [0.04, 0, 0], d: [[-0.5, -0.56, -0.1], epee([-0.6, 0.4, -0.6], [-0.3, 0.1, 0.9])], g: [[0.1, 0.1, 1], G([0.1, 0, 1], [-0.2, 1, 0])], piedG: [0, 0, 0.34, 0, 0], piedD: [0, 0, 0, 0.3, 0], prise: [1, 0.1] })],
  [0.7, posture({ hanches: [0, -0.1, 0.15], bassin: [0, 0.16, 0], torse: [0.24, 0.5, 0], tete: [0.04, 0.05, 0], d: [[-0.5, -0.56, -0.14], epee([-0.6, 0.4, -0.6], [-0.3, 0.1, 0.9])], g: [[0.8, 0.02, 0.62], G([0.8, -0.05, 0.6], [-0.3, 1, 0.2])], piedG: [0, 0, 0.34, 0, 0], piedD: [0, 0, 0, 0.35, 0], prise: [1, 0.05] })],
  [1.1, SEUL],
]);
/** Coup de sifflet : deux doigts à la bouche, la tête en arrière ; puis le bras lancé, « allez ! ». */
const SIFFLET = geste([
  [0, SEUL],
  [0.22, posture({ hanches: [0, 0.02, -0.04], torse: [-0.16, 0.08, 0], tete: [-0.2, 0, 0], d: [[-0.5, -0.86, 0.2], epee([-0.6, -0.4, 0.6], [-0.1, -1, -0.2])], g: [[-0.4, 0.3, 0.46], G([-0.7, 0.5, -0.4], [-0.4, 0.2, -0.8]), 0.3], prise: [1, 0.75] })],
  [0.55, posture({ hanches: [0, 0.03, -0.06], torse: [-0.24, 0.08, 0], tete: [-0.34, 0, 0], d: [[-0.52, -0.86, 0.16], epee([-0.6, -0.4, 0.6], [-0.1, -1, -0.2])], g: [[-0.4, 0.32, 0.44], G([-0.7, 0.5, -0.4], [-0.4, 0.2, -0.8]), 0.3], prise: [1, 0.75] }), 1],
  [0.72, posture({ hanches: [0, -0.06, 0.1], bassin: [0, -0.1, 0], torse: [0.2, -0.3, 0], tete: [0.05, 0.05, 0], d: [[-0.5, -0.7, 0], epee([-0.6, 0.1, -0.5], [-0.1, -0.8, 0.5])], g: [[-0.1, 0.2, 1.04], G([-0.1, 0.1, 1], [-0.9, 0.3, 0])], piedG: [0, 0, 0.24, 0, 0], prise: [1, 0.3] }), 1],
  [1.2, SEUL],
]);
/** Nappes de Blême : la lame dressée vers le ciel, puis plantée dans la terre, un genou au sol. */
const NAPPE = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, 0.02, -0.03], bassin: [-0.05, -0.1, 0], torse: [-0.22, -0.16, 0.04], tete: [-0.34, 0.04, 0], d: [[0.12, 1, 0.16], epee([0.03, 1, 0.05], [0, 0.3, 1]), 0.2], g: [[0.44, -0.56, 0.1], bouclier([0.9, 0.2, 0.3])], piedD: [0, 0, 0, 0.3, 0] })],
  [0.5, posture({ hanches: [0, 0.03, -0.05], bassin: [-0.06, -0.1, 0], torse: [-0.28, -0.18, 0.04], tete: [-0.4, 0.04, 0], d: [[0.12, 1.02, 0.12], epee([0.03, 1, -0.04], [0, 0.3, 1]), 0.2], g: [[0.5, -0.5, 0.02], bouclier([0.9, 0.2, 0.2])], piedD: [0, 0, 0, 0.4, 0] }), 1],
  [0.62, posture({ hanches: [0, -0.26, 0.16], bassin: [0.12, 0, 0], torse: [0.36, 0, 0], tete: [0.1, 0, 0], d: [[0.26, 0.2, 1], epee([0, -0.05, 1], [0.1, -1, 0.1]), 0.1], g: [[0.6, -0.34, -0.1], bouclier([0.95, 0.2, 0])], piedD: [0, 0.03, -0.1, 0.9, 0], piedG: [0, 0, 0.36, 0, 0] })],
  [0.68, posture({ hanches: [0, -0.42, 0.18], bassin: [0.22, 0.04, 0], torse: [0.6, 0.06, 0], tete: [0.05, 0, 0], d: [[0.28, -0.3, 0.92], epee([0.02, -0.72, 0.7], [0.1, -0.7, -0.6])], g: [[0.62, -0.3, -0.16], bouclier([0.95, 0.2, 0])], piedD: [0, 0.05, -0.18, 1.1, 0], piedG: [0, 0, 0.36, 0, 0] }), 1],
  [1.05, posture({ hanches: [0, -0.4, 0.17], bassin: [0.2, 0.04, 0], torse: [0.56, 0.06, 0], tete: [-0.1, 0, 0], d: [[0.28, -0.3, 0.9], epee([0.02, -0.72, 0.7], [0.1, -0.7, -0.6])], g: [[0.6, -0.34, -0.12], bouclier([0.95, 0.2, 0])], piedD: [0, 0.05, -0.18, 1.1, 0], piedG: [0, 0, 0.36, 0, 0] })],
  [1.5, SEUL],
]);
/** Lames de brume : ramassé, la lame droite devant le visage, puis les deux bras ouverts d'un coup. */
const ETOILE = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, -0.1, -0.04], bassin: [0.1, 0, 0], torse: [0.26, 0.06, 0], tete: [0.24, 0, 0], d: [[0.42, 0.06, 0.62], epee([0, 1, 0.05], [0.6, 0, 0.8])], g: [[-0.36, -0.26, 0.62], bouclier([-0.1, 0.1, 1])], prise: [1, 1] })],
  [0.5, posture({ hanches: [0, -0.2, -0.06], bassin: [0.14, 0, 0], torse: [0.36, 0.08, 0], tete: [0.3, 0, 0], d: [[0.44, 0.04, 0.56], epee([0, 1, 0.02], [0.6, 0, 0.8])], g: [[-0.38, -0.28, 0.58], bouclier([-0.1, 0.1, 1])], prise: [1, 1] }), 1],
  [0.6, posture({ hanches: [0, 0.02, 0.08], bassin: [-0.05, 0, 0], torse: [-0.16, -0.1, 0], tete: [-0.12, 0, 0], d: [[-0.86, 0.26, 0.3], epee([-0.8, 0.5, 0.3], [-0.6, -0.3, 0.7]), 0.1], g: [[0.86, 0.16, 0.36], bouclier([0.8, 0.3, 0.5])], piedD: [0, 0, 0, 0.35, 0], piedG: [0, 0, 0.12, 0, 0], prise: [1, 1] })],
  [0.7, posture({ hanches: [0, 0.02, 0.09], bassin: [-0.06, 0, 0], torse: [-0.26, -0.12, 0], tete: [-0.2, 0, 0], d: [[-0.98, 0.3, -0.02], epee([-0.95, 0.4, -0.1], [-0.6, -0.5, 0.4]), 0.1], g: [[0.98, 0.2, 0], bouclier([0.95, 0.3, 0.1])], piedD: [0, 0, 0, 0.4, 0], piedG: [0, 0, 0.12, 0, 0], prise: [1, 1] }), 1],
  [1.25, SEUL],
]);
/** Le cri : replié sur lui-même, puis la poitrine ouverte au ciel. */
const CRI = geste([
  [0, SEUL],
  [0.3, posture({ hanches: [0, -0.22, -0.06], bassin: [0.2, 0, 0], torse: [0.62, 0, 0], tete: [0.7, 0, 0], d: [[0.3, -0.56, 0.6], epee([-0.5, -0.5, 0.7], [0.4, -0.6, 0.5])], g: [[-0.34, -0.4, 0.62], bouclier([0.3, 0.2, 1])] })],
  [0.5, posture({ hanches: [0, -0.32, -0.08], bassin: [0.24, 0, 0], torse: [0.8, 0, 0], tete: [0.86, 0, 0], d: [[0.32, -0.6, 0.52], epee([-0.5, -0.5, 0.7], [0.4, -0.6, 0.5])], g: [[-0.36, -0.44, 0.56], bouclier([0.3, 0.2, 1])] }), 1],
  [0.62, posture({ hanches: [0, 0.02, 0.06], bassin: [-0.1, 0, 0], torse: [-0.34, 0, 0], tete: [-0.42, 0, 0], d: [[-0.74, -0.5, -0.4], epee([-0.6, -0.55, -0.5], [-0.3, -0.9, 0.2])], g: [[0.74, -0.5, -0.4], bouclier([0.9, 0, -0.4])], piedD: [-0.05, 0, -0.04, 0, 0], piedG: [0.05, 0, 0.1, 0, 0] }), 1],
  [1.05, posture({ hanches: [0, 0.02, 0.06], bassin: [-0.1, 0, 0], torse: [-0.4, 0, 0], tete: [-0.46, 0, 0], d: [[-0.78, -0.46, -0.44], epee([-0.6, -0.55, -0.5], [-0.3, -0.9, 0.2])], g: [[0.78, -0.46, -0.44], bouclier([0.9, 0, -0.4])], piedD: [-0.05, 0, -0.04, 0, 0], piedG: [0.05, 0, 0.1, 0, 0] }), 1],
  [1.55, SEUL],
]);

const A = (g, arme = 0.5, impact = 0.66) => ({ g, arme, impact }), D = EPEE.gestes;
/** L'attaque ordinaire, selon l'arme (elles alternent). */
export const ORDINAIRES = { epee: [A(D.droit[0], 0.09, 0.2), A(D.revers[0], 0.09, 0.205), A(D.haut[0], 0.1, 0.2)], arc: [A(ARC.autos[0], 0.26, 0.28)] };
/** Les grosses attaques, par identifiant de technique (core/bestiaire.js). */
export const TECHNIQUES = {
  taillade: A(TAILLADE), coup_large: A(LARGE, 0.5, 0.73), moulin: A(REVERS), revers: A(REVERS), estoc: A(ESTOC, 0.5, 0.58), enchaine: A(ESTOC, 0.5, 0.58), couteaux: A(COUTEAUX, 0.5, 0.6), sifflet: A(SIFFLET, 0.55, 0.62), nappe: A(NAPPE, 0.5, 0.68), etoile: A(ETOILE, 0.5, 0.62), cri: A(CRI, 0.5, 0.6),
  fleche_lourde: A(tir(0, 0.6, 1.25, ACCROUPI), 0.56, 0.6), rafale: A(tir(0, 0.28, 0.75), 0.26, 0.28),
};
/** À défaut (une technique qu'on ne connaît pas encore) : un grand geste de la même arme. */
export const DEFAUT = { epee: TECHNIQUES.coup_large, arc: TECHNIQUES.fleche_lourde };

/** L'instant du geste quand le coup tombe dans `reste` secondes, après une préparation de `long` secondes : vite armé, longuement tenu, puis frappé à vitesse réelle. */
export function quand(a, reste, long) {
  const vif = a.impact - a.arme, F = Math.min(long * 0.5, vif);
  if (reste <= F) return a.impact - (reste * vif) / F;
  const x = borne(1 - (reste - F) / Math.max(0.05, long - F), 0, 1), u = Math.min(1, x / 0.62);
  return a.arme * (1 - (1 - u) ** 2) + vif * 0.03 * x;
}
