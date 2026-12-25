// Les coiffures faites par code, posées sur le crâne d'un genre (l'autre les reçoit à ses mesures, voir poils.js) : mèches, boucles, queue, tresse.
import { Forme, Surface, V, doux, mele, courbe } from './forme.mjs';
const { sin, cos, PI, abs, max } = Math;

export function cheveux(genre, S, nomOs) {
  const yOeil = genre === 'homme' ? 1.699 : 1.6565, C = [0, yOeil + 0.012, genre === 'homme' ? -0.012 : -0.008], crane = new Surface([S.tete, S['cheveux/ras']], nomOs), R = {}, W = { Head: 1 };
  const dir = (az, e) => [sin(az) * cos(e), sin(e), cos(az) * cos(e)], sur = (d, k = 0) => V.plus(C, d, (crane.lance(C, d)?.l ?? 0.1) + k);
  let graine = 5; const alea = (a = 0, b = 1) => { graine = (graine * 16807) % 2147483647; return a + (b - a) * graine / 2147483647; };
  /** Une mèche couchée sur le crâne : large au milieu, pointue au bout. d, sens : départ et direction ; L longueur, l largeur, leve : hauteur du bout (part de L). */
  const meche = (F, d, sens, L, l, leve, g) => {
    const s = V.uni(V.plus(sens, d, -V.point(sens, d))), T = [0, 0.32, 0.68, 1], P = T.map((t) => { const a = L * t / 0.112, q = V.uni(V.plus(V.fois(d, cos(a)), s, sin(a))); return sur(q, -0.002 + 0.011 * sin(Math.min(1, t * 2.2) * PI / 2) + leve * L * t ** 1.6); });
    F.tube(P, 4, { rayon: (t) => { const k = courbe([[0, 0.7], [0.32, 1], [0.68, 0.78], [1, 0.04]], t); return [l * k, l * 0.4 * k]; }, image: 'fourrure', uv: (u, v) => [(g * 0.137) % 0.6 + 0.35 * abs(u * 2 - 1), 0.05 + 0.9 * v], poids: W, haut: d, bouts: false, groupe: g });
  };
  const neuf = (nom, f) => { const F = new Forme(); f(F); R[nom] = F; };
  // la lisière : au-dessus de cet angle il y a des cheveux
  const lisiere = (a) => courbe([[0, 0.6], [0.6, 0.56], [0.95, 0.28], [1.15, 0.02], [1.6, 0.12], [1.95, -0.3], [PI, -0.52]], abs(a));

  neuf('ebouriffes', (F) => {
    const epi = dir(2.75, 1.05); let g = 0;   // tout part de l'épi, à l'arrière du sommet
    for (const [e, n, L, l, leve] of [[-0.34, 8, 0.05, 0.02, 0.16], [0.0, 12, 0.062, 0.0225, 0.24], [0.36, 15, 0.072, 0.0245, 0.3], [0.74, 13, 0.082, 0.027, 0.36], [1.1, 8, 0.082, 0.029, 0.46], [1.42, 4, 0.07, 0.028, 0.62]]) for (let i = 0; i < n; i++) {
      const az = ((i + (g % 2) * 0.35 + alea(-0.15, 0.15)) / n) * 2 * PI - PI, d = dir(az, e); g++; if (e < lisiere(az) - 0.03) continue;
      let s = V.uni(V.moins(d, epi)); const tour = alea(-0.45, 0.45) + 0.4, x = V.croix(d, s); s = V.plus(V.fois(s, cos(tour)), x, sin(tour)); const devant = max(0, cos(az)) * (e > 0.3 ? 1 : 0), k = alea(0.8, 1.2);
      if (devant > 0.55) s = V.uni(V.plus(s, [0.7, 0.05, 0.4], devant));   // la frange part de côté
      meche(F, d, s, L * k * (1 + 0.1 * devant), l * mele(0.9, 1.15, alea()), leve * mele(0.6, 1.3, alea()), g);
    }
  });
  neuf('boucles', (F) => {
    let g = 0; for (const [e, n, r] of [[-0.42, 7, 0.019], [-0.12, 12, 0.021], [0.2, 15, 0.0225], [0.52, 14, 0.024], [0.84, 11, 0.025], [1.16, 7, 0.025], [1.5, 2, 0.026]]) for (let i = 0; i < n; i++) {
      const az = ((i + (g % 2 ? 0.5 : 0.1) + alea(-0.16, 0.16)) / n) * 2 * PI - PI, d = dir(az, e + alea(-0.07, 0.07)); g++; if (e < lisiere(az) - 0.02) continue;
      // chaque boucle : un anneau couché sur le crâne, un bout dedans, l'autre qui remonte
      const b = sur(d, 0.004 + 0.012 * doux(e, 0.1, 1)), x = V.uni(V.croix(abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), y = V.croix(d, x), a0 = alea(0, 6.28), sens = g % 2 ? 1 : -1, q = r * alea(0.82, 1.12);
      const P = [0, 0.25, 0.5, 0.75, 1].map((t) => { const a = a0 + sens * t * 4.9, k = q * mele(1.0, 0.42, t); return V.plus(V.plus(V.plus(b, x, cos(a) * k), y, sin(a) * k), d, -0.004 + 0.016 * t); });
      F.tube(P, 4, { rayon: (t) => q * mele(0.62, 0.5, abs(t * 2 - 1)), image: 'fourrure', uv: (u, v) => [(g * 0.137) % 0.6 + 0.3 * abs(u * 2 - 1), v], poids: W, haut: d, groupe: g });
    }
  });
  // la queue et la tresse partent d'un chignon tiré (coiffure « tire »)
  const noeud = [0, yOeil + 0.062, C[2] - 0.112];
  neuf('queue', (F) => {
    const chemin = (dx, k, L, dz = 0) => [0, 0.1, 0.25, 0.45, 0.68, 0.86, 1].map((t) => [noeud[0] + dx * 2.2 * sin(t * 2.4 + k), noeud[1] + 0.03 * sin(Math.min(1, t * 3.2) * PI) - L * (0.08 * t + 0.92 * t * t), noeud[2] - 0.008 - 0.075 * sin(Math.min(1, t * 1.9) * PI / 2) + 0.05 * t * t - 0.022 * sin(t * 6.2) * t + dz * t]);
    const f = (P, a, b, g) => F.tube(P, 6, { rayon: (t) => { const k = courbe([[0, 0.42], [0.1, 0.72], [0.25, 0.95], [0.45, 1], [0.68, 0.86], [0.86, 0.5], [1, 0.03]], t); return [a * k, b * k]; }, image: 'fourrure', uv: (u, v) => [(g * 0.23) % 0.5 + 0.45 * abs(u * 2 - 1), 0.05 + 0.9 * v], poids: (t) => ({ Head: 1 - 0.35 * t, neck_01: 0.35 * t }), haut: [0, 0, 1], bouts: false, groupe: g });
    f(chemin(0, 0, 0.29), 0.034, 0.026, 1); f(chemin(0.013, 0.2, 0.24, -0.012), 0.024, 0.024, 2); f(chemin(-0.014, 0.3, 0.26, 0.01), 0.025, 0.024, 3); f(chemin(0.004, 0.2, 0.215, -0.03), 0.02, 0.018, 4);
    F.tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 2 * PI; return [noeud[0] + sin(a) * 0.0165, noeud[1] + 0.017 + cos(a) * 0.0165, noeud[2] - 0.02 - 0.006 * cos(a)]; }), 5, { rayon: () => 0.0085, image: 'fourrure', uv: (u, v) => [0.3 * u, v], poids: W, haut: [0, 0, 1], boucle: true, bouts: false, groupe: 50 });
  });
  neuf('tresse', (F) => {
    const axe = (t) => [0.0, noeud[1] - 0.035 - 0.31 * t, noeud[2] - 0.028 - 0.03 * sin(t * PI * 0.9) + 0.012 * t], N = 11, P = (t) => ({ Head: 1 - 0.45 * t, neck_01: 0.45 * t });
    for (let i = 0; i < N; i++) { const t = i / N, s = i % 2 ? 1 : -1, r = mele(0.021, 0.013, t), c = axe(t), b = axe(t + 0.17), z = 0.007; F.tube([[c[0] + s * r * 1.05, c[1] + 0.012, c[2] + z], [c[0] + s * r * 0.95, c[1] - 0.012, c[2] - z], [b[0] + s * r * 0.1, b[1] + 0.012, b[2] - z], [b[0] - s * r * 0.75, b[1], b[2] + z * 0.6]], 5, { rayon: (u) => r * courbe([[0, 0.45], [0.35, 0.9], [0.7, 0.8], [1, 0.3]], u), image: 'fourrure', uv: (u, v) => [(i * 0.17) % 0.5 + 0.4 * abs(u * 2 - 1), v], poids: P(t), haut: [0, 0, 1], bouts: false, groupe: i }); }
    const b = axe(1.02); for (const [dx, L] of [[0, 0.075], [0.011, 0.06], [-0.011, 0.065]]) F.tube([[b[0], b[1] + 0.02, b[2]], [b[0] + dx, b[1] - L * 0.4, b[2] - 0.004], [b[0] + dx * 1.3, b[1] - L, b[2] + 0.002]], 5, { rayon: (t) => courbe([[0, 0.009], [0.5, 0.0135], [1, 0.001]], t), image: 'fourrure', uv: (u, v) => [0.4 * abs(u * 2 - 1), v], poids: P(1), haut: [0, 0, 1], bouts: false, groupe: 40 });
    F.tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 2 * PI; return [b[0] + sin(a) * 0.011, b[1] + 0.016, b[2] + cos(a) * 0.011]; }), 4, { rayon: () => 0.005, image: 'fourrure', poids: P(1), haut: [0, 1, 0], boucle: true, bouts: false, groupe: 50 });
  });
  return R;
}
