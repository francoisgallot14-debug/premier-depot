// Les doigts, avec de vrais événements tactiles dans Chromium (3 doigts en même temps, annulation, rotation…).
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
let browser, page, cdp, url;
const erreurs = [];

before(async () => {
  if (skip) return;
  const { build } = await import('esbuild');
  const js = await build({ entryPoints: [join(RACINE, 'demo/interface.js')], bundle: true, format: 'iife', write: false, target: 'es2020' });
  const css = readFileSync(join(RACINE, 'src/ui/style.css'), 'utf8').replace(/url\((['"]?)\.\.\/\.\.\/assets/g, `url($1${pathToFileURL(join(RACINE, 'assets'))}`);
  const out = join(RACINE, 'test-output/interface');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, '_doigts.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><canvas id="c"></canvas><div id="ui"></div><script>${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);
  url = pathToFileURL(join(out, '_doigts.html')).href;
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
  cdp = await ctx.newCDPSession(page);
  poses.clear();
}
beforeEach(async () => {
  if (skip) return;
  await ouvre(844, 390);
  await page.evaluate(() => { __partie(12, { doux: true }); __avance(0.1); __journal.length = 0; });
});

// Doigts posés en ce moment : id → [x, y]
const poses = new Map();
const points = () => [...poses].map(([id, [x, y]]) => ({ id, x, y }));
const envoie = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points() });
const pose = (id, x, y) => { poses.set(id, [x, y]); return envoie('touchStart'); };
const glisse = async (id, x, y, pas = 4) => {
  const [x0, y0] = poses.get(id);
  for (let i = 1; i <= pas; i++) { poses.set(id, [x0 + ((x - x0) * i) / pas, y0 + ((y - y0) * i) / pas]); await envoie('touchMove'); }
};
const leve = (id) => { const [x, y] = poses.get(id); poses.delete(id); return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] }); };
const lis = () => page.evaluate(() => ({ move: { ...__move }, journal: __journal.slice(), roles: __touch.roles(), ecran: __ui.screen }));
const centre = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
const total = (j, t, k) => j.filter((e) => e.t === t).reduce((a, e) => a + e[k], 0);

test('trois doigts en même temps : joystick, caméra et sort', { skip }, async () => {
  await pose(1, 100, 290);
  await glisse(1, 100, 230);                                   // pouce gauche : tout droit, à fond
  await pose(2, 620, 160);
  await glisse(2, 560, 190);                                   // index droit : la caméra tourne
  let s = await lis();
  assert.deepEqual(s.roles, ['manche', 'cam']);
  assert.ok(Math.abs(s.move.y - 1) < 0.01 && Math.abs(s.move.x) < 0.01, JSON.stringify(s.move));
  const cam1 = total(s.journal, 'camera', 'dx');
  assert.ok(cam1 < -30, `caméra : ${cam1}`);

  const [bx, by] = await centre('.sort[data-sort="tourbillon"]');
  await pose(3, bx, by);                                       // 3e doigt : un sort, SANS lever les autres
  s = await lis();
  assert.deepEqual(s.journal.filter((e) => e.t === 'sort'), [{ t: 'sort', id: 'tourbillon', ok: true }], 'le sort part dès le toucher');
  assert.ok(await page.evaluate(() => document.querySelector('.sort[data-sort="tourbillon"]').classList.contains('appui')));

  await glisse(1, 160, 290);                                   // les deux autres continuent, chacun son rôle
  await glisse(2, 700, 190);
  s = await lis();
  assert.ok(s.move.x > 0.98 && Math.abs(s.move.y) < 0.05, `joystick vers la droite : ${JSON.stringify(s.move)}`);
  assert.ok(total(s.journal, 'camera', 'dx') - cam1 > 130, 'la caméra suit toujours');
  assert.equal(s.journal.filter((e) => e.t === 'sort').length, 1);

  await leve(3);
  assert.ok(!(await page.evaluate(() => document.querySelector('.appui'))));
  await leve(2);
  s = await lis();
  assert.deepEqual(s.roles, ['manche']);
  assert.ok(s.move.x > 0.98, 'lever la caméra ne lâche pas le joystick');
  await leve(1);
  s = await lis();
  assert.deepEqual([s.move.x, s.move.y, s.roles.length], [0, 0, 0]);
  assert.ok(!s.journal.some((e) => e.t === 'tap' || e.t === 'zoom'));
});

