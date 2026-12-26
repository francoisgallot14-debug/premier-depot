// Vérifie les règles demandées : cible, portée, orientation, attaque automatique, 5 sorts, loups.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, createMap, update, selectTarget, basculeAttaque, cycleTarget, faitFace, commandes, castSpell, spellStatus, revive, getTarget, poseMob, creeMobs,
  SOLDAT, SORTS, LOUP, ZONES, CLASSES, collide, steer, createRng, ORDRE_SORTS,
} from '../src/core/index.js';
import { pre, vide } from './balance.mjs';

const MAP = createMap(7);
/** La vie d'un soldat neuf : celle de sa classe, et son petit élan des premiers niveaux. */
const PV = Math.round(SOLDAT.pv * (1 + CLASSES.soldat.elan[0]));
const NO = { avance: 0, tourne: 0 };
const AVANCE = { avance: 1, tourne: 0 }, RECULE = { avance: -1, tourne: 0 };
/** Le joystick d'un joueur qui veut regarder dans cette direction : il tourne du bon côté, et avance quand il y est presque. */
const vers = (h, yaw, avance = 1) => {
  const d = Math.atan2(Math.sin(yaw - h.yaw), Math.cos(yaw - h.yaw));
  return { avance: Math.abs(d) < 0.6 ? avance : 0, tourne: -Math.max(-1, Math.min(1, d * 6)) };
};
const DT = 1 / 60;

/** Un soldat au milieu d'un pré sans arbre ni refuge, qui connaît déjà ses cinq sorts, et des loups posés à la main. */
function arena(wolves = [], { passive = true } = {}) {
  const s = createGame({ seed: 3, map: pre(MAP) });
  vide(s); s.pnj = []; s.prochainMob = 1;
  Object.assign(s.hero, { x: 0, z: 0, yaw: 0, sorts: [...ORDRE_SORTS] });
  for (const l of wolves) {
    const w = poseMob(s, 'loup', l.x, l.z, { camp: 0 });
    Object.assign(w, { mode: 'idle', modeT: 1e9 });
    w.maxHp = w.hp = l.hp ?? 1000;
    if (passive) w.biteCd = 1e9; // ne mord pas
  }
  return s;
}
/** Avance de `sec` secondes et renvoie tous les événements. */
function run(s, sec, input = NO, dt = DT) {
  const ev = [];
  for (let t = 0; t < sec - 1e-9; t += dt) ev.push(...update(s, typeof input === 'function' ? input(s) : input, dt));
  return ev;
}
/** Choisir ne frappe plus (voir attaque.test.mjs) : ici on choisit et on allume l'attaque, comme un joueur qui appuie sur les deux. */
const attaque = (s, id) => { const ok = selectTarget(s, id); if (ok) basculeAttaque(s, true); return ok; };
/** Plus un coup échangé depuis longtemps : il ne tient plus à nous. */
const oublie = (w) => { w.lien = 99; };
const hits = (ev, source) => ev.filter((e) => e.type === 'hit' && e.source === source);

describe('forêt', () => {
  test('même graine, même forêt ; autre graine, autre forêt', () => {
    assert.deepEqual(createMap(7).trees, MAP.trees);
    assert.notDeepEqual(createMap(8).trees, MAP.trees);
  });
  test('les clairières et les sentiers sont dégagés', () => {
    const poses = ZONES.foret.arbresPoses;                                  // le chêne où Colin s'est réfugié : posé exprès au milieu des Coupes
    for (const o of [...MAP.trees, ...MAP.stumps]) {
      if (!poses.some((p) => p.x === o.x && p.z === o.z)) assert.ok(MAP.gladeDistance(o.x, o.z) >= 0, 'arbre dans une clairière');
      assert.ok(MAP.trailDistance(o.x, o.z) >= ZONES.foret.largeurSentier, 'arbre sur un sentier');
    }
  });
  test('on ne traverse ni les arbres ni la limite', () => {
    const r = createRng(5);
    for (let i = 0; i < 3000; i++) {
      const p = collide(MAP, { x: r.range(-60, 60), z: r.range(-60, 60) }, SOLDAT.rayon);
      assert.ok(Math.hypot(p.x, p.z) <= MAP.radius);
    }
    const s = createGame({ seed: 7, ouvert: true });
    vide(s);
    const rng = createRng(2);
    let a = 0;
    for (let i = 0; i < 60 * 120; i++) {
      if (i % 40 === 0) a = rng.range(0, 6.28);
      update(s, vers(s.hero, a), DT);
      for (const o of [...MAP.trees, ...MAP.rocks]) {
        assert.ok(Math.hypot(o.x - s.hero.x, o.z - s.hero.z) > o.r + SOLDAT.rayon - 0.12, 'soldat dans un obstacle');
      }
    }
  });
});

