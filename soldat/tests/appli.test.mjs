// Dans l'application Android, les parties et le presse-papiers passent par window.Appli (src/appli.js), jamais par le navigateur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { partie } from './smoke/parties.mjs';

const garde = new Map();
let plein = false, papier = '';
Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('l’application n’y touche pas'); } });
globalThis.Appli = {
  lis: (cle) => garde.get(cle),                      // comme Android : rien se dit undefined ou null
  pose(cle, texte) { assert.equal(typeof texte, 'string'); if (plein) return false; garde.set(cle, texte); return true; },
  efface(cle) { garde.delete(cle); },
  copie(t) { if (plein) return false; papier = t; return true; },
  colle: () => papier,
};
const { appli } = await import('../src/appli.js');
const parties = await import('../src/jeu/parties.js');

test('les parties vont dans l’application, et en reviennent', () => {
  assert.equal(appli, globalThis.Appli);
  assert.equal(parties.tient(), true);
  assert.equal(garde.size, 0, 'l’essai ne laisse rien');
  assert.ok(parties.colle(0, partie({ niveau: 6, nom: 'Aubert' })));
  assert.ok(garde.has('petit-soldat.partie.0'));
  assert.equal(parties.liste()[0].perso.nom, 'Aubert');
  parties.gardeOptions({ ...parties.litOptions(), braises: false });
  assert.equal(parties.litOptions().braises, false);
});

test('téléphone plein : le jeu le sait', () => {
  plein = true;
  assert.equal(parties.tient(), false);
  plein = false;
  assert.equal(parties.tient(), true);
});

test('copier et coller passent par l’application', async () => {
  await navigator.clipboard.writeText('ma partie');
  assert.equal(papier, 'ma partie');
  assert.equal(await navigator.clipboard.readText(), 'ma partie');
  plein = true;
  await assert.rejects(navigator.clipboard.writeText('x'), 'refusé : l’écran montre alors le texte à copier');
  plein = false;
});
