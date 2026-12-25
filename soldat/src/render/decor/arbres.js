// Les arbres. Chaque modèle existe en trois finesses (0 de près, 1 à distance, 2 au loin) et prend ses couleurs dans la palette du monde.
import { createRng } from '../../core/rng.js';
import { Pate, teinte, sin, cos, abs, min, max, hypot, PI, exp, borne, doux, mel, fois } from './outils.js';

// ───────────────────────── Arbres ─────────────────────────

/** Assombrit les creux entre les masses d'un feuillage. */
function creux(blobs, moi, x, y, z) {
  let o = 0;
  for (const b of blobs) {
    if (b === moi) continue;
    const d = hypot((x - b.c[0]) / b.r[0], (y - b.c[1]) / b.r[1], (z - b.c[2]) / b.r[2]);
    o = max(o, doux(1.42, 0.92, d) * (y < b.c[1] + b.r[1] * 0.4 ? 1 : 0.55));
  }
  return o;
}

export function peintreFeuillage(pal, blobs, bas, haut) {
  return (b) => (x, y, z, nx, ny) => {
    const h = doux(bas, haut, y), l = borne(0.5 + ny * 0.5, 0, 1);
    let c = mel(pal[0], pal[1], doux(0.05, 0.62, h * 0.45 + l * 0.6));
    c = mel(c, pal[2], doux(0.55, 1.05, h * 0.5 + l * 0.62));
    return mel(c, fois(pal[0], 0.62), creux(blobs, b, x, y, z) * 0.8);
  };
}

const CHENES = [
  { bend: [0.55, 0.2], noeud: 1, blobs: [
    { c: [0.35, 7.0, 0.1], r: [2.5, 1.9, 2.4] }, { c: [-1.95, 5.7, 0.7], r: [1.75, 1.3, 1.65] },
    { c: [2.15, 5.6, -0.8], r: [1.75, 1.25, 1.7] }, { c: [0.55, 5.25, 2.0], r: [1.6, 1.15, 1.5] },
    { c: [-0.4, 5.55, -2.05], r: [1.65, 1.2, 1.55] }, { c: [0.1, 8.5, -0.3], r: [1.65, 1.3, 1.6] }] },
  { bend: [-0.75, 0.35], noeud: 0, blobs: [
    { c: [-0.9, 6.9, 0.2], r: [2.3, 1.7, 2.2] }, { c: [1.5, 6.0, 0.9], r: [1.9, 1.35, 1.8] },
    { c: [-2.6, 5.4, -0.9], r: [1.6, 1.15, 1.5] }, { c: [0.6, 5.5, -1.9], r: [1.7, 1.2, 1.6] },
    { c: [-0.9, 5.2, 2.1], r: [1.55, 1.1, 1.45] }, { c: [0.6, 8.1, -0.2], r: [1.7, 1.35, 1.65] }] },
  { bend: [0.2, -0.85], noeud: 1, blobs: [
    { c: [0.1, 6.6, -0.8], r: [2.2, 1.6, 2.2] }, { c: [1.9, 5.5, 0.9], r: [1.8, 1.25, 1.65] },
    { c: [-2.0, 5.9, 0.5], r: [1.9, 1.35, 1.75] }, { c: [-0.3, 5.3, -2.7], r: [1.5, 1.05, 1.4] },
    { c: [0.2, 7.9, 0.7], r: [2.0, 1.4, 1.9] }, { c: [-0.4, 9.0, -0.5], r: [1.25, 1.0, 1.2] }] },
];

