// Ce qui se trouve entre l'œil et un visage : tentes, murs, étals, troncs, rochers, passants. Sert à cadrer les conversations (camera.js).
import { ACCESSOIRES } from '../core/zones.js';

const { abs, cos, hypot, max, min, sin } = Math;
/** On voit au travers : seuls leurs montants cachent. */
const A_JOUR = new Set(['arche', 'porte_rempart', 'tour_guet', 'chapelet', 'cloche', 'banniere', 'lanterne', 'relais']);
const MARGE = 0.22;          // m : on veut un peu de jour autour du regard
const PERSONNE = { r: 0.3, h: 1.75 };

/** Les volumes à moins de `loin` mètres d'ici : { x, z, y (dessus), r } pour un rond, ou { x, z, y, l, p, c, s } pour un bloc tourné (demi-largeur, demi-profondeur). */
export function volumes(map, x, z, loin, gens = []) {
  const v = [], pres = (o, r) => hypot(o.x - x, o.z - z) < loin + r, sol = (o) => (map.height ? map.height(o.x, o.z) : 0);
  const rond = (ox, oz, r, y) => v.push({ x: ox, z: oz, r, y });
  for (const liste of [map.props, map.constructions]) for (const o of liste || []) {
    const A = ACCESSOIRES[o.type], k = o.s || 1;
    if (!A) { if (pres(o, 1)) rond(o.x, o.z, o.r || 0.3, Infinity); continue; }
    if (!pres(o, max(A.l, A.p) * k)) continue;
    const y = sol(o) + A.h * k, c = cos(o.rot || 0), s = sin(o.rot || 0);
    if (A_JOUR.has(o.type)) for (const [rx, rz, r] of A.ronds) rond(o.x + (rx * c + rz * s) * k, o.z + (rz * c - rx * s) * k, r * k * 0.7, y);
    else v.push({ x: o.x, z: o.z, y, l: A.l * k / 2, p: A.p * k / 2, c, s });
  }
  for (const o of map.trees || []) if (pres(o, 2)) rond(o.x, o.z, o.r || 0.3, Infinity);
  for (const o of map.rocks || []) if (pres(o, o.r)) rond(o.x, o.z, o.r, sol(o) + o.r * 1.15);
  for (const o of gens) if (pres(o, 1)) rond(o.x, o.z, PERSONNE.r, sol(o) + PERSONNE.h);
  return v;
}

/** Ce volume coupe-t-il le trait de a à b ({ x, y, z }) ? Passer au-dessus ne gêne pas. */
function coupe(o, a, b, marge = MARGE) {
  let t0 = 0, t1 = 1;
  const px = a.x - o.x, pz = a.z - o.z, dx = b.x - a.x, dz = b.z - a.z;
  if (o.r !== undefined) {
    const R = o.r + marge, A = dx * dx + dz * dz || 1e-9, B = px * dx + pz * dz, D = B * B - A * (px * px + pz * pz - R * R);
    if (D <= 0) return false;
    t0 = max(t0, (-B - Math.sqrt(D)) / A); t1 = min(t1, (-B + Math.sqrt(D)) / A);
  } else for (const [q, d, m] of [[px * o.c - pz * o.s, dx * o.c - dz * o.s, o.l + marge], [px * o.s + pz * o.c, dx * o.s + dz * o.c, o.p + marge]]) {      // dans les axes du bloc
    if (abs(d) < 1e-9) { if (abs(q) > m) return false; continue; }
    const u = (-m - q) / d, w = (m - q) / d; t0 = max(t0, min(u, w)); t1 = min(t1, max(u, w));
  }
  return t0 < t1 && min(a.y + (b.y - a.y) * t0, a.y + (b.y - a.y) * t1) < o.y + 0.08;
}

/** Combien de volumes coupent le trait de l'œil à ce point. */
export function gene(v, oeil, but, marge) { let n = 0; for (const o of v) if (coupe(o, oeil, but, marge)) n++; return n; }
/** L'œil est-il dans une toile, ou contre un mur ? */
export const colle = (v, oeil) => gene(v, oeil, { x: oeil.x, y: oeil.y - 0.25, z: oeil.z + 1e-6 }, 0.45);
