// Le bestiaire à l'image : banque, poses, gestes, toucher du doigt.   node --test tests/betes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { BESTIAIRE } from '../src/core/bestiaire.js';
import { createGame, update } from '../src/core/index.js';
import { chargeBetes, betesPretes, createBete, estBete, gabarit, ESPECES, LOUPS, ESPECES_DESSINEES } from '../src/render/betes/index.js';
import { especeDe } from '../src/render/betes/corps.js';
import BANQUE from '../src/render/betes/banque.js';
import { pickWolf } from '../src/render/picking.js';

await chargeBetes();
const HUMAINS = ['brigand', 'brigand_archer', 'chef_brigand', 'garde_dechu', 'tireur_dechu', 'capitaine'];
const CHEFS = new Set(['roi_vesse', 'vouivre']);
const plat = { height: () => 0 }, HERO = { x: 1, z: 5, alive: true }, DT = 1 / 60;
const mob = (espece, o = {}) => ({ id: 1, espece, x: 0, z: 0, yaw: 0, size: 1, coat: 0, mode: 'chase', haut: BESTIAIRE[espece].hauteur || 0, effets: {}, hurtT: 9, deadT: 0, ...o });
/** Tous les nombres qui partent à l'écran sont-ils de vrais nombres ? */
function sain(b, quoi) {
  b.group.updateMatrixWorld(true);
  b.group.traverse((o) => { for (const v of o.matrixWorld.elements) assert.ok(Number.isFinite(v), `${quoi} : matrice cassée`); });
  const p = b.headPosition(new Vector3()); assert.ok([p.x, p.y, p.z].every(Number.isFinite), `${quoi} : tête perdue`);
  return p;
}

test('la banque se lit sans réseau et tient dans la page', () => {
  assert.ok(betesPretes());
  assert.ok(BANQUE.length < 1.2e6, `${BANQUE.length} caractères`);
  for (const e of Object.keys(ESPECES)) {
    const E = especeDe(e), tri = E.idx.length / 3;
    assert.ok(tri <= (CHEFS.has(e) ? 7000 : 3500), `${e} : ${tri} triangles`);
    assert.ok(E.clips.mort && (E.clips.repos || E.clips.vol), `${e} : animations`);
  }
});

test('toutes les bêtes du jeu sont dessinées, et seulement elles', () => {
  assert.deepEqual(Object.keys(BESTIAIRE).filter((e) => !HUMAINS.includes(e)).sort(), [...ESPECES_DESSINEES].sort());
  for (const h of HUMAINS) { assert.ok(!estBete(h)); assert.throws(() => createBete({ espece: h })); }
});

test('chaque technique et chaque tir a son geste', () => {
  for (const [e, F] of Object.entries(ESPECES)) {
    const B = BESTIAIRE[e];
    for (const id of Object.keys(B.techniques)) assert.ok(F.gestes[id], `${e} : « ${id} » n'a pas de geste`);
    assert.ok(F.gestes[B.tir ? 'tir' : 'morsure'] || F.gestes.morsure, `${e} : attaque ordinaire`);
  }
});

test('un objet minimal suffit, sans carte ni héros', () => {
  for (const e of ESPECES_DESSINEES) {
    const b = createBete({ espece: e, x: 3, z: -2, yaw: 1 }), etat = { map: plat, hero: HERO };
    for (let i = 0; i < 5; i++) b.update(DT, { espece: e, id: 1, x: 3, z: -2, yaw: 1 }, e in LOUPS ? etat : null);
    sain(b, e); assert.ok(b.rayon > 0 && b.hauteur > 0); b.setOmbre(false); b.setContour(false); b.dispose();
  }
});

test('deux appels de dessin par bête, géométrie partagée', () => {
  for (const e of ESPECES_DESSINEES) {
    const a = createBete(mob(e)), b = createBete(mob(e, { id: 2 })), A = [], B = [];
    a.group.traverse((o) => o.isMesh && A.push(o)); b.group.traverse((o) => o.isMesh && B.push(o));
    assert.equal(A.length, 2, e); assert.equal(A[0].geometry, B[0].geometry, e); assert.notEqual(A[0].material, B[0].material, e);
    a.dispose(); b.dispose();
  }
});

