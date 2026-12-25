// Choisir, attaquer, se faire poursuivre : le bouton Attaque et le monstre qu'on emmène avec soi. « node --test tests/attaque.test.mjs »
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/index.js';
import { personnage } from './balance.mjs';

const { CLASSES, SORTS, BESTIAIRE } = R;
const DT = 1 / 60, NO = { avance: 0, cote: 0, tourne: 0 };

/** Un héros au milieu d'un pré vide, avec Tancrède à côté si on veut un ami. */
function pre({ classe = 'soldat', niveau = 4, ami = false } = {}) {
  const s = personnage({ classe, niveau, seed: 1 });
  if (ami) s.pnj = [{ id: 'tancrede', x: 2, z: 2, yaw: 0, lieu: 'refuge' }];
  return s;
}
/** Un loup increvable qui ne bouge pas et ne mord pas ; `o` change ce qu'il faut. */
function sac(s, x, z, o = {}) { const m = R.poseMob(s, 'loup', x, z, { niveau: 1 }); return Object.assign(m, { hp: 1e6, maxHp: 1e6, modeT: 1e9, biteCd: 1e9 }, o); }
function joue(s, t, input = NO, chaque) { const ev = []; for (let k = Math.round(t / DT); k > 0; k--) { chaque?.(); ev.push(...R.update(s, typeof input === 'function' ? input() : input, DT)); } return ev; }
const coups = (ev, id) => ev.filter((e) => e.type === 'hit' && e.source === 'auto' && (id == null || e.target === id)).length;
const elans = (ev) => ev.filter((e) => e.type === 'swing' || e.type === 'tir').length;
const boutons = (ev) => ev.filter((e) => e.type === 'attaque').map((e) => e.on);
const vers = (h, yaw) => { const d = Math.atan2(Math.sin(yaw - h.yaw), Math.cos(yaw - h.yaw)); return { avance: Math.abs(d) < 0.8 ? 1 : 0, cote: 0, tourne: -Math.max(-1, Math.min(1, d * 6)) }; };

