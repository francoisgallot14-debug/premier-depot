// Les effets sans écran : de vrais combats (le robot de balance.mjs), et on regarde ce que les effets demandent à dessiner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFx } from '../src/render/fx.js';
import { CERCLE, CONE, LIGNE } from '../src/render/fx/marques.js';
import { BESTIAIRE, REPAS, SORTS, SPECIALISATIONS, basculeAttaque, castSpell, createMap, mange, poseMob, selectTarget, update } from '../src/core/index.js';
import { dansForme } from '../src/core/techniques.js';
import { CROIX, FORME, PAS } from '../src/render/fx/particules.js';
import { BOUCHEES, reste } from '../src/render/animation/repas.js';
import { createBraises } from '../src/render/braises.js';
import { createGame, guide } from '../src/core/index.js';
import { creeRobot, joue, personnage } from './balance.mjs';

const DT = 1 / 60, APPELS = 14;         // 14 appels de dessin au plus, tous effets confondus
const FORMES = { cercle: CERCLE, cone: CONE, ligne: LIGNE };

/** Une partie au milieu d'un pré, avec ses effets et une caméra derrière le personnage. */
function banc({ classe = 'soldat', spe = null, niveau = 12, quality = 'belle', seed = 1 } = {}) {
  const s = personnage({ classe, spe, niveau, seed }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 0.5, 0.3, 120), fx = createFx(scene, { map: s.map, quality });
  s.hero.hp = s.hero.maxHp *= 30;
  const B = {
    s, scene, fx, refs: {}, vus: new Set(), pire: 0, dedans: new Map(),
    fais(ev) { for (const e of ev) { B.vus.add(e.type); fx.onEvent(e, s, B.refs); } },
    image(ev = []) {
      B.fais(ev);
      const h = s.hero; cam.position.set(h.x - Math.sin(h.yaw) * 7, 5, h.z - Math.cos(h.yaw) * 7); cam.lookAt(h.x, 1, h.z); cam.updateMatrixWorld();
      fx.update(DT, s, B.refs, cam); B.pire = Math.max(B.pire, B.appels());
    },
    appels() { let n = 0; scene.traverse((o) => { if (o.isMesh && o.visible) n++; }); return n; },
    /** Rien d'infini dans ce qui part vers la carte graphique. */
    sain(ou) {
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        for (const nom in o.geometry.attributes) { const a = o.geometry.attributes[nom].array ?? o.geometry.attributes[nom].data.array; for (let i = 0; i < a.length; i += 1) if (!Number.isFinite(a[i])) assert.fail(`${ou} : ${o.name || nom} contient ${a[i]}`); }
        for (const nom in o.material.uniforms || {}) { const v = o.material.uniforms[nom].value; if (v instanceof Float32Array) assert.ok(v.every(Number.isFinite), `${ou} : ${nom}`); }
      });
    },
  };
  return B;
}
/** L'attaque annoncée et ce qui est dessiné doivent être la même forme, au même endroit : c'est la promesse faite au joueur. */
function fidele(B, ou) {
  for (const a of B.s.annonces) {
    const m = B.fx.debug.marques.cherche(a.uid);
    assert.ok(m, `${ou} : ${a.def.id} n’est pas dessinée`);
    assert.equal(m.dessin, FORMES[a.forme]); assert.equal(m.hostile, 1);
    assert.deepEqual([m.x, m.z, m.yaw], [a.x, a.z, a.yaw], `${ou} : ${a.def.id}, place`);
    assert.equal(m.p1, a.forme === 'ligne' ? a.longueur : a.rayon, `${ou} : ${a.def.id}, taille`);
    if (a.forme !== 'cercle') assert.equal(m.p2, a.forme === 'ligne' ? a.largeur : a.angle / 2, `${ou} : ${a.def.id}, ouverture`);
    assert.ok(Math.abs(m.u - Math.min(1, a.t / a.delai)) < 1e-9, `${ou} : ${a.def.id} ne se remplit pas au bon rythme`);
    const n = dansForme(a, B.s.hero) ? (B.dedans.get(a.uid) || 0) + 1 : 0; B.dedans.set(a.uid, n);
    if (n > 10) assert.ok(m.dedans > 0.5, `${ou} : ${a.def.id} doit prévenir quand on est dedans`);
  }
}

