// Fabrique les pièces de la race humaine dans Node (plusieurs à la fois), puis la banque que la page lit : src/render/races/humain/banque.js.
//   node atelier/humain/atelier.mjs                 toutes les pièces qui manquent, puis la banque
//   node atelier/humain/atelier.mjs homme/tete      refait celles dont le nom contient ce texte (plusieurs textes possibles)
//   node atelier/humain/atelier.mjs --tout          refait tout
//   node atelier/humain/atelier.mjs --oublie x      retire de la réserve les pièces dont le nom contient x (pièce renommée ou abandonnée)
//   node atelier/humain/atelier.mjs --detail        dit combien pèse chaque pièce dans la banque
//   --ouvriers 2                                    nombre de pièces calculées en même temps (4 au plus)
// Deux personnes peuvent le lancer en même temps : chaque fichier est écrit à côté puis renommé, et la banque se refait
// toujours depuis TOUTE la réserve, une seule à la fois (verrou).
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), RESERVE = join(ICI, '../../test-output/atelier/humain/reserve'), BANQUE = join(ICI, '../../src/render/races/humain/banque.js');
const fichier = (id) => join(RESERVE, `${id.replaceAll('/', '~')}.psc`);
const ecrire = (f, o) => { const t = `${f}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`; writeFileSync(t, o); renameSync(t, f); };
/** Un objet tenu a la même vraie taille pour tous : seule la version de l'homme (grandeur nature) sert. */
const inutile = (id) => /^femme\/(arme|bouclier)\//.test(id);

if (!isMainThread) {
  const { PIECES } = await import('./catalogue.js'), { serialiser, controler } = await import('../../src/render/sculpt.js');
  parentPort.on('message', (id) => {
    try {
      const t = performance.now(), p = PIECES[id](), c = controler(p), o = serialiser(p, 1e-4, { range: false });
      ecrire(fichier(id), o);
      parentPort.postMessage({ id, tri: p.stats.triangles, brut: p.stats.brut, ms: Math.round(performance.now() - t), octets: o.length, douteuses: c.douteuses, retournes: c.retournes });
    } catch (e) { parentPort.postMessage({ id, erreur: e.stack }); }
  });
} else {
  mkdirSync(RESERVE, { recursive: true });
  const { PIECES } = await import('./catalogue.js');
  const args = process.argv.slice(2), a = (o) => args.includes(`--${o}`), valeur = (o) => (a(o) ? args[args.indexOf(`--${o}`) + 1] : null);
  const oublie = valeur('oublie'), pris = [oublie, valeur('ouvriers')], noms = args.filter((x) => !x.startsWith('--') && !pris.includes(x)), ids = Object.keys(PIECES).filter((id) => !inutile(id));
  const enReserve = () => readdirSync(RESERVE).filter((f) => f.endsWith('.psc')).map((f) => f.slice(0, -4).replaceAll('~', '/')).filter((id) => !inutile(id)).sort();
  if (oublie) for (const id of enReserve()) if (id.includes(oublie)) { rmSync(fichier(id), { force: true }); console.log('oubliée :', id); }
  const file = oublie ? [] : ids.filter((id) => a('tout') || !existsSync(fichier(id)) || noms.some((n) => id.includes(n))), t0 = performance.now(), n = Math.min(+valeur('ouvriers') || 4, 4, file.length);
  let reste = file.length, mal = 0, somme = 0;
  if (reste) await new Promise((fin) => {
    for (let i = 0; i < n; i++) {
      const w = new Worker(fileURLToPath(import.meta.url));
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
  if (a('sans-banque')) process.exit(mal ? 1 : 0);
  // la banque : une seule à la fois, et toujours avec tout ce qui est en réserve
  const { ranger } = await import('../banque.mjs'), { lire } = await import('../../src/render/sculpt.js'), { FICHE } = await import('../../src/render/races/humain/fiche.js');
  const verrou = `${RESERVE}.verrou`;
  for (let i = 0; ; i++) {
    try { mkdirSync(verrou); break; } catch {
      let vieux = 0; try { vieux = Date.now() - statSync(verrou).mtimeMs; } catch { continue; }
      if (vieux > 90000) { rmSync(verrou, { recursive: true, force: true }); continue; }   // laissé par un atelier interrompu
      if (!i) console.log('un autre atelier range la banque, j’attends…');
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  try {
    const lus = enReserve(), inconnues = lus.filter((id) => !PIECES[id]);
    if (inconnues.length) console.log(`en réserve mais plus au catalogue (gardées ; --oublie pour les retirer) : ${inconnues.join(', ')}`);
    const { texte, bilan } = await ranger(lus.map((id) => [id, lire(readFileSync(fichier(id)))]), FICHE);
    ecrire(BANQUE, `// Fabriqué par atelier/humain/atelier.mjs : ne pas modifier à la main.\nexport default '${texte}';\n`);
    if (a('detail')) console.log(bilan.detail);
    console.log(`${lus.length} pièces, ${bilan.triangles} triangles, banque de ${Math.round(texte.length / 1024)} Ko — ${bilan.resume}`);
  } finally { rmSync(verrou, { recursive: true, force: true }); }
  console.log(`${Math.round((performance.now() - t0) / 1000)} s réelles, ${Math.round(somme / 1000)} s de calcul${mal ? ` — ${mal} ERREUR(S)` : ''}`);
  process.exit(mal ? 1 : 0);
}
