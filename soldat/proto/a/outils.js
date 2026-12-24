// Petits outils qui complètent src/render/sculpt.js pour le style « Conte » : placer un volume dans le repère d'un os,
// plis de tissu à crête nette, arêtes peintes en clair, mèches ciselées, poids d'os sur mesure.
import { meche, gradient, mele, doux } from '../../src/render/sculpt.js';

const { PI, abs, max, min, hypot, sqrt } = Math;
export const deg = (v) => (v * 180) / PI;
export const rad = (v) => (v * PI) / 180;

/** Place un volume modelé dans le repère d'un os (os : une entrée rendue par squelette()). */
export function dansOs(o, v) {
  const m = o.mat, sy = max(-1, min(1, m[2]));                      // matrice → angles XYZ (même convention que three.js)
  const ry = Math.asin(sy), rx = Math.atan2(-m[5], m[8]), rz = Math.atan2(-m[1], m[0]);
  return v.tourne(deg(rx), deg(ry), deg(rz), [0, 0, 0]).bouge(...o.a);
}
/** Point du repère d'un os → repère du modèle. */
export const versMonde = (o, p) => [0, 1, 2].map((i) => o.a[i] + o.mat[i * 3] * p[0] + o.mat[i * 3 + 1] * p[1] + o.mat[i * 3 + 2] * p[2]);
/** Point du repère du modèle → repère d'un os. */
export const versOs = (o, p) => { const q = p.map((v, i) => v - o.a[i]); return [0, 1, 2].map((i) => o.mat[i] * q[0] + o.mat[i + 3] * q[1] + o.mat[i + 6] * q[2]); };

/**
 * Plis sculptés au ciseau : chaque pli est une ligne [points], avec une largeur et une force ; la crête est nette, les flancs doux.
 * plis : [{ p: [[x,y,z]…], l: largeur, f: force (négative = creux), sym: true }]. Rend une fonction (x,y,z) → mètres.
 */
export function plisSculptes(plis) {
  const L = plis.map(({ p, l = 0.03, f = 0.01, sym = true, net = 1.35 }) => {
    const s = []; let tot = 0;
    for (let i = 0; i < p.length - 1; i++) { const u = [0, 1, 2].map((k) => p[i + 1][k] - p[i][k]), n = hypot(...u); s.push([...p[i], ...u, n * n, tot, n]); tot += n; }
    const c = [0, 1, 2].map((k) => p.reduce((a, q) => a + q[k], 0) / p.length), r = max(...p.map((q) => hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]))) + l;
    return { s, tot, l, f, sym, net, c, r };
  });
  return (x0, y, z) => {
    let e = 0;
    for (const o of L) {
      const x = o.sym ? abs(x0) : x0;
      if (hypot(x - o.c[0], y - o.c[1], z - o.c[2]) > o.r) continue;
      let d = Infinity, ou = 0;
      for (const s of o.s) {
        const px = x - s[0], py = y - s[1], pz = z - s[2], t = max(0, min(1, (px * s[3] + py * s[4] + pz * s[5]) / s[6]));
        const q = hypot(px - s[3] * t, py - s[4] * t, pz - s[5] * t);
        if (q < d) { d = q; ou = (s[7] + s[8] * t) / o.tot; }
      }
      const fin = sqrt(max(0, 1 - (2 * ou - 1) ** 2)), w = o.l * (0.45 + 0.55 * fin);   // effilé aux deux bouts
      if (d < w) e += o.f * fin * (1 - d / w) ** o.net;
    }
    return e;
  };
}

/**
 * Peinture à la main : éclaircit les arêtes qui dépassent. Rend 0 (plat ou creux) à 1 (arête vive).
 * h : taille du détail cherché, en mètres.
 */
export function arete(volume, s, h = 0.012) {
  const d = volume.d(s.x - s.nx * h, s.y - s.ny * h, s.z - s.nz * h);
  return doux((d + h) / h, 0.12, 0.62);
}
/** Couleur peinte : fond, ombre et clair selon la hauteur et l'orientation, arêtes éclaircies. */
export function peinture({ fond, bas, clair, y0 = 0, y1 = 1, volume = null, h = 0.012, force = 0.6, haut = 0.25 }) {
  return (s) => {
    let c = mele(bas ?? fond, fond, doux(s.y, y0, y1));
    if (clair) {
      c = mele(c, clair, haut * doux(s.ny, 0.1, 0.95));
      if (volume) c = mele(c, clair, force * arete(volume, s, h));
    }
    return c;
  };
}