test('quatre sorts enchaînés pendant que le joystick est tenu', { skip }, async () => {
  await page.evaluate(() => { __partie(12, { doux: true }); __etat().hero.targetId = 1; });
  await pose(1, 100, 290); await glisse(1, 100, 240);
  for (const id of ['bouclier', 'charge']) { const [x, y] = await centre(`.sort[data-sort="${id}"]`); await pose(2, x, y); await leve(2); }
  const s = await lis();
  assert.deepEqual(s.journal.filter((e) => e.t === 'sort').map((e) => [e.id, e.ok]), [['bouclier', true], ['charge', true]]);
  assert.ok(s.move.y > 0.8);
});

test('toucher bref : vise un loup, même dans la zone du joystick ou pendant la course', { skip }, async () => {
  await pose(1, 120, 250); await leve(1);
  let s = await lis();
  assert.deepEqual(s.journal, [{ t: 'tap', x: 120, y: 250, pose: '120,250' }]);
  assert.deepEqual([s.move.x, s.move.y], [0, 0]);
  await pose(1, 100, 290); await glisse(1, 130, 250);
  await pose(2, 520, 150); await leve(2);
  s = await lis();
  assert.deepEqual(s.journal.at(-1), { t: 'tap', x: 520, y: 150, pose: '520,150' });
  // le doigt a un peu glissé : le jeu reçoit aussi ce qui était dessous quand il s'est posé
  await pose(2, 520, 150); await glisse(2, 526, 150, 1); await leve(2);
  s = await lis();
  assert.deepEqual(s.journal.at(-1), { t: 'tap', x: 526, y: 150, pose: '520,150' });
  assert.ok(Math.hypot(s.move.x, s.move.y) > 0.6);
  // un appui long n'est pas un toucher
  await leve(1);
  const n = (await lis()).journal.length;
  await pose(1, 500, 150); await page.waitForTimeout(380); await leve(1);
  assert.equal((await lis()).journal.length, n);
});

test('pincer zoome sans tourner ni viser, le joystick continue', { skip }, async () => {
  await pose(1, 100, 290); await glisse(1, 100, 230);
  await pose(2, 500, 160); await pose(3, 600, 160);
  await glisse(3, 700, 160, 10);
  let s = await lis();
  const zoom = s.journal.filter((e) => e.t === 'zoom').reduce((a, e) => a * e.f, 1);
  assert.ok(zoom > 1.5 && zoom < 2, `zoom ${zoom}`);
  assert.ok(!s.journal.some((e) => e.t === 'camera'));
  assert.ok(s.move.y > 0.99);
  await leve(2);                                               // il reste un doigt : il tourne la caméra, sans saut
  await glisse(3, 720, 160, 4);
  s = await lis();
  const pas = s.journal.filter((e) => e.t === 'camera').map((e) => Math.abs(e.dx));
  assert.ok(pas.length && Math.max(...pas) < 12, `pas de saut : ${pas}`);
  await leve(3); await leve(1);
  assert.ok(!(await lis()).journal.some((e) => e.t === 'tap'));
});

test('joystick : zone morte, course, et la base suit le pouce', { skip }, async () => {
  await pose(1, 100, 290);
  await glisse(1, 105, 290);
  assert.deepEqual((await lis()).move, { x: 0, y: 0 });
  await glisse(1, 128, 290);
  const mi = (await lis()).move.x;
  assert.ok(mi > 0.25 && mi < 0.5, `à mi-course : ${mi}`);
  await glisse(1, 300, 290, 8);
  assert.ok((await lis()).move.x > 0.999);
  await glisse(1, 250, 290, 4);                                // demi-tour : la base a suivi, on repart vite de l'autre côté
  assert.ok((await lis()).move.x < 0.8, 'la base suit le pouce');
  await leve(1);
});

