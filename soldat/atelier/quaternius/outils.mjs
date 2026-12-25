// Outils de l'atelier : lire les modèles d'origine (glTF), les ramener à une même pose de repos, couper, souder, simplifier.
// Un maillage = { pos, nor, uv (Float32Array), si, sw (4 os et 4 poids par sommet), tri (Uint32Array) }.
import { readFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

await MeshoptSimplifier.ready;
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, TAILLES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** Lit un .gltf et son .bin : { maillages: [{ nom, matiere, … }], os: [noms], inverses: [matrices 4 × 4, en colonnes], parents }. */
export function litGltf(chemin) {
  const g = JSON.parse(readFileSync(chemin, 'utf8')), brut = readFileSync(chemin.replace(/gltf$/, 'bin')), octets = brut.buffer.slice(brut.byteOffset, brut.byteOffset + brut.length);
  const lit = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], k = TAILLES[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0), pas = (v.byteStride || k * T.BYTES_PER_ELEMENT) / T.BYTES_PER_ELEMENT;
    const s = new T(octets, o, (a.count - 1) * pas + k), r = new (a.normalized || T === Float32Array ? Float32Array : T)(a.count * k), d = a.normalized ? 2 ** (T.BYTES_PER_ELEMENT * 8) - 1 : 1;
    for (let j = 0; j < a.count; j++) for (let c = 0; c < k; c++) r[j * k + c] = s[j * pas + c] / d;
    return r;
  };
  const peau = g.skins[0], ibm = lit(peau.inverseBindMatrices), os = peau.joints.map((j) => g.nodes[j].name), parents = os.map(() => null);
  g.nodes.forEach((n) => (n.children || []).forEach((c) => { const i = os.indexOf(g.nodes[c].name); if (i >= 0) parents[i] = os.includes(n.name) ? n.name : null; }));
  const maillages = [];
  for (const m of g.meshes) for (const p of m.primitives) {
    const A = p.attributes;
    maillages.push({ nom: m.name, matiere: g.materials[p.material].name, pos: lit(A.POSITION), nor: lit(A.NORMAL), uv: lit(A.TEXCOORD_0), si: Uint16Array.from(lit(A.JOINTS_0)), sw: lit(A.WEIGHTS_0), tri: Uint32Array.from(lit(p.indices)) });
  }
  return { maillages, os, inverses: os.map((_, i) => Array.from(ibm.subarray(i * 16, i * 16 + 16))), parents };
}

// ───────── Matrices 4 × 4 en colonnes ─────────
export const mul = (a, b) => { const r = new Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; };
/** Inverse d'une matrice de déplacement (rotation, échelle, place). */
export function inverse(m) {
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = 1 / (a * A + b * B + c * C);
  const R = [A * D, (c * h - b * i) * D, (b * f - c * e) * D, B * D, (a * i - c * g) * D, (c * d - a * f) * D, C * D, (b * g - a * h) * D, (a * e - b * d) * D];
  return [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, -(R[0] * x + R[3] * y + R[6] * z), -(R[1] * x + R[4] * y + R[7] * z), -(R[2] * x + R[5] * y + R[8] * z), 1];
}

/** Déplace un maillage par ses os : chaque sommet suit le mélange des matrices de ses os (une par os). */
export function deplace(m, mats) {
  const pos = new Float32Array(m.pos.length), nor = new Float32Array(pos.length);
  for (let i = 0; i < pos.length / 3; i++) {
    const [x, y, z] = m.pos.subarray(i * 3), [u, v, w] = m.nor.subarray(i * 3); let s = 0;
    for (let k = 0; k < 4; k++) {
      const p = m.sw[i * 4 + k]; if (!p) continue; const M = mats[m.si[i * 4 + k]]; s += p;
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] += p * (M[c] * x + M[4 + c] * y + M[8 + c] * z + M[12 + c]); nor[i * 3 + c] += p * (M[c] * u + M[4 + c] * v + M[8 + c] * w); }
    }
    const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) { pos[i * 3 + c] /= s; nor[i * 3 + c] /= l; }
  }
  return { ...m, pos, nor };
}

/** Ne garde que les sommets utilisés. */
export function tasse(m) {
  const n = m.pos.length / 3, neuf = new Int32Array(n).fill(-1), vieux = []; for (const i of m.tri) if (neuf[i] < 0) { neuf[i] = vieux.length; vieux.push(i); }
  const prend = (A, k) => { const r = new A.constructor(vieux.length * k); vieux.forEach((v, j) => { for (let c = 0; c < k; c++) r[j * k + c] = A[v * k + c]; }); return r; };
  return { ...m, pos: prend(m.pos, 3), nor: prend(m.nor, 3), uv: prend(m.uv, 2), si: prend(m.si, 4), sw: prend(m.sw, 4), tri: Uint32Array.from(m.tri, (i) => neuf[i]) };
}
/** Triangles gardés : f(t, [a, b, c], m) dit oui ou non. */
export const garde = (m, f) => { const t = []; for (let i = 0; i < m.tri.length; i += 3) { const c = [m.tri[i], m.tri[i + 1], m.tri[i + 2]]; if (f(i / 3, c, m)) t.push(...c); } return tasse({ ...m, tri: Uint32Array.from(t) }); };

