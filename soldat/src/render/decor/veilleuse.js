// La Veilleuse : la grande tour-brasero de chaque zone. On la voit de loin, par-dessus les arbres.
import { createRng } from '../../core/rng.js';
import { Pate, sin, cos, PI, doux, mel, fois } from './outils.js';
import { plan, bloc, rondin, tour, surface, caillou } from './menuiserie.js';
import { embleme } from './accessoires.js';

/** Hauteurs (mètres) : le brasier dépasse les plus grands arbres. */
export const TOUR = { fut: 12.4, cuve: 14.6, bord: 16.4, flamme: 15.9 };

const COTES = 8;
/** Rayon du fût selon la hauteur : large au pied, resserré, puis évasé sous la cuve. */
const rayon = (y) => 1.42 + 0.95 * doux(6, 0, y) + 0.28 * doux(10.2, 12.4, y);

/** Rend la géométrie et les sommets des fenêtres (qui ne luisent que quand le feu brûle). */
export function geoTour(C) {
  const m = new Pate(), rng = createRng(77);
  const pt = (r, y, a) => [cos(a) * r, y, sin(a) * r], an = (j) => (j / COTES) * PI * 2 + PI / COTES;
  // socle : trois marches
  tour(m, 0, 0, [[2.75, -1.2, fois(C.pierreSombre, 0.7)], [2.72, 0.30, C.pierre], [2.52, 0.34, C.pierreClaire], [2.50, 0.62, C.pierre], [2.36, 0.66, C.pierreClaire], [2.32, 1.02, mel(C.pierre, C.mousse, 0.25)], [2.1, 1.08, C.pierreClaire]], COTES, { plat: true, nature: 3 });
  // fût : assises de pierres décalées, chacune sa teinte
  const H = 0.78;
  for (let k = 0, y = 1.0; y < TOUR.fut - 0.1; k++, y += H) {
    const y1 = Math.min(y + H, TOUR.fut), saillie = k % 5 === 4 ? 0.09 : 0;
    for (let j = 0; j < COTES; j++) for (let q = 0; q < 2; q++) {
      const c = k % 2 ? 0.36 : 0.62, [t0, t1] = q ? [c, 1] : [0, c], A = pt(rayon(y) + saillie, y + 0.012, an(j)), B = pt(rayon(y) + saillie, y + 0.012, an(j + 1)), D = pt(rayon(y1) + saillie, y1 - 0.012, an(j)), E = pt(rayon(y1) + saillie, y1 - 0.012, an(j + 1));
      const l = (P, Q, t) => [P[0] + (Q[0] - P[0]) * t, P[1], P[2] + (Q[2] - P[2]) * t];
      const t = rng.range(0.80, 1.14) * (saillie ? 1.12 : 1), s = mel(mel(C.pierreSombre, C.pierre, 0.45 + 0.55 * doux(0, 7, y)), C.pierreClaire, rng.range(0, 0.5)), col = fois(mel(s, C.mousseSombre, 0.55 * doux(4.5, 1, y) * rng.next()), t);
      plan(m, [l(A, B, t0 + 0.008), l(A, B, t1 - 0.008), l(D, E, t1 - 0.008), l(D, E, t0 + 0.008)], [0, y + 0.3, 0], (p) => fois(col, p[1] > y + 0.4 ? 1.05 : 0.86), 3, (p) => [p[0] * 0.4 + p[2] * 0.4, p[1] * 0.4]);
    }
  }
  tour(m, 0, 0, Array.from({ length: 8 }, (_, k) => { const y = 1 + (TOUR.fut - 1) * k / 7; return [rayon(y) - 0.09, y, fois(C.pierreSombre, 0.4)]; }), COTES, { plat: true, nature: 6 });       // le mortier sombre derrière les joints
  // quatre arcs-boutants qui montent du sol, longent la tour puis s'ouvrent pour porter la cuve
  for (let k = 0; k < 4; k++) {
    const a = k * PI / 2 + PI / 4, p = (r, y, e) => [cos(a) * r, y, sin(a) * r, e];
    m.tube([p(3.25, -0.6, 0.46), p(2.85, 1.2, 0.40), p(2.25, 3.4, 0.33), p(1.82, 6.4, 0.28), p(1.68, 9.4, 0.26), p(1.95, 11.6, 0.27), p(2.65, 13.4, 0.28), p(3.12, 15.2, 0.25), p(3.05, 16.9, 0.18), p(2.62, 18.3, 0.05)], 6, {
      couleur: (t, w) => mel(mel(C.pierreSombre, C.pierre, 0.5 + 0.35 * sin(w)), t > 0.62 ? C.fer : C.mousseSombre, t > 0.62 ? 0.55 : 0.4 * doux(0.25, 0, t)), nature: 3, bout: true });
    for (const [r, y] of [[1.62, 9.4], [1.98, 11.7], [2.72, 13.5]]) tour(m, cos(a) * r * 1.03, sin(a) * r * 1.03, [[0.33, y - 0.13, C.lueur], [0.36, y, fois(C.lueur, 1.1)], [0.33, y + 0.13, C.lueur]], 6, { nature: 4 });
  }
  // galerie : corbeaux, dalle, garde-corps
  const Y = 10.2;
  for (let j = 0; j < COTES; j++) { const a = an(j + 0.5); bloc(m, [cos(a) * 1.72, Y - 0.32, sin(a) * 1.72], [0.7, 0.42, 0.3], C.pierreSombre, { r: [0, -a, 0], b: 0.05, nature: 3 }); }
  tour(m, 0, 0, [[1.5, Y - 0.14, C.pierreSombre], [2.12, Y - 0.10, C.pierre], [2.16, Y + 0.10, C.pierreClaire], [1.5, Y + 0.13, C.pierreClaire]], COTES, { plat: true, nature: 3 });
  for (let j = 0; j < COTES; j++) { const A = pt(2.04, Y + 0.72, an(j)), B = pt(2.04, Y + 0.72, an(j + 1)); rondin(m, A, B, 0.045, C.fer, { cotes: 4, nature: 4 }); rondin(m, [A[0], Y, A[2]], [A[0], Y + 0.86, A[2]], 0.05, C.fer, { cotes: 4, nature: 4 }); }
  // la cuve : bronze sombre, bord doré, couronne de flammes
  const bronze = fois(mel(C.fer, C.lueur, 0.22), 0.72), sombre = fois(bronze, 0.55), yC = TOUR.cuve, yB = TOUR.bord;
  tour(m, 0, 0, [[0.9, TOUR.fut - 0.3, C.pierreSombre], [1.15, TOUR.fut + 0.1, sombre], [0.86, TOUR.fut + 0.5, sombre], [1.05, TOUR.fut + 1.1, sombre], [1.9, yC - 0.1, bronze], [2.5, yC + 0.9, bronze], [2.78, yB - 0.1, fois(bronze, 1.25)]], 16, { nature: 4 });
  tour(m, 0, 0, [[2.76, yB - 0.16, C.lueur], [2.94, yB - 0.04, C.lueur], [2.92, yB + 0.10, fois(C.lueur, 1.15)], [2.62, yB + 0.08, C.lueur], [2.4, yB - 0.4, fois(sombre, 0.6)], [1.6, yB - 0.75, fois(sombre, 0.3)], [0, yB - 0.6, fois(sombre, 0.25)]], 16, { nature: 4 });
  for (const [r, y, e] of [[1.52, TOUR.fut + 1.62, 0.07], [2.34, yC + 0.52, 0.09]]) tour(m, 0, 0, [[r + 0.10, y - e, C.lueur], [r + 0.16, y, fois(C.lueur, 1.1)], [r + 0.15, y + e, C.lueur]], 16, { nature: 4 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2, p = (r, y, e) => [cos(a) * r, y, sin(a) * r, e]; m.tube([p(1.0, TOUR.fut + 1.0, 0.07), p(1.93, yC - 0.1, 0.08), p(2.53, yC + 0.85, 0.08), p(2.80, yB - 0.1, 0.07)], 5, { couleur: () => fois(bronze, 1.55), nature: 4 }); }
  for (let k = 0; k < 16; k++) { const a = (k / 16) * PI * 2, h = k % 2 ? 0.46 : 0.8, w = 0.24, p = (r, y, t) => [cos(a) * r - sin(a) * t, yB + y, sin(a) * r + cos(a) * t]; for (const g of [1, -1]) plan(m, [p(2.83, 0, -w), p(2.83, 0, w), p(2.98, h * 0.45, w * 0.8), p(2.93, h, 0), p(2.98, h * 0.45, -w * 0.8)], g > 0 ? [0, yB, 0] : [cos(a) * 9, yB, sin(a) * 9], fois(bronze, g > 0 ? 1.3 : 0.7), 4); }
  for (let k = 0; k < 7; k++) { const a = k * 2.4, d = 0.5 + 0.2 * k; caillou(m, [cos(a) * d, yB - 0.45, sin(a) * d], [0.5, 0.35, 0.45], [0.05, 0.045, 0.05], rng, { detail: 0, nature: 4 }); }
  // deux longues bannières du Guet
  for (const a of [PI / 2, -PI / 2, 0, PI]) {
    const larg = 1.0, long = a === PI / 2 || a === -PI / 2 ? 4.3 : 3.2, ca = cos(a), sa = sin(a), P = (u, t) => { const x = (u - 0.5) * larg, r = 2.24 + 0.10 * sin(t * 4 + u * 2) * t - 0.10 * t; return [ca * r - sa * x, Y - 0.1 - long * t - (t > 0.95 ? 0.22 * Math.abs(u * 2 - 1) - 0.22 : 0), sa * r + ca * x]; };
    surface(m, 5, 9, P, (u, t) => fois(Math.abs(u - 0.5) > 0.40 || t > 0.95 ? C.toile : C.guet, 0.92 + 0.14 * sin(u * 7 + t * 6)), { sway: (u, t) => 1.4 * t * t });
    const o = [ca * 2.30, Y - 1.5, sa * 2.30], ry = PI / 2 - a;
    const n0 = m.nb; embleme(m, 0, 0, 0, 0.72, C.toile, 0.3);
    for (let k = n0; k < m.nb; k++) { const x = m.p[k * 3], y = m.p[k * 3 + 1], nz = m.n[k * 3 + 2]; m.p[k * 3] = o[0] + x * cos(ry); m.p[k * 3 + 1] = o[1] + y; m.p[k * 3 + 2] = o[2] - x * sin(ry); m.n[k * 3] = nz * sin(ry); m.n[k * 3 + 2] = nz * cos(ry); }
  }
  // porte, au sud
  const z = 2.1;
  bloc(m, [0, 1.86, z], [1.5, 2.1, 0.5], mel(C.pierreSombre, C.pierre, 0.6), { nature: 3, b: 0.06 }); bloc(m, [0, 3.0, z + 0.02], [1.15, 0.5, 0.52], C.pierreClaire, { nature: 3, b: 0.12 });
  for (let k = 0; k < 4; k++) bloc(m, [-0.36 + k * 0.24, 1.78, z + 0.27], [0.23, 1.7, 0.05], mel(C.planche, C.plancheSombre, 0.3 + 0.15 * (k % 2)), { b: 0.012 });
  for (const y of [1.3, 2.25]) bloc(m, [0, y, z + 0.31], [0.96, 0.1, 0.03], C.fer, { b: 0.01, nature: 4 });
  embleme(m, 0, 3.02, z + 0.31, 0.4, C.lueur);
  for (let k = 0; k < 3; k++) bloc(m, [0, 0.72 - k * 0.27, z + 0.42 + k * 0.3], [1.5 + k * 0.2, 0.28, 0.5], C.pierreClaire, { nature: 3, b: 0.05 });
  // fentes de lumière : elles ne brillent que si le feu brûle
  const de = m.nb;
  for (const [y, h] of [[4.4, 1.0], [7.2, 1.15], [11.4, 0.7]]) for (let j = 0; j < COTES; j += 2) {
    const a = an(j + 0.5 + (y > 5 && y < 9 ? 1 : 0)), r = rayon(y) * cos(PI / COTES) + 0.07, p = (t, e) => [cos(a) * r - sin(a) * t, y + e, sin(a) * r + cos(a) * t];
    plan(m, [p(-0.13, -h / 2), p(0.13, -h / 2), p(0.13, h * 0.3), p(0, h / 2), p(-0.13, h * 0.3)], [0, y, 0], (q) => mel(C.feu, C.lueur, doux(-h / 2, h / 2, q[1] - y)), 5);
  }
  return { geo: m.finir(), fenetres: [de, m.nb] };
}
