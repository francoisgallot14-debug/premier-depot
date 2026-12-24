// Les loups dans le vrai jeu (règles, forêt, soldat), à la taille réelle de l'écran.
import * as THREE from 'three';
import { createGame, update, selectTarget, castSpell, getTarget } from '../src/core/index.js';
import { createWolf } from '../src/render/wolf.js';
import { createHero } from '../src/render/hero.js';
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';
import { shared } from '../src/render/materials.js';

const DT = 1 / 60, state = createGame({ seed: 7 }), map = state.map;
const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
const foret = createForest(map, { quality: 'belle' });
stage.scene.add(foret.group);
const hero = createHero();
stage.scene.add(hero.group);
const loups = state.wolves.map((w) => { const l = createWolf(w); stage.scene.add(l.group); return l; });
const camp = { x: 25, z: 5 }, regard = new THREE.Vector3();
let camYaw = Math.atan2(camp.x, camp.z);

function pas(input) {
  const ev = update(state, input, DT);
  for (const e of ev) { hero.onEvent(e, state); for (const l of loups) l.onEvent(e); }
  hero.update(DT, state);
  loups.forEach((l, i) => {
    const w = state.wolves[i];
    l.group.visible = Math.hypot(w.x - state.hero.x, w.z - state.hero.z) < 45;
    l.update(DT, w, state);
  });
  return ev;
}
function voir(o = {}) {
  const h = state.hero, cam = stage.camera, portrait = cam.aspect < 1, y = map.height(h.x, h.z);
  const d = o.dist || (portrait ? 9 : 7.5), p = (o.pitch ?? 22) * Math.PI / 180, a = o.yaw ?? camYaw, fx = Math.sin(a), fz = Math.cos(a), av = portrait ? 2.6 : 1.7;
  cam.fov = portrait ? 62 : 43; cam.updateProjectionMatrix();
  cam.position.set(h.x - fx * Math.cos(p) * d, y + 1.28 + Math.sin(p) * d, h.z - fz * Math.cos(p) * d);
  cam.lookAt(regard.set(h.x + fx * av, y + 1.28, h.z + fz * av)); cam.updateMatrixWorld();
  shared.uTime.value = state.time; shared.uHero.value.set(h.x, y + 1, h.z);
  stage.follow(h.x, y, h.z); foret.update(DT, h.x, h.z, cam); stage.render();
}
const vers = (p) => { const h = state.hero, d = Math.hypot(p.x - h.x, p.z - h.z) || 1; return { x: (p.x - h.x) / d, z: (p.z - h.z) / d }; };
const STOP = { x: 0, z: 0 };
/** Avance jusqu'à ce que `fin()` soit vrai (ou 20 s). */
function jusque(fin, input = () => STOP) { for (let i = 0; i < 1200; i++) { const ev = pas(input()); if (fin(ev)) return; } }
const bite = (t) => () => state.wolves.some((w) => w.bite && w.bite.t >= t);
const shot = (name, f, o) => ({ name, run() { f(); voir(o); } });
window.__shots = [
  shot('jeu-calme', () => jusque(() => Math.hypot(state.hero.x - camp.x, state.hero.z - camp.z) < 11, () => vers(camp))),
  shot('jeu-alerte', () => { jusque((ev) => ev.some((e) => e.type === 'aggro'), () => vers(camp)); for (let i = 0; i < 20; i++) pas(STOP); }),
  shot('jeu-assaut', () => { jusque((ev) => ev.some((e) => e.type === 'chase')); for (let i = 0; i < 12; i++) pas(STOP); }),
  shot('jeu-combat', () => { camYaw -= 1.0; selectTarget(state, state.wolves.find((w) => w.mode === 'chase').id); jusque(bite(0.05)); }),
  shot('jeu-recul', () => jusque(bite(0.24))),
  shot('jeu-morsure', () => jusque(bite(0.35))),
  shot('jeu-touche', () => { jusque((ev) => ev.some((e) => e.type === 'hit' && e.target !== 'hero')); pas(STOP); pas(STOP); }),
  shot('jeu-saigne', () => { castSpell(state, 'entaille'); for (let i = 0; i < 40; i++) pas(STOP); }),
  shot('jeu-mort', () => { jusque((ev) => ev.some((e) => e.type === 'wolf_death')); for (let i = 0; i < 24; i++) pas(STOP); }),
  shot('jeu-couche', () => { for (let i = 0; i < 40; i++) pas(STOP); const r = stage.renderer.info.render; console.info(r.calls, r.triangles); }),
];
