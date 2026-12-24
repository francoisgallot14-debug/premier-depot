// Les effets avec le vrai soldat, les vrais loups et la vraie forêt : c'est ici qu'on juge l'image du jeu.
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';
import { createHero } from '../src/render/hero.js';
import { createWolf } from '../src/render/wolf.js';
import { createMap } from '../src/core/index.js';
import { createWorld, drawCell, clearSheet, R } from './effets-scene.js';

const Q = window.__quality || 'belle';
const stage = createStage(document.getElementById('c'), { quality: Q, renderer: { preserveDrawingBuffer: true } });
R.renderer = stage.renderer;
R.render = (scene, camera) => stage.render();
const map = createMap(7);
const forest = createForest(map, { quality: Q });
stage.scene.add(forest.group);

const portrait = innerWidth / innerHeight < 1.25;
const cols = window.__cols || (portrait ? 4 : 2);
const W = Math.floor(innerWidth / cols), H = portrait ? Math.round(W * 844 / 390) : Math.round(W * 390 / 844);
const CELLS = cols * Math.max(1, Math.floor(innerHeight / H));
const custom = {
  scene: stage.scene, camera: stage.camera, map,
  after(dt, state, w) {
    const h = state.hero;
    stage.follow(h.x, map.height(h.x, h.z), h.z);
    forest.update(dt, h.x, h.z, stage.camera);
  },
};
const make = { hero: () => createHero(), wolf: (o) => createWolf({ coat: o.coat, size: o.size, id: o.id }) };

function sheet(name, { opts = {}, prep, times, zoom, dt = 1 / 60 }) {
  return { name, run: () => {
    clearSheet();
    const w = createWorld({ aspect: W / H, w: W, h: H, quality: Q, scene: custom, make, ...opts });
    w.run(0.1);
    prep?.(w);
    let t = 0;
    times.slice(0, CELLS).forEach((goal, i) => {
      while (t < goal - 1e-6) { w.step(dt); t += dt; }
      const s = drawCell(w, (i % cols) * W, Math.floor(i / cols) * H, `${goal.toFixed(2)} s`, zoom);
      if (i % 3 === 0) console.log(`${name} ${goal.toFixed(2)} s : ${s.calls} appels, ${s.tris} triangles, effets ${s.fxCalls} appels, ${w.fx.debug.parts.count} particules`);
    });
    w.dispose();
  } };
}
const seq = (a, step) => Array.from({ length: CELLS }, (_, i) => a + i * step);
const un = [{ x: 0.3, z: 6.5 }];
const trois = [{ x: 0.3, z: 6 }, { x: -3, z: 5 }, { x: 4, z: 4 }];
const Z = portrait ? { zoom: 1.6, cx: 0.5, cy: 0.52 } : { zoom: 1.8, cx: 0.5, cy: 0.55 };

/** Coût du calcul des effets par image, au pire moment d'un combat contre 3 loups. */
const mesure = { name: 'mesure', run: () => {
  clearSheet();
  const w = createWorld({ aspect: W / H, w: W, h: H, quality: Q, scene: custom, make, wolves: trois });
  const f = w.fx.update; let total = 0, n = 0, pire = 0, parts = 0, appels = 0;
  w.fx.update = (...a) => { const t = performance.now(); f(...a); const d = performance.now() - t; total += d; n++; pire = Math.max(pire, d); };
  w.target(1); w.run(1.5); w.cast('bouclier'); w.cast('tourbillon');
  for (let i = 0; i < 200; i++) {
    w.step(1 / 60); parts = Math.max(parts, w.fx.debug.parts.count);
    if (i % 20 === 0) { const s = drawCell(w, 0, 0); appels = Math.max(appels, s.fxCalls); }
  }
  let tris = 0; for (const k of ['trail', 'ring', 'ground', 'wind', 'dome']) tris += w.fx.debug[k].mesh.geometry.index ? w.fx.debug[k].mesh.geometry.index.count / 3 : w.fx.debug[k].mesh.geometry.attributes.position.count / 3;
  console.log(`mesure : ${(total / n).toFixed(3)} ms par image en moyenne, pire ${pire.toFixed(2)} ms, ${parts} particules au plus, ${appels} appels d'effets, ${tris} triangles fixes + 2 par particule`);
  w.dispose();
} };
const list = [
  mesure,
  sheet('jeu', { opts: { wolves: un }, prep: (w) => { w.target(1); }, times: seq(0.1, 0.45) }),
  sheet('epee', { opts: { wolves: un, passive: true }, prep: (w) => { w.target(1); w.run(2); w.until('swing'); w.run(0.05); }, times: seq(0, 1 / 30), zoom: Z }),
  sheet('epee2', { opts: { wolves: un, passive: true }, prep: (w) => { w.target(1); w.run(2); w.until('swing'); w.until('swing'); w.run(0.05); }, times: seq(0, 1 / 30), zoom: Z }),
  sheet('entaille', { opts: { wolves: un, passive: true }, prep: (w) => { w.target(1); w.run(3); w.cast('entaille'); w.run(0.05); }, times: seq(0, 0.04), zoom: Z }),
  sheet('tourbillon', { opts: { wolves: trois }, prep: (w) => { w.target(1); w.run(2); w.cast('tourbillon'); }, times: seq(0.1, 0.12) }),
  sheet('bouclier', { opts: { wolves: trois }, prep: (w) => { w.target(1); w.run(1.5); w.cast('bouclier'); }, times: seq(0.12, 0.25) }),
  sheet('bouclier-fin', { opts: { wolves: un }, prep: (w) => { w.target(1); w.run(1.5); w.cast('bouclier'); w.run(1); w.state.hero.shield.amount = 14; w.run(0.4); }, times: seq(0, 0.12), zoom: Z }),
  sheet('charge', { opts: { wolves: [{ x: 1.5, z: 17, mode: 'idle' }] }, prep: (w) => { w.target(1); w.run(0.3); w.cast('charge'); }, times: seq(0.06, 0.12) }),
  sheet('morsure', { opts: { wolves: un }, prep: (w) => { w.target(1); w.run(1); w.until('bite_start'); w.run(0.3); }, times: seq(0, 0.05), zoom: Z }),
  sheet('mort', { opts: { wolves: [{ x: 0.3, z: 6.5, hp: 40 }] }, prep: (w) => { w.target(1); w.until('wolf_death'); }, times: seq(0, 0.09) }),
  sheet('bouclier-fini', { opts: { wolves: [] }, prep: (w) => { w.cast('bouclier'); w.run(7.7); }, times: seq(0, 0.13), zoom: Z }),
  sheet('course', { opts: { wolves: [] }, prep: (w) => { w.joy.y = 1; }, times: seq(0.4, 0.8) }),
  sheet('titre', { opts: { wolves: [] }, prep: (w) => { w.cam.orbit(true); }, times: seq(0.1, 1.5) }),
];
window.__shots = list.filter((s) => !window.__only || window.__only.includes(s.name));