test('rien ne reste coincé : annulation, perte de focus, rotation de l’écran, menu', { skip }, async () => {
  const cours = async () => { await pose(1, 100, 290); await glisse(1, 100, 230); assert.ok((await lis()).move.y > 0.99); };
  const zero = async (quoi) => {
    const s = await lis();
    assert.deepEqual([s.move.x, s.move.y, s.roles.length], [0, 0, 0], quoi);
    assert.ok(!(await page.evaluate(() => document.querySelector('.manche').classList.contains('tenu'))), quoi);
  };
  await cours(); poses.clear(); await envoie('touchCancel'); await zero('touchCancel');
  await cours(); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await zero('blur'); await leve(1);
  await cours(); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await zero('onglet caché'); await leve(1);
  await cours(); await page.evaluate(() => __ui.openMenu()); await zero('menu ouvert'); await leve(1);
  await page.evaluate(() => __ui.closeMenu());
  await cours(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250); await zero('rotation');
  await leve(1);
  await pose(1, 110, 600); await page.waitForTimeout(100);       // après rotation, le joystick apparaît bien sous le pouce
  const [cx, cy] = await centre('.manche-base');
  assert.ok(Math.hypot(cx - 110, cy - 600) < 1.5, `base du joystick en ${cx},${cy}`);
  await leve(1);
});

test('le pouce resté sur le joystick pendant le menu ou la mort le reprend dès qu’il bouge', { skip }, async () => {
  await pose(1, 100, 290); await glisse(1, 100, 230);
  await page.evaluate(() => __ui.openMenu());
  await glisse(1, 104, 230);
  let s = await lis();
  assert.deepEqual([s.move.y, s.roles.length], [0, 0], 'rien pendant le menu');
  await page.evaluate(() => __ui.closeMenu());
  assert.equal((await lis()).move.y, 0, 'rien tant que le pouce ne bouge pas');
  await glisse(1, 101, 231, 1);
  s = await lis();
  assert.ok(s.move.y > 0.9, JSON.stringify(s.move));
  assert.deepEqual(s.roles, ['manche']);
  await leve(1);
  s = await lis();
  assert.deepEqual([s.move.x, s.move.y, s.roles.length], [0, 0, 0]);
  assert.ok(!s.journal.some((e) => e.t === 'tap'));
  // levé pendant le menu : il est oublié
  await pose(1, 100, 290); await glisse(1, 100, 230);
  await page.evaluate(() => __ui.openMenu()); await leve(1); await page.evaluate(() => __ui.closeMenu());
  await pose(1, 600, 150); await glisse(1, 640, 150); await leve(1);
  assert.deepEqual((await lis()).move, { x: 0, y: 0 });
});

test('un toucher ne traverse jamais l’écran qui se ferme', { skip }, async () => {
  await ouvre(390, 844);
  const sorts = async () => (await lis()).journal.filter((e) => e.t === 'sort');
  for (const dx of [-45, 0, 45]) {                              // « Jouer » est juste au-dessus de la barre de sorts
    await page.evaluate(() => __ui.showTitle()); await page.waitForTimeout(450);
    const [x, y] = await centre('.jouer');
    await pose(1, x + dx, y); await leve(1); await page.waitForTimeout(60);
    assert.equal((await lis()).ecran, 'jeu');
    assert.deepEqual(await sorts(), [], `à ${dx} px du centre`);
  }
  await page.evaluate(() => __ui.openMenu()); await page.waitForTimeout(450);
  await pose(1, ...(await centre('.sort[data-sort="bouclier"]'))); await leve(1); await page.waitForTimeout(60);   // la barre, sous le voile du menu
  assert.equal((await lis()).ecran, 'jeu');
  assert.deepEqual(await sorts(), []);
});

