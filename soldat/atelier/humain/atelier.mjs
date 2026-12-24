// Fabrique les pièces de la race humaine dans Node (plusieurs à la fois) et les range dans pieces.js, que la page lit.
//   node atelier/humain/atelier.mjs                 toutes les pièces qui manquent
//   node atelier/humain/atelier.mjs homme/tete      refait celles dont le nom contient ce texte (plusieurs textes possibles)
//   node atelier/humain/atelier.mjs --tout          refait tout
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), RESERVE = join(ICI, '../../test-output/atelier/humain/reserve');
const fichier = (id) => join(RESERVE, `${id.replaceAll('/', '~')}.psc`);

if (!isMainThread) {
  const { PIECES } = await import('./catalogue.js'), { serialiser, controler } = await import('../../src/render/sculpt.js');
  parentPort.on('message', (id) => {
    try {
      const t = performance.now(), p = PIECES[id](), c = controler(p);
      const o = serialiser(p);
      writeFileSync(fichier(id), o);
      parentPort.postMessage({ id, tri: p.stats.triangles, brut: p.stats.brut, ms: Math.round(performance.now() - t), octets: o.length, douteuses: c.douteuses, retournes: c.retournes });
    } catch (e) { parentPort.postMessage({ id, erreur: e.stack }); }
  });
} else {
  mkdirSync(RESERVE, { recursive: true });
  const { PIECES } = await import('./catalogue.js'), { compresser } = await import('../../src/render/sculpt.js');
  const args = process.argv.slice(2), tout = args.includes('--tout'), noms = args.filter((a) => !a.startsWith('--')), ids = Object.keys(PIECES);
  const file = ids.filter((id) => tout || !existsSync(fichier(id)) || noms.some((n) => id.includes(n))), t0 = performance.now(), n = Math.min(4, file.length);
  let reste = file.length, mal = 0, somme = 0;
  if (reste) await new Promise((fin) => {
    for (let i = 0; i < n; i++) {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData });
      const suivant = () => { const id = file.shift(); if (id) w.postMessage(id); else w.terminate(); };
      w.on('message', (r) => {
        if (r.erreur) { mal++; console.log(`!! ${r.id} : ${r.erreur}`); } else { somme += r.ms; console.log(`${r.id.padEnd(30)} ${String(r.brut).padStart(7)} → ${String(r.tri).padStart(5)} tri  ${String(r.octets).padStart(6)} o  ${String(r.ms).padStart(5)} ms${r.douteuses ? `  DOUTEUSES ${r.douteuses}` : ''}${r.retournes > 3 ? `  retournés ${r.retournes}` : ''}`); }
        if (--reste === 0) fin();
        suivant();
      });
      w.on('error', (e) => { console.log('ouvrier :', e); process.exit(1); });
      suivant();
    }
  });
  const lus = ids.filter((id) => existsSync(fichier(id))).map((id) => [id, readFileSync(fichier(id))]);
  writeFileSync(join(ICI, 'pieces.js'), `// Fabriqué par atelier.mjs : ne pas modifier à la main.\nexport default {\n${lus.map(([id, o]) => `'${id}':'${o.toString('base64')}'`).join(',\n')}\n};\n`);
  let serre = 0;
  for (const [, o] of lus) serre += (await compresser(o)).length;
  console.log(`${lus.length} pièces, ${Math.round(lus.reduce((s, [, o]) => s + o.length, 0) / 1024)} Ko (${Math.round(serre / 1024)} Ko compressées), ${Math.round((performance.now() - t0) / 1000)} s réelles, ${Math.round(somme / 1000)} s de calcul${mal ? ` — ${mal} ERREUR(S)` : ''}`);
  process.exit(mal ? 1 : 0);
}
