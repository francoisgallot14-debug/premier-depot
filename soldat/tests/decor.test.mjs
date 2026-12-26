// Le décor des trois mondes, sans écran : tables complètes, chaque accessoire de la carte a son modèle, formes saines, lumières et coffres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMap } from '../src/core/map.js';
import { createRng } from '../src/core/rng.js';
import { ZONES, ACCESSOIRES } from '../src/core/zones.js';
import { THEMES } from '../src/render/decor/themes.js';
import { palette, Pate } from '../src/render/decor/outils.js';
import { ARBRES } from '../src/render/decor/arbres.js';
import { createGame } from '../src/core/index.js';
import { majCamp, COULEURS } from '../src/core/camp.js';
import { MODELES, POINTS, batir, basculer, creerPoseur } from '../src/render/decor/accessoires.js';
import { CROC, OUVRAGES } from '../src/render/decor/ouvrages.js';
import { solDesGens } from '../src/jeu/vivants.js';
import { creerCamp } from '../src/render/decor/camp.js';
import { GENRES, creerFeux } from '../src/render/decor/feux.js';
import { creerTresors, dessinDe } from '../src/render/decor/tresors.js';
import { geoTour, TOUR } from '../src/render/decor/veilleuse.js';
import { cuireCarte, cuireEau } from '../src/render/decor/sol.js';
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
  for (const z of Object.values(ZONES)) for (const e of z.evolutions || []) for (const p of e.props || []) assert.ok(MODELES[p.type], `${z.id}, ${e.id} : pas de modèle pour « ${p.type} »`);
  for (const type of Object.keys(ACCESSOIRES)) assert.ok(MODELES[type] || ['pont_bois', 'veilleuse', 'coffre', 'coffre_rare'].includes(type), `${type} : prévu par les règles, pas dessiné`);      // ceux-là ont leur fichier à eux
});

test('ce que l’histoire bâtit a la taille annoncée aux règles, et l’on passe sous la porte du rempart', () => {
  const T = THEMES.foret, C = palette(T.couleurs), boite = (nom) => { const m = new Pate(); MODELES[nom].fab(m, C, 0, createRng(5), T); const g = m.finir(); g.computeBoundingBox(); return [g, g.boundingBox]; };
  for (const nom of Object.keys(OUVRAGES)) {
    const A = ACCESSOIRES[nom]; if (!A) continue;
    const [, b] = boite(nom), l = b.max.x - b.min.x;
    assert.ok(Math.abs(l - A.l) < Math.max(0.35, A.l * 0.35), `${nom} : ${l.toFixed(2)} m de large au lieu de ${A.l}`);
    assert.ok(Math.abs(b.max.y - A.h) < Math.max(0.15, A.h * 0.25), `${nom} : ${b.max.y.toFixed(2)} m de haut au lieu de ${A.h}`);
  }
  const pos = boite('porte_rempart')[0].attributes.position;
  for (let i = 0; i < pos.count; i++) assert.ok(Math.abs(pos.getX(i)) > 1.6 || pos.getY(i) > 2.7 || Math.abs(pos.getX(i)) > 1.0 && pos.getY(i) > 2.6, `la porte est bouchée en ${pos.getX(i).toFixed(2)}, ${pos.getY(i).toFixed(2)}`);
});

