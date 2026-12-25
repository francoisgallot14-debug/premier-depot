// Le décor des trois mondes, sans écran : tables complètes, chaque accessoire de la carte a son modèle, formes saines, lumières et coffres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMap } from '../src/core/map.js';
import { createRng } from '../src/core/rng.js';
import { ZONES } from '../src/core/zones.js';
import { THEMES } from '../src/render/decor/themes.js';
import { palette, Pate } from '../src/render/decor/outils.js';
import { ARBRES } from '../src/render/decor/arbres.js';
import { MODELES, POINTS, batir, basculer } from '../src/render/decor/accessoires.js';
import { GENRES, creerFeux } from '../src/render/decor/feux.js';
import { creerTresors, dessinDe } from '../src/render/decor/tresors.js';
import { geoTour, TOUR } from '../src/render/decor/veilleuse.js';
import { cuireEau } from '../src/render/decor/sol.js';
import { ecartCime, regleRond, TRONC } from '../src/render/decor/cime.js';
import { Lot, sansCime } from '../src/render/decor/lots.js';
import { shared } from '../src/render/materials.js';

const MONDES = Object.keys(THEMES), CARTES = Object.fromEntries(Object.keys(ZONES).map((id) => [id, createMap(id)]));
const saine = (geo, nom) => { for (const cle of ['position', 'normal', 'color']) for (const v of geo.attributes[cle].array) assert.ok(Number.isFinite(v), `${nom} : ${cle} abîmé`); };
/** Mêmes clés, aux mêmes endroits (les listes comptent pour une valeur). */
const forme = (o, p = '') => (o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).sort().flatMap((k) => forme(o[k], `${p}.${k}`)) : [p]);
const bati = (id, eteint = () => false) => { const m = CARTES[id], T = THEMES[ZONES[id].theme]; return batir(m, T, palette(T.couleurs), { sol: m.height, nu: m.terrain, eau: () => -Infinity, eteint }); };

test('chaque zone a son monde, et les mondes ont les mêmes réglages de couleurs, de sol et de lumière', () => {
  for (const z of Object.values(ZONES)) assert.ok(THEMES[z.theme], `${z.id} : monde inconnu`);
  const absentes = { cols: ['.fougere', '.plante'] };                    // ni fougères ni plantes grasses dans la neige
  for (const id of MONDES) for (const table of ['couleurs', 'lumiere', 'horizon']) assert.deepEqual(forme(THEMES[id][table]), forme(THEMES.foret[table]).filter((k) => !absentes[id]?.includes(k)), `${id}.${table}`);
});

test('chaque arbre de la carte a un modèle dans son monde', () => {
  for (const [id, m] of Object.entries(CARTES)) {
    const T = THEMES[ZONES[id].theme];
    for (const t of new Set(m.trees.map((q) => q.type))) for (const nom of T.arbres[t] || [t]) assert.ok(ARBRES[nom], `${id} : ${t} devient ${nom}, qui n’existe pas`);
    for (const nom of T.dehors) assert.ok(ARBRES[nom], `${id} : au loin, ${nom}`);
  }
});

test('chaque accessoire de la carte est dessiné', () => {
  for (const [id, m] of Object.entries(CARTES)) for (const p of m.props) assert.ok(MODELES[p.type] || p.type === 'veilleuse' || (p.type === 'pont_bois' && m.pontons.length), `${id} : pas de modèle pour « ${p.type} »`);
  for (const type of Object.values(POINTS)) assert.ok(MODELES[type], type);
});

test('les modèles sont sains, posés au sol et sans excès de triangles', () => {
  for (const id of MONDES) {
    const T = THEMES[id], C = palette(T.couleurs);
    for (const [nom, M] of Object.entries(MODELES)) for (let v = 0; v < M.variantes; v++) {
      const m = new Pate(); M.fab(m, C, v, createRng(5), T);
      const g = m.finir(); saine(g, `${id}/${nom}`); g.computeBoundingBox();
      assert.ok(g.index.count / 3 < 2600, `${nom} : ${g.index.count / 3} triangles`);
      assert.ok(g.boundingBox.min.y < 0.25 && g.boundingBox.min.y > -1.6, `${nom} flotte ou s’enfonce : ${g.boundingBox.min.y}`);
      for (const [genre] of M.lumieres || []) assert.ok(GENRES[genre], `${nom} : lumière « ${genre} »`);
    }
  }
});

