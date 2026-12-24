// Style C « Médiéval » : planche de face, planche de dos, portraits, et le personnage dans le vrai jeu.
import * as THREE from 'three';
import { remplir } from '../proto/c/banque.js';
import banque from '../proto/c/banque.json';
import { createPerso, POSES } from '../proto/c/perso.js';
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';
import { createWolf } from '../src/render/wolf.js';
import { createCameraRig } from '../src/render/camera.js';
import { shared } from '../src/render/materials.js';
import { createGame, update } from '../src/core/index.js';

remplir(banque);
const canvas = document.getElementById('c'), t0 = performance.now();
const GENS = {
  homme1: { genre: 'homme', visage: 'franc', peau: 'clair', cheveux: 'courts', couleurCheveux: 'chatain', barbe: 'courte', couleurYeux: 'bleu', tenue: 'depart', expression: { sourire: 0.35, sourcils: 0.2 } },
  femme1: { genre: 'femme', visage: 'large', peau: 'brun', cheveux: 'crepus', couleurCheveux: 'noir', couleurYeux: 'brun', tenue: 'cuir', expression: { sourire: 0.4, sourcils: 0.2 } },
  homme2: { genre: 'homme', visage: 'rude', peau: 'dore', cheveux: 'courts', couleurCheveux: 'gris', barbe: 'longue', couleurYeux: 'brun', tenue: 'plaques', casque: 'bras', expression: { sourire: 0.1, sourcils: -0.25 } },
  femme2: { genre: 'femme', visage: 'doux', peau: 'clair', cheveux: 'longs', couleurCheveux: 'roux', couleurYeux: 'vert', detail: 'taches', tenue: 'linge', expression: { sourire: 0.4, sourcils: 0.3 } },
};

/** Studio : la lumière exacte du jeu, un fond sombre et doux. */
let studio = null;
function creerStudio() {
  const stage = createStage(canvas, { quality: 'belle', renderer: { preserveDrawingBuffer: true } }), { scene, sun, renderer } = stage;
  scene.getObjectByName('ciel').visible = false; scene.fog = null;
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'), d = g.createRadialGradient(256, 235, 30, 256, 256, 380);
  d.addColorStop(0, '#5a605e'); d.addColorStop(0.45, '#3c4241'); d.addColorStop(1, '#1b1f20'); g.fillStyle = d; g.fillRect(0, 0, 512, 512);
  const fond = new THREE.CanvasTexture(c); fond.colorSpace = THREE.SRGBColorSpace; scene.background = fond;
  // le sol ne montre que les ombres : le fond reste uni
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x07090a, opacity: 0.38 })); sol.receiveShadow = true; scene.add(sol);
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.008; sun.shadow.bias = -0.0005;
  return { stage, scene, sun, renderer, gens: {}, sol };
}
function lumiere(l, y, dir) {
  const { sun } = studio; Object.assign(sun.shadow.camera, { left: -l, right: l, top: l, bottom: -l }); sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(0, y, 0); sun.position.set(...dir).multiplyScalar(8).add(sun.target.position); sun.target.updateMatrixWorld();
}
function quelquun(cle, o) { studio ??= creerStudio(); const k = cle; if (!studio.gens[k]) { const t = performance.now(), p = studio.gens[k] = createPerso(o); studio.scene.add(p.group); console.log(`${k} : ${p.triangles} triangles, ${Math.round(performance.now() - t)} ms ${JSON.stringify(p.detailTri)}`); } return studio.gens[k]; }
const seuls = (...c) => { for (const k in studio.gens) studio.gens[k].group.visible = c.includes(k); };

const PLACES = [['homme1', -1.45, 0.5, 'epaule'], ['femme1', -0.5, 0.42, 'fiere'], ['homme2', 0.56, 0.2, 'casque'], ['femme2', 1.5, -0.45, 'repos']];
function planche(dos) {
  studio ??= creerStudio(); const { renderer: r, scene } = studio, W = innerWidth, H = innerHeight;
  for (const [k, x, cap, pose] of PLACES) { const p = quelquun(k, GENS[k]); p.group.position.set(x, 0, 0); p.group.rotation.y = dos ? Math.PI + cap * 0.75 : cap; p.poser(pose); }
  seuls(...PLACES.map((p) => p[0])); lumiere(2.9, 0.9, [0.62, 0.9, 0.95]);
  const cam = new THREE.PerspectiveCamera(18.6, W / H, 0.1, 60); cam.position.set(0, 1.28, 7.35); cam.lookAt(0, 0.905, 0);
  shared.uEye.value.copy(cam.position); r.setScissorTest(false); r.setViewport(0, 0, W, H); r.render(scene, cam);
}

