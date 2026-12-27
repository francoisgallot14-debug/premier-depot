// Choisir n'est pas frapper : un loup choisi de loin, le bouton Attaque allumé puis éteint, une personne choisie,
// et la hauteur de la caméra, gardée d'une fois sur l'autre.
import assert from 'node:assert/strict';
import { DEBUT, partie } from './parties.mjs';

export default async function attaque(o) {
  const { appuie, voit, texte, ev, attends, avance, jusque, jusquEcran, capture, dit, touche, pose, glisse, leve, W, H } = o;
  await o.range([partie({ niveau: 8, faites: [...DEBUT, 'g1'] })]);
  await o.ouvre(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu');
  // une clairière dégagée, un loup docile à onze mètres, les autres au loin
  await ev(() => {
    const s = __jeu.state, w = s.mobs.find((m) => m.espece === 'loup'), h = s.hero;
    for (const m of s.mobs) if (m !== w) { m.x *= 3; m.z *= 3; m.homeX *= 3; m.homeZ *= 3; }
    window.__loup = w.id;
    window.__place = (d) => {
      Object.assign(h, { x: 0, z: 20, yaw: 0, vx: 0, vz: 0, hp: h.maxHp });
      Object.assign(w, { x: 0, z: 20 + d, homeX: 0, homeZ: 20 + d, mode: 'idle', modeT: 99, hp: w.maxHp });
      __jeu.cam.snap(s);
    };
    __place(11);
  });
  let e = await avance(0.4);
  const coups = () => ev(() => __vus.filter((x) => (x.type === 'hit' && x.target === __loup) || (x.type === 'swing')).length);      // les nôtres, pas ses morsures
  const etat = () => ev(() => document.querySelector('.attaque').dataset.etat);
  /** Où est, sur l'écran, un point à cette hauteur du sol. */
  const surEcran = (x, z, haut) => ev(([x, z, haut]) => { const v = __jeu.stage.camera.position.clone().set(x, __jeu.state.map.height(x, z) + haut, z).project(__jeu.stage.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; }, [x, z, haut]);

  // ───── choisir de loin : aucun coup ─────
  await o.videVus();
  await touche(...await surEcran(0, 31, 0.55)); e = await avance(0.2);
  assert.equal(e.cible, await ev(() => __loup), 'toucher le loup le choisit');
  await touche(...await surEcran(0, 31, 0.55)); await avance(0.2);
  await touche(W * 0.5, H * 0.3); e = await avance(0.2);
  assert.equal(e.cible, await ev(() => __loup), 'toucher le vide ne le lâche pas');
  await ev(() => __place(1.9)); e = await avance(2.5); await attends(300);
  assert.deepEqual([e.attaque, await coups(), await etat()], [false, 0, 'eteint'], 'à portée et en face, mais Attaque est éteint : aucun coup');
  await capture('choisi');

  // ───── allumé de loin : rien ne part, le bouton dit pourquoi ─────
  await ev(() => __place(11)); await avance(0.2);
  const manche = await o.milieu('.manche.gauche'), bouton = await o.milieu('.attaque');
  await pose(1, ...manche); await glisse(1, manche[0], manche[1] - 60); await avance(0.2);
  await pose(2, ...bouton);                                 // au premier contact, l'autre pouce marche
  assert.ok(await ev(() => __jeu.state.hero.attaque), 'allumé dès que le doigt se pose');
  await leve(2); e = await avance(0.3);
  assert.ok(e.axes.y > 0.8, 'il marche toujours');
  assert.deepEqual([await etat(), await coups()], ['loin', 0]);
  await attends(300); await capture('trop-loin');
  await jusque((s, v) => v.some((x) => x.type === 'hit' && x.target === __loup), 5, 'arrivé à portée, il frappe tout seul');
  await leve(1);
  await avance(0.3); await attends(300);
  assert.equal(await etat(), 'frappe');
  await capture('frappe');

  // ───── de dos : la flèche dit de quel côté tourner ─────
  await ev(() => { __place(1.9); __jeu.state.hero.yaw = 2; __jeu.cam.snap(__jeu.state); }); await avance(0.3); await attends(300);
  assert.equal(await etat(), 'tourne'); await capture('de-dos');

  // ───── éteint : plus un coup ─────
  await ev(() => __place(1.9)); await avance(0.1);
  await appuie('.attaque'); await o.videVus(); e = await avance(4);
  assert.deepEqual([e.attaque, await coups()], [false, 0], 'éteint : plus un coup, même s’il nous mord');
  assert.equal(e.cible, await ev(() => __loup), 'il reste choisi');
  await appuie('.cible:not(.ami) .lacher'); e = await avance(0.1);
  assert.equal(e.cible, null, 'la croix le lâche');
  dit('choisir, allumer, frapper, éteindre : ok');

  // ───── un ami ─────
  await ev(() => { const s = __jeu.state, w = s.mobs.find((m) => m.id === __loup); Object.assign(w, { x: 90, z: 90, homeX: 90, homeZ: 90, mode: 'idle' }); s.hero.lastFight = -99; });
  const tan = await ev(() => { const p = __jeu.state.pnj.find((q) => q.id === 'tancrede'); return { x: p.x, z: p.z, yaw: p.yaw }; });
  await o.devant(tan, 5.5); await o.videVus();
  await touche(...await surEcran(tan.x, tan.z, 1)); e = await avance(0.3); await attends(300);
  assert.deepEqual([e.ami, e.cible, e.ecran], ['tancrede', null, 'jeu'], 'toucher Tancrède le choisit, sans lui parler de loin');
  await o.milieu('.ami.visible'); assert.equal(await texte('.ami .nom'), 'Tancrède');
  assert.match(await texte('.ami .portee'), /m$/);
  for (let i = 0; i < 25 && !(await ev(() => !!document.querySelector('.ami .portrait img'))); i++) { await avance(0.1); await attends(100); }
  assert.ok(await ev(() => !!document.querySelector('.ami .portrait img')), 'son portrait');
  await capture('ami');
  await appuie('.attaque'); e = await avance(0.1);
  assert.equal(e.attaque, false, 'on ne frappe pas un ami');
  assert.match(await texte('.raison'), /ami/i);
  await capture('refus');
  await o.devant(tan, 1.9); await touche(...await surEcran(tan.x, tan.z, 1.1)); await avance(0.3); await attends(300);
  assert.equal(await texte('.ami .portee'), 'Parle-lui');
  await appuie('.ami-parle'); await attends(400); await avance(0.3);
  assert.equal(await ev(() => __jeu.ui.screen), 'dialogue', 'toucher son cadre lui parle');
  for (let i = 0; i < 14 && await ev(() => __jeu.ui.screen) === 'dialogue'; i++) { await appuie('.dialogue .papier-btn', await voit('.dialogue .papier-btn', 'Plus tard') ? 'Plus tard' : ''); await attends(260); await avance(0.1); }
  await appuie('.ami .lacher'); e = await avance(0.1);
  assert.equal(e.ami, null, 'la croix le lâche');
  dit('un ami choisi, Attaque refuse, son cadre lui parle : ok');

  // ───── la vue ─────
  const vues = [(await avance(0.1)).vue];
  await capture(`vue-${vues[0]}`);
  for (let i = 0; i < 3; i++) {
    const loin = await ev(() => __jeu.cam.dist);
    await ev(() => __jeu.ui.nextView()); await attends(250); e = await avance(1.5);
    vues.push(e.vue);
    assert.match(await texte('.vue-nom'), /^Vue/);
    assert.ok(Math.abs(await ev(() => __jeu.cam.dist) - loin) > 0.5, `${e.vue} : la caméra bouge`);
    await capture(`vue-${e.vue}`);
  }
  assert.equal(new Set(vues).size, 4, `quatre vues : ${vues}`);
  await appuie('.btn-menu'); await attends(300); await appuie('.tiroir [data-id="pause"]'); await attends(400);
  const nom = () => texte('.vues [aria-checked="true"]'), avant = await nom();
  await capture('pause');
  await appuie('.vues button', 'Haute'); await attends(200);
  assert.notEqual(avant, 'Haute'); assert.equal(await nom(), 'Haute');
  await appuie('.menu .gros'); await attends(300); assert.equal((await avance(0.5)).vue, 'haute');
  await o.recharge(); await avance(0.3); await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu');
  assert.equal((await avance(0.5)).vue, 'haute', 'gardée par le téléphone');
  dit(`les vues (${vues.join(', ')}), gardées : ok`);
}
