// Banc d'essai des effets : soldat et loups simplifiés, vraies règles du jeu, planches de plusieurs instants.
import * as THREE from 'three';
import { buildRig } from '../src/render/rig.js';
import { createFx } from '../src/render/fx.js';
import { createCameraRig } from '../src/render/camera.js';
import { sceneryMaterial, shared } from '../src/render/materials.js';
import { createGame, createMap, update, selectTarget, castSpell } from '../src/core/index.js';
import inter from '../assets/fonts/inter-latin.woff2';

const st = document.createElement('style');
st.textContent = `@font-face{font-family:Inter;src:url(${inter});font-weight:100 900}#ui{position:fixed;inset:0;overflow:hidden}.case{position:absolute;overflow:hidden}
.case>em{position:absolute;left:6px;top:4px;font:600 12px Inter;color:#fff;text-shadow:0 1px 2px #000;z-index:2}`;
document.head.append(st);
await_font();
function await_font() { document.fonts.load('800 30px Inter'); }

// Moteur de rendu : le nôtre par défaut, ou celui de la vraie scène (effets-reel.js)
export const R = { renderer: null, render: null };
function engine() {
  if (R.renderer) return R.renderer;
  const r = (R.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }));
  r.setPixelRatio(devicePixelRatio);
  r.setSize(innerWidth, innerHeight, false);
  r.info.autoReset = false;
  R.render = (scene, camera) => { r.info.reset(); r.render(scene, camera); };
  return r;
}

const WORLD = createMap(7);
const FREE = { ...WORLD, forNear: () => {}, trees: [], rocks: [], stumps: [] };
const white = (g) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };

function fakeHero() {
  const rig = buildRig(
    [{ name: 'corps', pos: [0, 0.9, 0] }, { name: 'bras', parent: 'corps', pos: [-0.3, 0.3, 0] }, { name: 'epee', parent: 'bras', pos: [0, -0.5, 0.05] }],
    [{ geo: new THREE.CapsuleGeometry(0.26, 0.35, 6, 14), bone: 'corps', color: 0xa83a2a },
      { geo: new THREE.SphereGeometry(0.27, 16, 12), bone: 'corps', pos: [0, 0.6, 0], color: 0xb9c2c8 },
      { geo: new THREE.CapsuleGeometry(0.11, 0.5, 4, 8), bone: 'corps', pos: [0.14, -0.55, 0], color: 0x5a3f2a },
      { geo: new THREE.CapsuleGeometry(0.11, 0.5, 4, 8), bone: 'corps', pos: [-0.14, -0.55, 0], color: 0x5a3f2a },
      { geo: new THREE.CylinderGeometry(0.36, 0.36, 0.07, 20), bone: 'corps', pos: [0.4, 0.1, 0.18], rot: [1.4, 0, -0.5], color: 0xc2452f },
      { geo: new THREE.CapsuleGeometry(0.09, 0.4, 4, 8), bone: 'bras', pos: [0, -0.25, 0], color: 0xa83a2a },
      { geo: new THREE.BoxGeometry(0.09, 0.02, 1.0), bone: 'epee', pos: [0, 0, 0.6], color: 0xe8eef2, flat: true }], { outline: 0.022 });
  const B = rig.bones;
  let whirlT = 0;
  return {
    group: rig.group, rig,
    update(dt, state) {
      const h = state.hero, b = h.blow;
      rig.group.position.set(h.x, state.map.height(h.x, h.z), h.z);
      rig.group.rotation.y = h.yaw;
      B.corps.rotation.set(0, 0, 0); B.bras.rotation.set(-0.7, 0, -0.25); B.epee.rotation.set(-0.5, 0, 0);
      if (b) {
        const k = b.t < b.hitAt - 0.08 ? 0 : Math.min(1, (b.t - b.hitAt + 0.08) / 0.17), e = 1 - (1 - k) * (1 - k);
        const w = Math.min(1, b.t / 0.08);
        if (b.variant === 0) { B.corps.rotation.y = w * 0.9 - e * 2.0; B.bras.rotation.set(-1.45, -1.3 * w + e * 2.9, 0); B.epee.rotation.set(0, 0, 0); }
        else if (b.variant === 1) { B.corps.rotation.y = -w * 0.5 + e * 1.1; B.bras.rotation.set(-2.9 * w + e * 2.3, 0.5, -0.5 + e * 0.9); B.epee.rotation.set(-0.3 + e * 0.5, 0, 0); }
        else { B.corps.rotation.y = w * 0.5 - e * 1.4; B.bras.rotation.set(-2.5 * w + e * 1.7, -0.8 + e * 1.6, 0); B.epee.rotation.set(0, 0, 0); }
      }
      if (h.whirl) { whirlT += dt; B.corps.rotation.y = -whirlT * 15; B.bras.rotation.set(-1.4, 0, -1.4); B.epee.rotation.set(0, 0, 0); } else whirlT = 0;
      if (h.charge) { B.corps.rotation.x = 0.35; }
      if (!h.alive) { B.corps.rotation.x = -1.4; }
      rig.group.updateMatrixWorld(true);
    },
    onEvent() {},
    swordTip(o) { return o.set(0, 0, 1.1).applyMatrix4(B.epee.matrixWorld); },
    swordBase(o) { return o.set(0, 0, 0.1).applyMatrix4(B.epee.matrixWorld); },
  };
}

