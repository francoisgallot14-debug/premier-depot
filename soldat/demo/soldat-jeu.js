// Le héros, les gens du refuge et les ennemis humains dans le vrai jeu : vraies règles, vrai décor, vraie caméra.
//   node scripts/shot.mjs demo/soldat-jeu.js --out test-output/soldat-jeu --size 390x844   (ou 844x390)
import { createGame, update, castSpell, selectTarget } from '../src/core/index.js';
import { createHero } from '../src/render/hero.js';
import { createEnnemi, createHabitant, estHumain, HABITUDES } from '../src/render/figurant.js';
import { chargeHumains } from '../src/render/humains/index.js';
import { createStage } from '../src/render/scene.js';
import { createDecor } from '../src/render/decor/index.js';
import { createCameraRig } from '../src/render/camera.js';
import { shared } from '../src/render/materials.js';
import { OBJETS } from '../src/core/objets.js';
import { valide } from '../src/core/perso.js';

const DT = 1 / 60, STOP = { avance: 0, cote: 0, tourne: 0 };
const tenue = (nom, famille) => { const e = {}; for (const o of Object.values(OBJETS)) if (o.ensemble === nom && !e[o.emplacement] && o.emplacement !== 'tete' && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 9, rarete: 'commun' }; return e; };
const CLASSES = {
  soldat: { perso: valide({ cheveux: 'raie', barbe: 'courte', couleurCheveux: 'brun' }), equipement: tenue('mailles', 'epee') },
  rodeur: { perso: valide({ genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux' }), equipement: tenue('affut', 'arc') },
  mage: { perso: valide({ genre: 'femme', cheveux: 'chignon', couleurCheveux: 'noir' }), equipement: tenue('encre', 'baton') },
};
let stage = null, M = null;
/** Ouvre une partie : une zone, une classe. Une seule à la fois. */
function ouvre(classe, zone, niveau) {
  if (M) { for (const f of [...M.mobs.values(), ...M.gens]) { stage.scene.remove(f.group); f.dispose(); } stage.scene.remove(M.hero.group); M.hero.dispose(); }
  const state = createGame({ seed: 7, zone, niveau, classe, ouvert: true }), decor = M?.state.zone === zone ? M.decor : null;
  if (M && !decor) { stage.scene.remove(M.decor.group); M.decor.dispose?.(); }
  stage ||= createStage(document.getElementById('c'), { quality: 'belle', theme: zone, renderer: { preserveDrawingBuffer: true } });
  M = { state, hero: createHero(CLASSES[classe]), decor: decor || createDecor(state.map, { quality: 'belle', theme: zone, stage }), rig: createCameraRig(stage.camera, state.map, { reduced: true }), mobs: new Map(), gens: [], ms: 0, n: 0 };
  stage.scene.add(M.decor.group, M.hero.group); return M;
}
function pas(input = STOP) {
  const { state, hero, mobs, gens, rig, decor } = M, h = state.hero, ev = update(state, input, DT); h.hp = h.maxHp;
  for (const m of state.mobs) if (estHumain(m.espece) && !mobs.has(m.id) && Math.hypot(m.x - h.x, m.z - h.z) < 45) { const e = createEnnemi(m); mobs.set(m.id, e); stage.scene.add(e.group); }
  for (const e of ev) { hero.onEvent(e, state); for (const f of mobs.values()) f.onEvent(e); }
  const t0 = performance.now(); hero.update(DT, state); for (const m of state.mobs) mobs.get(m.id)?.update(DT, m, state); for (const f of gens) f.update(DT, state); M.ms += performance.now() - t0; M.n++;
  rig.update(DT, state); decor.update(DT, h.x, h.z, stage.camera); shared.uTime.value = state.time; return ev;
}
function rend(nom) {
  const { state } = M, h = state.hero, y = state.map.height(h.x, h.z), c = state.mobs.find((m) => m.id === h.targetId);
  shared.uHero.value.set(h.x, y + 1, h.z); if (c) shared.uCible.value.set(c.x, state.map.height(c.x, c.z) + 1, c.z, 1); else shared.uCible.value.set(h.x, y + 1, h.z, 0);
  stage.follow(h.x, y, h.z); stage.render(); const r = stage.renderer.info.render;
  console.info(nom, `${r.calls} appels, ${r.triangles} triangles, ${M.mobs.size + M.gens.length} figurants et le héros : ${(M.ms / M.n).toFixed(2)} ms par image`);
}
/** Se poste à d mètres d'un point, là où rien ne gêne la vue, et le regarde. */
function devant(p, d) {
  const { state, rig } = M, { map } = state, h = state.hero; let mieux = null, pire = -9;
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * Math.PI * 2, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; let libre = Math.hypot(x, z) > map.radius - 3 ? -5 : 9;
    for (const l of [map.trees, map.rocks, map.stumps, map.props]) for (const t of l || []) for (const u of [-1, -0.5, 0, 0.5, 1]) libre = Math.min(libre, Math.hypot(t.x - (x + (p.x - x) * u), t.z - (z + (p.z - z) * u)) - (t.r || 1));
    if (libre > pire) { pire = libre; mieux = { x, z }; }
  }
  Object.assign(h, mieux, { vx: 0, vz: 0, yaw: Math.atan2(p.x - mieux.x, p.z - mieux.z) }); rig.snap(state);
}
const face = (m) => { const h = M.state.hero; h.yaw = Math.atan2(m.x - h.x, m.z - h.z); };
/** Un combat : devant `espece`, on joue jusqu'à ce que `quand` dise oui. */
const combat = (name, classe, zone, niveau, espece, d, quand, sort) => ({ name, run() {
  ouvre(classe, zone, niveau); const { state } = M, m = state.mobs.find((w) => w.espece === espece); devant(m, d); for (let i = 0; i < 30; i++) pas(); selectTarget(state, m.id);
  for (let t = 0; t < 900; t++) { m.hp = m.maxHp; face(m); if (sort && t > 40) castSpell(state, sort); const ev = pas(); if (t > 40 && quand(m, state.hero, ev)) break; } rend(name);
} });
/** Les gens d'un refuge, chacun à sa place, et le héros qui arrive. */
const refuge = { name: 'refuge', run() {
  ouvre('soldat', 'foret', 3); const { state, gens } = M, c = state.hero; devant({ x: c.x, z: c.z + 0.1 }, 4.5); const h = state.hero, ids = Object.keys(HABITUDES).slice(0, 5), centre = { x: h.x + Math.sin(h.yaw) * 4.5, z: h.z + Math.cos(h.yaw) * 4.5 };
  ids.forEach((id, i) => {                                                          // en arc de cercle face à lui
    const k = i - 2, loin = Math.abs(k) * -0.45, x = centre.x - Math.cos(h.yaw) * k * 1.15 + Math.sin(h.yaw) * loin, z = centre.z + Math.sin(h.yaw) * k * 1.15 + Math.cos(h.yaw) * loin;
    const f = createHabitant(id).place(x, z, Math.atan2(h.x - x, h.z - z) + k * 0.25, state.map); gens.push(f); stage.scene.add(f.group);
  });
  for (let i = 0; i < 90; i++) pas(); rend('refuge');
} };
const nom = innerWidth < innerHeight ? 'jeu-portrait' : 'jeu-paysage';
chargeHumains().then(() => { window.__shots = [
  combat(nom, 'soldat', 'foret', 4, 'brigand', 5, (m, h) => h.blow && h.blow.t > 0.15 && h.blow.t < 0.24 && m.mode === 'chase'),
  combat('annonce', 'soldat', 'foret', 4, 'brigand', 4, (m) => m.technique && m.technique.t > m.technique.delai * 0.75),
  combat('archere', 'rodeur', 'foret', 4, 'brigand', 9, (m, h) => h.incante && h.incante.t > h.incante.dur * 0.8, 'tir_appuye'),
  combat('mage', 'mage', 'foret', 4, 'brigand', 9, (m, h) => h.incante && h.incante.t > h.incante.dur * 0.8, 'boule_braise'),
  combat('chef', 'soldat', 'foret', 5, 'chef_brigand', 5, (m) => m.technique && m.technique.t > m.technique.delai * 0.6),
  { name: 'course', run() { ouvre('soldat', 'foret', 3); M.rig.snap(M.state); for (let i = 0; i < 75; i++) pas({ ...STOP, avance: 1 }); rend('course'); } },
  refuge,
]; });
