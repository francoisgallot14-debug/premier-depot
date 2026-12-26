// Vendre : voir la bourse et le prix dans le sac, parler à Perrine, cocher, être prévenu pour un bel objet, encaisser, recharger la page.
import assert from 'node:assert/strict';
import { prixRepas } from '../../src/core/index.js';
import { DEBUT, partie } from './parties.mjs';

const BASES = ['gants_cuir', 'casque_cuir', 'bottes_cuir', 'cape_guet', 'epee_guet', 'bouclier_ferre', 'arc_affut', 'robe_encre', 'ceinture_mailles', 'cotte_mailles', 'gants_mailles', 'bottes_affut'];

export default async function vente(o) {
  const { appuie, texte, ev, attends, avance, jusquEcran, capture, dit } = o;
  const sac = Array.from({ length: 16 }, (_, i) => ({ uid: 100 + i, base: BASES[i % BASES.length], score: 20 + i, rarete: ['commun', 'commun', 'soigne'][i % 3] }));
  sac.push({ uid: 200, base: 'epee_guet', score: 120, rarete: 'rare' });               // mieux que la sienne
  await o.range([partie({ niveau: 8, faites: DEBUT, sac, pieces: 1250 })]);
  await o.ouvre(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.4);
  assert.equal(await ev(() => __jeu.cam.vue), 'ciel', 'la vue de départ');
  await capture('depart');

  // ───── le sac : la bourse et ce que vaut l'objet ─────
  await appuie('.btn-sac'); await attends(900); await avance(0.3);
  assert.match(await texte('.p-bourse'), /^1\s250$/);
  await capture('sac');
  await appuie('.p-poche'); await attends(400);
  assert.match(await texte('.p-prix'), /^Vaut 600\spièces chez Perrine Taloche$/);      // le plus récent d'abord : l'épée rare
  await capture('prix');
  await appuie('.p-fermer'); await attends(200); await appuie('.p-tete .p-rond:last-child'); await jusquEcran('jeu');
  dit('la bourse et le prix, dans le sac : ok');

  // ───── chez Perrine ─────
  const p = await ev(() => { const q = __jeu.state.pnj.find((x) => x.id === 'perrine'); return { x: q.x, z: q.z, yaw: q.yaw }; });
  await o.devant(p, 1.8); await avance(0.4); await attends(300);
  await appuie('.action', 'Parler'); await attends(500); await avance(1); await attends(300);
  await capture('perrine');
  await appuie('.choix-quete.vendre', 'Vendre'); await attends(900); await avance(0.2);
  assert.equal(await ev(() => document.querySelectorAll('.etal-objet').length), 17);
  await capture('etal');
  // tout le moins bon, d'un coup : jamais la belle épée
  await appuie('.parole footer .papier-btn', 'Cocher le moins bon'); await attends(250);
  assert.equal(await ev(() => document.querySelectorAll('.etal-objet.choisi').length), 16);
  assert.equal(await ev(() => document.querySelector('.etal-objet').classList.contains('choisi')), false);
  const somme = await ev(() => __jeu.state.sac.filter((x) => x.uid < 200).reduce((s, x) => s + x.score * (x.rarete === 'soigne' ? 2 : 1), 0));
  assert.equal((await texte('.parole footer .plein')).replace(/\s/g, ''), `Vendre:${somme}pièces`);
  await capture('coche');
  await appuie('.parole footer .plein'); await attends(600);
  assert.deepEqual(await ev(() => [__jeu.state.pieces, __jeu.state.sac.map((x) => x.uid)]), [1250 + somme, [200]]);
  await capture('vendu');
  // la belle épée : une question d'abord
  await appuie('.etal-objet'); await attends(200); await appuie('.parole footer .plein'); await attends(300);
  assert.equal(await ev(() => __jeu.state.sac.length), 1, 'pas du premier coup');
  assert.equal(await texte('.parole footer .plein'), 'Vendre quand même');
  await o.touche(...await o.milieu('.parole footer .plein')); await attends(80);
  assert.equal(await ev(() => __jeu.state.sac.length), 1, 'un double toucher ne répond pas à la question');
  await capture('question'); await attends(700);
  await appuie('.parole footer .plein'); await attends(400);
  assert.deepEqual(await ev(() => [__jeu.state.pieces, __jeu.state.sac.length]), [1250 + somme + 600, 0]);
  await capture('vide');
  dit(`vendu pour ${somme} puis 600 pièces, avec une question pour le bel objet : ok`);

  // ───── de quoi manger, avec l'argent gagné ─────
  await appuie('.parole footer .plein', 'Acheter à manger'); await attends(400);
  await capture('table');
  const avant = await ev(() => [__jeu.state.pieces, __jeu.state.repas]), prix = prixRepas('foret');
  await appuie('.parole footer .papier-btn:last-child'); await attends(400);
  assert.deepEqual(await ev(() => [__jeu.state.pieces, __jeu.state.repas]), [avant[0] - 5 * prix, avant[1] + 5]);
  await capture('achat');
  await appuie('.parole footer .papier-btn:nth-last-child(2)'); await attends(400);
  assert.deepEqual(await ev(() => [__jeu.state.pieces, __jeu.state.repas]), [avant[0] - 6 * prix, avant[1] + 6]);
  for (let i = 0; i < 6; i++) { await appuie('.parole footer .papier-btn:last-child'); await attends(200); }
  assert.ok(await ev(() => __jeu.state.repas) <= 20, 'jamais plus qu’on ne peut porter');
  assert.match(await texte('.etal-mot'), /en porter plus/);
  await capture('plein');
  const reste = await ev(() => __jeu.state.pieces);
  await appuie('.parole-fermer'); await jusquEcran('jeu'); await avance(1.4); await attends(200);
  dit('acheté à manger : ok');
  await o.recharge(); await avance(0.3); await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu');
  assert.equal(await ev(() => __jeu.state.pieces), reste);
  dit('gardé par le téléphone : ok');

  // ───── un sac plein : la liste défile au doigt, sans rien cocher ; tout tient dans l'écran ─────
  await ev(() => { const s = __jeu.state; while (s.sac.length < 30) s.sac.push({ uid: 300 + s.sac.length, base: 'gants_cuir', score: 10, rarete: 'commun' }); }); await o.devant(p, 1.8); await avance(0.4); await attends(300);
  await appuie('.action', 'Parler'); await attends(500); await avance(1); await attends(300); await capture('sac-plein-accueil');
  const dehors = () => ev(() => { const f = document.querySelector('.parole').getBoundingClientRect(), c = document.querySelector('.parole-fermer').getBoundingClientRect(); return [f, c].some((r) => r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight + 1); });
  assert.equal(await dehors(), false, 'la page d’accueil tient');
  await appuie('.choix-quete.vendre', 'Vendre'); await attends(900); await avance(0.2);
  assert.equal(await dehors(), false, 'la liste tient');
  const [ex, ey] = await o.milieu('.etal'); await o.pose(1, ex, ey); await o.glisse(1, ex, ey - 70, 10); await o.leve(1); await attends(400);
  assert.ok(await ev(() => document.querySelector('.etal').scrollTop) > 30, 'la liste défile'); assert.equal(await ev(() => document.querySelectorAll('.etal-objet.choisi').length), 0);
  await capture('defile');
  dit('trente objets : la liste défile au doigt : ok');
}
