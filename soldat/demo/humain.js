// Le personnage humain : planches de présentation, carrures, et mise en situation dans la vraie forêt.
//   planches (1800×1100) : node scripts/shot.mjs demo/humain.js --out test-output/chantier/socle/planches --size 1800x1100
//   en jeu, téléphone     : --size 390x844 --dpr 2   puis   --size 844x390 --dpr 2
import * as THREE from 'three';
import { chargeRace, createCorps } from '../src/render/races/index.js';
import { equipementDe } from '../src/render/races/garde-robe.js';
import { appliquer } from '../src/render/races/poses.js';
import { createStage } from '../src/render/scene.js';
import { shared } from '../src/render/materials.js';
import { createGame, update, selectTarget } from '../src/core/index.js';
import { createWolf } from '../src/render/wolf.js';
import { createForest } from '../src/render/forest.js';
import { createCameraRig } from '../src/render/camera.js';

const canvas = document.getElementById('c'), stage = createStage(canvas, { quality: 'belle', renderer: { preserveDrawingBuffer: true } }), { scene, renderer, sun } = stage;
const format = innerWidth / innerHeight;

// ───────── Studio : la lumière du jeu sur un fond sombre et doux ─────────
function studio() {
  scene.fog = null; scene.getObjectByName('ciel').visible = false;
  const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  scene.background = toile(256, 256, (x) => { const g = x.createRadialGradient(128, 96, 10, 128, 120, 190); g.addColorStop(0, '#566166'); g.addColorStop(0.55, '#3c464b'); g.addColorStop(1, '#23292d'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  const sol = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x0c1216, opacity: 0.5 })); sol.receiveShadow = true;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: toile(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 6, 128, 128, 126); g.addColorStop(0, 'rgba(120,134,136,.42)'); g.addColorStop(1, 'rgba(120,134,136,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }) }));
  halo.position.y = -0.004; halo.renderOrder = -1; scene.add(halo, sol);
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.2, bottom: -2.2 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.012; sun.shadow.bias = -0.0005;
  sun.target.position.set(0, 1, 0); sun.target.updateMatrixWorld();
  sun.position.set(0.5, 0.92, 0.62).normalize().multiplyScalar(30).add(sun.target.position);
  const cam = new THREE.PerspectiveCamera(16, 1, 0.5, 60);
  const cadre = (x, y, w, h, but, dist, fov, pitch = 0.05) => {
    cam.aspect = w / h; cam.fov = fov; cam.updateProjectionMatrix();
    cam.position.set(but[0], but[1] + Math.sin(pitch) * dist, but[2] + Math.cos(pitch) * dist); cam.lookAt(...but);
    shared.uHero.value.set(0, 1, 0); shared.uEye.value.copy(cam.position);
    renderer.setScissorTest(true); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, cam);
  };
  return { cadre };
}

// [apparence, ensemble porté, exceptions, pose, humeur, angle, casque sous le bras]
const QUATRE = [
  [{ genre: 'homme', visage: 'ovale', peau: 'clair', cheveux: 'courts', couleurCheveux: 'chatain_clair', couleurYeux: 'bleu' }, 'depart', { tete: null }, 'marcheur', 'sourire', 0.42],
  [{ genre: 'femme', visage: 'anguleux', peau: 'dore', cheveux: 'queue', couleurCheveux: 'noir', couleurYeux: 'vert' }, 'cuir', {}, 'epaule', 'decide', -0.42],
  [{ genre: 'homme', visage: 'carre', peau: 'brun', cheveux: 'courts', couleurCheveux: 'noir', barbe: 'courte', couleurYeux: 'miel' }, 'plaques', { bouclier: null }, 'heaume', 'calme', 0.36, 'bras'],
  [{ genre: 'femme', visage: 'rond', peau: 'clair', cheveux: 'tresse', couleurCheveux: 'roux', couleurYeux: 'vert' }, 'linge', {}, 'detendue', 'sourire', -0.4],
];
const NUE = { bouclier: null, arme: null, tete: null };
const PORTRAITS = [
  [{ genre: 'homme', visage: 'ovale', peau: 'clair', cheveux: 'courts', couleurCheveux: 'blond', couleurYeux: 'bleu' }, 'depart', { bouclier: null, arme: null }, 'sourire', 0.5],
  [{ genre: 'femme', visage: 'anguleux', peau: 'brun', cheveux: 'longs', couleurCheveux: 'noir', couleurYeux: 'miel' }, 'cuir', NUE, 'farouche', -0.55],
  [{ genre: 'homme', visage: 'anguleux', peau: 'dore', cheveux: 'queue', couleurCheveux: 'gris', barbe: 'longue', couleurYeux: 'gris', yeux: 'plisses' }, 'plaques', NUE, 'sage', 0.3],
  [{ genre: 'femme', visage: 'rond', peau: 'clair', cheveux: 'tresse', couleurCheveux: 'roux', couleurYeux: 'vert' }, 'linge', {}, 'malice', -0.35],
  [{ genre: 'homme', visage: 'carre', peau: 'ebene', cheveux: 'rase', couleurCheveux: 'noir', barbe: 'courte', couleurYeux: 'brun' }, 'cuir', NUE, 'decide', 0.55],
  [{ genre: 'femme', visage: 'ovale', peau: 'brun', cheveux: 'boucles', couleurCheveux: 'brun', couleurYeux: 'brun' }, 'depart', NUE, 'calme', -0.25],
];
let S = null;
const faits = new Map();
const perso = (qui, tenue, sauf = {}, casque = 'tete') => {
  const k = JSON.stringify([qui, tenue, sauf, casque]);
  if (!faits.has(k)) { const t = performance.now(), p = createCorps({ perso: { nez: 'droit', ...qui }, equipement: equipementDe(tenue, sauf), casque }); console.info(qui.genre, tenue, `${p.triangles} triangles, ${Math.round(performance.now() - t)} ms`); faits.set(k, p); scene.add(p.group); }
  return faits.get(k);
};
const cacher = () => faits.forEach((p) => (p.group.visible = false));
const ensemble = (dos) => () => {
  S ||= studio(); cacher();
  QUATRE.forEach(([o, tenue, sauf, pose, humeur, angle, casque], i) => {
    const p = perso(o, tenue, sauf, casque); appliquer(p, pose); p.exprime(humeur); p.group.visible = true;
    p.group.position.set((dos ? [-1.38, -0.3, 0.7, 1.47] : [-1.32, -0.4, 0.55, 1.49])[i], 0, [0.05, -0.05, -0.05, 0.05][i]); p.group.rotation.y = angle * (dos ? 0.75 : 1) + (dos ? Math.PI : 0);
  });
  S.cadre(0, 0, innerWidth, innerHeight, [0, 0.94, 0], 9, 14.9, 0.07);
};
const visages = () => {
  S ||= studio();
  const w = Math.round(innerWidth / 3), h = innerHeight / 2;
  PORTRAITS.forEach(([o, tenue, sauf, humeur, angle], i) => {
    cacher(); const p = perso(o, tenue, sauf); appliquer(p, 'repos'); p.exprime(humeur); p.group.visible = true; p.group.position.set(0, 0, 0); p.group.rotation.y = angle;
    p.rig.bones.head.rotation.y -= angle * 0.45; p.rig.bones.neck.rotation.y -= angle * 0.2; p.group.updateMatrixWorld(true);
    S.cadre((i % 3) * w, i < 3 ? h : 0, w, h, [0, o.genre === 'homme' ? 1.61 : 1.545, 0], 4.2, 8.2, 0.03);
  });
};