test('les modèles sont sains, posés au sol et sans excès de triangles', () => {
  for (const id of MONDES) {
    const T = THEMES[id], C = palette(T.couleurs);
    for (const [nom, M] of Object.entries(MODELES)) for (let v = 0; v < M.variantes; v++) {
      const m = new Pate(); M.fab(m, C, v, createRng(5), T);
      const g = m.finir(); saine(g, `${id}/${nom}`); g.computeBoundingBox();
      assert.ok(g.index.count / 3 < 2600, `${nom} : ${g.index.count / 3} triangles`);
      assert.ok((M.eclot || g.boundingBox.min.y < 0.25) && g.boundingBox.min.y > -1.6, `${nom} flotte ou s’enfonce : ${g.boundingBox.min.y}`);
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

test('ce qu’on retire d’un modèle ne se voyait pas : rien de ce qui est tourné vers le haut ou vers les côtés, hors de terre', () => {
  const T = THEMES.foret, C = palette(T.couleurs), pose = creerPoseur(T, C, { sol: () => 0, nu: () => 0, eau: () => -Infinity });
  const surface = (p, i) => { let s = 0; for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [0, 1, 2].map((n) => new THREE.Vector3().fromArray(p, i[k + n] * 3)), n = b.clone().sub(a).cross(c.clone().sub(a)), l = n.length() / 2; if (Math.max(a.y, b.y, c.y) > 0 && n.y > -0.9 * l * 2) s += l; } return s; };
  for (const [nom, M] of Object.entries(MODELES)) {
    const m = new Pate(); M.fab(m, C, 0, createRng(900 + nom.length), T);
    const q = pose({ type: nom, x: 0, z: 0, rot: 0 }), avant = surface(m.p, m.i), apres = surface(q.p, q.i);
    assert.ok(Math.abs(avant - apres) < 1e-3 * avant + 1e-6, `${nom} : ${avant} m² avant, ${apres} après`);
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

// ───────────────────────── Le camp qui grandit ─────────────────────────

const FIN = 'f1 f2 f3 g1 f4 g2 g3 g4 f5 g5 f8 f9 f7 f10 f16 f12 f6'.split(' ');
/** Un camp sans écran : la couche de camp.js posée sur la vraie carte, et ce qu'elle demande au décor. */
function camp(o) {
  const state = createGame({ seed: 7, ...o }), T = THEMES.foret, C = palette(T.couleurs), m = state.map, groupe = new THREE.Group(), feux = creerFeux(128), appels = [];
  const carte = cuireCarte({ ...m, height: m.terrain }, [], new THREE.Vector3(0.5, 0.7, 0.3)), neuf = carte.tex.image.data.slice();
  const c = creerCamp({ groupe, matiere: new THREE.MeshBasicMaterial(), feux, poser: creerPoseur(T, C, { sol: m.height, nu: m.terrain, eau: () => -Infinity }), carte, zone: ZONES.foret, morts: ZONES.foret.feuxMorts, soleil: [0.7, 0.4], raser() {}, attise() {}, setFeu(x, z, allume) { appels.push([x, z, allume]); } });
  /** Avance de s secondes ; rend le temps qu'il a fallu pour que tout soit posé. */
  const joue = (s, x = 0, z = 0) => { let fini = 0; for (let t = 0; t < s; t += 1 / 30) { c.update(1 / 30, x, z); feux.update(1 / 30, x, z); if (c.occupe) fini = t + 1 / 30; } return fini; };
  const tris = () => c.paquets.reduce((a, p) => a + (p.total - (p.debut || 0)) / 3, 0);
  /** Tous les sommets rangés dans les paquets, une ligne par triangle, dans l'ordre alphabétique : deux camps pareils donnent la même liste. */
  const coins = () => c.paquets.filter((p) => p.m.name === 'camp').flatMap((p) => { const { index, attributes: { position: q } } = p.geo, l = []; for (let i = 0; i < index.count; i += 97) l.push([0, 1, 2].map((k) => q.array[index.array[i] * 3 + k].toFixed(3)).join()); return l; }).sort();
  return { state, c, groupe, feux, carte, neuf, appels, joue, tris, coins, quetes(l, plus = {}) { state.quetes.faites = l; Object.assign(state.camp, plus); majCamp(state, true); } };
}

test('le camp complet tient en peu de paquets et de triangles ; vidé, il rend le sol comme il l’avait trouvé', () => {
  const K = camp({ quetes: { faites: FIN }, camp: { grade: 5, rempart: 'pierre', couleur: 'bleu' } });
  K.c.maj(K.state, false);
  const posees = K.state.map.constructions.length;
  assert.ok(posees > 60 && !K.c.occupe, `${posees} constructions`);
  assert.ok(K.c.paquets.length < 24 && K.tris() < 48000, `${K.c.paquets.length} paquets, ${K.tris()} triangles`);
  for (const p of K.c.paquets) if (p.total) saine(p.geo, 'camp');
  assert.ok(K.feux.liste.length > 8 && K.feux.liste.every((f) => f.k === 1), 'tout est allumé dès l’arrivée');
  assert.notDeepEqual(K.carte.tex.image.data, K.neuf, 'le sol porte les ombres');
  K.quetes([], { grade: 0 }); K.c.maj(K.state, false);
  assert.equal(K.tris(), 0); assert.equal(K.feux.liste.length, 0); assert.deepEqual(K.carte.tex.image.data, K.neuf);
  K.c.dispose();
});

test('un rempart est debout en moins de 2,5 s, et finit exactement là où il serait en ouvrant la partie', () => {
  const avant = FIN.slice(0, 9), K = camp({ quetes: { faites: avant }, camp: { grade: 3 } }), chantier = K.c.paquets.find((p) => p.m.name === 'chantier');
  K.c.maj(K.state, false); const calme = K.c.paquets.length;
  K.quetes(FIN.slice(0, 10), { grade: 4 }); K.c.maj(K.state, true);
  let t = 0, pose = 0, avantPos = null;                                  // pose : l'instant du dernier mouvement ; ensuite tout rejoint les paquets, sans que rien ne bouge
  while (!chantier.total && t < 1) { K.c.update(1 / 30, 0, 0); t += 1 / 30; }
  assert.ok(t < 0.4, `le chantier commence au bout de ${t.toFixed(2)} s`);
  chantier.geo.computeBoundingBox(); assert.ok(chantier.geo.boundingBox.min.y < -2.5, 'tout part de sous la terre');
  while (K.c.occupe && t < 5) { K.c.update(1 / 30, 0, 0); t += 1 / 30; const A = chantier.geo.attributes.position.array; if (chantier.total && avantPos?.some((v, i) => v !== A[i])) pose = t; avantPos = A.slice(); }
  assert.ok(pose > 1 && pose < 2.5, `tout est debout au bout de ${pose.toFixed(2)} s`); assert.ok(t < 3, `tout est rangé au bout de ${t.toFixed(2)} s`);
  assert.equal(chantier.total, 0); assert.ok(K.c.paquets.length >= calme);
  const direct = camp({ quetes: { faites: FIN.slice(0, 10) }, camp: { grade: 4 } }); direct.c.maj(direct.state, false);
  assert.equal(K.tris(), direct.tris()); assert.deepEqual(K.coins(), direct.coins());
  assert.deepEqual(K.carte.tex.image.data, direct.carte.tex.image.data, 'le sol est le même');
});

test('les pans du rempart se touchent : pas de fente entre deux voisins', () => {
  for (const rempart of ['chene', 'pierre']) {
    const K = camp({ quetes: { faites: FIN }, camp: { grade: 5, rempart } }), type = rempart === 'pierre' ? 'rempart_pierre' : 'rempart'; K.c.maj(K.state, false);
    const murs = K.state.map.constructions.filter((p) => p.type === type); assert.ok(murs.length > 20, `${murs.length} pans`);
    const pos = K.c.paquets.filter((p) => p.m.name === 'camp').map((p) => p.geo.attributes.position);
    for (const p of murs) {
      const v = murs.filter((q) => q !== p).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], d = Math.hypot(v.x - p.x, v.z - p.z), ux = (v.x - p.x) / d, uz = (v.z - p.z) / d, l = [];
      for (const a of pos) for (let i = 0; i < a.count; i++) { const x = a.getX(i) - p.x, z = a.getZ(i) - p.z, u = x * ux + z * uz; if (Math.abs(x * uz - z * ux) < 0.5 && u > 0 && u < d && a.getY(i) - K.state.map.height(p.x, p.z) > 1) l.push(u); }
      const pres = l.some((u) => Math.abs(u - d / 2) < 0.12); assert.ok(pres, `${type} : un jour entre deux pans, vers ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    }
  }
});

test('loin du héros, le camp change sans spectacle ; et un nouveau changement attend la fin du chantier', () => {
  const K = camp({ quetes: { faites: ['f1'] } }), chantier = K.c.paquets.find((p) => p.m.name === 'chantier'); K.c.maj(K.state, false);
  K.quetes(['f1', 'f2']); K.c.maj(K.state, true); K.c.update(1 / 30, 70, 0); K.c.update(1 / 30, 70, 0);
  for (let i = 0; i < 20; i++) { K.c.update(1 / 30, 70, 0); assert.equal(chantier.total, 0); }
  assert.ok(!K.c.occupe && K.state.map.constructions.some((p) => p.type === 'tas_peaux'));
  K.quetes(FIN.slice(0, 3)); K.c.maj(K.state, true); K.joue(0.5); K.quetes(FIN.slice(0, 5), { grade: 1 }); K.c.maj(K.state, true); K.joue(6);
  const direct = camp({ quetes: { faites: FIN.slice(0, 5) }, camp: { grade: 1 } }); direct.c.maj(direct.state, false);
  assert.deepEqual(K.coins(), direct.coins());
});

test('les bannières prennent la couleur du camp sans rien rebâtir ; le feu du camp suit l’histoire', () => {
  const K = camp({ quetes: { faites: FIN }, camp: { grade: 5, couleur: 'or' } }); K.c.maj(K.state, false);
  assert.deepEqual(K.appels.at(-1), [-5, 4.6, true]);
  const geos = K.c.paquets.map((p) => p.geo), teintes = () => K.c.paquets.filter((p) => p.total).map((p) => p.geo.attributes.color.array.reduce((a, v) => a + v, 0)), avant = teintes();
  assert.ok(COULEURS.some((k) => k.id === 'bleu')); K.state.camp.couleur = 'bleu'; K.c.maj(K.state, true);
  assert.deepEqual(K.c.paquets.map((p) => p.geo), geos); assert.notDeepEqual(teintes(), avant); assert.ok(!K.c.occupe);
  const debut = camp({}); debut.c.maj(debut.state, false); assert.deepEqual(debut.appels.at(-1), [-5, 4.6, false], 'au début, le feu est éteint');
});

test('les relais : au grade 2, là où la Blême a reculé ; une lanterne les allume', () => {
  const R = ZONES.foret.relais, K = camp({ quetes: { faites: FIN.slice(0, 4) }, camp: { grade: 1 } }), n = K.tris, visibles = () => R.filter((r) => !K.state.map.brume || K.state.map.brume.dist(r.x, r.z) < 0).length;
    K.c.maj(K.state, false); const sans = n(); K.state.camp.grade = 2; K.c.maj(K.state, false);
  const T = THEMES.foret, un = creerPoseur(T, palette(T.couleurs), { sol: () => 0, nu: () => 0, eau: () => -Infinity })({ type: 'relais', x: 0, z: 0, rot: 0 }).i.length / 3;
  assert.equal(n() - sans, un * visibles());
  // la forêt s'ouvre : le décor le voit tout seul
  K.state.map.brume = null; K.state.map.version++; K.joue(3); assert.equal(n() - sans, un * R.length);
  const f = K.feux.liste.length; K.state.camp.relais = { [R[0].id]: 'lanterne' }; K.c.maj(K.state, true); K.joue(4, R[0].x, R[0].z);
  assert.equal(K.feux.liste.length, f + 2); assert.ok(K.feux.liste.every((l) => l.k === 1));
  K.state.camp.relais = {}; K.c.maj(K.state, true); K.joue(4, R[0].x, R[0].z); assert.equal(K.feux.liste.length, f);
});

test('la lanterne d’un relais pend à son crochet, éclaire le sol sans l’aveugler, et ne fait pas une tache', () => {
  const T = THEMES.foret, C = palette(T.couleurs), forme = (nom) => { const m = new Pate(); MODELES[nom].fab(m, C, 0, createRng(5), T); const g = m.finir(); g.computeBoundingBox(); return g.boundingBox; };
  const l = forme('relais_lanterne'), nu = forme('relais');
  assert.ok(nu.max.y > CROC[1] && nu.max.x > CROC[0] - 0.05, 'le poteau a de quoi la porter');
  assert.ok(l.max.y > 1.4, 'elle est en l’air, on la voit depuis le ciel');
  // la lueur de la lanterne reste plus petite que le poteau n'est haut ; celle du sol est large, couchée et sans cœur
  assert.ok(GENRES.relais.halo / 2 < CROC[1] && GENRES.relais.eclat < 0.6, 'la lueur ne cache pas la lanterne');
  assert.ok(GENRES.flaque.plat && GENRES.flaque.halo > 4 && !GENRES.relais.plat);
  const K = camp({ quetes: { faites: FIN }, camp: { grade: 5 } }), R = ZONES.foret.relais[0]; K.c.maj(K.state, false); const avant = K.feux.liste.length;
  K.state.camp.relais = { [R.id]: 'lanterne' }; K.c.maj(K.state, true); K.joue(4, R.x, R.z);
  const [relais, flaque] = ['relais', 'flaque'].map((g) => K.feux.liste.slice(avant).find((f) => f.genre === g)), y = K.state.map.height(R.x, R.z);
  assert.ok(Math.abs(relais.x - R.x - Math.cos(R.yaw) * CROC[0]) < 0.05 && Math.abs(relais.z - R.z + Math.sin(R.yaw) * CROC[0]) < 0.05, 'la flamme est dans la lanterne, pas dans le poteau');
  assert.ok(relais.y - y > 0.75 && relais.y - y < CROC[1] && flaque.y - y < 0.3, `flamme à ${(relais.y - y).toFixed(2)} m, lueur à ${(flaque.y - y).toFixed(2)} m`);
});

test('la cage de Mahaut : fermée, puis ouverte du côté où elle sort, même emprise, et sans chantier', () => {
  const T = THEMES.foret, C = palette(T.couleurs), forme = (nom) => { const m = new Pate(); MODELES[nom].fab(m, C, 0, createRng(5), T); return m.finir(); };
  assert.ok(MODELES.cage.direct && MODELES.cage_ouverte.direct, 'elle s’ouvre d’un coup : elle ne sort pas de terre');
  /** Des barreaux entre 0,4 et 1,2 m de haut, au milieu de cette face (sens : -1 ou 1 sur l'axe) ? */
  const barree = (g, axe, sens) => { const p = g.attributes.position, i = g.index.array, [u, v] = axe === 'z' ? ['getZ', 'getX'] : ['getX', 'getZ'];
    for (let t = 0; t < i.length; t += 3) { const s = [0, 1, 2].map((k) => i[t + k]), m = (f) => s.reduce((a, k) => a + p[f](k), 0) / 3, bas = Math.min(...s.map((k) => p.getY(k))), haut = Math.max(...s.map((k) => p.getY(k))); if (m(u) * sens > 0.45 && Math.abs(m(v)) < 0.42 && bas < 1.1 && haut > 0.5) return true; }
    return false; };
  const f = forme('cage'), o = forme('cage_ouverte'); assert.ok(barree(f, 'z', -1), 'fermée'); assert.ok(!barree(o, 'z', -1), 'le passage est libre'); assert.ok(barree(o, 'z', 1) && barree(o, 'x', -1), 'les autres faces sont là');
  // dans l'histoire : au clic, la cage change, et le plancher sous les pieds reste le même
  const de = (compte) => { const s = createGame({ seed: 7, quetes: { faites: FIN.slice(0, 5), encours: { g2: { compte } } } }); majCamp(s, false); return s; };
  const avant = de([1, 0, 0]).map, apres = de([1, 1, 0]).map, type = (m) => m.constructions.filter((p) => /^cage/.test(p.type)).map((p) => p.type);
  assert.deepEqual([type(avant), type(apres)], [['cage'], ['cage_ouverte']]);
  const c = apres.constructions.find((p) => p.type === 'cage_ouverte'), sol = solDesGens(apres); assert.ok(sol.height(c.x, c.z) - apres.height(c.x, c.z) > 0.1); assert.equal(sol.height(c.x + 3, c.z), apres.height(c.x + 3, c.z));
});

// ───────── D'une région à l'autre ─────────
/** Un décor entier, sans écran : les dessins au canevas sont vides, tout le reste est vrai. */
async function decorDe(zone) {
  const vide = () => { const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); return { width: 0, height: 0, getContext: () => g }; };
  globalThis.document ||= { createElement: vide };
  const { createDecor } = await import('../src/render/decor/index.js');
  const s = createGame({ seed: 7, zone, niveau: 13, quetes: { faites: ['f1', 'f2', 'f3', 'g1', 'f4', 'g2', 'g3', 'g4', 'f5'], encours: {} }, veilleuses: ['foret', 'marais'], camp: { grade: 3 } }), d = createDecor(s.map, {});
  return { s, d };
}
/** Les programmes que ce décor demandera à la carte graphique : clé et texte. */
function programmes(groupe) {
  const vus = new Set();
  groupe.traverse((o) => {
    for (const m of [o.material, o.customDepthMaterial].flat()) {
      if (!m) continue;
      const base = { MeshToonMaterial: 'toon', MeshBasicMaterial: 'basic', MeshDepthMaterial: 'depth' }[m.type], sh = base ? { ...THREE.ShaderLib[base], uniforms: {}, defines: {} } : { vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: {} };
      m.onBeforeCompile(sh, null);
      vus.add(`${o.isInstancedMesh ? 1 : 0} ${m.type} ${JSON.stringify(m.defines || {})} ${m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? '' : m.customProgramCacheKey()} ${sh.vertexShader}${sh.fragmentShader}`);
    }
  });
  return vus;
}
test('d’une région à l’autre, presque rien de neuf à fabriquer pour la carte graphique : les couleurs d’un monde sont des réglages, pas du texte', async () => {
  const connus = programmes((await decorDe('foret')).d.group);
  for (const [zone, neufs] of [['marais', 1], ['cols', 3]]) {        // au marais, d'autres poussières dans l'air ; aux cols, la neige qui tombe, la glace et la neige du sol
    const l = [...programmes((await decorDe(zone)).d.group)].filter((p) => !connus.has(p));
    assert.ok(l.length <= neufs, `${zone} : ${l.length} programmes neufs au lieu de ${neufs}`);
    for (const p of l) connus.add(p);
  }
});
test('revenir dans une région rend exactement le même décor, même après des chantiers qui ont fauché l’herbe', async () => {
  const lis = (g) => { const l = []; g.traverse((o) => { if (o.geometry) l.push([o.name, o.geometry.drawRange.count, ...Object.keys(o.geometry.attributes).sort().flatMap((k) => { const a = o.geometry.attributes[k], t = (a.data || a).array; return [k, t.length, t.reduce((s, v, i) => (s * 31 + Math.round(v * 1000) + i) % 1000003, 0)]; })]); }); return JSON.stringify(l); };
  const cam = new THREE.PerspectiveCamera(55, 0.6, 0.1, 200); cam.position.set(4, 14, 9); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const passe = async (faites) => {
    const { d } = await decorDe('foret'), sh = { ...THREE.ShaderLib.toon, uniforms: {} }; d.group.getObjectByName('sol').material.onBeforeCompile(sh);
    shared.uHero.value.set(0, 1, 0); d.update(0.1, 0, 0, cam); d.update(0.1, 0, 0, cam);
    const vu = [lis(d.group), sh.uniforms.uCarte.value.image.data.slice()];
    if (faites) { d.setCamp(createGame({ seed: 7, quetes: { faites, encours: {} }, camp: { grade: 5 } }), false); d.update(0.1, 0, 0, cam); assert.notEqual(lis(d.group), vu[0], 'le camp achevé a pris la place de l’herbe'); }
    d.dispose();
    return vu;
  };
  const un = await passe(['f1', 'f2', 'f3', 'g1', 'f4', 'g2', 'g3', 'g4', 'f5', 'g5', 'f8', 'f9', 'f7', 'f10', 'f16', 'f12', 'f6']), deux = await passe(null);
  assert.equal(deux[0], un[0]); assert.deepEqual(deux[1], un[1], 'la lumière au sol');
});
