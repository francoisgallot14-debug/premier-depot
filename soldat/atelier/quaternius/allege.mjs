// Étape 1, à ne refaire que si les modèles d'origine changent : node atelier/quaternius/allege.mjs <dossier des modèles téléchargés>
// Prend chez Quaternius ce que le jeu utilise, le découpe en pièces d'équipement, le simplifie (deux finesses : héros, figurant)
// et le range dans sources/. Voir LICENCE.txt pour l'origine.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { litGltf, mul, inverse, deplace, garde, coupe, reunit, tasse, simplifie } from './outils.mjs';

const ORIGINE = process.argv[2], ICI = import.meta.dirname;
if (!ORIGINE) throw new Error('usage : node allege.mjs <dossier contenant base/ et tenues/>');
const TENUES = join(ORIGINE, 'tenues/Modular Character Outfits - Fantasy[Standard]/Legacy/Exports/glTF (Godot-Unreal)/Outfits');
const BASE = join(ORIGINE, 'base/Universal Base Characters[Standard]');
const CHEVEUX = join(BASE, 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)');

/** Composantes d'un seul tenant (sommets au même endroit soudés) → numéro par triangle, et la boîte de chacune. */
function morceaux(m) {
  const n = m.pos.length / 3, P = Int32Array.from({ length: n }, (_, i) => i), F = (i) => { while (P[i] !== i) i = P[i] = P[P[i]]; return i; }, K = new Map();
  for (let i = 0; i < n; i++) { const c = `${Math.round(m.pos[i * 3] * 2e4)},${Math.round(m.pos[i * 3 + 1] * 2e4)},${Math.round(m.pos[i * 3 + 2] * 2e4)}`; if (K.has(c)) P[F(i)] = F(K.get(c)); else K.set(c, i); }
  for (let t = 0; t < m.tri.length; t += 3) { P[F(m.tri[t])] = F(m.tri[t + 1]); P[F(m.tri[t + 1])] = F(m.tri[t + 2]); }
  const boites = new Map(), de = new Int32Array(m.tri.length / 3);
  for (let t = 0; t < m.tri.length; t += 3) {
    const r = F(m.tri[t]); let b = boites.get(r); if (!b) boites.set(r, b = { id: r, n: 0, min: [9, 9, 9], max: [-9, -9, -9] }); b.n++; de[t / 3] = r;
    for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) { const v = m.pos[m.tri[t + q] * 3 + k]; b.min[k] = Math.min(b.min[k], v); b.max[k] = Math.max(b.max[k], v); }
  }
  return { de, boites: [...boites.values()] };
}

/** Un rayon touche-t-il ce maillage avant `loin` mètres ? */
function touche(m, o, d, loin) {
  const P = m.pos;
  for (let t = 0; t < m.tri.length; t += 3) {
    const a = m.tri[t] * 3, b = m.tri[t + 1] * 3, c = m.tri[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2];
    if (Math.abs(ax - o[0]) > 0.15 || Math.abs(ay - o[1]) > 0.15) continue;
    const e1x = P[b] - ax, e1y = P[b + 1] - ay, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay, e2z = P[c + 2] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = f * (sx * px + sy * py + sz * pz); if (u < -0.01 || u > 1.01) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (d[0] * qx + d[1] * qy + d[2] * qz); if (v < -0.01 || u + v > 1.01) continue;
    const l = f * (e2x * qx + e2y * qy + e2z * qz); if (l > 0 && l < loin) return true;
  }
  return false;
}
/** La peau que cette tenue laisse voir : les triangles entièrement couverts partent. */
const visible = (peau, tenue) => {
  const n = peau.pos.length / 3, couvert = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const N = [...peau.nor.subarray(i * 3, i * 3 + 3)], P = [0, 1, 2].map((k) => peau.pos[i * 3 + k] - N[k] * 0.02); couvert[i] = touche(tenue, P, N, 0.07) ? 1 : 0; }
  return garde(peau, (_, c) => !c.every((i) => couvert[i]));
};

