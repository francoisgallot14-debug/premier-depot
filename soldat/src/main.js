// Assemblage : démarrage, boucle du jeu, doigts → règles → images. Les chiffres du jeu sont dans core/data.js.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import { createGame, update, selectTarget, castSpell, revive } from './core/index.js';
import { shared } from './render/materials.js';
import { createStage } from './render/scene.js';
import { createForest } from './render/forest.js';
import { createHero } from './render/hero.js';
import { createWolf } from './render/wolf.js';
import { createCameraRig } from './render/camera.js';
import { createFx } from './render/fx.js';
import { pickWolf } from './render/picking.js';
import { createUi } from './ui/ui.js';
import { createTouch } from './ui/touch.js';
import { createAutoQuality, NIVEAUX } from './quality.js';

const LOIN = 45;            // au-delà, un loup est perdu dans la brume : ni dessiné, ni animé
const LOIN_OMBRE = 17;      // son ombre n'est calculée que près du soldat
const LOIN_CONTOUR = 22;    // et son contour sombre ne se voit plus dans la brume
const PAS_MAX = 0.1;        // si une image a pris trop longtemps, le jeu ralentit au lieu de sauter
const ARRET = 0.05;         // sur le coup qui tue, tout ralentit un instant (secondes)
const ARRET_VITESSE = 0.2;
const CLE = 'petit-soldat.options.v1';

const canvas = document.getElementById('c');
canvas.classList.add('cache');

// ───────────────────────── Options mémorisées ─────────────────────────
const options = { qualite: 'auto', cran: 0 };
try {
  const lu = JSON.parse(localStorage.getItem(CLE) || '{}');
  if (['auto', 'economie', 'belle'].includes(lu.qualite)) options.qualite = lu.qualite;
  if (lu.cran > 0 && lu.cran < NIVEAUX.length) options.cran = Math.floor(lu.cran);
} catch { /* stockage refusé : on garde les réglages de base */ }
function garde() { try { localStorage.setItem(CLE, JSON.stringify(options)); } catch { /* tant pis */ } }

// ───────────────────────── Interface d'abord : le titre s'affiche pendant la préparation ─────────────────────────
let state = createGame({ seed: 7 });
let stage = null, forest = null, hero = null, cam = null, fx = null, touch = null;
let pret = false, perdu = false, taille = false, auto = true;
const wolves = [];                              // même ordre que state.wolves
const refs = { get hero() { return hero; }, wolf: (id) => wolves[id - 1] || null };

const ui = createUi(document.getElementById('ui'), {
  quality: options.qualite,
  onSpell: (id) => castSpell(state, id),
  onPlay: () => { cam.orbit(false); },
  onRevive: () => { ui.curtain(); if (revive(state)) cam.snap(state); },
  onRestart: recommence,
  onReleaseTarget: () => selectTarget(state, null),
  onQuality: (q) => { options.qualite = q; options.cran = 0; garde(); if (pret) regleQualite(); },
  onScreen: (ecran) => touch?.setEnabled(ecran === 'jeu'),
});

function recommence() {
  ui.curtain();
  state = createGame({ seed: state.seed + 1, map: state.map });     // mêmes arbres, autres loups
  for (const w of wolves) w.group.visible = false;                  // ils se remettent en place d'un coup
  fx.clear();
  ralenti = 0;
  cam.snap(state);
  anime(1 / 60);
}

// ───────────────────────── Qualité ─────────────────────────
const autoQ = createAutoQuality((niveau, cran) => {
  metNiveau(niveau.qualite, niveau.pixels);
  if (options.cran !== cran) { options.cran = cran; garde(); }
}, options.cran);

function metNiveau(q, pixels) {
  if (stage.quality !== q) { stage.setQuality(q); forest.setQuality(q); fx.setQuality(q); }
  stage.setPixelRatioScale(pixels);
  redessine = true;
}
function regleQualite() {
  if (options.qualite === 'auto') autoQ.apply(); else metNiveau(options.qualite, 1);
}

// ───────────────────────── Une image de jeu ─────────────────────────
const dir = { x: 0, z: 0 };
const champ = new Frustum(), _vp = new Matrix4(), _boule = new Sphere(new Vector3(), 3);
let ralenti = 0, redessine = false;