describe('déplacement', () => {
  test('en haut il avance, en bas il recule moins vite, sans changer de direction', () => {
    const s = arena();
    run(s, 2, AVANCE);
    assert.ok(s.hero.z > SOLDAT.vitesse * 1.8 && s.hero.z <= SOLDAT.vitesse * 2);
    const z = s.hero.z;
    run(s, 2, RECULE);
    assert.ok(z - s.hero.z > 5 && z - s.hero.z < SOLDAT.vitesse * SOLDAT.vitesseRecul * 2);
    assert.deepEqual([s.hero.yaw, Math.abs(s.hero.x) < 1e-9], [0, true]);
  });
  test('pas de côté : à droite de l’image ou à gauche, sans se tourner, presque aussi vite', () => {
    for (const yaw of [0, 0.8, -2.4]) for (const cote of [1, -1]) {
      const s = arena(), h = s.hero;
      h.yaw = yaw;
      run(s, 2, { cote });
      const droite = -Math.cos(yaw) * h.x + Math.sin(yaw) * h.z, devant = Math.sin(yaw) * h.x + Math.cos(yaw) * h.z;
      assert.ok(droite * cote > SOLDAT.vitesse * SOLDAT.vitesseCote * 1.85 && droite * cote <= SOLDAT.vitesse * SOLDAT.vitesseCote * 2, `${droite}`);
      assert.ok(Math.abs(devant) < 1e-6);
      assert.equal(h.yaw, yaw);
    }
  });
  test('en diagonale, il ne va jamais plus vite que tout droit, ni par à-coups d’une direction à l’autre', () => {
    let avant = null;
    for (let deg = 0; deg <= 360; deg += 3) {
      const a = (deg * Math.PI) / 180, s = arena();
      run(s, 1.5, { avance: Math.cos(a) * 1.2, cote: Math.sin(a) * 1.2 });
      const v = s.hero.speed;
      assert.ok(v <= SOLDAT.vitesse + 1e-6 && v >= SOLDAT.vitesse * SOLDAT.vitesseRecul - 0.01, `${deg}° : ${v}`);
      if (avant != null) assert.ok(Math.abs(v - avant) < 0.6, `saut à ${deg}° : ${avant} → ${v}`);
      avant = v;
    }
  });
  test('il tourne autour d’un loup avec les deux joysticks, en le frappant', () => {
    const s = arena([{ x: 0, z: 2 }]), w = s.wolves[0];
    attaque(s, w.id);
    let tour = 0, a = Math.atan2(s.hero.x - w.x, s.hero.z - w.z);
    const ev = run(s, 6, (g) => {
      const h = g.hero, b = Math.atan2(h.x - w.x, h.z - w.z), d = Math.hypot(h.x - w.x, h.z - w.z);
      tour += Math.atan2(Math.sin(b - a), Math.cos(b - a)); a = b;
      const e = Math.atan2(w.x - h.x, w.z - h.z) - h.yaw, ecart = Math.atan2(Math.sin(e), Math.cos(e));
      return { cote: 0.7, avance: Math.max(-1, Math.min(1, (d - 2) * 2)), tourne: -Math.max(-1, Math.min(1, ecart * 4)) };
    });
    assert.ok(Math.abs(tour) > 5, `tour de ${tour.toFixed(1)} rad`);
    assert.ok(hits(ev, 'auto').length >= 4);
  });
  test('joystick droit sur le côté, il tourne sur place : un demi-tour en une seconde environ', () => {
    for (const [tourne, signe] of [[1, -1], [-1, 1]]) {
      const s = arena();
      run(s, 1, { avance: 0, tourne });
      assert.ok(Math.abs(s.hero.yaw * signe - SOLDAT.rotation) < 0.3, `yaw ${s.hero.yaw}`);
      assert.ok(Math.hypot(s.hero.x, s.hero.z) < 1e-6);
    }
  });
  const ZERO = { x: 0, y: 0 }, gauche = (x, y) => commandes({ x, y }, ZERO), droite = (x, y) => commandes(ZERO, { x, y });
  const pres = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
  test('joystick gauche : devant, derrière, pas de côté, et jamais de rotation', () => {
    for (const [x, y, avance, cote] of [[0, 1, 1, 0], [0, -1, -1, 0], [1, 0, 0, 1], [-1, 0, 0, -1], [0.707, 0.707, 0.707, 0.707], [-0.707, -0.707, -0.707, -0.707]]) {
      const c = gauche(x, y);
      pres(c.avance, avance, 2e-3); pres(c.cote, cote, 2e-3);
      assert.deepEqual([c.tourne, c.incline], [0, 0]);
    }
    assert.deepEqual([gauche(0.12, 0.98).cote, gauche(1, 0.1).avance, gauche(-1, -0.12).avance], [0, 0, 0], 'un pouce un peu de travers va tout droit');
    const lent = gauche(0, 0.4);
    assert.ok(lent.avance > 0.3 && lent.avance < 0.7, 'poussé à moitié, il marche');
    assert.deepEqual({ ...commandes(ZERO, ZERO) }, { avance: 0, cote: 0, tourne: 0, incline: 0 });
  });
  test('joystick droit : tourne et lève les yeux, sans déplacer, et finement près du centre', () => {
    pres(droite(1, 0).tourne, 1, 0.01); pres(droite(-1, 0).tourne, -1, 0.01);
    pres(droite(0, 1).incline, 1); pres(droite(0, -1).incline, -1);
    assert.deepEqual([droite(0.92, 0.38).incline, droite(-0.95, -0.28).incline, droite(0.1, 1).tourne], [0, 0, 0], 'tourner ne fait pas lever les yeux');
    assert.ok(droite(0.3, 0).tourne < 0.25 && droite(0.3, 0).tourne > 0.08);
    for (const [x, y] of [[1, 0], [0.5, -0.8]]) assert.deepEqual([droite(x, y).avance, droite(x, y).cote], [0, 0]);
  });
  test('relâché, il s’arrête', () => {
    const s = arena();
    run(s, 1, AVANCE);
    run(s, 0.6);
    assert.ok(s.hero.speed < 0.05);
  });
  test('la distance parcourue ne dépend pas du nombre d’images par seconde', () => {
    const a = arena(), b = arena();
    run(a, 2, AVANCE, 1 / 120);
    run(b, 2, AVANCE, 1 / 20);
    assert.ok(Math.abs(a.hero.z - b.hero.z) < 0.1);
  });
});