function chene(C, v, niveau) {
  const loin = niveau > 0, m = new Pate(), rng = createRng(100 + v), { blobs, bend, noeud } = CHENES[v];
  const nr = 5 + (v % 2), ph = rng.range(0, 6);
  // axe du tronc : une courbe avec du caractère
  const axe = (y) => {
    const t = y / 5;
    return [bend[0] * sin(t * 2.6) * t, bend[1] * sin(t * 2.2 + 0.5) * t];
  };
  const ys = loin ? niveau > 1 ? [-0.15, 0.8, 5.2] : [-0.15, 0.3, 1.0, 2.8, 5.2] : [-0.2, 0.1, 0.35, 0.75, 1.3, 2.1, 3.0, 4.0, 5.2];
  const rayon = (y) => 0.42 * (1 - 0.075 * y) * (y > 3.8 ? 0.94 : 1) + 0.42 * 0.5 * exp(-y * 2.4);
  const pts = ys.map((y) => { const [x, z] = axe(max(0, y)); return [x, y, z, rayon(y)]; });
  const relief = (t, an) => {
    const y = ys[Math.round(t * (ys.length - 1))], e = exp(-y * 2.2);
    const racine = (0.5 + 0.5 * cos(an * nr + ph)) ** 2;
    return 1 + e * (racine * 1.15 - 0.22) + 0.07 * sin(an * 3 + y * 1.1 + ph);
  };
  const couleur = (t, an, y) => {
    const creuxR = 0.5 + 0.5 * cos(an * nr + ph);
    let c = mel(C.ecorceSombre, C.ecorce, 0.35 + 0.65 * doux(0, 1.6, y) * 0.6 + creuxR * 0.35);
    c = mel(c, C.ecorceClaire, doux(2.2, 4.2, y) * 0.3);
    const vert = doux(1.5, 0.05, y + 0.5 * sin(an * 2 + ph)) * (0.35 + 0.65 * creuxR) + 0.45 * doux(0.2, 0.95, cos(an - 2.2)) * doux(3.4, 1.2, y);
    c = mel(c, mel(C.mousseSombre, C.mousse, creuxR), borne(vert, 0, 1) * 0.85);
    return fois(c, 0.62 + 0.38 * doux(-0.1, 0.5, y));
  };
  m.tube(pts, [14, 9, 4][niveau], { couleur, relief, freqU: 2, freqV: 0.3, sway: (t) => t * t * 0.25 });
  if (!loin) {
    // maîtresses branches
    blobs.forEach((b, k) => {
      if (k === 0) return;
      const y0 = 3.5 + (k % 3) * 0.45, [ax, az] = axe(y0), d = [b.c[0] - ax, b.c[1] - 0.2 - y0, b.c[2] - az];
      const pt = (t, r) => [ax + d[0] * t, y0 + d[1] * (t * t * 0.45 + t * 0.55) + 0.25 * sin(t * PI), az + d[2] * t, r];
      m.tube([pt(0, 0.2), pt(0.35, 0.16), pt(0.7, 0.115), pt(1, 0.07)], 5, {
        couleur: (t, an) => mel(C.ecorce, C.ecorceSombre, 0.3 + 0.45 * t + 0.25 * sin(an)), freqU: 1, freqV: 0.4, sway: (t) => 0.2 + t * 0.35,
      });
    });
    if (noeud) {   // un creux sombre dans le tronc, cerclé d'un bourrelet
      const y = 2.15, a = v === 0 ? 1.1 : 3.9, [x, z] = axe(y), r = rayon(y) * 1.02;
      const o = [x + cos(a) * r, y, z + sin(a) * r], n = [cos(a), 0, sin(a)], t = [-sin(a), 0, cos(a)];
      const at = (u, w, h) => [o[0] + t[0] * u + n[0] * h, o[1] + w, o[2] + t[2] * u + n[2] * h];
      const K = 9, cen = m.sommet(...at(0, 0, -0.02), ...n, [0.012, 0.009, 0.010], 0.02, 0, 0, 4);
      const ann = [[0.11, 0.17, 0.02, fois(C.ecorceSombre, 0.35)], [0.155, 0.225, 0.075, C.ecorceClaire], [0.225, 0.31, -0.02, C.ecorce]].map(([rx, ry, h, c]) => Array.from({ length: K }, (_, k) => {
        const q = (k / K) * PI * 2, e = h > 0.05 ? 0.5 : 0.85;
        return m.sommet(...at(cos(q) * rx, sin(q) * ry, h), n[0] * e - t[0] * cos(q) * 0.4, sin(q) * 0.6, n[2] * e - t[2] * cos(q) * 0.4, c, 0.02, k / K, 0.2, 1);
      }));
      for (let k = 0; k < K; k++) {
        const j = (k + 1) % K;
        m.tri(cen, ann[0][j], ann[0][k]);
        for (let q = 0; q < 2; q++) { m.tri(ann[q][k], ann[q][j], ann[q + 1][k]); m.tri(ann[q][j], ann[q + 1][j], ann[q + 1][k]); }
      }
    }
  }
  const peintre = peintreFeuillage(C.chene, blobs, 4.2, 9.4);
  const liste = loin ? blobs.map((b, k) => ({ c: b.c, r: b.r.map((q) => q * (niveau > 1 ? 1.16 : k ? 1.03 : 1.06)) })) : blobs;
  liste.forEach((b, k) => m.masse({
    c: b.c, r: b.r, detail: niveau ? 2 - niveau : k < 4 ? 2 : 1, bosses: 13, relief: [0.3, 0.26, 0][niveau], graine: 1000 + v * 20 + k, couleur: peintre(blobs[k]), plat: 0.72,
    feuilles: loin ? 0 : 38, tailleFeuille: 0.52, sway: loin ? 0.7 : (x, y, z) => 0.45 + 0.5 * hypot(x - b.c[0], z - b.c[2]) / b.r[0],
  }));
  return m.finir();
}

const SAPINS = {
  sapin: [
  { h: 11.2, bas: 4.3, tiers: 8, l: 2.15, bend: 0.16 },
  { h: 10.2, bas: 4.0, tiers: 7, l: 2.45, bend: -0.24 },
  { h: 12.0, bas: 4.9, tiers: 8, l: 1.85, bend: 0.08 },
  ],
  // chargés de neige : des étages plus lourds, qui retombent davantage
  sapin_neige: [
    { h: 11.6, bas: 3.7, tiers: 8, l: 2.1, bend: 0.12, neige: 1, chute: 1.35 },
    { h: 10.0, bas: 3.4, tiers: 7, l: 2.2, bend: -0.2, neige: 1, chute: 1.45 },
    { h: 12.8, bas: 4.4, tiers: 9, l: 1.75, bend: 0.1, neige: 1, chute: 1.3 },
  ],
  sapin_large: [
    { h: 8.6, bas: 3.0, tiers: 6, l: 2.75, bend: 0.2, neige: 1, chute: 1.5 },
    { h: 9.4, bas: 3.2, tiers: 6, l: 2.5, bend: -0.12, neige: 1, chute: 1.6 },
  ],
};

