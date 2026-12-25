// Les écrans du monde, joués au doigt dans Chromium avec les vraies règles (demo/interface-monde.js).
// Demande Playwright ; sans lui, ces essais sont sautés.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
let pw = null;
try { pw = createRequire(import.meta.url)('playwright'); } catch {
  try { pw = createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); } catch { /* absent */ }
}
const skip = !pw && 'Playwright absent';
let browser, page, url;
const erreurs = [];

before(async () => {
  if (skip) return;
  const { build } = await import('esbuild');
  const js = await build({ entryPoints: [join(RACINE, 'demo/interface-monde.js')], bundle: true, format: 'iife', write: false, target: 'es2020' });
  const css = readFileSync(join(RACINE, 'src/ui/style.css'), 'utf8').replace(/url\((['"]?)\.\.\/\.\.\/assets/g, `url($1${pathToFileURL(join(RACINE, 'assets'))}`);
  const out = join(RACINE, 'test-output/interface');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, '_monde.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><canvas id="c"></canvas><div id="ui"></div><script>${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  url = pathToFileURL(join(out, '_monde.html')).href;
  browser = await pw.chromium.launch();
});
after(async () => { await browser?.close(); });

async function ouvre(width, height) {
  await page?.context().close();
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
  page = await ctx.newPage();
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__shots);
}
beforeEach(async () => { if (!skip) { erreurs.length = 0; await ouvre(390, 844); } });

const dans = (f, x) => page.evaluate(f, x);
const ecran = () => dans(() => __ui.screen);
/** Un vrai toucher, au milieu de l'élément : s'il est caché par autre chose, l'essai le voit. */
const touche = async (sel) => { await page.waitForTimeout(330); await page.locator(sel).first().tap({ timeout: 3000 }); await page.waitForTimeout(40); };
const mot = (sel) => dans((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? null, sel);
/** Fait défiler les répliques jusqu'à ce que `sel` soit là. */
const jusqua = async (sel) => { for (let i = 0; i < 6 && !(await dans((s) => !!document.querySelector(s), sel)); i++) await touche('.parole footer .papier-btn'); };

test('première quête, au doigt : parler, accepter, suivre, rendre', { skip }, async () => {
  await dans(() => { __partie({ classe: 'rodeur', niveau: 1 }); __avance(0.3); });
  assert.equal(await dans(() => document.querySelector('.action').classList.contains('la')), false, 'rien à faire ici : pas de bouton');
  assert.match(await mot('.suivi'), /Va voir/);
  await dans(() => { __pose('tancrede'); __avance(0.4); });
  assert.match(await mot('.action'), /Parler/);
  await touche('.action');
  assert.equal(await ecran(), 'dialogue');
  assert.equal(await dans(() => __ui.paused), false, 'le monde continue');
  await jusqua('.parole .buts');
  await touche('.parole footer .plein');
  assert.deepEqual(await dans(() => [__ui.screen, Object.keys(__etat().quetes.encours)]), ['jeu', ['f1']]);
  await dans(() => __avance(0.4, false));
  assert.match(await mot('.suivi'), /Un petit feu.*0\/4/);
  await dans(() => { const e = __etat().quetes.encours.f1; e.compte = [4]; e.choix = [__coeur.nouvelObjet(__etat(), 'casque_cuir', 6, 'commun'), __coeur.nouvelObjet(__etat(), 'epee_guet', 6, 'soigne')]; __avance(0.4); });
  await touche('.action');
  await jusqua('.parole .lot');
  await touche('.parole .lot:nth-child(2)');
  await touche('.parole footer .plein');
  const s = await dans(() => ({ faites: __etat().quetes.faites, sac: __etat().sac.map((o) => o.base), xp: __etat().hero.xp }));
  assert.deepEqual([s.faites, s.sac], [['f1'], ['epee_guet']]);
  assert.ok(s.xp > 0);
  assert.deepEqual(erreurs, []);
});

test('un coup reçu ferme la conversation ; « Plus tard » ne prend rien', { skip }, async () => {
  await dans(() => { __partie({ niveau: 1 }); __pose('tancrede'); __avance(0.4); __ui.interact(); });
  await jusqua('.parole .buts');
  await touche('.parole footer .papier-btn:not(.plein)');
  assert.deepEqual(await dans(() => [__ui.screen, Object.keys(__etat().quetes.encours).length]), ['jeu', 0]);
  await dans(() => { __ui.interact(); __avance(0.1); __etat().hero.hp -= 20; __avance(0.1); });
  assert.equal(await ecran(), 'jeu');
});

test('la porte : fermée, elle dit pourquoi ; ouverte, on change de zone derrière le rideau', { skip }, async () => {
  const va = () => dans(() => { const p = __coeur.ZONES.foret.passages[0]; Object.assign(__etat().hero, { x: p.x, z: p.z }); __avance(0.4); });
  await dans(() => __partie({ niveau: 6, spe: 'rempart' })); await va();
  await touche('.action');
  assert.equal(await dans(() => __etat().zone), 'foret');
  assert.ok((await mot('.raison')).length > 8, await mot('.raison'));
  await dans(() => __partie({ niveau: 6, spe: 'rempart', veilleuses: ['foret'] })); await va();
  await touche('.action');
  await page.waitForFunction(() => __ui.screen === 'jeu', null, { timeout: 9000 });
  assert.deepEqual(await dans(() => [__etat().zone, __zones]), ['marais', [['marais', 'zone']]]);
  assert.deepEqual(erreurs, []);
});

test('talents : rien n’est pris avant « Valider » ; la voie se choisit au niveau 5', { skip }, async () => {
  await dans(() => { __partie({ classe: 'mage', niveau: 5 }); __ui.openPage('talents'); });
  assert.equal(await dans(() => __ui.paused), true);
  await touche('.voie:nth-child(2)');
  assert.equal(await dans(() => __etat().hero.spe), null, 'regarder n’est pas choisir');
  await touche('.talents-pied .plein');
  assert.equal(await dans(() => __etat().hero.spe), 'givre');
  const points = await dans(() => __etat().hero.points);
  await touche('.talent-actions .or');
  assert.deepEqual(await dans(() => [__etat().hero.points, Object.keys(__etat().hero.talents).length]), [points, 0]);
  await touche('.talents-pied .papier-btn:not(.plein)');                 // Annuler
  await touche('.talent-actions .or'); await touche('.talents-pied .plein');
  assert.deepEqual(await dans(() => [__etat().hero.points, Object.keys(__etat().hero.talents).length]), [points - 1, 1]);
  await touche('.carnet-fermer');
  assert.equal(await ecran(), 'jeu');
  assert.deepEqual(erreurs, []);
});

test('annonces : une à la fois, et pas en plein combat', { skip }, async () => {
  const la = () => dans(() => (document.querySelector('.annonce').classList.contains('la') ? document.querySelector('.annonce').textContent : ''));
  await dans(() => { __partie({ niveau: 4 }); const h = __etat().hero; h.inCombat = true; __ui.update(__etat(), {}); __ui.annonces.combat(true); __ui.onEvent({ type: 'decouverte', nom: 'La Mare aux Lunes' }, __etat()); __ui.onEvent({ type: 'niveau', n: 4, sorts: ['tourbillon'], points: 1 }, __etat()); });
  await page.waitForTimeout(700);
  assert.doesNotMatch(await la(), /Mare/, 'la découverte attend la fin du combat');
  await dans(() => __ui.annonces.combat(false));
  await page.waitForFunction(() => /Mare/.test(document.querySelector('.annonce.la')?.textContent || ''), null, { timeout: 9000 });
  assert.equal(await dans(() => document.querySelectorAll('.annonce.la').length), 1);
});

test('toute l’histoire : chaque quête se propose, se suit, se lit et se rend sans erreur', { skip }, async () => {
  const r = await dans(() => {
    const { QUETES, ORDRE_QUETES, ZONES, dialogue, estPrete } = __coeur, dit = [];
    const suite = (fini) => { for (let k = 0; k < 9 && !fini() && __ui.screen === 'dialogue'; k++) { const p = document.querySelector('.parole'); (p.querySelector('.lot') || p).click?.(); (p.querySelector('footer .plein') || p.querySelector('footer .papier-btn')).click(); } };
    const parle = (s, pnj, id) => { __ui.talk(dialogue(s, pnj)); const c = [...document.querySelectorAll('.choix-quete')].find((b) => b.textContent.includes(QUETES[id].titre)); c?.click(); };
    for (const [i, id] of ORDRE_QUETES.entries()) {
      const q = QUETES[id], faites = ORDRE_QUETES.slice(0, i);
      const s = __partie({ zone: q.zone, niveau: Math.max(1, q.niveau), veilleuses: ['foret', 'marais', 'cols'].slice(0, Object.keys(ZONES).indexOf(q.zone)), quetes: { faites } });
      parle(s, q.donneur, id); suite(() => s.quetes.encours[id]);
      if (!s.quetes.encours[id]) { dit.push(`${id} ne se prend pas`); __ui.play(); continue; }
      __ui.play();
      __avance(0.3);
      const t = document.querySelector('.suivi').textContent;
      if (!t.includes(q.titre)) dit.push(`${id} : pas suivie (${t})`);
      for (const p of ['journal', 'carte']) { __ui.openPage(p); if (!document.querySelector(`.${p}`).textContent.includes(q.titre)) dit.push(`${id} : absente de ${p}`); __ui.openPage(p); }
      if (/undefined|null|NaN|\[object/.test(document.getElementById('ui').textContent)) dit.push(`${id} : texte cassé`);
      s.quetes.encours[id].compte = q.buts.map((b) => b.n || 1);
      if (!estPrete(s, id)) { dit.push(`${id} : pas prête`); __ui.play(); continue; }
      parle(s, q.rend, id); suite(() => s.quetes.faites.includes(id));
      if (!s.quetes.faites.includes(id)) dit.push(`${id} : ne se rend pas (${__ui.screen}) ${document.querySelector('.parole').textContent.slice(0, 80)}`);
      __ui.play();
    }
    return dit;
  });
  assert.deepEqual(r, []);
  assert.deepEqual(erreurs, []);
});

test('tout tient à l’écran et se touche, dans 6 formats', { skip }, async () => {
  const toutes = [];
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [667, 375], [915, 412], [800, 360]]) {
    await ouvre(w, h);
    for (const nom of ['calme', 'tiroir', 'chef', 'dialogue-proposer', 'dialogue-rendre', 'dialogue-tableau', 'journal', 'journal-histoire', 'carte', 'royaume', 'talents', 'talents-debut', 'specialisation', 'niveau', 'coffre', 'zone', 'fin', 'pause']) {
      const fautes = await dans(async (n) => {
        const suite = { tiroir: 'calme', 'dialogue-proposer': 'dialogue', 'journal-histoire': 'journal', royaume: 'carte' }[n];
        for (const x of [suite, n]) if (x) await __shots.find((s) => s.name.replace(/-(portrait|paysage)$/, '') === x).run();
        const out = [], W = innerWidth, H = innerHeight;
        const vus = (e) => { for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (p.inert || c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') return false; } return true; };
        for (const b of document.querySelectorAll('#ui button')) {
          if (!vus(b)) continue;
          const r = b.getBoundingClientRect(), defile = b.closest('.defile, .menu, .journal-corps, .talent-detail, .carte-legende'), qui = `${n} ${b.className} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`;
          if (r.width < 43.5 || r.height < 43.5) out.push(`petit : ${qui}`);
          if (r.left < -0.5 || r.right > W + 0.5 || (!defile && (r.top < -0.5 || r.bottom > H + 0.5))) out.push(`dehors : ${qui}`);
        }
        for (const e of document.querySelectorAll('.page:not([hidden]) p, .page:not([hidden]) h2, .page:not([hidden]) h3, .parole p, .parole h3, .fin p, .rideau h2, .annonce strong')) {
          if (!vus(e)) continue;
          if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push(`coupé : ${n} ${e.textContent.slice(0, 40)}`);
        }
        return out;
      }, nom);
      toutes.push(...fautes.map((f) => `${w}x${h} ${f}`));
    }
  }
  assert.deepEqual(toutes, []);
  assert.deepEqual(erreurs, []);
});
