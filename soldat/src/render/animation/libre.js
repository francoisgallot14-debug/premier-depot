// Les mains vides, et les attitudes des gens du refuge.
import { posture, geste, vide } from './posture.js';

const D = (doigts, pouce) => vide(-1, doigts, pouce), G = (doigts, pouce) => vide(1, doigts, pouce);
const REPOS = posture({ hanches: [0.02, -0.012, 0], bassin: [0, 0.08, 0], torse: [0.02, -0.04, 0], d: [[-0.26, -1.06, 0.08], D([0.12, -1, 0.12], [0.2, 0.1, 1])], g: [[0.26, -1.06, 0.08], G([-0.12, -1, 0.12], [-0.2, 0.1, 1])], piedD: [-0.15, 0, -0.05, 0, -0.36], piedG: [0.13, 0, 0.07, 0, 0.18], prise: [0.25, 0.25] });
const GARDE = posture({ hanches: [0, -0.09, 0], bassin: [0.06, -0.4, 0], torse: [0.14, -0.15, 0], tete: [0.04, 0, 0], d: [[0.1, -0.24, 0.5], D([0.1, 0.8, 0.6], [0.8, 0.2, -0.2])], g: [[-0.14, -0.1, 0.72], G([-0.1, 0.8, 0.6], [-0.8, 0.2, -0.2])], piedD: [-0.17, 0, -0.3, 0, -0.8], piedG: [0.13, 0, 0.24, 0, 0.02], prise: [0.9, 0.9] });
const COURSE = posture({ racine: [0, 0, 0, 0.09, 0], hanches: [0, -0.03, 0], bassin: [0.06, 0, 0], torse: [0.14, 0, 0], d: [[-0.18, -0.62, 0.36], D([0.25, 0.1, 1], [0.2, 1, 0])], g: [[0.18, -0.62, 0.36], G([-0.25, 0.1, 1], [-0.2, 1, 0])], prise: [0.6, 0.6] });
const POING = geste([[0, GARDE], [0.1, posture({ torse: [0.05, -0.5, 0], d: [[-0.3, -0.1, 0.1], D([0.1, 0.5, 0.9], [0.4, 0.8, -0.2])], hanches: [0, 0, -0.04] }, GARDE)], [0.2, posture({ torse: [0.18, 0.4, 0], d: [[0.3, 0.1, 1.1], D([0, 0.05, 1], [0.8, 0.5, 0])], hanches: [0, -0.04, 0.12], piedG: [0, 0, 0.2, 0, 0], piedD: [0, 0, 0, 0.3, 0] }, GARDE)], [0.45, GARDE]]);
for (const p of POING.p) { p.fill(0, 5, 11); p.fill(0, 33, 43); }

