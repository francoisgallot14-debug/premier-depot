// La cape : un drap à deux faces, posé derrière les épaules, qui suit les douze os cape{colonne}{rang} ; et ce qui la tient :
// un mantelet drapé (laine et fibule) ou un col de fourrure, qui passent sur les épaules et cachent le haut du drap.
import { doux, mele, bruit, versRgb, poser } from '../../src/render/sculpt.js';
import { MESURES } from './mesures.js';
import { Bati, unite, croix } from './outils.js';

const { sin, cos, PI, abs, max, min, exp } = Math, nuance = (c, k) => versRgb(c).map((v) => min(1, v * k));

/**
 * long : longueur depuis l'épaule ; bas : demi-largeur en bas ; recul : distance au dos ; coul, sombre, revers, lisere : couleurs ;
 * use : bord du bas déchiqueté (0 à 1). Rend le Bati : on y ajoute mantelet() ou fourrure().
 */
export function capePiece(g, { long, bas = 0.33, recul = 0.17, coul, sombre, revers, lisere = null, use = 0, plisN = 5, graine = 0, dessous = null }) {
  const M = MESURES[g], k = M.taille / 1.8, l = g === 'homme' ? 1 : 0.88, B = new Bati(), yC = M.neck[1], yE = M.epaule[1], tete = 0.16 * k;
  const pli = (a, t) => (0.5 + 0.5 * cos(PI * plisN * a * (1 + 0.1 * a) + 0.8 * sin(a * 2.6 + graine) + 0.6 * t)) ** 0.85 - 0.5;
  const brut = (u, v) => {
    const a = (u - 0.5) * 2, s = v * (long + tete);
    const P0 = [sin(a * 1.4) * 0.112 * l, yC - 0.014 * k - 0.055 * k * abs(a) ** 2.4, -0.03 - 0.075 * cos(a * 1.5)], z0 = -(recul - 0.055 * a * a), P1 = [a * 0.198 * l, yE - 0.055 * k - 0.02 * a * a, z0];
    let p;
    if (s < tete) { const t = s / tete, e = t * t * (3 - 2 * t), h = 0.022 * sin(PI * t) * (0.4 + abs(a)); p = P0.map((q, i) => q + (P1[i] - q) * (i === 1 ? t : 0.55 * t + 0.45 * e)); p[1] += h; p[2] -= h * 0.5 * (1 - abs(a)); } else {
      const t = (s - tete) / long, w = 0.198 * l + (bas * l - 0.198 * l) * (0.35 * t + 0.65 * t * t * 0.9 + 0.1 * t), dy = use * 0.05 * (bruit(a * 5 + graine, 3, 1) + 0.6 * bruit(a * 13, 7, graine)) * doux(t, 0.75, 1);
      p = [a * w, P1[1] - (s - tete) + dy - 0.02 * a * a * t, z0 - 0.05 * t - 0.02 * sin(PI * t) + 0.06 * t * a * a];
    }
    const t = max(0, s - tete * 0.5) / long, f = pli(a, t) * (0.01 + 0.062 * min(1, t) ** 0.85) * doux(s, 0, tete);
    p[2] -= f; p[0] += f * 0.35 * sin(a * 7 + graine);
    return p;
  };
  // le haut repose sur ce qu'on porte : on vient de l'extérieur (d'au-dessus près du cou, de derrière plus bas) et on s'arrête à la surface
  const cacheF = {}, fn = (u, v) => {
    const p = brut(u, v), s = v * (long + tete); if (!dessous || s > tete + 0.42) return p; const cle = `${u.toFixed(4)}/${v.toFixed(4)}`; if (cacheF[cle]) return cacheF[cle];
    const e = doux(s, 0, tete * 0.9), A = abs(u - 0.5) * 2, f = A ** 4 * (1 - doux(s, 0, tete * 0.45)), D = unite([0, (1.1 * (1 - e) + 0.02) * (1 - 0.7 * f), (-0.35 - 0.65 * e) * (1 - f) + f]), marge = 0.012 + 0.013 * e; let t = 0.2; for (let i = 0; i < 40 && t > 0; i++) { const d = dessous.d(p[0] + D[0] * t, p[1] + D[1] * t, p[2] + D[2] * t) - marge; if (d < 0.0006) break; t -= max(d * 0.8, 0.0008); }
    t = max(t, 0); return (cacheF[cle] = p.map((q, i) => q + D[i] * t));
  };
  // plus de rangs en haut, là où l'étoffe tourne autour des épaules
  const serre = (v) => 0.3 * v + 0.7 * v * v, serreInv = (w) => (Math.sqrt(0.09 + 2.8 * w) - 0.3) / 1.4;
  // poids : colonne selon x, rang selon la hauteur
  const y1 = M.chest[1] + 0.04, pas = 0.2 * k, os = (u, v) => {
    const p = fn(u, v), c = max(0, min(2, 1 - ((u - 0.5) * 2) * 1.0)), c0 = min(1, Math.floor(c)), fc = c - c0, r = (y1 - p[1]) / pas;
    const rang = r < 0 ? [['chest', 1 - doux(r, -0.7, 0.12)], [1, doux(r, -0.7, 0.12)]] : (() => { const j = min(3, Math.floor(r)), f = doux(r - j, 0.55, 1.15); return j >= 3 ? [[4, 1]] : [[j + 1, 1 - f], [j + 2, f]]; })();
    const w = []; for (const [j, q] of rang) if (j === 'chest') w.push(['chest', q]); else { w.push([`cape${c0}${j}`, q * (1 - fc)]); w.push([`cape${c0 + 1}${j}`, q * fc]); }
    return w.sort((a, b) => b[1] - a[1]).slice(0, 4);
  };
  const coul2 = (galon) => (u, v, dedans) => { const dehors = !dedans; const a = (u - 0.5) * 2, t = max(0, (v * (long + tete) - tete * 0.5) / long), q = pli(a, t); let c = dehors ? mele(sombre, coul, 0.2 + 0.8 * doux(q, -0.45, 0.2)) : nuance(revers, 0.75 + 0.35 * doux(q, 0.2, -0.4)); if (dehors) c = mele(c, nuance(coul, 1.4), 0.28 * doux(q, 0.25, 0.5)); if (lisere && galon) c = mele(lisere, nuance(lisere, 1.3), doux(q, -0.3, 0.4)); if (use && dehors) c = mele(c, 0x3f3324, 0.5 * doux(t, 0.72, 1.02)); return mele(nuance(sombre, 0.7), c, 0.55 + 0.45 * doux(v, 0, 0.1)); };
  const vb = lisere ? 1 - 0.034 / (long + tete) : 1, o = { epais: 0.0075, zone: 'laine:cape', os };
  const peint = coul2(false); B.drap((u, v) => fn(u, serre(v)), 15, 9, { ...o, os: (u, v) => os(u, serre(v)), v0: serreInv((tete * 0.55) / (long + tete)), v1: serreInv(vb), coul: (u, v, d) => peint(u, serre(v), d) });
  if (lisere) B.drap(fn, 16, 1, { ...o, epais: 0.0105, v0: vb - 0.002, v1: 1, coul: coul2(true) });
  for (const v of B.v) if (v[0][1] > yE - 0.02 * k) v[5] = 0;   // près du cou, le col roulé porte le trait : le drap n'en a pas
  return B;
}

