// Outil de dev : regroupe un module de démo, l'ouvre dans Chromium et prend des captures.
//   node scripts/shot.mjs demo/loup.js --out test-output/loup --size 900x600 --dpr 1 [--touch]
// Le module de démo utilise <canvas id="c"> (plein écran) et <div id="ui">, puis définit :
//   window.__shots = [{ name: 'idle', run: async () => { /* prépare et rend l'image */ } }, …]
// `run` doit rendre l'image (renderer.render) juste avant de finir ; créer le renderer avec
// preserveDrawingBuffer:true. Sans __shots, une seule capture après window.__ready = true.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname, basename, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const entry = resolve(args[0]);
const out = resolve(opt('out', join('test-output', basename(entry, '.js'))));
const [width, height] = opt('size', '900x600').split('x').map(Number);
mkdirSync(out, { recursive: true });

const js = await build({ entryPoints: [entry], bundle: true, format: 'esm', write: false, target: 'es2022', nodePaths: [join(RACINE, 'node_modules')], loader: { '.css': 'text', '.woff2': 'dataurl' } });
const css = opt('css') ? readFileSync(opt('css'), 'utf8').replace(/url\((['"]?)\.\.\/\.\.\/assets/g, `url($1${pathToFileURL(join(RACINE, 'assets'))}`) : '';
const html = join(out, '_page.html');
writeFileSync(html, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden;background:#222}#c{width:100%;height:100%;display:block}${css}</style><canvas id="c"></canvas><div id="ui"></div><script type="module">${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);

const req = createRequire(import.meta.url);
let pw;
try { pw = req('playwright'); } catch { pw = createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); }
const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: Number(opt('dpr', 1)), hasTouch: args.includes('--touch'), isMobile: args.includes('--touch') });
const page = await ctx.newPage();
let bad = 0;
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) { bad++; console.log(`[${m.type()}]`, m.text().slice(0, 1500)); } });
page.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.stack || e.message); });
await page.goto(pathToFileURL(html).href);
await page.waitForFunction(() => window.__shots || window.__ready, null, { timeout: 60000 });
const names = await page.evaluate(() => (window.__shots || []).map((s) => s.name));
if (!names.length) await page.screenshot({ path: join(out, 'demo.png') });
for (let i = 0; i < names.length; i++) {
  await page.evaluate((k) => window.__shots[k].run(), i);
  await page.screenshot({ path: join(out, `${names[i]}.png`) });
}
await browser.close();
console.log(`${names.length || 1} capture(s) dans ${out}${bad ? ` — ${bad} erreur(s)` : ''}`);
process.exit(bad ? 1 : 0);
