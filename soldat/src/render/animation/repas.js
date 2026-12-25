// Le repas : un genou à terre, assis sur le talon, il mord dans son pain, mâche, et recommence. Tout se lit dans le temps écoulé (hero.repas.t).
// Un seul geste pour tous ; chaque arme dit quelle main mange, et ce que fait l'autre. L'épée se plante dans le sol à sa droite (POSEE), il la reprend en se relevant.
import { REPAS } from '../../core/data.js';
import { posture, geste, vide, epee, bouclier, arc, baton, doux } from './posture.js';

/** Se baisser, se relever (s). Se relever pour partir ou se battre va deux fois plus vite, et n'attend jamais (voir acteur.js). */
export const DESCENTE = 0.42, RELEVEE = 0.42;
/** Quand il mord (s), et ce qui reste du pain après : de 1 à 0. */
const PREMIERE = 1.45, DERNIERE = REPAS.duree - 1.5, N_BOUCHEES = 4;
export const BOUCHEES = Array.from({ length: N_BOUCHEES }, (_, i) => PREMIERE + (i * (DERNIERE - PREMIERE)) / (N_BOUCHEES - 1));
const SORT = 0.74;                // il tire le pain de sa besace
/** Ce qui reste du pain à l'instant t : 0 (rien en main), puis 1, 0,75, 0,5, 0,25, et 0. */
export function reste(t) { if (t < SORT) return 0; let n = 0; while (n < N_BOUCHEES && t >= BOUCHEES[n]) n++; return 1 - n / N_BOUCHEES; }
/** La mâchoire à l'instant t : 0 fermée, 1 ouverte. Grande ouverte pour mordre, puis elle mâche. */
export function machoire(t) {
  for (let i = N_BOUCHEES - 1; i >= 0; i--) {
    const d = t - BOUCHEES[i];
    if (d > -0.16 && d <= 0) return doux(d, -0.16, -0.05); if (d > 0 && d < 1.3) return d < 0.1 ? 1 - d * 10 : (0.5 - 0.5 * Math.cos((d - 0.1) * 13.5)) * 0.65 * (1 - doux(d, 1, 1.3));
  }
  return 0;
}

const GENOU = { hanches: [0, -0.69, -0.13], bassin: [-0.05, 0, 0], torse: [0.2, 0, 0], tete: [0.1, 0, 0], piedD: [-0.13, 0.01, -0.49, 1.15, -0.12], piedG: [0.15, 0, 0.32, 0, 0.12] };
/** En robe, les deux genoux à terre : l'étoffe tombe droit tout autour (elle ne suit que les cuisses, voir tissus.js). */
const GENOUX = { ...GENOU, hanches: [0, -0.53, -0.06], bassin: [0.02, 0, 0], torse: [0.15, 0, 0], piedD: [-0.12, 0.01, -0.6, 1.15, 0.05], piedG: [0.12, 0.01, -0.6, 1.15, -0.05] };