function fakeWolf(size) {
  const G = 0x6d7683;
  const rig = buildRig(
    [{ name: 'corps', pos: [0, 0.68, 0] }, { name: 'tete', parent: 'corps', pos: [0, 0.22, 0.55] }],
    [{ geo: new THREE.CapsuleGeometry(0.23, 0.75, 6, 12), bone: 'corps', rot: [Math.PI / 2, 0, 0], color: (x, y) => (y < -0.05 ? 0xb9b6ae : G) },
      { geo: new THREE.SphereGeometry(0.2, 12, 10), bone: 'tete', color: G }, { geo: new THREE.ConeGeometry(0.11, 0.32, 8), bone: 'tete', pos: [0, -0.04, 0.22], rot: [Math.PI / 2, 0, 0], color: 0x9aa0a6 },
      ...[[-0.13, 0.35], [0.13, 0.35], [-0.13, -0.38], [0.13, -0.38]].map(([x, z]) => ({ geo: new THREE.CapsuleGeometry(0.065, 0.45, 4, 8), bone: 'corps', pos: [x, -0.4, z], color: G })),
      ...[-0.1, 0.1].map((x) => ({ geo: new THREE.ConeGeometry(0.06, 0.16, 6), bone: 'tete', pos: [x, 0.2, -0.02], color: G })),
      { geo: new THREE.ConeGeometry(0.09, 0.6, 8), bone: 'corps', pos: [0, 0.05, -0.8], rot: [-1.9, 0, 0], color: G }], { outline: 0.02 });
  rig.group.scale.setScalar(size);
  return {
    group: rig.group, rig,
    update(dt, w, state) {
      rig.group.position.set(w.x, state.map.height(w.x, w.z), w.z);
      rig.group.rotation.set(0, w.yaw, w.mode === 'dead' ? Math.min(1, w.deadT / 0.4) * 1.4 : 0);
      const b = w.bite; rig.bones.tete.position.z = 0.55 + (b ? Math.sin(Math.min(1, b.t / b.dur) * Math.PI) * 0.35 : 0);
      rig.setFlash(w.hurtT < 0.1 ? 0.6 : 0);
      rig.setDissolve(w.mode === 'dead' ? Math.max(0, (w.deadT - 6) / 1) : 0);
      rig.group.updateMatrixWorld(true);
    },
    onEvent() {},
    headPosition(o) { return o.setFromMatrixPosition(rig.bones.tete.matrixWorld); },
  };
}