const P0 = POSES.portrait, portrait = (o) => ({ ...P0, ...o });
const FACES = [
  { cle: 'homme1', ang: 0.42, tete: [0.0, 0.1, 0.02], torse: [0, -0.12, 0], regard: [0.0012, 0] },
  { cle: 'femme1', ang: -0.38, tete: [-0.05, -0.12, -0.05], torse: [0, 0.14, 0], regard: [-0.001, 0.0004] },
  { cle: 'homme2', ang: 0.5, tete: [0.05, 0.05, 0.0], torse: [0, -0.05, 0], regard: [-0.0022, 0.0008] },
  { cle: 'femme2', ang: -0.45, tete: [0.02, -0.08, 0.07], torse: [0, 0.1, 0], regard: [0.001, 0.0002] },
  { cle: 'homme3', o: { genre: 'homme', visage: 'large', peau: 'ebene', cheveux: 'rase', couleurCheveux: 'noir', barbe: 'courte', couleurYeux: 'brun', tenue: 'cuir', expression: { sourire: 0.8, sourcils: 0.5 } }, ang: 0.4, tete: [-0.03, 0.06, -0.04], torse: [0, -0.1, 0], regard: [-0.0012, 0] },
  { cle: 'femme3', o: { genre: 'femme', visage: 'rude', peau: 'dore', cheveux: 'tresses', couleurCheveux: 'blond', couleurYeux: 'noisette', tenue: 'plaques', expression: { sourire: -0.35, sourcils: -0.5 } }, ang: -0.42, tete: [0.04, -0.06, 0.02], torse: [0, 0.1, 0], regard: [0.0016, 0.0006] },
];
function visages() {
  studio ??= creerStudio(); const { renderer: r, scene, sol } = studio, W = innerWidth, H = innerHeight, w = W / 3, h = H / 2; sol.visible = false; r.setScissorTest(true);
  FACES.forEach((f, i) => {
    const o = f.o || { ...GENS[f.cle], expression: f.cle === 'femme2' ? { sourire: 0.4, sourcils: 0.3 } : f.cle === 'homme2' ? { sourire: 0.1, sourcils: -0.25 } : { sourire: 0.35, sourcils: 0.2 } }, p = quelquun(`v-${f.cle}`, { ...o, casque: false });
    p.group.position.set(0, 0, 0); p.group.rotation.y = f.ang; p.poser(portrait({ tete: f.tete, torse: f.torse, dos: [0, 0, 0] })); p.regard(...f.regard); seuls(`v-${f.cle}`);
    const y = o.genre === 'homme' ? 1.655 : 1.56, d = 2.15, cam = new THREE.PerspectiveCamera(13.6, w / h, 0.1, 30); cam.position.set(0, y + 0.03, d); cam.lookAt(0, y - 0.015, 0); lumiere(0.75, y - 0.1, [f.ang > 0 ? 0.75 : -0.75, 0.72, 0.95]);
    const cx = (i % 3) * w, cy = H - (Math.floor(i / 3) + 1) * h; shared.uEye.value.copy(cam.position); r.setViewport(cx, cy, w, h); r.setScissor(cx, cy, w, h); r.render(scene, cam);
  });
  r.setScissorTest(false); sol.visible = true;
}

/** Dans le jeu : la vraie forêt, la vraie caméra dans le dos, un loup en face. */
let jeu = null;
function creerJeu() {
  if (studio) { studio.stage.dispose?.(); studio = null; }
  const DT = 1 / 60, state = createGame({ seed: 7 }), map = state.map, stage = createStage(canvas, { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
  const foret = createForest(map, { quality: 'belle' }); stage.scene.add(foret.group);
  const perso = createPerso({ genre: 'homme', visage: 'franc', peau: 'clair', cheveux: 'queue', couleurCheveux: 'chatain', barbe: 'courte', tenue: 'cuir', contour: 0.0068 }); stage.scene.add(perso.group);
  const loups = state.wolves.map((w) => { const l = createWolf(w); stage.scene.add(l.group); return l; }), cam = createCameraRig(stage.camera, map);
  return (jeu = { DT, state, map, stage, foret, perso, loups, cam });
}
function dansLeJeu() {
  const { DT, state, map, stage, foret, perso, loups, cam } = jeu || creerJeu(), portrait = innerWidth < innerHeight; cam.snap(state);
  const pas = (i) => { update(state, i, DT); loups.forEach((l, k) => { l.group.visible = Math.hypot(state.wolves[k].x - state.hero.x, state.wolves[k].z - state.hero.z) < 45; l.update(DT, state.wolves[k], state); }); cam.update(DT, state); };
  const vers = () => { const h = state.hero, w = face().w; return Math.atan2(w.x - h.x, w.z - h.z); };
  const face = () => state.wolves.reduce((a, w) => { const d = Math.hypot(w.x - state.hero.x, w.z - state.hero.z); return d < a.d ? { d, w } : a; }, { d: 1e9 });
  for (let i = 0; i < 1500 && face().d > 4.1; i++) { state.hero.yaw = vers(); pas({ avance: 1 }); }
  // arrêt sur image : le loup lui fait face, un peu sur le côté ; la caméra finit de se poser dans son dos
  const w = face().w, H = state.hero, cap = vers(); w.x = H.x + Math.sin(cap) * 3; w.z = H.z + Math.cos(cap) * 3; w.yaw = Math.atan2(H.x - w.x, H.z - w.z) - 0.25; w.mode = 'chase'; w.speed = 0; H.yaw = cap + (portrait ? 0.3 : 0.36); H.speed = 0; H.targetId = w.id;
  for (let i = 0; i < 90; i++) { loups.forEach((l, k) => l.update(DT, state.wolves[k], state)); cam.update(DT, state); }
  const h = state.hero, y = map.height(h.x, h.z), a = h.yaw;
  console.log(`loup à ${face().d.toFixed(2)} m, ${perso.triangles} triangles`);
  perso.group.position.set(h.x, y, h.z); perso.group.rotation.y = a; perso.poser({ ...POSES.garde, tete: [-0.04, -0.2, 0], torse: [0.09, -0.08, 0.01] });
  shared.uTime.value = state.time; shared.uHero.value.set(h.x, y + 1, h.z); shared.uEye.value.copy(stage.camera.position);
  stage.follow(h.x, y, h.z); foret.update(DT, h.x, h.z, stage.camera); stage.render();
}
const paysage = innerWidth === 1688, enHauteur = innerWidth === 780;
window.__shots = paysage ? [{ name: 'jeu-paysage', run: dansLeJeu }] : enHauteur ? [{ name: 'jeu', run: dansLeJeu }] : [{ name: 'planche', run: () => planche(false) }, { name: 'dos', run: () => planche(true) }, { name: 'visages', run: visages }];
console.log(`page prête en ${Math.round(performance.now() - t0)} ms`);
