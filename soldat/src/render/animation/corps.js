// Les gestes de tout le corps, communs à toutes les armes : freiner, bondir, tomber, se relever, être sonné. Chaque arme ne donne que ses mains.
import { posture, geste } from './posture.js';

/** Fin de charge ou de bond : pieds plantés, buste en arrière (s'ajoute). */
export const FREIN = geste([
  [0, posture({ racine: [0, 0, 0, 0.1, 0], hanches: [0, -0.05, 0.05] })],
  [0.08, posture({ racine: [0, 0, 0, 0.1, 0], hanches: [0, -0.16, 0.08], torse: [0.1, 0, 0], piedD: [-0.04, 0, -0.1, 0.1, -0.1], piedG: [0.02, 0, 0.34, -0.18, 0] })],
  [0.2, posture({ racine: [0, 0, 0, -0.08, 0], hanches: [0, -0.2, -0.04], bassin: [-0.05, 0, 0], piedD: [-0.04, 0, -0.16, 0.05, -0.1], piedG: [0.02, 0, 0.34, -0.05, 0] })],
  [0.32, posture({ racine: [0, 0, 0, -0.02, 0], hanches: [0, -0.13, 0], piedD: [-0.04, 0, -0.16, 0.1, -0.1], piedG: [0.02, 0, 0.34, 0, 0] })],
  [0.62, posture({})],
]);

/** Il encaisse, plie, bascule en arrière et reste étendu. m : les mains [droite, gauche] à quatre instants. */
export const mort = (m, garde) => {
  const p = (i, o, base) => posture({ d: m[i][0], g: m[i][1], prise: [i > 2 ? 0.75 : 1, i > 2 ? 0.8 : 1, 0, 0, 0], ...o }, base);
  const sol = { hanches: [0, 0, 0], bassin: [0, 0, 0], piedD: [-0.24, 0, 0.42, -1.05, -0.55], piedG: [0.2, 0, 0.36, -0.95, 0.4] };
  return geste([
    [0, posture({}, garde)],
    [0.12, p(0, { racine: [0, 0, -0.04, -0.1, 0.03], hanches: [0, -0.08, -0.03], bassin: [-0.05, 0.1, 0], torse: [-0.3, 0.35, 0.08], tete: [-0.4, 0.2, 0.05], piedD: [-0.18, 0.03, -0.34, 0.1, -0.6], piedG: [0.14, 0, 0.18, 0, 0.1] })],
    [0.42, p(1, { racine: [0, 0, -0.08, -0.08, -0.03], hanches: [0, -0.32, -0.05], bassin: [0.1, 0, 0], torse: [0.42, -0.05, -0.04], tete: [0.55, 0, -0.1], piedD: [-0.18, 0, -0.3, 0.3, -0.6], piedG: [0.14, 0, 0.16, 0, 0.15] })],
    [0.68, p(2, { racine: [0, 0.02, 0.02, -0.75, 0.04], hanches: [0, -0.3, -0.06], bassin: [0.25, 0, 0], torse: [0.2, 0.05, 0.04], tete: [0.6, 0.05, 0.08], piedD: [-0.2, 0, -0.02, -0.2, -0.6], piedG: [0.16, 0, 0.2, -0.3, 0.2] })],
    [0.86, p(3, { ...sol, racine: [0, 0.17, 0.32, -1.5, 0], torse: [0.02, 0, 0], tete: [0.42, 0, 0.1], piedG: [0.18, 0.1, 0.3, -0.9, 0.3] }), 1],
    [0.98, p(3, { ...sol, racine: [0, 0.2, 0.32, -1.44, 0], torse: [0.1, 0, 0], tete: [0.6, 0.1, 0.12] })],
    [1.14, p(3, { ...sol, racine: [0, 0.165, 0.32, -1.53, 0], torse: [0.03, 0, 0.02], tete: [0.3, 0.26, 0.16] }), 1],
    [1.6, p(3, { ...sol, racine: [0, 0.165, 0.32, -1.53, 0], torse: [0.03, 0, 0.02], tete: [0.26, 0.4, 0.18] }), 1],
  ]);
};
/** Un genou à terre, appuyé sur son arme, puis debout. m : les mains au sol. */
export const releve = (m, repos) => {
  const genou = { d: m[0], g: m[1], hanches: [0, -0.54, -0.04], bassin: [0.12, 0, 0], torse: [0.5, 0, 0], tete: [0.5, 0, 0], piedD: [-0.14, 0.05, -0.52, 1.15, -0.1], piedG: [0.14, 0, 0.36, 0, 0.1], prise: [1, 1, 0, 0, 0, 0] };
  return geste([
    [0, posture(genou, repos)],
    [0.24, posture({ ...genou, hanches: [0, -0.56, -0.02], torse: [0.58, 0, 0], tete: [0.35, 0, 0] }, repos)],
    [0.58, posture({ ...genou, hanches: [0, -0.24, 0.1], torse: [0.42, 0, 0], tete: [0.05, 0, 0], piedD: [-0.15, 0.02, -0.36, 0.7, -0.2], piedG: [0.14, 0, 0.26, 0, 0.12] }, repos)],
    [0.88, posture({ hanches: [0, 0, 0], torse: [-0.06, 0.05, 0], tete: [-0.1, 0, 0] }, repos)],
    [1.15, posture({}, repos)],
  ]);
};
/** Sonné : il s'affaisse, la tête ballante (s'ajoute). */
export const SONNE = posture({ hanches: [0, -0.07, 0], bassin: [0.05, 0, 0.03], torse: [0.24, 0.05, 0.05], tete: [0.42, 0, 0.12] });
/** Ramassé pour sauter, puis groupé en l'air : hanches et pieds commandent. */
export const BOND = geste([
  [0, posture({ hanches: [0, -0.24, -0.03], bassin: [0.15, 0, 0], torse: [0.3, 0, 0], tete: [-0.1, 0, 0], piedD: [-0.14, 0, -0.16, 0.5, -0.4], piedG: [0.13, 0, 0.16, 0.2, 0.05] })],
  [0.3, posture({ racine: [0, 0, 0, 0.1, 0], hanches: [0, 0.02, 0], bassin: [0.1, 0, 0], torse: [0.2, 0, 0], tete: [-0.05, 0, 0], piedD: [-0.13, 0.12, -0.28, 0.9, -0.3], piedG: [0.13, 0.26, 0.24, 0.5, 0.05] })],
  [0.72, posture({ racine: [0, 0, 0, 0.12, 0], hanches: [0, 0.02, 0], bassin: [0.16, 0, 0], torse: [0.26, 0, 0], tete: [-0.05, 0, 0], piedD: [-0.14, 0.16, -0.1, 0.3, -0.35], piedG: [0.14, 0.2, 0.3, 0.1, 0.05] })],
  [1, posture({ hanches: [0, -0.26, 0], bassin: [0.15, 0, 0], torse: [0.32, 0, 0], tete: [-0.1, 0, 0], piedD: [-0.17, 0, -0.3, 0.2, -0.6], piedG: [0.14, 0, 0.26, 0, 0.05] })],
]);