/** Un petit monde complet, avancé à pas fixe. `make` : pour brancher les vrais modèles. */
export function createWorld({ wolves = [], dark = false, quality = 'belle', aspect = 844 / 390, w = 844, h = 390, passive = false, hero = {}, make = {}, scene: custom } = {}) {
  const scene = custom?.scene || new THREE.Scene();
  if (!custom) {
    const sky = dark ? 0x1d3a3c : 0x9cc4b0;
    scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 14, 44);
    scene.add(new THREE.HemisphereLight(dark ? 0x6f9fb5 : 0xcfe8ff, dark ? 0x1f2f2a : 0x5a6b3a, dark ? 1.1 : 1.5));
    const sun = new THREE.DirectionalLight(dark ? 0x8fc0d8 : 0xffe0b0, dark ? 0.9 : 2.2); sun.position.set(4, 8, 5); scene.add(sun);
    const g = new THREE.PlaneGeometry(90, 90, 90, 90).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, WORLD.height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(white(g), sceneryMaterial({ fade: false, color: dark ? 0x24483a : 0x6f9a4a })));
  }
  const state = createGame({ seed: 3, map: custom?.map || FREE });
  if (!custom?.map || wolves.length) {
    state.wolves = state.wolves.slice(0, wolves.length);
    state.wolves.forEach((o, i) => {
      const q = wolves[i];
      Object.assign(o, { x: q.x, z: q.z, homeX: q.x, homeZ: q.z, camp: 0, mode: q.mode || 'chase', modeT: q.mode ? 1e9 : 0, yaw: q.yaw ?? Math.PI, size: 1, biteCd: q.biteCd ?? (passive ? 1e9 : 0.3) });
      o.maxHp = 140; o.hp = q.hp ?? 140;
    });
  }
  Object.assign(state.hero, hero);
  const camera = custom?.camera || new THREE.PerspectiveCamera(50, aspect, 0.1, 200);
  camera.aspect = aspect; camera.updateProjectionMatrix();
  const cam = createCameraRig(camera, state.map);
  const overlay = document.createElement('div');
  overlay.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;visibility:hidden`;
  document.getElementById('ui').append(overlay);
  const H = (make.hero || fakeHero)(), W = new Map();
  scene.add(H.group);
  for (const o of state.wolves) { const m = (make.wolf || ((q) => fakeWolf(q.size)))(o); W.set(o.id, m); scene.add(m.group); }
  const refs = { hero: H, wolf: (id) => W.get(id) || null };
  const fx = createFx(scene, { map: state.map, quality, overlay });
  cam.snap(state);
  const world = {
    state, scene, camera, cam, fx, refs, overlay, W, size: [w, h], joy: { x: 0, y: 0 }, log: [],
    act(events) { for (const e of events) { world.log.push(e.type); H.onEvent(e, state); if (e.id || e.target) W.get(e.id ?? e.target)?.onEvent?.(e); fx.onEvent(e, state, refs); } },
    step(dt) {
      const dir = cam.toWorld(world.joy.x, world.joy.y, {});
      world.act(update(state, dir, dt));
      H.update(dt, state);
      for (const o of state.wolves) W.get(o.id).update(dt, o, state);
      cam.update(dt, state, world.joy, {});
      custom?.after?.(dt, state, world);
      fx.update(dt, state, refs, camera);
      shared.uTime.value += dt; shared.uHero.value.set(state.hero.x, state.map.height(state.hero.x, state.hero.z) + 1, state.hero.z);
    },
    run(sec, dt = 1 / 60) { for (let i = 0; i < Math.round(sec / dt); i++) world.step(dt); return world; },
    /** Avance jusqu'à ce qu'un événement arrive. */
    until(type, max = 10, dt = 1 / 60) { world.log.length = 0; for (let t = 0; t < max; t += dt) { world.step(dt); if (world.log.includes(type)) return world; } throw new Error(`${type} jamais arrivé`); },
    cast: (s) => { const r = castSpell(state, s); if (!r.ok) throw new Error(`${s} : ${r.reason}`); },
    target: (id) => selectTarget(state, id),
    dispose() { fx.dispose(); overlay.remove(); if (custom) { scene.remove(H.group); for (const m of W.values()) scene.remove(m.group); } },
  };
  return world;
}

/** Dessine le monde dans une case de la planche, avec une copie figée des chiffres et des barres. */
export const stats = { calls: 0, tris: 0 };
export function drawCell(world, x, y, label = '', { zoom = 1, cx = 0.5, cy = 0.5 } = {}) {
  const [w, h] = world.size, H = innerHeight, renderer = engine();
  renderer.setScissorTest(true);
  shared.uEye.value.copy(world.camera.position);
  renderer.setViewport(x, H - y - h, w, h);
  renderer.setScissor(x, H - y - h, w, h);
  if (zoom !== 1) world.camera.setViewOffset(w, h, w * cx - w / zoom / 2, h * cy - h / zoom / 2, w / zoom, h / zoom);
  R.render(world.scene, world.camera);
  if (zoom !== 1) world.camera.clearViewOffset();
  const box = document.createElement('div');
  box.className = 'case';
  box.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const copy = world.overlay.cloneNode(true);
  copy.style.visibility = 'visible';
  if (zoom !== 1) { copy.style.transformOrigin = '0 0'; copy.style.transform = `translate(${-(w * cx - w / zoom / 2) * zoom}px,${-(h * cy - h / zoom / 2) * zoom}px) scale(${zoom})`; }
  box.append(copy);
  if (label) { const e = document.createElement('em'); e.textContent = label; box.append(e); }
  document.getElementById('ui').append(box);
  const fxCalls = world.scene.children.filter((o) => o.isMesh && o.visible && o.renderOrder >= 9 && o.renderOrder <= 16).length;
  stats.calls = Math.max(stats.calls, fxCalls);
  return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, fxCalls };
}
export function clearSheet() {
  const renderer = engine();
  document.querySelectorAll('.case').forEach((e) => e.remove());
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setScissor(0, 0, innerWidth, innerHeight);
  renderer.setClearColor(0x15181c); renderer.clear();
}