/** autre : la main qui ne mange pas. gauche : c'est la gauche qui mange. plante : il plante d'abord ce qu'il tient. */
function mange({ autre, gauche = false, plante = null, prise = 1, canne = 0 }, repos, corps0) {
  const c = gauche ? 1 : -1, x = (v) => [-c * v[0], v[1], v[2]], m = gauche ? 'g' : 'd', o = gauche ? 'd' : 'g', base = posture({ ...corps0, [o]: autre }, repos);
  /** Une pose de la main qui mange, écrite pour la droite. serre : ses doigts ; bouche : le pain à la bouche ; posee : l'épée. */
  const cle = ([place, doigts, pouce, coude = 0], serre, { bouche = 0, posee = plante ? 2 : 0, ...corps } = {}) => posture({ [m]: pouce ? [x(place), vide(c, x(doigts), x(pouce)), coude] : [place, doigts], prise: [gauche ? prise : serre, gauche ? serre : prise, 0, 0, 0, canne, posee, -c * bouche], ...corps }, base);
  const BESACE = [[-0.24, -0.82, -0.12], [-0.05, -0.95, 0.25], [0.3, 0.25, 1]], DEVANT = [[0.12, -0.46, 0.52], [0.62, 0.3, 0.72], [-0.05, 0.9, -0.5]], BOUCHE = [[0.3, 0.3, 0.4], [0.5, 0.85, 0.15], [0.35, 0.05, -1]], CUISSE = [[0.02, -0.66, 0.5], [0.15, -0.35, 0.95], [0.95, 0.25, 0]];
  const T = 0.55, PRIS = plante || BESACE, tient = { posee: plante ? 1 : 0, torse: [0.24, 0, 0], tete: [0.2, 0, 0] }, regarde = { torse: [0.22, 0, 0], tete: [0.3, 0, 0] };
  const cles = [[0, cle(PRIS, 1, tient)], [0.34, cle(PRIS, 1, tient), 1], [0.44, cle(PRIS, 0.4, { ...tient, posee: plante ? 1.6 : 0 })], [0.7, cle(BESACE, 0.35, { torse: [0.18, -0.08, 0], tete: [0.12, -0.2, 0] })], [0.8, cle(BESACE, T, { torse: [0.18, -0.08, 0], tete: [0.14, -0.2, 0] })], [1.08, cle(DEVANT, T, regarde)]];
  BOUCHEES.forEach((b, i) => {
    const fin = i === N_BOUCHEES - 1, serre = fin ? 0.7 : T;
    if (i) cles.push([b - 0.45, cle(DEVANT, T, regarde)]);
    cles.push(
      [b - 0.12, cle(BOUCHE, T, { bouche: 1, torse: [0.24, 0, 0], tete: [0.02, 0, 0] })],
      [b, cle(BOUCHE, T, { bouche: 1, torse: [0.27, 0, 0], tete: [0.16, 0, 0] })],
      [b + 0.13, cle(BOUCHE, serre, { bouche: 0.8, torse: [0.18, 0, 0], tete: [-0.06, 0, 0.03] })],                   // il tire dessus
      [b + 0.5, fin ? cle([[0.02, -0.3, 0.6], [0.4, 0.3, 0.85], [-0.4, 0.85, -0.2]], 0.45, { tete: [0.08, 0, 0] }) : cle(DEVANT, T, { tete: [0.1, 0, 0] })],
    );
    if (!fin) cles.push([b + 0.9, cle(DEVANT, T, { torse: [0.18, 0.02, 0.01], tete: [0.08, 0.06, 0.02] })]);
  });
  cles.push([DERNIERE + 0.95, cle(CUISSE, 0.3, { torse: [0.16, 0, 0], tete: [0.02, 0, 0] })], [REPAS.duree, cle(CUISSE, 0.3, { torse: [0.18, 0, 0], tete: [0.05, 0, 0] })]);
  return geste(cles);
}

/** Ce que chaque famille d'armes fait de ses mains. */
const MAINS = {
  epee: { autre: [[-0.02, -0.5, 0.72], bouclier([0.72, 0.05, 0.7], [0, 1, 0])], plante: [[-0.55, -0.16, 0.66], epee([0.05, -1, 0.09], [-0.1, 0.1, 1])] },
  arc: { autre: [[0.36, -0.7, 0.3], arc([0.25, -0.93, 0.2], [0.1, 0.25, 0.95])] },
  baton: { gauche: true, autre: [[-0.3, -0.1, 0.62], baton([0.02, 1, -0.04], [0.2, 0, 1])], canne: 1 },
  vide: { autre: [[-0.06, -0.42, 0.72], vide(1, [-0.1, -0.3, 1], [-0.9, 0.3, 0])], prise: 0.3 },
};
/** Le repas d'une famille : [en braies, en robe]. */
export const repasDe = (famille, repos) => [mange(MAINS[famille], repos, GENOU), mange(MAINS[famille], repos, GENOUX)];
