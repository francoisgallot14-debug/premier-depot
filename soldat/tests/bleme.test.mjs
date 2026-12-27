// La Blême à l'image, sans écran : le masque que lisent les matières du décor, son recul, ses nappes, et ce qu'il en reste après.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { creeBrume } from '../src/core/brume.js';
import { createGame } from '../src/core/index.js';
import { bordure, createBleme, peindreNuee } from '../src/render/bleme.js';
import { BLEME, BLEME_GLSL, HEURE_BLEME, QUALITES } from '../src/render/scene.js';
import { characterMaterial, outlineMaterial } from '../src/render/materials.js';

const reel = THREE.DataUtils.fromHalfFloat, uBl = BLEME.uBl.value, bord = BLEME.uBlemeD.value;
const petite = creeBrume([[0, 0, 24]], 'a'), grande = creeBrume([[0, 0, 24], [0, 40, 20]], 'b', petite), troisieme = creeBrume([[0, 0, 24], [0, 40, 20], [50, 0, 18]], 'c', grande);
const carte = (brume) => ({ brume, radius: 88, refuge: { x: 0, z: 0 }, height: () => 0 }), partie = (x = 0, z = 0) => ({ hero: { x, z } });
/** Distance au bord que lisent les matières, en (x, z) (multiples de 2) : à ce moment du recul. */
const lue = (x, z) => { const q = ((z + 110) / 2 * 111 + (x + 110) / 2) * 2, d = bord.image.data; return reel(d[q]) * (1 - uBl[1]) + reel(d[q + 1]) * uBl[1]; };
const nappes = (scene) => scene.getObjectByName('bleme_bord');
const attend = (b, s, etat = partie()) => { for (let t = 0; t < s; t += 1 / 60) b.update(1 / 60, etat); };

test('sans brume : rien à calculer, rien à dessiner', () => {
  const scene = new THREE.Scene(), b = createBleme(scene, carte(null));
  attend(b, 1); b.maj(carte(null), true); b.setQuality('economie');
  assert.equal(uBl[0], 0); assert.equal(scene.children.length, 0);
  b.dispose();
});

test('le masque dit la même chose que les règles, dès l’ouverture de la zone', () => {
  const b = createBleme(new THREE.Scene(), carte(grande));
  assert.equal(uBl[0], 1); assert.equal(uBl[1], 1); assert.equal(uBl[2], 0);
  for (const [x, z] of [[0, 0], [0, 24], [0, 60], [30, 0], [-70, -70], [12, 44]]) assert.ok(Math.abs(lue(x, z) - grande.dist(x, z)) < 0.07, `${x}, ${z} : ${lue(x, z)} au lieu de ${grande.dist(x, z)}`);
  b.dispose();
});

test('la partie qui commence est fermée autour de la clairière', () => {
  const s = createGame({ seed: 7 }), scene = new THREE.Scene(), b = createBleme(scene, s.map);
  assert.ok(s.map.brume); assert.ok(lue(0, 0) < -15); assert.ok(lue(0, 40) > 8); assert.ok(nappes(scene).geometry.instanceCount > 0);
  b.dispose();
});

test('un coin s’ouvre : elle recule en 3 s environ, sans jamais revenir', () => {
  const m = carte(petite), scene = new THREE.Scene(), b = createBleme(scene, m);
  m.brume = grande; b.maj(m, true);
  let d = lue(0, 40), t = 0;
  assert.ok(Math.abs(d - petite.dist(0, 40)) < 0.07, 'elle part du bord d’avant');
  while (uBl[1] < 1 && t < 10) { b.update(1 / 60, partie()); t += 1 / 60; const n = lue(0, 40); assert.ok(n <= d + 1e-6); d = n; if (t > 1 && t < 2) assert.ok(uBl[2] > 0.5, 'elle se déchire'); }
  assert.ok(t > 2.4 && t < 3.6, `${t.toFixed(1)} s`); assert.ok(Math.abs(d - grande.dist(0, 40)) < 0.07); assert.equal(uBl[2], 0); assert.equal(uBl[0], 1);
  assert.ok(Math.abs(lue(-60, 0) - petite.dist(-60, 0)) < 0.07, 'ailleurs, rien ne bouge');
  b.dispose();
});

test('deux annonces du même coin : un seul recul ; un autre coin en plein recul : pas de saut', () => {
  const m = carte(petite), scene = new THREE.Scene(), b = createBleme(scene, m);
  m.brume = grande; b.maj(m, true); attend(b, 1);
  const k = uBl[1], v = bord.version; b.maj(m, true);
  assert.equal(uBl[1], k); assert.equal(bord.version, v);
  const avant = [lue(0, 40), lue(50, 0)];
  m.brume = troisieme; b.maj(m, true);
  [lue(0, 40), lue(50, 0)].forEach((d, i) => assert.ok(Math.abs(d - avant[i]) < 0.1, `${avant[i]} → ${d}`));
  attend(b, 4); assert.ok(Math.abs(lue(50, 0) - troisieme.dist(50, 0)) < 0.07);
  b.dispose();
});