// ───────── Les attitudes : [geste qui tourne en boucle] ─────────
const boucle = (a, b) => geste([[0, a], [0.5, b], [1, a]]);
/** Bras croisés : l'avant-bras droit par-dessus, la main gauche sous le bras droit. */
const CROISES = posture({ hanches: [-0.03, -0.012, 0], bassin: [0, 0.05, -0.03], torse: [-0.03, 0, 0.02], tete: [0.02, 0, 0], d: [[0.52, -0.5, 0.48], D([0.95, 0.25, -0.1], [0.2, 0.9, 0.3]), -0.1], g: [[-0.5, -0.56, 0.36], G([-0.95, 0.05, -0.2], [-0.1, 0.9, 0.3]), -0.1], prise: [0.2, 0.25] }, REPOS);
const HANCHE = posture({ hanches: [0.05, -0.02, 0], bassin: [0, 0.1, 0.07], torse: [0, -0.05, -0.07], d: [[-0.3, -0.92, 0.06], D([0.55, -0.6, 0.6], [-0.3, 0.6, -0.7]), 0.5], piedD: [-0.2, 0, 0.06, 0, -0.5], prise: [0.25, 0.3] }, REPOS);
/** Campé, les deux poings sur les hanches, le torse bombé. */
const POINGS = posture({ hanches: [0, -0.02, 0], bassin: [-0.04, 0, 0], torse: [-0.07, 0, 0], tete: [0.04, 0, 0], d: [[-0.04, -0.72, 0.2], D([0.75, -0.45, 0.45], [-0.3, 0.45, 0.85]), 0.55], g: [[0.04, -0.72, 0.2], G([-0.75, -0.45, 0.45], [0.3, 0.45, 0.85]), 0.55], piedD: [-0.2, 0, 0.02, 0, -0.42], piedG: [0.2, 0, 0, 0, 0.36], prise: [0.75, 0.75] }, REPOS);
const DOS = posture({ torse: [-0.05, 0, 0], d: [[0.24, -0.92, -0.34], D([0.7, -0.6, 0], [0, 0.4, -1])], g: [[-0.24, -0.9, -0.38], G([-0.7, -0.6, 0], [0, 0.4, -1])], prise: [0.4, 0.4] }, REPOS);
const TRAVAIL = posture({ hanches: [0, -0.06, -0.04], bassin: [0.12, 0, 0], torse: [0.24, 0.05, 0], tete: [0.42, 0, 0], d: [[0.1, -0.6, 0.72], D([0.4, -0.3, 0.9], [0.4, 0.9, 0])], g: [[-0.1, -0.62, 0.72], G([-0.4, -0.3, 0.9], [-0.4, 0.9, 0])], prise: [0.6, 0.45] }, REPOS);
/** Assis sur un rondin (0,45 m), les avant-bras sur les cuisses, vers le feu. */
const ASSIS = posture({ hanches: [0, -0.53, -0.1], bassin: [-0.12, 0, 0], torse: [0.5, 0, 0], tete: [0.16, 0, 0], d: [[-0.06, -0.62, 0.72], D([0.5, -0.5, 0.8], [0.4, 0.8, 0.2])], g: [[0.06, -0.62, 0.72], G([-0.5, -0.5, 0.8], [-0.4, 0.8, 0.2])], piedD: [-0.2, 0, 0.36, 0, -0.35], piedG: [0.2, 0, 0.42, 0, 0.3], prise: [0.35, 0.35] }, REPOS);
const PLATRE = posture({ torse: [0.3, 0.05, 0], piedD: [-0.24, 0, 0.72, -0.35, -0.25], piedG: [0.18, 0, 0.3, 0, 0.3] }, ASSIS);
const MAINS_FEU = posture({ torse: [0.42, 0, 0], d: [[-0.04, -0.34, 0.98], D([0.1, 0.5, 0.9], [0.9, 0.2, 0])], g: [[0.04, -0.36, 0.98], G([-0.1, 0.5, 0.9], [-0.9, 0.2, 0])], prise: [0.05, 0.05] }, ASSIS);
/** Une bosse d'attitude : deux postures voisines entre lesquelles le corps respire. */
const vit = (p, o) => boucle(p, posture(o, p));
export const ATTITUDES = {
  debout: null,
  croises: vit(CROISES, { hanches: [0.02, -0.015, 0], bassin: [0, 0.02, 0.03], torse: [-0.02, 0.04, -0.02] }),
  hanche: vit(HANCHE, { hanches: [0.035, -0.015, 0], tete: [0.02, 0.06, 0.04] }),
  poings: vit(POINGS, { hanches: [0.02, -0.014, 0], bassin: [-0.04, 0.04, 0.02], torse: [-0.09, -0.03, -0.02], tete: [0.02, 0.06, 0.03] }),
  dos: vit(DOS, { hanches: [-0.03, -0.012, 0], bassin: [0, 0, -0.03], torse: [-0.03, 0.05, 0.03] }),
  travail: vit(TRAVAIL, { torse: [0.27, -0.05, 0], d: [[0.16, -0.56, 0.68], D([0.5, -0.1, 0.9], [0.3, 0.9, 0])], tete: [0.45, 0.06, 0] }),
  assis: vit(ASSIS, { torse: [0.46, 0.05, 0.02], tete: [0.12, 0.08, 0] }),
  platre: vit(PLATRE, { torse: [0.27, 0, 0.02], tete: [0.1, -0.1, 0] }),
  feu: vit(MAINS_FEU, { torse: [0.45, 0.03, 0], d: [[-0.02, -0.38, 0.94], D([0.1, 0.4, 0.95], [0.9, 0.3, 0])] }),
};
export const ASSISES = new Set(['assis', 'platre', 'feu']);
/** Ce que font les mains de quelqu'un qui salue ou qui parle ; le reste du corps vient de `base` (debout, appuyé sur un bâton…). gauche : la droite est prise. */
export function politesses(base, gauche) {
  const m = gauche ? 'g' : 'd', k = gauche ? -1 : 1, M = gauche ? G : D, x = (v) => [v[0] * k, v[1], v[2]], main = (place, doigts, pouce, coude = 0) => ({ [m]: [x(place), M(x(doigts), x(pouce)), coude] });
  const b = Float32Array.from(base); b.fill(0, 0, 11); b.fill(0, 33, 43); const P = (o, prise) => { const p = posture(o, b); p[gauche ? 44 : 43] = prise; return p; };
  const LEVE = P({ ...main([-0.12, 0.16, 0.6], [0.05, 1, 0.12], [1, 0, 0.1]), tete: [0.04, 0, 0] }, 0.08), PENCHE = P({ ...main([-0.18, 0.15, 0.6], [-0.3, 1, 0.12], [1, 0.3, 0.1]), tete: [0.1, 0, 0.03] }, 0.08);
  return {
    salue: geste([[0, b], [0.3, LEVE], [0.48, PENCHE], [0.66, LEVE], [0.84, PENCHE], [1.0, LEVE], [1.4, b]]),
    dit: [
      geste([[0, b], [0.35, P({ ...main([0.02, -0.5, 0.7], [0.15, 0.25, 1], [-1, 0.2, 0.1]), torse: [0.07, 0.03, 0], tete: [0.05, 0.04, 0] }, 0.12)], [0.75, P({ ...main([-0.1, -0.44, 0.74], [0, 0.35, 1], [-1, 0.25, 0.1]), torse: [0.08, 0, 0], tete: [-0.02, 0, 0.03] }, 0.1)], [1.3, b]]),
      geste([[0, b], [0.4, P({ ...main([0.3, -0.3, 0.56], [0.8, 0.4, 0.3], [0.2, 0.9, 0.2]), torse: [0.04, 0.05, 0], tete: [0.08, 0.05, 0.05] }, 0.25)], [0.95, P({ ...main([0.32, -0.34, 0.54], [0.8, 0.35, 0.3], [0.2, 0.9, 0.2]), tete: [0.02, -0.05, 0] }, 0.25)], [1.5, b]]),
    ],
  };
}