/** Coupe net selon une fonction du point : on garde d(x, y, z) ≥ 0, et les triangles à cheval sont recoupés. */
export function coupe(m, d) {
  const S = { pos: [...m.pos], nor: [...m.nor], uv: [...m.uv], si: [...m.si], sw: [...m.sw] }, D = [], tri = [], milieu = new Map();
  for (let i = 0; i < m.pos.length; i += 3) { const v = d(m.pos[i], m.pos[i + 1], m.pos[i + 2]); D.push(Math.abs(v) < 1e-5 ? 0 : v); }
  const entre = (a, b) => {
    if (a > b) [a, b] = [b, a]; const cle = a * 1e6 + b; if (milieu.has(cle)) return milieu.get(cle);
    const t = D[a] / (D[a] - D[b]), n = S.pos.length / 3; for (const [q, k] of [['pos', 3], ['nor', 3], ['uv', 2]]) for (let c = 0; c < k; c++) S[q].push(S[q][a * k + c] * (1 - t) + S[q][b * k + c] * t);
    const P = new Map(); for (const [v, w] of [[a, 1 - t], [b, t]]) for (let c = 0; c < 4; c++) if (S.sw[v * 4 + c]) P.set(S.si[v * 4 + c], (P.get(S.si[v * 4 + c]) || 0) + S.sw[v * 4 + c] * w);
    poids(P, S); milieu.set(cle, n); return n;
  };
  for (let i = 0; i < m.tri.length; i += 3) {
    const T = [m.tri[i], m.tri[i + 1], m.tri[i + 2]], out = [];
    for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3]; if (D[a] >= 0) out.push(a); if (D[a] * D[b] < 0) out.push(entre(a, b)); }
    for (let k = 2; k < out.length; k++) tri.push(out[0], out[k - 1], out[k]);
  }
  return tasse({ ...m, pos: Float32Array.from(S.pos), nor: Float32Array.from(S.nor), uv: Float32Array.from(S.uv), si: Uint16Array.from(S.si), sw: Float32Array.from(S.sw), tri: Uint32Array.from(tri) });
}
/** Ajoute à S les quatre os les plus forts d'un mélange. */
export function poids(P, S) {
  const l = [...P].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((t, [, w]) => t + w, 0) || 1;
  for (let k = 0; k < 4; k++) { S.si.push(l[k] ? l[k][0] : 0); S.sw.push(l[k] ? l[k][1] / s : 0); }
}

/** Réunit plusieurs maillages. */
export function reunit(...L) {
  const r = { pos: [], nor: [], uv: [], si: [], sw: [], tri: [] }; let n = 0;
  for (const m of L) { for (const k of ['pos', 'nor', 'uv', 'si', 'sw']) for (const v of m[k]) r[k].push(v); for (const i of m.tri) r.tri.push(i + n); n += m.pos.length / 3; }
  return { pos: Float32Array.from(r.pos), nor: Float32Array.from(r.nor), uv: Float32Array.from(r.uv), si: Uint16Array.from(r.si), sw: Float32Array.from(r.sw), tri: Uint32Array.from(r.tri) };
}

/**
 * Simplifie jusqu'à `but` triangles (sommets d'origine gardés : seule la liste des triangles raccourcit). Les coutures de texture et les poids d'os comptent.
 * bords : garde les bords ouverts tels quels (là où deux pièces se rejoignent) ; null : libres, sans jeter les petits morceaux. Rend la nouvelle liste de triangles.
 */
export function simplifie(m, but, { bords = false, normale = 0.5, uv = 0.5, os = 0.4 } = {}) {
  if (m.tri.length / 3 <= but) return m.tri;
  const n = m.pos.length / 3, k = 7, A = new Float32Array(n * k);
  for (let i = 0; i < n; i++) {
    A.set(m.nor.subarray(i * 3, i * 3 + 3), i * k); A.set(m.uv.subarray(i * 2, i * 2 + 2), i * k + 3);
    // deux nombres qui résument les os : les frontières entre os restent bien découpées
    let a = 0, b = 0; for (let c = 0; c < 4; c++) { const w = m.sw[i * 4 + c], o = m.si[i * 4 + c]; a += w * Math.sin(o * 12.9); b += w * Math.cos(o * 7.7); } A[i * k + 5] = a; A[i * k + 6] = b;
  }
  const [t] = MeshoptSimplifier.simplifyWithAttributes(m.tri, m.pos, 3, A, k, [normale, normale, normale, uv, uv, os, os], null, Math.floor(but) * 3, 1, bords ? ['LockBorder'] : bords === null ? ['Permissive'] : bords === 0 ? [] : ['Prune']);
  return t;
}