test('morte, sa tête descend, la bête s’efface, puis revient entière', () => {
  for (const e of ESPECES_DESSINEES) {
    const m = mob(e), b = createBete(m), S = { map: plat, hero: HERO };
    for (let i = 0; i < 30; i++) b.update(DT, m, S);
    const haut = sain(b, e).y;
    m.mode = 'dead'; m.haut = 0;
    for (let i = 0; i < 90; i++) { m.deadT += DT; b.update(DT, m, S); }
    assert.ok(sain(b, e).y < haut, `${e} reste debout`);
    m.deadT = 60; b.update(DT, m, S);
    m.mode = 'chase'; m.deadT = 0; m.haut = BESTIAIRE[e].hauteur;
    for (let i = 0; i < 90; i++) b.update(DT, m, S);
    assert.ok(Math.abs(sain(b, e).y - haut) < haut * 0.25, `${e} ne s'est pas relevé`);
    b.dispose();
  }
});

test('le geste de Croc-Gris le soulève quand il bondit', () => {
  const m = mob('croc_gris', { size: 1.9 }), b = createBete(m), S = { map: plat, hero: HERO }, p = new Vector3();
  for (let i = 0; i < 20; i++) b.update(DT, m, S);
  const sol = b.bodyPosition(p).y; m.haut = 1.5; m.saut = { t: 0.25, dur: 0.55 };
  for (let i = 0; i < 20; i++) b.update(DT, m, S);
  assert.ok(b.bodyPosition(p).y > sol + 1); b.dispose();
});

test('de vrais combats dans les trois zones, sans un nombre cassé', () => {
  for (const [zone, niveau] of [['foret', 5], ['marais', 9], ['cols', 14]]) {
    const s = createGame({ seed: 7, zone, niveau, ouvert: true }), h = s.hero, vues = new Map(), vus = new Set();
    for (const cible of s.mobs.filter((m, i, l) => estBete(m.espece) && l.findIndex((n) => n.espece === m.espece) === i)) {
      h.x = cible.x + 3; h.z = cible.z; vus.add(cible.espece);
      for (let i = 0; i < 240; i++) {
        const ev = update(s, { x: 0, z: 0 }, DT); h.hp = h.maxHp; h.alive = true;
        for (const m of s.mobs) if (estBete(m.espece) && !vues.has(m.id) && Math.hypot(m.x - h.x, m.z - h.z) < 25) vues.set(m.id, createBete(m));
        for (const e of ev) for (const b of vues.values()) b.onEvent(e);
        for (const m of s.mobs) vues.get(m.id)?.update(DT, m, s);
      }
      for (const [id, b] of vues) sain(b, `${zone} ${id} ${b.espece}`);
    }
    assert.ok(vus.size >= 4, zone); for (const b of vues.values()) b.dispose();
  }
});

// ───────── toucher du doigt ─────────

const W = 390, H = 844;
function scene(mobs) {
  const camera = new PerspectiveCamera(62, W / H, 0.1, 200); camera.position.set(0, 4.5, -7); camera.lookAt(0, 1.2, 3); camera.updateMatrixWorld();
  return [{ map: plat, mobs, hero: HERO }, camera];
}
const ecran = (camera, x, y, z) => { const v = new Vector3(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

test('on touche une bête ou un humain, à sa taille et à sa hauteur', () => {
  for (const e of Object.keys(BESTIAIRE)) {
    const m = mob(e, { x: 0, z: 6 }), [s, c] = scene([m]), G = gabarit(e);
    assert.equal(pickWolf(s, c, ...ecran(c, 0, m.haut + G.hauteur * 0.5, 6), W, H), 1, e);
    assert.equal(pickWolf(s, c, ...ecran(c, 0, m.haut + G.hauteur * 0.95, 6), W, H), 1, `${e} : la tête`);
    m.mode = 'dead'; assert.equal(pickWolf(s, c, ...ecran(c, 0, 0.5, 6), W, H), null, `${e} : mort`);
  }
});

test('la Vouivre en l’air se touche là où elle est', () => {
  const m = mob('vouivre', { z: 14, haut: 6 }), [s, c] = scene([m]);
  assert.equal(pickWolf(s, c, ...ecran(c, 0, 7.5, 14), W, H), 1);
  assert.equal(pickWolf(s, c, ...ecran(c, 0, 0, 14), W, H), null);
});

test('la cible en cours cède la place, et celui de devant passe avant', () => {
  const yeti = mob('yeti', { id: 1, z: 6 }), renard = mob('renard', { id: 2, x: 0.3, z: 7.5 }), [s, c] = scene([yeti, renard]), doigt = ecran(c, 0.2, 0.8, 6.5);
  assert.equal(pickWolf(s, c, ...doigt, W, H), 1);
  assert.equal(pickWolf(s, c, ...doigt, W, H, 1), 2);
  assert.equal(pickWolf(s, c, 5, 5, W, H), null);
});
