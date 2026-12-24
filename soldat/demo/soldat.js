// Démo du petit soldat : planches de contrôle (tour, course, coups, tourbillon, charge, mort, vue de jeu).
import * as THREE from 'three';
import { createHero } from '../src/render/hero.js';
import { shared } from '../src/render/materials.js';
import { SOLDAT, SORTS } from '../src/core/data.js';

const canvas = document.getElementById('c');
const W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(devicePixelRatio);
r.setSize(W, H, false);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7fae9d);
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x5a6b3a, 1.5));
const sun = new THREE.DirectionalLight(0xffe2b4, 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6d9150 }));
ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(600, 1200, 0x55753f, 0x5f8246); grid.position.y = 0.002; scene.add(grid);
// repère de cible : un mannequin de la taille d'un loup
const loup = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.75, 6, 14).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5b6470 }));
loup.castShadow = true; loup.visible = false; scene.add(loup);

export const hero = createHero();
scene.add(hero.group);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
const map = { height: () => 0 };
const neuf = () => ({ x: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, hp: 160, maxHp: 160, alive: true, deadT: 0, targetId: null, inCombat: false, blow: null, whirl: null, charge: null, shield: null });
let state;
const DT = 1 / 60;
/** Remet une partie factice à zéro et laisse la pose se stabiliser. */
function reset(o = {}) {
  state = { map, hero: Object.assign(neuf(), { x: (reset.k = (reset.k || 0) + 50) % 200 }, o) };
  for (let i = 0; i < 60; i++) hero.update(DT, state);
}
/** Avance de t secondes ; vitesse (vx, vz) dans le monde. */
function play(t, vx = 0, vz = 0, each) {
  for (let n = Math.round(t / DT); n > 0; n--) {
    const h = state.hero;
    h.x += vx * DT; h.z += vz * DT; h.vx = vx; h.vz = vz; h.speed = Math.hypot(vx, vz);
    if (!h.alive) h.deadT += DT;
    if (h.blow) { h.blow.t += DT; if (h.blow.t >= h.blow.dur) h.blow = null; }
    if (h.whirl) { h.whirl.t += DT; if (h.whirl.t >= SORTS.tourbillon.duree) { h.whirl = null; hero.onEvent({ type: 'whirl_end' }, state); } }
    each?.(h);
    hero.update(DT, state);
  }
}
const swing = (kind, variant) => { state.hero.blow = { kind, variant, t: 0, hitAt: kind === 'auto' ? SOLDAT.impact : SORTS.entaille.impact, dur: 0.5 }; };

/** Dessine une case de la planche. ang = angle de la caméra (0 = de face), dist, haut. */
function cell(cols, rows, i, { ang = 0, dist = 5.2, pitch = 0.14, fov = 26, y = 0.9, ahead = 0 } = {}) {
  const w = Math.floor(W / cols), h = Math.floor(H / rows), cx = (i % cols) * w, cy = H - (Math.floor(i / cols) + 1) * h;
  const p = state.hero, yaw = p.yaw + ang;
  const tx = p.x + Math.sin(p.yaw) * ahead, tz = p.z + Math.cos(p.yaw) * ahead;
  cam.fov = fov; cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist);
  cam.lookAt(tx, y, tz);
  sun.position.set(p.x + 4, 9, p.z + 3); sun.target.position.set(p.x, 0, p.z);
  shared.uHero.value.set(p.x, 1, p.z); shared.uEye.value.copy(cam.position);
  loup.position.set(p.x, 0.62, p.z + 1.75);
  r.setScissorTest(true); r.setViewport(cx, cy, w, h); r.setScissor(cx, cy, w, h);
  r.render(scene, cam);
}
const shots = [];
const shot = (name, run) => shots.push({ name, run: () => { document.getElementById('ui').textContent = ''; document.getElementById('ui').style.cssText = ''; r.setScissorTest(false); r.clear(); run(); } });
const DOS = Math.PI;

shot('tour', () => {
  reset(); [0, -0.8, -Math.PI / 2, -2.4, DOS, 2.4].forEach((a, i) => cell(6, 2, i, { ang: a }));
  reset({ targetId: 1, inCombat: true }); [0, -0.8, -Math.PI / 2, -2.4, DOS, 2.4].forEach((a, i) => cell(6, 2, 6 + i, { ang: a }));
});
shot('visage', () => { reset(); cell(3, 1, 0, { dist: 2.6, y: 1.35, ang: 0.0, pitch: 0.03 }); cell(3, 1, 1, { dist: 2.6, y: 1.35, ang: -0.7, pitch: 0.05 }); reset({ targetId: 1 }); cell(3, 1, 2, { dist: 2.6, y: 1.35, ang: 0.5, pitch: 0.0 }); });
shot('attente', () => { reset(); let t = 0; [1.5, 2.9, 4.8, 8.8, 9.1, 9.5, 11, 17.4].forEach((k, i) => { play(k - t); t = k; cell(8, 2, i, { ang: 0.4 }); cell(8, 2, 8 + i, { ang: DOS, pitch: 0.3 }); }); });
shot('dos', () => { reset(); cell(3, 1, 0, { dist: 4.2, y: 0.9, ang: DOS, pitch: 0.2 }); cell(3, 1, 1, { dist: 4.2, y: 0.9, ang: 2.5, pitch: 0.25 }); reset({ targetId: 1 }); cell(3, 1, 2, { dist: 4.2, y: 0.9, ang: DOS, pitch: 0.25 }); });