/** Les trois carrures, homme puis femme : à gauche en linge, à droite habillés. */
const carrures = (tenue, dos) => () => {
  S ||= studio(); cacher();
  ['homme', 'femme'].forEach((genre, g) => ['fine', 'moyenne', 'large'].forEach((carrure, i) => {
    const p = perso({ genre, carrure, cheveux: genre === 'homme' ? 'courts' : 'queue', couleurCheveux: genre === 'homme' ? 'chatain' : 'auburn', bouche: 'pleine' }, tenue, tenue === 'linge' ? {} : { tete: null }); appliquer(p, tenue === 'linge' ? 'repos' : 'armes'); p.group.visible = true;
    p.group.position.set((g * 3 + i - 2.5) * (tenue === 'linge' ? 0.74 : 0.9) * (dos ? -1 : 1), 0, 0); p.group.rotation.y = dos ? Math.PI : 0;
  }));
  S.cadre(0, 0, innerWidth, innerHeight, [tenue === 'linge' ? 0 : dos ? 0.08 : -0.08, 0.94, 0], 14, tenue === 'linge' ? 11.6 : 15.2, 0.05);
};

// ───────── En jeu : les vraies règles, la vraie forêt et la vraie caméra ; seul le dessin du soldat change ─────────
const ECART = 0.52;   // le loup arrive un peu sur sa gauche, côté bouclier : on voit les deux
function enJeu() {
  const DT = 1 / 60, state = createGame({ seed: 7 }), map = state.map, h = state.hero, foret = createForest(map, { quality: 'belle' });
  scene.add(foret.group);
  const loups = state.wolves.map((w) => { const l = createWolf(w); scene.add(l.group); return l; }), camera = createCameraRig(stage.camera, map);
  const p = perso({ genre: 'homme', visage: 'anguleux', cheveux: 'courts', couleurCheveux: 'brun', barbe: 'courte' }, 'cuir'); appliquer(p, 'garde'); p.exprime('farouche');
  const w = state.wolves[0], loin = () => Math.hypot(w.x - h.x, w.z - h.z), vise = () => { h.yaw = Math.atan2(w.x - h.x, w.z - h.z) - ECART; };
  const pas = () => { update(state, {}, DT); loups.forEach((l, i) => { const o = state.wolves[i]; l.group.visible = Math.hypot(o.x - h.x, o.z - h.z) < 45; l.update(DT, o, state); }); vise(); camera.update(DT, state); };
  // placé d'un coup à quelques pas d'un loup isolé, il l'attend de pied ferme
  h.x = w.x - 1.5; h.z = w.z - 6; vise(); camera.snap(state); selectTarget(state, w.id);
  for (let i = 0; i < 400 && loin() > 3.1; i++) pas();
  for (let i = 0; i < 2; i++) pas();
  const y = map.height(h.x, h.z);
  p.group.position.set(h.x, y, h.z); p.group.rotation.y = h.yaw + ECART * 0.5; p.rig.bones.head.rotation.y += ECART * 0.4;
  shared.uTime.value = state.time; shared.uHero.value.set(h.x, y + 1, h.z); shared.uEye.value.copy(stage.camera.position);
  stage.follow(h.x, y, h.z); foret.update(DT, h.x, h.z, stage.camera); stage.render();
}
chargeRace('humain').then(() => {
  window.__shots = format < 1 || format > 2 ? [{ name: format < 1 ? 'jeu' : 'jeu-paysage', run: enJeu }]
    : [{ name: 'planche', run: ensemble(false) }, { name: 'dos', run: ensemble(true) }, { name: 'visages', run: visages },
      ...['linge', 'cuir', 'plaques'].flatMap((t) => [{ name: `carrures-${t}`, run: carrures(t, false) }, { name: `carrures-${t}-dos`, run: carrures(t, true) }])];
});