/** De loin, les petites boucles ne se voient pas : on ne garde que les gros morceaux. Les sommets restent ceux de la pièce. */
function sansMiettes(m, but) {
  if (m.tri.length / 3 <= but) return m;
  const { de, boites } = morceaux(m), taille = (b) => Math.hypot(...b.max.map((v, k) => v - b.min[k])), grand = Math.max(...boites.map(taille)), bons = new Set(boites.filter((b) => taille(b) > grand * 0.4).map((b) => b.id));
  return { ...m, tri: m.tri.filter((_, i) => bons.has(de[Math.floor(i / 3)])) };
}

const sortie = { os: null, corps: {}, pieces: [] }, flux = [];
/** Range une pièce : genre/nom, avec ses deux finesses et l'image dont elle se sert. */
function range(genre, nom, image, m, [fin, gros], options = {}) {
  m = tasse(m); const M = tasse({ ...m, tri: simplifie(m, fin, options) }), B = simplifie(sansMiettes(M, gros), gros, { ...options, bords: options.bords ?? null }), nv = M.pos.length / 3;
  if (nv > 65535) throw new Error(nom);
  const nor = Int16Array.from(M.nor, (v) => Math.round(v * 32767)), uv = Float32Array.from(M.uv);
  sortie.pieces.push({ genre, nom, image, nv, nt: M.tri.length / 3, nt2: B.length / 3 });
  for (const a of [M.pos, nor, uv, Uint8Array.from(M.si), Uint8Array.from(M.sw, (v) => Math.round(v * 255)), Uint16Array.from(M.tri), Uint16Array.from(B)]) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); flux.push(b, Buffer.alloc((4 - b.length % 4) % 4)); }
  console.log(`${genre}/${nom}`.padEnd(30), String(m.tri.length / 3).padStart(6), '→', M.tri.length / 3, '/', B.length / 3);
}

