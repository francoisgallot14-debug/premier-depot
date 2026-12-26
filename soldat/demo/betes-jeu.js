// Les bêtes dans le vrai jeu : vraies règles, vrai décor, vraie caméra.
//   node scripts/shot.mjs demo/betes-jeu.js --out test-output/betes/jeu --size 390x844   (ou 844x390)
// Le personnage se poste devant un groupe et ne bouge plus : on prend l'image au moment qui parle.
import * as THREE from 'three';
import { createGame, update } from '../src/core/index.js';
import { BESTIAIRE } from '../src/core/bestiaire.js';
import { createBete, chargeBetes, estBete } from '../src/render/betes/index.js';
import { createHero } from '../src/render/hero.js';
import { chargeHumains } from '../src/render/humains/index.js';
import { createStage } from '../src/render/scene.js';
import { createDecor } from '../src/render/decor/index.js';
import { createCameraRig } from '../src/render/camera.js';
import { shared } from '../src/render/materials.js';

const DT = 1 / 60, STOP = { x: 0, z: 0 }, canvas = document.getElementById('c'), QUI = globalThis.__qui || null;
let monde = null;
/** Ouvre une zone (une seule à la fois). */
function ouvre(zone, niveau) {
  if (monde?.zone === zone) return monde;
  const state = createGame({ seed: 7, zone, niveau, ouvert: true }), stage = monde?.stage || createStage(canvas, { quality: 'belle', theme: zone, renderer: { preserveDrawingBuffer: true } });
  if (monde) { stage.scene.remove(monde.decor.group); stage.scene.remove(monde.hero.group); for (const b of monde.betes.values()) b.dispose(); }
  const decor = createDecor(state.map, { quality: 'belle', theme: zone, stage }), hero = createHero(), rig = createCameraRig(stage.camera, state.map, { reduced: true });
  stage.scene.add(decor.group, hero.group);
  return (monde = { zone, state, stage, decor, hero, rig, betes: new Map(), ms: 0, n: 0 });
}
function pas(input = STOP) {
  const { state, hero, betes, rig, decor, stage } = monde, h = state.hero, ev = update(state, input, DT);
  h.hp = h.maxHp; h.alive = true;
  for (const m of state.mobs) if (estBete(m.espece) && !betes.has(m.id) && Math.hypot(m.x - h.x, m.z - h.z) < 45) { const b = createBete(m); betes.set(m.id, b); stage.scene.add(b.group); }
  for (const e of ev) { hero.onEvent(e, state); for (const b of betes.values()) b.onEvent(e); }
  hero.update(DT, state);
  const t0 = performance.now(); let n = 0;
  for (const m of state.mobs) { const b = betes.get(m.id); if (!b) continue; b.group.visible = Math.hypot(m.x - h.x, m.z - h.z) < 40; if (b.group.visible) n++; b.update(DT, m, state); }
  monde.ms += performance.now() - t0; monde.n += n;
  rig.update(DT, state); decor.update(DT, h.x, h.z, stage.camera); shared.uTime.value = state.time;
  return ev;
}
function rend() {
  const { state, stage } = monde, h = state.hero, y = state.map.height(h.x, h.z), c = state.mobs.find((m) => m.id === h.targetId);
  shared.uHero.value.set(h.x, y + 1, h.z); if (c) shared.uCible.value.set(c.x, state.map.height(c.x, c.z) + 1, c.z, 1); else shared.uCible.value.set(h.x, y + 1, h.z, 0);
  stage.follow(h.x, y, h.z); stage.render();
}
/** Se poste à `d` mètres du monstre, sur un sol libre, et le regarde. */
function devant(m, d) {
  const { state } = monde, h = state.hero, map = state.map; let mieux = null, pire = -1;
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * Math.PI * 2, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; let libre = 9;
    for (const l of [map.trees, map.rocks, map.stumps, map.props]) for (const t of l || []) for (const u of [-0.6, 0, 0.5, 1]) libre = Math.min(libre, Math.hypot(t.x - (x + (m.x - x) * u), t.z - (z + (m.z - z) * u)) - (t.r || 1));
    if (Math.hypot(x, z) > map.radius - 3) libre = -1;
    if (libre > pire) { pire = libre; mieux = { x, z }; }
  }
  Object.assign(h, mieux, { vx: 0, vz: 0, yaw: Math.atan2(m.x - mieux.x, m.z - mieux.z), targetId: m.id });
  monde.rig.snap(state);
}
/** Une image : le groupe d'une espèce, à tel moment. */
const scene = (nom, zone, niveau, espece, d, quand, max = 12) => ({ name: nom, espece, run() {
  ouvre(zone, niveau); const { state } = monde, m = state.mobs.find((w) => w.espece === espece && w.mode !== 'dead'); if (!m) { console.warn(`pas de ${espece} dans ${zone}`); return; }
  state.mobs.sort((a, b) => (a === m ? -1 : b === m ? 1 : 0));
  devant(m, d);
  for (let i = 0; i < 40; i++) pas();
  const h = state.hero;
  for (let t = 0; t < max * 60; t++) { h.yaw = Math.atan2(m.x - h.x, m.z - h.z); const ev = pas(); if (quand(m, ev, t)) break; }
  for (let i = 0; i < 6; i++) monde.rig.update(DT, state);
  rend(); const r = monde.stage.renderer.info.render;
  console.info(nom, `${r.calls} appels, ${r.triangles} triangles, bêtes ${(monde.ms / Math.max(1, monde.n)).toFixed(3)} ms chacune`);
} });
const calme = (_, __, t) => t > 50;
const prepare = (part) => (m) => m.technique && m.technique.t > m.technique.delai * part;
const tue = (apres) => { let t0 = 0; return (m, ev, t) => { if (!t0 && t > 60) { m.hp = 1; m.effets.saigne = { t: 1, k: 1, parSeconde: 50, intervalle: 0.1, nextTick: 0 }; t0 = t; } return t0 && m.mode === 'dead' && m.deadT > apres; }; };

