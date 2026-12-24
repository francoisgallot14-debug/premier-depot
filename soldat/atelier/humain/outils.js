// Compléments à l'atelier de sculpture pour le style B « Aventure ».
import { champ, doux, mele, versRgb, gradient, tube, courbe } from '../../src/render/sculpt.js';

export const RAC = Math.SQRT1_2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const v3 = {
  plus: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mele: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
  long: (a) => Math.hypot(a[0], a[1], a[2]),
  unite: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  croix: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  scal: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
};
/** Image d'un point de l'autre côté. */
export const autre = (p) => [-p[0], p[1], p[2]];

/**
 * Relief d'un volume en un point de sa surface : positif sur une arête qui dépasse, négatif au fond d'un pli.
 * C'est ce qui donne l'air « peint à la main » : arêtes éclaircies, creux assombris. h : taille des détails vus (m).
 */
export function relief(volume, s, h = 0.008) {
  const { x, y, z } = s, d = volume.d(x, y, z);
  const m = (volume.d(x + h, y, z) + volume.d(x - h, y, z) + volume.d(x, y + h, z) + volume.d(x, y - h, z) + volume.d(x, y, z + h) + volume.d(x, y, z - h)) / 6 - d;
  return borne(m / h * 3, -1, 1);
}
/** Couleur de base éclaircie sur les arêtes et foncée dans les plis, plus sombre vers le bas. */
export function peinture(volume, base, { clair = null, fonce = null, force = 0.6, creux = 0.7, h = 0.009, haut = null, bas = null, degrade = 0.35 } = {}) {
  const b = versRgb(base), c = clair ? versRgb(clair) : b.map((v) => Math.min(1, v * 1.7 + 0.03)), f = fonce ? versRgb(fonce) : [b[0] * 0.42, b[1] * 0.38, b[2] * 0.45];
  return (s) => {
    const r = relief(volume, s, h);
    let o = r > 0 ? mele(b, c, borne(r * 1.6 - 0.12) * force) : mele(b, f, borne(-r * 1.7 - 0.05) * creux);
    if (haut !== null) o = mele(o, f, degrade * doux(s.y, haut, bas));
    return o;
  };
}

/** Bande autour d'une courbe (couture, sangle peinte) : champ négatif à moins de l mètres de la ligne. */
export const bande = (points, l, options = {}) => tube(points, l, options);
/** Intersection rapide : négatif où toutes les fonctions sont négatives. */
export const zone = (fn) => champ(fn);

/** Suite de points posés à une certaine hauteur sur une surface, en suivant un tracé. */
export function longer(volume, points, hauteur, poser, n = 4) {
  return courbe(points, n).map((p) => poser(volume, p, hauteur));
}

/** Normale d'un volume. */
export function normale(volume, p, h = 0.002) { const o = [0, 0, 0]; gradient(volume, p[0], p[1], p[2], h, o); return v3.unite(o); }
/** Point de la surface vu de face en (x, y) : on descend le long de z. */
export function devant(volume, x, y, hauteur = 0, z = 0.22) {
  for (let i = 0; i < 80; i++) { const d = volume.d(x, y, z) - hauteur; if (d < 1e-5) break; z -= d * 0.7; }
  return [x, y, z];
}
