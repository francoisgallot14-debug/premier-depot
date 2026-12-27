// Toute première partie : créer son personnage, la première quête prise, faite et rendue, la deuxième qui ouvre le sous-bois, un combat, le butin porté,
// tous les écrans ouverts et fermés, puis la page rechargée : tout est là.
import assert from 'node:assert/strict';

export default async function aventure(o, { classe, genre, nom }) {
  const { appuie, voit, texte, ev, attends, avance, jusque, jusquEcran, capture, dit, devant, converse } = o;
  await o.ouvre();

  // ───── titre, classe, apparence ─────
  let e = await avance(1);
  assert.equal(e.ecran, 'titre');
  assert.ok(await ev(() => document.fonts.check('700 20px Grenze') && document.fonts.check('700 14px Inter')), 'polices absentes');
  await attends(500);
  await capture('titre');
  await appuie('.pe-titre .p-gros', 'Commencer', { x: -45 });
  await attends(400); await avance(0.5);
  assert.ok(await voit('.pe-creation'), 'la création s’ouvre');
  await appuie('.pe-creation .p-classe', { soldat: 'Soldat', rodeur: 'Rôdeur', mage: 'Mage' }[classe]);
  await attends(500); await avance(0.8);
  await capture('classe');
  await appuie('.pe-creation .p-gros', 'Continuer');
  await attends(300);
  await appuie('.pe-creation button', genre);
  await attends(500); await avance(0.6);
  await appuie('.pe-creation .p-gros');                    // sans nom : on le demande, on n'avance pas
  await attends(200);
  assert.ok(await voit('.pe-creation'), 'un nom est demandé');
  await appuie('.pe-creation input');
  await o.page.keyboard.type(nom);
  await o.page.keyboard.press('Enter');
  await attends(300); await avance(0.4);
  await capture('apparence');
  await appuie('.pe-creation .p-gros', 'Rejoindre');
  await o.page.waitForFunction(() => __jeu.ui.screen === 'fin', null, { timeout: 8000 });
  await attends(900);
  await capture('recit');
  assert.match(await texte('.fin'), /Veilleuse de Chênebrume/);
  await attends(3500);
  await appuie('.fin .gros');
  await jusquEcran('jeu');
  e = await avance(0.6);
  const debut = await ev(() => { const s = __jeu.state; return { classe: s.hero.classe, nom: s.perso.nom, genre: s.perso.genre, zone: s.zone, niveau: s.hero.niveau }; });
  assert.deepEqual(debut, { classe, nom, genre: genre.toLowerCase(), zone: 'foret', niveau: 1 });
  assert.equal(await o.compte('hit'), 0, 'aucun coup parti tout seul');
  assert.deepEqual(await ev(() => { const s = __jeu.state; return [s.mobs.length, !!s.map.brume, s.camp.ouverts]; }), [0, true, ['clairiere']], 'rien à combattre, et la Blême autour de la clairière');
  await attends(500);
  await capture('depart');
  dit(`création (${classe}, ${genre.toLowerCase()}) : ok`);

  // ───── marcher jusqu'à Tancrède, avec le joystick ─────
  const manche = await o.milieu('.manche.gauche'), tan = await ev(() => { const p = __jeu.state.pnj.find((q) => q.id === 'tancrede'); return { x: p.x, z: p.z, yaw: p.yaw }; });
  await devant(tan, 5);
  await o.pose(1, ...manche); await o.glisse(1, manche[0], manche[1] - 60);
  await jusque((s) => { const p = s.pnj.find((q) => q.id === 'tancrede'); return Math.hypot(p.x - s.hero.x, p.z - s.hero.z) < 2.2; }, 3, 'il marche jusqu’à Tancrède');
  await o.leve(1);
  await avance(0.4); await attends(300);
  await appuie('.action', 'Parler');
  await attends(500); await avance(1); await attends(300);
  assert.equal(await ev(() => __jeu.ui.screen), 'dialogue');
  await capture('dialogue');
  await converse('J’accepte');
  assert.ok(await ev(() => !!__jeu.state.quetes.encours.f1), 'la quête est prise');

  // ───── quatre bûches ─────
  for (let i = 0; i < 4; i++) {
    const b = await ev(() => { const l = __jeu.state.objetsSol.find((q) => q.objet === 'buche'); return l && { x: l.x, z: l.z }; });
    assert.ok(b, `bûche ${i + 1}`);
    await devant(b, 1.4); await attends(250);
    if (!i) await capture('buche');
    await appuie('.action', 'Ramasser');
    await avance(0.5);
  }
  assert.ok(await o.compte('quete_prete') > 0, 'la quête est prête');
  await devant(tan, 1.8); await attends(300);
  await appuie('.action', 'Parler'); await attends(400); await avance(0.3);
  while (await voit('.dialogue .papier-btn', 'Continuer')) { await appuie('.dialogue .papier-btn', 'Continuer'); await attends(260); }
  await attends(500);
  await capture('recompense');
  await appuie('.dialogue .lot'); await attends(150);
  await appuie('.dialogue .papier-btn', 'Prendre'); await attends(300); await avance(0.4);
  const rendue = await ev(() => { const s = __jeu.state; return { faites: s.quetes.faites, xp: s.hero.xp, sac: s.sac.length }; });
  assert.deepEqual([rendue.faites, rendue.xp > 0, rendue.sac], [['f1'], true, 1], 'quête rendue : expérience et objet');
  await converse('Plus tard', 'Au revoir');
  dit('première quête prise, faite, rendue : ok');

  // ───── la deuxième, chez Brune : le sous-bois s'ouvre, et ses loups avec ─────
  assert.equal(await ev(() => __jeu.state.mobs.length), 0, 'toujours aucun monstre');
  await o.videVus();
  await devant(await ev(() => { const p = __jeu.state.pnj.find((q) => q.id === 'brune'); return { x: p.x, z: p.z, yaw: p.yaw }; }), 1.8); await attends(300);
  await appuie('.action', 'Parler'); await attends(500); await avance(1); await attends(300);
  await converse('J’accepte');
  await avance(1);
  assert.deepEqual(await ev(() => { const s = __jeu.state; return [!!s.quetes.encours.f2, s.camp.ouverts, s.mobs.filter((m) => m.espece === 'loup').length, s.mobs.every((m) => s.map.brume.dist(m.x, m.z) < 0)]; }), [true, ['clairiere', 'sous_bois'], 3, true], 'trois loups, un par peau, dans le coin qui vient de s’ouvrir');
  // la Blême ne recule que sous nos yeux (jeu/regie.js) : on se tourne vers le sud
  await ev(() => { const s = __jeu.state; Object.assign(s.hero, { x: 0, z: 12, yaw: 0, vx: 0, vz: 0 }); __jeu.cam.snap(s); }); await avance(1.5);
  assert.equal(await o.compte('territoire'), 1);
  await avance(2); await attends(400); await capture('sous-bois');
  dit('deuxième quête, le sous-bois ouvert, trois loups : ok');

  // ───── un combat ─────
  await ev(() => {
    const s = __jeu.state, h = s.hero, m = s.mobs.filter((x) => x.espece === 'loup').sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    for (const w of s.mobs) if (w !== m && Math.hypot(w.x - m.x, w.z - m.z) < 22) Object.assign(w, { x: w.x * 1.6, z: w.z * 1.6, homeX: w.homeX * 1.6, homeZ: w.homeZ * 1.6 });
    const a = Math.atan2(-m.x, -m.z); Object.assign(h, { x: m.x + Math.sin(a) * 8, z: m.z + Math.cos(a) * 8, yaw: a + Math.PI });
    Object.assign(m, { mode: 'idle', modeT: 30, butin: undefined }); window.__loup = m.id; __jeu.cam.snap(s);
  });
  await avance(0.5);
  const loup = await ev(() => { const w = __jeu.state.mobs.find((l) => l.id === __loup), v = __jeu.stage.camera.position.clone().set(w.x, __jeu.state.map.height(w.x, w.z) + 0.55, w.z).project(__jeu.stage.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; });
  await o.touche(loup[0] + 7, loup[1] - 5);
  e = await avance(0.3);
  assert.equal(e.cible, await ev(() => __loup), 'toucher le loup le prend pour cible');
  await avance(1);
  assert.equal(await ev(() => __jeu.state.hero.attaque), false, 'le choisir ne suffit pas à frapper');
  await appuie('.attaque'); e = await avance(0.1);
  assert.ok(await ev(() => __jeu.state.hero.attaque), 'le bouton Attaque s’allume');
  const sorts = await ev(() => [...document.querySelectorAll('.sort[data-sort]')].filter((b) => !b.className.includes('verrou') && !/niveau/i.test(b.getAttribute('aria-label') || '')).map((b) => b.dataset.sort));
  let photo = false;
  for (let i = 0; i < 40 && await ev(() => __jeu.state.mobs.find((m) => m.id === __loup)?.mode !== 'dead' && __jeu.state.hero.alive); i++) {
    if (e.d > 4 && classe === 'soldat') { await o.pose(1, ...manche); await o.glisse(1, manche[0], manche[1] - 60, 2); await avance(0.5); await o.leve(1); }
    const s = sorts[i % sorts.length], c = await o.cherche(`.sort[data-sort="${s}"]`);
    if (c) await o.touche(...c);
    // le joueur se tourne vers sa cible ; ici, on vise pour lui
    await ev(() => { const s = __jeu.state, h = s.hero, m = s.mobs.find((x) => x.id === __loup); if (m) h.yaw = Math.atan2(m.x - h.x, m.z - h.z); });
    e = await avance(0.6);
    if (!photo && await o.compte('hit') > 0) { photo = true; await capture('combat'); }
  }
  assert.ok(await o.compte('mob_mort') > 0, 'le loup est vaincu');
  await avance(0.6); await capture('victoire');

  // ───── le butin, ramassé puis porté ─────
  await ev(() => {                                          // ce loup-là laisse une belle pièce de cuir ou de maille, à la bonne classe
    const s = __jeu.state, h = s.hero, base = { soldat: 'cotte_mailles', rodeur: 'veste_affut', mage: 'robe_encre' }[h.classe];
    s.butins.push({ id: 9999, x: h.x + Math.sin(h.yaw) * 1.6, z: h.z + Math.cos(h.yaw) * 1.6, objets: [{ uid: s.prochainUid++, base, score: 40, rarete: 'rare' }], t: 0 });
  });
  await avance(0.6); await attends(300);
  await capture('butin');
  for (let i = 0; i < 4 && await voit('.action.la', 'Ramasser'); i++) { await appuie('.action', 'Ramasser'); await avance(0.5); await attends(300); }
  assert.ok(await ev(() => __jeu.state.sac.length) >= 2, 'le butin est dans le sac');
  await jusque((s) => !s.hero.inCombat, 12, 'fin du combat');
  const torse = () => ev(() => __jeu.state.equipement.torse?.base ?? null), avant = await torse();
  const tiroir = async (id) => { if (id === 'sac' || id === 'carte') { await appuie(`.btn-${id}`); await attends(500); return; } await appuie('.btn-menu'); await attends(300); await appuie(`.tiroir [data-id="${id}"]`); await attends(500); };
  await tiroir('sac'); await avance(0.6); await attends(900); await avance(0.2);
  await capture('sac');
  await appuie('.pe-fiche .p-poche');                       // le plus récent d'abord
  await attends(400); await capture('objet');
  await appuie('.pe-fiche .p-gros', 'Porter');
  await attends(700); await avance(0.8); await attends(600); await avance(0.2);
  assert.notEqual(await torse(), avant, 'il porte autre chose');
  await capture('porte');
  const image = await ev(() => { const c = document.getElementById('c'), t = document.createElement('canvas'); t.width = 24; t.height = 24; __jeu.step(1 / 60, true); t.getContext('2d').drawImage(c, 0, 0, 24, 24); return t.getContext('2d').getImageData(0, 0, 24, 24).data.reduce((a, b) => a + b, 0); });
  assert.ok(image > 24 * 24 * 255, 'le studio dessine');
  await appuie('.pe-fiche .p-rond', 'Fermer');
  await attends(400);
  e = await avance(0.4);
  assert.deepEqual([e.ecran, e.mode], ['jeu', 'jeu'], 'retour au jeu');
  await capture('tenue-neuve');
  dit('combat, butin ramassé et porté : ok');

  // ───── journal, carte, talents, pause ─────
  for (const [id, mot] of [['journal', /Journal/], ['carte', /Chênebrume/], ['talents', /Talents|niveau/i]]) {
    await tiroir(id); await attends(500);
    assert.equal(await ev(() => __jeu.ui.screen), 'carnet');
    assert.match(await texte('.carnet'), mot);
    const t0 = (await avance(0.3)).time;
    assert.equal((await avance(0.3)).time, t0, 'le jeu attend');
    await capture(id);
    const deborde = await ev(() => document.documentElement.scrollWidth > innerWidth || document.scrollingElement.scrollTop > 0);
    assert.ok(!deborde, `${id} : rien ne dépasse de l’écran`);
    await appuie('.carnet-fermer'); await attends(250);
    assert.equal((await avance(0.1)).ecran, 'jeu');
  }
  await tiroir('pause'); await attends(300);
  assert.equal(await ev(() => __jeu.ui.screen), 'menu');
  await capture('pause');
  await appuie('.menu .gros'); await attends(250);
  assert.equal((await avance(0.1)).ecran, 'jeu');
  dit('sac, journal, carte, talents, pause : ok');

  // ───── recharger la page : tout est là ─────
  const lis = () => ev(() => { const s = __jeu.state, h = s.hero; return { nom: s.perso.nom, classe: h.classe, niveau: h.niveau, xp: h.xp, torse: s.equipement.torse?.base, sac: s.sac.map((q) => q.base), faites: s.quetes.faites, encours: Object.keys(s.quetes.encours), zone: s.zone }; });
  await avance(1.2);
  const garde = await lis();
  await o.recharge();
  await avance(0.5); await attends(700);
  assert.match(await texte('.pe-titre'), new RegExp(nom));
  await capture('titre-avec-partie');
  await appuie('.pe-titre .p-gros', 'Jouer');
  await jusquEcran('jeu');
  await avance(0.5);
  assert.deepEqual(await lis(), garde, 'la partie revient telle quelle');
  await attends(400);
  await capture('reprise');
  dit('page rechargée, tout est là : ok');
}
