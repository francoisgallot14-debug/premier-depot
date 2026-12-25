// Le repas, en planches (node scripts/shot.mjs demo/repas.js --out test-output/repas --size 1600x1000).
//   geste-<classe> : début, milieu, bouchée, relevée, de trois quarts et de dos · gros-<classe> : le visage et la main, à la bouchée · part-<classe> : il s'en va en plein repas · corps : genres et carrures
import { scenette, case_, ensemble, P, stage, pret, DT } from './animations.js';
import { createGame } from '../src/core/index.js';
import { createFx } from '../src/render/fx.js';
import { BOUCHEES } from '../src/render/animation/repas.js';
import { REPAS } from '../src/core/data.js';

const { renderer } = stage, PLAT = { height: () => 0 };
const QUI = {
  soldat: { perso: P({ barbe: 'courte' }), equipement: ensemble('mailles', { sans: ['tete'] }) },
  soldat2: { perso: P({ genre: 'femme', cheveux: 'raie' }), equipement: ensemble('plaques', { sans: ['tete'] }) },
  rodeur: { perso: P({ genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux' }), equipement: ensemble('affut', { famille: 'arc', sans: ['tete'] }) },
  mage: { perso: P({ genre: 'femme', cheveux: 'chignon', couleurCheveux: 'noir' }), equipement: ensemble('encre', { famille: 'baton', sans: ['tete'] }) },
};
/** Une scène où il mange, avec les effets (le pain vient d'eux). */
function table(o) {
  const S = scenette(o), fx = createFx(stage.scene, { map: PLAT }), cam = stage.camera, refs = { hero: S.hero }, etat = createGame({ seed: 1 }); cam.position.set(0, 4, -7); cam.lookAt(0, 1, 0); cam.updateMatrixWorld();
  etat.mobs = []; etat.hero = Object.assign(S.h, { vx: 0, vz: 0, classe: 'soldat' }); let avant = null, fini = false;
  const joue = S.joue;
  S.joue = (t, ...v) => { for (let n = Math.round(t / DT); n > 0; n--) { if (S.h.repas) { S.h.repas.t += DT; if ((fini = S.h.repas.t >= REPAS.duree)) S.h.repas = null; } joue(DT, ...v); if (!!S.h.repas !== !!avant) fx.onEvent({ type: S.h.repas ? 'repas' : 'repas_fin', fini }, etat, refs); avant = S.h.repas; fx.update(DT, etat, refs, cam); } return S; };
  const fin = S.fin; S.fin = () => { fx.dispose(); fin(); };
  return S;
}
const shot = (name, run) => ({ name, run() { renderer.setScissorTest(false); renderer.setClearColor(0x56666a); renderer.clear(); run(); } });
const [B1, B2] = BOUCHEES, D = REPAS.duree;
/** Les instants d'un repas : [quand (s depuis le début), ce que c'est]. */
const INSTANTS = [0.1, 0.22, 0.42, 0.75, B1 - 0.35, B1, B1 + 0.6, B2, D - 0.6, D + 0.12, D + 0.28, D + 0.6];
function geste(o) {
  const S = table(o), n = INSTANTS.length, vues = [{ ang: 0.6, haut: 0.16 }, { ang: -Math.PI / 2 }, { ang: Math.PI / 2 }, { ang: Math.PI, haut: 1.1 }]; S.joue(0.6); S.h.repas = { t: 0 }; let t = 0;
  INSTANTS.forEach((but, i) => { S.joue(but - t); t = but; vues.forEach((v, r) => case_(n, 4, i + r * n, S.hero.group, { champ: 17, y: 0.85, ...v })); });
  S.fin();
}
/** De près : le visage, la main, le pain. */
function gros(o) {
  const S = table(o); S.joue(0.6); S.h.repas = { t: 0 }; let t = 0; const T = [0.9, B1 - 0.3, B1, B1 + 0.13, B1 + 0.4, B2 + 0.6];
  T.forEach((but, i) => { S.joue(but - t); t = but; [{ ang: 0.7 }, { ang: -0.8 }].forEach((v, r) => case_(6, 2, i + r * 6, S.hero.group, { champ: 9, y: 0.88, haut: 0.1, dist: 6, ...v })); });
  S.fin();
}
/** Il s'en va au milieu du repas : ligne 1 et 2, il marche ; ligne 3, il frappe. */
function part(o) {
  const T = [0.001, 0.05, 0.1, 0.15, 0.2, 0.3, 0.45];
  for (const [r, marche, ang] of [[0, 1, 0.7], [1, 1, -Math.PI / 2], [2, 0, 0.7]]) {
    const S = table(o); S.joue(0.6); S.h.repas = { t: 0 }; S.joue(3); S.h.repas = null; let t = 0; if (!marche) { S.h.inCombat = true; S.h.blow = { kind: 'auto', variant: 0, t: 0, hitAt: 0.2, dur: 0.5 }; }
    T.forEach((but, i) => { S.joue(but - t, marche ? 5.4 : 0); t = but; case_(T.length, 3, i + r * T.length, S.hero.group, { champ: 17, y: 0.85, ang }); }); S.fin();
  }
}
function corps() {
  let i = 0; for (const [nom, famille] of [['mailles', 'epee'], ['affut', 'arc'], ['encre', 'baton']]) for (const genre of ['homme', 'femme']) for (const carrure of ['fine', 'moyenne', 'large']) {
    const S = table({ perso: P({ genre, carrure }), equipement: ensemble(nom, { famille, sans: ['tete'] }) }); S.joue(0.4); S.h.repas = { t: 0 }; S.joue(B1); case_(6, 3, i++, S.hero.group, { ang: famille === 'baton' ? -0.7 : 0.7, champ: 12, y: 0.7, haut: 0.18 }); S.fin();
  }
}
pret.then(() => { window.__shots = [...Object.entries(QUI).flatMap(([q, o]) => [shot(`geste-${q}`, () => geste(o)), shot(`gros-${q}`, () => gros(o)), shot(`part-${q}`, () => part(o))]), shot('corps', corps)].filter((s) => !window.__que || window.__que.some((q) => s.name.includes(q))); });