/** Fibule ou agrafe : un disque bombé de laiton posé en p, tourné vers n. */
export function fibule(B, p, n, r, metal = 0x927841, os = () => null) {
  n = unite(n); const u = unite([n[2], 0, -n[0]]), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], N = 10, at = (q, h, a) => p.map((c, m) => c + (u[m] * cos(a) + w[m] * sin(a)) * q * r + n[m] * h), tours = [[1, -0.004, 0.75], [1, 0.003, 1.15], [0.7, 0.0045, 0.62], [0.42, 0.0055, 1.2]].map(([q, h, c]) => Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * PI, d = u.map((k, m) => k * cos(a) + w[m] * sin(a)); return B.sommet(at(q, h, a), unite(d.map((k, m) => k * (h < 0 ? 1 : 0.55) + n[m] * (h < 0 ? 0 : 1))), nuance(metal, c), 'laiton:fibule', os(), 0.6); }));
  const c = B.sommet(p.map((q, m) => q + n[m] * 0.0095), n, nuance(metal, 1.35), 'laiton:fibule', os(), 0.6);
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; for (let k = 0; k < 3; k++) B.face(tours[k][i], tours[k][j], tours[k + 1][j], tours[k + 1][i]); B.face(tours[3][i], tours[3][j], c); }
}

/**
 * Ce qui tient la cape : une étoffe (ou une fourrure) posée en rond sur les épaules. Elle cache le haut du drap et s'exporte sur toutes les tenues.
 * On vise un point autour du cou, puis on le pose sur ce qu'on porte. th : angle (0 devant, positif vers sa gauche) ; v : 0 au cou, 1 au bord.
 */