for (const quality of ['belle', 'economie']) for (const { id: spe, classe } of Object.values(SPECIALISATIONS)) {
  test(`${spe}, ${quality} : un combat entier tient dans ${APPELS} appels de dessin`, () => {
    const B = banc({ classe, spe, quality }), r = creeRobot(2);
    [['loup', 7, 0], ['loup', 8, 3], ['noye', 9, -3], ['yeti', 11, 1]].forEach(([e, z, x]) => { const w = poseMob(B.s, e, x, z, { niveau: 12 }); w.hp = w.maxHp *= 3; });
    for (let i = 0; i < 60 * 30; i++) { B.image(update(B.s, joue(B.s, r), DT)); fidele(B, spe); if (i % 60 === 0) B.sain(spe); }
    assert.ok(B.pire >= 3 && B.scene.children.length <= APPELS, `${B.pire} appels, ${B.scene.children.length} maillages`);
    assert.ok(B.vus.has('hit') && B.vus.has('sort'));
  });
}

test('chaque espèce : toutes ses attaques annoncées sont dessinées exactement', () => {
  const vues = new Set();
  for (const espece in BESTIAIRE) {
    const f = BESTIAIRE[espece], B = banc({ niveau: Math.max(5, f.niveaux[1]) }), w = poseMob(B.s, espece, 0, 5, { niveau: f.niveaux[1] });
    w.mode = 'chase'; w.hp = w.maxHp *= 400; selectTarget(B.s, w.id); basculeAttaque(B.s, true);       // il se bat : sinon les monstres finissent par le lâcher
    for (let i = 0; i < 60 * 45; i++) {
      if (i === 1500 && w.maxHp) w.hp = w.maxHp * 0.3;       // les chefs changent de phase
      B.image(update(B.s, { avance: 0, cote: 0, tourne: 0 }, DT)); fidele(B, espece);
      for (const a of B.s.annonces) vues.add(`${espece}/${a.def.id}`);
      if (i % 90 === 0) B.sain(espece);
    }
    assert.ok(B.pire <= APPELS, `${espece} : ${B.pire} appels`);
    B.fx.dispose(); assert.equal(B.scene.children.length, 0);
  }
  assert.ok(vues.size >= 20, [...vues].join(' '));
});

test('tous les sorts de toutes les classes se lancent sans accroc', () => {
  for (const id in SORTS) {
    const S = SORTS[id]; if (!S.classe && !['entaille', 'tourbillon', 'bouclier', 'charge', 'bolas'].includes(id)) continue;
    const B = banc({ classe: S.classe || 'soldat', spe: S.spe }), w = poseMob(B.s, 'loup', 0, 7, { niveau: 12 }); w.hp = w.maxHp *= 50; w.biteCd = 1e9; w.repos = 1e9;
    selectTarget(B.s, w.id);
    let lance = false;
    for (let i = 0; i < 60 * 6; i++) { if (!lance) { B.s.hero.gcd = 0; lance = castSpell(B.s, id).ok; } B.image(update(B.s, { avance: lance ? 0 : 0.6, cote: 0, tourne: 0 }, DT)); }
    assert.ok(lance, `${id} n’est jamais parti`); B.sain(id); assert.ok(B.pire <= APPELS);
  }
});

