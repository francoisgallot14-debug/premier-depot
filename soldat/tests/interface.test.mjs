// Les écrans du monde, joués au doigt dans Chromium avec les vraies règles (demo/interface-monde.js).
// Demande Playwright ; sans lui, ces essais sont sautés.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as coeur from '../src/core/index.js';
import { lieuxDits, placeDe } from '../src/ui/carte.js';
import { reprise } from '../src/ui/reprise.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
let pw = null;
try { pw = createRequire(import.meta.url)('playwright'); } catch {
  try { pw = createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); } catch { /* absent */ }
}
const skip = !pw && 'Playwright absent';
let browser, page, url, urlPerso, urlFiche;
const erreurs = [];
/** Tout ce qui se rend avant cette quête. */
const faitesAvant = (id) => coeur.ORDRE_QUETES.slice(0, coeur.ORDRE_QUETES.indexOf(id));

before(async () => {
  if (skip) return;
  const { build } = await import('esbuild');
  const js = await build({ entryPoints: [join(RACINE, 'demo/interface-monde.js')], bundle: true, format: 'iife', write: false, target: 'es2020' });
  const css = readFileSync(join(RACINE, 'src/ui/style.css'), 'utf8').replace(/url\((['"]?)\.\.\/\.\.\/assets/g, `url($1${pathToFileURL(join(RACINE, 'assets'))}`);
  const out = join(RACINE, 'test-output/interface');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, '_monde.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><canvas id="c"></canvas><div id="ui"></div><script>${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  url = pathToFileURL(join(out, '_monde.html')).href;
  // le titre et la création, sans la 3D : on note ce qu'ils demandent
  const perso = await build({ stdin: { resolveDir: RACINE, contents: `
    import { createTitre } from './src/ui/titre.js'; import { createCreation } from './src/ui/creation.js'; import { createTouch } from './src/ui/touch.js'; import { createPause } from './src/ui/menu.js';
    const root = document.getElementById('ui'), rien = () => {};
    createTouch(document.getElementById('c'), {});
    const partie = (id, classe) => ({ id, classe, niveau: 3, zone: 'foret', date: Date.now(), perso: { nom: 'Mahaut' } });
    window.__parties = [partie('p0', 'mage'), partie('p1', 'soldat')]; window.__peint = []; window.__colle = []; window.__perso = [];
    window.__titre = createTitre(root, { parties: () => __parties, abimee: (k) => window.__abimee === k, portrait: () => new Promise((r) => __peint.push(r)), surJoue: rien, surNouveau: rien, surEfface: rien, surCopie: () => 'petit-soldat, toute la partie', surColle: (place, t) => { __colle.push([place, t]); if (!/petit-soldat/.test(t)) return false; __parties = [...__parties, partie('p2', 'rodeur')]; return true; } });
    window.__creation = createCreation(root, { surChange: (p) => __perso.push(p), surFini: rien, surAnnule: rien });
    const ui = Object.assign(document.createElement('div'), { className: 'ui debout', hidden: true }); document.body.append(ui); ui.dataset.ecran = 'menu';
    window.__pause = createPause({ onReprend: rien, onCopie: () => 'petit-soldat, la partie en cours' }); ui.append(__pause.e); window.__menu = ui;` }, bundle: true, format: 'iife', write: false, target: 'es2020' });
  const cssPerso = css + readFileSync(join(RACINE, 'src/ui/personnage.css'), 'utf8').replace(/url\((['"]?)\.\.\/\.\.\/assets/g, `url($1${pathToFileURL(join(RACINE, 'assets'))}`);
  writeFileSync(join(out, '_perso.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${cssPerso}</style><canvas id="c"></canvas><div id="ui"></div><script>${perso.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  urlPerso = pathToFileURL(join(out, '_perso.html')).href;
  // la fiche du personnage, sur une vraie partie
  const fiche = await build({ stdin: { resolveDir: RACINE, contents: `
    import { createFiche } from './src/ui/fiche.js'; import * as R from './src/core/index.js';
    const s = R.createGame({ seed: 3, classe: 'soldat', niveau: 8, talents: { main_ferme: 2, cuir_tanne: 2 } }); s.mobs = [];
    for (const [base, score] of [['epee_guet', 46], ['cotte_mailles', 57], ['casque_cuir', 17]]) s.sac.push(R.nouvelObjet(s, base, score, 'rare'));
    for (const emplacement of ['arme', 'torse', 'tete']) { const o = R.nouvelObjet(s, { arme: 'epee_chasse', torse: 'plastron_cuir', tete: 'coiffe_mailles' }[emplacement], 30); s.sac.push(o); R.equiper(s, o.uid); }
    s.sac = s.sac.filter((o) => o.rarete === 'rare');
    window.__s = s;
    window.__fiche = createFiche(document.getElementById('ui'), { lis: () => ({ perso: s.perso, classe: 'soldat', niveau: 8, ...window.__plus, equipement: s.equipement, sac: s.sac, score: R.scoreGlobal(s.equipement) }), image: async () => '',
      surEquipe: (u) => R.equiper(s, u), surRetire: (e) => R.retirer(s, e), surJette: (u) => R.jeter(s, u), surFerme() {}, surApparence() {} });
    window.__shots = 1; __fiche.ouvre();` }, bundle: true, format: 'iife', write: false, target: 'es2020' });
  writeFileSync(join(out, '_fiche.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${cssPerso}</style><canvas id="c"></canvas><div id="ui"></div><script>${fiche.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  urlFiche = pathToFileURL(join(out, '_fiche.html')).href;
  browser = await pw.chromium.launch();
});
after(async () => { await browser?.close(); });

async function ouvre(width, height, adresse = url) {
  await page?.context().close();
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
  page = await ctx.newPage();
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(adresse);
  await page.waitForFunction(() => window.__shots || window.__creation);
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
  // la Blême a laissé le sentier du sud, mais la Veilleuse n'est pas rallumée
  await dans((faites) => { __partie({ niveau: 6, spe: 'rempart', quetes: { faites } }); }, faitesAvant('f9')); await va();
  await touche('.action');
  assert.equal(await dans(() => __etat().zone), 'foret');
  assert.ok((await mot('.raison')).length > 8, await mot('.raison'));
  await dans((faites) => { __partie({ niveau: 6, spe: 'rempart', veilleuses: ['foret'], quetes: { faites } }); }, faitesAvant('m1')); await va();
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

test('talents : permis dès que plus rien ne nous poursuit ; un refus s’écrit dans l’écran et garde les points', { skip }, async () => {
  const pris = () => dans(() => Object.values(__etat().hero.talents).reduce((a, b) => a + b, 0));
  // juste après un combat gagné : le jeu nous croit encore au combat quelques secondes, et il est en pause
  await dans(() => { __partie({ niveau: 4, ouvert: true }); for (const m of __etat().mobs) m.mode = 'idle'; __etat().hero.inCombat = true; __ui.openPage('talents'); });
  assert.equal(await mot('.talents-refus'), '');
  await touche('.talent-actions .or'); await touche('.talents-pied .plein');
  assert.equal(await pris(), 1, 'le point est pris');
  // un monstre aux trousses : on dit pourquoi, là où l'on regarde
  await dans(() => { __etat().mobs[0].mode = 'chase'; });
  await touche('.talent-actions .or');
  await page.waitForTimeout(330); await page.locator('.talents-pied .plein').tap({ force: true });       // pâli, il répond quand même
  assert.equal(await pris(), 1);
  assert.match(await mot('.talents-refus'), /monstre te poursuit/);
  assert.equal(await dans(() => { const r = document.querySelector('.talents-refus').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.className; }), 'talents-refus', 'rien ne le couvre');
  // on referme, on s'en débarrasse, on revient : le point attendait
  await touche('.carnet-fermer');
  await dans(() => { __etat().mobs[0].mode = 'dead'; __ui.openPage('talents'); });
  await touche('.talents-pied .plein');
  assert.equal(await pris(), 2);
  assert.deepEqual(erreurs, []);
});

test('les gens et les tableaux se nomment avec leur article', () => {
  const { vaVoir, aQui, quiCest, PNJS } = coeur;
  assert.deepEqual([vaVoir('brune'), vaVoir('brune', 'Retourne'), vaVoir('tancrede'), vaVoir('tableau_foret', 'Retourne'), vaVoir('tableau_marais')],
    ['Va voir la sergente Brune', 'Retourne voir la sergente Brune', 'Va voir Tancrède', 'Retourne au tableau du Guet', 'Va au tableau des Pilotis']);
  assert.deepEqual([aQui('brune'), aQui('tableau_cols'), aQui('eloi')], ['à la sergente Brune', 'au tableau du Relais', 'à Éloi']);
  for (const id in PNJS) { assert.ok(quiCest(id), id); if (PNJS[id].tableau) assert.match(quiCest(id), /^le /, id); }
});

/** Huit quêtes en cours, toutes les autres (ou presque) derrière soi. */
const chargee = () => dans(() => {
  const { ORDRE_QUETES, QUETES, prendQuete } = __coeur, voulues = ['c3', 'c4', 'c5', 'c11', 'c14', 'c10', 'c16', 'kc1'], fermees = new Set(voulues);
  for (let n = 0; n !== fermees.size;) { n = fermees.size; for (const id of ORDRE_QUETES) if (QUETES[id].requiert.some((x) => fermees.has(x))) fermees.add(id); }
  const s = __partie({ niveau: 13, spe: 'rempart', zone: 'cols', veilleuses: ['foret', 'marais'], decouvertes: ['arche_vent'], quetes: { faites: ORDRE_QUETES.filter((id) => !fermees.has(id)) } });
  for (const id of voulues) prendQuete(s, id);
  __avance(0.3);
  return [Object.keys(s.quetes.encours).length, s.quetes.faites.length];
});

test('huit quêtes en cours, des dizaines de faites : le journal et la carte restent clairs', { skip }, async () => {
  const [n, faites] = await chargee();
  assert.equal(n, 8);
  assert.ok(faites >= 25, `${faites} faites`);
  await dans(() => __ui.openPage('journal'));
  const l = await dans(() => ({ lignes: [...document.querySelectorAll('.journal-quete')].map((b) => [b.dataset.id, b.querySelector('.conseil').dataset.ecart, b.querySelector('.conseil').textContent]), compte: [...document.querySelectorAll('.journal .bascule small')].map((x) => x.textContent) }));
  assert.equal(l.lignes.length, 8);
  assert.deepEqual(l.compte.slice(0, 2), ['8', String(faites)]);
  for (const [id, ecart, dit] of l.lignes) assert.ok(dit.endsWith(String(coeur.QUETES[id].niveau)) && ecart === coeur.couleurNiveau({ hero: { niveau: 13 } }, { niveau: coeur.QUETES[id].niveau }), `${id} ${ecart} ${dit}`);
  // un papier du tableau a déjà ses guillemets ; une parole en reçoit, une seule fois
  const paroles = await dans(() => [...document.querySelectorAll('.journal-quete')].map((x) => x.dataset.id).map((id) => { const b = document.querySelector(`.journal-quete[data-id="${id}"]`); if (!b.classList.contains('choisie')) b.click(); return document.querySelector('.journal-fiche .dit').textContent; }));
  for (const p of paroles) { assert.match(p, /^«\u00a0?[^«]/, p); assert.doesNotMatch(p, /«\s*«|»\s*»/, p); assert.equal(p.split('«').length, p.split('»').length, p); }
  // la dernière n'est pas parmi les trois suivies : la carte la montre quand même, en premier
  const derniere = await dans(() => document.querySelector('.journal-quete.choisie').dataset.id);
  await dans(() => { document.querySelector('.journal-actions').scrollIntoView({ block: 'center' }); });
  await touche('.journal-actions .papier-btn:nth-child(2)');
  assert.equal(await mot('.carte-legende li.vue strong'), coeur.QUETES[derniere].titre);
  assert.equal(await dans(() => document.querySelectorAll('.carte-legende li:not(.autres)').length), 3);
  assert.match(await mot('.carte-legende .autres'), /5 autres quêtes/);
  assert.ok(await dans(() => document.querySelector('.point-but.premier')), 'son épingle est posée');
  const bs = await dans(() => [...document.querySelectorAll('.point-but b')].map((b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  for (const [i, a] of bs.entries()) for (const b of bs.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 15, 'deux épingles l’une sur l’autre');
  // les faites, rangées par région
  await dans(() => { __ui.openPage('journal'); document.querySelectorAll('.journal .bascule button')[1].click(); });
  assert.deepEqual(await dans(() => [document.querySelectorAll('.journal-quete').length, document.querySelectorAll('.journal-region').length]), [faites, 3]);
  assert.deepEqual(erreurs, []);
});

test('la carte nomme les lieux dont une quête acceptée a parlé, pas les autres', () => {
  const dits = (zone, encours, faites = []) => [...lieuxDits(coeur, { quetes: { encours: Object.fromEntries(encours.map((id) => [id, {}])), faites } }, coeur.ZONES[zone])];
  assert.deepEqual(dits('foret', []), []);
  assert.ok(dits('foret', ['f4']).includes('reserve'));
  assert.ok(dits('marais', [], ['m5']).includes('cimetiere'), 'une quête faite ne s’oublie pas');
  assert.deepEqual(dits('cols', ['f4']), []);
});

const HISTOIRE = coeur.ORDRE_QUETES.filter((id) => coeur.QUETES[id].histoire && coeur.QUETES[id].zone === 'foret');

test('la carte regarde de près ce qui est ouvert, et recule à mesure que la forêt s’ouvre', () => {
  const zone = coeur.ZONES.foret;
  for (const [W, H] of [[350, 590], [330, 390], [470, 360], [300, 340]]) {
    const loin = placeDe(W, H, zone).k, ks = [];
    for (let i = 0; i <= HISTOIRE.length; i++) {
      const { map } = coeur.createGame({ seed: 5, niveau: 6, quetes: { faites: HISTOIRE.slice(0, i) } }), p = placeDe(W, H, zone, map.brume);
      ks.push(p.k);
      // tout ce qui est ouvert est dans l'image, avec un peu de brume autour
      for (const f of map.brume?.formes || []) for (const [x, z] of [[f[0], f[1]], [f.at(-3), f.at(-2)]]) if (f.length !== 3 || x === f[0]) assert.ok(Math.min(p.X(x), W - p.X(x), p.Y(z), H - p.Y(z)) > 0, `${W}x${H}, étape ${i} : ${f}`);
    }
    assert.ok(ks[0] > loin * 2, `au début, ${(ks[0] / loin).toFixed(2)} fois plus près`);
    for (const [i, k] of ks.entries()) assert.ok(!i || k <= ks[i - 1] + 1e-9, `${W}x${H} : la carte ne se rapproche pas (${i})`);
    assert.equal(ks.at(-1), loin, 'forêt ouverte : la zone entière');
  }
});

test('sur la carte, aucun nom n’en couvre un autre ni le refuge, et rien de caché n’est nommé', { skip }, async () => {
  const connus = [...coeur.ZONES.foret.lieux, ...coeur.ZONES.foret.passages.map((p) => ({ x: p.x, z: p.z, nom: coeur.ZONES[p.vers]?.nom }))];
  for (const [L, H] of [[390, 844], [360, 640], [844, 390], [640, 360]]) {
    await ouvre(L, H);
    for (let i = 0; i <= HISTOIRE.length; i++) {
      const faites = HISTOIRE.slice(0, i), ou = `${L}x${H}, après ${faites.at(-1) || 'rien'}`, { map } = coeur.createGame({ seed: 5, niveau: 6, quetes: { faites } });
      await dans((f) => { const c = document.querySelector('.carte canvas'); if (c) c.noms = null; __partie({ niveau: 6, quetes: { faites: f } }); __ui.openPage('carte'); }, faites);
      await page.waitForFunction(() => document.querySelector('.carte canvas')?.noms?.length);
      const { noms, moi } = await dans(() => { const c = document.querySelector('.carte canvas'), o = c.getBoundingClientRect(), r = document.querySelector('.point-moi').getBoundingClientRect(); return { noms: c.noms, moi: [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top] }; });
      const commun = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
      for (const [j, a] of noms.entries()) {
        for (const b of noms.slice(j + 1)) assert.equal(commun(a.b, b.b), 0, `${a.nom} sur ${b.nom}, ${ou}`);
        const l = connus.find((x) => x.nom === a.nom);
        if (l && map.brume) assert.ok(map.brume.dist(l.x, l.z) <= 2, `${a.nom} est caché, ${ou}`);
      }
      const refuge = noms.find((x) => x.nom === coeur.ZONES.foret.refuge.nom);
      assert.ok(refuge, ou); assert.equal(commun(refuge.b, moi), 0, `le nom du refuge sous la flèche, ${ou}`);
      assert.equal(noms.some((x) => x.nom === 'La Blême'), !!map.brume, ou);
      await dans(() => __ui.play());
    }
  }
  assert.deepEqual(erreurs, []);
});

test('le niveau conseillé se lit avant d’accepter, avec sa couleur', { skip }, async () => {
  await dans(() => { __partie({ niveau: 1 }); __pose('tancrede'); __avance(0.4); __ui.interact(); });
  await jusqua('.parole .buts');
  assert.deepEqual(await dans(() => { const c = document.querySelector('.contrat h3 .conseil'); return [c.dataset.ecart, /Niveau conseillé.*\d/.test(c.textContent)]; }), ['jaune', true]);
});

test('couché, rien ne passe sous les boutons du journal, et la récompense se voit sans défiler', { skip }, async () => {
  for (const [w, h] of [[844, 390], [640, 360]]) {
    await ouvre(w, h); await chargee();
    await dans(() => __ui.openPage('journal'));
    await page.waitForTimeout(350);
    const r = await dans(() => {
      const f = document.querySelector('.journal-fiche'), a = document.querySelector('.journal-actions').getBoundingClientRect(), cadre = document.querySelector('.journal-detail').getBoundingClientRect(), sous = [];
      const w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.parentElement.closest('.journal-actions') || !n.data.trim()) continue;
        const g = document.createRange(); g.selectNodeContents(n);
        for (const c of g.getClientRects()) if (c.right > a.left + 1 && c.left < a.right - 1 && c.bottom > a.top + 1 && c.top < a.bottom - 1) sous.push(n.data.slice(0, 30));
      }
      return { sous, visible: document.querySelector('.journal-fiche .cadeaux').getBoundingClientRect().bottom <= cadre.bottom };
    });
    assert.deepEqual(r, { sous: [], visible: true }, `${w}x${h}`);
  }
});

/** Un presse-papiers refusé, comme dans une page isolée. */
const sansPressePapiers = () => dans(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('refusé')), readText: () => Promise.reject(new Error('refusé')) }, configurable: true }); document.execCommand = () => false; });
const appuiLong = (sel) => dans((s) => { const e = document.querySelector(s); return ['selectstart', 'contextmenu'].map((t) => e.dispatchEvent(new Event(t, { bubbles: true, cancelable: true }))); }, sel);

test('copier et coller sans presse-papiers : le texte se montre, se choisit et s’écrit à la main', { skip }, async () => {
  await ouvre(390, 844, urlPerso);
  await sansPressePapiers();
  await dans(() => __titre.ouvre());
  // tant que le jeu se prépare, l'écusson de la classe ; puis le portrait
  assert.equal(await dans(() => document.querySelectorAll('.p-sans-visage .p-attente svg').length), 2);
  await dans(() => { __peint[0]('data:image/gif;base64,R0lGODlhAQABAAAAACw='); });
  await page.waitForFunction(() => document.querySelectorAll('.p-sans-visage').length === 1, null, { timeout: 3000 });
  await touche('.p-choisie .p-lien');
  assert.equal(await dans(() => { const t = document.querySelector('.p-boite textarea'); return t.value.slice(t.selectionStart, t.selectionEnd); }), 'petit-soldat, toute la partie');
  assert.match(await mot('.p-boite p'), /doigt appuyé/);
  assert.deepEqual(await appuiLong('.p-boite textarea'), [true, true], 'l’appui long reste au téléphone');
  await touche('.p-boite .p-plein');
  await touche('.p-registre .p-papier > .p-lien');
  await page.locator('.p-boite textarea').fill('petit-soldat, gardé dans mes notes');
  await touche('.p-boite .p-plein');
  assert.deepEqual(await dans(() => [__colle, document.querySelectorAll('.p-place:not(.p-vide)').length, document.querySelector('.p-boite').hidden]), [[[2, 'petit-soldat, gardé dans mes notes']], 3, true]);
  assert.deepEqual(erreurs, []);
});

test('pause : « Copier ma partie » refusé montre le texte, déjà choisi', { skip }, async () => {
  await ouvre(640, 360, urlPerso);
  await sansPressePapiers();
  await dans(() => { __menu.hidden = false; __menu.classList.remove('debout'); });
  assert.equal(await dans(() => document.querySelector('.copie-main').hidden), true);
  await dans(() => [...document.querySelectorAll('.menu .petit')].find((b) => /Copier/.test(b.textContent)).click());
  await page.waitForFunction(() => !document.querySelector('.copie-main').hidden, null, { timeout: 3000 });
  assert.equal(await dans(() => { const t = document.querySelector('.copie-main textarea'); return t.value.slice(t.selectionStart, t.selectionEnd); }), 'petit-soldat, la partie en cours');
  assert.deepEqual(await appuiLong('.copie-main textarea'), [true, true]);
  const r = await dans(() => [...document.querySelectorAll('.copie-main button, .copie-main textarea')].map((b) => { const q = b.getBoundingClientRect(); return q.height >= 43.5 && q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth; }));
  assert.deepEqual(r, [true, true, true]);
  await touche('.copie-main .plein');
  assert.equal(await dans(() => document.querySelector('.copie-main').hidden), true);
  assert.deepEqual(erreurs, []);
});

test('création : les cheveux juste après le genre, une flèche vers la suite, et une coiffure pour chacun', { skip }, async () => {
  for (const [w, h] of [[360, 640], [640, 360]]) {
    await ouvre(w, h, urlPerso);
    await dans(() => __creation.ouvre({ premier: true }));
    await touche('.pe-creation .p-gros');
    const dernier = () => dans(() => { const p = __perso.at(-1); return [p.genre, p.cheveux]; });
    const vus = () => dans(() => { const r = document.querySelector('.p-rail').getBoundingClientRect(); return [...document.querySelectorAll('.p-onglet')].filter((o) => { const b = o.getBoundingClientRect(); return b.left >= r.left - 1 && b.right <= r.right - 32; }).map((o) => o.textContent); });
    assert.deepEqual((await vus()).slice(0, 3), ['Genre', 'Cheveux', 'Barbe'], `${w}x${h}`);
    const [homme] = [(await dernier())[1]];
    await page.locator('.p-mot', { hasText: 'Femme' }).tap();
    assert.notEqual((await dernier())[1], homme, 'une autre coiffure');
    // choisie à la main, elle ne bouge plus
    await touche('.p-onglet:nth-child(2)');
    await page.locator('.p-mot', { hasText: 'Tresse' }).tap();
    await touche('.p-onglet:nth-child(1)');
    await page.locator('.p-mot', { hasText: 'Homme' }).tap();
    assert.deepEqual(await dernier(), ['homme', 'tresse']);
    // la flèche mène aux derniers onglets, puis s'efface
    const fleche = () => dans(() => { const f = document.querySelector('.p-apres'), r = f.getBoundingClientRect(); return f.hidden ? null : [r.width, r.height]; });
    const [l, t] = await fleche();
    assert.ok(l >= 44 && t >= 44, `${l}×${t}`);
    for (let i = 0; i < 6 && await fleche(); i++) { await touche('.p-apres'); await page.waitForTimeout(350); }
    assert.equal(await fleche(), null, 'au bout, plus de flèche');
    assert.ok((await dans(() => { const o = [...document.querySelectorAll('.p-onglet')].at(-1).getBoundingClientRect(); return o.right; })) <= w + 1);
  }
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

test('annonces : une quête rendue ne se dit plus « à rendre »', { skip }, async () => {
  await dans(() => { __partie({ niveau: 4 }); const h = __etat().hero; h.inCombat = true; __ui.update(__etat(), {}); __ui.annonces.combat(true); for (const type of ['quete_prete', 'quete_rendue']) __ui.onEvent({ type, id: 'f1' }, __etat()); });
  assert.equal(await dans(() => __ui.annonces.enAttente), 1, 'il n’en reste qu’une à dire');
  await dans(() => __ui.annonces.combat(false));
  await page.waitForFunction(() => document.querySelector('.annonce.la'), null, { timeout: 9000 });
  assert.match(await dans(() => document.querySelector('.annonce.la').textContent), /Quête terminée/);
});

// ───────── Ce qui se voit pendant le jeu ─────────
/** Les lignes du suivi, telles qu'on les lit : [titre, but, distance]. */
const lignes = () => dans(() => [...document.querySelectorAll('.suivi-quete.la')].map((l) => ['b', 'small', 'em'].map((x) => l.querySelector(x).textContent)));
const laPetite = () => dans(() => document.querySelector('.annonce.la')?.textContent ?? '');
/** Pose un doigt sur `sel`, attend, et le lève. */
async function appuie(sel, ms) {
  const cdp = await page.context().newCDPSession(page), [x, y] = await dans((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
  await page.waitForTimeout(ms);
  return async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ id: 1, x, y }] }); await cdp.detach(); };
}

test('suivi : l’histoire garde une ligne, une ligne touchée passe en premier, chacune dit où', { skip }, async () => {
  const { f6, f7 } = coeur.QUETES;
  await dans((faites) => { __partie({ niveau: 3, quetes: { faites }, camp: { grade: 2 } }, ['f6', 'f7']); __avance(0.3); }, faitesAvant('g3'));
  let l = await lignes();
  assert.match(l[0][1], /^Va voir /, 'aucune quête d’histoire en cours : on dit qui aller voir');
  assert.deepEqual(l.slice(1).map((x) => x[0]), [f6.titre, f7.titre]);
  for (const [titre, , ou] of l) assert.match(ou, /^\d+\u00a0m$|^Ici$/, titre);
  const fleche = () => dans(() => document.querySelector('.suivi-quete.la u').style.transform);
  const avant = await fleche();
  await dans(() => { __etat().hero.yaw += Math.PI / 2; __avance(0.1); });
  assert.notEqual(await fleche(), avant, 'la flèche suit le regard');
  // on touche la deuxième : elle passe devant, la boussole la suit
  await touche('.suivi-quete:nth-child(2)');
  await dans(() => __avance(0.3));
  l = await lignes();
  assert.equal(l[0][0], f6.titre);
  assert.match(l[1][1], /^Va voir /, 'l’histoire reste juste après');
  assert.equal(await mot('.boussole small'), l[0][2].replace('\u00a0', ' '));
  assert.equal(await ecran(), 'jeu');
  // et l'histoire, touchée à son tour, repasse devant
  await touche('.suivi-quete:nth-child(2)');
  await dans(() => __avance(0.3));
  assert.match((await lignes())[0][1], /^Va voir /);
  assert.deepEqual(erreurs, []);
});

test('suivi : une quête d’histoire en cours reste dans les deux premières lignes', () => {
  const s = coeur.createGame({ seed: 7, niveau: 5, spe: 'rempart', quetes: { faites: faitesAvant('g3') } });
  for (const id of ['g3', 'f6', 'f7', 'f9', 'f10']) coeur.prendQuete(s, id);
  const annexes = Object.keys(s.quetes.encours).filter((id) => !coeur.QUETES[id].histoire).slice(0, 3);
  assert.equal(annexes.length, 3);
  for (const id of annexes) coeur.epingle(s, id);
  const ids = coeur.refaitSuivi(s).map((q) => q.id);
  assert.deepEqual(ids, [annexes[2], 'g3', annexes[1]], 'la dernière touchée, l’histoire, puis les autres');
});

test('suivi, journal, carte et boussole disent le but où mènent les braises, à la même distance', { skip }, async () => {
  const g3 = coeur.QUETES.g3, vers = (pnj, d) => dans(([id, n]) => { const s = __etat(), p = s.pnj.find((o) => o.id === id); s.mobs = []; Object.assign(s.hero, { x: p.x + n, z: p.z }); __avance(0.4); }, [pnj, d]);
  await dans((faites) => { __partie({ niveau: 3, ouvert: true, quetes: { faites }, camp: { grade: 2 } }, ['g3']); __avance(0.3); }, faitesAvant('g3'));
  for (const [i, pnj] of ['odon', 'ysolde', 'petit_luc'].entries()) {
    await vers(pnj, 9);
    const l = (await lignes())[0];
    assert.deepEqual([l[1], l[2]], [g3.buts[i].texte, '9\u00a0m'], pnj);
    await vers(pnj, 9);
    assert.equal(await mot('.boussole small'), '9 m');
    await dans(() => __ui.openPage('journal', 'encours'));
    assert.ok((await mot('.journal-quete[data-id="g3"]')).includes(g3.buts[i].texte), `journal, ${pnj}`);
    await dans(() => __ui.openPage('carte'));
    assert.ok((await mot('.carte-legende')).includes(g3.buts[i].texte), `carte, ${pnj}`);
    await dans(() => __ui.play());
  }
  // de loin aussi, la boussole écrit ce qu'écrit la première ligne ; et rien quand on y est
  await vers('odon', 53.4);
  assert.deepEqual([(await lignes())[0][2], await mot('.boussole small')], ['55\u00a0m', '55 m']);
  await vers('odon', 2);
  assert.deepEqual([(await lignes())[0][2], await mot('.boussole small')], ['Ici', '']);
  assert.deepEqual(erreurs, []);
});

test('suivi : un grade attend, mais la quête touchée passe vraiment devant ; un grade qui tombe reprend la tête', { skip }, async () => {
  await dans((faites) => { __partie({ niveau: 2, quetes: { faites }, camp: {} }, ['f4', 'f6']); __avance(0.3); }, faitesAvant('f4'));
  let l = await lignes();
  assert.match(l[0][1], /^Brune veut te voir/);
  const k = l.findIndex((x) => x[0] === coeur.QUETES.f6.titre) + 1;
  await touche(`.suivi-quete:nth-child(${k})`);
  await dans(() => __avance(0.3));
  l = await lignes();
  assert.equal(l[0][0], coeur.QUETES.f6.titre); assert.match(l[1][1], /^Brune veut te voir/, 'le grade reste juste après');
  assert.equal(await dans(() => __coeur.cap(__etat()).id), 'f6', 'les braises y mènent aussi');
  // plus tard, un grade tombe : ce qu'on avait mis devant avant ne le cache pas
  await dans((faites) => { const s = __partie({ niveau: 2, quetes: { faites }, camp: {} }, ['f6']); __coeur.epingle(s, 'f6'); __avance(0.3); }, faitesAvant('f4'));
  await dans(() => { __ui.onEvent({ type: 'quete_rendue', id: 'g1' }, __etat()); __avance(0.3); });
  assert.match((await lignes())[0][1], /^Brune veut te voir/);
  assert.deepEqual(erreurs, []);
});

test('suivi : ni aide ni petite annonce ne le cache, dans 4 formats', { skip }, async () => {
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [640, 360]]) {
    await ouvre(w, h, `${url}#aides`);
    const couvre = (sel) => dans((q) => {
      const e = document.querySelector(q);
      if (!e) return 'absent';
      const a = e.getBoundingClientRect(), dits = [];
      if (getComputedStyle(document.querySelector('.suivi')).opacity !== '1') dits.push('suivi effacé');
      for (const x of document.querySelectorAll('.suivi-quete.la, .cadre.soldat, .boussole, .btn-menu, .btn-sac, .btn-carte')) { const b = x.getBoundingClientRect(); if (b.width && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) dits.push(x.className); }
      if (a.left < 0 || a.right > innerWidth) dits.push('dehors');
      return dits.join();
    }, sel);
    await dans((faites) => { __partie({ niveau: 3, quetes: { faites } }, ['f6', 'f7']); __avance(1); }, faitesAvant('g3'));
    await page.waitForTimeout(400);
    assert.equal(await couvre('.aide-marcher.visible'), '', `aide ${w}x${h}`);
    await dans(() => { for (const a of ['marcher', 'tourner', 'talent', 'quetes']) __ui.helpDone(a); __ui.onEvent({ type: 'loot_take', objets: [__coeur.nouvelObjet(__etat(), 'epaulieres_mailles', 60, 'legendaire')] }, __etat()); __avance(0.1); });
    await page.waitForFunction(() => document.querySelector('.annonce.la'), null, { timeout: 3000 });
    await page.waitForTimeout(600);
    assert.equal(await couvre('.annonce.la'), '', `annonce ${w}x${h}`);
  }
  assert.deepEqual(erreurs, []);
});

test('un butin ramassé : le sac prévient, l’aide « meilleur objet » vient, et celle de la vente reste à dire', { skip }, async () => {
  await ouvre(390, 844, `${url}#aides`);
  await dans(() => { const s = __partie({ niveau: 3, quetes: { faites: ['f1', 'f2', 'f3'] } }); __avance(0.1); const o = __coeur.nouvelObjet(s, 'epaulieres_mailles', 60, 'rare'); s.sac.push(o); __ui.onEvent({ type: 'loot_take', objets: [o] }, s); __avance(0.1); });
  assert.ok(await dans(() => document.querySelector('.btn-sac').classList.contains('neuf')), 'le point rouge');
  await dans(() => { __etat().mobs = []; for (const a of ['marcher', 'tourner', 'talent', 'quetes', 'fiche', 'manger']) __ui.helpDone(a); });
  // l'annonce du butin passe d'abord (temps réel), puis l'aide vient au calme (temps du jeu)
  const vient = (sel) => page.waitForFunction((q) => { __avance(0.2); return !!document.querySelector(q); }, sel, { timeout: 12000, polling: 100 });
  await vient('.aide-mieux.visible');
  await dans(() => { __ui.helpDone('mieux'); const s = __etat(); while (s.sac.length < 12) s.sac.push(__coeur.nouvelObjet(s, 'gants_cuir', 5)); });
  await vient('.aide-vendre.visible');
  assert.match(await mot('.aide-vendre.visible'), /Perrine/);
  assert.deepEqual(erreurs, []);
});

test('nouveau sort : ce qu’il fait, il brille jusqu’au premier usage, sa fiche en gardant le doigt', { skip }, async () => {
  const { charge, bouclier } = coeur.SORTS, neufs = () => dans(() => [...document.querySelectorAll('.sort.nouveau')].map((b) => b.dataset.sort));
  await dans(() => { const s = __partie({ niveau: 2, ouvert: true }); __avance(0.3); s.hero.niveau = 3; s.hero.sorts.push('charge'); __avance(0.1); __ui.onEvent({ type: 'niveau', n: 3, sorts: ['charge'], points: 1 }, s); });
  await page.waitForTimeout(500);
  const dit = await laPetite();
  assert.ok(dit.includes(charge.nom) && dit.includes(charge.texte), dit);
  assert.deepEqual(await neufs(), ['charge'], 'lui seul brille');
  // le doigt reste sur un sort : il part tout de suite, et sa fiche s'ouvre
  const leve = await appuie('.sort[data-sort="bouclier"]', 700);
  const fiche = await mot('.fiche-sort.la');
  assert.ok(fiche?.includes(bouclier.nom) && fiche.includes(bouclier.texte.replace(/\s+/g, ' ')) && /Recharge/.test(fiche), fiche);
  assert.ok(await dans(() => __etat().hero.cds.bouclier > 0), 'le sort est bien parti');
  await leve();
  await page.waitForTimeout(1700);
  assert.equal(await mot('.fiche-sort.la'), null, 'et se referme seule');
  const ferme = await appuie('.sort.ferme', 700);
  assert.match(await mot('.fiche-sort.la'), /Au niveau \d/);
  await ferme();
  // premier usage : il ne brille plus ; un toucher bref n'ouvre rien
  await dans(() => { __avance(1.6); const w = __etat().mobs.find((m) => m.espece === 'loup'); Object.assign(__etat().hero, { x: w.x - 12, z: w.z, yaw: Math.PI / 2 }); __devant('loup', 12); __avance(0.05); });
  await touche('.sort[data-sort="charge"]');
  assert.deepEqual(await neufs(), []);
  assert.equal(await mot('.fiche-sort.la'), null);
  // choisir sa voie refait la barre : les sorts déjà connus n'y brillent pas
  await dans(() => { const s = __partie({ niveau: 5 }); __avance(0.2); s.hero.spe = 'rempart'; s.hero.niveau = 5; s.hero.sorts.push('x'); __avance(0.1); });
  assert.deepEqual(await neufs(), []);
  assert.deepEqual(erreurs, []);
});

test('un ami choisi : son cadre à la place de celui de l’ennemi, son métier, sa distance, et il suffit de le toucher pour lui parler', { skip }, async () => {
  for (const [w, h] of [[390, 844], [640, 360]]) {
    await ouvre(w, h);
    const lit = () => dans(() => {
      const a = document.querySelector('.ami'), e = document.querySelector('.cible:not(.ami)'), v = (x) => getComputedStyle(x).visibility === 'visible';
      return { ami: v(a), ennemi: v(e), nom: a.querySelector('.nom').textContent, role: a.querySelector('.ruban-ami').textContent, portee: a.querySelector('.portee').textContent.replace(/\s/g, ' '), attaque: document.querySelector('.attaque').dataset.etat };
    });
    await dans(() => { const s = __partie({ niveau: 6, ouvert: true }); const p = s.pnj.find((q) => q.id === 'tancrede'); Object.assign(s.hero, { x: p.x + 9, z: p.z }); __coeur.selectTarget(s, 'tancrede'); __avance(0.3); });
    await page.waitForTimeout(350);
    assert.deepEqual(await lit(), { ami: true, ennemi: false, nom: 'Tancrède', role: 'Gardien de la Veilleuse', portee: 'À 9 m', attaque: 'eteint' });
    await dans(() => { const s = __etat(), p = s.pnj.find((q) => q.id === 'tancrede'); Object.assign(s.hero, { x: p.x + 1.8, z: p.z }); __avance(0.1); });
    assert.equal((await lit()).portee, 'Parle-lui');
    // un ennemi choisi reprend la place
    await dans(() => { const s = __etat(); __coeur.selectTarget(s, s.mobs.find((m) => m.mode !== 'dead').id); __avance(0.1); });
    await page.waitForTimeout(350);
    const l = await lit(); assert.deepEqual([l.ami, l.ennemi], [false, true]);
  }
  assert.deepEqual(erreurs, []);
});

test('aides : une seule à la fois, chacune une seule fois, gardées sur le téléphone', { skip }, async () => {
  await ouvre(390, 844, `${url}#aides`);
  const joue = () => dans((faites) => {
    const vues = [], note = () => { const v = [...document.querySelectorAll('.aide.visible')].map((e) => e.className.match(/aide-(\w+)/)[1]); if (v.length > 1) vues.push(`deux : ${v}`); else if ((v[0] || '') !== (vues.at(-1) ?? '')) vues.push(v[0] || ''); };
    const passe = (s) => { for (let t = 0; t < s; t += 0.2) { __avance(0.2); note(); } };
    const s = __partie({ niveau: 3, ouvert: true, quetes: { faites } }, ['f6', 'f7']);
    const w = s.mobs.find((x) => x.espece === 'loup'); Object.assign(s.hero, { x: w.x, z: w.z - 14, yaw: 0 });       // un loup en vue, au bord du sentier : il ne nous a pas encore sentis
    passe(4); __ui.helpDone('marcher'); passe(2); __ui.helpDone('tourner'); passe(30);
    Object.assign(s.hero, { x: w.x, z: w.z, maxHp: 9000, hp: 9000 }); __devant('loup', 2, { hp: 9000, maxHp: 9000 }); __coeur.basculeAttaque(s, false); s.hero.yaw += Math.PI; __ui.onEvent({ type: 'pas_en_face' }, s);
    passe(10); __coeur.basculeAttaque(s, true); passe(12);
    s.mobs.forEach((x) => { x.mode = 'dead'; }); s.hero.targetId = null; passe(40);
    return { vues: vues.filter(Boolean), gardees: window.__aides };
  }, faitesAvant('g3'));
  const { vues, gardees } = await joue();
  assert.equal(new Set(vues).size, vues.length, vues.join());
  assert.deepEqual(vues.slice(0, 5), ['marcher', 'tourner', 'loup', 'talent', 'quetes']);
  assert.ok(vues.includes('face') && vues.includes('sort'), vues.join());
  assert.ok(vues.includes('attaque') && vues.indexOf('attaque') > vues.indexOf('loup'), `choisir, puis le bouton Attaque : ${vues}`);
  for (const v of vues) assert.ok(gardees.includes(v), `${v} pas gardée`);
  // la fois suivante, sur le même téléphone : plus aucune de celles-là
  await ouvre(390, 844, `${url}#aides=${gardees.join()}`);
  assert.deepEqual((await joue()).vues.filter((v) => gardees.includes(v)), []);
  assert.deepEqual(erreurs, []);
  // et le téléphone les garde avec les réglages
  const boite = new Map(); globalThis.localStorage = { getItem: (k) => boite.get(k) ?? null, setItem: (k, v) => { boite.set(k, v); }, removeItem: (k) => { boite.delete(k); } };
  const parties = await import('../src/jeu/parties.js');
  assert.deepEqual(parties.litOptions().aides, []);
  parties.gardeOptions({ ...parties.litOptions(), aides: gardees });
  assert.deepEqual(parties.litOptions().aides, gardees);
  delete globalThis.localStorage;
});

test('aides : jamais avec une autre phrase, ni sur ce qu’on a déjà fait', { skip }, async () => {
  await ouvre(390, 844, `${url}#aides=marcher,tourner,braises,quetes,fiche`);
  const visibles = () => dans(() => ['.aide.visible', '.annonce.la', '.raison:not(:empty)'].flatMap((q) => [...document.querySelectorAll(q)].filter((e) => getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity > 0.05).map((e) => e.className.split(' ')[0])));
  const aide = () => dans(() => document.querySelector('.aide.visible')?.className.match(/aide-(\w+)/)[1] || '');
  // un point de talent : l'aide vient au calme ; une annonce passe, elle s'efface tout de suite, et ne revient pas après
  await dans(() => { __partie({ niveau: 4 }); for (const m of __etat().mobs) m.mode = 'dead'; __etat().hero.points = 1; __avance(7); });
  assert.equal(await aide(), 'talent');
  assert.ok(await dans(() => document.querySelector('.btn-menu').classList.contains('invite')));
  await dans(() => __ui.onEvent({ type: 'territoire', id: 'x', nom: 'Les Coupes', texte: 'Un passage s’ouvre.' }, __etat()));
  await page.waitForTimeout(500);
  assert.deepEqual([await visibles(), await dans(() => document.querySelector('.btn-menu').classList.contains('invite'))], [['annonce'], false], 'le bouton ne brille plus non plus');
  await dans(() => __ui.annonces.vide()); await dans(() => __avance(1)); await dans(() => __avance(8));
  assert.equal(await aide(), '', 'lue une fois, elle suffit');
  // une phrase courte (un refus, la Blême) passe : l'aide attend qu'elle soit finie
  await dans(() => { const s = __partie({ niveau: 4, repas: 3 }); for (const m of s.mobs) m.mode = 'dead'; s.hero.hp = s.hero.maxHp * 0.4; __avance(5); });
  assert.equal(await aide(), 'manger');
  await dans(() => __ui.say('Trop loin')); await dans(() => __avance(0.3)); await page.waitForTimeout(350);
  assert.deepEqual(await visibles(), ['raison']);
  await page.waitForTimeout(1500); await dans(() => __avance(0.3)); await page.waitForTimeout(500);
  assert.deepEqual([await visibles(), await aide()], [['aide'], 'manger']);
  // le meilleur objet est déjà porté : plus rien à dire ; un ennemi choisi et l'attaque allumée : on sait déjà faire
  await ouvre(390, 844, `${url}#aides=marcher,tourner,braises,quetes,fiche,talent,loup`);
  await dans(() => { const s = __partie({ niveau: 4 }); for (const m of s.mobs) m.mode = 'dead'; const o = __coeur.nouvelObjet(s, 'casque_cuir', 90, 'rare'); s.sac.push(o); __ui.onEvent({ type: 'loot_take', objets: [o] }, s); __coeur.equiper(s, o.uid); __ui.annonces.vide(); __avance(9); });
  assert.equal(await aide(), '');
  await dans(() => { const s = __partie({ niveau: 4, ouvert: true }); s.hero.maxHp = s.hero.hp = 9000; __devant('loup', 2, { hp: 9000, maxHp: 9000 }); });
  const vues = await dans(() => { const l = new Set(); for (let i = 0; i < 60; i++) { __avance(0.2); l.add(document.querySelector('.aide.visible')?.className.match(/aide-(\w+)/)[1]); } return [...l]; });
  assert.ok(!vues.includes('attaque'), vues.join());
  assert.deepEqual(erreurs, []);
});

test('annonces : pendant un combat, rien ne reste sur l’ennemi ; après, le frais et l’important', { skip }, async () => {
  const evenement = (e) => dans((x) => __ui.onEvent(x, __etat()), e);
  // une petite annonce vient de s'afficher, un loup attaque : elle s'en va tout de suite
  await dans(() => __partie({ niveau: 4, ouvert: true }));
  await evenement({ type: 'quete_rendue', id: 'f1' });
  await page.waitForFunction(() => /Quête terminée/.test(document.querySelector('.annonce.la')?.textContent || ''), null, { timeout: 3000 });
  await dans(() => { const h = __etat().hero; h.maxHp = h.hp = 9000; __devant('loup', 2, { hp: 9000, maxHp: 9000 }); __avance(0.2); });
  assert.equal(await laPetite(), '', 'plus rien au milieu de l’image');
  // pendant le combat : un objet et une quête prête tout de suite, un grade, un passage ouvert
  await evenement({ type: 'quete_rendue', id: 'f2' });
  await evenement({ type: 'territoire', id: 'x', nom: 'Les Coupes', texte: 'Un passage s’ouvre.' });
  await evenement({ type: 'promotion', rang: 1, nom: 'Garde' });
  for (let i = 0; i < 11; i++) { await page.waitForTimeout(500); assert.equal(await laPetite(), ''); }
  await evenement({ type: 'loot_take', objets: [{ uid: 900, base: 'casque_cuir', score: 12, rarete: 'commun' }] });
  await dans(() => { for (const m of __etat().mobs) m.mode = 'dead'; const h = __etat().hero; h.targetId = null; h.attaque = false; __avance(9); });
  assert.equal(await dans(() => __etat().hero.inCombat), false);
  const dites = await dans(async () => { const l = []; for (let i = 0; i < 130; i++) { const t = document.querySelector('.annonce.la')?.textContent; if (t && t !== l.at(-1)) l.push(t); await new Promise((r) => { setTimeout(r, 100); }); } return l; });
  assert.equal(dites.length, 3, dites.join(' | '));
  assert.match(dites[0], /Garde du Guet/); assert.match(dites[1], /Les Coupes/); assert.match(dites[2], /[Cc]asque/);
  assert.deepEqual(erreurs, []);
});

test('annonces : jamais sur une conversation ; un lieu qu’on a quitté ne se dit plus', { skip }, async () => {
  const decouvre = () => dans(() => { const l = __coeur.ZONES.foret.lieux.find((x) => x.id === 'mare') || __coeur.ZONES.foret.lieux[0]; Object.assign(__etat().hero, { x: l.x, z: l.z }); __ui.onEvent({ type: 'decouverte', lieu: l.id, nom: l.nom, x: l.x, z: l.z }, __etat()); return l.nom; });
  await dans(() => __partie({ niveau: 1 }));
  const nom = await decouvre();
  await page.waitForTimeout(400);
  assert.ok((await laPetite()).includes(nom));
  // à peine lue, on parle à quelqu'un : elle s'efface, et revient après
  await dans(() => __ui.talk(__coeur.dialogue(__etat(), 'tancrede')));
  assert.equal(await ecran(), 'dialogue');
  assert.equal(await laPetite(), '');
  await page.waitForTimeout(1200);
  assert.equal(await laPetite(), '', 'rien ne se pose sur la conversation');
  await dans(() => __ui.play());
  await page.waitForFunction((n) => document.querySelector('.annonce.la')?.textContent.includes(n), nom, { timeout: 3000 });
  // découvert en plein combat, et déjà loin quand il finit : on n'en parle plus
  await dans(() => { __partie({ niveau: 1 }); __ui.annonces.combat(true); });
  await decouvre();
  await dans(() => { __etat().hero.x += 60; __ui.annonces.combat(false); });
  await page.waitForTimeout(1300);
  assert.deepEqual([await laPetite(), await dans(() => __ui.annonces.enAttente)], ['', 0]);
  assert.deepEqual(erreurs, []);
});

/** Ce qui s'affiche, dans l'ordre, pendant tant de temps. */
const passent = (ms) => dans(async (n) => { const l = [], fin = performance.now() + n; while (performance.now() < fin) { const t = document.querySelector('.annonce.la')?.textContent; if (t && t !== l.at(-1)) l.push(t); await new Promise((r) => { setTimeout(r, 60); }); } return l; }, ms);

test('annonces : le passage et le grade avant le niveau ; « Quête terminée » se tait dès qu’on a accepté la suite', { skip }, async () => {
  const dit = (...l) => dans((x) => { for (const e of x) __ui.onEvent(e, __etat()); }, l);
  // on rend g2, on prend g3 dans la foulée : tout attend la fin de la conversation
  await dans(() => { __partie({ niveau: 3 }); __ui.annonces.gele(true); });
  await dit({ type: 'quete_rendue', id: 'g2' }, { type: 'renom', n: 15 }, { type: 'niveau', n: 3, points: 1 }, { type: 'promotion', rang: 2, nom: 'Vigie' }, { type: 'quete_prise', id: 'g3' });
  await dans(() => __ui.annonces.gele(false));
  await dit({ type: 'territoire', id: 'x', nom: 'Les bois de l’ouest', texte: 'La Blême recule.' });
  const l = await passent(11500);
  assert.equal(l.length, 3, l.join(' | '));
  assert.match(l[0], /Vigie du Guet.*\+15 renommée/); assert.match(l[1], /Les bois de l’ouest/); assert.match(l[2], /^Niveau3/);
  // ce qui change sous nos yeux n'attend pas : « Niveau » cède la place, puis revient, puisqu'on n'a pas eu le temps de le lire
  await dans(() => __partie({ niveau: 3 }));
  await dit({ type: 'niveau', n: 3, points: 1 });
  await page.waitForFunction(() => /^Niveau/.test(document.querySelector('.annonce.la')?.textContent || ''), null, { timeout: 3000 });
  await dit({ type: 'construit', id: 'forge', texte: 'Mahaut installe sa forge près du feu.' });
  const m = await passent(5200);
  assert.deepEqual(m.map((x) => /Mahaut/.test(x)), [false, true, false].slice(3 - m.length), m.join(' | ')); assert.match(m.at(-1), /^Niveau3/);
  assert.deepEqual(erreurs, []);
});

test('annonces : ce qui se bâtit dit où : au camp, aux Pilotis, au Relais du Grelot', { skip }, async () => {
  for (const [zone, ou] of [['foret', 'Au camp'], ['marais', 'Aux Pilotis'], ['cols', 'Au Relais du Grelot']]) {
    await dans((z) => { __partie({ niveau: 12, zone: z }); __ui.onEvent({ type: 'construit', id: 'x', texte: 'Une lanterne de plus.' }, __etat()); }, zone);
    await page.waitForFunction(() => /Une lanterne de plus/.test(document.querySelector('.annonce.la')?.textContent || ''), null, { timeout: 3000 });
    assert.ok((await mot('.annonce.la')).includes(ou), `${zone} : ${await mot('.annonce.la')}`);
  }
  await dans(() => { __partie({ niveau: 12, zone: 'foret' }); __ui.onEvent({ type: 'construit', id: 'x', texte: 'Une tente de plus.', cote: 'derrière toi' }, __etat()); });
  await page.waitForFunction(() => /Une tente de plus/.test(document.querySelector('.annonce.la')?.textContent || ''), null, { timeout: 3000 });
  assert.ok((await mot('.annonce.la')).includes('Au camp, derrière toi'));
});

test('une page ouverte cache les chiffres en l’air ; un voyage raté cache le nom du pays', { skip }, async () => {
  const vu = (s) => dans((s) => getComputedStyle(document.querySelector(s)).visibility, s);
  await dans(() => __partie({ niveau: 5 })); assert.equal(await vu('.surcouche'), 'visible');
  await dans(() => __ui.openMenu()); assert.equal(await vu('.surcouche'), 'hidden');
  await dans(() => __ui.closeMenu?.()); await dans(() => __partie({ niveau: 5 }));
  await dans(() => { document.querySelector('.rideau, .zone').innerHTML ||= ''; __ui.message('Le voyage s’est arrêté', 'Ta partie est gardée.', 0); const d = document.createElement('div'); d.className = 'zone-nom'; d.id = 'faux-nom'; document.querySelector('.panne').parentNode.append(d); });
  assert.equal(await vu('#faux-nom'), 'hidden');
  await dans(() => { __ui.message(''); }); assert.equal(await vu('#faux-nom'), 'visible'); await dans(() => document.getElementById('faux-nom').remove());
});

test('annonces : couché, une grande ne se mélange pas à la boussole', { skip }, async () => {
  for (const [w, h] of [[844, 390], [640, 360]]) {
    await ouvre(w, h);
    const boussole = () => dans(() => +getComputedStyle(document.querySelector('.boussole')).opacity);
    await dans(() => { __partie({ niveau: 5 }); __ui.onEvent({ type: 'brume_levee', zone: 'foret' }, __etat()); });
    assert.equal(await boussole(), 1);
    await page.waitForFunction(() => /Toute la forêt/.test(document.querySelector('.annonce.la')?.textContent || ''), null, { timeout: 3000 });
    await page.waitForTimeout(350);
    assert.equal(await boussole(), 0, `${w}x${h}`);
    await page.waitForFunction(() => !document.querySelector('.annonce.la'), null, { timeout: 7000 }); await page.waitForTimeout(700);
    assert.equal(await boussole(), 1, 'elle revient');
  }
});

test('aide « Touche un ennemi » : seulement quand on en voit un, et elle ne compte que si on l’a vu', { skip }, async () => {
  await ouvre(390, 844, `${url}#aides=marcher,tourner,braises,quetes,fiche,talent,manger`);
  /** s secondes de jeu, avec un ennemi à l'image ou non : l'aide est-elle là à la fin ? */
  const passe = (s, wolfSeen) => dans(([n, vu]) => { const g = __etat(); for (let t = 0; t < n; t += 0.1) { g.time += 0.1; __ui.update(g, { wolfSeen: vu, yaw: 0 }); } return document.querySelector('.aide.visible')?.className.match(/aide-(\w+)/)[1] || ''; }, [s, wolfSeen]);
  await dans(() => { const s = __partie({ niveau: 1, ouvert: true }), w = s.mobs.find((x) => x.espece === 'loup'); s.mobs = [w]; Object.assign(s.hero, { x: w.x, z: w.z - 14 }); });
  assert.equal(await passe(9, false), '', 'un loup est tout près, mais hors de l’image');
  assert.equal(await passe(0.2, true), '', 'entrevu');
  assert.equal(await passe(0.8, false), '');
  assert.equal(await passe(1.2, true), 'loup');
  assert.equal(await passe(1.5, false), '', 'il n’est plus là : l’aide non plus');
  assert.ok(!(await dans(() => window.__aides || [])).includes('loup'), 'à peine lue : elle reviendra');
  assert.equal(await passe(1.5, true), 'loup');
  assert.equal(await passe(8, true), '');
  assert.ok((await dans(() => window.__aides)).includes('loup'));
  assert.deepEqual(erreurs, []);
});

test('petits écrans : l’aide du bouton Attaque ne mord ni sur le bouton de l’ennemi suivant, ni sur l’ennemi, ni sur la boussole', { skip }, async () => {
  for (const [w, h] of [[360, 640], [390, 844], [844, 390], [740, 360], [640, 360]]) for (const id of ['attaque', 'approche']) {
    await ouvre(w, h, `${url}#aides=marcher,tourner,braises,quetes,fiche,talent,loup,sort,cible${id === 'approche' ? ',attaque' : ''}`);
    await dans((approche) => { const s = __partie({ niveau: 1, ouvert: true }); s.hero.maxHp = s.hero.hp = 9000; __devant('loup', approche ? 14 : 2, { hp: 9000, maxHp: 9000, mode: 'idle' }); __coeur.basculeAttaque(s, approche); for (let i = 0; i < 12; i++) { s.time += 0.1; __ui.update(s, { yaw: s.hero.yaw }); } }, id === 'approche');
    await page.waitForTimeout(350);
    const mord = await dans((q) => { const a = document.querySelector(q)?.getBoundingClientRect(); return !a ? 'absente' : a.left < 0 || a.right > innerWidth ? 'dehors' : ['.echange', '.attaque', '.cadre.cible .portee', '.boussole', '.btn-sac'].filter((x) => { const b = document.querySelector(x).getBoundingClientRect(); return b.width && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0; }).join(); }, `.aide-${id}.visible`);
    assert.equal(mord, '', `${id} ${w}x${h}`);
  }
});

test('un appel, la pause : la conversation et le brevet reprennent à la même réplique', { skip }, async () => {
  const la = () => dans(() => [__ui.screen, document.querySelector('.parole-corps').textContent]);
  await dans(() => { __partie({ niveau: 1 }); __pose('tancrede'); __avance(0.4); __ui.interact(); });
  await touche('.parole footer .papier-btn');
  const avant = await la();
  assert.equal(avant[0], 'dialogue');
  await dans(() => __ui.openMenu());
  assert.equal(await ecran(), 'menu');
  await page.waitForTimeout(350); await touche('.menu .gros');
  assert.deepEqual(await la(), avant);
  await jusqua('.parole .buts');                                       // et elle continue
  await touche('.parole footer .plein');
  assert.deepEqual(await dans(() => [__ui.screen, Object.keys(__etat().quetes.encours)]), ['jeu', ['f1']]);
  // le brevet : rien n'est donné avant « Merci »
  await dans((faites) => { __partie({ niveau: 2, quetes: { faites }, camp: {} }); __pose('brune'); __avance(0.4); __ui.interact(); }, faitesAvant('f4'));
  await jusqua('.brevet');
  await dans(() => { __ui.openMenu(); __ui.openMenu(); __ui.toggleMenu(); });
  assert.deepEqual(await dans(() => [__ui.screen, !!document.querySelector('.brevet'), __etat().camp.grade]), ['dialogue', true, 0]);
  await page_attend(); await touche('.parole footer .plein');
  assert.equal(await dans(() => __etat().camp.grade), 1);
  // sans conversation, la pause rend le jeu
  await dans(() => { __partie({ niveau: 1 }); __ui.openMenu(); __ui.closeMenu(); });
  assert.equal(await ecran(), 'jeu');
  assert.deepEqual(erreurs, []);
});

test('à terre : on dit la lanterne si c’est là qu’on se relève, le refuge sinon', { skip }, async () => {
  const mots = (camp, pres) => dans(([c, id]) => {
    const s = __partie({ niveau: 4, ouvert: true, camp: c }), r = __coeur.ZONES.foret.relais.find((x) => x.id === id);
    Object.assign(s.hero, { x: r.x + 6, z: r.z }); __ui.onEvent({ type: 'hero_death' }, s);
    return document.querySelector('.mort p').textContent;
  }, [camp, pres]);
  assert.match(await mots({ grade: 2, relais: { relais_coupes: 'lanterne' } }, 'relais_coupes'), /^Ta lanterne brûle encore, pas loin\. Reprends ton souffle\.$/);
  assert.match(await mots({ grade: 2 }, 'relais_coupes'), /^Le refuge n’est jamais loin\. Reprends ton souffle\.$/);
});

test('butin : le nom à l’encre, la rareté en toutes lettres et au bord, l’image, et ce qu’on y gagne', { skip }, async () => {
  const trouve = async (base, score, rarete) => {
    const porte = await dans(([b, n, r]) => { const s = __partie({ niveau: 3 }); window.__image = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; const o = { uid: 900, base: b, score: n, rarete: r }; __ui.onEvent({ type: 'loot_take', objets: [o] }, s); return s.equipement[__coeur.baseDe(o).emplacement]?.score || 0; }, [base, score, rarete]);
    await page.waitForTimeout(450);
    return dans((porte) => { const a = document.querySelector('.annonce.la'), t = (q) => a.querySelector(q)?.textContent ?? null; return { porte, encre: getComputedStyle(a.querySelector('b')).color, mot: t('small'), mieux: t('.mieux'), image: !!a.querySelector('img[src^="data:"]'), bord: a.style.getPropertyValue('--r') }; }, porte);
  };
  const rare = await trouve('casque_cuir', 40, 'rare');
  assert.deepEqual([rare.encre, rare.mot, rare.image, rare.bord], ['rgb(58, 36, 20)', coeur.RARETES.rare.nom, true, coeur.RARETES.rare.couleur]);
  assert.equal(rare.mieux, `▲\u00a0${40 - rare.porte}`);
  const commun = await trouve('arc_affut', 40, 'commun');
  assert.deepEqual([commun.encre, commun.mot, commun.mieux, commun.bord], ['rgb(58, 36, 20)', null, null, ''], 'commun, et pas pour cette classe : ni couleur ni promesse');
  assert.deepEqual(erreurs, []);
});

test('introduction : cinq feux, puis la Veilleuse s’éteint avec la dernière phrase', { skip }, async () => {
  for (const [w, h] of [[390, 844], [844, 390]]) {
    await ouvre(w, h);
    const r = await dans(() => {
      const { fin } = __ui.annonces, tours = () => [fin.querySelectorAll('.feu-tour').length, fin.querySelectorAll('.feu-meurt .feu-tour').length, fin.querySelectorAll('.vacille').length];
      __ui.annonces.montreFin({ titre: 'x', lignes: __coeur.INTRO, eteint: __coeur.INTRO.length - 1 });
      const intro = tours(), quand = parseFloat(fin.querySelector('.feu-meurt').style.getPropertyValue('--d')), phrase = parseFloat([...fin.querySelectorAll('p')].at(-1).style.getPropertyValue('--d'));
      fin.classList.add('vite');
      const nuit = getComputedStyle(fin.querySelector('.feu-meurt')).opacity;
      __ui.annonces.montreFin({ titre: 'x', lignes: ['x'] });
      return { intro, apres: quand > phrase && quand < phrase + 1.5, nuit, ailleurs: tours() };
    });
    assert.deepEqual(r, { intro: [5, 1, 0], apres: true, nuit: '0', ailleurs: [5, 0, 1] }, `${w}x${h}`);
  }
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

/** Ces scènes de demo/interface-monde.js tiennent-elles à l'écran, dans 7 formats ? Rien de coupé, rien dehors, rien de trop petit pour le doigt. */
async function tient(noms) {
  const toutes = [];
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [667, 375], [915, 412], [800, 360], [640, 360]]) {
    await ouvre(w, h);
    for (const nom of noms) {
      const fautes = await dans(async (n) => {
        const suite = { tiroir: 'calme', 'dialogue-proposer': 'dialogue', 'journal-histoire': 'journal', royaume: 'carte', promotion: 'promotion-parole' }[n];
        for (const x of [suite, n]) if (x) await __shots.find((s) => s.name.replace(/-(portrait|paysage)$/, '') === x).run();
        const out = [], W = innerWidth, H = innerHeight;
        const vus = (e) => { for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (p.inert || c.display === 'none' || c.visibility === 'hidden' || c.opacity === '0') return false; } return true; };
        for (const b of document.querySelectorAll('#ui button')) {
          if (!vus(b)) continue;
          const r = b.getBoundingClientRect(), defile = b.closest('.defile, .menu, .journal-corps, .talent-detail, .carte-legende'), qui = `${n} ${b.className} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`;
          if (r.width < 43.5 || r.height < 43.5) out.push(`petit : ${qui}`);
          if (r.left < -0.5 || r.right > W + 0.5 || (!defile && (r.top < -0.5 || r.bottom > H + 0.5))) out.push(`dehors : ${qui}`);
        }
        for (const e of document.querySelectorAll('.page:not([hidden]) p, .page:not([hidden]) h2, .page:not([hidden]) h3, .page:not([hidden]) .bascule button, .parole p, .parole h3, .fin p, .rideau h2, .annonce strong')) {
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
}
test('tout tient à l’écran et se touche, dans 7 formats', { skip }, () => tient(['calme', 'tiroir', 'chef', 'dialogue-proposer', 'dialogue-rendre', 'dialogue-tableau', 'journal', 'journal-histoire', 'carte', 'royaume', 'talents', 'talents-debut', 'specialisation', 'niveau', 'coffre', 'zone', 'fin', 'pause']));
test('le Guet aussi : sa page à trois grades, le brevet, les relais et la cuisine, dans 7 formats', { skip }, () => tient(['guet-recrue', 'guet-vigie', 'guet-bras-droit', 'promotion', 'relais', 'relais-poster', 'cuisine-guet']));

test('fiche : « Dégâts +8 %, Vie +30 » dit vrai, et l’étiquette tient sans défiler dans 5 formats', { skip }, async () => {
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [667, 375], [640, 360]]) {
    await ouvre(w, h, urlFiche);
    for (const base of ['epee_guet', 'cotte_mailles', 'casque_cuir']) {
      const i = await dans((b) => [...__s.sac].sort((x, y) => y.uid - x.uid).findIndex((o) => o.base === b), base), avant = await dans(() => [__s.hero.force, __s.hero.maxHp]);
      await dans((k) => document.querySelectorAll('.p-poche')[k].click(), i);
      const dit = await mot('.p-etiquette .p-effets'), [, degats, vie] = dit.replace(/−/g, '-').replace(',', '.').match(/^Dégâts ([+-][\d.]+) % ?Vie ([+-]\d+)$/) || assert.fail(dit);
      const p = await dans(() => { const x = document.querySelector('.p-papier'); return x.scrollHeight - x.clientHeight; });
      assert.ok(p <= 1, `${w}x${h} ${base} : il manque ${p} px`);
      await dans(() => document.querySelector('.p-etiquette .p-gros').click());
      const apres = await dans(() => [__s.hero.force, __s.hero.maxHp]);
      assert.ok(Math.abs((apres[0] / avant[0] - 1) * 100 - degats) < 0.51, `${base} : ${dit}, en vrai ${apres[0] / avant[0]}`);
      assert.equal(apres[1] - avant[1], Number(vie), `${base} : ${dit}`);
    }
    // la pièce portée dit ce qu'elle apporte
    await dans(() => document.querySelector('.p-colonne .p-arme').click());
    assert.match(await mot('.p-etiquette .p-effets'), /^Dégâts \+\d+ % ?Vie \+\d+$/);
  }
  assert.deepEqual(erreurs, []);
});

test('sac plein : la récompense d’une quête ou d’un coffre attend aux pieds, et on nous le dit', { skip }, async () => {
  const remplit = () => dans(() => { const s = __etat(); s.mobs.length = 0; while (s.sac.length < __coeur.SAC.places) s.sac.push(__coeur.nouvelObjet(s, 'gants_cuir', 5)); });
  const attendu = 'Sac plein\u00a0: l’objet est à tes pieds.', dites = async () => { const vues = []; for (let i = 0; i < 40 && !vues.some((v) => v?.replace(/\s/g, ' ') === attendu.replace(/\s/g, ' ')); i++) { vues.push(await dans(() => document.querySelector('.annonce.la b, .annonce.la strong')?.textContent ?? null)); await page.waitForTimeout(150); } return vues; };
  // une quête : on choisit, l'objet tombe, l'avis vient quand la conversation est finie
  await dans((faites) => { __partie({ classe: 'soldat', niveau: 4, quetes: { faites }, camp: { grade: 4 } }, ['f14']); const s = __etat(); s.quetes.encours.f14.compte = __coeur.QUETES.f14.buts.map((b) => b.n || 1); __pose(__coeur.QUETES.f14.rend); }, faitesAvant('f14'));
  await remplit();
  await dans(() => { __avance(0.5); __ui.interact(); });
  if (await dans(() => !!document.querySelector('.choix-quete.prete'))) await touche('.choix-quete.prete');
  await jusqua('.lots');
  assert.match(await mot('.lot .lot-effets'), /Dégâts \+.*Vie \+/, 'ce que l’objet change se voit avant de choisir');
  await touche('.lot'); await touche('.parole footer .plein');
  if (await ecran() === 'dialogue') await touche('.parole-fermer');
  assert.equal(await dans(() => __etat().butins.filter((b) => b.garde).length), 1);
  await dans(() => __avance(0.3, false));
  assert.ok((await dites()).at(-1)?.startsWith('Sac plein'), 'quête');
  // un coffre
  await ouvre(390, 844);
  await dans(() => { __partie({ classe: 'soldat', niveau: 4, ouvert: true }); const s = __etat(), c = s.coffres[0]; s.hero.x = c.x + 1; s.hero.z = c.z; });
  await remplit();
  await dans(() => { __avance(0.3); __ui.interact(); if (!__etat().butins.length) __coeur.interagit(__etat()); __avance(0.3, false); });
  assert.equal(await dans(() => __etat().butins.length), 1);
  assert.ok((await dites()).at(-1)?.startsWith('Sac plein'), 'coffre');
  assert.deepEqual(erreurs, []);
});

test('journal : on peut abandonner un à-côté, après une question ; jamais l’histoire', { skip }, async () => {
  for (const [w, h] of [[390, 844], [844, 390], [640, 360]]) {
    await ouvre(w, h);
    await dans((faites) => { __partie({ niveau: 3, quetes: { faites } }, ['g3', 'f7', 'f6']); __ui.openPage('journal', 'g3'); }, faitesAvant('g3'));
    await page.waitForTimeout(350);
    assert.equal(await dans(() => !!document.querySelector('.journal-abandon')), false, 'l’histoire ne s’abandonne pas');
    await dans(() => { __ui.openPage('journal'); __ui.openPage('journal', 'f7'); });
    await page.waitForTimeout(350);
    await touche('.journal-abandon button');
    assert.match(await mot('.journal-abandon'), /Abandonner cette quête.*Garder/);
    await touche('.journal-abandon button');                       // « Garder »
    assert.deepEqual(await dans(() => [Object.keys(__etat().quetes.encours), document.querySelectorAll('.journal-abandon button').length]), [['g3', 'f7', 'f6'], 1]);
    await touche('.journal-abandon button'); await touche('.journal-abandon .sur');
    assert.deepEqual(await dans(() => [Object.keys(__etat().quetes.encours), !!document.querySelector('.journal-quete[data-id="f7"]'), __ui.screen]), [['g3', 'f6'], false, 'carnet'], `${w}x${h}`);
    assert.equal(await dans(() => { __avance(0.3, false); return __coeur.disponible(__etat(), 'f7'); }), true, 'on pourra la reprendre');
  }
  assert.deepEqual(erreurs, []);
});

test('un chef qui nous a battu : une phrase sur l’écran de mort, puis une pastille à côté de son nom, sans rien pousser', { skip }, async () => {
  const face = () => dans(() => { const s = __etat(), m = s.mobs.find((x) => x.espece === 'capitaine'); Object.assign(s.hero, { x: m.x, z: m.z - 5, yaw: 0 }); m.mode = 'chase'; __coeur.selectTarget(s, m.id); __avance(0.2, false); });
  const meurt = () => dans(() => { const s = __etat(); for (let i = 0; i < 60 && s.hero.alive; i++) { s.hero.hp = 1; __avance(0.5, false); } __avance(1.6, false); });
  const large = () => dans(() => { const c = document.querySelector('.cadre.cible'); return [c.offsetLeft, c.offsetWidth]; });
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [640, 360]]) {
    await ouvre(w, h);
    await dans(() => { __partie({ classe: 'soldat', spe: 'lame', niveau: 14, zone: 'cols', camp: {}, quetes: { faites: [], encours: { c8: { compte: [0, 0] } } } }); });
    await face();
    assert.equal(await mot('.cible .sait'), '', 'rien tant qu’il ne nous a pas battu');
    const avant = await large();
    await meurt();
    assert.equal(await ecran(), 'mort');
    assert.match(await mot('.mort .lecon'), /^Tu commences à lire ses gestes\. ▲1Aubin Vaur : /);
    await page.waitForTimeout(700);
    await touche('.mort .gros');                              // le bouton se touche toujours
    await dans(() => { const s = __etat(), m = s.mobs.find((x) => x.espece === 'capitaine'); __coeur.revive(s); Object.assign(m, { x: m.homeX, z: m.homeZ, mode: 'idle' }); __avance(0.2); });
    await face();
    assert.match(await mot('.cible .sait'), /^Tu connais ses gestes.*▲1$/);
    assert.deepEqual(await large(), avant, 'le cadre du chef ne bouge pas');
    const [g, d, gene] = await dans(() => { const p = document.querySelector('.sait .puce').getBoundingClientRect(), b = document.querySelector('.boussole').getBoundingClientRect(); return [p.left, p.right, p.right > b.left && p.left < b.right && p.bottom > b.top && p.top < b.bottom]; });
    assert.ok(g >= 0 && d <= w && !gene, `${w}x${h} : la pastille tient à l’écran, à côté de la boussole (${g} à ${d})`);
    await meurt();
    assert.match(await mot('.mort .lecon'), /▲2/);
  }
  // tomber sous un monstre ordinaire n'apprend rien
  await dans(() => { __partie({ classe: 'soldat', niveau: 1, ouvert: true }); const s = __etat(), m = s.mobs.find((x) => x.espece === 'loup'); Object.assign(s.hero, { x: m.x, z: m.z - 1.5, yaw: 0 }); m.mode = 'chase'; });
  await meurt();
  assert.equal(await ecran(), 'mort');
  assert.equal(await dans(() => document.querySelector('.mort .lecon').hidden), true);
  assert.deepEqual(erreurs, []);
});

// ───────────────────────── Le Guet ─────────────────────────
test('le récit a une phrase pour chaque quête d’histoire, et elles ne sont pas trop longues pour la page', { skip }, async () => {
  const histoire = coeur.ORDRE_QUETES.filter((id) => coeur.QUETES[id].histoire);
  for (const [i, id] of histoire.entries()) {
    const [n, dernier] = await dans(([q, faites]) => { __partie({ zone: q, niveau: 14, spe: 'rempart', quetes: { faites } }); __ui.openPage('journal'); document.querySelectorAll('.journal .bascule button')[2].click(); const l = [...document.querySelectorAll('.recit:not(.notes) p')].map((p) => p.textContent); __ui.openPage('journal'); return [l.length, l.at(-1)]; }, [coeur.QUETES[id].zone, histoire.slice(0, i + 1)]);
    assert.equal(n, coeur.INTRO.length + i + 1, `${id} : pas de phrase dans le récit`);
    assert.ok(dernier.length > 40 && dernier.length < 240, `${id} : ${dernier.length} lettres`);
  }
});

test('page « Le Guet » : la renommée et ce qui manque ; du grade d’après, tout ; des suivants, le nom', { skip }, async () => {
  const lit = (faites, camp) => dans(([f, c]) => {
    __partie({ niveau: 5, quetes: { faites: f }, camp: c }); __ui.openPage('journal'); const bout = [...document.querySelectorAll('.journal .bascule button')].at(-1); bout.click();
    const mots = (e) => e?.textContent.replace(/\s+/g, ' ').trim() ?? null, tous = (q) => [...document.querySelectorAll(q)];
    const r = { bout: mots(bout), point: bout.classList.contains('prete'), grade: mots(document.querySelector('.guet-tete h3')), renom: mots(document.querySelector('.renom p')), barre: document.querySelector('.renom-barre i').style.width, suite: mots(document.querySelector('.guet-suite')),
      echelle: tous('.echelle li').map((l) => [l.className, l.querySelectorAll('p').length]), noms: mots(document.querySelector('.echelle')), choix: tous('.guet-choix button').length, veille: mots(document.querySelector('.guet-relais')) };
    __ui.openPage('journal'); return r;
  }, [faites, camp]);
  const { GRADES } = coeur, r = await lit(faitesAvant('g1'), {});
  const n = faitesAvant('g1').reduce((t, id) => t + coeur.renomDe(id), 0), but = GRADES[1].renom;
  assert.deepEqual([r.bout, r.grade, r.renom, r.barre, r.point, r.choix, r.veille], ['Le Guet', 'Recrue', `${n} de renomméeGarde : ${but}`, `${Math.round((n / but) * 100)}%`, false, 0, null]);
  assert.equal(r.suite, `Il te manque ${but - n} de renommée. Rends des quêtes.`);
  assert.deepEqual(r.echelle, [['actuel', 2], ['prochain', 2], ['cache', 0], ['cache', 0], ['cache', 0], ['cache', 0]]);
  for (const g of GRADES) { assert.ok(r.noms.includes(g.nom), g.nom); assert.equal(r.noms.includes(g.charge.replace(/\s+/g, ' ')), g.rang < 2, `${g.nom} : sa charge`); }
  // assez de renommée : on va voir Brune, et l'onglet le dit
  const p = await lit(faitesAvant('f4'), {});
  assert.match(p.suite, /^Va voir la sergente Brune/); assert.equal(p.point, true);
  // la renommée ne suffit pas toujours : il faut aussi une quête
  assert.match((await lit(faitesAvant('g3'), { grade: 2 })).suite, /il faut rendre « Trois volontaires »/);
  assert.match((await lit(faitesAvant('f8'), { grade: 4 })).suite, /^Il ne reste qu’à rendre « La lanterne d’Adèle »/);
  // qui veille où, dès qu'on a des lanternes ; et tout en haut, plus rien à atteindre
  assert.match((await lit(faitesAvant('f5'), { grade: 3, relais: { relais_coupes: 'odon', relais_mare: 'lanterne' } })).veille, /Odon y veille.*personne à côté.*Il te reste 1 lanterne à planter/);
  const haut = await lit(faitesAvant('m1'), { grade: 5 });
  assert.deepEqual([haut.grade, haut.barre, haut.point, haut.echelle.map((x) => x[0]).join()], ['Émissaire', '100%', false, 'gagne,gagne,gagne,gagne,gagne,actuel']);
  assert.deepEqual(erreurs, []);
});

test('Bras droit : les couleurs et les remparts se choisissent au doigt, et changent tout de suite', { skip }, async () => {
  for (const [w, h] of [[360, 640], [844, 390]]) {
    await ouvre(w, h);
    await dans((faites) => { __partie({ niveau: 5, quetes: { faites }, camp: { grade: 4 } }); __ui.openPage('journal', 'guet'); }, faitesAvant('f8'));
    const lit = () => dans(() => [__etat().camp.couleur, __etat().camp.rempart, ...[...document.querySelectorAll('.guet-choix [aria-checked=true]')].map((b) => b.getAttribute('aria-label'))]);
    assert.deepEqual(await lit(), ['or', 'chene', 'Or', 'En chêne']);
    await touche('.couleurs button:nth-child(5)');
    await touche('.remparts button:nth-child(2)');
    assert.deepEqual(await lit(), ['violet', 'pierre', 'Violet', 'En pierre'], `${w}x${h}`);
    assert.equal(await dans(() => getComputedStyle(document.querySelector('.guet-tete .fanion')).getPropertyValue('--c')), coeur.COULEURS[4].hex, 'le fanion aussi');
    if (w > h) assert.ok(await dans(() => { const a = document.querySelector('.echelle .actuel').getBoundingClientRect(), d = document.querySelector('.journal-detail').getBoundingClientRect(); return a.top >= d.top && a.bottom <= d.bottom; }), 'couché, notre grade se voit sans défiler, même après un choix');
    await touche('.carnet-fermer');
    assert.deepEqual(await dans(() => { const vus = []; const { update } = __coeur; for (const e of update(__etat(), {}, 0.05)) vus.push(e.type); return vus.filter((t) => t === 'camp_choix').length; }), 2, 'le camp l’apprend dès qu’on referme');
  }
  assert.deepEqual(erreurs, []);
});

test('un nouveau grade : Brune parle, on reçoit son brevet ; partir avant le merci ne perd rien', { skip }, async () => {
  const vaVoir = () => dans(() => { __pose('brune'); __avance(0.4); __ui.interact(); });
  await dans((faites) => { __partie({ niveau: 2, quetes: { faites }, camp: {} }); }, faitesAvant('f4'));
  await vaVoir();
  const { dit, charge, avantage } = coeur.GRADES[1], net = (t) => t.replace(/\s+/g, ' ');
  assert.ok((await mot('.parole-corps')).includes(net(dit[0])), 'ses mots d’abord');
  // on s'en va au milieu, puis devant le brevet : rien n'est donné, et tout recommence
  await touche('.parole-fermer');
  assert.deepEqual(await dans(() => [__ui.screen, __etat().camp.grade]), ['jeu', 0]);
  await vaVoir();
  await jusqua('.brevet');
  const page = await mot('.brevet');
  for (const t of ['Garde du Guet', 'Ta charge', net(charge), 'Ce que tu gagnes', net(avantage)]) assert.ok(page.includes(t), `${t} : ${page}`);
  assert.equal(await mot('.parole footer .plein'), 'Merci, Brune');
  await touche('.parole-fermer');
  assert.equal(await dans(() => __etat().camp.grade), 0);
  await vaVoir();
  assert.ok((await mot('.parole-corps')).includes(net(dit[0])), 'elle recommence');
  await jusqua('.brevet');
  await page_attend();
  await touche('.parole footer .plein');
  // puis la conversation reprend : la quête suivante est là, et on peut la prendre
  assert.deepEqual(await dans(() => [__ui.screen, __etat().camp.grade, !!document.querySelector('.brevet')]), ['dialogue', 1, false]);
  await jusqua('.parole .buts');
  assert.match(await mot('.parole'), new RegExp(coeur.QUETES.f4.titre));
  assert.deepEqual(erreurs, []);
});
/** Le brevet ne se referme pas du toucher qui l'a fait venir : il attend une demi-seconde. */
const page_attend = () => page.waitForTimeout(550);

test('un grade gagné en rendant une quête à Brune : elle le donne dans la foulée', { skip }, async () => {
  await dans((faites) => { __partie({ niveau: 2, quetes: { faites }, camp: {} }, ['g1']); const s = __etat(); s.quetes.encours.g1.compte = __coeur.QUETES.g1.buts.map((b) => b.n || 1); __pose('brune'); __avance(0.4); __ui.interact(); }, faitesAvant('g1'));
  for (let i = 0; i < 12 && !(await dans(() => __etat().quetes.faites.includes('g1'))); i++) { if (await dans(() => !!document.querySelector('.lot') && !document.querySelector('.lot[aria-pressed=true], .lot.choisi, .lot.pris'))) await touche('.lot'); await touche(await dans(() => !!document.querySelector('.choix-quete.prete')) ? '.choix-quete.prete' : await dans(() => !!document.querySelector('.parole footer .plein')) ? '.parole footer .plein' : '.parole footer .papier-btn'); }
  assert.deepEqual(await dans(() => [__ui.screen, __etat().quetes.faites.includes('g1'), __etat().camp.grade]), ['dialogue', true, 0]);
  await jusqua('.brevet'); await page_attend(); await touche('.parole footer .plein');
  assert.equal(await dans(() => __etat().camp.grade), 1);
  assert.deepEqual(erreurs, []);
});

test('après le brevet, la suite de l’histoire s’enchaîne : l’Émissaire est envoyé au marais, sans liste à trier', { skip }, async () => {
  // dernière quête rendue, grade d'avant, ce que Brune propose ensuite, combien de quêtes elle aurait mises en liste
  for (const [derniere, grade, suite, combien] of [['f9', 4, 'm1', 4], ['g4', 3, 'f5', 1], ['g2', 1, 'g3', 1]]) {
    const faites = coeur.ORDRE_QUETES.slice(0, coeur.ORDRE_QUETES.indexOf(derniere) + 1).filter((id) => coeur.QUETES[id].histoire);
    await dans((o) => { __partie({ niveau: 6, ...o }); __pose('brune'); __avance(0.4); __ui.interact(); }, { quetes: { faites }, camp: { grade } });
    await jusqua('.brevet'); await page_attend(); await touche('.parole footer .plein');
    const [proposees, lignes, debut] = await dans((id) => [__coeur.quetesDuPnj(__etat(), 'brune').proposees, document.querySelectorAll('.choix-quete').length, __coeur.textesDe(__etat(), id, 'propose')[0]], suite);
    assert.deepEqual([proposees[0], proposees.length, lignes], [suite, combien, 0], derniere);
    assert.ok((await mot('.parole-corps')).includes(debut.slice(0, 24).replace(/\s+/g, ' ')), `${suite} : ses mots à elle`);
    await jusqua('.parole .buts');
    assert.ok((await mot('.parole h3')).startsWith(coeur.QUETES[suite].titre));
    await touche('.parole footer .plein');
    assert.deepEqual(await dans((id) => [__ui.screen, !!__etat().quetes.encours[id]], suite), ['jeu', true]);
  }
  assert.deepEqual(erreurs, []);
});

test('le brevet laisse voir la personne qui le donne : pas trop haut debout, à droite couché', { skip }, async () => {
  for (const [L, H, part, encoche] of [[390, 844, 0.56], [360, 640, 0.6], [844, 390, 1], [640, 360, 1], [640, 360, 1, true]]) {
    await ouvre(L, H, encoche ? `${url}#encoche` : url);
    for (const [derniere, grade] of [['g1', 0], ['g3', 2], ['f9', 4]]) {      // le plus court, les deux plus longs
      await dans((o) => { __partie({ niveau: 6, ...o }); __pose('brune'); __avance(0.4); __ui.interact(); for (let i = 0; i < 8 && !document.querySelector('.brevet'); i++) document.querySelector('.parole footer .papier-btn').click(); }, { quetes: { faites: coeur.ORDRE_QUETES.slice(0, coeur.ORDRE_QUETES.indexOf(derniere) + 1).filter((id) => coeur.QUETES[id].histoire) }, camp: { grade } });
      await page.waitForTimeout(650);
      const m = await dans(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), p = r('.dialogue .parole'), b = r('.dialogue footer .plein'), f = getComputedStyle(document.querySelector('.brevet dd')); return { haut: p.height / innerHeight, gauche: p.left / innerWidth, sommet: p.top, bouton: b.height, police: parseFloat(f.fontSize), bas: innerHeight - p.bottom }; }), ou = `${L}×${H}${encoche ? ' encoche' : ''}, grade ${grade + 1} : ${JSON.stringify(m)}`;
      assert.ok(m.haut <= part && m.sommet >= 4 && m.bas >= 0, ou);
      if (L > H) assert.ok(m.gauche >= 0.45, `la moitié gauche reste libre, ${ou}`);
      assert.ok(m.bouton >= 43.5 && m.police >= 14, ou);
    }
  }
  assert.deepEqual(erreurs, []);
});

test('Le Guet, couché : les couleurs, les remparts et qui veille où se voient sans défiler', { skip }, async () => {
  for (const [L, H] of [[844, 390], [640, 360]]) {
    await ouvre(L, H);
    for (const [grade, avant] of [[2, 'f5'], [4, 'f9'], [5, 'm1']]) {
      await dans(([g, faites]) => { __partie({ niveau: 6, quetes: { faites }, camp: { grade: g, relais: { relais_coupes: 'odon', relais_mare: 'petit_luc', relais_nord: 'lanterne' } } }); __ui.openPage('journal', 'encours'); __ui.openPage('journal', 'guet'); }, [grade, faitesAvant(avant)]);
      await page.waitForTimeout(350);
      const m = await dans(() => {
        const vu = (x) => { const c = x.closest('.defile').getBoundingClientRect(), r = x.getBoundingClientRect(); return r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && r.left >= c.left - 1 && r.right <= c.right + 1; };
        const tous = (q) => [...document.querySelectorAll(`.journal ${q}`)], mots = tous('.guet *').filter((x) => x.getClientRects().length && [...x.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
        return { caches: tous('.guet-tete, .renom, .couleurs button, .remparts button, .guet-relais h4, .guet-relais li').filter((x) => !vu(x)).map((x) => x.className || x.textContent), n: tous('.couleurs button, .remparts button').length, veille: tous('.guet-relais li').length,
          petits: tous('.guet button').filter((x) => { const r = x.getBoundingClientRect(); return r.width < 43.9 || r.height < 43.9; }).length, fins: mots.filter((x) => parseFloat(getComputedStyle(x).fontSize) < 11).length, deborde: tous('.renom p').some((x) => x.scrollWidth > x.clientWidth + 1) };
      });
      if (H < 380 && grade === 5) assert.ok(m.caches.length <= 1 && m.caches.every((x) => /mare/.test(x)), 'le plus petit écran, le plus long des grades : la troisième lanterne dépasse, le bord s’estompe'); else assert.deepEqual(m.caches, [], `${L}x${H}, grade ${grade}`);
      delete m.caches;
      assert.deepEqual(m, { n: grade >= 4 ? 8 : 0, veille: 3, petits: 0, fins: 0, deborde: false }, `${L}x${H}, grade ${grade}`);
    }
  }
  assert.deepEqual(erreurs, []);
});

test('la pause et l’histoire : s’il en reste plus bas, le bord s’estompe ; les rivets ne bougent pas', { skip }, async () => {
  for (const [L, H] of [[360, 640], [640, 360]]) {
    await ouvre(L, H); await chargee();
    await dans(() => __ui.openMenu()); await page.waitForTimeout(350);
    const m = await dans(() => { const c = document.querySelector('.planche-corps'), rivets = () => [...document.querySelectorAll('.planche .coin')].map((x) => { const r = x.getBoundingClientRect(); return `${r.left},${r.top}`; }).join(' '), avant = rivets(), flou = c.classList.contains('encore'); c.scrollTop = 1e4; return { reste: c.scrollHeight > c.clientHeight + 6, flou, meme: rivets() === avant, large: c.scrollWidth <= c.clientWidth }; });
    assert.deepEqual(m, { reste: true, flou: true, meme: true, large: true }, `${L}x${H}`);
    await page.waitForFunction(() => !document.querySelector('.planche-corps').classList.contains('encore'));       // tout en bas : plus rien à annoncer
    await dans(() => { __ui.closeMenu(); __ui.openPage('journal', 'histoire'); });
    assert.ok(await dans(() => [...document.querySelectorAll('.journal-corps, .journal-corps .defile')].some((x) => x.classList.contains('encore') && x.scrollHeight > x.clientHeight + 6)), `l’histoire, ${L}x${H}`);
    await dans(() => __ui.openPage('journal', 'encours'));
  }
  assert.deepEqual(erreurs, []);
});

test('le grade le plus long se lit en entier, dans la fiche et dans le registre', { skip }, async () => {
  for (const [L, H] of [[390, 844], [360, 640], [844, 390], [640, 360]]) {
    await ouvre(L, H, urlFiche);
    await dans(() => { __fiche.ferme(); window.__plus = { niveau: 15, grade: 3 }; __fiche.ouvre(); }); await page.waitForTimeout(300);
    const f = await dans(() => { const e = document.querySelector('.pe-fiche .p-etat'), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), x = [...document.querySelectorAll('.pe-fiche button')].map((b) => b.getBoundingClientRect()).filter((b) => b.width && b.top < 40 && b.left > t.left).sort((a, b) => a.left - b.left)[0]; return { dit: e.textContent.replace(/\s/g, ' '), lignes: r.getClientRects().length <= 2, libre: t.right <= x.left, bas: [...document.querySelectorAll('.p-colonne > *')].every((c) => c.getBoundingClientRect().bottom <= innerHeight - 3) }; });
    assert.deepEqual(f, { dit: 'Chef de ronde du Guet, niveau 15', lignes: true, libre: true, bas: true }, `${L}x${H}`);
    await ouvre(L, H, urlPerso);
    await dans(() => { for (const p of __parties) Object.assign(p, { niveau: 15, grade: 3 }); __titre.ouvre(); }); await page.waitForTimeout(100);
    const t = await dans(() => [...document.querySelectorAll('.pe-titre .p-mots > .p-etat')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); const a = r.getBoundingClientRect(), b = e.parentNode.getBoundingClientRect(); return [e.textContent.replace(/\s/g, ' '), a.right <= b.right + 1 && a.bottom <= b.bottom + 1]; }));
    assert.deepEqual(t, Array(2).fill(['Chef de ronde du Guet, niveau 15', true]), `registre, ${L}x${H}`);
  }
  assert.deepEqual(erreurs, []);
});

test('un relais : planter, poster, rappeler ; la feuille se ferme de toutes les façons, et ne s’ouvre pas avant l’heure', { skip }, async () => {
  const va = (id) => dans((x) => { const r = __coeur.ZONES.foret.relais.find((o) => o.id === x); Object.assign(__etat().hero, { x: r.x + 1, z: r.z + 1 }); __avance(0.4); __ui.interact(); __avance(0.1, false); return __ui.screen; }, id);
  const choix = () => dans(() => [...document.querySelectorAll('.relais .choix-quete b')].map((b) => b.textContent)), la = () => dans(() => [__ui.screen, document.querySelector('.relais').classList.contains('ouvert')]);
  // Garde : le poteau est là, mais on n'a pas de lanternes
  await dans((faites) => { __partie({ niveau: 3, quetes: { faites }, camp: { grade: 1 } }); }, faitesAvant('g3'));
  assert.equal(await va('relais_coupes'), 'jeu');
  // Vigie : on plante, et c'est fini
  await dans((faites) => { __partie({ niveau: 3, quetes: { faites }, camp: { grade: 2 } }); }, faitesAvant('g3'));
  assert.equal(await va('relais_coupes'), 'relais');
  assert.deepEqual([await mot('.relais-mot'), await choix()], ['Il te reste 3 lanternes.', ['Planter une lanterne']]);
  await touche('.relais .papier-btn'); assert.deepEqual(await la(), ['jeu', false]);
  await va('relais_coupes'); await touche('.relais .parole-fermer'); assert.deepEqual(await la(), ['jeu', false]);
  await va('relais_coupes'); await page.waitForTimeout(350); await page.touchscreen.tap(195, 120); await page.waitForTimeout(40); assert.deepEqual(await la(), ['jeu', false], 'toucher à côté');
  await va('relais_coupes'); await touche('.relais .choix-quete');
  assert.deepEqual([await la(), await dans(() => __etat().camp.relais)], [['jeu', false], { relais_coupes: 'lanterne' }]);
  // Chef de ronde : on plante, et l'on peut poster quelqu'un sans rouvrir la feuille ; puis on le rappelle
  await dans((faites) => { __partie({ niveau: 4, quetes: { faites }, camp: { grade: 3 } }); }, faitesAvant('f5'));
  await va('relais_coupes'); await touche('.relais .choix-quete');
  assert.deepEqual(await la(), ['relais', true]);
  assert.deepEqual((await choix()).filter((t) => /^Poster/.test(t)).length, 3);
  await page.waitForTimeout(450); await touche('.relais .choix-quete:nth-child(3)');
  const qui = await dans(() => __etat().camp.relais.relais_coupes);
  assert.ok(coeur.RECRUES.includes(qui), qui);
  await va('relais_coupes');
  assert.equal(await mot('.relais header small'), `${coeur.PNJS[qui].nom} veille ici`);
  await touche('.relais .choix-quete');
  assert.equal(await dans(() => __etat().camp.relais.relais_coupes), 'lanterne');
  assert.deepEqual(erreurs, []);
});

test('un quatrième relais : on nous dit quoi faire de nos lanternes, et la feuille se ferme', { skip }, async () => {
  await dans((faites) => { const s = __partie({ niveau: 4, quetes: { faites }, camp: { grade: 3, relais: Object.fromEntries(__coeur.ZONES.foret.relais.slice(0, 3).map((r) => [r.id, 'lanterne'])) } }); __ui.onEvent({ type: 'relais_ouvre', id: __coeur.ZONES.foret.relais[3].id }, s); }, faitesAvant('f5'));
  assert.equal(await ecran(), 'relais');
  assert.equal(await mot('.relais-mot'), 'Tes trois lanternes sont déjà plantées. Va en reprendre une, et reviens.');
  assert.equal(await dans(() => document.querySelectorAll('.relais .choix-quete').length), 0);
  await page.waitForTimeout(350); await touche('.relais .parole-fermer');
  assert.equal(await ecran(), 'jeu');
  assert.deepEqual(erreurs, []);
});

// ───────── Une partie d'avant le camp ─────────
test('la page de reprise : trois lignes au plus, vraies pour cette partie, et rien pour une partie neuve', () => {
  const dite = (faites, rattrape, o = {}) => { const s = coeur.createGame({ seed: 7, quetes: { faites }, camp: { grade: rattrape?.grade || 0 }, ...o }); s.monde.rattrape = rattrape; return reprise(s); };
  assert.equal(dite([], undefined), null); assert.equal(dite(faitesAvant('g3'), null), null);
  // le début : le camp a perdu ses murs ; Perrine n'est dite sur la route que si elle y est
  for (const [faites, perrine] of [[['f1'], /quelque part sur la route/], [['f1', 'f2'], /roue cassée/], [['f1', 'f2', 'f3'], null]]) {
    const p = dite(faites, { grade: 0, ajoutees: [], debut: true }), tout = p.lignes.join(' ');
    assert.equal(p.titre, 'Le camp est à rebâtir'); assert.ok(p.lignes.length <= 3);
    if (perrine) assert.match(tout, perrine); else assert.doesNotMatch(tout, /Perrine/);
  }
  // le tableau n'a brûlé que s'il n'est pas là : un contrat en cours l'a gardé debout
  assert.match(dite(['f1'], { grade: 0, ajoutees: [], debut: true }).lignes[0], /Le tableau a brûlé avec/);
  assert.match(dite(['f1'], { grade: 0, ajoutees: [], debut: true }, { quetes: { faites: ['f1'], encours: { kf1: { compte: [1] } } } }).lignes[0], /Le tableau a tenu bon/);
  // plus loin : ce qui est bâti, qui est venu, le grade
  for (const [fin, grade, la, pas] of [['g2', 1, [/Colin le bûcheron a rejoint/, /Garde du Guet/], /forge|tour|remparts|recrues/], ['f5', 4, [/une forge et une tour de guet/, /Colin le bûcheron, Mahaut la forgeronne et trois recrues ont/, /Bras droit du Guet/], /remparts/], ['m1', 5, [/une forge, une tour de guet et des remparts/, /Émissaire du Guet/], /absent/]]) {
    const p = dite(faitesAvant(fin), { grade, ajoutees: ['g1'], debut: false }), tout = p.lignes.join('\n');
    assert.ok(p.lignes.length <= 3, fin); for (const x of la) assert.match(tout, x, fin); assert.doesNotMatch(tout, pas, fin);
  }
  // f2 ou f3 sautée : ce qu'elle a donné se dit, sans une ligne de plus
  const donne = [{ id: 'f3', xp: 95, objet: { base: 'jambieres_cuir', score: 6, rarete: 'commun' } }];
  for (const [fin, r] of [['g1', { grade: 0, debut: true }], ['g2', { grade: 1, debut: false }], ['f5', { grade: 4, debut: false }], ['m1', { grade: 5, debut: false }]]) {
    const p = dite(faitesAvant(fin), { ajoutees: ['f3'], donne, ...r });
    assert.equal(p.lignes.length, 3, fin); assert.match(p.lignes[1], /^«\sQuarante-deux saucisses\s» s’est faite sans toi\. Ta part quand même\s: Jambières de cuir, et 95\spoints d’expérience\.$/u, fin);   // \s : des espaces insécables (voir fr)
  }
});
test('la page de reprise tient à l’écran, et le Journal dit quelles quêtes ont été faites sans nous', { skip }, async () => {
  const s = coeur.createGame({ seed: 7, quetes: { faites: faitesAvant('m1') } }); s.monde.rattrape = { grade: 5, ajoutees: ['f3', 'g1'], debut: false, donne: [{ id: 'f3', xp: 95, objet: { base: 'epaulieres_encre', score: 26, rarete: 'inhabituel' } }] };
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [640, 360]]) {
    await ouvre(w, h);
    await dans((p) => { __partie({ niveau: 5 }); __ui.story({ theme: 'foret', ...p }); document.querySelector('.fin').classList.add('vite'); }, reprise(s));
    await page.waitForTimeout(400);
    const [bas, haut, dessous] = await dans(() => { const t = document.querySelector('.fin-texte').getBoundingClientRect(), b = document.querySelector('.fin .gros').getBoundingClientRect(); return [b.bottom <= innerHeight, t.top >= 0, t.bottom <= b.top]; });
    assert.deepEqual([bas, haut, dessous], [true, true, true], `${w}x${h}`);
    assert.equal(await dans(() => document.querySelectorAll('.fin .paysage > g > g').length), 1, 'une seule tour');
    await touche('.fin .gros');
    assert.equal(await ecran(), 'jeu');
  }
  await dans((faites) => { const g = __partie({ niveau: 4, quetes: { faites } }); g.camp.rattrapees = ['g1', 'g2']; __ui.badge('journal', true); __ui.openPage('journal', 'faites'); }, faitesAvant('g3'));
  const sous = (id) => mot(`.journal-quete[data-id="${id}"] span small`);
  assert.equal(await sous('g2'), 'Faite sans toi'); assert.match(await sous('f4'), /^Pour /);
  assert.equal(await dans(() => document.querySelector('.tiroir-case[data-id="journal"]').classList.contains('neuf')), false, 'ouvrir le Journal éteint son point rouge');
  assert.deepEqual(erreurs, []);
});

test('titre : une copie de secours et une place abîmée se disent en entier, dans 4 formats', { skip }, async () => {
  for (const [w, h] of [[390, 844], [360, 640], [844, 390], [640, 360]]) {
    await ouvre(w, h, urlPerso);
    await dans(() => { __parties[0].secours = true; __parties[0].date += 1; window.__abimee = 2; __titre.ouvre(); });
    const r = await dans(() => ['.p-choisie .p-secours', '.p-vide .p-ou'].map((q) => { const e = document.querySelector(q); return [e?.textContent, !!e && e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1 && (q.includes('vide') || e.getBoundingClientRect().top >= e.previousElementSibling.previousElementSibling.getBoundingClientRect().bottom - 1)]; }));
    assert.deepEqual(r, [['La dernière était abîmée\u00a0: voici celle d’avant.', true], ['Une partie abîmée était ici.', true]], `${w}x${h}`);
    assert.equal(await dans(() => document.querySelectorAll('.p-vide .p-ou').length), 1);
  }
  assert.deepEqual(erreurs, []);
});

test('la cuisine de Perrine : un Garde voit l’ancien prix barré, et paie le nouveau', { skip }, async () => {
  const cuisine = (grade) => dans(([g, faites]) => {
    const s = __partie({ niveau: 3, pieces: 100, repas: 2, quetes: { faites }, camp: { grade: g } }); __pose('perrine'); __ui.talk({ ...__coeur.dialogue(s, 'perrine'), proposees: [], encours: [], pretes: [] });
    const b = [...document.querySelectorAll('.choix-quete.vendre')].find((x) => /manger/.test(x.textContent)), dit = b.textContent; b.click();
    return [dit, document.querySelector('.du-guet')?.textContent ?? null, document.querySelector('.parole footer .plein').textContent].map((t) => t && t.replace(/\s+/g, ' '));
  }, [grade, faitesAvant('g2')]);
  const plein = coeur.prixRepas('foret'), moitie = coeur.prixRepas('foret', { camp: { grade: 1 } });
  assert.deepEqual(await cuisine(0), [`Acheter à manger${plein} pièces le repas, tu en as 2`, null, `1 repas : ${plein} pièces`]);
  assert.deepEqual(await cuisine(1), [`Acheter à manger${plein} ${moitie} pièces le repas, tu en as 2`, `Prix du Guet : ${plein} ${moitie} pièces le repas`, `1 repas : ${moitie} pièces`]);
  await touche('.parole footer .plein');
  assert.deepEqual(await dans(() => [__etat().pieces, __etat().repas]), [100 - moitie, 3]);
  assert.deepEqual(erreurs, []);
});
