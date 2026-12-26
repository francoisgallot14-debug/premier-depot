// Le combat et les deux pouces, avec les vraies règles et un décor peint. tests/touch.test.mjs s'en sert.
// Les écrans du monde (dialogue, journal, carte, talents…) sont dans demo/interface-monde.js.
import { createGame, update, selectTarget, basculeAttaque, castSpell, revive, mange } from '../src/core/index.js';
import { createUi } from '../src/ui/ui.js';
import { createTouch } from '../src/ui/touch.js';
import { peint } from './interface-decor.js';

const canvas = document.getElementById('c'), root = document.getElementById('ui');
if (/encoche/.test(location.hash)) { root.style.cssText = innerWidth > innerHeight ? '--sg:47px;--sd:47px;--sb:21px' : '--sh:47px;--sb:34px'; }
const neuve = () => createGame({ seed: 7, niveau: 12, spe: 'rempart', ouvert: true });     // les six sorts, et des bêtes tout de suite
let state = neuve();
const move = { x: 0, y: 0 }, look = { x: 0, y: 0 };
const journal = [];                 // ce que chaque doigt a déclenché (lu par tests/touch.test.mjs)
let touch = null;
let vue = 'haute';
const ui = createUi(root, {
  vues: [['proche', 'Proche'], ['haute', 'Haute'], ['tres_haute', 'Très haute'], ['ciel', 'Du ciel']].map(([id, nom]) => ({ id, nom })), vue: () => vue, onVue: (id) => { vue = id; journal.push({ t: 'vue', id }); },
  onSpell: (id) => { const r = castSpell(state, id); journal.push({ t: 'sort', id, ok: r.ok }); return r; },
  onScreen: (e) => { journal.push({ t: 'ecran', e }); touch?.setEnabled(e === 'jeu'); },
  onRevive: () => revive(state),
  onRestart: () => { state = neuve(); },
  onAttaque: () => { const r = basculeAttaque(state); journal.push({ t: 'attaque', ok: r.ok, on: state.hero.attaque }); return r; },
  onMange: () => { const r = mange(state); journal.push({ t: 'mange', ok: r.ok }); return r; },
  onSac: () => journal.push({ t: 'sac' }),
  onReleaseTarget: () => selectTarget(state, null),
});
touch = createTouch(canvas, {
  stickZone: ui.stick.zone,
  onStick: ui.stick.draw,
  onMove: (x, y) => { move.x = x; move.y = y; },
  onLook: (x, y) => { look.x = x; look.y = y; },
  onDrag: (dx, dy) => journal.push({ t: 'camera', dx, dy }),
  onDragEnd: () => journal.push({ t: 'camera_fin' }),
  onPinch: (f) => journal.push({ t: 'zoom', f }),
  onPress: (x, y) => `${x},${y}`,
  onTap: (x, y, pose) => journal.push({ t: 'tap', x, y, pose }),
  onSpellKey: ui.pressSpell,
  onNextTarget: () => journal.push({ t: 'suivant' }),
  onMenu: ui.toggleMenu,
  onAction: ui.interact,
  onPageKey: ui.openPage,
  onAttackKey: ui.pressAttack, onEatKey: ui.pressEat, onViewKey: ui.nextView,
});

peint(canvas);
const attends = (ms) => new Promise((r) => setTimeout(r, ms));
const W = innerWidth, H = innerHeight;
const LOUP_LOIN = [W * 0.62, H * 0.47, 46], LOUP_PRES = [W * 0.62 + 20, H * 0.66, 120];
/** Avance le jeu de `s` secondes, image par image. */
function avance(s, input = {}) { for (let t = 0; t < s; t += 1 / 60) { update(state, input, 1 / 60); ui.update(state, { move, look, yaw: state.hero.yaw }); } }
/** Fige l'image : les horloges s'arrêtent, les transitions finissent. */
async function fige(ms = 420) { for (let i = 0; i < 4; i++) ui.update(state, { move, look, yaw: state.hero.yaw }); await attends(ms); }
/** Nouvelle partie, un loup posé à `d` mètres devant. */
function partie(d = 12, opts = {}) {
  state = neuve();
  const w = state.mobs[0], h = state.hero;
  state.mobs.length = 1;                                  // un seul loup, loin du refuge et de tout le reste
  Object.assign(h, { x: 0, z: 14, yaw: 0 });
  Object.assign(w, { x: 0, z: 14 + d, homeX: 0, homeZ: 14 + d, mode: 'idle', modeT: 99 });
  if (opts.doux) w.biteCd = 1e9;
  ui.play();
  return w;
}
const gestes = () => { // fait disparaître les aides, comme après la première minute de jeu
  partie(2, { doux: true }); move.x = look.x = 1; avance(1); move.x = look.x = 0; selectTarget(state, state.mobs[0].id); avance(0.5); ui.pressSpell('bouclier'); ui.helpDone('attaque'); avance(0.1);
};

