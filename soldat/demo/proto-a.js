// Race humaine, style « Conte » : planche de face, planche de dos, six portraits, et le personnage dans la vraie forêt.
// Pièces déjà sculptées : node proto/a/cuire.mjs (sinon elles sont sculptées sur place, en quelques minutes).
import * as THREE from 'three';
import { createGame, update, selectTarget } from '../src/core/index.js';
import { createWolf } from '../src/render/wolf.js';
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';
import { createCameraRig } from '../src/render/camera.js';
import { shared } from '../src/render/materials.js';
import { createPerso, chargerPieces } from '../proto/a/perso.js';
import cuites from '../proto/a/pieces.json';

const canvas = document.getElementById('c'), stage = createStage(canvas, { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
const { scene, renderer: r, camera: cam, sun } = stage, W = innerWidth, H = innerHeight;
const pret = chargerPieces(cuites);

// ───────── Studio ─────────
/** Fond doux : un halo clair derrière les personnages. */
function fondDoux(centre, bord) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'), d = g.createRadialGradient(256, 235, 20, 256, 256, 370);
  d.addColorStop(0, centre); d.addColorStop(1, bord); g.fillStyle = d; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let sol = null;
function studio() {
  if (sol) return;
  scene.fog = null; scene.background = fondDoux('#cbc8a9', '#77806a'); scene.getObjectByName('ciel').visible = false;
  Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 2.6, bottom: -2.6, near: 1, far: 16 }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.014; sun.shadow.bias = -0.0006; sun.shadow.radius = 2;
  sol = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.4, color: 0x141c22 })); sol.receiveShadow = true; sol.position.y = -SOCLE; scene.add(sol);
}
/** Socle de bois tourné, comme pour une figurine : simple décor de la planche. */
const SOCLE = 0.06;
function socle() {
  const profil = [[0, 0], [0.375, 0], [0.392, -0.006], [0.398, -0.018], [0.392, -0.026], [0.408, -0.034], [0.415, -0.046], [0.41, -SOCLE]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const g = new THREE.LatheGeometry(profil, 72), P = g.attributes.position, c = [], a = new THREE.Color(0x6b4a34), b = new THREE.Color(0x3c281d), k = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const h = P.getY(i), r = Math.hypot(P.getX(i), P.getZ(i)); k.copy(a).lerp(b, h < -0.02 && h > -0.03 ? 1 : 0.35 + 0.35 * Math.sin(r * 60)); c.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; m.castShadow = true; return m;
}
function cadrer({ x = 0, y = 0.8, z = 0, ang = 0, pitch = 0.06, dist = 9, fov = 14, soleil = 0.65, vue = [0, 0, W, H] }) {
  const [vx, vy, w, h] = vue;
  cam.fov = fov; cam.aspect = w / h; cam.updateProjectionMatrix();
  cam.position.set(x + Math.sin(ang) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(ang) * Math.cos(pitch) * dist); cam.lookAt(x, y, z); cam.updateMatrixWorld();
  const s = ang + soleil; sun.position.set(x + Math.sin(s) * 5, y + 5.4, z + Math.cos(s) * 5); sun.target.position.set(x, y, z); sun.target.updateMatrixWorld();
  shared.uEye.value.copy(cam.position); shared.uHero.value.set(x, y, z);
  r.setScissorTest(true); r.setViewport(vx, H - vy - h, w, h); r.setScissor(vx, H - vy - h, w, h); r.render(scene, cam);
}

// ───────── Les personnages ─────────
const QUATRE = [
  { genre: 'homme', visage: 'franc', cheveux: 'courte', couleurCheveux: 'brun', couleurYeux: 'bleu', tenue: { base: 'depart', tete: null }, pose: 'epaule', expression: { sourire: 0.8, gauche: [0.004, 0.05], droit: [0.001, 0] } },
  { genre: 'femme', visage: 'aigu', cheveux: 'queue', couleurCheveux: 'roux', peau: 'doree', couleurYeux: 'vert', tenue: 'cuir', pose: 'aguets', expression: { sourire: 0.35, coin: 0.25, gauche: [0.0, 0.08], droit: [0.003, 0.05] } },
  { genre: 'homme', visage: 'rond', cheveux: 'crepue', couleurCheveux: 'noir', peau: 'foncee', barbe: 'courte', couleurYeux: 'ambre', tenue: 'plaques', pose: 'plante', expression: { sourire: 0.6, joues: 0.4 } },
  { genre: 'femme', visage: 'franc', cheveux: 'tresses', couleurCheveux: 'noir', peau: 'brune', couleurYeux: 'brun', tenue: 'linge', mainG: 'poing', pose: 'fier', expression: { sourire: 0.9, coin: -0.15, joues: 0.3, gauche: [0.002, 0], droit: [0.006, 0.02] } },
];
const PORTRAITS = [
  { genre: 'homme', visage: 'franc', cheveux: 'courte', couleurCheveux: 'blond', peau: 'claire', couleurYeux: 'bleu', tenue: { base: 'depart', tete: null, epaules: null, dos: null, arme: null, bouclier: null }, ang: 0.42, expression: { sourire: 1, joues: 0.6, gauche: [0.006, 0.05], droit: [0.004, 0.02] } },
  { genre: 'femme', visage: 'aigu', cheveux: 'queue', couleurCheveux: 'roux', peau: 'doree', couleurYeux: 'vert', tenue: { base: 'cuir', tete: null, arme: null, bouclier: null }, ang: -0.5, expression: { sourire: 0.25, coin: 0.45, gauche: [-0.004, 0.16], droit: [0.007, 0.0] } },
  { genre: 'homme', visage: 'ancien', cheveux: 'rasee', couleurCheveux: 'gris', barbe: 'longue', peau: 'doree', couleurYeux: 'gris', tenue: { base: 'plaques', tete: null, arme: null, bouclier: null }, ang: 0.5, expression: { sourire: 0.2, gauche: [-0.003, 0.13], droit: [-0.003, 0.13] } },
  { genre: 'femme', visage: 'rond', cheveux: 'tresses', couleurCheveux: 'noir', peau: 'brune', couleurYeux: 'ambre', tenue: 'linge', ang: -0.38, expression: { sourire: 1.1, joues: 0.8, gauche: [0.007, 0], droit: [0.007, 0] } },
  { genre: 'homme', visage: 'rond', cheveux: 'crepue', couleurCheveux: 'noir', barbe: 'courte', peau: 'foncee', couleurYeux: 'brun', tenue: { base: 'cuir', tete: null, arme: null, bouclier: null, dos: null }, ang: 0.35, expression: { sourire: 0.8, joues: 0.6, gauche: [0.004, 0.03], droit: [0.009, 0.05] } },
  { genre: 'femme', visage: 'ancien', cheveux: 'libre', couleurCheveux: 'gris', peau: 'claire', couleurYeux: 'gris', tenue: { base: 'depart', tete: null, epaules: null, arme: null, bouclier: null }, ang: -0.45, expression: { sourire: 0.7, joues: 0.5, gauche: [0.003, -0.03], droit: [0.005, -0.02] } },
];

let ligne = null, ecran = null;
const vider = () => { for (const l of [ligne, ecran]) if (l) for (const p of l) p.group.visible = false; };
function rangee() {
  studio(); vider();
  if (!ligne) { ligne = QUATRE.map((q) => { const p = createPerso(q); scene.add(p.group); console.info(q.genre, q.tenue.base || q.tenue, p.triangles); return p; }); ligne.forEach((p, i) => { p.group.add(socle()); p.group.position.set((i - 1.5) * 1.03 + [0.03, 0.0, 0.03, 0.04][i], 0, 0); }); }
  for (const p of ligne) p.group.visible = true;
}
const planche = (dos) => async () => {
  await pret; rangee();
  ligne.forEach((p, i) => { p.group.rotation.y = (dos ? Math.PI : 0) + (dos ? [0.42, 0.5, -0.34, -0.42] : [0.5, 0.42, -0.3, -0.5])[i]; if (dos) p.group.position.x = (i - 1.5) * 1.0 + [0.03, 0.06, 0.02, 0][i]; });
  sol.visible = true;
  cadrer({ y: 0.8, dist: 8, fov: 17.9, pitch: 0.1, soleil: dos ? -0.7 : 0.75 });
};
async function visages() {
  await pret; studio(); vider(); sol.visible = false;
  ecran = ecran || PORTRAITS.map((q) => { const p = createPerso({ ...q, pose: { ...POSE_PORTRAIT, tete: [0.0, -q.ang * 0.45, q.ang * 0.1] }, trait: 0.0065 }); scene.add(p.group); console.info(q.visage, q.genre, p.triangles); return p; });
  const w = W / 3, h = H / 2;
  PORTRAITS.forEach((q, i) => { ecran.forEach((p, k) => { p.group.visible = k === i; }); const m = ecran[i].mesures; cadrer({ y: m.menton + 0.135, x: 0, dist: 3.4, fov: 13.1, pitch: 0.03, ang: q.ang, soleil: q.ang > 0 ? 0.75 : -0.75, vue: [(i % 3) * w, Math.floor(i / 3) * h, w, h] }); });
}
const POSE_PORTRAIT = { torse: [0, 0, 0], brasD: { bras: [0.05, 0, -0.16], avant: [-0.3, 0, 0] }, brasG: { bras: [0.05, 0, 0.16], avant: [-0.3, 0, 0] } };

// ───────── En jeu ─────────
async function jeu() {
  await pret;
  const DT = 1 / 60, state = createGame({ seed: 7 }), map = state.map, foret = createForest(map, { quality: 'belle' }); scene.add(foret.group);
  const loups = state.wolves.map((w) => { const l = createWolf(w); scene.add(l.group); return l; }), camera = createCameraRig(cam, map), h = state.hero;
  const p = createPerso({ ...QUATRE[1], pose: 'garde' }); scene.add(p.group);
  camera.snap(state);
  const pas = (avance) => {
    const proche = state.wolves.filter((w) => w.mode !== 'dead').sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
    h.yaw = Math.atan2(proche.x - h.x, proche.z - h.z) + (globalThis.ECART ?? -0.24);   // le loup un peu sur la gauche, pour bien le voir
    const ev = update(state, { avance: avance ? 1 : 0, cote: 0, tourne: 0 }, DT);
    for (const e of ev) for (const l of loups) l.onEvent(e);
    loups.forEach((l, i) => { const w = state.wolves[i]; l.group.visible = Math.hypot(w.x - h.x, w.z - h.z) < 45; l.update(DT, w, state); });
    camera.update(DT, state);
    return [Math.hypot(proche.x - h.x, proche.z - h.z), proche];
  };
  let d = 99, w = null;
  for (let i = 0; i < 2400 && d > (w && w.mode === 'chase' ? 2.6 : 0); i++) { [d, w] = pas(d > (globalThis.ARRET ?? 4.6)); if (w.mode === 'chase' && !h.targetId) selectTarget(state, w.id); }
  h.hp = h.maxHp ?? h.hp; for (let i = 0; i < 4; i++) pas(false); for (let i = 0; i < 90; i++) camera.update(DT, state);
  const y = map.height(h.x, h.z);
  p.group.position.set(h.x, y, h.z); p.group.rotation.y = h.yaw;
  shared.uTime.value = state.time; shared.uHero.value.set(h.x, y + 1, h.z); shared.uEye.value.copy(cam.position);
  stage.follow(h.x, y, h.z); foret.update(DT, h.x, h.z, cam); stage.render();
  console.info('jeu', d.toFixed(1), w.mode, p.triangles);
}

// un écran large : planches ; en proportions de téléphone : la scène de jeu
const mode = globalThis.VUE || (W / H > 1.9 || W < H ? 'jeu' : 'studio');
window.__shots = mode === 'jeu' ? [{ name: W < H ? 'jeu' : 'jeu-paysage', run: jeu }]
  : [{ name: 'planche', run: planche(false) }, { name: 'dos', run: planche(true) }, { name: 'visages', run: visages }];