describe('le bouton Attaque', () => {
  test('choisir ne frappe pas, pour aucune classe, même au contact', () => {
    for (const classe of Object.keys(CLASSES)) {
      const s = pre({ classe }), m = sac(s, 0, 2);
      assert.ok(R.selectTarget(s, m.id));
      const ev = joue(s, 4);
      assert.equal(elans(ev), 0, classe);
      assert.equal(m.hp, 1e6, classe);
      assert.ok(R.basculeAttaque(s).ok && s.hero.attaque);
      assert.ok(coups(joue(s, 4)) >= 1, `${classe} : allumée, il frappe`);
    }
  });
  test('un ami se choisit, ne se frappe pas, et remplace l’ennemi choisi', () => {
    const s = pre({ ami: true }), m = sac(s, 0, 2);
    R.selectTarget(s, m.id); R.basculeAttaque(s, true);
    assert.ok(R.selectTarget(s, 'tancrede'));
    assert.deepEqual([s.hero.targetId, s.hero.amiId, s.hero.attaque, R.getAmi(s).id], [null, 'tancrede', false, 'tancrede']);
    assert.deepEqual([R.basculeAttaque(s).ok, R.basculeAttaque(s).code], [false, 'ami']);
    assert.equal(elans(joue(s, 3)), 0);
    assert.ok(R.selectTarget(s, m.id) && s.hero.amiId === null);
    assert.equal(R.selectTarget(s, 'personne'), false);
  });
  test('sans cible, le bouton prend l’ennemi le plus proche devant ; personne : il le dit', () => {
    const s = pre();
    assert.deepEqual([R.basculeAttaque(s).ok, R.basculeAttaque(s).code, s.hero.attaque], [false, 'sans_cible', false]);
    const loin = sac(s, 0, 9), pres = sac(s, 0, 4), dos = sac(s, 0, -2);
    assert.ok(R.basculeAttaque(s).ok);
    assert.equal(s.hero.targetId, pres.id);
    assert.ok(loin.id !== dos.id);
  });
  test('rappuyer arrête de frapper, et retient le coup qui partait', () => {
    for (const classe of Object.keys(CLASSES)) {
      const s = pre({ classe }), m = sac(s, 0, 2);
      R.selectTarget(s, m.id); R.basculeAttaque(s);
      const ev = [];
      while (!s.hero.blow) ev.push(...joue(s, DT));
      assert.equal(m.hp, 1e6, `${classe} : le coup n’a pas encore porté`);
      R.basculeAttaque(s);
      ev.push(...joue(s, 4));
      assert.equal(m.hp, 1e6, `${classe} : coup retenu`);
      assert.deepEqual(boutons(ev), [true, false]);
      assert.equal(s.hero.targetId, m.id, 'la cible reste choisie');
    }
  });
  test('hors de portée il attend, allumé ; à portée il frappe sans rappuyer', () => {
    const s = pre(), m = sac(s, 0, 9);
    R.selectTarget(s, m.id); R.basculeAttaque(s);
    assert.equal(elans(joue(s, 3)), 0);
    assert.ok(s.hero.attaque);
    assert.ok(coups(joue(s, 3, { avance: 1, cote: 0, tourne: 0 })) >= 1);
  });
  test('passer à un monstre tranquille éteint l’attaque ; à un qui nous attaque, non', () => {
    const s = pre(), a = sac(s, 0, 2, { mode: 'chase' }), b = sac(s, 1, 2, { mode: 'chase' }), c = sac(s, 0, 25);   // `c` est loin : il ne nous a pas vus
    R.selectTarget(s, a.id); R.basculeAttaque(s);
    R.selectTarget(s, b.id);
    assert.ok(s.hero.attaque);
    assert.ok(coups(joue(s, 2), b.id) >= 1);
    R.selectTarget(s, c.id);
    assert.equal(s.hero.attaque, false);
    joue(s, 2);
    assert.equal(c.hp, 1e6);
  });
  test('cible morte : on enchaîne sur un attaquant ; plus personne, l’attaque s’éteint', () => {
    const s = pre(), a = sac(s, 0, 2, { mode: 'chase', hp: 1 }), b = sac(s, 1, 2, { mode: 'chase', hp: 1 }), c = sac(s, 0, 40);
    R.selectTarget(s, a.id); R.basculeAttaque(s);
    let ev = [];
    while (a.mode !== 'dead') ev = joue(s, DT);
    joue(s, 0.1);
    assert.deepEqual([s.hero.targetId, s.hero.attaque], [b.id, true]);
    ev = joue(s, 4);
    assert.equal(b.mode, 'dead');
    assert.deepEqual([s.hero.targetId, s.hero.attaque, c.hp], [null, false, 1e6]);
    assert.deepEqual(boutons(ev), [false]);
  });
  test('mourir éteint l’attaque', () => {
    const s = pre(), m = sac(s, 0, 1.8, { mode: 'chase', biteCd: 0 });
    R.selectTarget(s, m.id); R.basculeAttaque(s);
    s.hero.hp = 1;
    joue(s, 4);
    assert.deepEqual([s.hero.alive, s.hero.attaque], [false, false]);
    assert.equal(R.basculeAttaque(s).code, 'mort');
  });
  test('un sort part sans allumer l’attaque', () => {
    for (const [classe, id] of [['soldat', 'entaille'], ['rodeur', 'tir_appuye'], ['mage', 'boule_braise']]) {
      const s = pre({ classe }), m = sac(s, 0, 2);
      R.selectTarget(s, m.id);
      assert.ok(R.castSpell(s, id).ok, id);
      const ev = joue(s, (SORTS[id].incantation || 0) + 3);
      assert.ok(m.hp < 1e6, `${id} touche`);
      assert.equal(s.hero.attaque, false, id);
      assert.equal(coups(ev), 0, id);
    }
  });
});

/**
 * Emmène un monstre : le héros court tout droit et se retourne pour le frapper toutes les `chaque` secondes.
 * `chaque` infini : il ne frappe plus et s'enfuit. Le héros ne peut pas mourir : on regarde la poursuite, pas le combat.
 */
function emmene(espece, classe, { duree = 60, chaque = 4, seed = 1, groupe = 1, doux = false } = {}) {
  const s = personnage({ classe, niveau: BESTIAIRE[espece].niveaux[1], seed }), h = s.hero;
  h.x = 0; h.z = 150;
  const l = []; for (let i = 0; i < groupe; i++) l.push(R.poseMob(s, espece, i * 1.5, 157, { niveau: BESTIAIRE[espece].niveaux[1], camp: 7 }));
  const m = l[0]; for (const x of l) { x.maxHp = x.hp = 1e7; if (doux) x.biteCd = 1e9; }
  R.selectTarget(s, m.id); R.basculeAttaque(s, true);
  let fuite = -1, t = 0, loin = 0; const ev = [];
  while (t < 5 && !(m.hp < 1e7)) { h.hp = h.maxHp; h.yaw = Math.atan2(m.x - h.x, m.z - h.z); joue(s, DT, { avance: classe === 'soldat' && R.targetDistance(s) > 2.2 ? 1 : 0 }); t += DT; }
  t = 0;
  for (; t < duree && m.mode === 'chase'; t += DT) {
    h.hp = h.maxHp;
    const frappe = m.hurtT > chaque;
    if (!frappe && s.hero.attaque && !h.blow && chaque === Infinity) R.basculeAttaque(s, false);
    // il a filé devant nous (la charge du cerf) : on le contourne au lieu de buter dedans
    const a = Math.atan2(m.x - h.x, m.z - h.z), barre = R.targetDistance(s) < 4 && Math.cos(a - Math.PI) > 0.3;
    ev.push(...joue(s, DT, frappe ? { ...vers(h, a), avance: classe === 'soldat' && R.targetDistance(s) > 2.2 ? 1 : 0 } : vers(h, barre ? a + 1.6 : Math.PI)));
    loin = Math.max(loin, Math.hypot(m.x - m.homeX, m.z - m.homeZ));
    if (m.mode !== 'chase') fuite = t;
  }
  return { s, m, l, loin, fuite, ev };
}