function sapin(C, v, niveau, sorte = 'sapin') {
  const loin = niveau > 0, m = new Pate(), rng = createRng(200 + v), S = SAPINS[sorte][v], blanc = teinte(0xeef4fb), ombreNeige = teinte(0x9dbbe2);
  const axe = (y) => S.bend * sin((y / S.h) * 3);
  const ys = loin ? [-0.15, 3.4, S.h * 0.8] : [-0.2, 0.15, 0.6, 1.6, 3.2, 5.5, S.h * 0.86];
  const ph = rng.range(0, 6);
  m.tube(ys.map((y) => [axe(y), y, 0, 0.34 * (1 - 0.075 * max(0, y)) + 0.15 * exp(-y * 2.6)]), loin ? 5 : 10, {
    couleur: (t, an, y) => {
      const c = mel(C.ecorceSombre, C.ecorceSapin, 0.4 + 0.5 * doux(0, 2, y) + 0.2 * sin(an * 5 + ph));
      return fois(mel(c, C.mousse, 0.75 * doux(0.9, 0.0, y + 0.3 * sin(an * 3 + ph))), (0.65 + 0.35 * doux(0, 0.6, y)) * (1 - 0.6 * doux(S.bas - 0.8, S.bas + 1.2, y)));
    },
    relief: (t, an) => 1 + (t < 0.4 ? 0.3 * (0.5 + 0.5 * cos(an * 5 + ph)) * (1 - t / 0.4) : 0), freqU: 2, freqV: 0.3, sway: (t) => t * 0.2,
  });
  const rng2 = createRng(250 + v);
  if (!loin) {                                          // quelques chicots morts sous les branches
    for (let k = 0; k < 4; k++) {
      const y = S.bas - 0.5 - k * 0.42, a = ph + k * 2.3, l = rng2.range(0.55, 0.95), x = axe(y);
      m.tube([[x + cos(a) * 0.2, y, sin(a) * 0.2, 0.045], [x + cos(a) * l * 0.7, y - 0.02, sin(a) * l * 0.7, 0.03], [x + cos(a + 0.2) * l * 1.3, y + 0.12, sin(a + 0.2) * l * 1.3, 0.006]], 3, { couleur: () => mel(C.ecorceSombre, C.ecorceSapin, 0.55), sway: () => 0.08 });
    }
  }
  const tiers = S.tiers;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = S.bas + (S.h - S.bas - 0.55) * (t ** 0.9), L = S.l * (1 - t * 0.84) * (k ? 1 : 0.9);
    const cx = axe(y), chute = 0.7 * (0.4 + 0.6 * (1 - t)) * (S.chute || 1);
    const n = Math.round(8.4 - t * 3.4), dec = rng.range(0, 6);
    const sombre = mel(C.sapin[0], C.sapin[1], t * 0.6), clair = mel(C.sapin[1], C.sapin[2], 0.35 + t * 0.5);
    const hy = (f) => 0.4 * (1 - f) - chute * f * f + 0.1 * f * f * f * f;   // profil d'une branche
    if (loin) {      // mêmes pointes au même endroit que de près : le changement de modèle ne se voit pas
      const B = Array.from({ length: n }, (_, j) => ({ a: dec + ((j + rng.range(-0.16, 0.16)) / n) * PI * 2, l: L * rng.range(0.82, 1.14), w: rng.next(), up: rng.range(-0.16, 0.16), t: rng.range(0.84, 1.2) }));
      const cen = m.sommet(cx, y + 0.62 + (k === tiers - 1 ? 0.7 : 0), 0, 0, 1, 0, S.neige ? mel(clair, blanc, 0.85) : mel(sombre, clair, 0.4), 0.6, 0.2, 0.2, 0), des = m.sommet(cx, y + 0.3, 0, 0, -1, 0, fois(sombre, 0.62), 0.6, 0.4, 0.3, 0), hau = [], bas = [];
      const pose = (a, r, h, c, u) => {
        const x = cos(a), z = sin(a);
        hau.push(m.sommet(cx + x * r, h, z * r, x * 0.6, 0.72, z * 0.6, c, 0.75, u, r * 0.3 + k * 0.23, 0));
        bas.push(m.sommet(cx + x * r, h - 0.03, z * r, x * 0.4, -0.75, z * 0.4, fois(c, 0.85), 0.75, u, r * 0.3, 0));
      };
      B.forEach((q, j) => {
        const p = B[(j + 1) % n], a2 = p.a + (j === n - 1 ? PI * 2 : 0);
        pose(q.a, q.l * 1.05, y + q.up + hy(1.05) - 0.05, S.neige ? mel(clair, blanc, 0.62) : fois(clair, q.t), j * 0.74);
        pose((q.a + a2) / 2, (q.l + p.l) * 0.31, y + hy(0.62) - 0.12, S.neige ? mel(clair, ombreNeige, 0.45) : fois(mel(sombre, clair, 0.35), q.t), j * 0.74 + 0.37);
      });
      for (let j = 0; j < n * 2; j++) { const q = (j + 1) % (n * 2); m.tri(cen, hau[q], hau[j]); m.tri(des, bas[j], bas[q]); }
      continue;
    }
    // chaque étage : des branches en palmes dentelées qui retombent, avec un dessous plus sombre
    for (let j = 0; j < n; j++) {
      const a = dec + ((j + rng.range(-0.16, 0.16)) / n) * PI * 2, l = L * rng.range(0.82, 1.14), w = ((PI * 2 * L * 0.62) / n) * 1.32 * rng.range(0.9, 1.1);
      const dx = cos(a), dz = sin(a), sx = -dz, sz = dx, up = rng.range(-0.16, 0.16), tint = rng.range(0.84, 1.2);
      const pt = (f, s, h) => [cx + dx * f * l + sx * s * w, y + up + hy(f) + h, dz * f * l + sz * s * w];
      const vert = (f, s) => fois(mel(sombre, clair, borne(f * 0.85 + abs(s) * 0.45 - 0.08, 0, 1)), tint);
      // la neige tient au milieu des branches, les bords et les pointes restent verts
      const col = S.neige ? (f, s) => mel(vert(f, s), mel(ombreNeige, blanc, borne(0.35 + f * 0.7 + t * 0.3, 0, 1)), doux(0.05, 0.3, f) * (1 - 0.86 * doux(0.08, 0.42, abs(s))) * (1 - 0.35 * doux(0.9, 1.08, f))) : vert;
      const som = (f, s, h) => {
        const q = [dx * (0.3 + f * 0.6) + sx * s * 1.1, 0.9, dz * (0.3 + f * 0.6) + sz * s * 1.1], r = hypot(...q);
        return m.sommet(...pt(f, s, h), q[0] / r, q[1] / r, q[2] / r, col(f, s), 0.35 + f * 0.65, f * 0.6 + j * 0.37, s * 0.5 + k * 0.23, 0);
      };
      const som2 = (f, s, h) => m.sommet(...pt(f, s, h - 0.03), dx * f * 0.6 + sx * s * 0.5, -0.75, dz * f * 0.6 + sz * s * 0.5, fois(vert(f, s), 0.62 + 0.5 * f), 0.35 + f * 0.65, f * 0.6 + j * 0.37, s * 0.5 + k * 0.23, 0);
      const E = [[0.04, 0.16, -0.04], [0.36, 0.5, -0.17], [0.40, 0.33, -0.07], [0.62, 0.47, -0.17], [0.66, 0.28, -0.06], [0.85, 0.32, -0.14], [0.88, 0.14, -0.04], [1.08, 0.0, -0.06]];
      const e = [som(0, 0, 0.06), som(0.36, 0, 0.06), som(0.64, 0, 0.04), som(0.87, 0, 0.0)], tip = som(1.08, 0, -0.06);
      const d0 = som2(0.02, 0, 0.02), d1 = som2(0.6, 0, -0.02);
      for (const g of [1, -1]) {
        const b = E.slice(0, 7).map(([f, s, h]) => som(f, s * g, h)), u = E.map(([f, s, h]) => som2(f, s * g, h));
        const T = g > 0 ? (p, q, r) => m.tri(p, r, q) : (p, q, r) => m.tri(p, q, r), U = g > 0 ? (p, q, r) => m.tri(p, q, r) : (p, q, r) => m.tri(p, r, q);
        T(e[0], b[0], b[1]); T(e[0], b[1], e[1]); T(e[1], b[1], b[2]); T(e[1], b[2], b[3]); T(e[1], b[3], e[2]); T(e[2], b[3], b[4]); T(e[2], b[4], b[5]); T(e[2], b[5], e[3]); T(e[3], b[5], b[6]); T(e[3], b[6], tip);
        U(d0, u[0], u[1]); U(d0, u[1], d1); U(d1, u[1], u[3]); U(d1, u[3], u[5]); U(d1, u[5], u[7]);
      }
    }
  }
  if (!loin) {   // flèche
    const y = S.h - 0.75, x = axe(y);
    m.tube([[x, y, 0, 0.2], [x, S.h + 0.35, 0, 0.01]], 5, { couleur: (t) => (S.neige ? mel(ombreNeige, blanc, t) : mel(C.sapin[1], C.sapin[2], 0.4 + t * 0.6)), nature: 0, sway: () => 0.8 });
  }
  return m.finir();
}

