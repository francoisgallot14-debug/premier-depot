// Les quatre places, copier et coller, et les voyages : à l'aller comme au retour, vite et sans fuite de mémoire.
import assert from 'node:assert/strict';
import { ZONES } from '../../src/core/index.js';
import { partie, quetesDe } from './parties.mjs';

export default async function zones(o) {
  const { appuie, voit, texte, ev, attends, avance, jusquEcran, capture, dit, devant } = o;
  const loin = partie({ classe: 'rodeur', niveau: 13, zone: 'foret', nom: 'Oriel', faites: [...quetesDe('foret'), ...quetesDe('marais')], veilleuses: ['foret', 'marais'] });
  await o.range([loin, partie({ classe: 'mage', niveau: 8, zone: 'marais', nom: 'Mahaut', genre: 'femme', date: Date.now() - 4e8, faites: quetesDe('foret'), veilleuses: ['foret'] })]);
  await o.ouvre();
  await avance(0.5); await attends(1200);

  // ───── les places : coller, effacer ─────
  const places = () => ev(() => [0, 1, 2, 3].map((i) => JSON.parse(localStorage.getItem(`petit-soldat.partie.${i}`) || 'null')?.perso.nom ?? null));
  assert.deepEqual(await places(), ['Oriel', 'Mahaut', null, null]);
  await capture('quatre-places');
  await appuie('.pe-titre button', 'Coller une partie'); await attends(300);
  const colle = (t) => ev((t) => { document.querySelector('.pe-titre textarea').value = t; }, t);
  await colle('n’importe quoi'); await appuie('.pe-titre button', 'Reprendre cette partie'); await attends(200);
  assert.match(await texte('.pe-titre'), /n’est pas une partie/);
  await colle(partie({ niveau: 3, nom: 'Bertrand' })); await appuie('.pe-titre button', 'Reprendre cette partie'); await attends(400);
  assert.deepEqual(await places(), ['Oriel', 'Mahaut', 'Bertrand', null], 'collée à la première place libre');
  await capture('collee');
  await appuie('.pe-titre button', 'Effacer'); await attends(250);
  assert.ok((await places()).includes('Bertrand'), 'il faut confirmer');
  await appuie('.pe-titre .p-rouge', 'Effacer'); await attends(300);
  assert.deepEqual(await places(), ['Oriel', 'Mahaut', null, null]);
  dit('quatre places, copier, coller, effacer : ok');

  // ───── voyages ─────
  await appuie('.pe-titre li', 'Oriel'); await attends(200);
  await appuie('.pe-titre .p-gros', 'Jouer');
  await jusquEcran('jeu');
  await avance(0.5);
  const memoire = () => ev(() => { const m = __jeu.stage.renderer.info; let n = 0; __jeu.stage.scene.traverse(() => { n++; }); return { geometries: m.memory.geometries, textures: m.memory.textures, programmes: m.programs.length, objets: n, page: document.querySelectorAll('*').length }; });
  const releves = {}, durees = [];
  for (const vers of ['marais', 'cols', 'marais', 'foret', 'marais', 'foret']) {
    const ici = await ev(() => __jeu.state.zone), porte = ZONES[ici].passages.find((p) => p.vers === vers), cle = `${ici}>${vers}`;
    await devant({ x: porte.x, z: porte.z }, 2.2); await attends(150);
    if (!releves[cle]) await capture(`porte-${ici}-${vers}`);
    await ev(() => { __jeu.auto = true; window.__t0 = 0; addEventListener('pointerup', () => { __t0 = performance.now(); }, { once: true, capture: true }); });
    await appuie('.action', 'Passer');
    durees.push(await ev(async (vers) => { while (!(__jeu.state.zone === vers && __jeu.ui.screen === 'jeu')) { if (performance.now() - __t0 > 20000) throw new Error('le voyage ne finit pas'); await new Promise(requestAnimationFrame); } __jeu.auto = false; return performance.now() - __t0; }, vers));
    await avance(0.5);
    const m = await memoire();
    if (!releves[cle]) { releves[cle] = m; await attends(400); await capture(`arrivee-${vers}`); continue; }
    // le même voyage, une deuxième fois : une région oubliée en mémoire y laisserait une soixantaine de géométries
    for (const k in m) assert.ok(Math.abs(m[k] - releves[cle][k]) <= { geometries: 10, textures: 4, programmes: 12, objets: 14, page: 14 }[k], `${cle}, ${k} : ${releves[cle][k]} puis ${m[k]} (fuite ?)`);
  }
  // ceux des régions déjà vues sont gardés exprès (le voyage est trois fois plus court), mais jamais plus que ça
  for (const [cle, m] of Object.entries(releves)) assert.ok(m.programmes <= 80, `${cle} : ${m.programmes} programmes`);
  durees.sort((a, b) => a - b);
  dit(`six voyages, mémoire stable ${JSON.stringify(releves['marais>foret'])}, ${Math.round(durees[3])} ms en général, ${Math.round(durees[5])} au pire : ok`);
  assert.ok(durees[3] < 6000, 'le rideau dure moins de six secondes, même en rendu logiciel sur une machine chargée (3 s au calme)');

  // ───── on recharge ailleurs qu'au départ ─────
  await devant({ x: ZONES.foret.passages[0].x, z: ZONES.foret.passages[0].z }, 2.2); await attends(200);
  await appuie('.action', 'Passer'); await jusquEcran('jeu'); await avance(1.2);
  const la = await ev(() => { const s = __jeu.state; return [s.zone, Math.round(s.hero.x), Math.round(s.hero.z)]; });
  await o.recharge(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.3);
  assert.deepEqual(await ev(() => { const s = __jeu.state; return [s.zone, Math.round(s.hero.x), Math.round(s.hero.z)]; }), la, 'on reprend où l’on était');
  await attends(300); await capture('reprise-ailleurs');
  dit('reprise dans une autre région : ok');
  assert.ok(!(await voit('.panne')), 'aucun message de panne');
}
