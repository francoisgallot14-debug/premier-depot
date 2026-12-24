// Vérifie les règles demandées : cible, portée, attaque automatique, 4 sorts, loups.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, createMap, update, selectTarget, castSpell, spellStatus, revive, getTarget,
  SOLDAT, SORTS, LOUP, FORET, collide, steer, createRng, ORDRE_SORTS,
} from '../src/core/index.js';

const MAP = createMap(7);
const NO = { x: 0, z: 0 };
const DT = 1 / 60;

/** Partie avec un nombre choisi de loups placés à la main, sans arbres autour. */
function arena(wolves = [], { passive = true } = {}) {
  const map = { ...MAP, forNear: () => {} };
  const s = createGame({ seed: 3, map });
  s.wolves = s.wolves.slice(0, wolves.length);
  s.wolves.forEach((w, i) => {
    Object.assign(w, { x: wolves[i].x, z: wolves[i].z, homeX: wolves[i].x, homeZ: wolves[i].z, camp: 0, mode: 'idle', modeT: 1e9 });
    w.maxHp = w.hp = wolves[i].hp ?? 1000;
    if (passive) w.biteCd = 1e9; // ne mord pas
  });
  return s;
}
/** Avance de `sec` secondes et renvoie tous les événements. */
function run(s, sec, input = NO, dt = DT) {
  const ev = [];
  for (let t = 0; t < sec - 1e-9; t += dt) ev.push(...update(s, typeof input === 'function' ? input(s) : input, dt));
  return ev;
}
const hits = (ev, source) => ev.filter((e) => e.type === 'hit' && e.source === source);

describe('forêt', () => {
  test('même graine, même forêt ; autre graine, autre forêt', () => {
    assert.deepEqual(createMap(7).trees, MAP.trees);
    assert.notDeepEqual(createMap(8).trees, MAP.trees);
  });
  test('les clairières et les sentiers sont dégagés', () => {
    for (const o of [...MAP.trees, ...MAP.stumps]) {
      assert.ok(MAP.gladeDistance(o.x, o.z) >= 0, 'arbre dans une clairière');
      assert.ok(MAP.trailDistance(o.x, o.z) >= FORET.largeurSentier, 'arbre sur un sentier');
    }
  });
  test('on ne traverse ni les arbres ni la limite', () => {
    const r = createRng(5);
    for (let i = 0; i < 3000; i++) {
      const p = collide(MAP, { x: r.range(-60, 60), z: r.range(-60, 60) }, SOLDAT.rayon);
      assert.ok(Math.hypot(p.x, p.z) <= MAP.radius);
    }
    const s = createGame({ seed: 7 });
    s.wolves = [];
    const rng = createRng(2);
    let a = 0;
    for (let i = 0; i < 60 * 120; i++) {
      if (i % 40 === 0) a = rng.range(0, 6.28);
      update(s, { x: Math.sin(a), z: Math.cos(a) }, DT);
      for (const o of [...MAP.trees, ...MAP.rocks]) {
        assert.ok(Math.hypot(o.x - s.hero.x, o.z - s.hero.z) > o.r + SOLDAT.rayon - 0.12, 'soldat dans un obstacle');
      }
    }
  });
});

describe('déplacement', () => {
  test('le joystick déplace le soldat à sa vitesse et l’oriente', () => {
    const s = arena();
    run(s, 2, { x: 1, z: 0 });
    assert.ok(s.hero.x > SOLDAT.vitesse * 1.8 && s.hero.x <= SOLDAT.vitesse * 2);
    assert.ok(Math.abs(s.hero.yaw - Math.PI / 2) < 0.05);
  });
  test('à demi-joystick il va moins vite, relâché il s’arrête', () => {
    const s = arena();
    run(s, 1, { x: 0, z: 0.5 });
    assert.ok(Math.abs(s.hero.speed - SOLDAT.vitesse / 2) < 0.1);
    run(s, 0.6);
    assert.ok(s.hero.speed < 0.05);
  });
  test('la distance parcourue ne dépend pas du nombre d’images par seconde', () => {
    const a = arena(), b = arena();
    run(a, 2, { x: 0, z: 1 }, 1 / 120);
    run(b, 2, { x: 0, z: 1 }, 1 / 20);
    assert.ok(Math.abs(a.hero.z - b.hero.z) < 0.1);
  });
});

