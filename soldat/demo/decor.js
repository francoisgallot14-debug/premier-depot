// Les trois mondes à la caméra du jeu, avec un personnage factice (1,8 m) pour l'échelle.
// Réglages posés par un petit fichier de démo avant l'import : globalThis.__theme, __qualite, __seules (noms des vues), __prefixe.
import * as THREE from 'three';
import { createMap, collide } from '../src/core/map.js';
import { buildRig } from '../src/render/rig.js';
import { shared } from '../src/render/materials.js';
import { createStage } from '../src/render/scene.js';
import { createCameraRig } from '../src/render/camera.js';
import { createDecor } from '../src/render/decor/index.js';

const theme = globalThis.__theme || 'foret', canvas = document.getElementById('c');
const map = createMap(theme), stage = createStage(canvas, { quality: globalThis.__qualite || 'belle', theme, renderer: { preserveDrawingBuffer: true } });
const t0 = performance.now(), decor = createDecor(map, { quality: stage.quality, theme, stage });
console.info(theme, 'construit en', Math.round(performance.now() - t0), 'ms');
stage.scene.add(decor.group);
const faux = buildRig([{ name: 'corps', pos: [0, 0, 0] }], [
  { geo: new THREE.CapsuleGeometry(0.30, 0.5, 6, 16), bone: 'corps', pos: [0, 0.98, 0], color: 0xb8432f },
  { geo: new THREE.SphereGeometry(0.2, 18, 14), bone: 'corps', pos: [0, 1.62, 0], color: (x, y) => (y > 1.64 ? 0x6b4a34 : 0xf0c39c) },
  { geo: new THREE.CapsuleGeometry(0.12, 0.42, 4, 10), bone: 'corps', pos: [0.15, 0.33, 0.02], color: 0x5a3b28 },
  { geo: new THREE.CapsuleGeometry(0.12, 0.42, 4, 10), bone: 'corps', pos: [-0.15, 0.33, 0.02], color: 0x5a3b28 },
], { outline: 0.018 });
stage.scene.add(faux.group);
for (const o of map.zone.objets) decor.poserObjet(`${o.objet}${o.x}`, o.objet, o.x, o.z);