const BOULEAUX = [
  { bend: [0.5, 0.25], jumeau: 0, blobs: [
    { c: [0.55, 7.5, 0.2], r: [1.75, 1.5, 1.65] }, { c: [-0.75, 6.3, 0.55], r: [1.45, 0.95, 1.3] }, { c: [1.6, 6.1, -0.45], r: [1.4, 0.9, 1.25] },
    { c: [0.2, 5.5, -1.1], r: [1.3, 0.75, 1.15] }, { c: [0.45, 8.9, 0.1], r: [1.05, 1.15, 1.0] }, { c: [0.8, 5.2, 1.25], r: [1.1, 0.62, 1.0] }] },
  { bend: [-0.45, 0.5], jumeau: 1, blobs: [
    { c: [-0.7, 7.3, 0.5], r: [1.7, 1.35, 1.6] }, { c: [0.95, 6.6, -0.7], r: [1.6, 1.15, 1.5] }, { c: [-1.6, 5.9, -0.3], r: [1.3, 0.8, 1.2] },
    { c: [-0.1, 5.4, 1.5], r: [1.3, 0.75, 1.15] }, { c: [1.7, 5.4, 0.3], r: [1.15, 0.7, 1.05] }, { c: [-0.4, 8.7, 0.4], r: [1.05, 1.1, 1.0] }] },
];

