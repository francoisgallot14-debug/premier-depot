// Manger : la vie ne remonte pas seule ; le bouton vient quand on est blessé et tranquille ; bouger coupe le repas ; à sec, il dit pourquoi.
// Et les deux boutons à l'écran : le sac, la carte.
import assert from 'node:assert/strict';
import { REPAS } from '../../src/core/index.js';
import { partie } from './parties.mjs';

export default async function repas(o, { classe }) {
  const { appuie, voit, texte, ev, attends, avance, jusquEcran, capture, dit } = o;
  await o.range([partie({ classe, niveau: 8, faites: ['f1'], repas: 2, vie: 0.25 })]);
  await o.ouvre(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.4);
  const vie = () => ev(() => __jeu.state.hero.hp / __jeu.state.hero.maxHp);
  assert.ok(Math.abs(await vie() - 0.25) < 0.01, 'rouvrir le jeu ne soigne pas');
  await avance(8); assert.ok(Math.abs(await vie() - 0.25) < 0.01, 'attendre non plus');
  await attends(300); await capture('blesse');

  // ───── il mange ─────
  assert.equal(await texte('.manger b'), '2');
  await appuie('.manger'); await avance(1.2); await attends(300);
  assert.ok(await ev(() => !!__jeu.state.hero.repas)); assert.equal(await texte('.manger b'), '1');
  await capture('mange');
  await avance(REPAS.duree); await attends(200);
  assert.ok(Math.abs(await vie() - (0.25 + REPAS.part)) < 0.01, `${await vie()}`);
  await capture('repu');
  dit('un repas mangé, sa part de vie regagnée : ok');

  // ───── bouger le coupe ─────
  await ev(() => { __jeu.state.hero.hp = __jeu.state.hero.maxHp * 0.3; }); await avance(0.2); await attends(250);
  await appuie('.manger'); await avance(1); const la = await vie(); assert.ok(la > 0.33);
  const [x, y] = await o.milieu('.manche.gauche');
  await o.pose(1, x, y); await o.glisse(1, x, y - 50); await avance(0.6); await capture('repart'); await o.leve(1);
  assert.equal(await ev(() => __jeu.state.hero.repas), null, 'il marche : fini de manger');
  assert.ok(await vie() - la < 0.03, 'ce qui est pris est pris, rien de plus');
  // ───── en marchant : refusé, et rien n'est perdu ─────
  await ev(() => { __jeu.state.repas = 2; }); await avance(0.2);
  await o.pose(1, x, y); await o.glisse(1, x, y - 50); await avance(0.5);
  const [mx, my] = await o.milieu('.manger'); await o.pose(2, mx, my); await o.leve(2); await avance(0.2); await attends(150);
  assert.match(await texte('.raison'), /Arrête-toi/); assert.deepEqual(await ev(() => [__jeu.state.repas, __jeu.state.hero.repas]), [2, null]);
  await capture('en-marche'); await o.leve(1); await avance(0.4);
  // le pouce qui se pose sur Manger pour marcher marche, et ne mange pas
  const place = () => ev(() => [__jeu.state.hero.x, __jeu.state.hero.z]), la0 = await place();
  await o.pose(1, mx, my); await o.glisse(1, mx, my - 50); await avance(1); await o.leve(1); await avance(0.4); const la1 = await place();
  assert.ok(Math.hypot(la1[0] - la0[0], la1[1] - la0[1]) > 1.5, 'il marche'); assert.equal(await ev(() => __jeu.state.repas), 2);
  dit('Manger en marchant : refusé sans rien perdre ; le pouce qui glisse dessus fait marcher : ok');
  await ev(() => { __jeu.state.repas = 0; });
  // ───── plus rien ─────
  await avance(0.3); await attends(250);
  assert.equal(await texte('.manger b'), '0');
  await appuie('.manger'); await avance(0.1); await attends(150);
  assert.match(await texte('.raison'), /plus rien à manger.*refuge/i);
  await capture('a-sec');
  // ───── en combat, il s'efface ─────
  await ev(() => { const s = __jeu.state; s.repas = 3; s.hero.lastFight = s.time; }); await avance(0.3); await attends(300);
  assert.equal(await voit('.manger.la'), false, 'pas en combat');
  await avance(6); await attends(300); assert.equal(await voit('.manger.la'), true);
  dit('coupé en marchant, refusé à sec, absent en combat : ok');

  // ───── les deux boutons ─────
  await appuie('.btn-carte'); await attends(500);
  assert.equal(await ev(() => __jeu.ui.screen), 'carnet'); assert.match(await texte('.carnet'), /Chênebrume/);
  await capture('carte'); await appuie('.carnet-fermer'); await attends(300); await avance(0.1);
  await appuie('.btn-sac'); await attends(900); await avance(0.3);
  assert.equal(await ev(() => __jeu.mode !== 'jeu'), true, 'le sac est ouvert');
  await capture('sac');
  dit('le sac et la carte, d’un doigt : ok');
}
