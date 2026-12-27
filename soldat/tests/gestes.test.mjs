// « Tu connais ses gestes » : tomber face à un chef apprend à le lire, lui seul. On ne reste jamais bloqué, et le battre remet à zéro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/core/index.js';
import { poseEffet } from '../src/core/effets.js';
import { hurtHero } from '../src/core/heros.js';
import { hurtMob } from '../src/core/mobs.js';
import { creeRobot, joue, personnage, MALADROIT } from './balance.mjs';

/** Dans les cols, c8 en cours : c'est là qu'Aubin Vaur est dans sa cour. */
const jeu = (o = {}) => R.createGame({ seed: 7, zone: 'cols', classe: 'soldat', spe: 'rempart', niveau: 14, camp: {}, quetes: { faites: [], encours: { c8: { compte: [0, 0] } } }, ...o });
const trouve = (s, qui) => s.mobs.find((m) => m.nom === qui || (m.espece === qui && !m.meute.nom));
/** Le chef est sur le héros, qui tombe. Renvoie les événements de cet instant. */
function tombe(s, ...qui) {
  for (const w of qui) w.mode = 'chase';
  s.hero.hp = 1; s.events = [];
  hurtHero(s, 1e6, null, 'poison');
  const ev = s.events;
  s.events = [];
  R.revive(s);
  return ev;
}
const coupDonne = (s, w) => { const hp = w.hp = w.maxHp = 1e5; w.phase = 9; hurtMob(s, w, 1000, 'auto'); return hp - w.hp; };
const coupRecu = (s, w) => { s.hero.hp = s.hero.maxHp = 1e6; hurtHero(s, 1000, w); const pris = 1e6 - s.hero.hp; R.soigne(s); return pris; };

test('chaque défaite contre un chef : 6 % de dégâts en plus et 6 % reçus en moins, contre lui seulement, six fois au plus', () => {
  const s = jeu(), vaur = trouve(s, 'capitaine'), vouivre = trouve(s, 'vouivre'), garde = trouve(s, 'garde_dechu'), base = coupRecu(s, vaur);
  assert.equal(coupDonne(s, vaur), 1000);
  for (let n = 1; n <= 8; n++) {
    const ev = tombe(s, vaur, garde).filter((e) => e.type === 'gestes'), c = Math.min(6, n);
    assert.deepEqual(ev.map((e) => [e.espece, e.nom, e.crans]), n <= 6 ? [['capitaine', 'Aubin Vaur', n]] : [], `défaite ${n}`);
    assert.equal(R.gestesConnus(s, vaur), c);
    assert.equal(coupDonne(s, vaur), 1000 + 60 * c);
    assert.ok(Math.abs(coupRecu(s, vaur) / base - (1 - 0.06 * c)) < 0.002);
  }
  for (const w of [vouivre, garde]) { assert.equal(R.gestesConnus(s, w), 0); assert.equal(coupDonne(s, w), 1000); assert.equal(coupRecu(s, w), base); }
  assert.deepEqual(s.gestes, { capitaine: 6 });
});

test('seulement s’il nous poursuit ; un élite nommé compte pour lui-même, pas pour son espèce ; un renfort jamais', () => {
  const s = jeu(), vieux = trouve(s, 'Vieux-Blanc'), yeti = trouve(s, 'yeti'), vaur = trouve(s, 'capitaine');
  tombe(s, yeti);
  assert.deepEqual(s.gestes, {}, 'le chef était loin, tranquille');
  tombe(s, vieux);
  assert.deepEqual(s.gestes, { 'Vieux-Blanc': 1 });
  assert.equal(R.gestesConnus(s, yeti), 0);
  tombe(s, R.poseMob(s, 'capitaine', vaur.x, vaur.z, { renfort: true }));
  assert.deepEqual(s.gestes, { 'Vieux-Blanc': 1 });
});

test('le battre remet à zéro, et n’oublie que lui', () => {
  const s = jeu({ gestes: { capitaine: 4, vouivre: 2 } }), vaur = trouve(s, 'capitaine');
  assert.equal(R.gestesConnus(s, vaur), 4);
  poseEffet(s, vaur, 'saigne', { parSeconde: 5, duree: 5, intervalle: 1 });
  hurtMob(s, vaur, 1e7, 'auto');
  assert.equal(vaur.mode, 'dead');
  assert.deepEqual(s.gestes, { vouivre: 2 });
});

test('gardé dans la sauvegarde ; une ancienne partie ou un texte abîmé ne gêne rien', () => {
  const s = jeu();
  tombe(s, trouve(s, 'capitaine')); tombe(s, trouve(s, 'capitaine'));
  assert.deepEqual(R.reprend(R.sauvePartie(s)).gestes, { capitaine: 2 });
  const lu = JSON.parse(R.sauve(s));
  for (const [gestes, attendu] of [[undefined, {}], [null, {}], ['oui', {}], [[3], {}], [{ capitaine: 99, vouivre: -2, personne: 3, yeti: 2, 'Le Crieur': 'x', roi_vesse: 2.7 }, { capitaine: 6, roi_vesse: 2 }]]) {
    assert.deepEqual(R.reprend(JSON.stringify({ ...lu, gestes })).gestes, attendu, JSON.stringify(gestes));
  }
});

test('un joueur maladroit finit toujours par passer : aucune voie ne tombe plus de 6 fois de suite sur Vaur, même un niveau trop tôt et mal réparti', () => {
  // la lame sans Soif de fer : c'est ce personnage-là qui restait bloqué, une quarantaine de défaites de suite
  const sansSoif = { cuir_tanne: 2, main_ferme: 2, fil_aiguise: 3, plaie_ouverte: 2, entaille_large: 1, sang_chaud: 2, elan_rouge: 1 };
  for (const spe of Object.keys(R.SPECIALISATIONS)) for (const graine of [1, 2]) {
    let gestes = {}, chutes = 0;
    for (; chutes < 8; chutes++) {
      const s = personnage({ classe: R.SPECIALISATIONS[spe].classe, spe, niveau: 14, seed: graine * 100 + chutes }), h = s.hero, r = creeRobot(graine * 100 + chutes, MALADROIT);
      if (spe === 'lame') { h.talents = { ...sansSoif }; R.recalcule(s); h.hp = h.maxHp; }
      s.gestes = gestes;
      const w = R.poseMob(s, 'capitaine', 0, 15, { niveau: 15, camp: 1 });
      for (let k = 0; k < 60 * 170 && h.alive && w.mode !== 'dead'; k++) R.update(s, joue(s, r), 1 / 60);
      gestes = s.gestes;
      if (h.alive) break;
    }
    assert.ok(chutes <= 6, `${spe}, graine ${graine} : ${chutes} défaites`);
    assert.deepEqual(gestes, {}, 'battu : on repart de zéro');
  }
});
