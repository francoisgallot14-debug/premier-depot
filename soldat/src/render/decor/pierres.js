// Rochers, souches, champignons.
import { createRng } from '../../core/rng.js';
import { caillou } from './menuiserie.js';
import { Pate, icosphere, teinte, sin, cos, max, hypot, PI, sqrt, exp, doux, mel, fois } from './outils.js';

// ───────────────────────── Rochers et souches ─────────────────────────

export function rocher(C, v, detail = 3) {
  const m = new Pate(), rng = createRng(400 + v), ico = icosphere(detail), nb = ico.p.length / 3;
  const plans = Array.from({ length: 11 }, (_, k) => {
    const y = rng.range(-0.25, 1), a = k * 2.4 + rng.range(-0.4, 0.4), q = sqrt(max(0, 1 - y * y));
    return [cos(a) * q, y, sin(a) * q, rng.range(0.7, 0.93)];
  });
  const ecrase = [0.86, 0.66, 0.98][v], P = [], normales = [];
  for (let k = 0; k < nb; k++) {
    let [x, y, z] = [ico.p[k * 3], ico.p[k * 3 + 1], ico.p[k * 3 + 2]], d = 1.12, face = null;
    for (const q of plans) { const s = x * q[0] + y * q[1] + z * q[2]; if (s > 0.05 && q[3] / s < d) { d = q[3] / s; face = q; } }
    normales.push(face);
    P.push([x * d * (v === 1 ? 1.12 : 1), max(-0.25, y * d * ecrase), z * d]);
  }
  const v0 = m.nb, i0 = m.i.length;
  P.forEach((q) => m.sommet(...q, 0, 1, 0, C.pierre, 0, q[0] * 0.45 + q[1] * 0.2, q[2] * 0.45 + q[1] * 0.4, 3));
  for (let k = 0; k < ico.i.length; k += 3) if (P[ico.i[k]][1] > -0.24 || P[ico.i[k + 1]][1] > -0.24 || P[ico.i[k + 2]][1] > -0.24) m.tri(ico.i[k], ico.i[k + 1], ico.i[k + 2]);
  m.lisse(v0, i0);
  for (let k = 0; k < nb; k++) {          // chaque pan garde sa propre lumière : arêtes nettes
    const f = normales[k];
    if (f) { const n = [f[0], f[1] / ecrase, f[2]], l = hypot(...n); for (let a = 0; a < 3; a++) m.n[k * 3 + a] = m.n[k * 3 + a] * 0.25 + (n[a] / l) * 0.75; }
    const ny = m.n[k * 3 + 1], [x, y, z] = P[k];
    let c = mel(C.pierreSombre, C.pierre, doux(-0.1, 0.5, y) * 0.7 + 0.3 * doux(-0.4, 0.5, ny));
    c = mel(c, C.pierreClaire, 0.5 * doux(0.35, 0.9, ny));
    const mousse = doux(0.5, 0.62, ny * 0.8 + 0.22 * y + 0.2 * sin(x * 5.1 + v * 2) * cos(z * 4.3 + v));
    c = mel(c, mel(C.mousseSombre, C.mousse, doux(0.6, 1, ny)), mousse);
    c = mel(c, C.mousseSombre, 0.7 * doux(0.16, -0.02, y));
    m.c.splice(k * 3, 3, ...c);
  }
  return m.finir();
}

export function champignon(m, x, y, z, h, r, chapeau, rng, K = 8) {
  const lean = rng.range(-0.18, 0.18) * h, sway = 0;
  const pied = teinte(0xefe3c8);
  m.tube([[x, y - 0.02, z, r * 0.42], [x + lean * 0.4, y + h * 0.5, z, r * 0.3], [x + lean, y + h, z, r * 0.34]], 5, { couleur: (t) => mel(fois(pied, 0.6), pied, t), nature: 4, sway: () => sway });
  const cx = x + lean, cy = y + h * 0.92, ann = [[1, 0.0, 0.1], [0.86, 0.34, 0.6], [0.5, 0.62, 0.85]].map(([a, b, n]) => Array.from({ length: K }, (_, k) => {
    const q = (k / K) * PI * 2;
    return m.sommet(cx + cos(q) * r * a, cy + b * r, z + sin(q) * r * a, cos(q) * (1 - n * 0.7), n, sin(q) * (1 - n * 0.7), mel(fois(chapeau, 0.72), fois(chapeau, 1.15), b * 1.4), sway, 0, 0, 4);
  }));
  const top = m.sommet(cx, cy + r * 0.72, z, 0, 1, 0, fois(chapeau, 1.2), sway, 0, 0, 4), des = m.sommet(cx, cy + 0.08 * r, z, 0, -1, 0, fois(pied, 0.55), sway, 0, 0, 4);
  for (let k = 0; k < K; k++) {
    const j = (k + 1) % K;
    for (let q = 0; q < 2; q++) { m.tri(ann[q][k], ann[q + 1][k], ann[q][j]); m.tri(ann[q][j], ann[q + 1][k], ann[q + 1][j]); }
    m.tri(ann[2][k], top, ann[2][j]); m.tri(des, ann[0][k], ann[0][j]);
  }
}

