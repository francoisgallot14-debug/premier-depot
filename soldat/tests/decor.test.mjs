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
