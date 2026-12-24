// Sculpte les pièces d'avance et les range dans banque.json (à lancer avec Node).
//   node proto/c/fab.mjs                 tout
//   node proto/c/fab.mjs tete torse/cuir seulement les clés qui contiennent un de ces mots
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serialiser, enTexte, controler } from '../../src/render/sculpt.js';
import { cles, prendre, remplir } from './banque.js';
import './catalogue.js';

const FICHIER = fileURLToPath(new URL('./banque.json', import.meta.url));
if (isMainThread) {
  const mots = process.argv.slice(2), ref = cles().filter((c) => c.endsWith('/ref'));
  const banque = existsSync(FICHIER) ? JSON.parse(readFileSync(FICHIER, 'utf8')) : {};
  for (const c of Object.keys(banque)) if (!cles().includes(c)) delete banque[c];
  const voulu = cles().filter((c) => !mots.length || mots.some((m) => (m.startsWith('=') ? c === m.slice(1) : c.includes(m))));
  const t0 = performance.now();
  const lot = async (liste, donne) => {   // quatre ouvriers se partagent la liste
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(4, liste.length) }, () => new Promise((ok, non) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: donne });
      const suite = () => (i < liste.length ? w.postMessage(liste[i++]) : w.terminate().then(ok));
      w.on('message', (r) => {
        if (r.erreur) console.log(`${r.cle}  ERREUR ${r.erreur}`);
        else { banque[r.cle] = r.texte; console.log(`${r.cle.padEnd(26)} ${String(r.t).padStart(5)} tri  ${String(r.ms).padStart(6)} ms  ${(r.texte.length / 1365).toFixed(0).padStart(4)} Ko${r.mal}`); }
        suite();
      });
      w.on('error', non); suite();
    })));
  };
  const refs = voulu.filter((c) => ref.includes(c));
  await lot(refs, {});
  await lot(voulu.filter((c) => !ref.includes(c)), Object.fromEntries(ref.filter((c) => banque[c]).map((c) => [c, banque[c]])));
  writeFileSync(FICHIER, JSON.stringify(banque));
  console.log(`${voulu.length} pièces en ${((performance.now() - t0) / 1000).toFixed(1)} s ; banque : ${(JSON.stringify(banque).length / 1e6).toFixed(2)} Mo`);
} else {
  remplir(workerData);
  parentPort.on('message', (cle) => {
    try {
      const t0 = performance.now(), p = prendre(cle), c = controler(p);
      parentPort.postMessage({ cle, texte: enTexte(serialiser(p)), t: p.tri.length / 3, ms: Math.round(performance.now() - t0), mal: `${c.douteuses ? ` douteuses:${c.douteuses}` : ''}${c.retournes > 4 ? ` retournes:${c.retournes}` : ''}` });
    } catch (e) { parentPort.postMessage({ cle, erreur: e.stack }); }
  });
}