/** Direction de la surface d'un volume en un point. */
export function normaleDe(v, p, h = 0.003) { const o = [0, 0, 0]; gradient(v, p[0], p[1], p[2], h, o); const l = hypot(...o) || 1; return o.map((c) => c / l); }

/** Poids d'os donnés par une fonction (x, y, z) → { nomOs: poids }. Modifie la pièce. */
export function poidsFonction(piece, noms, fn) {
  const n = piece.pos.length / 3;
  piece.os = [...noms]; piece.si = new Uint8Array(n * 4); piece.sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const w = Object.entries(fn(piece.pos[i * 3], piece.pos[i * 3 + 1], piece.pos[i * 3 + 2])).filter((e) => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((a, e) => a + e[1], 0);
    w.forEach(([o, p], k) => { piece.si[i * 4 + k] = noms.indexOf(o); piece.sw[i * 4 + k] = p / t; });
  }
  return piece;
}
/** Déplace une pièce finie : p → fn(p) (positions seulement, ou avec une rotation m pour les normales). */
export function placerPiece(piece, { s = 1, t = [0, 0, 0], miroirX = false } = {}) {
  const q = { ...piece, pos: Float32Array.from(piece.pos), nor: Float32Array.from(piece.nor), lis: Float32Array.from(piece.lis), tri: Uint32Array.from(piece.tri) }, k = miroirX ? -1 : 1;
  for (let i = 0; i < q.pos.length; i += 3) {
    q.pos[i] = q.pos[i] * s * k + t[0]; q.pos[i + 1] = q.pos[i + 1] * s + t[1]; q.pos[i + 2] = q.pos[i + 2] * s + t[2];
    q.nor[i] *= k; q.lis[i] *= k;
  }
  if (miroirX) for (let i = 0; i < q.tri.length; i += 3) { const v = q.tri[i]; q.tri[i] = q.tri[i + 1]; q.tri[i + 1] = v; }
  return q;
}

/** Passe une pièce modelée dans le repère d'un os au repère du modèle (épée, bouclier). */
export function placerSurOs(piece, os) {
  const q = { ...piece, pos: new Float32Array(piece.pos.length), nor: new Float32Array(piece.nor.length), lis: new Float32Array(piece.lis.length) }, m = os.mat;
  for (let i = 0; i < q.pos.length; i += 3) for (let k = 0; k < 3; k++) for (const n of ['pos', 'nor', 'lis']) q[n][i + k] = m[k * 3] * piece[n][i] + m[k * 3 + 1] * piece[n][i + 1] + m[k * 3 + 2] * piece[n][i + 2] + (n === 'pos' ? os.a[k] : 0);
  return q;
}

/** Adoucit l'éclairage là où pas(x, y, z) > 0 : la normale est relue dans le volume avec ce pas, en mètres (joues, front, tissu tendu). */
export function adoucir(piece, volume, pas) {
  const P = piece.pos, N = piece.nor, g = [0, 0, 0];
  for (let i = 0; i < P.length; i += 3) {
    const h = pas(P[i], P[i + 1], P[i + 2]);
    if (h <= 0) continue;
    gradient(volume, P[i], P[i + 1], P[i + 2], h, g);
    const l = hypot(...g) || 1;
    if ((g[0] * N[i] + g[1] * N[i + 1] + g[2] * N[i + 2]) / l > 0.3) for (let k = 0; k < 3; k++) N[i + k] = g[k] / l;
  }
  return piece;
}

