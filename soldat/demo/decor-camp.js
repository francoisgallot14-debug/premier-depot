// Ce que l'histoire ajoute aux camps (src/render/decor/ouvrages.js), rangé dans la clairière du refuge, avec un personnage de 1,8 m pour l'échelle.
//   node scripts/shot.mjs demo/decor-camp.js --out <dossier> --size 844x390
// globalThis.__seules : noms des vues ; __planche : [[type, x, z, rot, s?], …], __objets : [[objet, x, z], …] et __vues à la place de celles d'ici.
import * as THREE from 'three';
import { createMap } from '../src/core/map.js';
import { buildRig } from '../src/render/rig.js';
import { shared } from '../src/render/materials.js';
import { createStage } from '../src/render/scene.js';
import { createDecor } from '../src/render/decor/index.js';

const PLANCHE = globalThis.__planche || [
  ['tas_buches', -8, 6, 0], ['tas_peaux', -5.5, 6, 0], ['sechoir', -2.8, 6, 0], ['feu_camp', 0, 6, 0], ['marmite', 0, 6, 0], ['chevalet', 2.8, 6, 0], ['tas_rondins', 6, 6, 0], ['piquet', 9, 6, 0],
  ['forge', -7, 1, 0], ['mannequin', -3.8, 1, 0], ['ratelier', -1.4, 1, 0], ['chandelles', 0.8, 1, 0], ['chapelet', 2.4, 1, 0], ['gamelle', 3.8, 1, 0], ['bouteilles', 5.4, 1, 0], ['relais', 7.6, 1, 0], ['relais', 9.4, 1, 0], ['relais_lanterne', 9.4, 1, 0], ['cloche', 11.4, 1, 0],
  ['tour_guet', -9.5, -6, 0], ['rempart', -4.5, -6, 0], ['rempart', -1.2, -6, 0], ['porte_rempart', 3, -6, 0], ['rempart_pierre', 7.2, -6, 0], ['rempart_pierre', 10.5, -6, 0],
  ['rempart', -4.5, -12, Math.PI], ['rempart', -1.2, -12, Math.PI], ['porte_rempart', 3, -12, Math.PI], ['rempart_pierre', 7.2, -12, Math.PI], ['rempart_pierre', 10.5, -12, Math.PI],
];
const canvas = document.getElementById('c'), base = createMap('foret'), props = PLANCHE.map(([type, x, z, rot, s = 1]) => ({ type, x, z, rot, s, r: 1 }));
const map = { ...base, props, trees: base.trees.filter((t) => Math.hypot(t.x, t.z) > 24), rocks: base.rocks.filter((t) => Math.hypot(t.x, t.z) > 24), height: () => 0, terrain: () => 0, eaux: [], zone: { ...base.zone, id: null, points: [], pnj: [], coffres: [] } };
const stage = createStage(canvas, { quality: 'belle', theme: 'foret', renderer: { preserveDrawingBuffer: true } }), decor = createDecor(map, { quality: 'belle', stage });
stage.scene.add(decor.group);
(globalThis.__objets || []).forEach(([objet, x, z], k) => decor.poserObjet(k, objet, x, z));
const faux = buildRig([{ name: 'corps', pos: [0, 0, 0] }], [
  { geo: new THREE.CapsuleGeometry(0.30, 1.0, 6, 16), bone: 'corps', pos: [0, 0.8, 0], color: 0xb8432f }, { geo: new THREE.SphereGeometry(0.2, 18, 14), bone: 'corps', pos: [0, 1.62, 0], color: 0xf0c39c },
], { outline: 0.018 });
stage.scene.add(faux.group);
/** Regarde (x, z) depuis `dist` m, `haut` degrés au-dessus, tourné de `yaw` degrés (0 = depuis +z). */
function vue({ x, z, y = 0.8, dist, haut = 30, yaw = 0, hx = x, hz = z + 2 }) {
  const a = haut * Math.PI / 180, b = yaw * Math.PI / 180, cam = stage.camera;
  cam.view = null; cam.fov = 40; cam.position.set(x + Math.sin(b) * Math.cos(a) * dist, y + Math.sin(a) * dist, z + Math.cos(b) * Math.cos(a) * dist); cam.lookAt(x, y, z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  faux.group.position.set(hx, 0, hz); shared.uHero.value.set(hx, 1, hz); shared.uCible.value.set(hx, 1, hz, 0); shared.uEye.value.copy(cam.position); shared.uTime.value = 12;
  for (let k = 0; k < 20; k++) decor.update(1 / 30, hx, hz, cam);
  stage.follow(hx, 0, hz); stage.render();
}
const VUES = {
  objets1: { x: -4, z: 6, dist: 10, haut: 32, hz: 8.2, hx: -1.4 }, objets2: { x: 5, z: 6, dist: 10, haut: 32, hz: 8.2, hx: 4 },
  objets3: { x: -4, z: 1, dist: 10, haut: 30, hz: 3.2, hx: -5 }, objets4: { x: 6, z: 1, dist: 10, haut: 30, hz: 3.2, hx: 4 },
  ouvrages1: { x: -6, z: -6, y: 3, dist: 16, haut: 20, hx: -6.5, hz: -3 }, ouvrages2: { x: 6, z: -6, y: 1.8, dist: 14, haut: 20, hx: 3, hz: -4 }, dos: { x: 4, z: -12, y: 1.8, dist: 16, haut: 32, hx: 3, hz: -10 },
  ciel1: { x: -3, z: 3.5, dist: 22, haut: 58, hx: 0, hz: 3.5 }, ciel2: { x: 7, z: 3.5, dist: 22, haut: 58, hx: 4.5, hz: 3.5 }, ciel3: { x: -5, z: -7, dist: 24, haut: 58, hx: -6, hz: -9 }, ciel4: { x: 5, z: -9, dist: 24, haut: 58, hx: 3, hz: -9 },
};
const seules = globalThis.__seules;
window.__shots = Object.entries(globalThis.__vues || VUES).filter(([n]) => !seules || seules.includes(n)).map(([name, v]) => ({ name, run: async () => vue(v) }));
