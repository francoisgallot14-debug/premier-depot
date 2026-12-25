// Ce qui ferait perdre une partie : un double toucher, un autre onglet, un téléphone qui refuse d'enregistrer, l'image perdue en voyage.
import assert from 'node:assert/strict';
import { ZONES } from '../../src/core/index.js';
import { partie, quetesDe } from './parties.mjs';

const CLE = 'petit-soldat.partie.0';

export default async function solidite(o) {
  const { appuie, voit, texte, ev, attends, avance, jusquEcran, capture, dit, devant, touche, page } = o;
  await o.range([partie({ classe: 'soldat', niveau: 13, zone: 'marais', nom: 'Aubert', faites: [...quetesDe('foret'), ...quetesDe('marais')], veilleuses: ['foret', 'marais'] })]);
  await o.ouvre();
  const garde = () => ev((c) => JSON.parse(localStorage.getItem(c) || 'null'), CLE), noms = () => ev(() => [...document.querySelectorAll('.pe-titre .p-place[data-id] .p-nom')].map((e) => e.textContent));
  assert.ok(await ev(() => !document.getElementById('accueil')), 'l’écran d’attente est parti');

  // ───── deux touchers rapides sur « Écran titre », partout sur le bouton : rien ne se passe sur l'écran d'après ─────
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.3);
  for (const part of [0.1, 0.45, 0.9]) {
    await ev(() => __jeu.ui.openMenu()); await attends(450);
    const [x, y] = await ev((part) => { const r = [...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes('Écran titre')).getBoundingClientRect(); return [r.left + r.width * part, r.top + r.height / 2]; }, part);
    await touche(x, y); await attends(110); await touche(x, y); await attends(650);
    assert.deepEqual(await ev(() => [__jeu.mode, !!document.querySelector('.p-efface'), document.querySelector('.p-boite').hidden, __jeu.ecrans.creation.ouvert]), ['titre', false, true, false], `le toucher de trop n'a rien fait (${part})`);
    assert.deepEqual(await noms(), ['Aubert']);
    await appuie('.pe-titre .p-gros', 'Jouer'); await attends(200); assert.equal(await ev(() => __jeu.ui.screen), 'jeu');
  }
  dit('double toucher : ok');

  // ───── effacer, puis changer d'avis ─────
  await ev(() => __jeu.ui.openMenu()); await attends(400); await appuie('.menu button', 'Écran titre'); await attends(600);
  await appuie('.pe-titre button', 'Effacer'); await attends(60);
  assert.ok(await ev(() => document.querySelector('.p-efface .p-rouge').disabled), 'le bouton rouge attend un peu');
  await capture('effacer');
  await appuie('.pe-titre .p-rouge', 'Effacer'); await attends(200);
  assert.equal(await garde(), null); await capture('efface');
  await appuie('.pe-titre .p-annule button', 'Annuler'); await attends(200);
  assert.equal((await garde()).perso.nom, 'Aubert', 'il est revenu'); assert.deepEqual(await noms(), ['Aubert']);
  dit('effacer puis annuler : ok');

  // ───── l'image perdue juste avant la première image de la nouvelle région ─────
  await appuie('.pe-titre .p-gros', 'Jouer'); await jusquEcran('jeu'); await avance(0.3);
  const p = ZONES.marais.passages.find((q) => q.vers === 'cols');
  await devant({ x: p.x, z: p.z }, 2.2);
  await ev(() => {
    const m = __jeu.monde, f = m.ouvre, perte = __jeu.stage.renderer.getContext().getExtension('WEBGL_lose_context');
    m.ouvre = async (s) => { m.ouvre = f; const t = await f(s); perte.loseContext(); setTimeout(() => perte.restoreContext(), 700); return t; };
    __jeu.auto = true;
  });
  await appuie('.action', 'Passer');
  await page.waitForFunction(() => __jeu.state.zone === 'cols' && __jeu.ui.screen === 'jeu' && __jeu.mode === 'jeu', null, { timeout: 40000 });
  await ev(() => { __jeu.auto = false; });
  assert.ok(await ev(() => document.querySelector('.panne').hidden), 'le message est parti');
  await avance(0.3); await attends(300); await capture('voyage-image-perdue');
  assert.equal((await garde()).zone, 'cols');
  // les images des objets, faites par la même carte graphique, sont refaites aussi
  await ev(() => __jeu.ui.openPage('sac'));
  await page.waitForFunction(() => { const l = [...document.querySelectorAll('.pe-fiche .p-case img[data-cle]:not([data-cle=""])')]; return l.length > 4 && l.every((i) => i.classList.contains('p-la') && i.naturalWidth > 0); }, null, { timeout: 15000 });
  await avance(0.6); await capture('objets-image-perdue');
  const dessine = await ev(() => { const t = document.createElement('canvas'), g = t.getContext('2d'); t.width = t.height = 24; __jeu.step(1 / 60, true); g.drawImage(__jeu.stage.renderer.domElement, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return s.size; });
  assert.ok(dessine > 12, `le personnage est dessiné à côté de son sac (${dessine} couleurs)`);
  await appuie('.pe-fiche .p-rond', 'Fermer'); await jusquEcran('jeu');
  dit('image perdue en plein voyage : ok');

  // ───── la qualité change sans fabriquer de programme ─────
  await ev(async () => { await new Promise((f) => setTimeout(f, 50)); });
  const neufs = await ev(() => { const { stage, monde } = __jeu, l = stage.renderer.info.programs, avant = new Set(l); stage.setQuality('economie'); monde.setQuality('economie'); __jeu.step(1 / 60, true); const n = l.filter((x) => !avant.has(x)).map((x) => x.name); stage.setQuality('belle'); monde.setQuality('belle'); __jeu.step(1 / 60, true); return n; });
  assert.deepEqual(neufs, [], 'les deux qualités sont prêtes d’avance');
  dit('changement de qualité sans arrêt : ok');

  // ───── un autre onglet a fait avancer la partie ─────
  const plusLoin = JSON.parse(partie({ classe: 'soldat', niveau: 15, zone: 'cols', nom: 'Aubert', faites: [...quetesDe('foret'), ...quetesDe('marais'), 'c1'], veilleuses: ['foret', 'marais'], date: Date.now() + 5000 }));
  await ev(([c, t]) => { localStorage.setItem(c, t); __jeu.sauve(); }, [CLE, JSON.stringify(plusLoin)]);
  assert.equal((await garde()).niveau, 15, 'le vieil onglet n’écrase rien');
  await attends(500); assert.match(await texte('.avis'), /autre onglet.*niveau.15.*niveau.13/s); await capture('deux-onglets');
  await appuie('.avis button', 'Reprendre la plus récente'); await jusquEcran('jeu'); await avance(0.3);
  assert.equal(await ev(() => __jeu.state.hero.niveau), 15);
  dit('deux onglets : ok');

  // ───── le téléphone refuse d'enregistrer ─────
  await ev(() => { window.__ecrit = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); }; __jeu.state.hero.xp += 7; __jeu.sauve(); });
  await avance(0.6); await attends(500);
  assert.match(await texte('.avis'), /n’est pas gardée/); await capture('pas-gardee');
  await appuie('.avis button', 'Continuer'); await attends(400); assert.equal(await ev(() => __jeu.ui.screen), 'jeu');
  await ev(() => __jeu.ui.openMenu()); await attends(450); assert.match(await texte('.menu .alerte'), /ne garde pas/); await capture('pause-pas-gardee');
  await appuie('.menu button', 'Écran titre'); await attends(700); assert.ok(await voit('.pe-titre .p-alerte', 'ne garde pas')); await capture('titre-pas-garde');
  await ev(() => { Storage.prototype.setItem = __ecrit; });
  await appuie('.pe-titre .p-gros', 'Jouer'); await attends(300);
  assert.equal((await garde()).xp, await ev(() => Math.floor(__jeu.state.hero.xp)), 'dès que ça remarche, tout est gardé');
  assert.ok(await ev(() => document.querySelector('.menu .alerte').hidden), 'et la marque disparaît');
  dit('enregistrement refusé : ok');
}