Object.assign(window, { __ui: ui, __touch: touch, __move: move, __look: look, __journal: journal, __partie: partie, __avance: avance, __etat: () => state });
window.__shots = [
  { name: '01-titre', run: async () => { peint(canvas); ui.showTitle(); await fige(700); } },
  { name: '02-aide-marcher', run: async () => { partie(14); peint(canvas, { loup: LOUP_LOIN }); avance(0.2); await fige(700); } },
  { name: '03-aide-tourner', run: async () => { partie(14); move.y = 1; avance(1.2); move.y = 0; avance(0.1); await fige(600); } },
  { name: '03-aide-loup', run: async () => { look.x = 1; avance(1); look.x = 0; avance(0.1); await fige(600); } },
  { name: '04-aide-approche', run: async () => { selectTarget(state, state.mobs[0].id); avance(0.2); await fige(600); } },
  { name: '04-aide-attaque', run: async () => { ui.helpDone('loup'); partie(2, { doux: true }); selectTarget(state, state.mobs[0].id); avance(0.4); await fige(600); } },
  { name: '05-aide-sort', run: async () => { const w = partie(6.5, { doux: true }); selectTarget(state, w.id); basculeAttaque(state, true); castSpell(state, 'charge'); avance(2.5); peint(canvas, { loup: LOUP_PRES }); await fige(600); } },
  { name: '06-calme', run: async () => { gestes(); state = neuve(); peint(canvas); avance(0.3); await fige(600); } },
  { name: '07-cible-loin', run: async () => { const w = partie(12); peint(canvas, { loup: LOUP_LOIN }); selectTarget(state, w.id); avance(0.4); await fige(600); } },
  { name: '07-attaque-loin', run: async () => { basculeAttaque(state, true); avance(0.2); await fige(400); } },
  { name: '07-attaque-de-dos', run: async () => { const w = partie(2, { doux: true }); selectTarget(state, w.id); basculeAttaque(state, true); state.hero.yaw = 2; avance(0.2); await fige(400); } },
  { name: '08-cible-trop-loin', run: async () => { const w = partie(26); selectTarget(state, w.id); avance(0.4); await fige(600); } },
  { name: '09-combat', run: async () => {
    const w = partie(2); w.maxHp = 300; w.hp = 260; peint(canvas, { loup: LOUP_PRES }); selectTarget(state, w.id); basculeAttaque(state, true); avance(0.4); castSpell(state, 'entaille'); avance(2.7); castSpell(state, 'bouclier'); avance(2.6); await fige(); } },
  { name: '10-tourbillon', run: async () => { castSpell(state, 'tourbillon'); avance(1.1); await fige(200); } },
  { name: '11-recharges', run: async () => { avance(2.2); await fige(); } },
  { name: '12-refus', run: async () => { ui.pressSpell('charge'); await attends(240); } },
  { name: '13-joystick', run: async () => {
    const m = { active: true, x0: 120, y0: H - (H > W ? 210 : 120), x: 0, y: 0 }; m.x = m.x0 + 40; m.y = m.y0 - 50;
    ui.stick.draw('gauche', m); ui.stick.draw('droite', { ...m, x0: W - m.x0, x: W - m.x0 + 50, y: m.y0 }); await attends(1500); await fige(100); } },
  { name: '14-pv-bas', run: async () => { for (const c of ['gauche', 'droite']) ui.stick.draw(c, { active: false }); state.hero.hp = 38; avance(0.1); await fige(900); } },
  { name: '15-vaincu', run: async () => { state.hero.hp = 90; const w = state.mobs[0]; w.hp = 1; basculeAttaque(state, true); avance(1.5); await fige(500); } },
  { name: '16-menu', run: async () => { ui.openMenu(); await fige(600); } },
  { name: '17-mort', run: async () => { ui.closeMenu(); const w = partie(2); selectTarget(state, w.id); avance(0.5); state.hero.hp = 1; state.hero.shield = null; avance(5); await fige(1100); } },
];
