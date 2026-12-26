// Les outils des essais : la page hors ligne, les doigts, le temps, les captures. Le rendu logiciel est lent :
// window.__jeu fait avancer le temps par pas fixes, mais toutes les commandes passent par l'écran.
import { createRequire } from 'node:module';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// PAGE_JEU, SORTIE_ESSAIS : pour essayer une autre page que le jeu livré (npm run build -- chemin.html)
export const PAGE = process.env.PAGE_JEU || join(RACINE, 'dist', 'petit-soldat.html');
export const SORTIE = process.env.SORTIE_ESSAIS || join(RACINE, 'test-output', 'smoke');
/** #verifie : le jeu vérifie alors chaque programme de la carte graphique, et le dit dans la console s'il est faux. */
export const ADRESSE = `${pathToFileURL(PAGE).href}#verifie`;

function navigateur() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch { return createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); }
}

/** Ce que le navigateur dit quand « solidite » lui fait perdre l'image exprès. */
const IMAGE_PERDUE = /CONTEXT_LOST_WEBGL|delete\w*: object does not belong|too many errors, no more/;

/** Joue une partie. Rend true si tout s'est bien passé. */
export async function lance(nom, ecran, joue) {
  for (const f of readdirSync(SORTIE)) if (new RegExp(`^${nom}-\\d\\d-.*\\.png$`).test(f)) rmSync(join(SORTIE, f));      // ses propres captures d'avant
  const nav = await navigateur().chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  const erreurs = [], t0 = Date.now();
  const o = await ouvre(nav, nom, ecran, erreurs);
  let ok = true;
  try { await joue(o); assert.deepEqual(erreurs, [], 'aucune erreur, aucune requête réseau'); } catch (e) {
    ok = false;
    console.error(`  ${nom} · ÉCHEC : ${e.stack || e}\n${erreurs.join('\n')}`);
    await o.capture('echec').catch(() => {});
  }
  await nav.close();
  console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${nom} (${Math.round((Date.now() - t0) / 1000)} s)`);
  return ok;
}

async function ouvre(nav, nom, ecran, erreurs) {
  const context = await nav.newContext({ viewport: ecran, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true });
  await context.setOffline(true);
  const page = await context.newPage();
  // le rendu logiciel n'a pas la compilation en parallèle : three.js le dit, ce n'est pas une erreur du jeu
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message|KHR_parallel_shader_compile/.test(m.text()) && !(nom === 'solidite' && IMAGE_PERDUE.test(m.text()))) erreurs.push(`console : ${m.text()}`); });
  page.on('pageerror', (e) => erreurs.push(`exception : ${e.stack || e.message}`));
  page.on('dialog', async (d) => { erreurs.push(`fenêtre du navigateur interdite : ${d.message()}`); await d.dismiss(); });
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) erreurs.push(`requête réseau : ${r.url()}`); });
  const cdp = await context.newCDPSession(page), vide = join(SORTIE, 'vide.html');
  writeFileSync(vide, '<!doctype html><title>vide</title>');
  let num = 0;

  // ───── les doigts ─────
  const doigts = new Map(), points = () => [...doigts].map(([id, [x, y]]) => ({ id, x, y }));
  const envoie = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const pose = (id, x, y) => { doigts.set(id, [x, y]); return envoie('touchStart', points()); };
  const glisse = async (id, x, y, pas = 4) => {
    const [x0, y0] = doigts.get(id);
    for (let i = 1; i <= pas; i++) { doigts.set(id, [x0 + ((x - x0) * i) / pas, y0 + ((y - y0) * i) / pas]); await envoie('touchMove', points()); }
  };
  const leve = async (id) => { const [x, y] = doigts.get(id); doigts.delete(id); await envoie('touchEnd', [{ id, x, y }]); };
  /** Un toucher bref : les deux gestes partent ensemble, sinon une machine chargée en fait un appui long. */
  const touche = (x, y, id = 9) => Promise.all([pose(id, x, y), leve(id)]);
  const ev = (f, a) => page.evaluate(f, a);
  const attends = (ms) => page.waitForTimeout(ms);

  // ───── ce qu'on voit ─────
  /** Le premier élément visible de ce genre qui contient ce mot : son milieu, ou null. bouton : il doit aussi répondre au doigt. */
  const cherche = (sel, mot = '', bouton = false) => ev(([sel, mot, bouton]) => {
    for (const e of document.querySelectorAll(sel)) {
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || (bouton && getComputedStyle(e).pointerEvents === 'none') || (mot && !e.textContent.includes(mot) && !(e.getAttribute('aria-label') || '').includes(mot))) continue;
      const x = Math.max(r.left, 0) / 2 + Math.min(r.right, innerWidth) / 2, y = Math.max(r.top, 0) / 2 + Math.min(r.bottom, innerHeight) / 2;
      return [x, y];
    }
    return null;
  }, [sel, mot, bouton]);
  /** Touche un bouton, comme un doigt : il doit être visible, et rien ne doit le couvrir. */
  const appuie = async (sel, mot = '', { x = 0 } = {}) => {
    let c = null;
    for (let i = 0; i < 20 && !(c = await cherche(sel, mot, true)); i++) await attends(100);
    assert.ok(c, `bouton introuvable : ${sel} ${mot}`);
    const dessus = await ev(([x, y, sel]) => { const e = document.elementFromPoint(x, y); return !e ? 'rien' : e.closest(sel) || e.querySelector?.(sel) ? '' : `${e.tagName}.${e.className}`; }, [...c, sel]);
    assert.equal(dessus, '', `${sel} ${mot} : couvert`);
    await touche(c[0] + x, c[1]);
    await attends(60);
  };
  /** Le milieu d'un élément, quand il a fini d'apparaître. */
  const milieu = async (sel) => { let c; for (let i = 0; i < 30 && !(c = await cherche(sel)); i++) await attends(100); assert.ok(c, `introuvable : ${sel}`); return c; };
  const voit = async (sel, mot = '') => !!(await cherche(sel, mot, true));
  const texte = (sel) => ev((s) => document.querySelector(s)?.textContent.trim() ?? null, sel);
  /** Écoute une conversation jusqu'au bout. choix : les mots des boutons qui comptent, dans l'ordre où on les essaie. Une récompense au choix : la première. */
  const converse = async (...choix) => {
    for (let i = 0; i < 40 && await ev(() => __jeu.ui.screen) === 'dialogue'; i++) {
      if (await voit('.dialogue .lot') && !(await voit('.dialogue .lot.choisi'))) { await appuie('.dialogue .lot'); await attends(150); }
      const mots = [...choix, 'Prendre', 'Continuer'], la = await Promise.all(mots.map((m) => voit('.dialogue .papier-btn', m)));
      await appuie('.dialogue .papier-btn', mots[la.indexOf(true)] || '');
      await attends(260); await avance(0.1);
    }
    assert.notEqual(await ev(() => __jeu.ui.screen), 'dialogue', 'la conversation se termine');
  };

  // ───── le temps ─────
  /** Arrête la boucle et note les événements du jeu : à appeler dès que la page est prête (ou relancée). */
  const prends = async () => {
    await page.waitForFunction(() => window.__jeu?.pret, null, { timeout: 60000 });
    await ev(() => {
      __jeu.auto = false;
      window.__vus = [];
      const ui = __jeu.ui, f = ui.onEvent;                 // tous les événements passent par l'interface
      ui.onEvent = (e, ...a) => { __vus.push({ ...e }); f(e, ...a); };
      window.__lis = () => {
        const s = __jeu.state, { hero: h, mobs, time, kills } = s, t = mobs.find((w) => w.id === h.targetId);
        return { time, x: h.x, z: h.z, yaw: h.yaw, dos: Math.abs(Math.atan2(Math.sin(__jeu.cam.yaw - h.yaw), Math.cos(__jeu.cam.yaw - h.yaw))), hp: h.hp, alive: h.alive, cible: h.targetId, ami: h.amiId, attaque: h.attaque, vue: __jeu.cam.vue, combat: h.inCombat, kills,
          cam: __jeu.cam.yaw, haut: __jeu.cam.pitch, d: t ? Math.hypot(t.x - h.x, t.z - h.z) : null, pvCible: t?.hp, bouclier: h.shield?.amount ?? null, whirl: !!h.whirl, charge: !!h.charge, ecran: __jeu.ui.screen, mode: __jeu.mode, axes: { ...__jeu.touch.gauche } };
      };
    });
  };
  /** Avance de s secondes. Dessine seulement la dernière image. */
  const avance = (s, dt = 1 / 60) => ev(([n, dt]) => { for (let i = 0; i < n; i++) __jeu.step(dt, i === n - 1); return __lis(); }, [Math.max(1, Math.round(s / dt)), dt]);
  /** Avance jusqu'à ce que cond(__jeu.state, __vus) soit vrai. */
  const jusque = async (cond, max, quoi) => {
    const ok = await ev(([src, n]) => { const f = eval(`(${src})`); for (let i = 0; i < n; i++) { __jeu.step(1 / 60, false); if (f(__jeu.state, __vus)) { __jeu.step(1 / 60, true); return true; } } return false; }, [cond.toString(), Math.round(max * 60)]);
    assert.ok(ok, `${quoi} : rien après ${max} s de jeu — ${JSON.stringify(await ev(() => __lis()))}`);
  };
  /** Laisse le jeu vivre à son rythme jusqu'à cet écran. */
  const jusquEcran = async (nomEcran, ms = 30000) => {
    await ev(() => { __jeu.auto = true; });
    await page.waitForFunction((n) => __jeu.ui.screen === n && __jeu.mode === 'jeu', nomEcran, { timeout: ms });
    await ev(() => { __jeu.auto = false; });
  };

  return {
    nom, page, context, ecran, debout: ecran.height > ecran.width, W: ecran.width, H: ecran.height, doigts, pose, glisse, leve, touche, appuie, cherche, milieu, voit, texte, converse, ev, attends, avance, jusque, jusquEcran, prends, envoie,
    ouvre: async () => { await page.goto(ADRESSE); await prends(); },
    recharge: async () => { await page.reload(); await prends(); },
    /** Range des parties toutes prêtes avant d'ouvrir le jeu. */
    range: async (parties) => { await page.goto(pathToFileURL(vide).href); await ev((p) => { localStorage.clear(); p.forEach((t, i) => { if (t) localStorage.setItem(`petit-soldat.partie.${i}`, t); }); }, parties); },
    capture: (n) => page.screenshot({ path: join(SORTIE, `${nom}-${String(++num).padStart(2, '0')}-${n}.png`) }),
    dit: (t) => console.log(`  ${nom} · ${t}`),
    compte: (type) => ev((t) => __vus.filter((e) => e.type === t).length, type),
    videVus: () => ev(() => { __vus.length = 0; }),
    /** Pose le personnage devant un point, tourné vers lui, comme s'il venait d'y marcher. */
    devant: async (p, d = 1.8) => {
      await ev(([p, d]) => {
        const s = __jeu.state, h = s.hero, a = p.yaw ?? Math.atan2(-p.x, -p.z);
        Object.assign(h, { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, yaw: a + Math.PI, vx: 0, vz: 0, targetId: null, amiId: null });
        __jeu.cam.snap(s);
      }, [p, d]);
      return avance(0.4);
    },
  };
}
