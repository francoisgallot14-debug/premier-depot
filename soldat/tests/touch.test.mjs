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
const lis = () => page.evaluate(() => ({ move: { ...__move }, look: { ...__look }, journal: __journal.slice(), roles: __touch.roles(), ecran: __ui.screen }));
const centre = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
const near = (a, b, e, msg) => assert.ok(Math.abs(a - b) <= e, `${msg || ''} ${a} ≠ ${b}`);
const total = (j, t, k) => j.filter((e) => e.t === t).reduce((a, e) => a + e[k], 0);

test('deux pouces, deux joysticks, et un sort par-dessus', { skip }, async () => {
  await pose(1, 100, 290); await pose(2, 740, 290);
  await glisse(1, 40, 290); await glisse(2, 740, 230);          // pas de côté à gauche ; le regard monte
  let s = await lis();
  assert.deepEqual(s.roles, ['gauche', 'droite']);
  assert.ok(s.move.x < -0.99 && Math.abs(s.move.y) < 0.01, JSON.stringify(s.move));
  assert.ok(s.look.y > 0.99 && Math.abs(s.look.x) < 0.01, JSON.stringify(s.look));
  await pose(3, ...(await centre('.sort[data-sort="bouclier"]'))); await leve(3);
  await glisse(2, 800, 290);                                    // le droit continue, le gauche n'a pas bougé
  s = await lis();
  assert.ok(s.look.x > 0.7 && s.move.x < -0.99, JSON.stringify([s.move, s.look]));
  assert.equal(s.journal.filter((e) => e.t === 'sort').length, 1);
  await leve(1);
  s = await lis();
  assert.deepEqual([s.move.x, s.move.y, s.roles], [0, 0, ['droite']], 'lever le gauche ne lâche pas le droit');
  assert.ok(s.look.x > 0.7);
  await pose(1, 120, 300); await glisse(1, 120, 240); await leve(2);
  s = await lis();
  assert.deepEqual([s.look.x, s.look.y, s.roles], [0, 0, ['gauche']]);
  assert.ok(s.move.y > 0.99);
  await leve(1);
  assert.ok(!s.journal.some((e) => e.t === 'tap' || e.t === 'zoom' || e.t === 'camera'), 'aucun autre geste');
});

test('au ras de l’écran, on pousse quand même à fond vers le bord', { skip }, async () => {
  for (const [id, x, bord, axe] of [[1, 34, 4, 'move'], [2, 810, 840, 'look']]) {
    await pose(id, x, 290);
    assert.deepEqual((await lis())[axe], { x: 0, y: 0 }, 'poser le pouce ne pousse pas');
    await glisse(id, bord, 290);
    const s = (await lis())[axe];
    assert.ok(Math.abs(s.x) > 0.99, `${axe} ${JSON.stringify(s)}`);
    await glisse(id, x, 230);
    assert.ok((await lis())[axe].y > 0.99, 'et normalement dans les autres sens');
    await leve(id);
  }
});

test('près d’un bord, la direction reste celle du pouce', { skip }, async () => {
  for (const [id, x, dx, axe] of [[1, 24, -22, 'move'], [2, 820, 22, 'look']]) {
    await pose(id, x, 290); await glisse(id, x + dx, 268);
    const s = (await lis())[axe];
    assert.ok(Math.abs(Math.abs(s.x) - s.y) < 0.01 && Math.hypot(s.x, s.y) > 0.99, `${axe} ${JSON.stringify(s)}`);
    await leve(id);
  }
});

test('regarder autour à deux doigts : la fin est annoncée une seule fois, au dernier doigt levé', { skip }, async () => {
  const fins = async () => (await lis()).journal.filter((e) => e.t === 'camera_fin').length;
  for (const ordre of [[1, 2], [2, 1]]) {
    const avant = await fins();
    await pose(1, 420, 90); await glisse(1, 480, 90); await pose(2, 600, 90);
    await leve(ordre[0]);
    assert.equal(await fins(), avant, 'il reste un doigt');
    await leve(ordre[1]);
    assert.equal(await fins(), avant + 1, `lever ${ordre}`);
  }
});

