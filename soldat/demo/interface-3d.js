// L'interface par-dessus la vraie 3D (forêt, soldat, loups) : pour juger la lisibilité et ce qu'elle cache.
import { createGame, update, selectTarget, basculeAttaque, castSpell, commandes } from '../src/core/index.js';
import { createStage } from '../src/render/scene.js';
import { createForest } from '../src/render/forest.js';
import { createHero } from '../src/render/hero.js';
import { chargeHumains } from '../src/render/humains/index.js';
import { createWolf } from '../src/render/wolf.js';
import { createCameraRig } from '../src/render/camera.js';
import { createFx } from '../src/render/fx.js';
import { createUi } from '../src/ui/ui.js';

const canvas = document.getElementById('c');
let state = createGame({ seed: 7, niveau: 12, spe: 'rempart', ouvert: true });
{ const l = state.mobs.filter((m) => m.espece === 'loup'); state.mobs.splice(0, Infinity, ...l); }      // ici, seulement des loups : le bestiaire a sa démonstration
const ui = createUi(document.getElementById('ui'), { onSpell: (id) => castSpell(state, id), onAttaque: () => basculeAttaque(state) });
const stage = createStage(canvas, { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
const foret = createForest(state.map, { quality: 'belle' });
stage.scene.add(foret.group);
const cam = createCameraRig(stage.camera, state.map);
const fx = createFx(stage.scene, { map: state.map, overlay: ui.overlay });
await chargeHumains();
let heros = createHero(), loups = new Map();
stage.scene.add(heros.group);
const refs = { get hero() { return heros; }, wolf: (id) => loups.get(id) };
function creeLoups() {
  for (const l of loups.values()) { stage.scene.remove(l.group); l.dispose(); }
  loups = new Map(state.mobs.map((w) => { const l = createWolf({ coat: w.coat, size: w.size, id: w.id }); stage.scene.add(l.group); return [w.id, l]; }));
}
creeLoups();
const move = { x: 0, y: 0 }, look = { x: 0, y: 0 }, ordres = {};
/** Amène ce loup à d mètres devant le héros : autour du refuge, il n'y en a plus. */
const devant = (w, d) => { const h = state.hero, x = h.x + Math.sin(h.yaw) * d, z = h.z + Math.cos(h.yaw) * d; Object.assign(w, { x, z, homeX: x, homeZ: z }); };
function avance(s, rendu = true) {
  for (let t = 0; t < s; t += 1 / 30) {
    const ev = update(state, commandes(move, look, ordres), 1 / 30);
    heros.update(1 / 30, state);
    for (const w of state.mobs) loups.get(w.id).update(1 / 30, w, state);
    for (const e of ev) { heros.onEvent(e, state); for (const l of loups.values()) l.onEvent(e); fx.onEvent(e, state, refs); ui.onEvent(e, state); }
    cam.update(1 / 30, state);
    fx.update(1 / 30, state, refs, stage.camera);
    ui.update(state, { move, look, yaw: cam.yaw });
  }
  if (rendu) { stage.follow(state.hero.x, state.map.height(state.hero.x, state.hero.z), state.hero.z); foret.update(1 / 30, state.hero.x, state.hero.z); stage.render(); }
}
const fige = async (ms = 500) => { for (let i = 0; i < 4; i++) ui.update(state, { move }); await new Promise((r) => setTimeout(r, ms)); };
stage.resize();
window.__shots = [
  { name: '30-titre', run: async () => { ui.showTitle(); cam.orbit(true); avance(2); await fige(); } },
  { name: '31-depart', run: async () => { cam.orbit(false); cam.snap(state); ui.play(); avance(0.4); await fige(); } },
  { name: '32-cible-loin', run: async () => { move.y = 1; avance(1.6); move.y = 0; devant(state.mobs[0], 12); selectTarget(state, state.mobs[0].id); avance(0.6); await fige(); } },
  { name: '33-combat', run: async () => { ui.pressAttack(); ui.pressSpell('charge'); avance(1.4); ui.pressSpell('bouclier'); avance(0.6); ui.pressSpell('entaille'); avance(1.6); await fige(); } },
  { name: '34-tourbillon', run: async () => { ui.pressSpell('tourbillon'); avance(1.2); await fige(150); } },
  { name: '35-pv-bas', run: async () => { state.hero.hp = 40; avance(0.3); await fige(700); } },
  { name: '36-dialogue', run: async () => { const p = state.pnj[0]; Object.assign(state.hero, { x: p.x + 1.4, z: p.z + 1.4, hp: state.hero.maxHp, inCombat: false }); selectTarget(state, null); state.mobs.splice(0); cam.snap(state); avance(0.5); ui.interact(); await fige(); } },
  { name: '36-menu', run: async () => { ui.openMenu(); await fige(); } },
];