function bouleau(C, v, niveau) {
  const loin = niveau > 0, m = new Pate(), { blobs, bend, jumeau } = BOULEAUX[v];
  const tronc = (bx, bz, r0, x0, z0, H) => {
    const ys = niveau > 1 ? [-0.1, H] : loin ? [-0.1, 2.6, H] : [-0.15, 0.2, 0.7, 1.7, 2.9, 4.3, 5.9, H];
    m.tube(ys.map((y) => { const t = max(0, y) / 6; return [x0 + bx * sin(t * 2.3) * t, y, z0 + bz * sin(t * 2.6) * t, r0 * (1 - 0.095 * max(0, y)) + r0 * 0.55 * exp(-y * 4)]; }), [8, 5, 3][niveau], {
      couleur: (t, an, y) => {
        const c = mel(C.troncOmbre, C.tronc, 0.45 + 0.55 * doux(0.2, 1.6, y) - 0.12 * sin(an * 2));
        return mel(c, mel(C.mousseSombre, C.ecorceSombre, 0.45), 0.85 * doux(0.75, 0.0, y + 0.22 * sin(an * 3 + v)));
      },
      nature: 2, freqU: 1, freqV: 0.36, sway: (t) => t * t * 0.4,
    });
  };
  tronc(bend[0], bend[1], 0.235, 0, 0, 7.6);
  if (jumeau) tronc(-bend[0] * 2.6, -bend[1] * 2.0, 0.15, 0.13, -0.1, 6.4);
  if (!loin) blobs.slice(1, 6).forEach((b, k) => {
    const y0 = 3.9 + k * 0.5, t = y0 / 6, x = bend[0] * sin(t * 2.3) * t, z = bend[1] * sin(t * 2.6) * t;
    m.tube([[x, y0, z, 0.075], [(x + b.c[0]) / 2, (y0 + b.c[1]) / 2 + 0.15, (z + b.c[2]) / 2, 0.05], [b.c[0], b.c[1], b.c[2], 0.02]], 4, { couleur: () => mel(C.troncOmbre, C.ecorceSombre, 0.45), nature: 2, sway: (q) => 0.3 + q * 0.4 });
  });
  const peintre = peintreFeuillage(C.bouleau, blobs, 4.8, 9.4);
  blobs.forEach((b, k) => m.masse({
    c: b.c, r: niveau > 1 ? fois(b.r, 1.16) : b.r, detail: niveau ? 2 - niveau : k < 3 ? 2 : 1, bosses: 11, relief: [0.42, 0.36, 0][niveau], graine: 1100 + v * 20 + k, couleur: peintre(b), plat: 0.85, freq: 0.5,
    feuilles: loin ? 0 : 42, tailleFeuille: 0.5, sway: loin ? 0.9 : (x, y, z) => 0.6 + 0.6 * hypot(x - b.c[0], z - b.c[2]) / b.r[0],
  }));
  return m.finir();
}

// ───────── Marais : saules, cyprès des eaux, arbres morts ─────────

/** Lanière qui pend (feuilles de saule, mousse grise) : dentelée, visible des deux côtés, elle se balance par le bas. */
function laniere(m, x, y, z, dx, dz, long, larg, haut, bas, rng, seg = 3, sway = 1) {
  const sx = -dz, sz = dx, A = [], B = [], out = rng.range(0.1, 0.35), dec = rng.next();
  for (let q = 0; q <= seg; q++) {
    const t = q / seg, w = larg * (q === seg ? 0.12 : 0.5 * (1 - t * 0.35) * (q % 2 ? 1.15 : 0.8)), o = out * sin(t * 2.2), Y = y - long * t;
    const X = x + dx * o, Z = z + dz * o, c = mel(haut, bas, t), s = 0.4 + sway * 1.3 * t;
    for (const g of [1, -1]) {
      A.push(m.sommet(X + sx * w * g, Y, Z + sz * w * g, dx * 0.75 + sx * g * 0.3, 0.45, dz * 0.75 + sz * g * 0.3, c, s, dec + g * 0.12, t * long * 0.4, 0));
      B.push(m.sommet(X + sx * w * g, Y, Z + sz * w * g, -dx * 0.75, 0.1, -dz * 0.75, fois(c, 0.62), s, dec + g * 0.12, t * long * 0.4, 0));
    }
  }
  for (let q = 0; q < seg; q++) {
    const k = q * 2;
    m.tri(A[k], A[k + 1], A[k + 2]); m.tri(A[k + 1], A[k + 3], A[k + 2]);
    m.tri(B[k], B[k + 2], B[k + 1]); m.tri(B[k + 1], B[k + 2], B[k + 3]);
  }
}

const SAULES = [
  { bend: [0.9, 0.35], blobs: [{ c: [0.7, 6.5, 0.2], r: [2.3, 1.35, 2.2] }, { c: [-1.3, 5.7, 0.7], r: [1.7, 1.0, 1.6] }, { c: [2.4, 5.6, -0.6], r: [1.6, 0.95, 1.55] }, { c: [0.5, 5.6, 1.9], r: [1.5, 0.9, 1.4] }, { c: [0.2, 5.8, -1.8], r: [1.6, 0.95, 1.5] }] },
  { bend: [-0.8, -0.5], blobs: [{ c: [-0.7, 6.2, -0.4], r: [2.4, 1.3, 2.3] }, { c: [1.3, 5.7, 0.5], r: [1.7, 1.0, 1.6] }, { c: [-2.4, 5.2, 0.5], r: [1.6, 0.9, 1.5] }, { c: [-0.4, 5.3, 1.8], r: [1.6, 0.9, 1.4] }, { c: [-0.3, 5.5, -2.2], r: [1.5, 0.9, 1.5] }] },
];

