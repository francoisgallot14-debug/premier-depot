// Le héros sous toutes ses coutures, pour les trois classes : tour complet, visage, taille réelle à l'écran, poids à dessiner.
//   node scripts/shot.mjs demo/soldat.js --out test-output/soldat --size 1600x900
import { case_, ensemble, scenette, P, pret, renderer, DT } from './animations.js';

const CLASSES = [
  { perso: P({ barbe: 'courte' }), equipement: ensemble('mailles') },
  { perso: P({ genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux' }), equipement: ensemble('affut', { famille: 'arc' }) },
  { perso: P({ genre: 'femme', cheveux: 'chignon', couleurCheveux: 'noir' }), equipement: ensemble('encre', { famille: 'baton', sans: ['tete'] }) },
];
const TOUR = [0, -0.8, -Math.PI / 2, -2.4, Math.PI, 2.4, Math.PI / 2, 0.8];
/** Chaque classe sur sa rangée : `prepare`, puis une image par vue. */
const rangees = (vues, prepare) => CLASSES.forEach((o, r) => { const S = scenette(o); prepare(S); vues.forEach((v, i) => { v.avant?.(S); case_(vues.length, 3, i + r * vues.length, S.hero.group, { yaw: S.h.yaw, ...v }); }); S.fin(); });
const shot = (name, run) => ({ name, run() { renderer.setScissorTest(false); renderer.clear(); run(); } });

pret.then(() => { window.__shots = [
  shot('tour', () => rangees(TOUR.map((ang) => ({ ang })), (S) => S.joue(1.5))),
  shot('tour-garde', () => rangees(TOUR.map((ang) => ({ ang })), (S) => { S.h.inCombat = true; S.joue(1.5); })),
  shot('visage', () => rangees([0, -0.6, 0.9, Math.PI].map((ang) => ({ ang, dist: 2.7, y: 1.55, haut: 0.04 })), (S) => S.joue(1.5))),
  shot('mesures', () => {
    const { info } = renderer; info.autoReset = false;
    for (const o of CLASSES) { const S = scenette(o); S.joue(0.5); info.reset(); case_(1, 1, 0, S.hero.group); const avec = { ...info.render }; S.hero.group.visible = false; info.reset(); case_(1, 1, 0, S.hero.group); const t0 = performance.now(); S.joue(5); console.info(`${S.hero.corps.arme.famille} : ${avec.calls - info.render.calls} appels, ${avec.triangles - info.render.triangles} triangles (ombre comprise), ${((performance.now() - t0) * DT / 5).toFixed(3)} ms par image`); S.fin(); }
    info.autoReset = true;
  }),
]; });