/** Les règles avancent de dt, puis tout ce qui se voit suit. */
function avance(dt) {
  cam.toWorld(touch.axes.x, touch.axes.y, dir);
  let dtJeu = dt;
  if (ralenti > 0) { const r = Math.min(ralenti, dt); ralenti -= r; dtJeu = dt - r * (1 - ARRET_VITESSE); }
  const evenements = update(state, dir, dtJeu);
  for (let i = 0; i < evenements.length; i++) {
    const e = evenements[i];
    hero.onEvent(e, state);
    if (e.type === 'hit') {
      if (e.target !== 'hero') refs.wolf(e.target)?.onEvent(e);
      if (e.kill && e.source !== 'saignement') ralenti = ARRET;
    }
    fx.onEvent(e, state, refs);
  }
  anime(dtJeu, dt);
}

function anime(dt, dtCam = dt) {
  hero.update(dt, state);
  champ.setFromProjectionMatrix(_vp.multiplyMatrices(stage.camera.projectionMatrix, stage.camera.matrixWorldInverse));
  const h = state.hero;
  for (let i = 0; i < wolves.length; i++) {
    const w = state.wolves[i], vue = wolves[i], d = Math.hypot(w.x - h.x, w.z - h.z);
    _boule.center.set(w.x, state.map.height(w.x, w.z) + 0.6, w.z);
    vue.group.visible = d < LOIN && champ.intersectsSphere(_boule);
    vue.rig.mesh.castShadow = d < LOIN_OMBRE;
    vue.rig.outline.visible = d < LOIN_CONTOUR;
    vue.update(dt, w, state);
  }
  cam.update(dtCam, state, touch.axes);
  fx.update(dt, state, refs, stage.camera);
  ui.update(state, extra);
}
const extra = { move: null };

function dessine(dt) {
  const h = state.hero, y = state.map.height(h.x, h.z);
  shared.uTime.value += dt;
  shared.uHero.value.set(h.x, y + 1, h.z);
  shared.uEye.value.copy(stage.camera.position);
  stage.follow(h.x, y, h.z);
  forest.update(dt, h.x, h.z, stage.camera);
  stage.render();
}

// ───────────────────────── La boucle ─────────────────────────
let avant = 0;
function boucle(t) {
  requestAnimationFrame(boucle);
  const ms = t - avant;
  avant = t;
  if (!pret || perdu || !auto || document.hidden || ms <= 0) return;
  if (taille) { taille = false; stage.resize(); cam.update(1e-4, state, touch.axes); redessine = true; autoQ.skip(); }
  const dt = Math.min(PAS_MAX, ms / 1000);
  if (ui.paused) {                              // menu : l'image reste, rien ne bouge
    ui.update(state, extra);
    if (redessine) { redessine = false; dessine(0); }
    autoQ.skip();
    return;
  }
  redessine = false;
  avance(dt);
  dessine(dt);
  if (options.qualite === 'auto') autoQ.frame(ms, !state.hero.inCombat);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) ui.openMenu(); else { avant = performance.now(); autoQ.skip(); }
});
addEventListener('pagehide', () => ui.openMenu());

/** Tab au clavier : le loup suivant, du plus proche au plus loin. */
function cibleSuivante() {
  const h = state.hero, d = (w) => Math.hypot(w.x - h.x, w.z - h.z);
  const l = state.wolves.filter((w) => w.mode !== 'dead' && d(w) < 26).sort((a, b) => d(a) - d(b));
  if (l.length) selectTarget(state, l[(l.findIndex((w) => w.id === h.targetId) + 1) % l.length].id);
}

// ───────────────────────── Démarrage ─────────────────────────
/** Laisse le navigateur afficher la page entre deux étapes lourdes. */
const souffle = () => new Promise((f) => { let fait = false; const ok = () => { if (!fait) { fait = true; f(); } }; requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 120); });

/** Prépare la carte graphique : une image cachée avec TOUS les objets et effets, pour que rien ne bloque en plein jeu. */
async function chauffe() {
  const { renderer, scene, camera } = stage;
  if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);  // sans bloquer la page
  else renderer.compile(scene, camera);
  const avant = [];
  scene.traverse((o) => {
    const g = o.geometry;
    avant.push(o, o.visible, o.count, g?.isInstancedBufferGeometry ? g.instanceCount : 0);
    o.visible = true;
    if (o.isInstancedMesh && !o.count) o.count = 1;
    if (g?.isInstancedBufferGeometry && !g.instanceCount) g.instanceCount = 1;
  });
  stage.render();
  for (let i = 0; i < avant.length; i += 4) {
    const o = avant[i], g = o.geometry;
    o.visible = avant[i + 1];
    if (o.isInstancedMesh) o.count = avant[i + 2];
    if (g?.isInstancedBufferGeometry) g.instanceCount = avant[i + 3];
  }
}

