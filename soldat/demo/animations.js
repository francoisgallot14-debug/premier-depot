// Bandes d'images : un geste, 8 à 12 instants côte à côte (node scripts/shot.mjs demo/animations.js --out test-output/animations --size 1600x900).
// ?b=nom dans SHOTS choisit ; chaque bande a deux rangs : de côté, puis de dos comme dans le jeu.
import * as THREE from 'three';
import { createStage } from '../src/render/scene.js';
import { shared } from '../src/render/materials.js';
import { OBJETS } from '../src/core/objets.js';
import { SORTS } from '../src/core/data.js';
import { valide } from '../src/core/perso.js';
import { chargeHumains } from '../src/render/humains/index.js';
import { createHero } from '../src/render/hero.js';

export const DT = 1 / 60, W = innerWidth, H = innerHeight;
export const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } }), { scene, renderer, sun } = stage;
stage.resize(); stage.setTheme?.('foret'); scene.fog = null; scene.getObjectByName('ciel').visible = false; scene.background = new THREE.Color(0x56666a);
const sol = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a585b })), ombre = new THREE.Mesh(sol.geometry, new THREE.ShadowMaterial({ opacity: 0.42 })), grille = new THREE.GridHelper(900, 1800, 0x3b484b, 0x3f4d50);
ombre.receiveShadow = true; ombre.position.y = 0.002; grille.position.y = 0.001; scene.add(sol, ombre, grille);
Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6 }); sun.shadow.camera.updateProjectionMatrix(); sun.castShadow = true; renderer.shadowMap.enabled = true;
const cam = new THREE.PerspectiveCamera(20, 1, 0.3, 80);
export const ensemble = (nom, { famille = 'epee', sans = [], plus = {} } = {}) => { const e = {}; for (const o of Object.values(OBJETS)) if (o.ensemble === nom && !sans.includes(o.emplacement) && !e[o.emplacement] && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 10, rarete: 'commun' }; for (const k in plus) e[k] = { base: plus[k], score: 10, rarete: 'commun' }; return e; };

/** Dessine `group` dans la case i. ang : d'où l'on regarde (0 : de face, π : de dos, −π/2 : son côté droit). */
export function case_(cols, rows, i, group, { ang = -Math.PI / 2, dist = 7.6, haut = 0.12, champ = 20, y = 0.95, yaw = 0, avance = 0 } = {}) {
  const w = Math.floor(W / cols), h = Math.floor(H / rows), a = yaw + ang, p = group.position, tx = p.x + Math.sin(yaw) * avance, tz = p.z + Math.cos(yaw) * avance;
  cam.fov = champ; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(tx + Math.sin(a) * dist * Math.cos(haut), p.y + y + Math.sin(haut) * dist, tz + Math.cos(a) * dist * Math.cos(haut)); cam.lookAt(tx, p.y + y, tz);
  sun.target.position.set(p.x, 0, p.z); sun.target.updateMatrixWorld(); sun.position.set(0.5, 0.95, 0.42).normalize().multiplyScalar(20).add(sun.target.position);
  shared.uHero.value.copy(p); shared.uEye.value.copy(cam.position);
  renderer.setViewport((i % cols) * w, H - (Math.floor(i / cols) + 1) * h, w, h); renderer.setScissor((i % cols) * w, H - (Math.floor(i / cols) + 1) * h, w, h); renderer.setScissorTest(true); renderer.render(scene, cam);
}
const neuf = () => ({ x: 0, z: 0, yaw: 0, alive: true, deadT: 0, targetId: null, inCombat: false, blow: null, whirl: null, charge: null, bond: null, incante: null, mur: null, effets: {} });
/** Une petite partie factice : juste ce que lit le héros. */
export function scenette(o) {
  const hero = createHero(o), state = { hero: neuf(), map: o.map || null }, h = state.hero; scene.add(hero.group);
  const S = { hero, state, h,
    /** Avance de t secondes ; vx, vz : vitesse dans le monde ; ω : rotation. */
    joue(t, vx = 0, vz = 0, w = 0) { for (let n = Math.round(t / DT); n > 0; n--) { h.x += vx * DT; h.z += vz * DT; h.yaw += w * DT; for (const k of ['blow', 'whirl', 'bond', 'incante']) if (h[k] && (h[k].t += DT) >= h[k].dur) h[k] = null; if (!h.alive) h.deadT += DT; hero.update(DT, state); } return S; },
    coup(kind, variant = 0, hitAt, dur) { const s = SORTS[kind]; h.blow = { kind, variant, t: 0, hitAt: hitAt ?? s?.impact ?? 0.2, dur: dur ?? s?.dureeGeste ?? 0.5 }; return S; },
    fin() { scene.remove(hero.group); hero.dispose(); },
  };
  return S;
}
/** n instants espacés de pas : `avant(S)` prépare, `chaque(S, i)` avance. Deux rangs : de côté et de dos. */
export function bande(o, n, avant, chaque, vues = [{}, { ang: Math.PI, haut: 0.42, dist: 7.6 }]) {
  const S = scenette(o); avant(S);
  for (let i = 0; i < n; i++) { if (i) chaque(S, i); vues.forEach((v, r) => case_(n, vues.length * (o.rangs || 1), i + (r + (o.rang || 0) * vues.length) * n, S.hero.group, { yaw: S.h.yaw, ...v })); }
  S.fin();
}
export const P = (o = {}) => valide({ cheveux: 'raie', couleurCheveux: 'brun', ...o });
const SOLDAT = { perso: P({ barbe: 'courte' }), equipement: ensemble('mailles', { sans: ['tete'] }) }, ARCHER = { perso: P({ genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux' }), equipement: ensemble('affut', { famille: 'arc', sans: ['tete'] }) }, MAGE = { perso: P({ genre: 'femme', cheveux: 'chignon', couleurCheveux: 'noir' }), equipement: ensemble('encre', { famille: 'baton', sans: ['tete'] }) };
const V3 = 5.4;
export const pret = lance();
async function lance() {
  await chargeHumains();
  const shot = (name, run) => ({ name, run() { renderer.setScissorTest(false); renderer.setClearColor(0x56666a); renderer.clear(); run(); } });
  window.__shots = [
    shot('course', () => bande(SOLDAT, 9, (S) => S.joue(1.4, 0, V3), (S) => S.joue(0.583 / 8, 0, V3))),
    shot('marche', () => bande(SOLDAT, 9, (S) => S.joue(1.4, 0, 1.5), (S) => S.joue(0.9 / 8, 0, 1.5))),
    shot('repos', () => { bande({ ...SOLDAT, rangs: 2, rang: 0 }, 6, (S) => S.joue(1), (S) => S.joue(0.4), [{}, { ang: 0.5 }]); }),
    shot('garde', () => bande(SOLDAT, 8, (S) => { S.joue(0.5); S.h.inCombat = true; }, (S) => S.joue(0.05), [{}, { ang: 0.4 }])),
    ...[0, 1, 2].map((k) => shot(`coup${k}`, () => bande(SOLDAT, 11, (S) => { S.h.inCombat = true; S.joue(1); S.coup('auto', k); S.joue(DT); }, (S) => S.joue(0.05)))),
    shot('entaille', () => bande(SOLDAT, 11, (S) => { S.h.inCombat = true; S.joue(1); S.coup('entaille'); S.joue(DT); }, (S) => S.joue(0.05))),
  ];
}
