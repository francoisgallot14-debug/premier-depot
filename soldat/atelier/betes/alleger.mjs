// Copie allégée des modèles d'origine (Quaternius, CC0) dans atelier/betes/sources/ : on ne garde que les animations utiles.
//   node atelier/betes/alleger.mjs <dossier des .glb d'origine>
// À relancer seulement pour ajouter un modèle ou une animation. Voir CREDITS.txt.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), ORIGINE = process.argv[2];
const CORPS = ['Idle', 'Walk', 'Run', 'Punch', 'Duck', 'Jump', 'Jump_Idle', 'Jump_Land', 'Wave', 'HitReact', 'Death'];
const VOLANT = ['Flying_Idle', 'Fast_Flying', 'Headbutt', 'Punch', 'HitReact', 'Death'];
/** Modèle → animations gardées (nom court, tel qu'il finit dans le fichier). */
const GARDE = {
  fox: ['Idle', 'Idle_2_HeadLow', 'Eating', 'Walk', 'Gallop', 'Gallop_Jump', 'Attack', 'Idle_HitReact_Left', 'Death'],
  stag: ['Idle', 'Idle_Headlow', 'Walk', 'Gallop', 'Gallop_Jump', 'Attack_Headbutt', 'Idle_HitReact_Left', 'Death'],
  frog: ['Frog_Idle', 'Frog_Jump', 'Frog_Attack', 'Frog_Death'],
  bat: ['Bat_Flying', 'Bat_Attack', 'Bat_Attack2', 'Bat_Hit', 'Bat_Death'],
  mushroom_imp: ['Idle', 'Walk', 'Jump', 'Bite_Front', 'HitRecieve', 'Death'],
  skeleton: ['Skeleton_Idle', 'Skeleton_Running', 'Skeleton_Attack', 'Skeleton_Spawn', 'Skeleton_Death'],
  ghost: VOLANT, ghost_skull: VOLANT, mushroom_king: [...CORPS, 'Weapon'], yeti: [...CORPS, 'Weapon'], skeleton_crew: [...CORPS, 'Sword'],
  wyvern: ['Dragon_Flying', 'Dragon_Attack', 'Dragon_Attack2', 'Dragon_Hit', 'Dragon_Death'],
};
/** « CharacterArmature|Idle » → « Idle » ; les noms répétés et coupés du squelette guerrier se lisent au quatrième morceau. */
const court = (n) => { const p = n.split('|').filter((x) => !/Armature$/.test(x)); return p[0] || n; };

let avant = 0, apres = 0;
for (const [nom, garde] of Object.entries(GARDE)) {
  const b = readFileSync(join(ORIGINE, `${nom}.glb`)), lj = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + lj)), bin = b.subarray(28 + lj);
  const vues = new Set();
  j.animations = j.animations.filter((a) => { const c = court(a.name); if (!garde.includes(c) || vues.has(c)) return false; vues.add(c); a.name = c; return true; });
  const manque = garde.filter((c) => !vues.has(c)); if (manque.length) console.log(`${nom} : introuvable ${manque}`);
  // accesseurs encore utiles, puis leurs blocs
  const acc = new Map(), blocs = new Map(), garder = (m, i) => { if (!m.has(i)) m.set(i, m.size); return m.get(i); };
  for (const m of j.meshes) for (const p of m.primitives) { for (const k in p.attributes) p.attributes[k] = garder(acc, p.attributes[k]); p.indices = garder(acc, p.indices); }
  for (const s of j.skins) s.inverseBindMatrices = garder(acc, s.inverseBindMatrices);
  for (const a of j.animations) {
    const s = new Map(); for (const c of a.channels) c.sampler = garder(s, c.sampler);
    a.samplers = [...s.keys()].map((i) => { const q = a.samplers[i]; return { ...q, input: garder(acc, q.input), output: garder(acc, q.output) }; });
  }
  j.accessors = [...acc.keys()].map((i) => ({ ...j.accessors[i], bufferView: garder(blocs, j.accessors[i].bufferView) }));
  for (const im of j.images || []) im.bufferView = garder(blocs, im.bufferView);
  const morceaux = []; let o = 0;
  j.bufferViews = [...blocs.keys()].map((i) => {
    const v = structuredClone(j.bufferViews[i]), e = v.extensions?.EXT_meshopt_compression, src = e || v, d = bin.subarray(src.byteOffset || 0, (src.byteOffset || 0) + src.byteLength);
    src.byteOffset = o; if (e) { e.buffer = 0; v.buffer = 1; v.byteOffset = 0; } else v.buffer = 0;
    morceaux.push(d, Buffer.alloc((4 - (d.length % 4)) % 4)); o += d.length + ((4 - (d.length % 4)) % 4);
    return v;
  });
  // second tampon : la place des données une fois décompressées (exigé par l'extension, jamais écrit)
  let vide = 0; for (const v of j.bufferViews) if (v.buffer === 1) { v.byteOffset = vide; vide += v.byteLength + ((4 - (v.byteLength % 4)) % 4); }
  j.buffers = [{ byteLength: o }]; if (vide) j.buffers.push({ byteLength: vide, extensions: { EXT_meshopt_compression: { fallback: true } } });
  const corps = Buffer.concat(morceaux), t = Buffer.from(JSON.stringify(j)), tete = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 0x20)]);
  const h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + tete.length + corps.length, 8); h.writeUInt32LE(tete.length, 12); h.write('JSON', 16);
  h2.writeUInt32LE(corps.length, 0); h2.write('BIN\0', 4);
  const sortie = Buffer.concat([h, tete, h2, corps]); writeFileSync(join(ICI, 'sources', `${nom}.glb`), sortie);
  avant += b.length; apres += sortie.length; console.log(nom.padEnd(14), b.length, '→', sortie.length, j.animations.map((a) => a.name).join(' '));
}
console.log('total', avant, '→', apres);