describe('emmener un monstre avec soi', () => {
  const ESPECES = ['loup', 'renard', 'cerf', 'brigand_archer', 'garde_dechu', 'yeti', 'croc_gris'];
  test('tant qu’on le frappe de temps en temps, il suit : plus de 60 m, avec chaque classe', () => {
    for (const classe of Object.keys(CLASSES)) for (const espece of ESPECES) {
      if (classe === 'soldat' && espece === 'brigand_archer') continue;      // un archer garde ses distances : au corps à corps, on va le chercher
      const o = emmene(espece, classe, { duree: 45, chaque: 3 });
      assert.equal(o.m.mode, 'chase', `${espece}, ${classe} : lâché à ${o.loin.toFixed(0)} m`);
      assert.ok(o.loin > 60, `${espece}, ${classe} : ${o.loin.toFixed(0)} m`);
    }
  });
  test('si on court sans le frapper, il nous lâche en 5 à 10 s (15 pour un élite ou un chef)', () => {
    for (const classe of Object.keys(CLASSES)) for (const espece of ESPECES) {
      const o = emmene(espece, classe, { chaque: Infinity }), gros = BESTIAIRE[espece].rang !== 'normal' || espece === 'brigand_archer';
      assert.ok(o.fuite > 4 && o.fuite < (gros ? 15 : 10.5), `${espece}, ${classe} : ${o.fuite.toFixed(1)} s`);
    }
  });
  test('la meute suit entière, même si on n’en frappe qu’un', () => {
    const o = emmene('loup', 'rodeur', { duree: 30, groupe: 3 });
    assert.deepEqual(o.l.map((x) => x.mode), ['chase', 'chase', 'chase']);
    assert.ok(o.l.every((x) => Math.hypot(x.x - o.m.x, x.z - o.m.z) < 25), 'ils restent ensemble');
  });
  test('lâché, il rentre chez lui par où il est venu et guérit peu à peu, sans retrouver toute sa vie d’un coup', () => {
    const o = emmene('loup', 'rodeur', { duree: 14 }), { s, m } = o;
    m.maxHp = 100; m.hp = 20; s.hero.attaque = false; m.lien = m.vain = 99;
    let t = 0, avant = m.hp;
    while (m.mode === 'chase') joue(s, DT, vers(s.hero, Math.PI));
    for (; t < 40 && m.mode === 'return'; t += DT) {
      joue(s, DT, vers(s.hero, Math.PI));
      assert.ok(m.hp - avant < 5, `de ${avant} à ${m.hp} d’un coup`); avant = m.hp;
    }
    assert.ok(Math.hypot(m.x - m.homeX, m.z - m.homeZ) < 6, 'revenu chez lui');
    joue(s, 20);
    assert.equal(m.hp, m.maxHp);
  });
  test('tiré d’un endroit où il ne peut pas venir, il renonce, et plus rien ne le touche : pas de victoire sans danger', () => {
    const s = pre({ classe: 'rodeur' }), m = sac(s, 0, 10, { mode: 'chase', hp: 1e6 });
    R.selectTarget(s, m.id); R.basculeAttaque(s, true);
    const ev = joue(s, 7, NO, () => { if (m.mode === 'chase') { m.x = 0; m.z = 10; } });       // un rocher l'arrête
    assert.ok(ev.some((e) => e.type === 'wolf_return' && e.id === m.id));
    m.homeZ = 30;
    const pv = m.hp;
    R.basculeAttaque(s, true);
    joue(s, 2);
    assert.ok(m.hp >= pv, 'plus aucun coup ne porte');
  });
  test('promené longtemps sans pouvoir mordre, il retrouve son souffle et sprinte de nouveau', () => {
    const { ev, m } = emmene('loup', 'rodeur', { duree: 40, doux: true });          // on esquive toutes ses morsures
    assert.ok(ev.some((e) => e.type === 'sprint' && e.id === m.id));
  });
});
