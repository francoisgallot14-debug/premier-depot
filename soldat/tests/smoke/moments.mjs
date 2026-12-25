// Les grands moments : la Veilleuse rallumée, un coffre, un niveau gagné, la mort et le relevé, la fin du chapitre.
import assert from 'node:assert/strict';
import { ZONES } from '../../src/core/index.js';
import { partie, quetesDe } from './parties.mjs';

export default async function moments(o) {
  const { appuie, voit, texte, ev, attends, avance, jusque, jusquEcran, capture, dit, devant } = o;
  await o.range([
    partie({ niveau: 5, faites: quetesDe('foret', ['f9']), encours: { f9: { compte: [6, 1, 0], choix: [], pris: [] } } }),
    partie({ classe: 'mage', niveau: 15, zone: 'cols', nom: 'Ysolde', genre: 'femme', date: Date.now() - 1e7, faites: [...quetesDe('foret'), ...quetesDe('marais'), ...quetesDe('cols', ['c9'])], encours: { c9: { compte: [1, 1, 1] } }, veilleuses: ['foret', 'marais', 'cols'] }),
  ]);
  await o.ouvre(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.4);

  // ───── rallumer la Veilleuse ─────
  await devant(ZONES.foret.veilleuse, 9); await capture('veilleuse-eteinte');
  await devant(ZONES.foret.veilleuse, 4.8); await attends(200);
  await appuie('.action', 'Rallumer');
  await avance(1.4); await attends(500); await capture('veilleuse');
  await avance(1); await attends(2500);
  assert.deepEqual(await ev(() => __jeu.state.veilleuses), ['foret']);
  assert.ok(await ev(() => JSON.parse(localStorage.getItem('petit-soldat.partie.0')).veilleuses.includes('foret')), 'gardé tout de suite');
  dit('Veilleuse rallumée et gardée : ok');

  // ───── un coffre ─────
  const c = await ev(() => { const k = __jeu.state.coffres.find((q) => !q.ouvert); return { x: k.x, z: k.z }; }), sac = await ev(() => __jeu.state.sac.length);
  await devant(c, 1.9); await attends(250); await capture('coffre');
  await appuie('.action', 'Ouvrir'); await avance(0.9); await attends(300); await capture('coffre-ouvert');
  assert.ok(await ev(() => __jeu.state.sac.length) > sac, 'un objet dans le sac');
  dit('coffre ouvert : ok');

  // ───── un niveau ─────
  await o.videVus();
  await ev(() => {
    const s = __jeu.state, h = s.hero, m = s.mobs.find((x) => x.espece === 'loup');
    Object.assign(h, { x: m.x, z: m.z - 1.8, yaw: 0, targetId: m.id, xp: h.xpMax ? h.xpMax - 1 : 1e5 }); Object.assign(m, { hp: 1, mode: 'chase' }); __jeu.cam.snap(s);
  });
  await avance(0.05); await appuie('.attaque');
  await jusque((s, v) => v.some((x) => x.type === 'mob_mort'), 5, 'le loup tombe');
  await avance(0.9); await attends(400); await capture('niveau');
  dit(`niveau ${await ev(() => __jeu.state.hero.niveau)} : ok`);

  // ───── tomber, se relever au refuge ─────
  await ev(() => {
    const s = __jeu.state, h = s.hero, w = s.mobs.filter((l) => l.mode !== 'dead' && l.espece === 'loup')[0];
    Object.assign(w, { x: h.x + Math.sin(h.yaw) * 1.8, z: h.z + Math.cos(h.yaw) * 1.8, homeX: h.x, homeZ: h.z, mode: 'chase', hp: w.maxHp });
    h.hp = 1; h.shield = null;
  });
  await jusque((s) => !s.hero.alive, 10, 'il tombe');
  await avance(1.6); await attends(900); await avance(0.2); await attends(500); await capture('a-terre');
  assert.equal(await ev(() => __jeu.ui.screen), 'mort');
  await o.videVus();
  await appuie('.mort .gros', '', { x: -45 });
  const e = await avance(0.2);
  assert.deepEqual([e.ecran, e.alive], ['jeu', true]);
  assert.equal(await o.compte('shield_start'), 0, '« Se relever » ne lance pas de sort');
  assert.ok(await ev(() => { const s = __jeu.state; return s.map.estRefuge(s.hero.x, s.hero.z); }), 'au refuge');
  await avance(0.6); await attends(500); await capture('releve');
  dit('mort et relevé : ok');

  // ───── l'écran titre, un autre personnage, la fin du chapitre ─────
  await appuie('.btn-menu'); await attends(300); await appuie('.tiroir [data-id="pause"]'); await attends(400);
  await appuie('.menu button', 'Écran titre'); await attends(900); await avance(0.3);
  assert.equal(await ev(() => __jeu.ui.screen), 'titre');
  await capture('titre');
  await appuie('.pe-titre li', 'Ysolde'); await attends(200); await appuie('.pe-titre .p-gros', 'Jouer');
  await o.page.waitForFunction(() => __jeu.state.zone === 'cols', null, { timeout: 20000 });
  await jusquEcran('jeu'); await avance(0.3);
  const lise = await ev(() => { const p = __jeu.state.pnj.find((x) => x.id === 'lise'); return { x: p.x, z: p.z, yaw: p.yaw }; });
  await devant(lise, 1.8); await attends(250);
  await appuie('.action', 'Parler'); await attends(400); await avance(1.2); await attends(200); await capture('lise');
  for (let i = 0; i < 12 && await ev(() => __jeu.ui.screen) === 'dialogue'; i++) {
    // une récompense au choix : rien n'est donné tant qu'on n'a pas touché ce qu'on garde
    if (await voit('.dialogue .lot') && !(await voit('.dialogue .lot.choisi'))) { await appuie('.dialogue .papier-btn', 'Prendre'); await attends(200); assert.equal(await ev(() => __jeu.ui.screen), 'dialogue', 'il faut choisir'); await capture('choix'); await appuie('.dialogue .lot'); await attends(200); }
    await appuie('.dialogue .papier-btn', await voit('.dialogue .papier-btn', 'Prendre') ? 'Prendre' : ''); await attends(300); await avance(0.1);
  }
  assert.equal(await ev(() => __jeu.ui.screen), 'fin', 'la fin du chapitre');
  assert.match(await texte('.fin'), /premier chapitre/);
  await attends(6500); await capture('fin-du-chapitre');
  await appuie('.fin .gros'); await attends(700);
  assert.equal((await avance(0.3)).ecran, 'jeu', 'on peut continuer à jouer');
  assert.ok(await ev(() => __jeu.state.quetes.faites.includes('c9')));
  await attends(300); await capture('apres-la-fin');
  dit('fin du chapitre : ok');
}