function saule(C, v, niveau) {
  const m = new Pate(), rng = createRng(600 + v), { bend, blobs } = SAULES[v], nr = 6, ph = rng.range(0, 6);
  const axe = (y) => { const t = y / 5; return [bend[0] * t * t + 0.25 * sin(t * 4 + ph) * t, bend[1] * t * t + 0.2 * cos(t * 3.4) * t]; };
  const ys = [[-0.2, 0.1, 0.4, 0.9, 1.6, 2.5, 3.4, 4.4, 5.3], [-0.15, 0.4, 1.4, 3.2, 5.3], [-0.15, 1.0, 5.3]][niveau];
  m.tube(ys.map((y) => { const [x, z] = axe(max(0, y)); return [x, y, z, 0.46 * (1 - 0.09 * max(0, y)) + 0.34 * exp(-y * 1.9)]; }), [13, 8, 4][niveau], {
    relief: (t, an) => { const y = ys[Math.round(t * (ys.length - 1))]; return 1 + exp(-y * 1.5) * ((0.5 + 0.5 * cos(an * nr + ph)) ** 2 * 1.1 - 0.25) + 0.12 * sin(an * 3 + y * 1.7 + ph); },
    couleur: (t, an, y) => {
      const creux = 0.5 + 0.5 * cos(an * nr + ph), c = mel(C.ecorceSombre, C.ecorce, 0.3 + 0.5 * creux + 0.2 * doux(1, 4, y));
      return fois(mel(c, mel(C.mousseSombre, C.mousse, creux), borne(doux(1.8, 0, y) * 0.5 + 0.5 * doux(0.1, 0.95, cos(an - 1.4)) * doux(4.4, 1.4, y), 0, 1) * 0.8), 0.6 + 0.4 * doux(-0.1, 0.6, y));
    },
    freqU: 2, freqV: 0.3, sway: (t) => t * t * 0.25,
  });
  if (!niveau) blobs.slice(1).forEach((b, k) => {
    const y0 = 3.0 + k * 0.5, [ax, az] = axe(y0), pt = (t, r) => [ax + (b.c[0] - ax) * t, y0 + (b.c[1] - y0) * (0.35 * t + 0.65 * sin(t * 1.57)), az + (b.c[2] - az) * t, r];
    m.tube([pt(0, 0.21), pt(0.35, 0.16), pt(0.7, 0.11), pt(1, 0.06)], 5, { couleur: (t, an) => mel(C.ecorce, C.ecorceSombre, 0.35 + 0.35 * sin(an)), sway: (t) => 0.2 + t * 0.3 });
  });
  const peintre = peintreFeuillage(C.chene, blobs, 4.6, 7.6);
  blobs.forEach((b, k) => m.masse({ c: b.c, r: niveau > 1 ? fois(b.r, 1.14) : b.r, detail: niveau ? 2 - niveau : k < 3 ? 2 : 1, bosses: 12, relief: [0.32, 0.26, 0][niveau], graine: 1300 + v * 20 + k, couleur: peintre(b), plat: 0.7, feuilles: niveau ? 0 : 26, tailleFeuille: 0.46, sway: 0.6 }));
  // rideaux de feuilles tout autour
  const n = [44, 20, 9][niveau];
  for (let k = 0; k < n; k++) {
    const b = blobs[k % blobs.length], a = k * 2.399 + rng.range(-0.3, 0.3), e = rng.range(0.72, 0.98), dx = cos(a), dz = sin(a), long = rng.range(1.4, 3.3) * (k % 3 ? 1 : 0.7);
    const t = rng.range(0.85, 1.15), y = b.c[1] - b.r[1] * 0.28;
    laniere(m, b.c[0] + dx * b.r[0] * e, y, b.c[2] + dz * b.r[2] * e, dx, dz, min(long, y - 1.7), [0.52, 0.95, 1.9][niveau] * t, fois(mel(C.chene[0], C.chene[1], 0.55), t), fois(mel(C.chene[1], C.chene[2], 0.75), t), rng, [4, 2, 1][niveau]);
  }
  return m.finir();
}

const CYPRES = [
  { h: 9.6, etages: [[5.6, 1.9, 0.9, 0.4], [7.2, 2.3, -0.7, -0.5], [8.6, 1.9, 0.4, 0.5], [9.9, 1.15, 0, 0]] },
  { h: 10.8, etages: [[6.2, 2.1, -0.9, 0.5], [7.9, 1.9, 0.8, 0.3], [9.4, 2.0, -0.3, -0.5], [10.9, 1.2, 0.1, 0.1]] },
  { h: 8.4, etages: [[5.2, 1.7, 0.8, -0.6], [6.7, 2.2, -0.5, 0.5], [8.4, 1.5, 0.1, 0]] },
];

