// Vérifie les repas : la vie ne remonte pas seule, on mange à l'arrêt et hors combat, on en trouve sur les monstres, et ça se garde.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, update, mange, empecheRepas, charge, sauve, reprend, sauvePartie, poseMob, castSpell, BESTIAIRE, REPAS, CLASSES } from '../src/core/index.js';

const DT = 1 / 60;
/** Une partie sans monstre, blessée. Forêt ouverte : on y mange loin du camp, là où la Blême ferme encore tout au début. */
function blesse(part = 0.3, opts = {}) {
  const s = createGame({ seed: 3, ouvert: true, ...opts });
  s.mobs = []; s.hero.hp = s.hero.maxHp * part;
  return s;
}
const passe = (s, t, input = {}) => { const ev = []; for (let i = 0; i < Math.round(t / DT); i++) ev.push(...update(s, input, DT)); return ev; };

test('la vie ne remonte jamais toute seule, quelle que soit la classe', () => {
  for (const classe in CLASSES) {
    const s = blesse(0.3, { classe }), avant = s.hero.hp;
    passe(s, 40);
    assert.equal(s.hero.hp, avant, classe);
  }
});

test('un repas rend sa part de vie en sa durée, à 20 comme à 120 images par seconde, et n’en coûte qu’un', () => {
  for (const dt of [1 / 20, 1 / 120]) {
    const s = blesse(0.2);
    assert.equal(mange(s).ok, true); assert.equal(mange(s).deja, true);
    for (let t = 0; t < REPAS.duree - 0.2; t += dt) update(s, {}, dt);
    assert.ok(s.hero.repas, 'il mange encore');
    for (let t = 0; t < 0.4; t += dt) update(s, {}, dt);
    assert.equal(s.hero.repas, null);
    assert.ok(Math.abs(s.hero.hp / s.hero.maxHp - (0.2 + REPAS.part)) < 1e-6, String(s.hero.hp / s.hero.maxHp));
    assert.equal(s.repas, REPAS.depart - 1);
  }
});

test('il s’arrête quand il n’a plus faim ; tourner sur place ne gêne pas, marcher si', () => {
  let s = blesse(0.9); mange(s);
  let ev = passe(s, 2);
  assert.deepEqual([s.hero.hp, s.hero.repas], [s.hero.maxHp, null]); assert.ok(ev.some((e) => e.type === 'repas_fin' && e.fini));
  s = blesse(0.2); mange(s); passe(s, 1, { tourne: 1 }); assert.ok(s.hero.repas);
  const la = s.hero.hp; ev = passe(s, 0.1, { avance: 1 });
  assert.ok(ev.some((e) => e.type === 'repas_fin' && !e.fini)); assert.equal(s.hero.repas, null);
  passe(s, 5); assert.ok(s.hero.hp - la < 1, 'ce qui est regagné reste, sans plus'); assert.ok(s.hero.hp >= la);
});

test('jamais en combat ; un coup reçu ou un sort lancé coupe le repas', () => {
  const s = blesse(0.5, { niveau: 4 }); s.hero.z = 34;                     // loin du refuge
  const w = poseMob(s, 'loup', s.hero.x, s.hero.z + 2, { niveau: 1 });
  Object.assign(w, { mode: 'chase' }); passe(s, 0.1);
  assert.equal(mange(s).code, 'en_combat');
  s.mobs = []; passe(s, 6); assert.equal(empecheRepas(s), null);
  mange(s); const loup = poseMob(s, 'loup', s.hero.x, s.hero.z + 1.6, { niveau: 1 }); Object.assign(loup, { mode: 'chase', biteCd: 0 });
  passe(s, 0.5); assert.equal(s.hero.repas, null);
  s.mobs = []; s.hero.hp = s.hero.maxHp * 0.5; passe(s, 6); assert.equal(mange(s).ok, true);
  castSpell(s, 'bouclier'); passe(s, 0.1); assert.ok(s.hero.repas, 'se protéger ne coupe pas le repas');
  castSpell(s, 'tourbillon'); passe(s, 0.1); assert.equal(s.hero.repas, null);
});

test('en marchant, il refuse et rien n’est perdu ; contre un rocher, joystick poussé, le repas est rendu', () => {
  for (const input of [{ avance: 1 }, { avance: -1 }, { cote: 1 }, { avance: 0.4 }]) {
    const s = blesse(0.4); passe(s, 0.5, input);
    assert.equal(mange(s).code, 'en_marche'); assert.ok(mange(s).reason); assert.equal(s.repas, REPAS.depart);
    passe(s, 0.1); assert.equal(mange(s).ok, true, 'le pouce levé, il mange aussitôt'); passe(s, 1); assert.ok(s.hero.repas);
  }
  const s = blesse(0.4); mange(s); const vie = s.hero.hp;                    // à l'arrêt, mais le joystick est déjà poussé
  passe(s, 0.1, { avance: 1 }); assert.deepEqual([s.repas, s.hero.repas, s.hero.hp], [REPAS.depart, null, vie]);
  mange(s); passe(s, 0.1); passe(s, 0.1, { avance: 1 }); assert.equal(s.repas, REPAS.depart, 'refusé : il marche encore');
  passe(s, 0.2); mange(s); passe(s, 0.1); passe(s, 0.1, { avance: 1 }); assert.equal(s.repas, REPAS.depart - 1, 'une bouchée prise : le repas est entamé');
});