// ───────── Mèches taillées ─────────
/** Coupe d'une mèche : une arête sur le dessus et deux pans, comme taillée au couteau. [travers, épaisseur, clarté]. */
const COUPE = [[-1, -0.12, 0.05], [-0.62, 0.62, 0.42], [0.08, 1, 1], [0.66, 0.6, 0.5], [1, -0.12, 0.05]], DESSOUS = [[0.45, -0.62, 0], [-0.45, -0.62, 0]], FINE = [[-1, -0.1, 0.1], [0, 1, 1], [1, -0.1, 0.1], [0, -0.75, 0]];
/**
 * Mèche maillée directement, bien plus nette qu'un volume simplifié : l'arête reste vive et la lumière file dans sa longueur.
 * m : { fine (quatre pans seulement, pour les petits grains d'une tresse), pts, large, epais, racine, pointe, vrille, ferme (vraie mèche pendante, fermée dessous), anneaux, ton (nuance −1…1), colle }
 * Rend { pos, nor, tri, t (0 racine … 1 pointe), c (0 bord … 1 arête), ton } par sommet.
 */
export function mecheTaillee(volume, m) {
  const { P, B, N, W, E, n } = meche(m.pts, { crane: volume, large: m.large, epais: m.epais ?? m.large * 0.5, racine: m.racine ?? 0.6, pointe: m.pointe ?? 0.03, vrille: m.vrille ?? 0, colle: m.colle ?? null }).o;
  const S = m.fine ? FINE : m.ferme ? [...COUPE, ...DESSOUS] : COUPE, k = S.length, A = m.anneaux ?? 8, o = { pos: [], nor: [], tri: [], t: [], c: [], ton: m.ton ?? 0 };
  for (let r = 0; r <= A; r++) {
    // les anneaux se serrent vers la pointe, là où la mèche tourne et s'effile
    const u = (r / A) ** 0.9, f = u * (n - 1), i = min(Math.floor(f), n - 1), j = min(i + 1, n - 1), q = f - i, l = (V, c) => V[i * 3 + c] * (1 - q) + V[j * 3 + c] * q, w = W[i] * (1 - q) + W[j] * q, e = E[i] * (1 - q) + E[j] * q;
    for (let a = 0; a < k; a++) {
      const s = S[a], p = m.ferme ? S[(a + k - 1) % k] : S[max(a - 1, 0)], v = m.ferme ? S[(a + 1) % k] : S[min(a + 1, k - 1)], nb = -(v[1] - p[1]) * e, nn = (v[0] - p[0]) * w, h = hypot(nb, nn) || 1;
      for (let c = 0; c < 3; c++) { o.pos.push(l(P, c) + l(B, c) * s[0] * w + l(N, c) * s[1] * e); o.nor.push((l(B, c) * nb + l(N, c) * nn) / h); }
      o.t.push(u); o.c.push(s[2]);
    }
  }
  const K = m.ferme ? k : k - 1;
  for (let r = 0; r < A; r++) for (let a = 0; a < K; a++) { const x = r * k + a, y = r * k + ((a + 1) % k), z = x + k, w = y + k; o.tri.push(x, y, z, y, w, z); }
  return o;
}
/** Réunit des mèches en une pièce finie. peint(p, t, c, ton, normale) → dosage ; trait : épaisseur du contour, de 0 à 1. */
export function pieceMeches(nom, meches, { zone, peint, trait = 0.7, place = (p) => p, os = 'head' }) {
  const nv = meches.reduce((a, m) => a + m.t.length, 0), q = { nom, pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), lis: new Float32Array(nv * 3), col: new Float32Array(nv * 3), zone: new Uint8Array(nv), zones: [zone], tri: [], os: [os], si: new Uint8Array(nv * 4), sw: new Float32Array(nv * 4) };
  let d = 0;
  for (const m of meches) {
    for (let i = 0; i < m.t.length; i++) {
      const v = (d + i) * 3, p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], N = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
      q.pos.set(place(p), v); q.nor.set(N, v); q.lis.set(N.map((c) => c * trait * (0.35 + 0.65 * min(1, 4 * (1 - m.t[i]), 3 * m.t[i] + 0.2))), v); q.col.set(peint(p, m.t[i], m.c[i], m.ton, N), v); q.sw[(d + i) * 4] = 1;
    }
    for (const t of m.tri) q.tri.push(t + d);
    d += m.t.length;
  }
  q.tri = Uint32Array.from(q.tri);
  return q;
}
