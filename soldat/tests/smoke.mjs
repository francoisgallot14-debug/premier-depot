// Essai de bout en bout : ouvre dist/petit-soldat.html hors ligne dans Chromium, en portrait puis en paysage, et
// joue avec de VRAIS doigts (événements tactiles du navigateur, plusieurs à la fois). Le rendu logiciel est lent :
// la prise window.__jeu fait avancer le temps par pas fixes, mais toutes les commandes passent par l'écran.
// Échoue à la moindre erreur, requête réseau ou étape manquée. Captures : test-output/smoke/
//   npm run build && npm run smoke            (ou : node tests/smoke.mjs portrait)
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(RACINE, 'dist', 'petit-soldat.html');
const SORTIE = join(RACINE, 'test-output', 'smoke');
if (!existsSync(PAGE)) { console.error('dist/petit-soldat.html est absent : lancer « npm run build » d’abord.'); process.exit(1); }
mkdirSync(SORTIE, { recursive: true });
for (const f of readdirSync(SORTIE)) if (/^(portrait|paysage)-\d\d-.*\.png$/.test(f) && (!process.argv[2] || f.startsWith(process.argv[2]))) rmSync(join(SORTIE, f));   // ses propres captures d'avant
const req = createRequire(import.meta.url);
let pw;
try { pw = req('playwright'); } catch { pw = createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); }

const ECRANS = { portrait: { width: 390, height: 844 }, paysage: { width: 844, height: 390 } };

async function ouvre(browser, viewport, erreurs, init) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true });
  await context.setOffline(true);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.on('console', (m) => { if (!/GPU stall|GL Driver Message/.test(m.text()) && ['error', 'warning'].includes(m.type())) erreurs.push(`console : ${m.text()}`); });
  page.on('pageerror', (e) => erreurs.push(`exception : ${e.stack || e.message}`));
  page.on('dialog', async (d) => { erreurs.push(`fenêtre du navigateur interdite : ${d.message()}`); await d.dismiss(); });
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) erreurs.push(`requête réseau : ${r.url()}`); });
  await page.goto(pathToFileURL(PAGE).href);
  return { context, page };
}