function cycle(vx, vz, opt, ang, base, cols, rows, n = 8) {
  reset(opt); play(1.0, vx, vz);
  const v = Math.hypot(vx, vz), side = Math.abs(vx) / v, D = 0.72 + 0.235 * v - 0.32 * side, T = D / v / n;
  for (let i = 0; i < n; i++) { cell(cols, rows, base + i, { ang }); play(T, vx, vz); }
}
shot('course', () => { cycle(0, 5.4, {}, -Math.PI / 2, 0, 8, 3); cycle(0, 5.4, {}, DOS, 8, 8, 3); cycle(0, 5.4, { targetId: 1 }, -2.5, 16, 8, 3); });
shot('course-grand', () => { cycle(0, 5.4, {}, -Math.PI / 2, 0, 4, 2); });
shot('course-dos', () => { cycle(0, 5.4, {}, DOS, 0, 4, 2); });
shot('marche', () => { cycle(0, 1.8, {}, -Math.PI / 2, 0, 8, 3); cycle(5.4, 0, { targetId: 1 }, 0, 8, 8, 3); cycle(0, -4.3, { targetId: 1 }, -Math.PI / 2, 16, 8, 3); });

function coup(kind, variant, base, cols, rows, ang, run = 0) {
  const times = [0.0, 0.09, 0.15, kind === 'auto' ? 0.2 : 0.16, 0.25, 0.36, 0.5, 0.66];
  reset({ targetId: 1, inCombat: true }); if (run) play(0.5, 0, run);
  loup.visible = true;
  swing(kind, variant); let t = 0;
  times.forEach((k, i) => { const n = Math.round((k - t) / DT); if (n > 0) play(n * DT, 0, run); t += n * DT; cell(cols, rows, base + i, { ang, ahead: 0.45, dist: 6.2, pitch: 0.2 }); });
  loup.visible = false;
}
for (const [name, kind, v] of [['coup0', 'auto', 0], ['coup1', 'auto', 1], ['coup2', 'auto', 2], ['entaille', 'entaille', 0]]) {
  shot(name, () => { coup(kind, v, 0, 8, 3, -Math.PI / 2 + 0.25); coup(kind, v, 8, 8, 3, DOS); coup(kind, v, 16, 8, 3, 0.5); });
}
shot('tourbillon', () => {
  reset({ targetId: 1, inCombat: true });
  state.hero.whirl = { t: 0 };
  let t = 0;
  [0.03, 0.08, 0.13, 0.2, 0.28, 0.36, 0.44, 0.52, 1.5, 1.56, 1.62, 1.68, 1.74, 1.8, 1.86, 1.92, 2.6, 2.72, 2.84, 2.93, 3.0, 3.06, 3.14, 3.3].forEach((k, i) => { play(k - t, 0, i > 7 && i < 16 ? 3 : 0); t += Math.round((k - t) / DT) * DT; cell(8, 3, i, { ang: i < 16 ? DOS + 0.4 : 0.4, dist: 6.4, pitch: 0.32 }); });
});
shot('charge', () => {
  reset({ targetId: 1, inCombat: true });
  state.hero.charge = { t: 0, targetId: 1 };
  let i = 0; const ang = [-Math.PI / 2 + 0.2, DOS + 0.3];
  for (const a of ang) {
    reset({ targetId: 1, inCombat: true }); state.hero.charge = { t: 0 };
    const k = i;
    for (; i < k + 8; i++) { play(2 * DT, 0, 21); cell(8, 3, i, { ang: a, dist: 6.4, pitch: 0.2 }); }
  }
  // arrêt net, puis le coup part aussitôt
  play(0.2, 0, 21); state.hero.charge = null; hero.onEvent({ type: 'charge_end' }, state);
  for (; i < 24; i++) { play(3 * DT, 0, 0); if (i === 19) swing('auto', 0); cell(8, 3, i, { ang: ang[0], dist: 6.4, pitch: 0.2 }); }
});
for (let v = 0; v < 4; v++) shot(`detail${v}`, () => { reset({ targetId: 1, inCombat: true }); swing(v < 3 ? 'auto' : 'entaille', v % 3); for (let i = 0; i < 24; i++) { play(DT); cell(8, 3, i, { ang: -0.9, dist: 5, pitch: 0.2, y: 1 }); } });
shot('charge-grand', () => { reset({ targetId: 1, inCombat: true }); state.hero.charge = { t: 0 }; play(0.25, 0, 21); for (let i = 0; i < 8; i++) { play(2 * DT, 0, 21); cell(4, 2, i, { ang: i < 4 ? -Math.PI / 2 + 0.2 : DOS + 0.3, dist: 5.6 }); } });
shot('mort-grand', () => {
  reset({ targetId: 1, inCombat: true }); state.hero.alive = false; state.hero.targetId = null; state.hero.inCombat = false;
  let p = 0; [0.12, 0.42, 0.6, 0.72, 0.83, 0.95].forEach((k, i) => { play(k - p); p = k; cell(5, 2, i, { ang: -Math.PI / 2 - 0.4, dist: 5.6, pitch: 0.2, ahead: -0.5, y: 0.7 }); });
  play(2); cell(5, 2, 6, { ang: -Math.PI / 2, dist: 5.6, pitch: 0.12, ahead: -0.8, y: 0.4 }); cell(5, 2, 7, { ang: DOS, dist: 6, pitch: 0.4, ahead: -0.8, y: 0.3 }); cell(5, 2, 8, { ang: 0.7, dist: 5.6, pitch: 0.6, ahead: -0.7, y: 0.3 }); cell(5, 2, 9, { ang: Math.PI / 2 + 0.5, dist: 5.6, pitch: 0.3, ahead: -0.7, y: 0.3 });
});
shot('mort', () => {
  reset({ targetId: 1, inCombat: true }); state.hero.alive = false; state.hero.targetId = null; state.hero.inCombat = false; hero.onEvent({ type: 'hero_death' }, state);
  let t = 0;
  [0.05, 0.12, 0.25, 0.42, 0.55, 0.66, 0.76, 0.83, 0.95, 1.1, 1.6, 3].forEach((k, i) => { play(k - t); t += Math.round((k - t) / DT) * DT; cell(6, 4, i, { ang: -Math.PI / 2 - 0.3, dist: 7, pitch: 0.25, ahead: -0.5, y: 0.7 }); });
  cell(6, 4, 12, { ang: DOS, dist: 7, pitch: 0.45, ahead: -0.7, y: 0.4 }); cell(6, 4, 13, { ang: 0.6, dist: 7, pitch: 0.5, ahead: -0.7, y: 0.4 });
  Object.assign(state.hero, neuf(), { x: state.hero.x + 20 }); hero.onEvent({ type: 'hero_revive' }, state);
  [0.02, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95, 1.3].reduce((p, k, i) => { play(k - p); cell(6, 4, 14 + i, { ang: -0.6, dist: 6.2, pitch: 0.2 }); return k; }, 0);
});
shot('defense', () => {
  reset({ targetId: 1, inCombat: true }); hero.onEvent({ type: 'shield_start' }, state);
  let p = 0; [0.05, 0.1, 0.17, 0.27, 0.42, 0.6].forEach((k, i) => { play(k - p); p = k; cell(6, 3, i, { ang: -0.9 }); });
  reset({ targetId: 1, inCombat: true }); hero.onEvent({ type: 'hit', target: 'hero', amount: 8 }, state);
  p = 0; [0.017, 0.05, 0.1, 0.17, 0.25, 0.4].forEach((k, i) => { play(k - p); p = k; cell(6, 3, 6 + i, { ang: -0.9 }); });
  reset(); Object.assign(state.hero, { targetId: 1, inCombat: true }); hero.onEvent({ type: 'combat', on: true }, state);
  p = 0; [0.017, 0.06, 0.1, 0.14, 0.2, 0.3].forEach((k, i) => { play(k - p); p = k; cell(6, 3, 12 + i, { ang: DOS + 0.5 }); });
});
/** Vraie taille dans le jeu : caméra derrière, inclinée de 22°. */
shot('jeu', () => {
  const g = { ang: DOS, pitch: (22 * Math.PI) / 180, dist: 6.6, fov: 50, y: 1.35 };
  reset(); play(0.8, 0, 5.4); cell(2, 1, 0, g);
  reset({ targetId: 1, inCombat: true }); loup.visible = true; cell(2, 1, 1, g); loup.visible = false;
});
shot('mesures', () => {
  const lignes = [], ui = document.getElementById('ui');
  const mesure = (nom, voir) => { hero.group.visible = voir; r.info.autoReset = false; r.info.reset(); cell(1, 1, 0); const o = [r.info.render.calls, r.info.render.triangles]; r.info.autoReset = true; lignes.push(`${nom} : ${o[0]} appels, ${o[1]} triangles`); return o; };
  reset(); const a = mesure('sans le soldat', false), b = mesure('avec le soldat (ombre comprise)', true);
  const g = hero.rig.mesh.geometry;
  lignes.push(`soldat seul : ${b[0] - a[0]} appels, ${b[1] - a[1]} triangles`, `modèle : ${g.index.count / 3} triangles, ${g.attributes.position.count} sommets, ${hero.rig.mesh.skeleton.bones.length} os`);
  ui.style.cssText = 'position:fixed;left:20px;top:20px;font:18px monospace;color:#fff;background:#0009;padding:12px;white-space:pre';
  ui.textContent = lignes.join('\n');
});
const only = window.__only;
window.__shots = only ? shots.filter((s) => only.split(',').includes(s.name)) : shots;