export function souche(C) {
  const m = new Pate(), rng = createRng(500), nr = 6, ph = 1;
  const haut = 0.95, ys = [-0.24, 0.05, 0.25, 0.55, haut];
  m.tube(ys.map((y) => [0, y, 0, 0.98 * (0.94 + 0.3 * exp(-y * 4))]), 18, {
    relief: (t, an) => { const y = ys[Math.round(t * 4)]; return 1 + exp(-y * 3.4) * ((0.5 + 0.5 * cos(an * nr + ph)) ** 2 * 0.62 - 0.12) + 0.035 * sin(an * 7); },
    couleur: (t, an, y) => {
      const c = mel(C.ecorceSombre, C.ecorceClaire, 0.25 + 0.4 * doux(0, 0.9, y) + 0.25 * sin(an * 7));
      return mel(c, C.mousse, 0.9 * doux(0.35, 0.9, 0.5 + 0.5 * cos(an - 1.9) + 0.3 * sin(an * 5) - y * 0.25));
    },
    freqU: 2, freqV: 0.5,
  });
  // dessus : cernes du bois
  const K = 18, anneaux = [0.99, 0.9, 0.885, 0.72, 0.7, 0.54, 0.52, 0.36, 0.34, 0.18, 0.16];
  let avant = null;
  anneaux.forEach((r, q) => {
    const col = q === 0 ? C.ecorceSombre : q === 1 ? C.boisCerne : q % 2 ? mel(C.boisCerne, C.bois, 0.25) : C.bois;
    const cer = Array.from({ length: K }, (_, k) => { const a = (k / K) * PI * 2, d = r * 0.97 * (1 + 0.035 * sin(a * 7)) + 0.012 * sin(a * 3 + q); return m.sommet(cos(a) * d + (0.99 - r) * 0.08, haut + (q ? 0.0 : 0.02) + 0.02 * sin(a * 2 + 1), sin(a) * d, 0, 1, 0, col, 0, 0, 0, 4); });
    if (avant) for (let k = 0; k < K; k++) { const j = (k + 1) % K; m.tri(avant[k], cer[k], avant[j]); m.tri(avant[j], cer[k], cer[j]); }
    avant = cer;
  });
  const cen = m.sommet(0.07, haut, 0, 0, 1, 0, C.boisCerne, 0, 0, 0, 4);
  for (let k = 0; k < K; k++) m.tri(avant[k], cen, avant[(k + 1) % K]);
  const ocre = teinte(0xd98a35);
  for (const [a, d, h, r] of [[2.6, 1.32, 0.26, 0.2], [2.95, 1.45, 0.17, 0.14], [2.3, 1.42, 0.15, 0.12], [5.2, 1.4, 0.2, 0.16]]) champignon(m, cos(a) * d, 0, sin(a) * d, h, r, ocre, rng);
  return m.finir();
}

/** Paroi : trois blocs dressés et serrés, pour les barrières de rochers et les falaises. loin : un seul bloc. */
export function paroi(C, v, loin) {
  const m = new Pate(), rng = createRng(440 + v), H = [1.9, 1.5, 2.3][v];
  const blocs = loin ? [[0, 0, 1.22, H, 1.1]] : [[0, 0, 0.98, H, 0.92], [0.62, 0.25, 0.68, H * 0.62, 0.7], [-0.58, -0.2, 0.74, H * 0.78, 0.66]];
  blocs.forEach(([x, z, l, h, p], k) => {
    const c = fois(mel(C.pierreSombre, C.pierre, 0.55 + 0.2 * k), rng.range(0.92, 1.08));
    caillou(m, [x, h * 0.28, z], [l, h * 0.86, p], c, rng, { detail: loin ? 1 : 1, clair: mel(C.pierreClaire, C.mousse, 0.35) });
  });
  // le pied se perd dans l'ombre et la mousse (ou la neige)
  for (let k = 0; k < m.nb; k++) { const y = m.p[k * 3 + 1], q = doux(0.5, -0.1, y) * 0.7; for (let a = 0; a < 3; a++) m.c[k * 3 + a] = m.c[k * 3 + a] * (1 - q) + C.mousseSombre[a] * 0.6 * q; }
  return m.finir();
}