test('les événements incomplets, inconnus ou sans personne au bout ne cassent rien', () => {
  const B = banc(), { s } = B;
  const types = ['absorb', 'active', 'aggro', 'appel', 'bolas_throw', 'bond', 'bond_fin', 'brise', 'charge_end', 'charge_start', 'coffre_ouvert', 'desequilibre', 'dissipe', 'effet', 'effet_fin', 'esquive', 'explosion', 'flammeche', 'garde',
    'hero_death', 'hero_revive', 'hit', 'incante', 'incante_fin', 'loot_take', 'mob_apparait', 'mob_mort', 'mob_part', 'mob_releve', 'mob_tombe', 'mur_debut', 'mur_fin', 'niveau', 'pare', 'phase', 'piege_ferme', 'quete_prise', 'quete_rendue',
    'ramasse', 'repas', 'repas_fin', 'repas_trouve', 'shield_end', 'shield_start', 'slow_start', 'soin', 'sort', 'target', 'technique', 'technique_fin', 'tir', 'tir_touche', 'veilleuse', 'whirl_end', 'whirl_start', 'whirl_tick', 'wolf_death', 'wolf_respawn', 'xp', 'zone_fin', 'zone_sol', 'zone_tick', 'tout_neuf'];
  for (const type of types) B.image([{ type, id: 999, target: 999, targetId: 999, uid: 77, de: 999, x: 1, z: 2, x0: 0, z0: 0, x1: 1, z1: 2, dx: 0, dz: 1, amount: 12, n: 12, rayon: 3, duree: 1, delai: 1, genre: 'inconnu', sort: 'inconnu', kind: 'inconnu', hits: 1, niveau: 4, xp: 50 }]);
  for (let i = 0; i < 300; i++) B.image();
  B.sain('inconnus'); assert.ok(Number.isFinite(s.hero.x));
});

/** Combien de croix de soin vivent en ce moment. */
const nbCroix = ({ debug: { parts } }) => { let n = 0; for (let i = 0; i < parts.count; i++) if (parts.P[i * PAS + FORME] === CROIX) n++; return n; };
/** Un héros de théâtre : sa main droite, et ce qui reste du pain. */
const mangeur = (s) => ({ pain: (m) => { const h = s.hero, k = h.repas ? reste(h.repas.t) : 0; if (k) m.makeRotationY(h.yaw).setPosition(h.x, 1.1, h.z); return k; } });

for (const quality of ['belle', 'economie']) test(`le repas, ${quality} : le pain diminue, les croix montent, tout s’éteint après`, () => {
  const B = banc({ quality }), { s, fx } = B, h = s.hero; B.refs.hero = mangeur(s); s.mobs.length = 0; h.hp = h.maxHp * 0.05; for (let i = 0; i < 30; i++) B.image(update(s, { avance: 0, cote: 0, tourne: 0 }, DT));
  const calme = B.appels(), { objets } = fx.debug, tenus = []; assert.ok(mange(s).ok);
  const tenu = objets.tenu; objets.tenu = (nom, m, k) => { if (tenus.at(-1) !== nom) tenus.push(nom); return tenu(nom, m, k); };
  let croix = 0; for (let i = 0; i < REPAS.duree / DT + 5; i++) { B.image(update(s, { avance: 0, cote: 0, tourne: 0 }, DT)); croix = Math.max(croix, nbCroix(fx)); if (i % 30 === 0) B.sain('repas'); }
  assert.deepEqual(tenus, ['miche4', 'miche3', 'miche2', 'miche1']); assert.ok(B.vus.has('repas') && B.vus.has('repas_fin') && !h.repas);
  assert.ok(croix >= 2 && croix <= 16, `${croix} croix à la fois : un signe doux, pas un feu d’artifice`); assert.ok(B.pire <= APPELS, `${B.pire} appels`);
  for (let i = 0; i < 60 * 3; i++) B.image(); assert.equal(nbCroix(fx), 0, 'il ne reste aucune croix'); assert.ok(B.appels() <= calme, 'et rien de plus à dessiner qu’avant');
});
test('le repas coupé n’a pas de rond de fin, et le pain disparaît', () => {
  const B = banc(), { s } = B, h = s.hero; B.refs.hero = mangeur(s); s.mobs.length = 0; h.hp = h.maxHp * 0.05; assert.ok(mange(s).ok);
  for (let i = 0; i < (BOUCHEES[0] + 0.5) / DT; i++) B.image(update(s, { avance: 0, cote: 0, tourne: 0 }, DT));
  const avant = nbCroix(B.fx); let coupe = null; const fais = B.fais; B.fais = (ev) => { coupe ||= ev.find((e) => e.type === 'repas_fin'); fais(ev); };
  B.image(update(s, { avance: 1, cote: 0, tourne: 0 }, DT)); assert.equal(coupe?.fini, false); assert.ok(nbCroix(B.fx) <= avant); B.sain('repas coupé');
});