test('trois doigts en même temps : joystick, regarder autour et sort', { skip }, async () => {
  await pose(1, 100, 290);
  await glisse(1, 100, 230);                                   // pouce gauche : tout droit, à fond
  await pose(2, 620, 90);
  await glisse(2, 560, 120);                                   // index droit, au-dessus des joysticks : la caméra tourne
  let s = await lis();
  assert.deepEqual(s.roles, ['gauche', 'cam']);
  assert.deepEqual(s.look, { x: 0, y: 0 });
  assert.ok(Math.abs(s.move.y - 1) < 0.01 && Math.abs(s.move.x) < 0.01, JSON.stringify(s.move));
  const cam1 = total(s.journal, 'camera', 'dx');
  assert.ok(cam1 < -30, `caméra : ${cam1}`);

  const [bx, by] = await centre('.sort[data-sort="tourbillon"]');
  await pose(3, bx, by);                                       // 3e doigt : un sort, SANS lever les autres
  s = await lis();
  assert.deepEqual(s.journal.filter((e) => e.t === 'sort'), [{ t: 'sort', id: 'tourbillon', ok: true }], 'le sort part dès le toucher');
  assert.ok(await page.evaluate(() => document.querySelector('.sort[data-sort="tourbillon"]').classList.contains('appui')));

  await glisse(1, 160, 290);                                   // les deux autres continuent, chacun son rôle
  await glisse(2, 700, 120);
  s = await lis();
  assert.ok(s.move.x > 0.98 && Math.abs(s.move.y) < 0.05, `joystick vers la droite : ${JSON.stringify(s.move)}`);
  assert.ok(total(s.journal, 'camera', 'dx') - cam1 > 130, 'la caméra suit toujours');
  assert.equal(s.journal.filter((e) => e.t === 'sort').length, 1);

  await leve(3);
  assert.ok(!(await page.evaluate(() => document.querySelector('.appui'))));
  await leve(2);
  s = await lis();
  assert.deepEqual(s.roles, ['gauche']);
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

test('Attaque : au premier contact, joystick tenu ; s’allume, s’éteint, dit pourquoi elle ne frappe pas', { skip }, async () => {
  const bouton = () => page.evaluate(() => { const b = document.querySelector('.attaque'); return { etat: b.dataset.etat, cote: b.dataset.cote, mot: b.querySelector('small').textContent, dit: b.getAttribute('aria-pressed') }; });
  const attaques = async () => (await lis()).journal.filter((e) => e.t === 'attaque').map((e) => [e.ok, e.on]);
  await page.evaluate(() => { __partie(9, { doux: true }); __avance(0.1); __journal.length = 0; });
  assert.equal((await bouton()).etat, 'eteint');
  await pose(1, 100, 290); await glisse(1, 100, 240);                 // le pouce gauche marche
  await pose(2, ...(await centre('.attaque')));                        // le droit se pose sur Attaque, sans se lever
  assert.deepEqual(await attaques(), [[true, true]], 'elle part dès le toucher, et prend l’ennemi devant');
  assert.ok((await lis()).move.y > 0.8, 'le joystick continue');
  assert.deepEqual((await lis()).journal.filter((e) => e.t === 'tap' || e.t === 'camera'), []);
  await leve(2); await leve(1);
  await page.evaluate(() => { __avance(0.1); });
  assert.deepEqual(await bouton(), { etat: 'loin', cote: 'droite', mot: 'Trop loin', dit: 'true' });
  // à portée, mais de dos : la flèche dit de quel côté tourner
  for (const [yaw, cote] of [[2, 'droite'], [-2, 'gauche']]) {
    await page.evaluate((y) => { Object.assign(__etat().mobs[0], { x: 0, z: 16 }); Object.assign(__etat().hero, { x: 0, z: 14, yaw: y, vx: 0, vz: 0 }); __avance(0.05); }, yaw);
    const b = await bouton();
    assert.deepEqual([b.etat, b.cote], ['tourne', cote]);
  }
  await page.evaluate(() => { __etat().hero.yaw = 0; __avance(0.05); });
  assert.equal((await bouton()).etat, 'frappe');
  await pose(2, ...(await centre('.attaque'))); await leve(2);
  assert.deepEqual(await attaques(), [[true, true], [true, false]]);
  await page.evaluate(() => { __avance(0.05); });
  assert.equal((await bouton()).etat, 'eteint');
  await page.keyboard.press('Space');
  assert.deepEqual((await attaques()).at(-1), [true, true], 'la barre d’espace aussi');
  // personne : la raison courte
  await page.evaluate(() => { __partie(30); __avance(0.1); });
  await pose(2, ...(await centre('.attaque'))); await leve(2);
  assert.deepEqual((await attaques()).at(-1), [false, false]);
  assert.match(await page.evaluate(() => document.querySelector('.raison').textContent), /Touche un ennemi/);
  assert.deepEqual(erreurs, []);
});

test('la vue : V passe à la suivante et dit son nom ; la pause montre la même, et la change au doigt', { skip }, async () => {
  const appuie = async (sel) => { await pose(9, ...(await centre(sel))); await leve(9); await page.waitForTimeout(60); };
  for (const [id, nom] of [['tres_haute', 'Très haute'], ['ciel', 'Du ciel'], ['proche', 'Proche']]) {
    await page.keyboard.press('v'); await page.waitForTimeout(60);
    assert.deepEqual((await lis()).journal.at(-1), { t: 'vue', id });
    assert.equal(await page.evaluate(() => document.querySelector('.vue-nom').textContent.replace(/\s/g, ' ')), `Vue : ${nom}`);
  }
  await page.evaluate(() => __ui.openMenu()); await page.waitForTimeout(450);
  const choisie = () => page.evaluate(() => document.querySelector('.vues [aria-checked="true"]').textContent);
  assert.equal(await choisie(), 'Proche');
  await appuie('.vues button:nth-child(4)');
  assert.deepEqual([await choisie(), (await lis()).journal.at(-1)], ['Du ciel', { t: 'vue', id: 'ciel' }]);
  assert.deepEqual(erreurs, []);
});

test('toucher bref : vise un loup, même dans la zone du joystick ou pendant la course', { skip }, async () => {
  await pose(1, 120, 250); await leve(1);
  let s = await lis();
  assert.deepEqual(s.journal, [{ t: 'tap', x: 120, y: 250, pose: '120,250' }]);
  assert.deepEqual([s.move.x, s.move.y], [0, 0]);
  await pose(2, 700, 250); await leve(2);
  s = await lis();
  assert.deepEqual([s.journal.at(-1), s.look], [{ t: 'tap', x: 700, y: 250, pose: '700,250' }, { x: 0, y: 0 }]);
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
  await pose(1, 420, 150); await page.waitForTimeout(380); await leve(1);
  assert.equal((await lis()).journal.length, n);
});

test('quêtes suivies : un doigt qui glisse dessus regarde autour, un toucher bref ne vise personne', { skip }, async () => {
  const c = await centre('.suivi-quete.la');
  await pose(5, ...c); await glisse(5, c[0] + 90, c[1]);
  let s = await lis();
  assert.ok(total(s.journal, 'camera', 'dx') > 50, JSON.stringify(s.journal.slice(0, 4)));
  await leve(5);
  await pose(5, ...c); await leve(5);
  s = await lis();
  assert.deepEqual([s.roles, s.ecran, s.journal.filter((e) => e.t === 'tap')], [[], 'jeu', []]);
  assert.deepEqual(erreurs, []);
});

test('pincer zoome sans tourner ni viser, le joystick continue', { skip }, async () => {
  await pose(1, 100, 290); await glisse(1, 100, 230);
  await pose(2, 500, 90); await pose(3, 600, 90);
  await glisse(3, 700, 90, 10);
  let s = await lis();
  const zoom = s.journal.filter((e) => e.t === 'zoom').reduce((a, e) => a * e.f, 1);
  assert.ok(zoom > 1.5 && zoom < 2, `zoom ${zoom}`);
  assert.ok(!s.journal.some((e) => e.t === 'camera'));
  assert.ok(s.move.y > 0.99);
  await leve(2);                                               // il reste un doigt : il tourne la caméra, sans saut
  await glisse(3, 720, 90, 4);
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
  const cours = async () => {
    await pose(1, 100, 290); await glisse(1, 100, 230); await pose(2, 740, 290); await glisse(2, 680, 290);
    const s = await lis();
    assert.ok(s.move.y > 0.99 && s.look.x < -0.99);
  };
  const lache = async () => { await leve(1); await leve(2); };
  const zero = async (quoi) => {
    const s = await lis();
    assert.deepEqual([s.move.x, s.move.y, s.look.x, s.look.y, s.roles.length], [0, 0, 0, 0, 0], quoi);
    assert.ok(!(await page.evaluate(() => document.querySelector('.manche.tenu'))), quoi);
  };
  await cours(); poses.clear(); await envoie('touchCancel'); await zero('touchCancel');
  await cours(); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await zero('blur'); await lache();
  await cours(); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await zero('onglet caché'); await lache();
  await cours(); await page.evaluate(() => __ui.openMenu()); await zero('menu ouvert'); await lache();
  await page.evaluate(() => __ui.closeMenu());
  await cours(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250); await zero('rotation');
  await lache();
  await pose(1, 110, 600); await page.waitForTimeout(100);       // après rotation, le joystick apparaît bien sous le pouce
  const [cx, cy] = await centre('.manche-base');
  assert.ok(Math.hypot(cx - 110, cy - 600) < 1.5, `base du joystick en ${cx},${cy}`);
  await pose(2, 290, 620); await page.waitForTimeout(100);
  const [dx, dy] = await centre('.manche.droite .manche-base');
  assert.ok(Math.hypot(dx - 290, dy - 620) < 1.5, `base du joystick droit en ${dx},${dy}`);
  await leve(2);
  await leve(1);
});

test('les deux pouces restés sur les joysticks pendant le menu les reprennent, chacun le sien', { skip }, async () => {
  await pose(1, 100, 290); await glisse(1, 100, 230); await pose(2, 740, 290); await glisse(2, 680, 290);
  for (let i = 0; i < 2; i++) { await page.evaluate(() => __ui.openMenu()); await page.evaluate(() => __ui.closeMenu()); }   // même deux fois de suite
  await glisse(2, 681, 291, 1);
  let s = await lis();
  assert.deepEqual([s.roles, s.move.y], [['droite'], 0]);
  assert.ok(s.look.x < -0.9);
  await glisse(1, 101, 231, 1);
  s = await lis();
  assert.ok(s.move.y > 0.9 && s.look.x < -0.9, JSON.stringify([s.move, s.look]));
  await leve(1); await leve(2);
  s = await lis();
  assert.deepEqual([s.move, s.look, s.roles], [{ x: 0, y: 0 }, { x: 0, y: 0 }, []]);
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
  assert.deepEqual(s.roles, ['gauche']);
  await leve(1);
  s = await lis();
  assert.deepEqual([s.move.x, s.move.y, s.roles.length], [0, 0, 0]);
  assert.ok(!s.journal.some((e) => e.t === 'tap'));
  // levé pendant le menu : il est oublié
  await pose(1, 100, 290); await glisse(1, 100, 230);
  await page.evaluate(() => __ui.openMenu()); await leve(1); await page.evaluate(() => __ui.closeMenu());
  await pose(1, 600, 90); await glisse(1, 640, 90); await leve(1);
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
  await ouvre(412, 1000);                                       // un écran assez haut pour que la barre dépasse sous la planche de la pause
  await page.evaluate(() => { __partie(12); __avance(0.1); __ui.openMenu(); }); await page.waitForTimeout(450);
  await pose(1, ...(await centre('.sort[data-sort="bouclier"]'))); await leve(1); await page.waitForTimeout(60);   // la barre, sous le voile du menu
  assert.equal((await lis()).ecran, 'jeu');
  assert.deepEqual(await sorts(), []);
});

test('boutons : taille, écart, tout tient à l’écran, dans les 8 formats', { skip }, async () => {
  for (const [w, h] of [[390, 844], [360, 640], [360, 800], [844, 390], [667, 375], [915, 412], [800, 360], [780, 320]]) {
    await ouvre(w, h);
    await page.evaluate(() => { const w0 = __partie(6.5, { doux: true }); __etat().hero.targetId = w0.id; __etat().hero.hp *= 0.5; __avance(0.2); });
    await page.waitForTimeout(400);
    const g = await page.evaluate(() => {
      const r = (s) => [...document.querySelectorAll(s)].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
      return { sorts: r('.sort'), ronds: r('.jeu .rond'), cadres: r('.cadre:not(.ami)'), manches: r('.manche'), echange: r('.echange')[0], attaque: r('.attaque')[0], sac: r('.btn-sac')[0], carte: r('.btn-carte')[0], manger: r('.manger')[0], boussole: r('.boussole')[0], suivi: r('.suivi')[0] || [0, 0, 0, 0], action: r('.action')[0], menu: r('.btn-menu')[0] };
    });
    const nom = `${w}x${h}`;
    for (const [l, t, r, b] of [...g.sorts, ...g.ronds, ...g.cadres, ...g.manches, g.echange, g.attaque, g.action, g.manger]) assert.ok(l >= 0 && t >= 0 && r <= w && b <= h, `${nom} dépasse ${[l, t, r, b]}`);
    assert.equal(g.sorts.length, 6);
    for (const [l, t, r, b] of g.sorts) assert.ok(r - l >= 48 && b - t >= 48, `${nom} sort trop petit ${r - l}`);
    for (let i = 1; i < 6; i++) assert.ok(g.sorts[i][0] - g.sorts[i - 1][2] >= 5.5, `${nom} écart ${g.sorts[i][0] - g.sorts[i - 1][2]}`);
    for (const [l, t, r, b] of g.ronds) assert.ok(r - l >= 44 && b - t >= 44, `${nom} petit bouton`);
    const croise = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    assert.ok(!croise(g.cadres[0], g.cadres[1]), `${nom} cadres superposés`);
    assert.equal(g.manches.length, 2);
    for (const m of g.manches) for (const b of [...g.sorts, ...g.ronds, ...g.cadres, g.echange, g.attaque, g.action]) assert.ok(!croise(m, b), `${nom} : un joystick touche ${b}`);
    assert.ok(!croise(g.manches[0], g.manches[1]), `${nom} joysticks superposés`);
    for (const b of [...g.ronds, ...g.cadres]) assert.ok(!croise(g.echange, b), `${nom} bouton de cible sur ${b}`);
    // Attaque : le plus gros bouton, sous le pouce droit (au-dessus de son joystick), et rien dessus
    const [al, at, ar, ab] = g.attaque, larges = [...g.sorts, g.echange, g.action].map((b) => b[2] - b[0]);
    assert.ok(ar - al >= 68 && ar - al > Math.max(...larges), `${nom} Attaque : ${ar - al}`);
    assert.ok(al > w / 2 && w - ar < 20 && ab <= g.manches[1][1] && g.manches[1][1] - ab < 40, `${nom} Attaque loin du pouce`);
    for (const b of [...g.sorts, ...g.ronds, ...g.cadres, g.echange, g.action]) assert.ok(!croise(g.attaque, b), `${nom} Attaque sous ${b}`);
    for (const b of [...g.sorts, ...g.ronds, ...g.cadres, g.echange]) assert.ok(!croise(g.action, b), `${nom} Parler sous ${b}`);
    // le sac et la carte : à côté du menu, rien ne les touche
    for (const [i, b] of [g.sac, g.carte].entries()) for (const c of [g.menu, [g.carte, g.sac][i], g.boussole, ...g.cadres, g.echange, g.attaque, g.action, ...g.manches]) assert.ok(!croise(b, c), `${nom} : ${i ? 'la carte' : 'le sac'} ${b} sur ${c}`);
    // Manger : près du pouce gauche, ni sur le joystick, ni sur les sorts, ni sur les quêtes suivies
    for (const b of [...g.sorts, ...g.ronds, ...g.cadres, ...g.manches, g.echange, g.attaque, g.action, g.suivi]) assert.ok(!croise(g.manger, b), `${nom} : Manger ${g.manger} sur ${b}`);
    assert.ok(g.manger[2] - g.manger[0] >= 56 && Math.min(Math.abs(g.manger[1] - g.manches[0][1]), Math.abs(g.manger[3] - g.manches[0][1])) < 90, `${nom} Manger loin du pouce`);
    // un ami choisi : son cadre prend la place, tient à l'écran, et assez haut pour le doigt
    const ami = await page.evaluate(async () => {
      const s = __etat(), p = s.pnj.find((q) => q.id === 'brune'); Object.assign(s.hero, { targetId: null, amiId: 'brune', x: p.x + 1.5, z: p.z }); __avance(0.05);
      await Promise.all(document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})));
      const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
      return { cadre: r(document.querySelector('.ami')), bouton: r(document.querySelector('.ami-parle')), croix: r(document.querySelector('.ami .lacher')), portee: document.querySelector('.ami .portee').textContent, ennemi: getComputedStyle(document.querySelector('.cible:not(.ami)')).visibility };
    });
    for (const q of [ami.cadre, ami.bouton, ami.croix]) { assert.ok(q[0] >= 0 && q[1] >= 0 && q[2] <= w && q[3] <= h, `${nom} l’ami dépasse ${q}`); for (const b of [g.cadres[0], g.attaque, g.echange, g.action, g.sac, g.carte]) assert.ok(!croise(q, b), `${nom} l’ami ${q} sur ${b}`); }
    assert.ok(ami.bouton[3] - ami.bouton[1] >= 44 && !croise(ami.bouton, ami.croix), `${nom} toucher l’ami`);
    assert.deepEqual([ami.portee, ami.ennemi], ['Parle-lui', 'hidden']);
    near(g.manches[0][0], w - g.manches[1][2], 1, `${nom} symétriques`);
    // le soldat, autour du centre, reste dégagé
    const soldat = [w / 2 - 45, h * 0.3, w / 2 + 45, h * 0.66];
    for (const b of [...g.sorts, ...g.cadres, ...g.ronds, g.echange, g.attaque, g.manger, ...g.manches]) assert.ok(!croise(b, soldat), `${nom} cache le soldat ${b}`);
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
  assert.deepEqual([s.ecran, s.move.y > 0.8], ['jeu', true], 'le tiroir se déplie sans rien arrêter');
  await touche('.tiroir [data-id="pause"]');
  s = await lis();
  assert.deepEqual([s.ecran, s.move.y], ['menu', 0]);
  await leve(1);
  await touche('.petit:last-child');
  assert.equal((await lis()).ecran, 'menu', 'un seul toucher ne recommence pas');
  await touche('.petit:last-child');
  assert.equal((await lis()).ecran, 'jeu');
  await page.evaluate(() => { __partie(12); const h = __etat().hero; h.hp = 0; h.alive = false; __avance(1.5); });
  assert.equal((await lis()).ecran, 'mort');
  await pose(9, ...(await centre('.mort .gros'))); await leve(9);
  assert.equal((await lis()).ecran, 'mort', 'à peine ouvert, il n’écoute pas : un dernier coup donné ne relève personne');
  await page.waitForTimeout(300);                              // il écoute au bout de 600 ms (voir veille dans ui/fantomes.js)
  await touche('.mort .gros');
  s = await lis();
  assert.equal(s.ecran, 'jeu');
  assert.ok(await page.evaluate(() => __etat().hero.alive));
});