describe('cible et attaque automatique', () => {
  test('cible trop loin : il ne se passe rien', () => {
    const s = arena([{ x: 0, z: 15 }]);
    assert.ok(selectTarget(s, s.wolves[0].id));
    const ev = run(s, 5);
    assert.equal(ev.filter((e) => e.type === 'swing').length, 0);
    assert.equal(s.wolves[0].hp, 1000);
    assert.equal(getTarget(s).id, s.wolves[0].id);
  });
  test('à portée : attaque toute seule, à la bonne cadence et aux bons dégâts', () => {
    const s = arena([{ x: 0, z: 2 }]);
    selectTarget(s, s.wolves[0].id);
    const h = hits(run(s, 14), 'auto');
    assert.ok(h.length >= 10 && h.length <= 11, `${h.length} coups`);
    for (const e of h) assert.ok(e.amount >= SOLDAT.degats[0] && e.amount <= SOLDAT.degats[1]);
  });
  test('à côté d’un loup sans le cibler (loup passif) : pas d’attaque', () => {
    const s = arena([{ x: 0, z: 2 }]);
    assert.equal(run(s, 4).filter((e) => e.type === 'swing').length, 0);
  });
  test('on attaque aussi en marchant autour de la cible, en lui faisant face', () => {
    const s = arena([{ x: 0, z: 2 }]);
    selectTarget(s, s.wolves[0].id);
    const ev = run(s, 3, (g) => {
      const w = g.wolves[0], dx = w.x - g.hero.x, dz = w.z - g.hero.z, d = Math.hypot(dx, dz);
      return { x: dz / d, z: -dx / d };
    });
    assert.ok(hits(ev, 'auto').length >= 2);
    const w = s.wolves[0];
    assert.ok(Math.abs(Math.sin(s.hero.yaw - Math.atan2(w.x - s.hero.x, w.z - s.hero.z))) < 0.35);
  });
  test('un loup mort ne peut plus être ciblé ; on enchaîne sur celui qui attaque', () => {
    const s = arena([{ x: 0, z: 2, hp: 5 }, { x: 1.5, z: 1.5 }]);
    selectTarget(s, s.wolves[0].id);
    const ev = run(s, 2);
    assert.ok(ev.some((e) => e.type === 'wolf_death'));
    assert.equal(s.hero.targetId, s.wolves[1].id);
    assert.equal(selectTarget(s, s.wolves[0].id), false);
  });
});

describe('Tourbillon', () => {
  test('dure 3 s, 6 coups sur tous les loups proches, aucun sur les autres', () => {
    const s = arena([{ x: 0, z: 2 }, { x: 2, z: 0 }, { x: 0, z: -7.4 }]);
    s.wolves[2].x = 0; s.wolves[2].z = -30; s.wolves[2].homeZ = -30;
    assert.ok(castSpell(s, 'tourbillon').ok);
    const ev = run(s, 3.2);
    const h = hits(ev, 'tourbillon');
    assert.equal(h.filter((e) => e.target === s.wolves[0].id).length, 6);
    assert.equal(h.filter((e) => e.target === s.wolves[1].id).length, 6);
    assert.equal(h.filter((e) => e.target === s.wolves[2].id).length, 0);
    assert.equal(s.hero.whirl, null);
    assert.ok(ev.some((e) => e.type === 'whirl_end'));
  });
  test('sans cible c’est possible, et on bouge pendant', () => {
    const s = arena();
    assert.ok(castSpell(s, 'tourbillon').ok);
    run(s, 2.5, { x: 1, z: 0 });
    assert.ok(s.hero.whirl);
    assert.ok(s.hero.x > SOLDAT.vitesse * 2.2);
  });
  test('pendant le tourbillon : ni attaque auto, ni charge, ni entaille, mais le bouclier oui', () => {
    const s = arena([{ x: 0, z: 2 }]);
    selectTarget(s, s.wolves[0].id);
    castSpell(s, 'tourbillon');
    const ev = run(s, 1);
    assert.equal(ev.filter((e) => e.type === 'swing').length, 0);
    assert.equal(castSpell(s, 'entaille').code, 'canalise');
    assert.equal(castSpell(s, 'charge').code, 'canalise');
    assert.ok(castSpell(s, 'bouclier').ok);
  });
});