/** Cyprès des eaux : pied évasé en contreforts, feuillage en plateaux, mousse grise qui pend. */
function cypres(C, v, niveau) {
  const m = new Pate(), rng = createRng(640 + v), S = CYPRES[v], nr = 7 + v % 2, ph = rng.range(0, 6);
  const ys = [[-0.2, 0.1, 0.35, 0.8, 1.4, 2.3, 4, 6.4, S.h], [-0.15, 0.5, 1.6, 4, S.h], [-0.15, 1.2, S.h]][niveau];
  m.tube(ys.map((y) => [0.18 * sin(y * 0.6 + ph), y, 0.14 * cos(y * 0.5), 0.33 * (1 - 0.078 * max(0, y)) + 0.52 * exp(-y * 1.15)]), [16, 9, 4][niveau], {
    relief: (t, an) => { const y = ys[Math.round(t * (ys.length - 1))]; return 1 + exp(-y * 0.95) * ((0.5 + 0.5 * cos(an * nr + ph)) ** 1.5 * 0.85 - 0.42); },
    couleur: (t, an, y) => {
      const creux = 0.5 + 0.5 * cos(an * nr + ph), c = mel(C.ecorceSombre, mel(C.ecorce, C.ecorceClaire, 0.35 * doux(1, 5, y)), 0.2 + 0.75 * creux);
      return fois(mel(c, C.mousse, 0.75 * doux(1.1, 0.1, y + 0.4 * sin(an * 3 + ph)) * creux), 0.55 + 0.45 * doux(-0.1, 0.9, y));     // le pied garde la trace de l'eau
    },
    freqU: 2, freqV: 0.25, sway: (t) => t * t * 0.3,
  });
  if (!niveau) for (let k = 0; k < 5; k++) {            // genoux qui sortent de terre autour
    const a = ph + k * 1.35, d = rng.range(1.0, 1.7), h = rng.range(0.22, 0.6);
    m.tube([[cos(a) * d, -0.1, sin(a) * d, 0.17], [cos(a) * d * 1.02, h * 0.6, sin(a) * d * 1.02, 0.1], [cos(a) * d, h, sin(a) * d, 0.035]], 5, { couleur: (t) => mel(C.ecorceSombre, C.ecorceClaire, 0.25 + t * 0.5), bout: true });
  }
  const blobs = S.etages.map(([y, r, x, z]) => ({ c: [x, y, z], r: [r, r * 0.34, r * 0.92] }));
  if (!niveau) blobs.forEach((b) => { for (const g of [0, 1]) m.tube([[0.1, b.c[1] - 0.9, 0, 0.1], [b.c[0] * 0.5 + g * 0.4, b.c[1] - 0.4, b.c[2] * 0.5 - g * 0.5, 0.07], [b.c[0] + (g ? 0.7 : -0.6), b.c[1] - 0.05, b.c[2] + (g ? -0.6 : 0.6), 0.03]], 4, { couleur: () => mel(C.ecorceSombre, C.ecorce, 0.5), sway: (t) => 0.2 + t * 0.3 }); });
  const peintre = peintreFeuillage(C.sapin, blobs, 4.8, S.h + 0.6);
  blobs.forEach((b, k) => m.masse({ c: b.c, r: niveau > 1 ? fois(b.r, 1.12) : b.r, detail: niveau ? 2 - niveau : 2, bosses: 14, relief: [0.42, 0.34, 0][niveau], graine: 1400 + v * 20 + k, couleur: peintre(b), plat: 0.55, freq: 0.45, feuilles: niveau ? 0 : 30, tailleFeuille: 0.44, sway: 0.65 }));
  const gris = mel(C.mousse, C.ecorceClaire, 0.45), n = [15, 6, 0][niveau];
  for (let k = 0; k < n; k++) {
    const b = blobs[k % (blobs.length - 1)], a = k * 2.399, dx = cos(a), dz = sin(a), e = rng.range(0.5, 0.9);
    laniere(m, b.c[0] + dx * b.r[0] * e, b.c[1] - b.r[1] * 0.25, b.c[2] + dz * b.r[2] * e, dx, dz, rng.range(0.8, 2.0), niveau ? 0.5 : 0.3, fois(gris, 0.8), fois(gris, 1.15), rng, niveau ? 1 : 3);
  }
  return m.finir();
}