test('clavier : ZQSD pour bouger, flèches pour regarder, 1 à 6, Tab, Échap, Entrée, J M T', { skip }, async () => {
  await page.keyboard.down('KeyW'); await page.keyboard.down('KeyD'); await page.keyboard.down('ArrowLeft');
  let s = await lis();
  assert.ok(s.move.x > 0.7 && s.move.y > 0.7 && Math.hypot(s.move.x, s.move.y) < 1.001);
  assert.deepEqual([s.look.x, Math.abs(s.look.y)], [-1, 0]);
  await page.keyboard.up('ArrowLeft');
  assert.deepEqual([(await lis()).look.x, (await lis()).move.x > 0.7], [0, true]);
  await page.keyboard.up('KeyW'); await page.keyboard.up('KeyD');
  await page.keyboard.press('Digit2'); await page.keyboard.press('Tab'); await page.keyboard.press('Escape');
  s = await lis();
  assert.deepEqual([s.move.x, s.move.y, s.ecran], [0, 0, 'menu']);
  assert.deepEqual(s.journal.filter((e) => e.t !== 'ecran'), [{ t: 'sort', id: 'bouclier', ok: true }, { t: 'suivant' }]);
  await page.waitForTimeout(450);
  await page.keyboard.press('Enter');
  assert.equal((await lis()).ecran, 'jeu');
  await page.keyboard.press('m');
  assert.equal((await lis()).ecran, 'carnet');
  await page.keyboard.press('m');
  assert.equal((await lis()).ecran, 'jeu', 'la même touche ouvre et referme');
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

test('Manger, le sac et la carte : au doigt, sans lâcher ce qu’on faisait', { skip }, async () => {
  await ouvre(390, 844);
  const appuie = async (sel) => { await pose(9, ...(await centre(sel))); await leve(9); await page.waitForTimeout(60); };
  const visible = () => page.evaluate(() => getComputedStyle(document.querySelector('.manger')).visibility === 'visible');
  await page.evaluate(() => { __partie(60, { doux: true }); __avance(0.2); }); await page.waitForTimeout(350);
  assert.equal(await visible(), false, 'pleine vie : rien de plus à l’écran');
  await page.evaluate(() => { const h = __etat().hero; h.hp = h.maxHp * 0.4; __avance(0.2); }); await page.waitForTimeout(350);
  assert.equal(await visible(), true);
  await appuie('.manger');
  assert.deepEqual((await lis()).journal.at(-1), { t: 'mange', ok: true });
  await page.evaluate(() => __avance(0.5));
  assert.equal(await page.evaluate(() => document.querySelector('.manger').classList.contains('mange')), true);
  await page.keyboard.press('f'); await page.waitForTimeout(40);
  assert.equal(await page.evaluate(() => __etat().repas), 4, 'appuyer encore ne gâche rien');
  await appuie('.btn-sac'); assert.deepEqual((await lis()).journal.at(-1), { t: 'sac' });
  await appuie('.btn-carte'); await page.waitForTimeout(200); assert.equal((await lis()).ecran, 'carnet');
  assert.deepEqual(erreurs, []);
});