describe('cible et attaque automatique', () => {
  test('cible trop loin : il ne se passe rien', () => {
    const s = arena([{ x: 0, z: 15 }]);
    assert.ok(attaque(s, s.wolves[0].id));
    const ev = run(s, 5);
    assert.equal(ev.filter((e) => e.type === 'swing').length, 0);
    assert.equal(s.wolves[0].hp, 1000);
    assert.equal(getTarget(s).id, s.wolves[0].id);
  });
  test('à portée, attaque allumée : il frappe à la bonne cadence et aux bons dégâts', () => {
    const s = arena([{ x: 0, z: 2 }]);
    attaque(s, s.wolves[0].id);
    const h = hits(run(s, 14), 'auto');
    assert.ok(h.length >= 10 && h.length <= 11, `${h.length} coups`);
    for (const e of h) assert.ok(e.amount >= SOLDAT.degats[0] && e.amount <= SOLDAT.degats[1]);
  });
  test('à côté d’un loup sans le cibler (loup passif) : pas d’attaque', () => {
    const s = arena([{ x: 0, z: 2 }]);
    assert.equal(run(s, 4).filter((e) => e.type === 'swing').length, 0);
  });
  test('il ne se tourne jamais tout seul vers sa cible, et mal tourné il ne frappe pas', () => {
    const s = arena([{ x: 0, z: -2 }]);                         // derrière lui
    attaque(s, s.wolves[0].id);
    const ev = run(s, 5);
    assert.equal(s.hero.yaw, 0);
    assert.equal(ev.filter((e) => e.type === 'swing').length, 0);
    const n = ev.filter((e) => e.type === 'pas_en_face').length;
    assert.ok(n >= 2 && n <= 3, `prévenu ${n} fois en 5 s`);
    run(s, 0.9, { avance: 0, tourne: 1 });                      // il se retourne
    assert.ok(faitFace(s));
    assert.ok(hits(run(s, 2), 'auto').length >= 1);
  });
  test('il frappe jusqu’à 70° de chaque côté, pas plus loin', () => {
    for (const [deg, oui] of [[0, true], [65, true], [-65, true], [75, false], [-75, false], [180, false]]) {
      const a = (deg * Math.PI) / 180, s = arena([{ x: 2 * Math.sin(a), z: 2 * Math.cos(a) }]);
      attaque(s, s.wolves[0].id);
      assert.equal(hits(run(s, 1.2), 'auto').length > 0, oui, `${deg}°`);
    }
  });
  test('Entaille et Charge demandent aussi de faire face, et disent pourquoi', () => {
    for (const [id, z] of [['entaille', -2], ['charge', -12]]) {
      const s = arena([{ x: 0, z }]);
      attaque(s, s.wolves[0].id);
      const r = castSpell(s, id);
      assert.deepEqual([r.ok, r.code, r.reason], [false, 'pas_en_face', 'Tu ne lui fais pas face'], id);
      s.hero.yaw = Math.PI;
      assert.ok(castSpell(s, id).ok, id);
    }
  });
  test('un loup mort ne peut plus être ciblé ; on enchaîne sur celui qui attaque', () => {
    const s = arena([{ x: 0, z: 2, hp: 5 }, { x: 1.5, z: 1.5 }]);
    attaque(s, s.wolves[0].id);
    const ev = run(s, 2);
    assert.ok(ev.some((e) => e.type === 'wolf_death'));
    assert.equal(s.hero.targetId, s.wolves[1].id);
    assert.equal(attaque(s, s.wolves[0].id), false);
  });
});

