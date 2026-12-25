// Vues de la forêt avec un faux soldat (capsule rouge brique) et une caméra comme dans le jeu.
import * as THREE from 'three';
import { createMap, collide } from '../src/core/map.js';
import { buildRig } from '../src/render/rig.js';
import { shared } from '../src/render/materials.js';
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';

const canvas = document.getElementById('c'), map = createMap('foret');
const stage = createStage(canvas, { quality: globalThis.__qualite || 'belle', renderer: { preserveDrawingBuffer: true } });
const t0 = performance.now();
const foret = createForest(map, { quality: stage.quality });
console.info('creation', Math.round(performance.now() - t0), 'ms');
stage.scene.add(foret.group);

// faux soldat : même matière et même contour que le vrai
const faux = buildRig([{ name: 'corps', pos: [0, 0, 0] }], [
  { geo: new THREE.CapsuleGeometry(0.36, 0.55, 6, 16), bone: 'corps', pos: [0, 0.86, 0], color: 0xb8432f },
  { geo: new THREE.SphereGeometry(0.33, 18, 14), bone: 'corps', pos: [0, 1.42, 0], color: (x, y) => (y > 1.45 ? 0xb9c2cc : 0xf0c39c) },
  { geo: new THREE.CapsuleGeometry(0.14, 0.2, 4, 10), bone: 'corps', pos: [0.17, 0.2, 0.02], color: 0x5a3b28 },
  { geo: new THREE.CapsuleGeometry(0.14, 0.2, 4, 10), bone: 'corps', pos: [-0.17, 0.2, 0.02], color: 0x5a3b28 },
], { outline: 0.022 });
stage.scene.add(faux.group);
const loup = buildRig([{ name: 'corps', pos: [0, 0, 0] }], [
  { geo: new THREE.CapsuleGeometry(0.26, 0.8, 6, 14), bone: 'corps', pos: [0, 0.68, 0], rot: [Math.PI / 2, 0, 0], color: (x, y) => (y < 0.6 ? 0xd8d6cf : 0x67707e) },
  { geo: new THREE.ConeGeometry(0.2, 0.55, 10), bone: 'corps', pos: [0, 0.95, 0.8], rot: [Math.PI / 2, 0, 0], color: 0x7b8492 },
  ...[[0.14, 0.4], [-0.14, 0.4], [0.14, -0.4], [-0.14, -0.4]].map(([x, z]) => ({ geo: new THREE.CapsuleGeometry(0.07, 0.4, 4, 8), bone: 'corps', pos: [x, 0.28, z], color: 0x4e5663 })),
], { outline: 0.02 });
stage.scene.add(loup.group);

const RAD = Math.PI / 180, regard = new THREE.Vector3();
/** Place le faux soldat et la caméra (mêmes réglages que src/render/camera.js), puis dessine. */
export function vue(v) {
  const { x, z } = collide(map, { x: v.x, z: v.z }, 0.45);
  return dessiner({ ...v, x, z });
}
function dessiner({ x, z, yaw = 0, pitch = 22, dist, fov, loupA, t = 12 }) {
  const portrait = stage.camera.aspect < 1, cam = stage.camera, y = map.height(x, z), a = yaw * RAD, p = pitch * RAD;
  const d = dist || (portrait ? 9 : 7.5), haut = 1.28, avant = portrait ? 2.6 : 1.7, fx = Math.sin(a), fz = Math.cos(a);
  cam.fov = fov || (portrait ? 62 : 43); cam.updateProjectionMatrix();
  const cx = x - fx * Math.cos(p) * d, cz = z - fz * Math.cos(p) * d;
  cam.position.set(cx, Math.max(y + haut + Math.sin(p) * d, map.height(cx, cz) + 0.4), cz);
  cam.lookAt(regard.set(x + fx * avant, y + haut, z + fz * avant));
  cam.updateMatrixWorld();
  faux.group.position.set(x, y, z); faux.group.rotation.y = a;
  loup.group.visible = !!loupA;
  if (loupA) { loup.group.position.set(loupA[0], map.height(...loupA), loupA[1]); loup.group.rotation.y = Math.atan2(x - loupA[0], z - loupA[1]); }
  shared.uTime.value = t; shared.uHero.value.set(x, y + 1, z);
  stage.follow(x, y, z);
  foret.update(1 / 60, x, z, cam);
  stage.render();
  const i = stage.renderer.info.render;
  return { appels: i.calls, triangles: i.triangles };
}
export const VUES = {
  'depart': { x: 0, z: 0, yaw: 0, loupA: [2.2, 6] },
  'depart-dos-soleil': { x: 0, z: 0, yaw: 180 },
  'depart-soleil': { x: -1, z: 0, yaw: 68 },
  'sentier': { x: 2.2, z: 14, yaw: 12 },
  'sentier-ouest': { x: -12, z: 4.4, yaw: -72 },
  'bois': { x: -14, z: -8, yaw: 215 },
  'bois-2': { x: 30, z: 25, yaw: 40 },
  'loups-1': { x: 13, z: 36, yaw: 14, loupA: [15, 43] },
  'loups-2': { x: -33, z: -11, yaw: -70, loupA: [-39, -9] },
  'bord': { x: 63, z: 52, yaw: 50 },
  'bord-ouest': { x: -80, z: 3, yaw: -88 },
  'arbre-devant': null,
  'vers-le-haut': { x: 6, z: -8, yaw: 60, pitch: 4, dist: 5.5 },
  'vers-le-bas': { x: -20, z: 8.5, yaw: -65, pitch: 60 },
  'titre': { x: 0, z: 0, yaw: 205, pitch: 7, dist: 5.4, fov: 46 },
};
{ // un arbre juste devant la caméra
  const t = map.trees.find((q) => q.type === 'chene' && !q.edge && Math.hypot(q.x, q.z) < 35 && map.trailDistance(q.x, q.z) < 6);
  VUES['arbre-devant'] = { x: t.x, z: t.z + 4.4, yaw: 3 };
}
globalThis.partage = { shared };
globalThis.vue = vue;
globalThis.stage = stage; globalThis.foret = foret; globalThis.map_ = map;
const seules = globalThis.__seules;
window.__shots = Object.entries(VUES).filter(([n]) => !seules || seules.includes(n)).map(([name, v]) => ({ name, run: async () => { const r = vue(v); console.info(name, r.appels, r.triangles); } }));