test('les accessoires d’une zone tiennent en peu de paquets, et les feux froids sont éteints', () => {
  for (const id of Object.keys(ZONES)) {
    const B = bati(id); let tri = 0;
    for (const p of B.paquets) { saine(p.geo, id); tri += p.total / 3; assert.ok(p.gros <= p.total); }
    assert.ok(B.paquets.length < 60 && tri < 160000, `${id} : ${B.paquets.length} paquets, ${tri} triangles`);
    assert.ok(B.lumieres.length < 80, `${id} : ${B.lumieres.length} lumières`);
    assert.ok(bati(id, () => true).lumieres.every((l) => !l.allume));
  }
});

test('basculer éteint puis rallume exactement les mêmes sommets', () => {
  const l = bati('foret').lumieres.find((q) => q.type === 'lanterne'), avant = Array.from(l.geo.attributes.aUvk.array);
  basculer(l.geo, l.de, l.a, false);
  assert.notDeepEqual(Array.from(l.geo.attributes.aUvk.array), avant);
  basculer(l.geo, l.de, l.a, true);
  assert.deepEqual(Array.from(l.geo.attributes.aUvk.array), avant);
});

test('la Veilleuse dépasse les arbres', () => {
  const { geo, fenetres } = geoTour(palette(THEMES.cols.couleurs)); saine(geo, 'tour'); geo.computeBoundingBox();
  assert.ok(geo.boundingBox.max.y > 15 && TOUR.flamme > TOUR.cuve && fenetres[1] > fenetres[0]);
});

test('coffres et objets suivent la liste du jeu : ajoutés, ouverts, retirés', () => {
  const groupe = new THREE.Group(), feux = creerFeux(20), mat = new THREE.MeshBasicMaterial();
  const T = creerTresors(groupe, palette(THEMES.foret.couleurs), mat, () => 0, feux), pas = (s) => { for (let t = 0; t < s; t += 0.05) { T.update(0.05, 0, 0, true); feux.update(0.05, 0, 0); } };
  const coffres = [{ id: 'a', x: 1, z: 1, rot: 0, rare: false, ouvert: false }, { id: 'b', x: 4, z: 1, rot: 1, rare: true, ouvert: false }], objets = [{ uid: 'p', objet: 'page', x: 2, z: 2 }];
  T.synchroniser(coffres, objets); pas(0.2);
  assert.equal(groupe.children.length, 3); assert.equal(feux.liste.length, 3);
  coffres[0].ouvert = true; T.synchroniser(coffres, objets); pas(2.2);
  assert.ok(Math.abs(T.coffres[0].haut.rotation.x) > 1.2, 'le couvercle est levé'); assert.equal(T.coffres[0].feu.k, 0);
  T.synchroniser([coffres[0]], []); pas(1);
  assert.deepEqual(groupe.children.map((m) => m.name), ['coffre']); assert.equal(feux.liste.length, 1);
  T.dispose(); feux.dispose(); assert.equal(groupe.children.length, 0);
});

test('chaque objet de quête a un dessin à lui', () => {
  for (const z of Object.values(ZONES)) for (const o of z.objets) assert.notEqual(dessinDe(o.objet), 'bourse', o.objet);
  assert.equal(dessinDe('quelque_chose'), 'bourse');
});

test('la carte de l’eau : mouillée au milieu des mares, sèche loin des berges', () => {
  const m = CARTES.foret, cote = 220, t = cuireEau({ ...m, height: m.terrain }, m.eaux, cote), n = t.image.width, lire = (x, z) => t.image.data[Math.floor((z / cote + 0.5) * n) * n + Math.floor((x / cote + 0.5) * n)] / 255;
  assert.ok(m.eaux.length); for (const e of m.eaux) assert.ok(lire(e.x, e.z) > 0.5, 'le milieu est sous l’eau');
  assert.ok(lire(0, 0) < 0.4, 'le refuge est au sec');
});

// ───── vu de haut : les cimes qui cachent le combat s'effacent, les autres restent
/** Le héros en (0, 0) regarde vers +z ; l'œil est derrière lui, à cette distance et sous cet angle. */
const oeilDe = (dist, angle) => { const a = angle * Math.PI / 180; shared.uHero.value.set(0, 1, 0); regleRond(0, 1); return [0, 1 + Math.sin(a) * dist, -Math.cos(a) * dist]; };

