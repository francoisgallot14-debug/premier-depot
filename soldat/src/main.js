// Assemblage : démarrage, boucle du jeu, doigts → règles → images. Les chiffres du jeu sont dans core/data.js.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three';
import { createGame, update, selectTarget, cycleTarget, castSpell, revive, commandes, RAISONS } from './core/index.js';
import { shared } from './render/materials.js';
import { createStage } from './render/scene.js';
import { createForest } from './render/forest.js';
import { createHero } from './render/hero.js';
import { createWolf } from './render/wolf.js';
import { createCameraRig, loupEnFace } from './render/camera.js';
import { createFx } from './render/fx.js';
import { pickWolf } from './render/picking.js';
import { createUi } from './ui/ui.js';
import { createTouch } from './ui/touch.js';
import { createAutoQuality, NIVEAUX } from './quality.js';

const LOIN = 45;            // au-delà, un loup est perdu dans la brume : ni dessiné, ni animé
const LOIN_OMBRE = 17;      // son ombre n'est calculée que près du soldat
const DEGAGE = 9;           // le décor s'efface aussi devant le loup qu'on combat, jusqu'à cette distance
const LOIN_CONTOUR = 22;    // et son contour sombre ne se voit plus dans la brume
const RETARD_DOIGT = 0.12;  // temps entre l'image que l'œil a vue et le doigt qui se pose
const MS_MIN = 10.5;        // écran à 120 images/s : on en dessine une sur deux, le téléphone chauffe moins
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
  onNextTarget: () => cibleSuivante(),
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
const ordres = { avance: 0, cote: 0, tourne: 0, incline: 0 };   // les deux joysticks, traduits en commandes
const champ = new Frustum(), _vp = new Matrix4(), _boule = new Sphere(new Vector3(), 3);
let ralenti = 0, redessine = false;

/** Les règles avancent de dt, puis tout ce qui se voit suit. */
function avance(dt) {
  commandes(touch.gauche, touch.droite, ordres);
  cam.incline(ordres.incline, dt);
  let dtJeu = dt;
  if (ralenti > 0) { const r = Math.min(ralenti, dt); ralenti -= r; dtJeu = dt - r * (1 - ARRET_VITESSE); }
  const evenements = update(state, ordres, dtJeu);
  for (let i = 0; i < evenements.length; i++) {
    const e = evenements[i];
    hero.onEvent(e, state);
    if (e.type === 'hit') {
      if (e.target !== 'hero') refs.wolf(e.target)?.onEvent(e);
      if (e.kill && e.source !== 'saignement') ralenti = ARRET;
    }
    if (e.type === 'pas_en_face') ui.say(RAISONS.pas_en_face);
    fx.onEvent(e, state, refs);
  }
  anime(dtJeu, dt);
}

function anime(dt, dtCam = dt) {
  hero.update(dt, state);
  champ.setFromProjectionMatrix(_vp.multiplyMatrices(stage.camera.projectionMatrix, stage.camera.matrixWorldInverse));
  const h = state.hero;
  extra.wolfSeen = false;
  for (let i = 0; i < wolves.length; i++) {
    const w = state.wolves[i], vue = wolves[i], d = Math.hypot(w.x - h.x, w.z - h.z);
    _boule.center.set(w.x, state.map.height(w.x, w.z) + 0.6, w.z);
    vue.group.visible = d < LOIN && champ.intersectsSphere(_boule);
    if (vue.group.visible && d < 20 && w.mode !== 'dead') extra.wolfSeen = true;
    vue.rig.mesh.castShadow = d < LOIN_OMBRE;
    vue.rig.outline.visible = d < LOIN_CONTOUR;
    vue.update(dt, w, state);
  }
  cam.update(dtCam, state);
  stage.camera.updateMatrixWorld();
  const vue = film[++image % film.length];
  vue.t = horloge += dtCam;
  vue.matrixWorld.copy(stage.camera.matrixWorld);
  fx.update(dt, state, refs, stage.camera);
  ui.update(state, extra);
}
// Où était la caméra aux dernières images (voir loupSous)
const film = Array.from({ length: 16 }, () => ({ t: 0, matrixWorld: new Matrix4(), matrixWorldInverse: new Matrix4() }));
let image = 0, horloge = 0;
const extra = { move: null, look: null, wolfSeen: false };     // ce que l'interface doit savoir en plus de l'état

const face = { x: 0, z: 0, combat: 0 };            // le loup en face, par rapport au soldat (en douceur)