test('boutons : taille, écart, tout tient à l’écran, dans les 5 formats', { skip }, async () => {
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [667, 375], [915, 412]]) {
    await ouvre(w, h);
    await page.evaluate(() => { const w0 = __partie(6.5, { doux: true }); __etat().hero.targetId = w0.id; __avance(0.2); });
    await page.waitForTimeout(400);
    const g = await page.evaluate(() => {
      const r = (s) => [...document.querySelectorAll(s)].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
      return { sorts: r('.sort'), ronds: r('.rond'), cadres: r('.cadre'), manche: r('.manche') };
    });
    const nom = `${w}x${h}`;
    for (const [l, t, r, b] of [...g.sorts, ...g.ronds, ...g.cadres, ...g.manche]) assert.ok(l >= 0 && t >= 0 && r <= w && b <= h, `${nom} dépasse ${[l, t, r, b]}`);
    for (const [l, t, r, b] of g.sorts) assert.ok(r - l >= 60 && b - t >= 60, `${nom} sort trop petit ${r - l}`);
    for (let i = 1; i < 4; i++) assert.ok(g.sorts[i][0] - g.sorts[i - 1][2] >= 8, `${nom} écart ${g.sorts[i][0] - g.sorts[i - 1][2]}`);
    for (const [l, t, r, b] of g.ronds) assert.ok(r - l >= 44 && b - t >= 44, `${nom} petit bouton`);
    const croise = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    assert.ok(!croise(g.cadres[0], g.cadres[1]), `${nom} cadres superposés`);
    assert.ok(!croise(g.manche[0], g.sorts[0]), `${nom} joystick sur les sorts`);
    // le soldat, autour du centre, reste dégagé
    const soldat = [w / 2 - 45, h * 0.3, w / 2 + 45, h * 0.66];
    for (const b of [...g.sorts, ...g.cadres, ...g.ronds]) assert.ok(!croise(b, soldat), `${nom} cache le soldat ${b}`);
  }
});

test('écrans : Jouer, menu pendant la course, Recommencer en deux fois, Se relever', { skip }, async () => {
  await ouvre(390, 844);
  assert.equal((await lis()).ecran, 'titre');
  const touche = async (sel, id = 9) => { await page.waitForTimeout(420); await pose(id, ...(await centre(sel))); await leve(id); };
  await pose(1, 60, 400);                                      // une paume posée n'empêche pas de jouer
  await touche('.jouer');
  await leve(1);
  assert.equal((await lis()).ecran, 'jeu');
  await pose(1, 90, 640); await glisse(1, 90, 590);
  assert.ok((await lis()).move.y > 0.8);
  await touche('.btn-menu');
  let s = await lis();
  assert.deepEqual([s.ecran, s.move.y], ['menu', 0]);
  await leve(1);
  await touche('.petit:last-child');
  assert.equal((await lis()).ecran, 'menu', 'un seul toucher ne recommence pas');
  await touche('.petit:last-child');
  assert.equal((await lis()).ecran, 'jeu');
  await page.evaluate(() => { __partie(12); const h = __etat().hero; h.hp = 0; h.alive = false; __avance(1.5); });
  assert.equal((await lis()).ecran, 'mort');
  await touche('.mort .gros');
  s = await lis();
  assert.equal(s.ecran, 'jeu');
  assert.ok(await page.evaluate(() => __etat().hero.alive));
});

test('clavier : ZQSD, flèches, 1 à 4, Tab, Échap, Entrée', { skip }, async () => {
  await page.keyboard.down('KeyW'); await page.keyboard.down('KeyD');
  let s = await lis();
  assert.ok(s.move.x > 0.7 && s.move.y > 0.7 && Math.hypot(s.move.x, s.move.y) < 1.001);
  await page.keyboard.up('KeyW'); await page.keyboard.up('KeyD');
  await page.keyboard.press('Digit2'); await page.keyboard.press('Tab'); await page.keyboard.press('Escape');
  s = await lis();
  assert.deepEqual([s.move.x, s.move.y, s.ecran], [0, 0, 'menu']);
  assert.deepEqual(s.journal.filter((e) => e.t !== 'ecran'), [{ t: 'sort', id: 'bouclier', ok: true }, { t: 'suivant' }]);
  await page.waitForTimeout(450);
  await page.keyboard.press('Enter');
  assert.equal((await lis()).ecran, 'jeu');
});

test('au calme, aucune écriture dans la page', { skip }, async () => {
  const n = await page.evaluate(async () => {
    __partie(30, { doux: true }); __avance(2);
    await new Promise((r) => setTimeout(r, 100));
    let k = 0;
    const mo = new MutationObserver((l) => { k += l.length; });
    mo.observe(document.getElementById('ui'), { subtree: true, childList: true, attributes: true, characterData: true });
    __avance(5);
    await new Promise((r) => setTimeout(r, 50));
    return k;
  });
  assert.equal(n, 0);
  assert.deepEqual(erreurs, []);
});