async function scenario(browser, nom) {
  const erreurs = [];
  const { context, page } = await ouvre(browser, ECRANS[nom], erreurs);
  const cdp = await context.newCDPSession(page);
  let num = 0;
  const capture = (n) => page.screenshot({ path: join(SORTIE, `${nom}-${String(++num).padStart(2, '0')}-${n}.png`) });
  const dit = (t) => console.log(`  ${nom} · ${t}`);

  // ───── les doigts ─────
  const doigts = new Map();
  const points = () => [...doigts].map(([id, [x, y]]) => ({ id, x, y }));
  const pose = (id, x, y) => { doigts.set(id, [x, y]); return cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points() }); };
  const glisse = async (id, x, y, pas = 4) => {
    const [x0, y0] = doigts.get(id);
    for (let i = 1; i <= pas; i++) { doigts.set(id, [x0 + ((x - x0) * i) / pas, y0 + ((y - y0) * i) / pas]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points() }); }
  };
  const leve = async (id) => { const [x, y] = doigts.get(id); doigts.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id, x, y }] }); };
  const touche = async (x, y, id = 9) => { await pose(id, x, y); await leve(id); };
  const centre = (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const toucheEl = async (sel) => touche(...await centre(sel));
  const sort = (id) => toucheEl(`.sort[data-sort="${id}"]`);

  // ───── le temps ─────
  /** Avance de s secondes ; note les événements et ce qu'on a vu passer. Dessine seulement la dernière image. */
  const avance = (s, dt = 1 / 60) => page.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) __jeu.step(dt, i === n - 1); return __lis(); }, [Math.max(1, Math.round(s / dt)), dt]);
  /** Avance jusqu'à ce que `cond(__jeu.state, __vus)` soit vrai. */
  const jusque = async (cond, max, quoi) => {
    const ok = await page.evaluate(([src, n]) => { const f = eval(`(${src})`); for (let i = 0; i < n; i++) { __jeu.step(1 / 60, false); if (f(__jeu.state, __vus)) { __jeu.step(1 / 60, true); return true; } } __jeu.step(1 / 60, true); return false; }, [cond.toString(), Math.round(max * 60)]);
    assert.ok(ok, `${quoi} : rien après ${max} s de jeu — ${JSON.stringify(await page.evaluate(() => __lis()))}`);
  };
  const compte = (type) => page.evaluate((t) => __vus.filter((e) => e.type === t).length, type);
  const vide = () => page.evaluate(() => { __vus.length = 0; });

  // ───── titre ─────
  await page.waitForFunction(() => window.__jeu?.pret, null, { timeout: 60000 });
  await page.evaluate(() => {
    __jeu.auto = false;
    // tous les événements du jeu passent par les effets : on les note au passage
    window.__vus = [];
    const f = __jeu.fx.onEvent;
    __jeu.fx.onEvent = (e, ...a) => { __vus.push({ ...e }); f(e, ...a); };
    window.__lis = () => {
      const { hero: h, wolves, time, kills } = __jeu.state, t = wolves.find((w) => w.id === h.targetId);
      return { time, x: h.x, z: h.z, yaw: h.yaw, dos: Math.abs(Math.atan2(Math.sin(__jeu.cam.yaw - h.yaw), Math.cos(__jeu.cam.yaw - h.yaw))), hp: h.hp, alive: h.alive, cible: h.targetId, combat: h.inCombat, kills, cam: __jeu.cam.yaw,
        d: t ? Math.hypot(t.x - h.x, t.z - h.z) : null, pvCible: t?.hp, bouclier: h.shield?.amount ?? null, whirl: !!h.whirl, charge: !!h.charge, ecran: __jeu.ui.screen, axes: { ...__jeu.touch.gauche }, vue: { ...__jeu.touch.droite }, haut: __jeu.cam.pitch };
    };
  });
  let e = await avance(1.5);
  assert.equal(e.ecran, 'titre');
  assert.ok(await page.evaluate(() => document.fonts.check('700 20px Grenze') && document.fonts.check('700 14px Inter')), 'polices absentes');
  await page.waitForTimeout(800);
  await capture('titre');
  // le doigt tombe à gauche du centre : au même endroit que le Bouclier, qui apparaît dessous
  const aGauche = async (sel) => { const [x, y] = await centre(sel); await touche(x - 45, y); await page.waitForTimeout(80); };
  await aGauche('.jouer');
  e = await avance(1.8);
  assert.equal(e.ecran, 'jeu', 'le bouton Jouer lance la partie');
  assert.deepEqual([e.bouclier, await compte('shield_start')], [null, 0], '« Jouer » ne lance pas de sort');
  await page.waitForTimeout(700);
  await capture('depart');
  dit('Jouer : ok');

  // ───── marcher et regarder autour en même temps ─────
  const manche = await centre('.manche.gauche'), droit = await centre('.manche.droite');
  await pose(1, ...manche);
  await glisse(1, manche[0], manche[1] - 60);
  const avantMarche = await avance(0.5);
  assert.ok(avantMarche.axes.y > 0.98, `joystick : ${JSON.stringify(avantMarche.axes)}`);
  e = await avance(0.5);
  assert.ok(Math.hypot(e.x, e.z) > 3, `il marche (${e.x.toFixed(1)}, ${e.z.toFixed(1)})`);
  const { width: W, height: H } = ECRANS[nom];
  const cam0 = e.cam;
  await pose(2, W * 0.75, H * 0.25);                       // au-dessus des joysticks
  await glisse(2, W * 0.75 - 70, H * 0.25 + 6);
  const p0 = { x: e.x, z: e.z };
  e = await avance(0.4);
  assert.ok(Math.abs(e.cam - cam0) > 0.25, `la caméra tourne (${(e.cam - cam0).toFixed(2)} rad)`);
  assert.equal(e.yaw, avantMarche.yaw, 'regarder autour ne tourne pas le soldat');
  assert.ok(Math.hypot(e.x - p0.x, e.z - p0.z) > 1.6, 'il marche toujours pendant que la caméra tourne');
  await capture('marche-et-camera');
  assert.ok((await avance(1)).dos > 0.25, 'doigt posé : la caméra ne revient pas');
  await leve(2);
  assert.ok((await avance(1.6)).dos < 0.05, 'doigt levé et il avance : elle revient dans son dos');
  const clairiere = () => page.evaluate(() => { const h = __jeu.state.hero; h.x = 0; h.z = 0; h.vx = h.vz = 0; });   // rien autour de lui
  /** Déplacement entre deux relevés, vu du soldat : [vers sa droite, devant lui]. */
  const pas = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z; return [-Math.cos(a.yaw) * dx + Math.sin(a.yaw) * dz, Math.sin(a.yaw) * dx + Math.cos(a.yaw) * dz]; };
  for (const sens of [1, -1]) {                            // joystick gauche sur le côté : pas de côté, sans se tourner
    await clairiere();
    await glisse(1, manche[0] + 60 * sens, manche[1]);
    await avance(0.3);
    const a = await avance(0.01), b = await avance(0.5), [cote, devant] = pas(a, b);
    assert.ok(cote * sens > 2 && Math.abs(devant) < 0.15 && Math.abs(b.yaw - a.yaw) < 1e-6 && b.dos < 0.02, `pas de côté : ${cote.toFixed(2)} m, ${devant.toFixed(2)} m devant`);
    if (sens > 0) await capture('pas-de-cote');
  }
  await leve(1);
  await avance(0.4);
  await clairiere();
  await pose(2, ...droit);                                 // joystick droit sur le côté : il tourne sur place, et la caméra avec lui
  await glisse(2, droit[0] + 60, droit[1]);
  await avance(0.3);
  const q0 = await avance(0.01), q1 = await avance(0.5);
  assert.ok(q0.yaw - q1.yaw > 1.2 && Math.hypot(q1.x - q0.x, q1.z - q0.z) < 0.1, `il tourne à droite sur place (${(q1.yaw - q0.yaw).toFixed(2)} rad)`);
  assert.ok(q1.dos < 0.35, 'la caméra tourne avec lui');
  await pose(1, ...manche);                                // les deux pouces ensemble : il court de côté en tournant
  await glisse(1, manche[0] + 45, manche[1] - 40);
  const d0 = await avance(0.3), d1 = await avance(0.4);
  assert.ok(Math.hypot(d1.x - d0.x, d1.z - d0.z) > 1.4 && d0.yaw - d1.yaw > 0.9, 'il court et tourne en même temps');
  await capture('deux-joysticks');
  await glisse(2, droit[0], droit[1] - 60);                // vers le haut : on lève les yeux, sans tourner
  const h0 = await avance(0.15), h1 = await avance(0.3);
  assert.ok(h1.haut < h0.haut - 0.1 && Math.abs(h1.yaw - h0.yaw) < 0.05, `regard levé (${h0.haut.toFixed(2)} → ${h1.haut.toFixed(2)})`);
  await glisse(2, droit[0], droit[1] + 60);
  await avance(0.45);
  await leve(2);
  await clairiere();
  await glisse(1, manche[0], manche[1] + 60);              // en bas : il recule sans se retourner
  await avance(0.3);
  const r0 = await avance(0.01), r1 = await avance(0.5);
  assert.ok((r1.x - r0.x) * Math.sin(r0.yaw) + (r1.z - r0.z) * Math.cos(r0.yaw) < -1.2 && Math.abs(r1.yaw - r0.yaw) < 0.05, `il recule (${JSON.stringify([r0, r1])})`);
  await leve(1);
  e = await avance(0.5);
  assert.deepEqual([e.axes.x, e.axes.y], [0, 0]);
  const arret = await avance(0.3);
  assert.ok(Math.hypot(arret.x - e.x, arret.z - e.z) < 0.05, 'doigt levé : il s’arrête');
  dit('avancer, reculer, pas de côté, tourner, regarder autour à deux doigts : ok');

  // ───── toucher un loup trop loin : cible, garde, mais aucun coup ─────
  await page.evaluate(() => {   // premier loup, au bout du sentier : on se place à 11 m, face à lui
    const { hero: h, wolves } = __jeu.state, w = wolves[0];
    Object.assign(w, { x: w.homeX, z: w.homeZ, mode: 'idle', modeT: 30, hp: w.maxHp, bite: null });   // il a pu nous croiser pendant la marche
    h.targetId = null; h.hp = h.maxHp; h.lastFight = -99;
    h.x = w.x - 1; h.z = w.z - 11; h.yaw = Math.atan2(w.x - h.x, w.z - h.z); h.vx = h.vz = 0;
    __jeu.cam.snap(__jeu.state);
  });
  await avance(0.6);
  /** Où est ce loup à l'écran (milieu du corps) ? */
  const ecranLoup = (id) => page.evaluate((id) => {
    const w = __jeu.state.wolves.find((l) => l.id === id), v = __jeu.stage.camera.position.clone().set(w.x, __jeu.state.map.height(w.x, w.z) + 0.55, w.z).project(__jeu.stage.camera);
    return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
  }, id);
  const loup = await ecranLoup(1);
  await vide();
  await touche(loup[0] + 9, loup[1] - 7);                  // un doigt n'est jamais précis
  e = await avance(2);
  assert.equal(e.cible, 1, 'toucher le loup le prend pour cible');
  assert.ok(e.d > 7.5, `encore loin (${e.d.toFixed(1)} m)`);
  assert.equal(await compte('swing'), 0, 'hors de portée : aucun coup');
  assert.equal(e.pvCible, await page.evaluate(() => __jeu.state.wolves[0].maxHp));
  await page.waitForTimeout(400);
  await capture('cible-trop-loin');
  dit('loup touché, trop loin, aucun coup : ok');

  // ───── un sort refusé explique pourquoi ─────
  await sort('entaille');
  await avance(0.1);
  assert.equal(await page.evaluate(() => document.querySelector('.raison').textContent), 'Trop loin');
  await page.waitForTimeout(250);
  await capture('sort-refuse');
  assert.equal(await compte('swing'), 0);

  // ───── Charge ─────
  await vide();
  await sort('charge');
  e = await avance(0.12);
  assert.ok(e.charge, 'la Charge part');
  await avance(0.12);
  await capture('charge');
  await jusque((s) => !s.hero.charge, 2, 'arrivée de la Charge');
  e = await avance(0.05);
  assert.ok(e.d < 2.7, `au contact (${e.d.toFixed(2)} m)`);
  await capture('charge-arrivee');
  // ───── attaque automatique ─────
  await jusque((s, v) => v.some((x) => x.type === 'hit' && x.source === 'auto'), 1.5, 'premier coup automatique');
  await capture('coup');
  await page.evaluate(() => { __jeu.state.hero.hp = 160; });
  await jusque((s, v) => v.filter((x) => x.type === 'swing' && x.kind === 'auto').length >= 3, 5, 'trois coups automatiques sans rien toucher');
  dit('Charge et attaque automatique : ok');

  // ───── dos au loup : il ne frappe pas, et le jeu le dit ─────
  await page.evaluate(() => { const s = __jeu.state; s.wolves[0].hp = s.wolves[0].maxHp; s.hero.hp = 160; s.hero.yaw += Math.PI; s.hero.rappelT = -99; });
  await avance(0.7);
  await vide();
  await jusque((s, v) => v.some((x) => x.type === 'pas_en_face'), 3, 'prévenu qu’il ne lui fait pas face');
  assert.equal(await page.evaluate(() => document.querySelector('.raison').textContent), 'Tu ne lui fais pas face');
  await page.waitForTimeout(300);
  await capture('pas-en-face');
  assert.equal(await compte('swing'), 0, 'dos tourné : aucun coup');
  // ───── Bolas en fuyant, dos au loup ─────
  await sort('bolas');
  await jusque((s, v) => v.some((x) => x.type === 'bolas_throw'), 1, 'les bolas partent');
  await jusque((s, v) => v.some((x) => x.type === 'slow_start'), 1, 'le loup est ralenti');
  await pose(1, ...manche);
  await glisse(1, manche[0], manche[1] - 60);
  await avance(1);
  await pose(2, W * 0.8, H * 0.25);
  await glisse(2, W * 0.8 - Math.min(W * 0.75, 540), H * 0.25, 8);   // regarder derrière lui en courant
  e = await avance(1);
  assert.ok(e.dos > 1.4 && e.d > 6, `il s'éloigne en regardant derrière (${e.d.toFixed(1)} m, ${e.dos.toFixed(1)} rad)`);
  await page.waitForTimeout(200);
  await capture('bolas-et-fuite');
  await leve(2); await leve(1);
  dit('dos au loup, Bolas, fuite en regardant derrière : ok');
  await page.evaluate(() => {
    const { hero: h, wolves } = __jeu.state, w = wolves[0];
    Object.assign(w, { x: h.x + 1.8, z: h.z, homeX: h.x, homeZ: h.z, mode: 'chase', slow: null }); h.yaw = Math.PI / 2; h.targetId = 1; h.hp = 160;
    __jeu.cam.snap(__jeu.state);
  });
  await avance(0.5);

  // ───── Entaille ─────
  await page.evaluate(() => { const w = __jeu.state.wolves[0]; w.hp = w.maxHp; __jeu.state.hero.hp = 160; });
  await vide();
  await sort('entaille');
  await jusque((s, v) => v.some((x) => x.type === 'bleed_start'), 1, 'la cible saigne');
  await avance(0.03);
  await capture('entaille');
  await jusque((s, v) => v.filter((x) => x.type === 'hit' && x.source === 'saignement').length >= 2, 3, 'dégâts de saignement');
  assert.ok(await page.evaluate(() => document.querySelector('.cible').classList.contains('saigne-on')), 'le saignement est affiché');
  await capture('saignement');
  dit('Entaille et saignement : ok');

  // ───── Bouclier ─────
  await page.evaluate(() => { const s = __jeu.state; s.wolves[0].hp = s.wolves[0].maxHp; s.hero.hp = 120; });
  await vide();
  await sort('bouclier');
  await jusque((s, v) => v.some((x) => x.type === 'absorb'), 4, 'le Bouclier encaisse');
  e = await avance(0.05);
  assert.equal(e.hp, 120, 'les PV n’ont pas bougé');
  assert.ok(e.bouclier > 0 && e.bouclier < 70, `bouclier entamé (${e.bouclier})`);
  await capture('bouclier');
  dit('Bouclier : ok');

  // ───── Tourbillon en marchant, trois doigts ─────
  await vide();
  await page.evaluate(() => { const w = __jeu.state.wolves[0]; w.hp = w.maxHp; });
  await pose(1, ...manche);
  await glisse(1, manche[0] + 40, manche[1] - 40);
  await sort('tourbillon');
  const w0 = await avance(0.2);
  assert.ok(w0.whirl, 'le Tourbillon tourne');
  await pose(2, ...droit);
  await glisse(2, droit[0] - 30, droit[1]);
  e = await avance(0.8);
  assert.ok(Math.hypot(e.x - w0.x, e.z - w0.z) > 2, `il bouge en tournant (${Math.hypot(e.x - w0.x, e.z - w0.z).toFixed(1)} m)`);
  await capture('tourbillon');
  await leve(2);
  await leve(1);
  await jusque((s) => !s.hero.whirl, 3, 'fin du Tourbillon');
  assert.equal(await compte('whirl_tick'), 6, 'six coups en 3 s');
  dit('Tourbillon en marchant : ok');

  // ───── trois loups, puis victoire ─────
  await page.evaluate(() => {
    const s = __jeu.state, h = s.hero;
    h.shield = null; h.hp = h.maxHp; h.cds.tourbillon = h.cds.bouclier = h.cds.charge = 0;
    const p = s.wolves.filter((w) => w.homeX === 15);
    p.forEach((w, i) => { const a = h.yaw + (i - 1) * 0.6; Object.assign(w, { x: h.x + Math.sin(a) * 6, z: h.z + Math.cos(a) * 6, homeX: h.x, homeZ: h.z, mode: 'chase', hp: w.maxHp, bite: null }); });
  });
  await avance(1.6);
  await capture('trois-loups');
  const cibles = new Set();
  for (let i = 0; i < 3; i++) { await toucheEl('.echange'); cibles.add((await avance(0.05)).cible); }
  assert.ok(cibles.size >= 2, `le bouton change de cible (${[...cibles]})`);
  const mesure = await page.evaluate(() => { const r = __jeu.stage.renderer.info.render; return [r.calls, r.triangles]; });
  assert.ok(mesure[0] <= 120 && mesure[1] <= 220000, `trop lourd : ${mesure[0]} appels, ${mesure[1]} triangles`);
  await page.evaluate(() => { for (const w of __jeu.state.wolves) if (w.mode === 'chase') w.hp = Math.min(w.hp, 30); });
  await vide();
  const kills = (await avance(0.02)).kills;
  await sort('tourbillon');
  await jusque((s, v) => v.some((x) => x.type === 'wolf_death'), 3, 'un loup meurt');
  await avance(0.12);
  await capture('victoire');
  await jusque((s) => !s.wolves.some((w) => w.mode === 'chase'), 14, 'tous les loups sont vaincus');
  assert.ok((await avance(0.02)).kills > kills);
  await avance(1);
  await capture('apres-combat');
  dit(`victoire (${mesure[0]} appels, ${mesure[1]} triangles contre trois loups) : ok`);

  // ───── menu ─────
  await toucheEl('.btn-menu');
  e = await avance(0.5);
  assert.equal(e.ecran, 'menu');
  const fige = e.time;
  assert.equal((await avance(0.5)).time, fige, 'le jeu est en pause');
  await page.waitForTimeout(1200);
  await capture('menu');
  const boutons = await page.$$('.choix button');
  for (const [i, q] of [[1, 'economie'], [2, 'belle'], [0, 'auto']]) {
    const b = await boutons[i].boundingBox();
    await touche(b.x + b.width / 2, b.y + b.height / 2);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('petit-soldat.options.v1')).qualite), q);
    await page.evaluate(() => __jeu.step(1 / 60));
    if (q === 'economie') assert.equal(await page.evaluate(() => __jeu.stage.quality), 'economie');
  }
  await toucheEl('.menu .gros');
  assert.equal((await avance(0.1)).ecran, 'jeu');
  await page.waitForTimeout(400);
  dit('menu, qualité mémorisée, reprise : ok');

  // ───── le téléphone tourne pendant qu'on marche ─────
  await pose(1, ...manche);
  await glisse(1, manche[0], manche[1] - 50);
  await avance(0.2);
  await page.setViewportSize({ width: H, height: W });
  await page.waitForTimeout(300);
  e = await avance(0.3);
  assert.deepEqual([e.axes.x, e.axes.y], [0, 0], 'le joystick est relâché');
  doigts.clear();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  const m2 = await centre('.manche.gauche');
  await pose(1, ...m2);
  await glisse(1, m2[0], m2[1] - 50);
  e = await avance(0.4);
  assert.ok(e.axes.y > 0.8, 'le joystick marche dans l’autre sens');
  const forme = await page.evaluate(() => { const c = document.getElementById('c'); return [c.width / c.height, innerWidth / innerHeight, __jeu.stage.camera.aspect]; });
  assert.ok(Math.abs(forme[0] - forme[1]) < 0.01 && Math.abs(forme[2] - forme[1]) < 0.01, `image déformée : ${forme}`);
  await capture('rotation');
  await leve(1);
  await page.setViewportSize({ width: W, height: H });
  await page.waitForTimeout(300);
  await avance(0.2);
  dit('rotation du téléphone : ok');

  // ───── mort et Se relever ─────
  await page.evaluate(() => {
    const s = __jeu.state, h = s.hero, w = s.wolves.find((l) => l.mode !== 'dead');
    Object.assign(w, { x: h.x + Math.sin(h.yaw) * 1.8, z: h.z + Math.cos(h.yaw) * 1.8, homeX: h.x, homeZ: h.z, mode: 'chase', biteCd: 0, hp: w.maxHp });
    h.hp = 5; h.shield = null; h.cds.bouclier = 0;
  });
  await jusque((s) => !s.hero.alive, 6, 'le soldat tombe');
  await avance(0.5);
  await capture('mort');
  await jusque(() => __jeu.ui.screen === 'mort', 3, 'écran de mort');
  await avance(0.6);
  await page.waitForTimeout(1000);
  await capture('ecran-mort');
  await vide();
  await aGauche('.mort .gros');
  e = await avance(0.1);
  assert.deepEqual([e.ecran, e.alive, e.hp], ['jeu', true, 160]);
  assert.deepEqual([e.bouclier, await compte('shield_start')], [null, 0], '« Se relever » ne lance pas de sort');
  assert.ok(Math.hypot(e.x, e.z) < 1, 'de retour dans la clairière');
  await avance(0.9);
  await page.waitForTimeout(900);
  await capture('releve');
  await pose(1, ...manche); await glisse(1, manche[0], manche[1] - 60);
  e = await avance(0.8);
  assert.ok(Math.hypot(e.x, e.z) > 2.5, 'il remarche');
  await leve(1);
  dit('mort et Se relever : ok');

  // ───── recommencer (demande une confirmation) ─────
  await toucheEl('.btn-menu');
  await page.waitForTimeout(100);
  await toucheEl('.rangee .petit:last-child');
  assert.equal(await page.evaluate(() => __jeu.ui.screen), 'menu', 'le premier toucher demande confirmation');
  await toucheEl('.rangee .petit:last-child');
  e = await avance(0.05);
  assert.deepEqual([e.ecran, e.hp, e.kills, Math.round(e.x), Math.round(e.z)], ['jeu', 160, 0, 0, 0]);
  await avance(0.5);
  await page.waitForTimeout(900);
  await capture('recommence');
  dit('Recommencer : ok');

  // ───── la vraie boucle tourne aussi toute seule ─────
  const t0 = (await avance(0.02)).time;
  await page.evaluate(() => { __jeu.auto = true; });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { __jeu.auto = false; });
  assert.ok((await page.evaluate(() => __jeu.state.time)) > t0 + 0.2, 'la boucle du jeu avance');

  // ───── image perdue puis rendue par le téléphone ─────
  await page.evaluate(() => { const gl = __jeu.stage.renderer.getContext(); window.__perte = gl.getExtension('WEBGL_lose_context'); __perte.loseContext(); });
  await page.waitForFunction(() => !document.querySelector('.panne').hidden);
  await page.waitForTimeout(100);
  await capture('image-perdue');
  await page.evaluate(() => __perte.restoreContext());
  await page.waitForFunction(() => document.querySelector('.panne').hidden, null, { timeout: 10000 });
  const attendu = erreurs.filter((x) => /Context Lost|Context Restored|CONTEXT_LOST/i.test(x));
  for (const x of attendu) erreurs.splice(erreurs.indexOf(x), 1);
  await toucheEl('.menu .gros');
  await avance(0.3);
  await page.waitForTimeout(400);
  await capture('image-revenue');
  dit('image perdue puis revenue : ok');

  await context.close();
  assert.deepEqual(erreurs, [], 'aucune erreur ni requête');
}