test('maj sans animation : tout de suite. Plus de brume : elle s’efface, puis ne coûte plus rien', () => {
  const m = carte(petite), scene = new THREE.Scene(), b = createBleme(scene, m);
  m.brume = grande; b.maj(m, false); assert.equal(uBl[1], 1); assert.ok(lue(0, 40) < -15);
  m.brume = null; b.maj(m, true); assert.equal(uBl[0], 1);
  let p = 1; for (let t = 0; t < 4; t += 1 / 60) { b.update(1 / 60, partie()); assert.ok(uBl[0] <= p && uBl[0] > p - 0.05, 'peu à peu'); p = uBl[0]; }
  assert.equal(uBl[0], 0); assert.equal(nappes(scene).visible, false);
  m.brume = petite; b.maj(m, false); assert.equal(uBl[0], 1); m.brume = null; b.maj(m, false); assert.equal(uBl[0], 0); assert.equal(nappes(scene).visible, false);
  b.dispose();
});

test('dispose rend tout et laisse le monde ouvert', () => {
  const m = carte(petite), scene = new THREE.Scene(), b = createBleme(scene, m); let rendus = 0;
  const v = nappes(scene); v.geometry.addEventListener('dispose', () => rendus++); v.material.addEventListener('dispose', () => rendus++);
  m.brume = grande; b.maj(m, true); attend(b, 1); b.dispose(); b.dispose();
  assert.equal(rendus, 2); assert.equal(scene.children.length, 0); assert.equal(uBl[0], 0); assert.equal(uBl[2], 0);
});

test('les nappes : au bord, du côté fermé, bien espacées ; moins en économie ; les plus proches du héros', () => {
  const l = bordure(grande, 88);
  assert.ok(l.length > 15);
  l.forEach((p, i) => {
    assert.ok(Math.abs(grande.dist(p.x, p.z) - 2) < 1); assert.ok(grande.dist(p.x + p.nx * 2, p.z + p.nz * 2) > grande.dist(p.x, p.z) + 0.5, 'n va vers la brume');
    for (const q of l.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 5);
  });
  assert.ok(bordure(creeBrume([[80, 0, 24]]), 88).every((p) => Math.hypot(p.x, p.z) <= 92), 'pas au bout du monde');
  const scene = new THREE.Scene(), b = createBleme(scene, carte(grande), { quality: 'belle' }), g = nappes(scene).geometry;
  assert.equal(g.instanceCount, QUALITES.belle.nappes);
  b.setQuality('economie'); assert.equal(g.instanceCount, QUALITES.economie.nappes); assert.ok(QUALITES.economie.nappes < QUALITES.belle.nappes / 2);
  attend(b, 0.1, partie(0, 55)); for (let i = 0; i < g.instanceCount; i++) assert.ok(g.attributes.aP.getZ(i) > 40);
  b.dispose();
});

test('le relief est doux, varié et sans couture', () => {
  const { data, width: n } = BLEME.uNuee.value.image; peindreNuee();
  const h = (i, j) => data[(((j + n) % n) * n + ((i + n) % n)) * 2]; let bas = 255, haut = 0, saut = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { bas = Math.min(bas, h(i, j)); haut = Math.max(haut, h(i, j)); saut = Math.max(saut, Math.abs(h(i, j) - h(i - 1, j)), Math.abs(h(i, j) - h(i, j - 1))); }
  assert.ok(haut - bas > 150, `relief trop plat : ${bas} à ${haut}`); assert.ok(saut < 40, `une marche de ${saut}`);
});

test('les personnages, les bêtes et leurs contours n’y sont jamais', () => {
  assert.match(BLEME_GLSL, /dansLaBleme/);
  for (const m of [characterMaterial(), outlineMaterial()]) {
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.toon.vertexShader, fragmentShader: THREE.ShaderLib.toon.fragmentShader };
    if (m.isShaderMaterial) assert.match(m.fragmentShader, /#define HORS_BLEME/); else { m.onBeforeCompile(s); assert.match(s.fragmentShader, /#define HORS_BLEME/); }
  }
});

test('son horloge revient à zéro sans que rien ne saute : tout a fait un nombre entier de tours', () => {
  const scene = new THREE.Scene(), b = createBleme(scene, carte(petite)), voiles = scene.getObjectByName('bleme_bord').material.vertexShader, entier = (v, quoi) => assert.ok(Math.abs(v - Math.round(v)) < 1e-3 && Math.abs(v) >= 1, `${quoi} : ${v} tours`);
  const defile = [...BLEME_GLSL.matchAll(/t \* vec2\(([-\d.]+), ([-\d.]+)\)/g)]; assert.equal(defile.length, 2); for (const [, x, y] of defile) { entier(x * HEURE_BLEME, 'la nuée'); entier(y * HEURE_BLEME, 'la nuée'); }
  const lueur = BLEME_GLSL.match(/sin\(uBl\[0\]\.w \* ([\d.]+)/); entier((lueur[1] * HEURE_BLEME) / (2 * Math.PI), 'la lueur');
  const k = +voiles.match(/float t = uBl\[0\]\.w \* ([\d.]+)/)[1], sinus = [...voiles.matchAll(/sin\(t \* ([\d.]+)\)/g)]; assert.equal(sinus.length, 3); for (const [, v] of sinus) entier((v * k * HEURE_BLEME) / (2 * Math.PI), 'une nappe');
  for (const [, v] of voiles.matchAll(/[+-] t \* ([\d.]+)/g)) entier(v * k * HEURE_BLEME, 'l’image d’une nappe');
  b.dispose();
});
