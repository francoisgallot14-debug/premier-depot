// Bandes d'images : un geste, 8 à 12 instants côte à côte (node scripts/shot.mjs demo/animations.js --out test-output/animations --size 1600x900).
// Chaque bande a deux rangs : de côté, puis de dos comme dans le jeu.
import * as THREE from 'three';
import { createStage } from '../src/render/scene.js';
import { shared } from '../src/render/materials.js';
import { OBJETS } from '../src/core/objets.js';
import { SORTS } from '../src/core/data.js';
import { valide } from '../src/core/perso.js';
import { chargeHumains } from '../src/render/humains/index.js';
import { createHero } from '../src/render/hero.js';
import { BESTIAIRE } from '../src/core/bestiaire.js';
import { createEnnemi, createHabitant, HABITUDES } from '../src/render/figurant.js';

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
/** Un monstre factice : il annonce sa technique (ou donne son coup ordinaire) et la porte. */
export function monstre(espece, technique, id = 1) {
  const fiche = BESTIAIRE[espece], def = fiche.techniques[technique], m = { id, espece, x: 0, z: 0, yaw: 0, speed: 0, size: fiche.taille[1], mode: 'chase', modeT: 0, bite: null, technique: null, pare: 0, desequilibre: 0, effets: {}, deadT: 0 }, state = { map: null, hero: { x: 0, z: 3, alive: true } }, e = createEnnemi(m); scene.add(e.group);
  return { e, m, state, def, avance(t, vz = 0) { for (let n = Math.round(t / DT); n > 0; n--) { m.z += vz * DT; if (m.technique) m.technique.t += DT; if (m.bite && (m.bite.t += DT) >= m.bite.dur) m.bite = null; if (m.mode === 'dead') m.deadT += DT; e.update(DT, m, state); } }, annonce() { m.technique = { id: technique, def, t: 0, delai: def.delai, reste: 0, course: null, canal: 0 }; }, mord() { m.bite = { t: 0, hitAt: fiche.impact, dur: fiche.dureeGeste, tir: !!fiche.tir }; }, fin() { scene.remove(e.group); e.dispose(); } };
}
/** Une technique en n instants : l'annonce, le coup, la suite. */
function annonce(espece, technique, { n = 9, rang = 0, rangs = 1, ang = 0.35, haut = 0.2 } = {}) {
  const S = monstre(espece, technique), d = S.def.delai, T = [0.12, 0.35, 0.62, 0.9, 1].map((k) => k * d); while (T.length < n) T.push(d + (T.length - 4) * 0.07 * (T.length > 6 ? 1.7 : 1));
  S.avance(0.8); S.annonce(); let t = 0; T.slice(0, n).forEach((but, i) => { const fonce = S.def.fonce && but > d; if (fonce && !S.m.technique.course) S.m.technique.course = {}; S.avance(but - t, fonce ? S.def.fonce * 0.5 : 0); t = but; case_(n, rangs, i + rang * n, S.e.group, { ang, haut, dist: 8.4 }); }); S.fin();
}
export const P = (o = {}) => valide({ cheveux: 'raie', couleurCheveux: 'brun', ...o });
const SOLDAT = { perso: P({ barbe: 'courte' }), equipement: ensemble('mailles', { sans: ['tete'] }) }, ARCHER = { perso: P({ genre: 'femme', cheveux: 'tresse', couleurCheveux: 'roux' }), equipement: ensemble('affut', { famille: 'arc', sans: ['tete'] }) }, MAGE = { perso: P({ genre: 'femme', cheveux: 'chignon', couleurCheveux: 'noir' }), equipement: ensemble('encre', { famille: 'baton', sans: ['tete'] }) };
const V3 = 5.4;   // la course du jeu, en mètres par seconde
export const pret = lance();
async function lance() {
  await chargeHumains();
  const shot = (name, run) => ({ name, run() { renderer.setScissorTest(false); renderer.setClearColor(0x56666a); renderer.clear(); run(); } });
  const enGarde = (suite) => (S) => { S.h.inCombat = true; S.joue(1); suite?.(S); S.joue(DT); }, coup = (o, n, pas, ...c) => [o, n, enGarde((S) => S.coup(...c)), (S) => S.joue(pas)], foulee = (o, n, T, garde, vx, vz, vues) => [o, n, (S) => { S.h.inCombat = garde; S.joue(1.4, vx, vz); }, (S) => S.joue(T / (n - 1), vx, vz), vues];
  const incante = (o, id, dur, lache) => [o, 11, enGarde((S) => { S.h.incante = { id, t: 0, dur }; }), (S, i) => { if (i === 8) S.coup(id, 0, 0, lache); S.joue(i > 7 ? 0.08 : dur / 7); }];
  // nom : [qui, combien d'instants, ce qui précède, ce qui sépare deux instants, d'où on regarde]
  const BANDES = {
    'epee-course': foulee(SOLDAT, 9, 0.583, false, 0, V3), marche: foulee(SOLDAT, 9, 0.9, false, 0, 1.5), recul: foulee(SOLDAT, 9, 0.6, true, 0, -3.2), cote: foulee(SOLDAT, 9, 0.55, true, -4.6, 0, [{ ang: 0 }, { ang: Math.PI, haut: 0.42 }]),
    'epee-garde': [SOLDAT, 8, (S) => { S.joue(0.5); S.h.inCombat = true; }, (S) => S.joue(0.05), [{}, { ang: 0.4 }]],
    coup0: coup(SOLDAT, 11, 0.05, 'auto', 0), coup1: coup(SOLDAT, 11, 0.05, 'auto', 1), coup2: coup(SOLDAT, 11, 0.05, 'auto', 2), entaille: coup(SOLDAT, 11, 0.05, 'entaille'), grace: coup(SOLDAT, 11, 0.065, 'coup_de_grace'), bolas: coup(SOLDAT, 9, 0.05, 'bolas'),
    'arc-vif': coup(ARCHER, 11, 0.06, 'auto', 0, 0.28, 0.55), 'arc-vise': incante(ARCHER, 'tir_appuye', 1.1, 0.35), 'baton-tisse': incante(MAGE, 'boule_braise', 1.2, 0.4),
    'arc-bond': [ARCHER, 9, enGarde((S) => { S.h.bond = { t: 0, dur: 0.42, genre: 'derobade' }; }), (S, i) => S.joue(0.06, 0, i < 8 ? -8 / 0.42 : 0)],
    mort: [SOLDAT, 11, enGarde((S) => { S.h.alive = false; }), (S) => S.joue(0.125)], releve: [SOLDAT, 11, (S) => { S.h.alive = false; S.joue(2); S.h.alive = true; S.h.deadT = 0; S.joue(DT); }, (S) => S.joue(0.11)],
    charge: [SOLDAT, 11, enGarde((S) => { S.h.charge = {}; }), (S, i) => { if (i === 7) { S.h.charge = null; S.hero.onEvent({ type: 'charge_end' }, S.state); } S.joue(0.06, 0, i < 7 ? 21 : 0); }],
    tourbillon: [SOLDAT, 11, enGarde((S) => { S.h.whirl = { t: 0, dur: 3 }; }), (S, i) => S.joue(i > 8 ? 0.9 : 0.075)], parade: [SOLDAT, 9, enGarde((S) => S.hero.onEvent({ type: 'shield_start' }, S.state)), (S) => S.joue(0.08)],
  };
  for (const [f, o] of [['arc', ARCHER], ['baton', MAGE]]) {
    BANDES[`${f}-repos`] = [o, 8, (S) => S.joue(0.5), (S, i) => { if (i === 4) S.h.inCombat = true; S.joue(i > 3 ? 0.09 : 1.2); }, [{}, { ang: 0.5 }]];
    BANDES[`${f}-course`] = foulee(o, 9, 0.583, false, 0, V3); BANDES[`${f}-course-garde`] = foulee(o, 9, 0.583, true, 0, V3);
  }
  for (const k of ['fleche_plombee', 'piege', 'pluie_fleches', 'nasse']) BANDES[`arc-${k}`] = coup(ARCHER, 9, 0.065, k);
  for (const k of [0, 1, 2]) BANDES[`baton-auto${k}`] = coup(MAGE, 9, 0.06, 'auto', k, 0.24, 0.5);
  for (const k of ['onde_froide', 'colonne_feu', 'tombeau_glace']) BANDES[`baton-${k}`] = coup(MAGE, 9, 0.06, k);
  const joue = (nom, rang = 0, rangs = 1) => { const [o, ...reste] = BANDES[nom]; bande({ ...o, rang, rangs }, ...reste); };
  /** Plusieurs bandes sur la même planche. */
  const PLANCHES = { course: ['epee-course', 'arc-course', 'baton-course'], garde: ['epee-garde', 'arc-repos', 'baton-repos'], coups: ['coup0', 'coup1', 'coup2', 'entaille'], arc: ['arc-vif', 'arc-vise', 'arc-pluie_fleches', 'arc-bond'], baton: ['baton-auto1', 'baton-tisse', 'baton-onde_froide', 'baton-colonne_feu'] };
  const TECHNIQUES = [['brigand', 'taillade'], ['garde_dechu', 'coup_large'], ['chef_brigand', 'moulin'], ['chef_brigand', 'couteaux'], ['chef_brigand', 'sifflet'], ['capitaine', 'estoc'], ['capitaine', 'nappe'], ['capitaine', 'etoile'], ['capitaine', 'cri'], ['brigand_archer', 'fleche_lourde'], ['tireur_dechu', 'rafale']];
  const mobs = (rang = 0, rangs = 2, n = 2) => ['brigand', 'brigand_archer', 'chef_brigand', 'garde_dechu', 'tireur_dechu', 'capitaine'].forEach((e, i) => { for (let r = 0; r < n; r++) { const S = monstre(e, null, (r + 1) * 5 + i); S.m.mode = r || n < 2 ? 'chase' : 'idle'; S.avance(1); case_(6, rangs, i + (r + rang) * 6, S.e.group, { ang: 0.5 }); S.fin(); } });
  const gens = (rang = 0, rangs = 2) => Object.keys(HABITUDES).forEach((id, i) => [99, 2.6].forEach((z, r) => { const f = createHabitant(id).place(0, 0, 0), etat = { hero: { x: r ? 1.4 : 0, z } }; scene.add(f.group); for (let n = 0; n < (r ? 32 : 90); n++) f.update(DT, etat); case_(10, rangs, i + (r + rang) * 10, f.group, { ang: 0.45 }); scene.remove(f.group); f.dispose(); }));
  window.__shots = [
    ...Object.entries(PLANCHES).map(([nom, l]) => shot(nom, () => l.forEach((b, i) => joue(b, i, l.length)))),
    shot('figurants', () => { gens(0, 6); mobs(2, 6, 1); [['brigand', 'taillade'], ['garde_dechu', 'coup_large'], ['capitaine', 'estoc']].forEach(([e, t], i) => annonce(e, t, { rang: 3 + i, rangs: 6 })); }),
    ...Object.keys(BANDES).map((nom) => shot(nom, () => joue(nom))), ...TECHNIQUES.map(([e, t]) => shot(`mob-${t}`, () => annonce(e, t))), shot('mobs', () => mobs()), shot('gens', () => gens()),
  ];
}
