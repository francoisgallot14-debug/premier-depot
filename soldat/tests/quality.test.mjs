// La qualité automatique avec de faux téléphones : coût d'une image selon le cran, écran à 60 images/s.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutoQuality, NIVEAUX } from '../src/quality.js';

/** cout(cran, t) : ms de travail. Renvoie l'historique des crans [temps, cran]. */
function joue(cout, secondes, { depart = 0, calme = () => true, ecran = 1000 / 60 } = {}) {
  const suite = [];
  let t = 0;
  const q = createAutoQuality((_, k) => suite.push([Math.round(t / 1000), k]), depart);
  while (t < secondes * 1000) {
    const ms = Math.ceil(cout(q.level, t / 1000) / ecran - 1e-6) * ecran;
    t += ms;
    q.frame(ms, calme(t / 1000));
  }
  return { q, suite };
}

test('téléphone rapide : rien ne change', () => {
  assert.deepEqual(joue(() => 9, 120).suite, []);
});
test('un accroc isolé ne change rien', () => {
  let i = 0;
  assert.deepEqual(joue(() => (++i % 97 === 0 ? 120 : 10), 120).suite, []);
});
test('téléphone un peu juste : moins de pixels, et on y reste', () => {
  const { q, suite } = joue((k) => 21 * NIVEAUX[k].pixels ** 1.5 * (NIVEAUX[k].qualite === 'belle' ? 1 : 0.5), 600);
  assert.equal(NIVEAUX[q.level].qualite, 'belle');
  assert.ok(suite.length <= 9, `trop de changements : ${JSON.stringify(suite)}`);
});
test('téléphone lent : passe en économie en moins de 10 s', () => {
  const { q, suite } = joue((k) => (NIVEAUX[k].qualite === 'belle' ? 45 * NIVEAUX[k].pixels : 15), 60);
  assert.equal(q.level, 3);
  assert.ok(suite.find(([, k]) => k === 3)[0] < 10, JSON.stringify(suite));
});
test('ralentissement passager : on remonte ensuite', () => {
  const { q } = joue((_, t) => (t < 8 ? 30 : 9), 120);
  assert.equal(q.level, 0);
});
test('en combat, on ne remonte pas', () => {
  const { q } = joue((_, t) => (t < 8 ? 30 : 9), 120, { calme: () => false });
  assert.ok(q.level > 0);
});
test('téléphone bridé à 30 images/s : on garde la belle image', () => {
  const { q } = joue(() => 8, 60, { ecran: 1000 / 30 });
  assert.equal(q.level, 0);
});
test('écran 120 images/s : pas de réglage inutile', () => {
  assert.deepEqual(joue(() => 6, 60, { ecran: 1000 / 120 }).suite, []);
});
test('téléphone très lent (3 images/s) : descend quand même', () => {
  const { q } = joue((k) => 330 * NIVEAUX[k].pixels, 60);
  assert.ok(NIVEAUX[q.level].qualite === 'economie', `cran ${q.level}`);
});
