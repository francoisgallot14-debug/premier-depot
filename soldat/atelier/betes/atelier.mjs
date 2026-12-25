// Fabrique les bêtes et la banque que le jeu lit : src/render/betes/banque.js.
//   node atelier/betes/atelier.mjs            tout
//   node atelier/betes/atelier.mjs yeti cerf  seulement celles-là (les autres viennent de la réserve test-output/atelier/betes)
// Recettes : recettes/*.mjs. Modèles d'origine : sources/ (voir CREDITS.txt).
import { deflateRawSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { serialize, deserialize } from 'node:v8';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { Modele } from './modele.mjs';
import { RECETTES } from './recettes.mjs';
import { FLUX, PAS_ROT, PAS_POS, PAS_ECH, ouvre } from '../../src/render/betes/lecture.js';

const ICI = dirname(fileURLToPath(import.meta.url)), RESERVE = join(ICI, '../../test-output/atelier/betes'), SORTIE = join(ICI, '../../src/render/betes/banque.js');
mkdirSync(RESERVE, { recursive: true });
const choix = process.argv.slice(2), noms = Object.keys(RECETTES);
const reserve = (n) => join(RESERVE, `${n}.v8`), aFaire = noms.filter((n) => !choix.length || choix.some((c) => n === c || RECETTES[n].clipsDe === c) || !existsSync(reserve(n)));

for (const nom of aFaire) {
  const t = performance.now(), R = RECETTES[nom], m = await Modele.ouvre(R);
  R.fabrique?.(m);
  const maille = m.rend(), clips = [];
  if (!R.clipsDe) for (const [cn, d] of Object.entries(R.clips)) { const { src, de, a, boucle, pieds, ecart, ...marques } = d, c = m.anime(cn, { src, de, a, boucle, ecart, pieds: pieds === false ? null : boucle ? R.pieds : null }); clips.push({ ...c, marques, images: c.images.map((I) => I.map(({ q, p, s }) => [q.x, q.y, q.z, q.w, p.x, p.y, p.z, s ?? 1])) }); }
  const os = m.os.map((o) => [o.nom, o.parent, ...o.p.toArray().map((v) => +v.toFixed(4))]);
  writeFileSync(reserve(nom), serialize({ maille, clips, os, hauteur: +maille.haut.toFixed(3), clipsDe: R.clipsDe }));
  console.log(nom.padEnd(18), `${maille.nt} tri`.padStart(9), `${maille.nv} som`.padStart(9), `${os.length} os`.padStart(6), clips.map((c) => `${c.nom} ${c.duree.toFixed(2)}s/${c.images.length}${c.vitesse ? ` ${c.vitesse.toFixed(1)}m/s` : ''}`).join(', '), `${Math.round(performance.now() - t)} ms`);
}

// ───────── La banque ─────────
const zig = (v) => (v << 1) ^ (v >> 31), flux = FLUX.map(() => []), fiches = {};
for (const nom of noms) {
  const { maille: g, clips, os, hauteur, clipsDe } = deserialize(readFileSync(reserve(nom))), ou = flux.map((f) => f.length);
  const min = [0, 1, 2].map((k) => { let v = Infinity; for (let i = k; i < g.pos.length; i += 3) v = Math.min(v, g.pos[i]); return v; }), max = [0, 1, 2].map((k) => { let v = -Infinity; for (let i = k; i < g.pos.length; i += 3) v = Math.max(v, g.pos[i]); return v; });
  const pas = +(Math.max(...max.map((v, k) => v - min[k])) / 6000).toPrecision(5), av = [0, 0, 0], an = [0, 0], ac = [0, 0, 0];
  const oct8 = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, v = y / s; if (z < 0) { const t = u; u = (1 - Math.abs(v)) * (u < 0 ? -1 : 1); v = (1 - Math.abs(t)) * (v < 0 ? -1 : 1); } return [Math.round(u * 127) + 127, Math.round(v * 127) + 127]; };
  for (let v = 0; v < g.nv; v++) {
    for (let k = 0; k < 3; k++) { const q = Math.round((g.pos[v * 3 + k] - min[k]) / pas), d = zig(q - av[k]); av[k] = q; flux[0].push(d & 255); flux[1].push(d >> 8); const c = g.col[v * 3 + k]; flux[3].push((c - ac[k]) & 255); ac[k] = c; }
    const o = oct8(g.nor[v * 3], g.nor[v * 3 + 1], g.nor[v * 3 + 2]); for (let k = 0; k < 2; k++) { flux[2].push((o[k] - an[k]) & 255); an[k] = o[k]; }
    flux[4].push(Math.round(g.lueur[v] * 127) + 127); flux[5].push(Math.min(255, Math.round(Math.hypot(g.lis[v * 3], g.lis[v * 3 + 1], g.lis[v * 3 + 2]) * 100)));
    for (let k = 0; k < 4; k++) { flux[6].push(g.si[v * 4 + k]); if (k) flux[7].push(g.sw[v * 4 + k]); }
  }
  let haut = 0; for (const i of g.idx) { const d = haut - i; if (d < 0) throw new Error(`${nom} : sommets mal rangés`); flux[8].push(d & 255); flux[9].push(d >> 8); if (!d) haut++; }
  const met = (v) => { const d = zig(v); flux[11].push(d & 255); flux[12].push((d >> 8) & 255); if (d > 65535) throw new Error(`${nom} : clé trop grande`); }, lignes = [];
  let nbOs = clips.length ? clips[0].images[0].length : 0; while (nbOs && os[nbOs - 1] && !clips.some((c) => c.images.some((I) => Math.abs(I[nbOs - 1][3]) < 0.99999 || Math.hypot(...I[nbOs - 1].slice(4, 7)) > 1e-4))) nbOs--;
  for (const c of clips) {
    const n = c.images.length; lignes.push([c.nom, +c.duree.toFixed(3), n, c.boucle ? 1 : 0, +c.vitesse.toFixed(2), c.marques]);
    for (let o = 0; o < nbOs; o++) {
      const L = c.images.map((I) => I[o]), Q = L.map((l) => { const s = l[3] < 0 ? -1 : 1; return [0, 1, 2].map((k) => Math.round(l[k] * s * PAS_ROT)); }), P = L.map((l) => [4, 5, 6].map((k) => Math.round(l[k] * PAS_POS))), E = L.map((l) => Math.round((l[7] - 1) * PAS_ECH));
      const bouge = Q.some((q) => q.some((x, k) => Math.abs(x - Q[0][k]) > 14)), place = P.some((p) => p.some((x) => Math.abs(x) > 8)), echelle = E.some((e) => Math.abs(e) > 40);
      flux[10].push((bouge ? 1 : 0) | (place ? 2 : 0) | (echelle ? 4 : 0));
      const suite = (T) => { const a = T[0].map(() => 0); for (const t of T) t.forEach((x, k) => { met(x - a[k]); a[k] = x; }); };
      suite(bouge ? Q : [Q[0]]); if (place) suite(P); if (echelle) suite(E.map((e) => [e]));
    }
  }
  fiches[nom] = { nv: g.nv, nt: g.nt, hauteur, pas, min: min.map((v) => +v.toFixed(5)), os, ...(clipsDe ? { clipsDe } : { nbOs, clips: lignes }), ou };
}
const tete = Buffer.from(JSON.stringify({ especes: fiches, flux: flux.map((f) => f.length) })), t4 = Buffer.alloc(4); t4.writeUInt32LE(tete.length);
const brut = Buffer.concat([t4, tete, ...flux.map((f) => Buffer.from(f))]), serre = deflateRawSync(brut, { level: 9 }), texte = serre.toString('base64');
// relecture : la banque doit rendre ce qu'on a écrit
const lu = ouvre(new Uint8Array(brut)); for (const nom of noms) { const e = lu.espece(nom), g = deserialize(readFileSync(reserve(nom))).maille; let d = 0; for (let i = 0; i < g.pos.length; i++) d = Math.max(d, Math.abs(g.pos[i] - e.position[i])); if (d > 0.002 || e.idx.some((v, i) => v !== g.idx[i])) throw new Error(`${nom} : mal relue (${d})`); }
writeFileSync(SORTIE, `// Fabriqué par atelier/betes/atelier.mjs : ne pas modifier à la main. Modèles d'origine : Quaternius (CC0), voir atelier/betes/CREDITS.txt.\nexport default '${texte}';\n`);
console.log(`banque : ${noms.length} espèces, ${Math.round(brut.length / 1024)} Ko → ${Math.round(serre.length / 1024)} Ko, ${Math.round(texte.length / 1024)} Ko en base64`);
if (choix.includes('--detail')) FLUX.forEach((n, i) => console.log(' ', n.padEnd(10), flux[i].length, '→', deflateRawSync(Buffer.from(flux[i]), { level: 9 }).length));
