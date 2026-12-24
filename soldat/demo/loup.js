// Planches du loup : modèle, allures, morsure, alerte, mort. Images déterministes (pas de temps fixe).
import * as THREE from 'three';
import { createWolf } from '../src/render/wolf.js';
import { scene, renderer, ground, cell, sun, camera } from './loup-studio.js';
import { groundHeight } from '../src/core/map.js';

const DT = 1 / 60;
const flat = { height: () => 0 };
const sol = ground(() => 0, true);
let acteurs = [];

/** Un loup piloté à la main : `drive(w, t, hero)` règle sa vitesse, son mode, etc. */
function acteur(o = {}) {
  const w = { id: o.id ?? 1, x: 0, z: 0, yaw: 0, speed: 0, size: o.size ?? 1, coat: o.coat ?? 0, hp: 100, maxHp: 100, mode: o.mode ?? 'idle', modeT: o.modeT ?? 5, bite: null, bleed: null, hurtT: 9, deadT: 0, ...o.w };
  const wolf = createWolf({ coat: w.coat, size: w.size, id: w.id });
  scene.add(wolf.group);
  const a = { w, wolf, t: 0, state: { map: o.map || flat, hero: { x: 0, z: 4, ...o.hero } }, drive: o.drive || (() => {}),
    run(until) {
      while (a.t < until - 1e-6) {
        a.t += DT;
        const x = w.x, z = w.z;
        a.drive(w, a.t, a);
        if (w.mode === 'dead') w.deadT += DT;
        w.speed = Math.hypot(w.x - x, w.z - z) / DT;
        wolf.update(DT, w, a.state);
      }
      return a;
    } };
  acteurs.push(a);
  return a;
}
const vide = () => { for (const a of acteurs) a.wolf.dispose(); acteurs = []; };
const avance = (v, turn = 0) => (w) => { w.yaw += turn * DT; w.x += Math.sin(w.yaw) * v * DT; w.z += Math.cos(w.yaw) * v * DT; };
const mordre = (t0) => (w, t, a) => {
  if (!w.bite && t >= t0 && t < t0 + 0.02) w.bite = { t: 0, hitAt: 0.36, dur: 0.7, landed: false };
  else if (w.bite) { w.bite.t += DT; if (w.bite.t >= 0.7) w.bite = null; }
};
/** Vue qui suit un loup. */
function vue(i, j, nx, ny, a, from, at, fov = 26) {
  const { x, z } = a.w;
  sun.position.set(x + 3.5, 7, z + 4); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld();
  cell(i, j, nx, ny, [x + from[0], from[1], z + from[2]], [x + at[0], at[1], z + at[2]], fov);
}
const COTE = [6, 1.1, 0], M = [0, 0.55, -0.1], TROIS = [2.9, 1.7, 3.0];
/** n instants successifs d'un même loup, sur nx colonnes. */
function film(o, times, nx, from = COTE, at = M, fov = 26, ny = Math.ceil(times.length / nx), j0 = 0) {
  const a = acteur(o);
  times.forEach((t, i) => { a.run(t); vue(i % nx, j0 + Math.floor(i / nx), nx, ny, a, from, at, fov); });
  return a;
}
const suite = (t0, d, n) => Array.from({ length: n }, (_, i) => t0 + d * i / n);
const shot = (name, run) => ({ name, run: () => { vide(); run(); } });