describe('bouton « cible suivante »', () => {
  test('passe d’un loup à l’autre, du plus proche au plus loin, et fait le tour', () => {
    const s = arena([{ x: 0, z: 9 }, { x: 2, z: 5 }, { x: -3, z: 13 }, { x: 0, z: 40 }]);
    const vus = [];
    for (let i = 0; i < 6; i++) { assert.ok(cycleTarget(s, 0)); vus.push(s.hero.targetId); }
    assert.deepEqual(vus, [2, 1, 3, 2, 1, 3]);
  });
  test('dans un combat, seulement ceux qui attaquent', () => {
    const s = arena([{ x: 0, z: 3 }, { x: 2, z: 2 }, { x: -3, z: 4 }, { x: 1, z: 1 }]);
    s.wolves[0].mode = s.wolves[1].mode = s.wolves[2].mode = 'chase';
    const vus = new Set();
    for (let i = 0; i < 9; i++) { cycleTarget(s, 0); vus.add(s.hero.targetId); }
    assert.deepEqual([...vus].sort(), [1, 2, 3]);
  });
  test('hors combat, les loups à l’écran passent avant ceux de derrière ; personne : rien', () => {
    const s = arena([{ x: 0, z: -9 }, { x: 0, z: 15 }]);
    cycleTarget(s, 0);
    assert.equal(s.hero.targetId, 2);
    const seul = arena([{ x: 0, z: 9 }]);
    assert.ok(cycleTarget(seul, 0));
    assert.equal(cycleTarget(seul, 0), false);
    assert.equal(seul.hero.targetId, 1);
  });
});