async function demarre() {
  const temps = {}, t0 = performance.now();
  let t1 = t0;
  const etape = async (nom, part) => { const t = performance.now(); temps[nom] = Math.round(t - t1); ui.loading(part); await souffle(); t1 = performance.now(); };
  ui.loading(0.05);
  await souffle();
  t1 = performance.now();
  const niveau = options.qualite === 'auto' ? NIVEAUX[autoQ.level] : { qualite: options.qualite, pixels: 1 };
  try {
    stage = createStage(canvas, { quality: niveau.qualite });
  } catch {
    ui.message('Pas d’image 3D', 'Ce navigateur ne peut pas afficher la 3D (WebGL est absent ou coupé). Essaie avec une version récente de Chrome, Firefox ou Safari.');
    return;
  }
  stage.setPixelRatioScale(niveau.pixels);
  await etape('scene', 0.15);
  forest = createForest(state.map, { quality: niveau.qualite });
  stage.scene.add(forest.group);
  await etape('foret', 0.5);
  hero = createHero();
  stage.scene.add(hero.group);
  await etape('soldat', 0.65);
  for (const w of state.wolves) { const l = createWolf({ coat: w.coat, size: w.size, id: w.id }); wolves.push(l); stage.scene.add(l.group); }
  fx = createFx(stage.scene, { map: state.map, quality: niveau.qualite, overlay: ui.overlay });
  cam = createCameraRig(stage.camera, state.map);
  touch = createTouch(canvas, {
    inStickZone: ui.stick.zone, onStick: ui.stick.draw,
    onDrag: (dx, dy) => cam.drag(dx, dy),
    onPinch: (f) => cam.zoom(f),
    onTap: (x, y) => {
      const r = canvas.getBoundingClientRect();
      const id = pickWolf(state, stage.camera, x - r.left, y - r.top, r.width, r.height);
      if (id != null) selectTarget(state, id);
    },
    onSpellKey: ui.pressSpell, onMenu: ui.toggleMenu, onNextTarget: cibleSuivante,
  });
  touch.setEnabled(false);
  extra.move = touch.axes;
  await etape('loups', 0.8);
  cam.snap(state);
  cam.orbit(true);
  anime(1 / 60);
  dessine(0);
  await etape('image', 0.9);
  await chauffe();
  await etape('prechauffe', 1);
  temps.total = Math.round(performance.now() - t0);
  __jeu.temps = temps;

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    perdu = true;
    ui.openMenu();
    ui.message('L’image s’est arrêtée', 'Le téléphone a repris de la mémoire. Le jeu revient tout seul dans un instant.');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    perdu = false; taille = true;      // la taille est remise à la prochaine image, qui redessine tout
    ui.message(null);
  });
  new ResizeObserver(() => { taille = true; }).observe(canvas);

  taille = true;
  avant = performance.now();
  pret = true;
  ui.loading(null);
  requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.remove('cache')));
}

// Prise pour les essais automatiques (tests/smoke.mjs) : lire l'état, avancer d'un pas exact.
const __jeu = window.__jeu = {
  get state() { return state; }, get pret() { return pret; }, get stage() { return stage; }, get cam() { return cam; },
  get fx() { return fx; }, get hero() { return hero; }, get wolves() { return wolves; }, get touch() { return touch; }, ui, options, autoQ,
  /** false : la boucle s'arrête, seul step() fait avancer le jeu. */
  get auto() { return auto; }, set auto(v) { auto = v; avant = performance.now(); },
  step(dt = 1 / 60, image = true) {
    if (taille) { taille = false; stage.resize(); }
    if (ui.paused) ui.update(state, extra); else avance(dt);
    if (image) dessine(dt);
  },
};

requestAnimationFrame(boucle);
demarre().catch((e) => {
  console.error(e);
  ui.message('Le jeu n’a pas pu démarrer', 'Recharge la page. Si ça recommence, essaie avec un autre navigateur.');
});