function surEpaules(g, dessous, { dedans = 0.1, devant = 0.12, cote = 0.045, derriere = 0.1, large = 0.17, rayon = 0.135 }) {
  const M = MESURES[g], k = M.taille / 1.8, l = g === 'homme' ? 1 : 0.87, memo = {};
  return (th, v, marge) => {
    const cle = `${th.toFixed(4)}/${v.toFixed(4)}/${marge.toFixed(5)}`; if (memo[cle]) return memo[cle];
    const s = abs(sin(th)), av = max(0, cos(th)), ar = max(0, -cos(th)), R = dedans + ((rayon + (large - rayon) * s ** 1.5) - dedans) * v, bas = (devant * av ** 1.3 + derriere * ar ** 1.3 + cote * s ** 2) * k;
    const p = [sin(th) * R * l, M.neck[1] + 0.03 * k * (1 - v) - bas * v ** 1.15, M.neck[2] + 0.018 + cos(th) * R * 0.95 * l];
    // on arrive de l'extérieur, d'en haut sur les épaules et de face sur la poitrine, et on s'arrête à la surface : jamais de repli
    const b = 0.15 + v * (1.7 * max(av, ar) ** 1.5 + 0.1), D = unite([sin(th) * b, 1, cos(th) * b]); let t = 0.2; for (let i = 0; i < 60; i++) { const d = dessous.d(p[0] + D[0] * t, p[1] + D[1] * t, p[2] + D[2] * t) - marge; if (d < 0.0004 || t < -0.1) break; t -= max(d * 0.8, 0.0006); }
    const f = min(1, v / 0.25); return (memo[cle] = p.map((c, m) => c + D[m] * t * f));
  };
}
/** Normale d'une surface donnée par deux angles, tournée vers le dehors. */
const normaleDe = (f, a, b, e1 = 0.02, e2 = 0.02) => { const p = f(a + e1, b), q = f(a - e1, b), r = f(a, min(1, b + e2)), s = f(a, max(0, b - e2)); return unite(croix(r.map((c, i) => c - s[i]), p.map((c, i) => c - q[i]))); };

/** Mantelet drapé : trois plis en berceau devant, ramassés dans une fibule sur la droite, un pan qui tombe dessous. */
export function mantelet(g, B, { dessous, coul, sombre, metal, th0 = -0.62 }) {
  const f0 = surEpaules(g, dessous, { dedans: 0.098, devant: 0.175, cote: 0.05, derriere: 0.095, large: 0.17, rayon: 0.128 }), nu = 26, nv = 7, P0 = f0(th0, 0.62, 0.02), ecartA = (th) => { let d = th - th0; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; };
  const creux = (th, v) => abs(sin(PI * (v * 2.9 + 0.12 + 0.12 * sin(th * 2 + 1)))) ** 0.75, f = (th, v) => {
    const d = ecartA(th), pince = 0.86 * exp(-((d / 0.2) ** 2)), av = 0.55 + 0.45 * cos(th), ep = 0.009 + (0.004 + 0.0125 * av) * creux(th, v) * doux(v, 0, 0.12) * (1 - 0.5 * pince), p = f0(th, v, ep);
    return p.map((c, m) => c + (P0[m] - c) * pince * (m === 1 ? 1 : 0.7));
  };
  const id = Array.from({ length: nv + 2 }, (_, j) => Array.from({ length: nu }, (_, i) => {   // les rangs serrent autour de la fibule
    const t = (i / nu) * 2 * PI, th = th0 + t - 0.55 * sin(t), v = min(1, j / nv), p = f(th, v); let n = normaleDe(f, th, v); if (j > nv) { const h = f0(th, 0.97, 0.001); return B.sommet(h, n.map((c, m) => c * 0.4 - (m === 1 ? 1 : 0)), nuance(sombre, 0.55), 'laine:mantelet', null, 0); }
    const q = creux(th, v), c = mele(nuance(sombre, 0.75), nuance(coul, 1.12), doux(q, 0.05, 0.85)); return B.sommet(p, n, c, 'laine:mantelet', null, j === nv ? 0.8 : j === 0 ? 0.5 : 0.15);
  }));
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const a = (i + 1) % nu; B.face(id[j][i], id[j][a], id[j + 1][a], id[j + 1][i]); }
  const n0 = normaleDe(f0 && ((a, b) => f0(a, b, 0.02)), th0, 0.62);
  for (const [dx, L, lar, dz] of [[-0.014, 0.15, 0.03, 0], [0.02, 0.115, 0.026, 0.006]]) B.drap((u, v) => { const a = (u - 0.5) * 2, t = v, w = 0.008 + lar * t ** 0.8, y = P0[1] - 0.008 - L * t * (1 - 0.22 * a * (dx < 0 ? 1 : -1) * t), q = poser(dessous, [P0[0] + dx * t * 1.6 + a * w, y, P0[2] + 0.03], 0.013 + dz + 0.006 * cos(a * 5) * t); return q; }, 4, 4, { epais: 0.006, zone: 'laine:mantelet', coul: (u, v, d) => mele(nuance(sombre, 0.8), nuance(coul, 1.1), 0.35 + 0.6 * abs(cos((u - 0.5) * 6)) * (d ? 0.5 : 1)), os: () => null, trait: 0.6 });
  fibule(B, P0.map((c, m) => c + n0[m] * 0.013), n0, 0.024, metal);
  return B;
}