describe('Bolas', () => {
  test('se lancent même en tournant le dos : on peut ralentir et fuir', () => {
    const s = arena([{ x: 0, z: -6 }]);
    attaque(s, 1);
    assert.equal(faitFace(s), false);
    assert.ok(castSpell(s, 'bolas').ok);
    run(s, 1, AVANCE);
    assert.ok(s.wolves[0].slow);
  });
  const lance = (z = 10) => {
    const s = arena([{ x: 0, z }]);
    s.wolves[0].mode = 'chase';
    attaque(s, 1);
    assert.ok(castSpell(s, 'bolas').ok);
    return s;
  };
  test('touche après un court vol, ralentit de 60 % pendant 6 s, puis c’est fini', () => {
    const s = lance(15), w = s.wolves[0];
    const ev = run(s, 0.3);
    assert.ok(ev.some((e) => e.type === 'bolas_throw') && !w.slow);
    ev.push(...run(s, 0.7));
    assert.ok(w.slow && ev.some((e) => e.type === 'slow_start') && hits(ev, 'bolas').length === 1);
    s.hero.z = -60; w.homeZ = 0; w.souffle = 0;
    run(s, 0.3);
    assert.ok(Math.abs(w.speed - LOUP.vitesseCourse * SORTS.bolas.vitesseCible) < 0.05, `${w.speed} m/s`);
    w.homeZ = w.z;
    const t0 = s.time;
    while (w.slow && s.time < 20) { w.homeZ = w.z; run(s, DT); }
    assert.ok(Math.abs(s.time - t0 - (SORTS.bolas.duree - 0.55)) < 0.5, `${s.time - t0}`);
    run(s, 0.1);
    assert.ok(w.mode === 'chase' && w.speed > LOUP.vitesseCourse * 0.95, 'il repart ; l’entrave ne lui a pas fait perdre la trace');
  });
  test('trop loin : ne part pas ; loup mort ou reparti : plus de corde', () => {
    const s = arena([{ x: 0, z: 17 }]);
    attaque(s, 1);
    assert.equal(castSpell(s, 'bolas').code, 'trop_loin');
    const m = lance(8);
    run(m, 1);
    assert.ok(m.wolves[0].slow);
    m.wolves[0].homeZ = 100; oublie(m.wolves[0]);
    const ev = run(m, 0.1);
    assert.ok(!m.wolves[0].slow && ev.some((e) => e.type === 'slow_end'));
  });
  test('on peut tenir un loup à distance : saignement, bolas, course, et il ne mord plus', () => {
    const s = arena([{ x: 0, z: 2 }], { passive: false }), w = s.wolves[0];
    w.mode = 'chase'; w.biteCd = 1.2;
    attaque(s, 1);
    castSpell(s, 'entaille');
    run(s, 0.5);
    assert.ok(castSpell(s, 'bolas').ok);
    run(s, 0.5);
    const pv = s.hero.hp, avant = w.hp;
    w.homeZ = -15;
    s.hero.yaw = Math.PI;                                       // il a fait demi-tour
    const ev = run(s, 5, AVANCE);
    assert.equal(s.hero.hp, pv);
    assert.ok(avant - w.hp >= 20, `${avant - w.hp} dégâts en fuyant`);
    assert.ok(Math.hypot(w.x - s.hero.x, w.z - s.hero.z) > 10);
    assert.ok(!ev.some((e) => e.type === 'hit' && e.target === 'hero'));
  });
});