window.__shots = [
  shot('tour', () => {
    const views = [[4.2, 1.1, 0.2], [2.9, 1.4, 2.9], [0, 1.1, 4.3], [-2.9, 1.9, -2.9]];
    for (let c = 0; c < 3; c++) {
      vide();
      const a = acteur({ coat: c, id: 1, mode: 'wander' }).run(0.5);
      views.forEach((v, i) => vue(i, c, 4, 3, a, v, [0, 0.58, 0], 26));
    }
  }),
  shot('pas', () => film({ mode: 'wander', drive: avance(1.3) }, suite(3, 1.05 / 1.3, 8), 4)),
  shot('galop', () => film({ mode: 'chase', hero: { z: 400 }, drive: avance(6.3) }, suite(2, 2.75 / 6.3, 8), 4)),
  shot('trot', () => film({ mode: 'return', drive: avance(7) }, suite(2, 2.5 / 7, 8), 4)),
  shot('morsure', () => film({ mode: 'chase', hero: { z: 1.75 }, drive: mordre(1) }, [1, 1.12, 1.22, 1.29, 1.34, 1.375, 1.5, 1.66], 4, COTE, [0, 0.55, 0.25])),
  shot('alerte', () => {
    const a = acteur({ mode: 'idle', hero: { z: 6, x: 1 }, drive: (w, t) => { if (t > 0.5) w.mode = 'alert'; } });
    [[0.5, COTE], [0.6, COTE], [0.72, COTE], [1, COTE], [1, TROIS], [1, [0.6, 1.0, 4]]].forEach(([t, v], i) => { a.run(t); vue(i % 3, Math.floor(i / 3), 3, 2, a, v, M); });
  }),
  shot('mort', () => {
    const o = { mode: 'chase', hero: { x: -1.6, z: 0.6 }, drive: (w, t, a) => { if (t > 0.5 && w.mode !== 'dead') { a.wolf.onEvent({ type: 'hit', target: 1, source: 'auto', amount: 15, kill: true }); w.mode = 'dead'; w.deadT = 0; } } };
    film(o, [0.5, 0.58, 0.68, 0.76, 0.84, 0.92, 1.02, 1.15, 6.1, 6.6, 7.1, 7.6], 4, [1.2, 1.5, 4.6], [0.1, 0.45, 0], 26);
  }),
  shot('mort-cote', () => {
    const o = { mode: 'chase', hero: { x: -1.6, z: 0.6 }, drive: (w, t, a) => { if (t > 0.5 && w.mode !== 'dead') { a.wolf.onEvent({ type: 'hit', target: 1, source: 'auto', amount: 15, kill: true }); w.mode = 'dead'; w.deadT = 0; } } };
    const a = acteur(o).run(3);
    [[4, 0.5, 0], [-4, 0.5, 0], [0.5, 0.4, 5], [0.01, 6, 0], [-3.4, 2.6, 2], [-2, 1, -4]].forEach((v, i) => vue(i % 3, Math.floor(i / 3), 3, 2, a, v, [0, 0.2, 0]));
  }),
  shot('face', () => {
    const a = acteur({ mode: 'chase', hero: { z: 1.75 }, drive: mordre(1) });
    const b = acteur({ mode: 'wander', coat: 0 });
    b.wolf.group.visible = false; a.run(0.5);
    vue(0, 0, 3, 2, a, [0.3, 1.1, 3.2], [0, 0.7, 0.6], 20); vue(1, 0, 3, 2, a, [2.0, 1.3, 2.6], [0, 0.72, 0.6], 20); a.run(1.29); vue(2, 0, 3, 2, a, [2.0, 1.3, 2.6], [0, 0.72, 0.6], 20);
    a.wolf.group.visible = false; b.wolf.group.visible = true; b.run(1);
    vue(0, 1, 3, 2, b, [0.3, 1.2, 3.2], [0, 0.95, 0.6], 20); vue(1, 1, 3, 2, b, [2.0, 1.4, 2.6], [0, 0.9, 0.6], 20); vue(2, 1, 3, 2, b, [-1.5, 3.2, -3.2], [0, 0.6, 0], 24);
  }),
  shot('choc', () => film({ mode: 'chase', hero: { x: -1.5, z: 0.5 }, drive: (w, t, a) => { if (t > 0.5 && !a.k) { a.k = 1; a.wolf.onEvent({ type: 'hit', target: 1, source: 'entaille', amount: 15 }); } } },
    [0.5, 0.52, 0.55, 0.6, 0.66, 0.74, 0.85, 1], 4, [2.6, 1.6, 3.6], M)),
  shot('virage', () => {
    // course, virage serré, arrêt : le corps se penche, freine, se cale
    const a = acteur({ mode: 'chase', hero: { z: 400 }, drive: (w, t) => { const v = t < 1.55 ? 6.3 : 0; avance(v, t > 0.9 && t < 1.5 ? 3.2 : 0)(w); } });
    [0.05, 0.12, 0.2, 0.3, 1.0, 1.15, 1.3, 1.45, 1.58, 1.64, 1.72, 1.9].forEach((t, i) => { a.run(t); vue(i % 4, Math.floor(i / 4), 4, 3, a, [2, 2.2, 5.2], M, 26); });
  }),
  shot('pente', () => {
    // sur les bosses de la forêt : montée, descente, dévers
    const bosses = ground(groundHeight, false, 60, 200); sol.visible = false;
    const map = { height: groundHeight }, y = (a) => groundHeight(a.w.x, a.w.z);
    [[0, 0, 0], [0, 0, Math.PI], [-8, -2, 1.2], [6, 10, -1.4]].forEach(([x, z, yaw], i) => [['wander', 1.3], ['chase', 6.3]].forEach(([mode, v], j) => {
      vide();
      const a = acteur({ mode, map, hero: { x: 300, z: 300 }, w: { x, z, yaw }, drive: avance(v) }).run(1.2), h = y(a);
      vue(i, j, 4, 2, a, [Math.cos(yaw) * 4.5, h + 0.7, -Math.sin(yaw) * 4.5], [0, h + 0.5, 0], 26);
    }));
    scene.remove(bosses); sol.visible = true;
  }),
  shot('repos', () => {
    // les occupations du loup calme
    const a = acteur({ mode: 'idle', id: 1, drive: (w) => { w.modeT = 5; } });
    [1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12, 13.5, 15, 16.5, 18].forEach((t, i) => { a.run(t); vue(i % 4, Math.floor(i / 4), 4, 3, a, [4.2, 1.6, 3], M, 24); });
  }),
];