test('les refus : à terre, sans faim, sans repas ; chacun a sa phrase', () => {
  let s = blesse(1); assert.equal(mange(s).code, 'pleine_vie');
  s = blesse(0.5, { repas: 0 }); assert.equal(mange(s).code, 'sans_repas'); assert.ok(mange(s).reason);
  s = blesse(0.5); s.hero.alive = false; assert.equal(mange(s).code, 'mort');
  assert.equal(s.repas, REPAS.depart, 'un refus ne coûte rien');
});

test('les monstres en laissent selon leur espèce, jamais plus que le maximum ; rien sur un mort', () => {
  for (const e in REPAS.laisse) assert.ok(BESTIAIRE[e], `${e} existe`);
  for (const e of ['noye', 'spectre', 'crane_errant', 'squelette_guerrier']) assert.ok(BESTIAIRE[e] && !REPAS.laisse[e], e);
  const s = blesse(1, { repas: 0, niveau: 10 });
  let n = 0;
  for (let i = 0; i < 600; i++) {
    const w = poseMob(s, 'cerf', s.hero.x, s.hero.z + 2, { niveau: 1 });
    Object.assign(w, { hp: 0.5, bleed: { t: 5, nextTick: 0, dmg: 5 } });
    n += passe(s, 0.05).filter((e) => e.type === 'repas_trouve').length;
    s.mobs = []; s.repas = Math.min(s.repas, 5);
  }
  assert.ok(Math.abs(n / 600 - REPAS.laisse.cerf) < 0.06, `${n} sur 600`);
});

test('ça se garde ; une partie d’avant en reçoit quelques-uns ; un nombre abîmé ne casse rien', () => {
  const s = createGame({ repas: 7 });
  assert.equal(reprend(sauvePartie(s, 1)).repas, 7);
  const lu = JSON.parse(sauve(s)); delete lu.repas;
  assert.equal(charge(JSON.stringify(lu)).repas, REPAS.depart);
  for (const [v, veut] of [[-1, 0], [999, REPAS.max], [2.7, 2], ['4', REPAS.depart]]) assert.equal(charge(JSON.stringify({ ...lu, repas: v })).repas, veut);
});

test('fermer le jeu ne soigne pas : la part de vie se garde ; à terre, ou dans une partie d’avant, on reprend en pleine vie', () => {
  const s = blesse(0.42), vie = (t) => { const h = reprend(t).hero; return h.hp / h.maxHp; };
  assert.ok(Math.abs(vie(sauvePartie(s, 1)) - 0.42) < 0.002);
  s.hero.alive = false; s.hero.hp = 0; assert.equal(vie(sauvePartie(s, 1)), 1);
  const lu = JSON.parse(sauvePartie(blesse(0.42), 1));
  for (const v of [undefined, 0, -1, 7, 'x', null]) assert.equal(vie(JSON.stringify({ ...lu, vie: v })), 1, String(v));
  assert.ok(reprend(JSON.stringify({ ...lu, vie: 1e-9 })).hero.hp >= 1, 'jamais moins d’un point');
});

test('fermer le jeu pendant un repas : ce qu’il doit encore rendre est gardé, jamais plus', () => {
  for (const t of [0, 1, 4, 7.9]) {
    const s = blesse(0.3); mange(s); if (t) passe(s, t);
    const r = reprend(sauve(s));
    assert.ok(Math.abs(r.hero.hp / r.hero.maxHp - (0.3 + REPAS.part)) < 0.005, `${t} s : ${r.hero.hp / r.hero.maxHp}`);
    assert.equal(r.repas, REPAS.depart - 1); assert.equal(r.hero.repas, null);
  }
  const plein = blesse(0.8); mange(plein); assert.equal(JSON.parse(sauve(plein)).vie, 1);
});

test('caché derrière un rocher, sans bouger : ils se lassent, et on peut manger ; un pas, et ils reviennent', () => {
  for (const [espece, d] of [['loup', 2.4], ['tireur_dechu', 9]]) {
    const s = blesse(0.4, { niveau: 12, classe: 'soldat' }); s.hero.z = 34; s.hero.attaque = false;
    const x = s.hero.x, z = s.hero.z + d, w = poseMob(s, espece, x, z, { niveau: 12 });
    Object.assign(w, { mode: 'chase', homeX: x, homeZ: z + 9 });
    // le rocher : il n'avance pas, et rien ne passe
    const cache = (t, input = {}) => { for (let i = 0; i < t / DT; i++) { if (w.mode === 'chase') { w.x = x; w.z = z; w.bite = null; w.technique = null; w.biteCd = 9; } s.tirs && (s.tirs.length = 0); update(s, input, DT); } };
    cache(8); assert.equal(w.mode, 'chase', `${espece} : il ne se lasse pas tout de suite`);
    cache(14); assert.notEqual(w.mode, 'chase', `${espece} : il est rentré`);
    cache(8); assert.equal(empecheRepas(s), null, `${espece} : on peut manger`);
    Object.assign(w, { mode: 'idle', x, z: s.hero.z + 3, hp: w.maxHp }); cache(1); assert.equal(w.mode, 'idle', 'il ne revient pas');
    cache(0.2, { avance: 0.3 }); cache(2); assert.notEqual(w.mode, 'idle', 'on a bougé : il revient');
  }
});