test('le camp : une promotion et une lanterne plantée se voient un instant, et c’est tout', () => {
  const B = banc(), h = B.s.hero;
  for (const e of [{ type: 'promotion', rang: 1, nom: 'Garde' }, { type: 'relais', id: 'x', action: 'planter', qui: 'lanterne', x: 3, z: 3 }, { type: 'relais', id: 'x', action: 'reprendre', qui: null, x: 3, z: 3 }]) {
    B.image([e]); assert.ok(B.appels() > 0, e.type); B.sain(e.type); for (let i = 0; i < 150; i++) B.image(); assert.equal(B.appels(), 0, `${e.type} : plus rien après 2,5 s`);
  }
  // l'anneau d'une personne la suit là où on la voit, pas là où la règle l'a déjà mise
  B.s.pnj = [{ id: 'colin', x: 5, z: 0 }]; h.amiId = 'colin'; B.refs.gens = new Map([['colin', { id: 'colin', x: 1, z: 2 }]]); B.image(); assert.ok(B.fx.debug.ring.mesh.visible); const la = B.fx.debug.ring.disc; assert.ok(la); h.amiId = null;
});

test('le chemin de braises : un appel de dessin, aucun saut, rien en combat, et presque rien d’alloué', async () => {
  const s = createGame({ seed: 7 }), scene = new THREE.Scene(), b = createBraises(scene), { mesh } = b, geo = mesh.geometry, h = s.hero; s.mobs = []; s.monde.attend = false;
  assert.equal(scene.children.length, 1);
  const lit = () => { const l = []; if (!mesh.visible) return l; for (let i = 0; i < geo.instanceCount; i++) { const [p, e] = ['aP', 'aE'].map((n) => geo.attributes[n]); l.push({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), id: p.getW(i), la: e.getX(i), chaud: e.getY(i) }); } return l; };
  const image = (o = { avance: 0, cote: 0, tourne: 0 }, actif = true) => { update(s, o, DT); h.hp = h.maxHp; b.update(DT, s, actif); return lit(); };
  let avant = new Map(), pire = 0, brusque = 0, plus = 0;
  const suit = (l) => {
    for (const q of l) { for (const k in q) assert.ok(Number.isFinite(q[k])); assert.ok(Math.abs(q.y - s.map.height(q.x, q.z)) < 0.1, 'au ras du sol'); const a = avant.get(q.id); if (a) { pire = Math.max(pire, Math.hypot(a.x - q.x, a.z - q.z) / DT); brusque = Math.max(brusque, Math.abs(a.la - q.la)); } else assert.ok(q.la < 0.1, 'elle naît éteinte'); }
    for (const a of avant.values()) if (!l.some((q) => q.id === a.id)) assert.ok(a.la < 0.1, 'elle s’éteint avant de partir');
    avant = new Map(l.map((q) => [q.id, q])); plus = Math.max(plus, l.length);
  };
  for (let i = 0; i < 240; i++) suit(image());
  assert.ok(lit().filter((q) => q.la > 0.9).length >= 3, 'elles sont là, vers Tancrède');
  // la suite se passe loin : on suit le chemin en marchant
  const t = createGame({ seed: 7, niveau: 3, quetes: { faites: ['f1', 'f2', 'f3'], encours: { g1: {} } } }); t.mobs = []; t.monde.attend = false; avant.clear(); let vues = 0;
  for (let i = 0; i < 900; i++) {
    const g = guide(t), p = t.hero; if (g) { const dx = g.x[0] - p.x, dz = g.z[0] - p.z, d = Math.hypot(dx, dz) || 1; p.x += (dx / d) * 4 * DT; p.z += (dz / d) * 4 * DT; }      // il suit les braises, à 4 m/s
    update(t, { avance: 0, cote: 0, tourne: 0 }, DT); b.update(DT, t, true); const l = lit(); suit(l); if (l.length > 8) vues++;
  }
  assert.ok(vues > 300, `${vues} images avec un chemin`); assert.ok(pire < 2.5, `une braise a glissé à ${pire.toFixed(1)} m/s`); assert.ok(brusque < 0.08, `${brusque}`); assert.ok(plus <= 28, `${plus} braises`);
  // en combat, ou si on n'en veut pas, tout s'éteint en une demi-seconde
  for (let i = 0; i < 40; i++) image(undefined, false); assert.equal(mesh.visible, false);
  for (let i = 0; i < 90; i++) image(); assert.ok(mesh.visible); h.inCombat = true; for (let i = 0; i < 50; i++) { s.time += DT; b.update(DT, s, true); } assert.ok(!guide(s)); assert.equal(mesh.visible, false);
  const { default: v8 } = await import('node:v8'), vm = await import('node:vm'); v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc'); h.inCombat = false; for (let i = 0; i < 3000; i++) b.update(1e-4, t, true);
  let parImage = Infinity; for (let k = 0; k < 4 && parImage >= 400; k++) { gc(); const a = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) b.update(1e-4, t, true); parImage = Math.min(parImage, (process.memoryUsage().heapUsed - a) / 3000); }
  assert.ok(parImage < 400, `${Math.round(parImage)} octets par image`);
  b.dispose(); assert.equal(scene.children.length, 0);
});