const VUES = [
  scene('loup', 'foret', 3, 'loup', 7, (m) => m.mode === 'chase' && m.bite && m.bite.t > 0.2),
  scene('renard', 'foret', 2, 'renard', 5, (m) => m.mode === 'chase' && m.speed > 3),
  scene('cerf', 'foret', 4, 'cerf', 7, prepare(0.8)),
  scene('croc_gris', 'foret', 5, 'croc_gris', 8, prepare(0.5)),
  scene('croc_gris-bond', 'foret', 5, 'croc_gris', 8, (m) => m.haut > 1.2),
  scene('grenouille', 'marais', 6, 'grenouille', 6, prepare(0.3)),
  scene('chauve_souris', 'marais', 6, 'chauve_souris', 5, (m) => m.mode === 'chase' && m.bite),
  scene('champignon', 'marais', 7, 'champignon', 5, prepare(0.7)),
  scene('noye', 'marais', 8, 'noye', 5, prepare(0.8)),
  scene('spectre', 'marais', 9, 'spectre', 7, prepare(0.8)),
  scene('roi_vesse', 'marais', 10, 'roi_vesse', 7, prepare(0.8)),
  scene('loup_blanc', 'cols', 11, 'loup_blanc', 7, (m) => m.mode === 'chase' && m.bite),
  scene('cerf_givre', 'cols', 11, 'cerf_givre', 7, prepare(0.8)),
  scene('yeti', 'cols', 12, 'yeti', 5, prepare(0.8)),
  scene('squelette_guerrier', 'cols', 13, 'squelette_guerrier', 5, prepare(0.8)),
  scene('crane_errant', 'cols', 14, 'crane_errant', 6, prepare(0.7)),
  scene('vouivre', 'cols', 14, 'vouivre', 9, calme),
  scene('vouivre-souffle', 'cols', 14, 'vouivre', 9, (m) => m.technique?.id === 'souffle' && m.technique.t > 1.0),
  scene('vouivre-morte', 'cols', 14, 'vouivre', 8, tue(1.6)),
];
Promise.all([chargeBetes(), chargeHumains()]).then(() => { window.__shots = VUES.filter((v) => !QUI || QUI.includes(v.name)); });