const state = { hero: { x: 0, z: 0, yaw: 0, hp: 1, alive: true, speed: 0, inCombat: false, targetId: null }, wolves: [], kills: 0 };
const rig = createCameraRig(stage.camera, map, { reduced: true });
let temps = 12;
/** Regarde depuis (x, z) dans la direction `yaw` (degrés, 0 = +z) ou vers le point `vers`. leve : le joueur lève le regard (degrés). */
export function vue({ x, z, yaw = 0, vers, leve = 0, allumee = false, libre = false, t }) {
  const p = libre ? { x, z } : collide(map, { x, z }, 0.45), h = state.hero;
  h.x = p.x; h.z = p.z; h.yaw = vers ? Math.atan2(vers[0] - p.x, vers[1] - p.z) : yaw * Math.PI / 180;
  if ((decor.chaleur > 0.5) !== allumee) decor.setVeilleuse(allumee, false);
  if (t) temps = t;
  rig.snap(state);
  if (leve) { rig.drag(0, -leve * 3); rig.release(); }
  const y = map.height(h.x, h.z);
  faux.group.position.set(h.x, y, h.z); faux.group.rotation.y = h.yaw;
  shared.uHero.value.set(h.x, y + 1, h.z); shared.uCible.value.set(h.x, y + 1, h.z, 0);
  for (let k = 0; k < 40; k++) { temps += 1 / 30; shared.uTime.value = temps; rig.update(1 / 30, state); decor.update(1 / 30, h.x, h.z, stage.camera); }
  stage.follow(h.x, y, h.z); stage.render();
  const i = stage.renderer.info.render;
  return { appels: i.calls, triangles: i.triangles };
}
const V = map.zone.veilleuse, dist = (n, a) => ({ x: V.x + Math.sin(a) * n, z: V.z + Math.cos(a) * n, vers: [V.x, V.z] });
/** Les vues montrées, par monde. */
export const VUES = {
  foret: {
    refuge: { x: 1.5, z: -4.6, yaw: -14 },
    chemin: { x: -14, z: -23, vers: [-11.5, -32.7] },
    lieu: { x: 44, z: 47, vers: [52, 56] },
    veilleuse: { x: -13, z: -38, vers: [V.x, V.z], leve: 44 },
    'veilleuse-allumee': { x: -13, z: -38, vers: [V.x, V.z], leve: 44, allumee: true },
    'loin-allumee': { x: -14, z: -23, vers: [V.x, V.z], leve: 16, allumee: true },
    camp: { x: 61, z: -17, vers: [69, -21] }, reserve: { x: 34, z: -42, vers: [38, -50] }, cabane: { x: -62, z: 20, vers: [-68, 22] }, eau: { x: -10, z: 62, vers: [-18, 72] }, passage: { x: 3, z: 74, vers: [3, 84] }, soleil: { x: -1, z: 0, yaw: 68 }, coffre: { x: 9.4, z: -32.6, vers: [9.4, -36.6] },
  },
  marais: {
    refuge: { x: 1, z: -44, vers: [-6, -53] },
    chemin: { x: 2, z: -13, vers: [V.x, V.z], leve: 8 },
    lieu: { x: -54, z: -21, vers: [-62, -30] },
    veilleuse: { x: 2.8, z: 56.9, vers: [V.x, V.z], leve: 40 },
    'veilleuse-allumee': { x: 2.8, z: 56.9, vers: [V.x, V.z], leve: 40, allumee: true },
    'loin-allumee': { x: 2, z: -13, vers: [V.x, V.z], leve: 16, allumee: true },
    arbre: { x: -33, z: 1, vers: [-45, -3] }, champignons: { x: 3, z: 60, vers: [3, 70] }, epave: { x: 48, z: 42, vers: [57, 49] }, eau: { x: -27, z: -14, vers: [-38, -26] }, ponton: { x: 34, z: -49, vers: [42, -54] }, soleil: { x: 5, z: -36, yaw: 113 }, passage: { x: 72, z: 10, vers: [80, 16] },
  },
  cols: {
    refuge: { x: -49.5, z: 11.4, vers: [-60, 19] },
    chemin: { x: -30, z: 8, vers: [-9, 1], leve: 10 },
    lieu: { x: 32, z: -21, vers: [46, -29] },
    veilleuse: { x: 50.4, z: -14.6, vers: [V.x, V.z], leve: 44 },
    'veilleuse-allumee': { x: 50.4, z: -14.6, vers: [V.x, V.z], leve: 44, allumee: true },
    'loin-allumee': { x: 62, z: 22, vers: [V.x, V.z], leve: 22, allumee: true },
    lac: { x: -13, z: 53, vers: [-24, 66] }, tombes: { x: -14, z: -44, vers: [-15, -56] }, arche: { x: -20, z: 5, vers: [-9, 1] }, nid: { x: 50, z: 36, vers: [58, 44] }, montagne: { x: -20, z: -50, vers: [0, -52], leve: 20 }, soleil: { x: -40, z: 10, yaw: 57 }, combe: { x: -34, z: -60, vers: [-38, -70] },
  },
};
globalThis.vue = vue; globalThis.stage = stage; globalThis.decor = decor; globalThis.map_ = map; globalThis.VUES = VUES; globalThis.shared_ = shared; globalThis.faux = faux; globalThis.THREE_ = THREE;
const seules = globalThis.__seules, sens = innerWidth > innerHeight ? 'paysage' : 'portrait';
window.__shots = Object.entries(VUES[theme]).filter(([n]) => !seules || seules.includes(n)).map(([n, v]) => ({ name: `${theme}-${n}-${sens}`, run: async () => { const r = vue(v); console.info(n, r.appels, r.triangles); } }));