/** Arbre mort : tronc tordu et branches nues qui griffent le ciel. */
function mort(C, v, niveau) {
  const m = new Pate(), rng = createRng(680 + v), H = [5.4, 6.2, 4.6][v], ph = rng.range(0, 6), bend = [0.7, -0.5, 0.95][v];
  const axe = (y) => { const t = y / H; return [bend * sin(t * 2.6) * t + 0.12 * sin(t * 9 + ph), 0.5 * sin(t * 3 + ph) * t]; };
  const ys = [[-0.2, 0.1, 0.4, 1.0, 1.9, 2.9, 4.0, H], [-0.15, 0.4, 1.6, 3.2, H], [-0.15, 1.6, H]][niveau];
  const ecorce = (t, an, y) => mel(mel(C.ecorceSombre, C.ecorceClaire, 0.2 + 0.4 * (0.5 + 0.5 * sin(an * 4 + y * 2)) + 0.3 * doux(0.5, 4, y)), C.mousse, 0.7 * doux(1.3, 0, y) * (0.5 + 0.5 * sin(an + ph)));
  m.tube(ys.map((y) => { const [x, z] = axe(max(0, y)); return [x, y, z, 0.27 * (1 - 0.72 * max(0, y) / H) + 0.2 * exp(-y * 2.6)]; }), [10, 6, 3][niveau], {
    relief: (t, an) => 1 + (t < 0.35 ? 0.4 * (0.5 + 0.5 * cos(an * 5 + ph)) * (1 - t / 0.35) : 0) + 0.12 * sin(an * 2 + t * 9), couleur: ecorce, freqU: 2, freqV: 0.3, sway: (t) => t * t * 0.2,
  });
  const gris = mel(C.bouleau[1], C.bouleau[2], 0.4);
  const branche = (x, y, z, a, e, l, r, n) => {          // a : cap, e : élévation
    const dx = cos(a) * cos(e), dy = sin(e), dz = sin(a) * cos(e), a2 = a + rng.range(-0.5, 0.5);
    const p1 = [x + dx * l * 0.5, y + dy * l * 0.5 + rng.range(-0.05, 0.12) * l, z + dz * l * 0.5], p2 = [p1[0] + cos(a2) * cos(e) * l * 0.5, p1[1] + sin(e + 0.25) * l * 0.5, p1[2] + sin(a2) * cos(e) * l * 0.5];
    m.tube([[x, y, z, r], [...p1, r * 0.72], [...p2, n ? r * 0.45 : 0.008]], niveau ? 3 : n > 1 ? 5 : 3, { couleur: (t, an) => mel(C.ecorceSombre, C.ecorceClaire, 0.35 + 0.3 * sin(an) + 0.2 * t), sway: () => 0.25 + 0.15 * (2 - n) });
    if (!niveau && rng.next() < 0.5) laniere(m, ...p1, dx, dz, rng.range(0.4, 1.3), 0.17, fois(gris, 0.75), gris, rng, 2, 0.8);
    if (n) { branche(...p2, a + rng.range(0.35, 0.8), e + rng.range(-0.15, 0.4), l * 0.66, r * 0.45, n - 1); branche(...p2, a - rng.range(0.35, 0.8), e + rng.range(-0.25, 0.3), l * 0.6, r * 0.42, n - 1); }
  };
  const nb = [6, 5, 3][niveau];
  for (let k = 0; k < nb; k++) { const y = H * (0.42 + 0.55 * (k / nb)), [x, z] = axe(y); branche(x, y, z, ph + k * 2.3, rng.range(0.25, 0.75), [1.9, 1.6, 2.0][v] * (1.15 - 0.5 * k / nb), 0.12 * (1 - 0.4 * k / nb), [2, 1, 0][niveau]); }
  return m.finir();
}

// ───────── Table des modèles ─────────
// silhouettes simples pour les ombres : [x, y, z, rayon, rayon vertical]
const parBoules = (t, kr, ky) => t.map(({ blobs }) => blobs.slice(0, 5).map((b) => [...b.c, b.r[0] * kr, b.r[1] * ky]));
const parEtages = (liste) => liste.map((s) => [0.02, 0.3, 0.58, 0.82].map((t) => [0, s.bas + (s.h - s.bas) * t, 0, s.l * (0.86 - t * 0.78), 0.9]));

/** fab(C, v, niveau) → géométrie ; n : variantes ; haut, rayon : boule qui l'entoure (pour la vue) ; tronc : rayon du tronc à l'échelle 1. */
export const ARBRES = {
  chene: { fab: chene, n: 3, haut: 6, rayon: 5.4, tronc: 0.36, ombres: parBoules(CHENES, 0.84, 0.8) },
  sapin: { fab: sapin, n: 3, haut: 6, rayon: 6.4, tronc: 0.28, deuxNiveaux: true, ombres: parEtages(SAPINS.sapin) },
  bouleau: { fab: bouleau, n: 2, haut: 5.4, rayon: 5, tronc: 0.18, ombres: parBoules(BOULEAUX, 0.78, 0.8) },
  saule: { fab: saule, n: 2, haut: 4.6, rayon: 5.2, tronc: 0.38, ombres: parBoules(SAULES, 0.92, 1.0) },
  cypres: { fab: cypres, n: 3, haut: 5.6, rayon: 6.2, tronc: 0.3, ombres: CYPRES.map((s) => s.etages.map(([y, r, x, z]) => [x, y, z, r * 0.9, r * 0.32])) },
  mort: { fab: mort, n: 3, haut: 3.6, rayon: 4.6, tronc: 0.17, ombres: [0, 1, 2].map(() => []) },
  sapin_neige: { fab: (C, v, q) => sapin(C, v, q, 'sapin_neige'), n: 3, haut: 6, rayon: 6.6, tronc: 0.28, deuxNiveaux: true, ombres: parEtages(SAPINS.sapin_neige) },
  sapin_large: { fab: (C, v, q) => sapin(C, v, q, 'sapin_large'), n: 2, haut: 4.8, rayon: 5.6, tronc: 0.28, deuxNiveaux: true, ombres: parEtages(SAPINS.sapin_large) },
  givre: { fab: bouleau, n: 2, haut: 5.4, rayon: 5, tronc: 0.18, ombres: parBoules(BOULEAUX, 0.78, 0.8) },
};
