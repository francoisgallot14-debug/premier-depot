// « Tu connais ses gestes » : tomber face au dernier chef, l'apprendre, le retrouver, recharger la page, le battre.
import assert from 'node:assert/strict';
import { partie, quetesDe } from './parties.mjs';

export default async function gestes(o) {
  const { appuie, ev, attends, avance, jusque, jusquEcran, capture, dit } = o;
  const avant = quetesDe('cols').slice(0, quetesDe('cols').indexOf('c8'));
  await o.range([partie({ classe: 'soldat', niveau: 14, zone: 'cols', faites: [...quetesDe('foret'), ...quetesDe('marais'), ...avant.filter((q) => q[0] === 'c')], encours: { c8: { compte: [0, 0, 0], choix: [], pris: [] } } })]);
  await o.ouvre(); await avance(0.3);
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.4);

  const face = (pv, sien) => ev(({ pv, sien }) => {
    const s = __jeu.state, h = s.hero, m = s.mobs.find((x) => x.espece === 'capitaine' && x.mode !== 'dead');
    if (!m) return null;
    Object.assign(h, { x: m.homeX, z: m.homeZ - 2.2, yaw: 0, targetId: m.id, hp: pv ?? h.maxHp, shield: null });
    Object.assign(m, { x: m.homeX, z: m.homeZ, yaw: Math.PI, mode: 'chase', hp: sien ?? m.maxHp }); __jeu.cam.snap(s);
    return m.nom || m.espece;
  }, { pv, sien });

  for (let fois = 1; fois <= 2; fois++) {
    assert.ok(await face(1), 'le capitaine est là');
    await jusque((s) => !s.hero.alive, 15, 'il tombe');
    await avance(1.6); await attends(900); await avance(0.2); await attends(500); await capture(`a-terre-${fois}`);
    assert.equal(await ev(() => __jeu.state.gestes.capitaine), fois);
    await o.videVus(); await appuie('.mort .gros', ''); await avance(0.4);
  }
  dit('deux défaites, deux crans : ok');
  assert.ok(await face()); await avance(0.8); await attends(400); await capture('pastille');
  assert.match(await ev(() => document.body.innerText), /gestes\s*▲\s*2/i);
  assert.equal(await ev(() => { window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('petit-soldat.partie.0')).gestes?.capitaine; }), 2, 'gardé dans le téléphone');
  dit('pastille et sauvegarde : ok');
  await jusquEcran('menu'); await appuie('.menu .gros', 'Reprendre'); await jusquEcran('jeu');      // quitter l'application met en pause
  await o.videVus(); await face(undefined, 1); await avance(0.05); await appuie('.attaque');
  await jusque((s, v) => v.some((x) => x.type === 'mob_mort'), 15, 'le capitaine tombe');
  await avance(1); await attends(500); await capture('battu');
  assert.equal(await ev(() => __jeu.state.gestes.capitaine), undefined, 'remis à zéro');
  dit('battu, remis à zéro : ok');
}
