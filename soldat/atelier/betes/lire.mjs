// Lit un modèle .glb (sources/) dans Node et le ramène à une forme simple :
//   { P, T, mat[], teinte[], poids[], os[], clips{} } — sommets soudés, une matière par triangle, animations échantillonnables.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

/** Petit décodeur PNG (palette ou couleurs, 8 bits ou moins, sans entrelacement) : la texture du squelette guerrier. */
function png(b) {
  let o = 8, w = 0, h = 0, bits = 8, type = 2, pal = null; const idat = [];
  while (o < b.length) {
    const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n); o += 12 + n;
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bits = d[8]; type = d[9]; } else if (t === 'PLTE') pal = d; else if (t === 'IDAT') idat.push(d);
  }
  const can = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], bpp = Math.max(1, (can * bits) >> 3), lig = Math.ceil(w * can * bits / 8), z = inflateSync(Buffer.concat(idat)), p = Buffer.alloc(lig * h);
  for (let y = 0; y < h; y++) {
    const f = z[y * (lig + 1)];
    for (let x = 0; x < lig; x++) {
      const v = z[y * (lig + 1) + 1 + x], a = x >= bpp ? p[y * lig + x - bpp] : 0, u = y ? p[(y - 1) * lig + x] : 0, c = x >= bpp && y ? p[(y - 1) * lig + x - bpp] : 0, q = a + u - c;
      const pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c), pred = [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
      p[y * lig + x] = v + pred;
    }
  }
  return (u, v) => { // couleur (0 à 1, telle qu'elle est écrite) au point u, v
    const x = Math.min(w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * w))), y = Math.min(h - 1, Math.max(0, Math.floor((v - Math.floor(v)) * h)));
    if (type === 3) { const i = (p[y * lig + ((x * bits) >> 3)] >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1); return [pal[i * 3] / 255, pal[i * 3 + 1] / 255, pal[i * 3 + 2] / 255]; }
    const i = y * lig + x * can; return can < 3 ? [p[i] / 255, p[i] / 255, p[i] / 255] : [p[i] / 255, p[i + 1] / 255, p[i + 2] / 255];
  };
}

/** @param {string} fichier chemin du .glb */
export async function lire(fichier) {
  await MeshoptDecoder.ready;
  const b = readFileSync(fichier), lj = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + lj)), bin = b.subarray(28 + lj);
  let texture = null;
  if (j.images?.length) { const v = j.bufferViews[j.images[0].bufferView]; texture = png(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); }
  // Node ne sait pas charger d'image : on les retire, la texture est lue au-dessus
  const sans = structuredClone(j); delete sans.images; delete sans.textures; delete sans.samplers; for (const m of sans.materials) for (const k of ['baseColorTexture', 'metallicRoughnessTexture']) delete m.pbrMetallicRoughness?.[k];
  let t = Buffer.from(JSON.stringify(sans)); t = Buffer.concat([t, Buffer.alloc((4 - (t.length % 4)) % 4, 0x20)]);
  const h = Buffer.from(b.subarray(0, 20)); h.writeUInt32LE(28 + t.length + bin.length, 8); h.writeUInt32LE(t.length, 12);
  const glb = Buffer.concat([h, t, b.subarray(20 + lj, 28 + lj), bin]);
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '');
  const scene = g.scene, mailles = [], os = [], rangs = new Map();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isMesh) mailles.push(o); });
  for (const m of mailles) if (m.isSkinnedMesh) for (const q of m.skeleton.bones) if (!rangs.has(q)) { rangs.set(q, os.length); os.push(q); }

  // sommets : dans le repère de chaque squelette, avant toute pose (la pose de repos est choisie plus tard)
  const P = [], tri = [], poids = [], mat = [], teinte = [], inv = [], deMaille = [];
  for (const m of mailles) {
    const G = m.geometry, p = G.attributes.position, uv = G.attributes.uv, si = G.attributes.skinIndex, sw = G.attributes.skinWeight, base = P.length, v = new THREE.Vector3();
    if (m.isSkinnedMesh) inv.push({ im: m.skeleton.boneInverses.map((x) => x.clone().multiply(m.bindMatrix)), bi: m.bindMatrixInverse, bones: m.skeleton.bones, maille: m });
    else { // objet posé sur un os (les bois du cerf) : comme s'il avait un seul os, celui qui le porte
      let q = m.parent; while (q && !rangs.has(q)) q = q.parent; if (!q) throw new Error(`${m.name} : aucun os ne le porte`);
      const id = new THREE.Matrix4(); inv.push({ im: [q.matrixWorld.clone().invert().multiply(m.matrixWorld)], bi: id, bones: [q], maille: { matrixWorld: id } });
    }
    const bones = inv[inv.length - 1].bones;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); P.push(v.clone()); deMaille.push(inv.length - 1);
      const l = []; if (!sw) l.push([0, 1]); else for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > 0.001) l.push([si.getComponent(i, k), w]); }
      const s = l.reduce((a, q) => a + q[1], 0) || 1; poids.push(l.map(([q, w]) => [rangs.get(bones[q]), w / s, q]));
    }
    const ix = G.index; for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i), b2 = ix.getX(i + 1), c = ix.getX(i + 2); tri.push([base + a, base + b2, base + c]); mat.push(/^Eyes/.test(m.name) && m.material.name === 'Main' ? 'Paupiere' : m.material.name);
      teinte.push(texture && uv ? texture((uv.getX(a) + uv.getX(b2) + uv.getX(c)) / 3, (uv.getY(a) + uv.getY(b2) + uv.getY(c)) / 3) : m.material.color.clone().convertLinearToSRGB().toArray());
    }
  }
  const mix = new THREE.AnimationMixer(scene), clips = {}; let actif = null;
  const pose = (nom, t) => { if (actif !== nom) { mix.stopAllAction(); mix.clipAction(clips[nom].clip).play(); actif = nom; } mix.setTime(Math.min(t, clips[nom].duree - 1e-4)); scene.updateMatrixWorld(true); };
  for (const a of g.animations) clips[a.name] = { clip: a, duree: a.duration };
  /** Sommets et os posés à l'instant t d'une animation. */
  const instantane = (nom, t) => {
    if (nom) pose(nom, t); else scene.updateMatrixWorld(true);
    const M = inv.map(({ im, bones, bi, maille }) => bones.map((q, k) => new THREE.Matrix4().multiplyMatrices(bi, q.matrixWorld).multiply(im[k]))), w = new THREE.Vector3();
    const pos = P.map((p, i) => { const r = new THREE.Vector3(); for (const [, k, q] of poids[i]) r.addScaledVector(w.copy(p).applyMatrix4(M[deMaille[i]][q]), k); return r.applyMatrix4(inv[deMaille[i]].maille.matrixWorld); });
    // three : la maille attachée suit ses os dans le monde
    return { pos, mondes: os.map((q) => q.matrixWorld.clone()) };
  };
  return { P, tri, poids: poids.map((l) => l.map(([q, k]) => [q, k])), mat, teinte, os: os.map((q) => q.name), parents: os.map((q) => (rangs.has(q.parent) ? rangs.get(q.parent) : -1)), clips, pose, instantane, mondes: () => os.map((q) => q.matrixWorld.clone()) };
}