describe('contre un loup', () => {
  test('il s’arrête au contact sans pousser le loup, même s’il vise jusqu’à 35° à côté', () => {
    for (const a of [0, -0.35, 0.35, -0.6, 0.6]) {
      const s = arena([{ x: 0, z: 1.75 }]), w = s.wolves[0];
      w.mode = 'chase';
      s.hero.yaw = a;
      attaque(s, w.id);
      run(s, 5, AVANCE);
      const d = Math.hypot(w.x - s.hero.x, w.z - s.hero.z);
      assert.ok(d > 1.15 && d < SOLDAT.portee && faitFace(s), `${a} rad : à ${d.toFixed(1)} m`);
      assert.ok(Math.hypot(w.x, w.z - 1.75) < 0.6, 'le loup n’est pas poussé');
    }
  });
  test('mais il peut passer à côté, reculer, et traverser en Tourbillon', () => {
    const cote = arena([{ x: 0, z: 1.6 }]);
    attaque(cote, cote.wolves[0].id);
    cote.hero.yaw = Math.PI / 2;
    run(cote, 0.5, AVANCE);
    assert.ok(cote.hero.x > 1.5, `côté ${cote.hero.x}`);
    const recul = arena([{ x: 0, z: 1.6 }]);
    attaque(recul, recul.wolves[0].id);
    run(recul, 0.8, RECULE);
    assert.ok(recul.hero.z < -1.5, `recul ${recul.hero.z}`);
    const tourne = arena([{ x: 0, z: 1.6 }]);
    attaque(tourne, tourne.wolves[0].id);
    castSpell(tourne, 'tourbillon');
    run(tourne, 1, AVANCE);
    assert.ok(tourne.hero.z > 3, `Tourbillon ${tourne.hero.z}`);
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
    run(s, 2.5, AVANCE);
    assert.ok(s.hero.whirl);
    assert.ok(s.hero.z > SOLDAT.vitesse * 2.2);
  });
  test('pendant le tourbillon : ni attaque auto, ni charge, ni entaille, mais le bouclier oui', () => {
    const s = arena([{ x: 0, z: 2 }]);
    attaque(s, s.wolves[0].id);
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
    assert.equal(s.hero.hp, PV);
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
    attaque(s, s.wolves[0].id);
    assert.equal(castSpell(s, 'charge').code, 'trop_loin');
    s.hero.z = 25.5;
    assert.equal(castSpell(s, 'charge').code, 'trop_pres');
    assert.equal(s.hero.cds.charge, 0, 'un refus ne lance pas la recharge');
  });
  test('fonce jusqu’à la cible en moins d’une seconde puis attaque', () => {
    const s = arena([{ x: 3, z: 15 }]);
    attaque(s, s.wolves[0].id);
    assert.ok(castSpell(s, 'charge').ok);
    const ev = run(s, 1);
    assert.ok(ev.find((e) => e.type === 'charge_end').reached);
    assert.ok(hits(ev, 'auto').length >= 1);
  });
  test('Entaille ou Tourbillon demandés pendant la Charge partent à l’arrivée', () => {
    for (const id of ['entaille', 'tourbillon']) {
      const s = arena([{ x: 0, z: 14 }]);
      attaque(s, s.wolves[0].id);
      castSpell(s, 'charge');
      run(s, 0.1);
      assert.deepEqual(castSpell(s, id), { ok: true, queued: true });
      const ev = run(s, 1);
      ev.splice(ev.findIndex((e) => e.type === 'sort'), 1);
      const fin = ev.findIndex((e) => e.type === 'charge_end');
      const sort = ev.findIndex((e) => (id === 'entaille' ? e.type === 'swing' && e.kind === 'entaille' : e.type === 'whirl_start'));
      assert.ok(fin >= 0 && sort === fin + 1, `${id} : juste après l’arrivée (${fin}, ${sort})`);
      assert.ok(s.hero.cds[id] > 0);
    }
    const s = arena([{ x: 0, z: 14 }]);
    s.hero.cds.entaille = 4;
    attaque(s, s.wolves[0].id);
    castSpell(s, 'charge');
    assert.equal(castSpell(s, 'entaille').ok, false, 'en recharge : refusé');
    assert.equal(castSpell(s, 'charge').ok, false);
  });
  test('atteint la cible à travers la vraie forêt', () => {
    const rng = createRng(11);
    let n = 0, ok = 0;
    while (n < 300) {
      const s = createGame({ seed: 7, niveau: 3, ouvert: true });
      const a = rng.range(0, 6.28), r = rng.range(0, 45), b = rng.range(0, 6.28), d = rng.range(6.5, 19);
      const p = collide(s.map, { x: Math.cos(a) * r, z: Math.sin(a) * r }, 0.5);
      const q = collide(s.map, { x: p.x + Math.cos(b) * d, z: p.z + Math.sin(b) * d }, 0.5);
      vide(s);
      const w = poseMob(s, 'loup', q.x, q.z);
      Object.assign(w, { x: q.x, z: q.z, homeX: q.x, homeZ: q.z, modeT: 1e9 });
      Object.assign(s.hero, p);
      attaque(s, w.id);
      if (Math.hypot(p.x, p.z) < 22 || s.map.estRefuge(q.x, q.z)) continue;   // la palissade du refuge, elle, arrête bien une charge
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
    attaque(s, s.wolves[0].id);
    assert.equal(castSpell(s, 'entaille').code, 'trop_loin');
  });
  test('un coup tout de suite, puis 8 fois 5 dégâts', () => {
    const s = arena([{ x: 0, z: 2 }]);
    attaque(s, s.wolves[0].id);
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
    attaque(s, s.wolves[0].id);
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
      attaque(s, s.wolves[0].id);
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
    assert.ok(s.hero.hp < PV);
    assert.ok(getTarget(s), 'le soldat riposte sur celui qui le mord');
  });
  test('s’écarter à temps fait mordre dans le vide', () => {
    const s = arena([{ x: 0, z: 1.8 }], { passive: false });
    s.wolves[0].mode = 'chase'; s.wolves[0].biteCd = 0; s.wolves[0].yaw = Math.PI;
    let ev = [];
    while (!ev.some((e) => e.type === 'bite_start')) ev = update(s, NO, DT);
    s.hero.yaw = Math.PI; s.hero.vz = -SOLDAT.vitesse;          // il court déjà, dos au loup
    ev = run(s, 0.5, AVANCE);
    assert.ok(ev.some((e) => e.type === 'bite_miss'));
    assert.equal(s.hero.hp, PV);
  });
  test('reculer évite des morsures, mais pas toutes ; courir les évite presque toutes', () => {
    // `v` : sa vitesse au moment où le loup ouvre la gueule
    const essai = (yaw, ordre, v) => {
      let touche = 0, vide = 0;
      for (let seed = 0; seed < 60; seed++) {
        const s = arena([{ x: 0, z: 1.6 }], { passive: false });
        s.rng = createRng(seed + 1);
        const w = s.wolves[0];
        w.mode = 'chase'; w.biteCd = 0; w.yaw = Math.PI;
        attaque(s, w.id);
        s.hero.yaw = yaw; s.hero.vz = -v;
        const ev = run(s, 0.6, ordre);
        if (ev.some((e) => e.type === 'bite_miss')) vide++;
        if (ev.some((e) => e.type === 'hit' && e.target === 'hero')) touche++;
      }
      return { touche, vide };
    };
    const recul = essai(0, { avance: -1 }, SOLDAT.vitesse * SOLDAT.vitesseRecul), course = essai(Math.PI, AVANCE, 0);
    assert.ok(recul.touche >= 15 && recul.vide >= 10, `en reculant : ${recul.touche} morsures, ${recul.vide} dans le vide`);
    assert.ok(course.vide >= 40 && course.touche < recul.touche, `en courant : ${course.touche} morsures, ${course.vide} dans le vide`);
  });
  test('il sprinte 2 s puis s’essouffle : le soldat le sème en courant, pas en reculant', () => {
    const poursuite = (yaw, ordre, t = 6) => {
      const s = arena([{ x: 0, z: 4 }], { passive: true }), w = s.wolves[0];
      w.mode = 'chase'; w.homeZ = -18;
      s.hero.yaw = yaw;
      const ecarts = [];
      for (let i = 0; i < t; i++) { run(s, 1, ordre); ecarts.push(Math.hypot(w.x - s.hero.x, w.z - s.hero.z)); }
      return ecarts;
    };
    const fuit = poursuite(Math.PI, AVANCE), recule = poursuite(0, { avance: -1 });
    assert.ok(fuit[1] < fuit[0] - 0.3, `il gagne d’abord du terrain : ${fuit}`);
    assert.ok(fuit[5] > fuit[1] + 3.5, `puis il décroche : ${fuit}`);
    assert.ok(recule[5] < 2.6, `reculer ne suffit pas : ${recule}`);
  });
  test('trop loin trop longtemps : il perd la trace et rentre, sauf s’il est entravé ou vient d’être touché', () => {
    const loin = () => { const s = arena([{ x: 0, z: 3 }]), w = s.wolves[0]; w.mode = 'chase'; w.souffle = 0; return { s, w, tient: (t) => { const ev = []; for (let k = 0; k < t / DT; k++) { s.hero.z = w.z - LOUP.semeA - 1; w.homeZ = w.z; ev.push(...run(s, DT)); } return ev; } }; };
    const a = loin();
    a.tient(LOUP.semeEn - 0.2);
    assert.equal(a.w.mode, 'chase');
    assert.ok(a.tient(0.4).some((e) => e.type === 'wolf_return'));
    const b = loin();
    b.w.slow = { t: 6 };
    b.tient(5);
    assert.equal(b.w.mode, 'chase', 'entravé, il suit encore');
    const c = loin();
    c.w.bleed = { t: 5.5, nextTick: 1 };
    c.tient(5);
    assert.equal(c.w.mode, 'chase', 'tant qu’il saigne, il suit la piste');
    const d = loin();
    d.tient(2);
    d.s.hero.z = d.w.z - 3; run(d.s, DT);
    d.tient(2);
    assert.equal(d.w.mode, 'chase', 'se rapprocher remet le compte à zéro');
  });
  test('un loup qui rentre chez lui ne saigne plus et ne garde pas le soldat en combat', () => {
    const s = arena([{ x: 0, z: 2, hp: 200 }]);
    attaque(s, s.wolves[0].id);
    castSpell(s, 'entaille');
    run(s, 0.5);
    assert.ok(s.wolves[0].bleed);
    s.wolves[0].homeZ = 40; oublie(s.wolves[0]);                // trop loin de chez lui, et plus frappé
    const ev = run(s, 0.1);
    assert.ok(ev.some((e) => e.type === 'wolf_return') && ev.some((e) => e.type === 'bleed_end'));
    assert.equal(s.wolves[0].bleed, null);
    s.hero.z = -40;
    run(s, 14);
    assert.equal(s.hero.inCombat, false);
    assert.equal(s.wolves[0].hp, s.wolves[0].maxHp);
  });
  test('abandonnent si on les emmène trop loin, et se soignent', () => {
    const s = arena([{ x: 0, z: 3, hp: 100 }]);
    s.wolves[0].hp = 40; s.wolves[0].mode = 'chase';
    s.hero.z = -40;
    const ev = run(s, 20);
    assert.ok(ev.some((e) => e.type === 'wolf_return'));
    assert.ok(['idle', 'wander'].includes(s.wolves[0].mode), 'de retour, calme');
    assert.equal(s.wolves[0].hp, 100);
  });
  test('réapparaissent, mais pas à côté du soldat', () => {
    const s = arena([{ x: 0, z: 2, hp: 1 }]);
    attaque(s, s.wolves[0].id);
    run(s, LOUP.reapparition + 5);
    s.wolves[0].homeX = 0; s.wolves[0].homeZ = 5;
    assert.equal(s.wolves[0].mode, 'dead');
    s.hero.z = -30;
    assert.ok(run(s, 1).some((e) => e.type === 'wolf_respawn'));
  });
});

describe('vie et mort', () => {
  test('les PV ne remontent jamais seuls, ni en combat ni après (voir repas.test.mjs)', () => {
    const s = arena();
    s.hero.hp = 50;
    s.hero.lastFight = 0;
    s.hero.inCombat = true;
    run(s, 3);
    assert.equal(s.hero.hp, 50);
    run(s, 20);
    assert.equal(s.hero.hp, 50);
  });
  test('à 0 PV il tombe, les loups repartent, et on peut se relever', () => {
    const s = arena([{ x: 0, z: 1.8 }], { passive: false });
    s.hero.hp = 1; s.wolves[0].biteCd = 0;
    const ev = run(s, 3);
    assert.ok(ev.some((e) => e.type === 'hero_death'));
    assert.equal(castSpell(s, 'bouclier').code, 'mort');
    assert.notEqual(s.wolves[0].mode, 'chase');
    assert.ok(revive(s));
    assert.equal(s.hero.hp, PV);
    assert.ok(s.hero.alive);
  });
});