function dessine(dt) {
  const h = state.hero, y = state.map.height(h.x, h.z);
  shared.uTime.value += dt;
  shared.uHero.value.set(h.x, y + 1, h.z);
  shared.uEye.value.copy(stage.camera.position);
  // le décor s'efface aussi devant le loup qu'on combat ; hors combat, ce point rejoint le soldat
  const v = h.alive ? loupEnFace(state) : null, w = v && Math.hypot(v.x - h.x, v.z - h.z) < DEGAGE ? v : null, k = 1 - Math.exp(-7 * dt);
  face.x += ((w ? w.x - h.x : 0) - face.x) * k; face.z += ((w ? w.z - h.z : 0) - face.z) * k;
  face.combat += ((w ? 1 : 0) - face.combat) * k;
  shared.uCible.value.set(h.x + face.x, y + 1 - 0.3 * face.combat, h.z + face.z, face.combat);
  stage.follow(h.x, y, h.z);
  forest.update(dt, h.x, h.z, stage.camera);
  stage.render();
}

// ───────────────────────── La boucle ─────────────────────────
let avant = 0;
function boucle(t) {
  requestAnimationFrame(boucle);
  const ms = t - avant;
  if (ms >= 0 && ms < MS_MIN && !redessine && !taille) return;
  avant = t;
  if (!pret || perdu || !auto || document.hidden || ms <= 0) return;
  if (taille) { taille = false; stage.resize(); cam.update(1e-4, state); redessine = true; autoQ.skip(); }
  const dt = Math.min(PAS_MAX, ms / 1000);
  if (ui.paused) {                              // menu : l'image reste, rien ne bouge
    ui.update(state, extra);
    if (redessine) { redessine = false; dessine(0); }
    autoQ.skip();
    return;
  }
  // avant de dessiner : changer la taille de l'image l'efface
  if (options.qualite === 'auto') autoQ.frame(ms, !state.hero.inCombat);
  redessine = false;
  avance(dt);
  dessine(dt);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) ui.openMenu(); else { avant = performance.now(); autoQ.skip(); }
});
addEventListener('pagehide', () => ui.openMenu());

/**
 * Le loup sous le doigt, ou null. Quand la caméra tourne vite, le doigt vise l'image d'il y a un instant :
 * s'il n'y a personne dessous maintenant, on regarde qui était là à ce moment-là.
 */
function loupSous(x, y) {
  const r = canvas.getBoundingClientRect(), qui = (c) => pickWolf(state, c, x - r.left, y - r.top, r.width, r.height, state.hero.targetId);
  const avant = film.reduce((a, f) => (Math.abs(horloge - f.t - RETARD_DOIGT) < Math.abs(horloge - a.t - RETARD_DOIGT) ? f : a));
  avant.projectionMatrix = stage.camera.projectionMatrix;
  return qui(stage.camera) ?? qui(avant);
}

/** Bouton de droite (ou Tab au clavier) : le loup suivant. */
const cibleSuivante = () => cycleTarget(state, cam.yaw);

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

/** Le téléphone peut reprendre la mémoire de l'image à tout moment, même pendant le chargement. */
function ecoutePerte() {
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    perdu = true;
    ui.openMenu();
    ui.message('L’image s’est arrêtée', 'Le téléphone a repris de la mémoire. Le jeu revient tout seul dans un instant.', 4);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!pret) { location.reload(); return; }   // en plein chargement : on reprend tout
    perdu = false; taille = true;      // la taille est remise à la prochaine image, qui redessine tout
    ui.message(null);
  });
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
  ecoutePerte();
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
    stickZone: ui.stick.zone, onStick: ui.stick.draw,
    // hors des joysticks : regarder autour de soi sans tourner le soldat ; tant que le doigt reste posé, la caméra ne revient pas
    onDrag: (dx, dy) => cam.drag(dx, dy),
    onDragEnd: () => cam.release(),
    onPinch: (f) => cam.zoom(f),
    // le loup est cherché quand le doigt se pose : quand il se lève, la caméra a pu tourner
    onPress: loupSous,
    onTap: (x, y, vu) => { const id = vu ?? loupSous(x, y); if (id != null) selectTarget(state, id); },
    onSpellKey: ui.pressSpell, onMenu: ui.toggleMenu, onNextTarget: cibleSuivante,
  });
  touch.setEnabled(false);
  extra.move = touch.gauche; extra.look = touch.droite;
  await etape('loups', 0.8);
  cam.snap(state);
  cam.orbit(true);
  anime(1 / 60);
  dessine(0);
  await etape('image', 0.9);
  // les deux qualités, celle du téléphone en dernier : passer de l'une à l'autre en plein combat ne doit rien bloquer
  for (const q of [niveau.qualite === 'belle' ? 'economie' : 'belle', niveau.qualite]) { metNiveau(q, niveau.pixels); dessine(0); await chauffe(); }
  await etape('prechauffe', 1);
  temps.total = Math.round(performance.now() - t0);
  __jeu.temps = temps;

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
  ui.message('Le jeu n’a pas pu démarrer', 'Recharge la page. Si ça recommence, essaie avec un autre navigateur.', 0);
});