test('vue du dos, aucune cime ne s’efface : la forêt est comme avant', () => {
  const o = oeilDe(7.7, 22);
  for (let x = -20; x <= 20; x += 4) for (let z = -7; z <= 40; z += 4) if (z > o[2] + 1) assert.ok(ecartCime(x, 0, z, 1, ...o) > 0, `arbre en ${x}, ${z}`);
});

test('vues hautes : rien au-dessus du héros ni des monstres proches, mais la forêt garde ses cimes au loin', () => {
  for (const [dist, angle] of [[11.5, 39], [12.5, 39], [16, 49], [20, 63]]) {
    const o = oeilDe(dist, angle);
    // pour chaque endroit où l'on peut se battre : un arbre dont la cime passe devant lui est effacé
    for (const [gx, gz] of [[0, 0], [0, 3], [5, 2], [-5, 6], [3, 12], [-8, 8], [0, 15]]) for (const h of [4, 6, 8.5]) {
      if (o[1] <= h + 0.5) continue;
      const t = 1 - h / o[1], x = o[0] + (gx - o[0]) * t, z = o[2] + (gz - o[2]) * t;      // là où le regard vers ce point passe à la hauteur h
      assert.ok(ecartCime(x, 0, z, 1, ...o) < 0, `${dist} m, ${angle}° : un arbre en ${x.toFixed(1)}, ${z.toFixed(1)} cache ${gx}, ${gz}`);
    }
    for (const [x, z] of [[0, 26], [10, 24], [-12, 22]]) assert.ok(ecartCime(x, 0, z, 1, ...o) > 0, `${dist} m, ${angle}° : l'arbre en ${x}, ${z} devait garder sa cime`);
  }
});

test('le pied d’un arbre sans sa cime : plus de feuilles, bien moins de triangles, les mêmes sommets', () => {
  for (const id of MONDES) for (const nom of new Set([...Object.values(THEMES[id].arbres).flat(), ...THEMES[id].dehors])) {
    const g = ARBRES[nom].fab(palette(THEMES[id].couleurs), 0, 0), n = sansCime(g, TRONC[1]), k = g.attributes.aUvk;
    assert.equal(n.attributes.position, g.attributes.position); assert.ok(n.index.count >= 60 && n.index.count < g.index.count * 0.75, `${id}/${nom} : ${n.index.count} sur ${g.index.count}`);
    for (const i of n.index.array) assert.ok(k.getZ(i) > 0.5, `${nom} : une feuille`);
  }
});

test('une cime s’efface et revient en douceur ; dès qu’on s’arrête, chaque arbre est entier ou effacé', () => {
  const geo = () => { const g = new THREE.BoxGeometry(); g.setAttribute('aUvk', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3)); return g; }, mat = new THREE.MeshBasicMaterial(), objets = [];
  for (let x = -12; x <= 12; x += 3) for (let z = -8; z <= 30; z += 3) objets.push({ x, y: 0, z, sx: 1, rot: 0 });
  const l = new Lot(new THREE.Group(), 'essai', objets, [{ geo: geo(), mat, jusque: 15 }, { geo: geo(), mat, jusque: Infinity }], { haut: 5, rayon: 5, arbre: true, nu: { geo: geo(), mat } });
  const partout = () => true, finis = () => l.cimes.every((c) => c === 0 || c === 1), pas = (o, dt) => { const change = l.cimer(dt, ...o); l.remplir(1, 10); return change; }, nus = () => l.maille[2].n;
  let o = oeilDe(7.7, 22); l.trier(partout, o[0], o[2], 60); pas(o, 0);
  assert.ok(finis() && nus() === objets.filter((q, k) => l.nus[k]).length, 'en arrivant, tout est déjà en place'); const avant = nus();
  o = oeilDe(12.5, 39); assert.ok(pas(o, 0.05)); assert.ok(!finis(), 'le fondu a commencé'); assert.equal(nus(), avant, 'on ne perd ses feuilles qu’à la fin');
  for (let t = 0; t < 0.5; t += 0.05) pas(o, 0.05);
  assert.ok(finis() && nus() > avant + 10, `${nus()} arbres sans cime`); assert.equal(pas(o, 0.05), false, 'puis plus rien ne bouge');
  assert.equal(l.maille.reduce((s, m) => s + m.n, 0), objets.length, 'aucun arbre ne manque');
  o = oeilDe(7.7, 22); for (let t = 0; t < 0.5; t += 0.05) pas(o, 0.05); assert.ok(finis() && nus() === avant, 'de retour en bas, la forêt est entière');
});
