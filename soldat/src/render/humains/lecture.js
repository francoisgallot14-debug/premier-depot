// Lit la banque (banque.js, fabriquée par atelier/quaternius/banque.mjs) : décompression par le navigateur, sans réseau ni wasm.
import * as THREE from 'three';
import { FORMES, IMAGES } from './banque.js';

const octets = (b64) => { const s = atob(b64), r = new Uint8Array(s.length); for (let i = 0; i < r.length; i++) r[i] = s.charCodeAt(i); return r; };
const dezig = (v) => (v & 1 ? -(v + 1) / 2 : v / 2);

/** Une image de l'atlas. reduit : à moitié taille (téléphones modestes). */
async function image(url, couleur, reduit) {
  const o = octets(url.slice(url.indexOf(',') + 1)), im = await createImageBitmap(new Blob([o], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(reduit ? { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' } : {}) });
  const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; if (couleur) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

/**
 * Rend { os: [[nom, parent]…], corps: { homme, femme }, pieces: { homme, femme, objets }, fiches, images: { detail, masque, normale } }.
 * Une pièce : { n, pos, nor, lisse (normales adoucies pour le contour), uv, si, sw, zone, tri, tri2 (version légère) }.
 */
export async function litBanque({ reduit = false } = {}) {
  const brut = new Uint8Array(await new Response(new Blob([octets(FORMES)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const fin = brut.indexOf(0), meta = JSON.parse(new TextDecoder().decode(brut.subarray(0, fin))), [tp, tn, tu, ti, tw, tz, tt, t2] = meta.tailles; let o = fin + 1;
  const large = (n) => { const a = brut.subarray(o, o + n), b = brut.subarray(o + n, o + 2 * n); o += 2 * n; return (i) => dezig(a[i] | (b[i] << 8)); }, court = (n) => { const a = brut.subarray(o, o + n); o += n; return (i) => dezig(a[i]); };
  const P = large(tp), N = court(tn), U = large(tu), I = court(ti), W = court(tw), Z = court(tz), T = large(tt), L = large(t2), pieces = { homme: {}, femme: {}, objets: {} }; let v = 0, z = 0, t = 0, l = 0;
  const noms = meta.os.map((q) => q[0]), reflets = noms.map((n) => noms.indexOf(n.replace(/_([lr])$/, (_, c) => (c === 'l' ? '_r' : '_l'))));
  for (const [genre, nom, n, nt, nl, drapeaux] of meta.pieces) {
    const aZone = drapeaux & 1;
    const p = { nom, n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Uint16Array(n * 2), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4), zone: aZone ? new Uint8Array(n) : null, tri: new Uint16Array(nt * 3), lisse: null };
    const suite = (lire, base, k, f, m = 0) => { for (let c = 0; c < k; c++) { let q = 0; for (let i = 0; i < n; i++) { q += lire(base * k + c * n + i); if (m) q = ((q % m) + m) % m; f(i, c, q); } } };
    suite(P, v, 3, (i, c, q) => { p.pos[i * 3 + c] = q * meta.pas; }); suite(U, v, 2, (i, c, q) => { p.uv[i * 2 + c] = q * 4; });
    suite(N, v, 2, (i, c, q) => { p.nor[i * 3 + c] = ((((q + 128) % 256) + 256) % 256 - 128) / 127; });
    for (let i = 0; i < n; i++) { let x = p.nor[i * 3], y = p.nor[i * 3 + 1]; const d = 1 - Math.abs(x) - Math.abs(y); if (d < 0) { const a = x; x = (1 - Math.abs(y)) * (a >= 0 ? 1 : -1); y = (1 - Math.abs(a)) * (y >= 0 ? 1 : -1); } const h = Math.hypot(x, y, d) || 1; p.nor[i * 3] = x / h; p.nor[i * 3 + 1] = y / h; p.nor[i * 3 + 2] = d / h; }
    suite(I, v, 4, (i, c, q) => { p.si[i * 4 + c] = q; }, 256); suite(W, v, 3, (i, c, q) => { p.sw[i * 4 + c + 1] = Math.round(q * 255 / 63); }, 256);
    for (let i = 0; i < n; i++) p.sw[i * 4] = 255 - p.sw[i * 4 + 1] - p.sw[i * 4 + 2] - p.sw[i * 4 + 3];
    if (aZone) { suite(Z, z, 1, (i, c, q) => { p.zone[i] = q; }, 256); z += n; }
    for (let i = 0, neuf = 0; i < nt * 3; i++) { const q = neuf - T(t + i); p.tri[i] = q; if (q === neuf) neuf++; } t += nt * 3;
    if (nl) { p.tri2 = new Uint16Array(nl * 3); for (let i = 0, a = 0; i < nl; i++) { a += L(l + i); p.tri2[i * 3] = a; p.tri2[i * 3 + 1] = a + L(l + nl + i); p.tri2[i * 3 + 2] = a + L(l + nl * 2 + i); } l += nl * 3; } else p.tri2 = p.tri;
    v += n; pieces[genre][nom] = drapeaux & 2 ? double(p, reflets) : p;
  }
  const images = {}; if (typeof createImageBitmap === 'function') [images.detail, images.masque, images.normale] = await Promise.all([image(IMAGES.detail, true, reduit), image(IMAGES.masque, false, reduit), image(IMAGES.normale, false, reduit)]);
  return { ...meta, pieces, images, reflets };
}

const aLEnvers = (t, plus) => { const r = new Uint16Array(t.length); for (let i = 0; i < r.length; i += 3) { r[i] = t[i] + plus; r[i + 1] = t[i + 2] + plus; r[i + 2] = t[i + 1] + plus; } return r; };
/** Le reflet d'une pièce de l'autre côté du corps. */
export function reflet(p, reflets, plus = 0) { const pos = p.pos.slice(), nor = p.nor.slice(); for (let i = 0; i < p.n; i++) { pos[i * 3] *= -1; nor[i * 3] *= -1; } const tri = aLEnvers(p.tri, plus); return { ...p, pos, nor, si: p.si.map((i) => reflets[i]), tri, tri2: p.tri2 === p.tri ? tri : aLEnvers(p.tri2, plus), lisse: null }; }
/** La pièce et son reflet réunis. */
function double(p, reflets) {
  const q = reflet(p, reflets, p.n), suite = (a, b) => { const r = new a.constructor(a.length + b.length); r.set(a); r.set(b, a.length); return r; }, tri = suite(p.tri, q.tri);
  return { ...p, n: p.n * 2, pos: suite(p.pos, q.pos), nor: suite(p.nor, q.nor), uv: suite(p.uv, p.uv), si: suite(p.si, q.si), sw: suite(p.sw, p.sw), zone: p.zone && suite(p.zone, p.zone), tri, tri2: p.tri2 === p.tri ? tri : suite(p.tri2, q.tri2) };
}

/** Normales adoucies : les sommets au même endroit partagent la même, sinon le contour s'ouvre aux arêtes. Calculées à la première utilisation. */
export function lisse(p) {
  if (p.lisse) return p.lisse; const S = new Float32Array(p.n * 3), m = new Map();
  for (let i = 0; i < p.n; i++) { const k = (Math.round(p.pos[i * 3] * 1e4) + 3e4) * 4e9 + (Math.round(p.pos[i * 3 + 1] * 1e4) + 3e4) * 65536 + Math.round(p.pos[i * 3 + 2] * 1e4) + 3e4, j = m.get(k); if (j === undefined) m.set(k, i); const c = (j ?? i) * 3; S[c] += p.nor[i * 3]; S[c + 1] += p.nor[i * 3 + 1]; S[c + 2] += p.nor[i * 3 + 2]; if (j !== undefined) { S[i * 3] = NaN; S[i * 3 + 1] = j; } }
  for (let i = 0; i < p.n; i++) if (!Number.isNaN(S[i * 3])) { const l = Math.hypot(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]) || 1; S[i * 3] /= l; S[i * 3 + 1] /= l; S[i * 3 + 2] /= l; }
  for (let i = 0; i < p.n; i++) if (Number.isNaN(S[i * 3])) { const j = S[i * 3 + 1] * 3; S[i * 3] = S[j]; S[i * 3 + 1] = S[j + 1]; S[i * 3 + 2] = S[j + 2]; }
  return (p.lisse = S);
}