test('changer de zone, repartir à neuf, tout jeter', () => {
  const B = banc({ classe: 'mage', spe: 'braise' }), r = creeRobot(4), w = poseMob(B.s, 'roi_vesse', 0, 8, { niveau: 9 }); w.hp = w.maxHp *= 9;
  for (let i = 0; i < 600; i++) B.image(update(B.s, joue(B.s, r), DT));
  assert.ok(B.appels() > 0);
  B.fx.setMap(createMap('cols', 3)); assert.equal(B.appels(), 0, 'plus rien à l’écran après setMap');
  B.fx.setQuality('economie'); B.image(); B.sain('cols');
  B.fx.dispose(); assert.equal(B.scene.children.length, 0);
});

// des nombres à virgule que le moteur range au passage, jamais un objet : moins de 60 ko par seconde de jeu
test('en plein combat ou à table, les effets n’allouent presque rien', async () => {
  const v8 = await import('node:v8'), vm = await import('node:vm'); v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc');
  const B = banc({ classe: 'mage', spe: 'braise' }), r = creeRobot(3), w = poseMob(B.s, 'roi_vesse', 0, 9, { niveau: 9 }); w.hp = w.maxHp *= 9;
  const cam = new THREE.PerspectiveCamera(60, 0.5, 0.3, 120); cam.position.set(0, 5, -8); cam.updateMatrixWorld();
  for (let i = 0; i < 900; i++) B.image(update(B.s, joue(B.s, r), DT));
  const refs = {}; for (let i = 0; i < 2000; i++) B.fx.update(1e-3, B.s, refs, cam);          // l'état figé, tout ce qui vit reste vivant
  // la meilleure de quatre mesures : sur une machine chargée, le moteur met plus longtemps à optimiser ce code
  let parImage = Infinity;
  for (let k = 0; k < 4 && parImage >= 1200; k++) { gc(); const a = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) B.fx.update(1e-3, B.s, refs, cam); parImage = Math.min(parImage, (process.memoryUsage().heapUsed - a) / 3000); }
  assert.ok(parImage < 1200, `${Math.round(parImage)} octets par image`);
  const T = banc(); T.refs.hero = mangeur(T.s); T.s.hero.repas = { t: 3 }; for (let i = 0; i < 2000; i++) T.fx.update(DT, T.s, T.refs, cam); parImage = Infinity;
  for (let k = 0; k < 4 && parImage >= 1200; k++) { gc(); const a = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) T.fx.update(DT, T.s, T.refs, cam); parImage = Math.min(parImage, (process.memoryUsage().heapUsed - a) / 3000); }
  assert.ok(parImage < 1200, `le repas : ${Math.round(parImage)} octets par image`);
});