export const VIDE = {
  repos: REPOS, garde: GARDE, mise: geste([[0, REPOS], [1, GARDE]]), miseCourse: geste([[0, COURSE], [1, COURSE]]), parade: geste([[0, GARDE], [0.6, GARDE]]), bras: [1, 1], autos: [POING], gestes: { poing: [POING, 0.2] },
  mort: [[[[-0.5, 0.05, 0.5], D([-0.4, 0.6, 0.6], [0.2, 0.7, -0.5])], [[0.5, 0, 0.5], G([0.4, 0.6, 0.6], [-0.2, 0.7, -0.5])]], [[[-0.3, -0.96, 0.16], D([0.1, -1, 0.1], [0.3, 0, 1])], [[0.3, -0.96, 0.16], G([-0.1, -1, 0.1], [-0.3, 0, 1])]], [[[-0.86, -0.3, 0.3], D([-0.9, -0.1, 0.4], [0, 0.3, 1])], [[0.86, -0.3, 0.3], G([0.9, -0.1, 0.4], [0, 0.3, 1])]], [[[-1.02, -0.3, -0.1], D([-1, -0.2, 0.05], [0, 1, 0])], [[0.9, -0.5, -0.1], G([0.9, -0.4, 0], [0, 1, 0])]]],
  releve: [[[-0.1, -0.6, 0.86], D([0.3, -0.5, 0.8], [0.9, 0.3, 0])], [[0.1, -0.6, 0.86], G([-0.3, -0.5, 0.8], [-0.9, 0.3, 0])]],
};
