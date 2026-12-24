// Le soldat dans le vrai jeu : règles, forêt, loups et caméra de jeu, à la taille de l'écran.
import { createGame, update, selectTarget, castSpell } from '../src/core/index.js';
import { createWolf } from '../src/render/wolf.js';
import { createHero } from '../src/render/hero.js';
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';
import { createCameraRig } from '../src/render/camera.js';
import { shared } from '../src/render/materials.js';

const DT = 1 / 60, state = createGame({ seed: 7 }), map = state.map;
const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
const foret = createForest(map, { quality: 'belle' }); stage.scene.add(foret.group);
const hero = createHero(); stage.scene.add(hero.group);
const loups = state.wolves.map((w) => { const l = createWolf(w); stage.scene.add(l.group); return l; });
const cam = createCameraRig(stage.camera, map), portrait = innerWidth < innerHeight;
cam.snap(state);
const STOP = { x: 0, z: 0 };
function pas(input = STOP) {
  const ev = update(state, input, DT);
  for (const e of ev) { hero.onEvent(e, state); for (const l of loups) l.onEvent(e); }
  hero.update(DT, state);
  loups.forEach((l, i) => { l.group.visible = Math.hypot(state.wolves[i].x - state.hero.x, state.wolves[i].z - state.hero.z) < 45; l.update(DT, state.wolves[i], state); });
  cam.update(DT, state, { x: -input.x, y: input.z }, { portrait });
  return ev;
}
function voir() {
  const h = state.hero, y = map.height(h.x, h.z);
  shared.uTime.value = state.time; shared.uHero.value.set(h.x, y + 1, h.z); shared.uEye.value.copy(stage.camera.position);
  stage.follow(h.x, y, h.z); foret.update(DT, h.x, h.z, stage.camera); stage.render();
}
const avance = (n, input) => { for (let i = 0; i < n; i++) pas(input); };
const jusque = (fin, input) => { for (let i = 0; i < 900; i++) if (fin(pas(input))) return; };
const shot = (name, f) => ({ name, run() { f(); voir(); } });
window.__shots = [
  shot('jeu-repos', () => avance(60)),
  shot('jeu-course', () => avance(70, { x: 0.05, z: 1 })),
  shot('jeu-course2', () => avance(8, { x: 0.05, z: 1 })),
  shot('jeu-charge', () => { selectTarget(state, 1); jusque(() => castSpell(state, 'charge').ok, { x: 0, z: 1 }); avance(10); }),
  shot('jeu-coup', () => { jusque((ev) => ev.some((e) => e.type === 'hit')); }),
  shot('jeu-garde', () => avance(45)),
  shot('jeu-entaille', () => { castSpell(state, 'entaille'); avance(17); }),
  shot('jeu-bouclier', () => { avance(50); castSpell(state, 'bouclier'); avance(12); }),
  shot('jeu-tourbillon', () => { avance(60); castSpell(state, 'tourbillon'); avance(50, { x: 0.4, z: 0.2 }); }),
];