describe('Bouclier', () => {
  const bite = (s, n) => { s.wolves[0].biteCd = 0; return run(s, n); };
  test('prend les dégâts à la place des PV', () => {
    const s = arena([{ x: 0, z: 1.8 }]);
    castSpell(s, 'bouclier');
    const ev = bite(s, 7);
    assert.ok(ev.some((e) => e.type === 'absorb'));
    assert.equal(s.hero.hp, SOLDAT.pv);
    assert.ok(s.hero.shield.amount < SORTS.bouclier.absorption);
  });
  test('disparaît au bout de 8 s', () => {
    const s = arena();
    castSpell(s, 'bouclier');
    run(s, 7.9);
    assert.ok(s.hero.shield);
    const ev = run(s, 0.2);
    assert.equal(s.hero.shield, null);
    assert.equal(ev.find((e) => e.type === 'shield_end').reason, 'fini');
  });
  test('se brise quand il est vidé, et le reste passe sur les PV', () => {
    const s = arena([{ x: 0, z: 1.8 }]);
    castSpell(s, 'bouclier');
    s.hero.shield.amount = 2;
    const ev = bite(s, 1.2);
    assert.equal(ev.find((e) => e.type === 'shield_end').reason, 'brise');
    const b = hits(ev, 'morsure')[0];
    assert.ok(b.amount >= LOUP.degats[0] - 2 && b.amount <= LOUP.degats[1] - 2);
  });
});

describe('Charge', () => {
  test('refusée sans cible, trop près et trop loin', () => {
    const s = arena([{ x: 0, z: 30 }]);
    assert.equal(castSpell(s, 'charge').code, 'sans_cible');
    selectTarget(s, s.wolves[0].id);
    assert.equal(castSpell(s, 'charge').code, 'trop_loin');
    s.hero.z = 25.5;
    assert.equal(castSpell(s, 'charge').code, 'trop_pres');
    assert.equal(s.hero.cds.charge, 0, 'un refus ne lance pas la recharge');
  });
  test('fonce jusqu’à la cible en moins d’une seconde puis attaque', () => {
    const s = arena([{ x: 3, z: 15 }]);
    selectTarget(s, s.wolves[0].id);
    assert.ok(castSpell(s, 'charge').ok);
    const ev = run(s, 1);
    assert.ok(ev.find((e) => e.type === 'charge_end').reached);
    assert.ok(hits(ev, 'auto').length >= 1);
  });
  test('atteint la cible à travers la vraie forêt', () => {
    const rng = createRng(11);
    let n = 0, ok = 0;
    while (n < 300) {
      const s = createGame({ seed: 7 });
      const a = rng.range(0, 6.28), r = rng.range(0, 45), b = rng.range(0, 6.28), d = rng.range(6.5, 19);
      const p = collide(s.map, { x: Math.cos(a) * r, z: Math.sin(a) * r }, 0.5);
      const q = collide(s.map, { x: p.x + Math.cos(b) * d, z: p.z + Math.sin(b) * d }, 0.5);
      const w = s.wolves[0];
      s.wolves = [w];
      Object.assign(w, { x: q.x, z: q.z, homeX: q.x, homeZ: q.z, modeT: 1e9 });
      Object.assign(s.hero, p);
      selectTarget(s, w.id);
      if (!castSpell(s, 'charge').ok) continue;
      n++;
      if (run(s, 2).find((e) => e.type === 'charge_end')?.reached) ok++;
    }
    assert.ok(ok / n > 0.98, `${ok}/${n}`);
  });
});

describe('Entaille', () => {
  test('refusée hors de portée', () => {
    const s = arena([{ x: 0, z: 8 }]);
    selectTarget(s, s.wolves[0].id);
    assert.equal(castSpell(s, 'entaille').code, 'trop_loin');
  });
  test('un coup tout de suite, puis 8 fois 5 dégâts', () => {
    const s = arena([{ x: 0, z: 2 }]);
    selectTarget(s, s.wolves[0].id);
    assert.ok(castSpell(s, 'entaille').ok);
    const ev = run(s, 0.3);
    assert.equal(hits(ev, 'entaille').length, 1);
    assert.ok(s.wolves[0].bleed);
    const b = hits(run(s, 10), 'saignement');
    assert.equal(b.length, 8);
    assert.ok(b.every((e) => e.amount === SORTS.entaille.saignement));
    assert.equal(s.wolves[0].bleed, null);
  });
  test('le saignement continue si on s’éloigne et peut tuer', () => {
    const s = arena([{ x: 0, z: 2, hp: 30 }]);
    selectTarget(s, s.wolves[0].id);
    castSpell(s, 'entaille');
    run(s, 0.3);
    selectTarget(s, null);
    Object.assign(s.hero, { x: 0, z: -20 });
    assert.ok(run(s, 6).some((e) => e.type === 'hit' && e.source === 'saignement' && e.kill));
  });
});

