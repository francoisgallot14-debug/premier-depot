// Prépare les pièces du style « Conte » : sculpte tout (en parallèle) et range le résultat dans pieces.json.
//   node proto/a/cuire.mjs [filtre]     ex. : node proto/a/cuire.mjs torse/cuir
//   GARDER=1 node proto/a/cuire.mjs [filtre] : garde les pièces déjà faites hors du filtre, même si leur code a changé
// Une pièce dont le code n'a pas changé n'est pas refaite (réserve dans test-output/proto/a/reserve).
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), RESERVE = join(ICI, '../../test-output/proto/a/reserve');
if (!isMainThread) {
  const { sculpter, versTextes } = await import('./perso.js'), { controler } = await import('../../src/render/sculpt.js');
  parentPort.on('message', async (cle) => {
    const t0 = performance.now();
    try {
      const p = sculpter(cle), info = p.map((q) => { const c = controler(q); return { nom: q.nom, triangles: c.triangles, douteuses: c.douteuses, retournes: c.retournes, ms: q.stats?.ms }; });
      parentPort.postMessage({ cle, textes: await versTextes(p), info, ms: Math.round(performance.now() - t0) });
    } catch (e) { parentPort.postMessage({ cle, erreur: e.stack }); }
  });
} else {
  const { EMPLACEMENTS } = await import('./tenues.js'), { CHOIX } = await import('./perso.js'), lis = (f) => readFileSync(join(ICI, f), 'utf8');
  const G = CHOIX.genre, noms = [];
  for (const g of G) {
    for (const v of CHOIX.visage) for (const y of CHOIX.yeux) if (y === 'vifs' || process.env.TOUT) noms.push(`visage/${v}/${g}/${y}`);
    for (const c of CHOIX.cheveux) noms.push(`cheveux/${c}/${g}`);
    for (const c of ['G', 'D']) for (const p of ['poing', 'ouverte']) { noms.push(`bras/${g}/${c}/${p}`); for (const t of ['depart', 'cuir', 'plaques']) noms.push(`mains/${t}/${g}/${c}/${p}`); }
    noms.push(`jambe/${g}`);
    for (const e of ['torse', 'jambes', 'pieds', 'taille', 'cou', 'epaules', 'dos', 'tete']) for (const t of CHOIX.tenue) noms.push(`${e}/${t}/${g}`);
  }
  for (const b of ['courte', 'longue']) for (const v of CHOIX.visage) noms.push(`barbe/${b}/${v}`);
  for (const t of ['depart', 'cuir', 'plaques']) noms.push(`arme/${t}`, `bouclier/${t}`);
  // empreinte du code dont dépend chaque pièce
  let commun = lis('tenues.js') + lis('formes.js'); const propre = {};
  for (const e in EMPLACEMENTS) for (const t in EMPLACEMENTS[e]) { propre[`${e}/${t}`] = EMPLACEMENTS[e][t].toString(); commun = commun.replace(propre[`${e}/${t}`], ''); }
  let chev = lis('cheveux.js'); const coif = {}; { const re = /^ {2}(\w+): \(\) => /gm, l = [...chev.matchAll(re)]; l.forEach((m, i) => { coif[m[1]] = chev.slice(m.index, l[i + 1]?.index ?? chev.indexOf('\n};', m.index)); }); for (const k in coif) chev = chev.replace(coif[k], ''); }
  const h = (...l) => createHash('sha1').update(l.join('\0')).digest('hex').slice(0, 16), base = [lis('corps.js'), lis('outils.js'), readFileSync(join(ICI, '../../src/render/sculpt.js'), 'utf8')], per = lis('perso.js'), part = (d, f) => per.slice(per.indexOf(d), per.indexOf(f)), fab = part('// ───────── Sculpture', '// ───────── Réserve');
  const couvrants = (es) => es.flatMap((e) => Object.keys(EMPLACEMENTS[e]).map((t) => propre[`${e}/${t}`]));
  const empreinte = (n) => {
    const [e, a] = n.split('/');
    if (e === 'visage') return h(...base, lis('visage.js'));
    if (e === 'cheveux') return h(...base, lis('visage.js').slice(0, 9000), chev, coif[a], propre['tete/plaques'], propre['tete/depart']);
    if (e === 'barbe') return h(...base, lis('visage.js'), chev);
    if (e === 'bras' || e === 'jambe') return h(...base, commun, fab, ...couvrants(e === 'bras' ? ['mains'] : ['jambes', 'pieds']));
    return h(...base, commun, fab, propre[`${e}/${a}`]);
  };
  mkdirSync(RESERVE, { recursive: true });
  const filtre = process.argv[2], sortie = {}, faire = [], chemin = (n) => join(RESERVE, `${n.replaceAll('/', '_')}.json`);
  for (const n of noms) {
    const f = chemin(n), e = empreinte(n), v = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
    if (v && process.env.GARDER && !(filtre && n.match(filtre))) { sortie[n] = v; if (v.e !== e) { v.e = e; writeFileSync(f, JSON.stringify(v)); } } else if (v && (v.e === e || (filtre && !n.match(filtre)))) sortie[n] = v; else if (!filtre || n.match(filtre)) faire.push([n, e]);
  }
  console.log(`${noms.length} pièces, ${faire.length} à sculpter`);
  const t0 = Date.now(), total = faire.length;
  await Promise.all(Array.from({ length: Math.min(4, total) }, () => new Promise((fin) => {
    const w = new Worker(fileURLToPath(import.meta.url)); let cours;
    const suite = () => { cours = faire.shift(); if (cours) w.postMessage(cours[0]); else { w.terminate(); fin(); } };
    w.on('message', (m) => {
      if (m.erreur) console.log(`ÉCHEC ${m.cle}\n${m.erreur}`);
      else { const v = { e: cours[1], textes: m.textes, info: m.info, ms: m.ms }; writeFileSync(chemin(m.cle), JSON.stringify(v)); sortie[m.cle] = v; console.log(`${m.cle} ${m.ms} ms : ${m.info.map((i) => `${i.nom} ${i.triangles}${i.douteuses ? ` DOUTEUSES ${i.douteuses}` : ''}${i.retournes > 12 ? ` retournés ${i.retournes}` : ''}`).join(', ')}`); }
      suite();
    });
    w.on('error', (e) => { console.log('arrêt', cours?.[0], e.message); fin(); });
    suite();
  })));
  const json = JSON.stringify(Object.fromEntries(noms.filter((n) => sortie[n]).map((n) => [n, sortie[n].textes])));
  writeFileSync(join(ICI, 'pieces.json'), json);
  console.log(`${total} pièces en ${((Date.now() - t0) / 1000).toFixed(1)} s ; pieces.json : ${(json.length / 1e6).toFixed(2)} Mo`);
}
