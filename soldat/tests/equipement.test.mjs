// Vérifie que l'équipement suit : en jouant l'histoire et la moitié des à-côtés, on porte ce que son niveau attend, et les belles récompenses se sentent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/index.js';
import { creeJoueur, partieA } from './histoire.mjs';

for (const [zone, classe, spe] of [['foret', 'soldat', 'lame'], ['foret', 'rodeur', 'traqueur'], ['foret', 'mage', 'givre'], ['marais', 'soldat', 'rempart'], ['cols', 'mage', 'braise']]) {
  test(`le butin suit le niveau : ${zone}, ${spe}, l’histoire et la moitié des à-côtés`, () => {
    const opts = { classe, spe, graine: 5, annexes: 'moitie' }, s = partieA(zone, opts), j = creeJoueur(s, opts), retards = [], depart = s.hero.niveau;
    let poses = 0, dernier = 0, attente = 0;
    j.onEv = (e) => {
      const h = s.hero, t = j.horloge() / 60;
      if (e.type === 'equip_change') { poses++; attente = Math.max(attente, t - dernier); dernier = t; }
      // en fin de niveau, juste avant d'en changer : c'est là qu'on compte
      if (e.type === 'niveau' && e.n > Math.max(depart, 3) + 1) retards.push([e.n - 1, h.puissance - R.scoreAttendu(e.n - 1)]);
    };
    j.joue([zone], 5);
    // 6 points de retard coûtent moins de 10 % de force : un niveau malchanceux se supporte, à condition de ne pas traîner tout du long
    const moyen = retards.reduce((t, [, d]) => t + d, 0) / retards.length;
    assert.ok(moyen > -2 && retards.every(([, d]) => d > -6), `trop en retard : ${retards.map(([n, d]) => `niveau ${n} ${d.toFixed(1)}`).join(', ')}`);
    assert.ok(poses >= 10, `${poses} objets portés`);
    assert.ok(attente < 40, `${attente.toFixed(0)} minutes sans rien trouver de mieux`);
  });
}

test('un objet rare du bon niveau est un vrai bond : une arme, au moins 5 % de dégâts en plus ; une armure, de la vie', () => {
  for (const classe of Object.keys(R.CLASSES)) for (const niveau of [3, 5, 8, 11, 14]) {
    const s = R.createGame({ seed: 4, classe, niveau }), n = 60;
    s.mobs = [];
    // il porte juste ce qu'on attend de lui
    for (const e of R.EMPLACEMENTS) { const o = R.tireObjet(s, { niveau, emplacement: e, classe }); if (o) { o.score = R.scoreAttendu(niveau); s.sac.push(o); R.equiper(s, o.uid); } }
    const moyen = (emplacement, quoi) => { let t = 0; for (let i = 0; i < n; i++) t += R.effetObjet({ ...s.hero, equipement: s.equipement }, R.tireObjet(s, { niveau, rarete: 'rare', emplacement, classe }))[quoi]; return t / n; };
    const arme = moyen('arme', 'degats'), torse = moyen('torse', 'vie') / s.hero.maxHp;
    assert.ok(arme > 0.05 && arme < 0.16, `${classe} niveau ${niveau} : arme rare, dégâts +${(arme * 100).toFixed(1)} %`);
    assert.ok(torse > 0.008, `${classe} niveau ${niveau} : torse rare, vie +${(torse * 100).toFixed(1)} %`);
  }
});

test('le petit coup de pouce du soldat : de la vie, aux niveaux 1 à 5 seulement, de moins en moins', () => {
  const plus = (classe, niveau) => { const tenue = Object.fromEntries(R.EMPLACEMENTS.map((e) => [e, { base: 'cape_nuit', rarete: 'commun', score: R.scoreAttendu(niveau) }])), f = R.forcesDe(classe, niveau, tenue); return f.vie / f.degats - 1; };
  const elan = [2, 3, 4, 5].map((n) => plus('soldat', n));
  assert.ok(elan.every((x, i) => x > 0.03 && x < 0.16 && (!i || x < elan[i - 1])), elan.join(' '));
  for (let n = 6; n <= 15; n++) assert.ok(Math.abs(plus('soldat', n)) < 1e-9, `niveau ${n}`);
  for (const classe of ['rodeur', 'mage']) for (let n = 2; n <= 15; n++) assert.ok(Math.abs(plus(classe, n)) < 1e-9, classe);
});

test('les coffres rares et les grandes quêtes donnent du rare ou mieux', () => {
  assert.deepEqual(Object.keys(R.MONDE.coffreRare.raretes), ['rare', 'legendaire']);
  for (const id of ['f8', 'f9', 'm8', 'm9', 'c7', 'c8']) assert.ok(['rare', 'legendaire'].includes(R.QUETES[id].recompense.rarete), id);
});