describe('barre de sorts', () => {
  test('chaque sort a une recharge et se relance ensuite', () => {
    for (const id of ORDRE_SORTS) {
      const s = arena([{ x: 0, z: id === 'charge' ? 12 : 2 }]);
      selectTarget(s, s.wolves[0].id);
      assert.ok(castSpell(s, id).ok, id);
      assert.equal(castSpell(s, id).ok, false, id);
      run(s, SORTS[id].recharge + 0.1);
      const st = spellStatus(s, id);
      assert.equal(st.cd, 0);
      if (id !== 'charge') assert.ok(st.usable, `${id} ${st.code}`);
    }
  });
  test('un appui juste avant la fin de la recharge n’est pas perdu', () => {
    const s = arena();
    castSpell(s, 'bouclier');
    s.hero.shield = null;
    s.hero.cds.bouclier = 0.2;
    assert.ok(castSpell(s, 'bouclier').queued);
    run(s, 0.3);
    assert.ok(s.hero.shield);
  });
});

describe('loups', () => {
  test('calmes au loin, attaquent de près, et préviennent la meute', () => {
    const s = arena([{ x: 0, z: 12 }, { x: 3, z: 13 }], { passive: false });
    s.wolves.forEach((w) => { w.camp = 3; w.biteCd = 0; });
    run(s, 2);
    assert.ok(s.wolves.every((w) => w.mode === 'idle'));
    s.hero.z = 5;
    const ev = run(s, 6);
    assert.equal(new Set(ev.filter((e) => e.type === 'aggro').map((e) => e.id)).size, 2);
    assert.ok(hits(ev, 'morsure').length > 1);
    assert.ok(s.hero.hp < SOLDAT.pv);
    assert.ok(getTarget(s), 'le soldat riposte sur celui qui le mord');
  });
  test('s’écarter à temps fait mordre dans le vide', () => {
    const s = arena([{ x: 0, z: 1.8 }], { passive: false });
    s.wolves[0].mode = 'chase'; s.wolves[0].biteCd = 0; s.wolves[0].yaw = Math.PI;
    let ev = [];
    while (!ev.some((e) => e.type === 'bite_start')) ev = update(s, NO, DT);
    ev = run(s, 0.5, { x: 0, z: -1 });
    assert.ok(ev.some((e) => e.type === 'bite_miss'));
    assert.equal(s.hero.hp, SOLDAT.pv);
  });
  test('abandonnent si on les emmène trop loin, et se soignent', () => {
    const s = arena([{ x: 0, z: 3, hp: 100 }]);
    s.wolves[0].hp = 40; s.wolves[0].mode = 'chase';
    s.hero.z = -40;
    const ev = run(s, 20);
    assert.ok(ev.some((e) => e.type === 'wolf_return'));
    assert.equal(s.wolves[0].mode, 'idle');
    assert.equal(s.wolves[0].hp, 100);
  });
  test('réapparaissent, mais pas à côté du soldat', () => {
    const s = arena([{ x: 0, z: 2, hp: 1 }]);
    selectTarget(s, s.wolves[0].id);
    run(s, LOUP.reapparition + 5);
    s.wolves[0].homeX = 0; s.wolves[0].homeZ = 5;
    assert.equal(s.wolves[0].mode, 'dead');
    s.hero.z = -30;
    assert.ok(run(s, 1).some((e) => e.type === 'wolf_respawn'));
  });
});

describe('vie et mort', () => {
  test('les PV remontent hors combat seulement', () => {
    const s = arena();
    s.hero.hp = 50;
    s.hero.lastFight = 0;
    s.hero.inCombat = true;
    run(s, 3);
    assert.equal(s.hero.hp, 50);
    run(s, 20);
    assert.equal(s.hero.hp, SOLDAT.pv);
  });
  test('à 0 PV il tombe, les loups repartent, et on peut se relever', () => {
    const s = arena([{ x: 0, z: 1.8 }], { passive: false });
    s.hero.hp = 1; s.wolves[0].biteCd = 0;
    const ev = run(s, 3);
    assert.ok(ev.some((e) => e.type === 'hero_death'));
    assert.equal(castSpell(s, 'bouclier').code, 'mort');
    assert.notEqual(s.wolves[0].mode, 'chase');
    assert.ok(revive(s));
    assert.equal(s.hero.hp, SOLDAT.pv);
    assert.ok(s.hero.alive);
  });
});