/** Col de fourrure : trois rangs de touffes qui se recouvrent, ouvert devant sur une agrafe et sa chaîne. */
export function fourrure(g, B, { dessous, coul = 0x55504c, pointe = 0x9a948c, sombre = 0x2a2726, metal }) {
  const f0 = surEpaules(g, dessous, { dedans: 0.092, devant: 0.15, cote: 0.05, derriere: 0.095, large: 0.185, rayon: 0.128 }), ouv = 0.2, tour = 2 * PI - 2 * ouv, nu = 17, base = (th, v) => f0(th, v, 0.006 + 0.026 * sin(PI * min(1, 0.12 + v * 0.8)) ** 0.8);
  const id = [0, 0.3, 0.65, 1, 1.01].map((v, j) => Array.from({ length: nu + 1 }, (_, i) => { const th = ouv + (tour * i) / nu, bout = i === 0 || i === nu, w = min(v, 1), p = j === 4 || bout ? f0(th, w, 0.002) : base(th, w); return B.sommet(p, normaleDe(base, th, w), mele(sombre, coul, j === 4 ? 0 : 0.35 + 0.35 * w), 'fourrure:col', null, 0); }));
  for (let j = 0; j < 4; j++) for (let i = 0; i < nu; i++) B.face(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]);
  const alea = (i, j) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (const [j, n, v0, L, w, h] of [[0, 23, 0.04, 0.06, 0.0165, 0.017], [1, 25, 0.32, 0.066, 0.0172, 0.019], [2, 27, 0.64, 0.074, 0.0172, 0.013]]) for (let i = 0; i < n; i++) {
    const th = ouv + 0.03 + ((i + (j % 2 ? 0.5 : 0.1) + 0.35 * (alea(i, j) - 0.5)) / n) * (tour - 0.06), P = base(th, v0), N = normaleDe(base, th, v0), Q = f0(th, min(1, v0 + 0.32), 0.012), d0 = unite(Q.map((c, m) => c - P[m])), pen = 0.5 * (alea(i + 9, j) - 0.5), c0 = croix(N, d0), D = unite(d0.map((c, m) => c + c0[m] * pen)), S = unite(croix(N, D)), l = L * (0.8 + 0.45 * alea(i, j + 5));
    const pt = (t, s, e) => P.map((c, m) => c + D[m] * l * t * (1 - 0.1 * t) + S[m] * s * w * (t < 0.1 ? 0.8 : t < 0.6 ? 0.95 : 0.6) + N[m] * (e * (1 - t) ** 0.6 + h * (0.35 + 1.1 * t - 1.35 * t * t)) - (m === 1 ? 0.014 * t * t : 0)), col = (t, s) => mele(mele(sombre, coul, 0.35 + 0.65 * t), pointe, doux(t, 0.45, 1) * (0.55 + 0.45 * alea(i, 3)) * (s ? 0.7 : 1));
    let av = null; for (const t of [0, 0.5]) { const r = [-1, 0, 1].map((s) => B.sommet(pt(t, s, s ? 0 : 0.006), N.map((c, m) => c + S[m] * s * 0.75 + D[m] * (t - 0.2) * 0.6), col(t, s), 'fourrure:col', null, 0.35)); if (av) for (const k of [0, 1]) B.face(av[k], av[k + 1], r[k + 1], r[k]); av = r; }
    const b = B.sommet(pt(1, 0, 0), D.map((c, m) => c * 0.7 + N[m]), col(1, 0), 'fourrure:col', null, 0.35); for (const k of [0, 1]) B.face(av[k], av[k + 1], b);
  }
  const A = [1, -1].map((c) => { const th = c * (ouv + 0.12), p = f0(th, 0.72, 0.034), n = normaleDe((a, b) => f0(a, b, 0.034), th, 0.72); fibule(B, p, n, 0.0185, metal); return p.map((q, m) => q + n[m] * 0.004); });
  const C = Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = A[0][0] + (A[1][0] - A[0][0]) * t; return [x, A[0][1] - 0.03 * (1 - (2 * t - 1) ** 2), A[0][2] + 0.006 * (1 - (2 * t - 1) ** 2)]; });
  B.tube(C, C.map((_, i) => [0.0048 - 0.0016 * (i % 2), 0.0036]), { cotes: 5, haut: [0, 1, 0], zone: 'laiton:chaine', coul: (i) => nuance(metal, 0.7 + 0.5 * (i % 2)), os: () => null, trait: 0.4 });
  return B;
}