for (const [genre, G] of [['homme', 'Male'], ['femme', 'Female']]) {
  const R = litGltf(join(TENUES, `${G}_Ranger.gltf`)), P = litGltf(join(TENUES, `${G}_Peasant.gltf`)), C = litGltf(join(BASE, 'Base Characters/Godot - UE', `Superhero_${G}_FullBody.gltf`));
  const monde = R.inverses.map(inverse), homme = genre === 'homme', H = (n) => monde[R.os.indexOf(n)].slice(12, 15);
  sortie.os = R.os.map((nom, i) => ({ nom, parent: R.parents[i] }));
  sortie.corps[genre] = { monde: monde.map((m) => m.map((v) => +v.toFixed(6))) };
  /** Tout ramener au squelette et à la pose de repos des tenues. */
  const ramene = (g, m) => { const ordre = g.os.map((n) => R.os.indexOf(n)), si = Uint16Array.from(m.si, (i) => ordre[i]), mats = []; g.os.forEach((n, i) => { mats[ordre[i]] = mul(monde[ordre[i]], g.inverses[i]); }); return deplace({ ...m, si }, mats); };
  const de = (g, motif) => reunit(...g.maillages.filter((m) => motif.test(m.nom) || motif.test(m.matiere)).map((m) => ramene(g, m)));
  const osDe = (m, motif) => (i) => { let s = 0; for (let k = 0; k < 4; k++) if (motif.test(R.os[m.si[i * 4 + k]])) s += m.sw[i * 4 + k]; return s; };

  // ── tête et cou
  const corps = de(C, /MI_Superhero/), Y = H('neck_01')[1], cou = (x, y, z) => Math.min(y - (Y - 0.022 - 0.5 * (z + 0.04)), 0.092 + (y - Y) * 0.6 - Math.abs(x));
  const buste = coupe(garde(corps, (_, c) => c.every((i) => Math.abs(corps.pos[i * 3]) < 0.27 && corps.pos[i * 3 + 1] > Y - 0.27)), (x, y, z) => -cou(x, y, z));
  range(genre, 'tete', `peau_${genre}`, coupe(corps, cou), [2900, 800], { bords: true, normale: 0.9, uv: 1.2 });
  const yeux = de(C, /MI_Eyes/), poils = de(C, /MI_Hair/), mo = morceaux(poils), cils = new Set(mo.boites.filter((b) => (b.min[1] + b.max[1]) / 2 < Y + (homme ? 0.186 : 0.183)).map((b) => b.id));
  range(genre, 'yeux', 'oeil', yeux, [320, 80]);
  const cheveu = homme ? 'cheveux1' : 'cheveux2';
  range(genre, 'sourcils', cheveu, garde(poils, (t) => !cils.has(mo.de[t])), [320, 60]);
  if (cils.size) range(genre, 'cils', cheveu, garde(poils, (t) => cils.has(mo.de[t])), [200, 40]);

  // ── tenue de rôdeur
  const torseR = de(R, /Ranger_Body$/), torseP = de(P, /Peasant_Body$/);
  const main = homme ? ramene(P, P.maillages.find((m) => /Regular/.test(m.matiere))) : garde(corps, (_, c) => c.every((i) => Math.abs(corps.pos[i * 3]) > 0.4 && corps.pos[i * 3 + 1] > 1.2));
  const peauMain = homme ? 'peau_main' : 'peau_femme', X = H('hand_l')[0], doigtsR = ramene(R, R.maillages.find((m) => /Regular/.test(m.matiere))), mitaine = ramene(R, R.maillages.find((m) => /Ranger_Arms$/.test(m.nom) && /Ranger/.test(m.matiere)));
  const manche = coupe(mitaine, (x) => X - 0.012 - Math.abs(x)), gant = coupe(mitaine, (x) => Math.abs(x) - (X - 0.012));
  range(genre, 'torse/rodeur', 'rodeur', torseR, [1750, 480]);
  range(genre, 'manches/rodeur', 'rodeur', manche, [620, 200]);
  range(genre, 'mitaines', 'rodeur', gant, [900, 180]);
  // les doigts nus qui sortent des mitaines : ceux de la main nue, au-delà du bord du gant
  const bouts = morceaux(doigtsR).boites, fam = ['index', 'middle', 'ring', 'pinky', 'thumb'];
  const bord = fam.map((f) => { const q = H(`${f}_02_l`); let best = null, bd = 9; for (const b of bouts) if (b.min[0] > 0) { const d = Math.hypot((b.min[0] + b.max[0]) / 2 - q[0], (b.min[2] + b.max[2]) / 2 - q[2]); if (d < bd) { bd = d; best = b; } } return best; });
  const doigt = garde(main, (_, c) => c.every((i) => { const x = Math.abs(main.pos[i * 3]), z = main.pos[i * 3 + 2]; let q = -1, w = 0; fam.forEach((f, k) => { const s = osDe(main, new RegExp(`^${f}`))(i); if (s > w) { w = s; q = k; } }); if (q < 0 || w < 0.3) return false; const b = bord[q]; return q === 4 ? x + z * 0.8 > b.min[0] + b.min[2] * 0.8 + 0.012 : x > b.min[0] - 0.006; }));
  range(genre, 'doigts', peauMain, doigt, [620, 160], { bords: true });
  range(genre, 'mains', peauMain, coupe(main, (x) => Math.abs(x) - (X - 0.055)), [1300, 300]);
  range(genre, 'poignets', peauMain, coupe(coupe(main, (x) => X - 0.054 - Math.abs(x)), (x) => Math.abs(x) - (homme ? 0.462 : 0.5)), [160, 60], { bords: true });
  range(genre, 'brassards', 'rodeur', de(R, /Bracer/), [1100, 260]);
  const ceintures = R.maillages.filter((m) => /Belt/.test(m.nom)).map((m) => ramene(R, m));
  range(genre, 'ceinture/haute', 'rodeur', ceintures[0], [260, 70]); range(genre, 'ceinture/basse', 'rodeur', ceintures[1], [260, 70]);
  range(genre, 'jambes/rodeur', 'rodeur', de(R, /Ranger_Legs/), [760, 220]);
  range(genre, 'pieds/rodeur', 'rodeur', de(R, /Ranger_Feet/), [1800, 480]);
  range(genre, 'capuche', 'rodeur', de(R, /Hood/), [900, 220]);
  range(genre, 'epauliere', 'rodeur', de(R, /Pauldron/), [420, 110]);

  // ── tenue de paysan
  const mp = morceaux(torseP), boucle = new Set(mp.boites.filter((b) => b.min[1] > 1 && b.max[1] < 1.16 && b.n > 100).map((b) => b.id)), torsePs = garde(torseP, (t) => !boucle.has(mp.de[t]));
  range(genre, 'torse/paysan', 'paysan', torsePs, [1500, 420]);
  if (boucle.size) range(genre, 'ceinture/paysan', 'paysan', garde(torseP, (t) => boucle.has(mp.de[t])), [420, 110]);
  const brasP = ramene(P, P.maillages.find((m) => /Peasant_Arms/.test(m.nom) && /Peasant/.test(m.matiere)));
  if (homme) range(genre, 'manches/paysan', 'paysan', brasP, [420, 140]);
  else {
    const mb = morceaux(brasP), corpsBras = garde(brasP, (t) => mb.boites.find((b) => b.id === mb.de[t]).n > 1000), boucles = garde(brasP, (t) => mb.boites.find((b) => b.id === mb.de[t]).n <= 1000);
    range(genre, 'manches/paysan', 'paysan', coupe(corpsBras, (x) => 0.5 - Math.abs(x)), [420, 140]);
    range(genre, 'gants', 'paysan', reunit(coupe(corpsBras, (x) => Math.abs(x) - 0.5), boucles), [1500, 340]);
  }
  range(genre, 'jambes/paysan', 'paysan', de(P, /Peasant_Legs/), [800, 220]);
  range(genre, 'pieds/paysan', 'paysan', de(P, /Peasant_Feet/), [1300, 380]);

  // ── peau du cou et de la gorge laissée visible par chaque torse
  range(genre, 'gorge/rodeur', `peau_${genre}`, visible(buste, torseR), [300, 90], { bords: true });
  range(genre, 'gorge/paysan', `peau_${genre}`, visible(buste, torseP), [420, 120], { bords: true });

  // ── cheveux et barbe (rangés avec le genre pour lequel ils ont été faits)
  for (const [f, nom, image, but] of homme ? [['Hair_Buzzed', 'ras', 'cheveux1', [600, 200]], ['Hair_SimpleParted', 'raie', 'cheveux1', [1150, 380]], ['Hair_Beard', 'barbe', 'cheveux1', [700, 200]]] : [['Hair_BuzzedFemale', 'ras', 'cheveux1', [600, 200]], ['Hair_Long', 'longs', 'cheveux2', [1700, 520]], ['Hair_Buns', 'macarons', 'cheveux2', [1900, 560]]]) {
    const g = litGltf(join(CHEVEUX, `${f}.gltf`)); range(genre, `cheveux/${nom}`, image, reunit(...g.maillages.map((m) => ramene(g, m))), but);
  }
}
mkdirSync(join(ICI, 'sources'), { recursive: true });
writeFileSync(join(ICI, 'sources/modeles.json'), JSON.stringify(sortie));
const gz = gzipSync(Buffer.concat(flux), { level: 9 }); writeFileSync(join(ICI, 'sources/modeles.bin.gz'), gz);
console.log(`${sortie.pieces.length} pièces, ${(gz.length / 1024).toFixed(0)} Ko`);