/** Sans WebGL : un message clair, pas d'écran noir. Sans stockage : le jeu démarre quand même. */
async function cas(browser) {
  const erreurs = [];
  let { context, page } = await ouvre(browser, ECRANS.portrait, erreurs, () => {
    const f = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : f.call(this, t, ...a); };
  });
  await page.waitForFunction(() => { const p = document.querySelector('.panne'); return p && !p.hidden && /WebGL/.test(p.textContent); }, null, { timeout: 15000 });
  await page.screenshot({ path: join(SORTIE, 'sans-webgl.png') });
  assert.deepEqual(erreurs.filter((e) => !/WebGL/.test(e)), []);
  await context.close();

  const err2 = [];
  ({ context, page } = await ouvre(browser, ECRANS.portrait, err2, () => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refusé', 'SecurityError'); } });
  }));
  await page.waitForFunction(() => window.__jeu?.pret, null, { timeout: 60000 });
  await context.close();
  assert.deepEqual(err2, []);
  console.log('  sans WebGL (message) et sans stockage : ok');
}

const choix = process.argv[2];
const browser = await pw.chromium.launch();
let echecs = 0;
for (const nom of Object.keys(ECRANS)) {
  if (choix && choix !== nom) continue;
  const t = Date.now();
  try { await scenario(browser, nom); console.log(`OK    ${nom} (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { echecs++; console.error(`ÉCHEC ${nom} : ${e.stack || e.message}`); }
}
if (!choix || choix === 'cas') try { await cas(browser); } catch (e) { echecs++; console.error(`ÉCHEC cas particuliers : ${e.stack || e.message}`); }
await browser.close();
console.log(echecs ? `${echecs} échec(s)` : `Tout est bon. Captures dans ${SORTIE}`);
process.exit(echecs ? 1 : 0);
