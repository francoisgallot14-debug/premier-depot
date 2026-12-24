// Cheveux et barbes. Une coiffure = une calotte fine sur le crâne + des mèches posées une à une, qui suivent un sens de pousse.
// Les mèches sont des rubans bombés, maillés directement (une quarantaine de triangles pièce) : elles gardent leurs fils, leurs bords sombres et leur reflet.
// Repère de la tête (voir tete.js) ; couleur grise : la teinte est mise ensuite.
import {
  poser, gradient, meche, habit, champ, fondre, union, ellipsoide, fabriquer, doux, bruit, tube, courbe, garder, plan, capsule,
} from '../../src/render/sculpt.js';
import { crane, visage, surTete, reglages, ligneBouche } from './tete.js';
import { MESURES } from './mesures.js';

const { sin, cos, PI, hypot, atan2, max, min, abs } = Math;
const unite = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); }, scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
let graine = 3; const seme = (n) => { graine = n; }, rnd = () => ((graine = (graine * 16807) % 2147483647) / 2147483647), ecart = (a) => (rnd() * 2 - 1) * a;

/** Naissance des cheveux : hauteur sous laquelle il n'y en a plus, selon l'angle autour de la tête (0 = devant, π = nuque). */
const LIGNE = [[0, 0.2045], [0.3, 0.2035], [0.55, 0.202], [0.8, 0.186], [1.02, 0.158], [1.18, 0.118], [1.36, 0.114], [1.5, 0.146], [1.95, 0.146], [2.2, 0.096], [2.6, 0.05], [3.15, 0.042]];
export function ligneCheveux(x, z) {
  const a = atan2(abs(x), z + 0.012);
  let i = 0; while (i < LIGNE.length - 2 && LIGNE[i + 1][0] < a) i++;
  const [a0, h0] = LIGNE[i], [a1, h1] = LIGNE[i + 1]; return h0 + (h1 - h0) * doux(a, a0, a1);
}
const cuirChevelu = champ((x, y, z) => (ligneCheveux(x, z) - y) * 0.7);

/** Vrai si ce point de la peau est toujours caché par une chevelure pleine. */
export function sousCheveux(g) { const M = MESURES[g]; return (x, y, z) => { const p = [x / M.tete, (y - M.yTete) / M.tete, (z - M.zTete) / M.tete]; return cuirChevelu.d(...p) < -0.014 && crane.d(...p) < 0.004; }; }
/** Point du crâne : angle autour (degrés, 0 devant, 90 à gauche), hauteur (degrés, 0 sommet, 90 horizon). */
function racine(th, ph, h = 0.002, dy = 0) {
  const t = (th * PI) / 180, p = (ph * PI) / 180;
  return poser(crane, [sin(p) * sin(t) * 0.1, 0.158 + cos(p) * 0.1 + dy, -0.012 + sin(p) * cos(t) * 0.115], h);
}
/** Point de la raie : sur le dessus du crâne, à une profondeur z donnée. */
const racineRaie = (x, z, h) => poser(crane, [x, 0.25 - 4 * (z + 0.012) ** 2, z], h);
/** Chemin d'une mèche : part de p, avance selon sens(p, t) en restant à la hauteur haut(t) du crâne, puis tombe si libre. */
function chemin(p, sens, longueur, haut, n = 6, libre = 2) {
  const P = [p], g = [0, 0, 0];
  let d = null;
  for (let i = 1; i <= n; i++) {
    const t = i / n; gradient(crane, ...p, 0.002, g);
    const N = unite(g); let v = sens(p, t); v = add(v, N, -scal(v, N) * (t < libre ? 1 : 0)); v = unite(v); d = d ? unite(add(v.map((c) => c * 0.72), d, 0.28)) : v;
    p = add(p, d, longueur / n);
    if (t < libre) p = poser(crane, p, haut(t));
    else { const e = crane.d(...p), m = haut(t); if (e < m) p = poser(crane, p, m); }
    P.push(p);
  }
  return P;
}

/** Rassemble des mèches en une pièce prête à porter. */
class Tresseur {
  constructor() { this.o = { pos: [], nor: [], lis: [], col: [], zone: [], tri: [], uv: [], uvOn: [], si: [], sw: [] }; this.n = 0; }
  /**
   * Ajoute une mèche. pts : son chemin. large, epais (mètres), pointe, racineL : comme meche(). anneaux : tours de points.
   * ton : clarté générale ; os(x, y, z) → [[numéro, poids]…]
   */
  mets(pts, { large = 0.012, epais = 0.005, pointe = 0.1, racineL = 0.65, anneaux = 7, ton = 1, vrille = 0, haut = crane, trait = 0.26, os = null, fonce = 0.7, bout = 1.12, profil = null } = {}) {
    const m = meche(pts, { large: profil ? profil.map((k) => k * large) : large, epais: profil ? profil.map((k) => k * epais) : epais, crane: haut && haut.elague ? haut : null, haut: haut && haut.elague ? null : haut, pointe, racine: racineL, vrille });
    const { P, B, N, W, E, n } = m.o, o = this.o, base = this.n, du = rnd() * 7, clair = ton * (0.86 + 0.3 * rnd());
    const SEC = [[1, 0, 1], [0.52, 0.92, 0], [-0.52, 0.92, 0], [-1, 0, 1], [1, 0, 2], [-1, 0, 2]];   // [côté, dessus, bord] ; les deux derniers portent la face de dessous
    let l = 0, prec = null;
    for (let r = 0; r <= anneaux; r++) {
      const f = (r / anneaux) * (n - 1), i = min(Math.floor(f), n - 2), q = f - i, L = (A, k) => A[i * 3 + k] * (1 - q) + A[(i + 1) * 3 + k] * q;
      const w = W[i] * (1 - q) + W[i + 1] * q, e = E[i] * (1 - q) + E[i + 1] * q, c = [L(P, 0), L(P, 1), L(P, 2)], b = unite([L(B, 0), L(B, 1), L(B, 2)]), h = unite([L(N, 0), L(N, 1), L(N, 2)]), t = r / anneaux;
      if (prec) l += hypot(c[0] - prec[0], c[1] - prec[1], c[2] - prec[2]); prec = c;
      for (const [s, d, bord] of SEC) {
        const p = add(add(c, b, s * w), h, d * e), nn = bord === 2 ? unite(add(b.map((v) => v * s * 0.35), h, -1)) : unite(add(b.map((v) => v * s * (bord ? 0.75 : 0.42)), h, bord ? 0.62 : 1));
        const g = clair * (bord ? fonce * (bord === 2 ? 0.8 : 1) : 1) * (0.58 + 0.42 * doux(t, 0, 0.28)) * (1 + (bout - 1) * doux(t, 0.55, 1));
        o.pos.push(...p); o.nor.push(...nn); o.lis.push(...nn.map((v) => v * trait)); o.col.push(g, g, g); o.zone.push(0); o.uv.push(du + s * w * 8, l * 1.1 + du); o.uvOn.push(1);
        const we = os ? os(...p) : [[0, 1]]; for (let k = 0; k < 4; k++) { o.si.push(we[k] ? we[k][0] : 0); o.sw.push(we[k] ? we[k][1] : 0); }
        this.n++;
      }
      if (r) { const a = base + (r - 1) * 6, z = base + r * 6; for (const [k, k2] of [[0, 1], [1, 2], [2, 3], [5, 4]]) o.tri.push(a + k, a + k2, z + k, a + k2, z + k2, z + k); }
    }
    const f = base + anneaux * 6; o.tri.push(base + 2, base + 1, base, base + 3, base + 2, base, f, f + 1, f + 2, f, f + 2, f + 3);
    return this;
  }
  /** Ajoute une pièce sculptée (calotte), en gris. */
  ajoute(p, ton = 1, os = [[0, 1]], sensUv = null) {
    const o = this.o, b = this.n, n = p.pos.length / 3;
    for (let i = 0; i < n * 3; i++) { o.pos.push(p.pos[i]); o.nor.push(p.nor[i]); o.lis.push(p.lis[i]); o.col.push(p.col[i] * ton); }
    for (let i = 0; i < n; i++) { o.zone.push(0); if (sensUv) { o.uv.push(...sensUv(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2])); o.uvOn.push(1); } else { o.uv.push(0, 0); o.uvOn.push(0); } for (let k = 0; k < 4; k++) { o.si.push(os[k] ? os[k][0] : 0); o.sw.push(os[k] ? os[k][1] : 0); } }
    for (const t of p.tri) o.tri.push(t + b);
    this.n += n; return this;
  }
  fini(nom, os = ['head']) {
    const o = this.o, P = o.pos, N = o.nor; let tri = Uint32Array.from(o.tri);
    for (let t = 0; t < tri.length; t += 3) {   // sens des faces, vérifié sur les normales
      const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const s = n[0] * (N[a] + N[b] + N[c]) + n[1] * (N[a + 1] + N[b + 1] + N[c + 1]) + n[2] * (N[a + 2] + N[b + 2] + N[c + 2]);
      if (s < 0) { const q = tri[t + 1]; tri[t + 1] = tri[t + 2]; tri[t + 2] = q; }
    }
    // on retire ce qu'on ne verra jamais : ce qui est dans le crâne, et le dessous des mèches couchées dessus
    const D = Float32Array.from({ length: P.length / 3 }, (_, i) => crane.d(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])), g = [0, 0, 0];
    tri = tri.filter((_, i) => { const t = i - (i % 3), [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]], m = max(D[a], D[b], D[c]); if (m > 0.0135) return true; if (m < 0.0012) return false; gradient(crane, P[a * 3], P[a * 3 + 1], P[a * 3 + 2], 0.002, g); return [a, b, c].some((q) => N[q * 3] * g[0] + N[q * 3 + 1] * g[1] + N[q * 3 + 2] * g[2] > -0.35); });
    return { nom, pos: Float32Array.from(P), nor: Float32Array.from(N), lis: Float32Array.from(o.lis), col: Float32Array.from(o.col), zone: Uint8Array.from(o.zone), zones: ['cheveux'], tri, si: Uint8Array.from(o.si), sw: Float32Array.from(o.sw), os, uv: Float32Array.from(o.uv), uvOn: Float32Array.from(o.uvOn) };
  }
}

/** Calotte : une peau de cheveux au ras du crâne, qui s'amincit à la naissance. */
export function calotte(epais = 0.004, triangles = 520, plis = null) {
  return fabriquer({
    nom: 'calotte', champ: habit(crane, { region: cuirChevelu, epaisseur: (x, y, z) => 0.0008 + epais * doux(cuirChevelu.d(x, y, z), 0, -0.018), bord: 0.0007, plis }), maille: 0.0036, triangles, symetrie: !plis, contour: ({ y, x, z }) => doux(cuirChevelu.d(x, y, z), -0.004, -0.02),
    ao: false, nomZone: 'cheveux', couleur: ({ x, y, z }) => { const g = 0.72 + 0.16 * bruit(x * 60, y * 25, z * 60); return [g, g, g]; }, poids: { seul: 'head' }, caches: [crane],
  });
}

const BAS = [0, -1, 0];
const CENTRE = [0, 0.15, -0.012];
/** Repère polaire autour d'un pôle du crâne : [angle autour du pôle, écart au pôle en radians]. */
function polaire(pole) {
  const w = unite(pole.map((c, i) => c - CENTRE[i])), t = unite([w[1], -w[0], 0.001]), b = [w[1] * t[2] - w[2] * t[1], w[2] * t[0] - w[0] * t[2], w[0] * t[1] - w[1] * t[0]];
  return (x, y, z) => { const d = unite([x - CENTRE[0], y - CENTRE[1], z - CENTRE[2]]); return [atan2(scal(d, b), scal(d, t)), Math.acos(max(-1, min(1, scal(d, w))))]; };
}
/** Fils de la calotte : ils courent vers (ou depuis) un pôle. L'angle est lu sans coupure visible : la couture tombe au loin. */
const versPole = (pole) => { const f = polaire(pole); return (x, y, z) => { const [a, r] = f(x, y, z); return [abs(a) * 0.95, r * 0.13]; }; };
const EPI = [-0.016, 0.245, -0.062], epi = polaire(EPI), hasard = (i, k) => { const v = sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); };
/** Relief des cheveux courts : des touffes en pointe, par étages, qui partent toutes de l'épi. Rend [épaisseur, creux 0-1]. */
function touffes(x, y, z) {
  const [a0, r] = epi(x, y, z), a = a0 + 0.35 * r + 0.1 * sin(a0 * 3 + 1); let h = 0, c = 0;
  for (let k = 0; k < 6; k++) {
    const nb = [5, 8, 11, 13, 13, 12][k], s = (a / (2 * PI) + 0.5) * nb + 0.37 * k + (hasard(k, 3) - 0.5), i = Math.floor(s), u = 2 * (s - i) - 1, id = ((i % nb) + nb) % nb;
    const h1 = hasard(id, k), h2 = hasard(id + 31, k), bout = 0.5 + 0.34 * k + 0.24 * (h1 - 0.5) - 0.34 * abs(u - 0.4 * (h2 - 0.5)) ** 1.6, deb = bout - 0.75;
    if (r > bout) continue;
    const v = max(0, (r - deb) / 0.75), e = (0.0028 + 0.0046 * sin(min(1, v * 1.02) * 2.5)) * (1 - 0.5 * u * u) + 0.0014 * h2;
    if (e > h) { h = e; c = doux(abs(u), 1, 0.45) * doux(bout - r, 0, 0.05) * (0.8 + 0.4 * h2); }
  }
  return [h, c];
}
const COIFFURES = {
  /** Courts : tout part de l'épi, à l'arrière du sommet ; dessus en mèches larges balayées vers sa gauche, tempes et nuque courtes. */
  courts() {
    seme(5); const T = new Tresseur().ajoute(calotteDe('courts'), 1.0, [[0, 1]], versPole(EPI)), o = { fonce: 0.8, bout: 1.1, racineL: 0.4, pointe: 0.06 };
    // dessus : trois rangs de mèches larges, couchées comme des tuiles, de l'épi vers le front
    for (const [ph, n, a, L, h] of [[10, 6, 84, 0.09, 0.0068], [24, 7, 80, 0.09, 0.0088], [38, 7, 66, 0.074, 0.0098]]) for (let i = 0; i < n; i++) {
      const th = -a + (i / (n - 1)) * 2 * a + ecart(5), q = racine(th, ph + ecart(3), 0.003);
      T.mets(chemin(q, (p, t) => { const v = [p[0] - EPI[0], p[2] - EPI[2]], l = hypot(...v) || 1; return [v[0] / l + 0.55, 0.12 - 0.7 * t, v[1] / l + 0.15]; }, L * (0.9 + 0.25 * rnd()), (t) => 0.004 + h * sin(min(1, t * 0.95 + 0.05) * 2.75), 6), { large: 0.0128, epais: 0.0048, anneaux: 5, ...o });
    }
    // frange : longueurs inégales, plus longue d'un côté, elle dégage le front de l'autre
    for (let i = 0; i < 11; i++) { const u = i / 10, th = -48 + u * 88 + ecart(3), L = 0.046 + 0.014 * u + 0.014 * rnd(); T.mets(chemin(racine(th, 40 + ecart(3), 0.004), (p, t) => [0.85 - 0.25 * u, 0.75 - 2.0 * t, 0.75], L, (t) => 0.007 + 0.013 * sin(min(1, t) * 2.7), 6), { large: 0.0112 + 0.0025 * rnd(), epais: 0.005, anneaux: 5, ...o }); }
    // de l'autre côté du front, de petites mèches cassent la ligne droite de la naissance
    for (let i = 0; i < 5; i++) T.mets(chemin(racine(-14 - i * 9 + ecart(2), 54, 0.003), (p, t) => [-0.1 + 0.5 * t, 0.2 - 1.6 * t, 0.7], 0.03 + 0.006 * rnd(), (t) => 0.0055 + 0.005 * sin(min(1, t) * 2.8), 4), { large: 0.0098, epais: 0.004, anneaux: 3, ...o, trait: 0.12 });
    // pattes devant l'oreille et bas de nuque : mèches courtes, serrées
    for (const c of [1, -1]) for (let i = 0; i < 4; i++) T.mets(chemin(racine(c * (60 + i * 8), 76, 0.002), () => [0, -1, -0.1], 0.052 - 0.006 * i, (t) => 0.0048 * (1 - 0.8 * t), 4), { large: 0.0092, epais: 0.0026, anneaux: 3, ...o, bout: 0.95, trait: 0.12 });
    for (let i = 0; i < 7; i++) T.mets(chemin(racine(124 + i * 18.6, 103, 0.002), () => [0, -1, 0.1], 0.05 + 0.01 * rnd(), (t) => 0.0062 * (1 - 0.6 * t), 4), { large: 0.0125, epais: 0.0034, anneaux: 3, ...o, bout: 0.95 });
    return T.fini('cheveux');
  },
  /** Longs, noués bas sur la nuque. */
  queue() {
    seme(9); const T = new Tresseur().ajoute(calotteDe('dense'), 1.0, [[0, 1]], versPole([0, 0.098, -0.118])), nuque = [0, 0.098, -0.118];
    const vers = (p) => unite(add(nuque, p, -1));
    for (const c of [1, -1]) {
      for (const [ph, h, n, a0, a1] of [[87, 0.0088, 4, 60, 104], [60, 0.0108, 6, 26, 116], [30, 0.0118, 4, 14, 130]]) for (let i = 0; i < n; i++) {
        const th = c * (a0 + (i / (n - 1)) * (a1 - a0)) + ecart(2), p = racine(th, ph + (i === 0 ? -1 : ecart(2)), 0.001), L = hypot(...add(nuque, p, -1)) * 1.12;
        T.mets(chemin(p, (q, t) => { const v = vers(q); return [v[0], v[1] - 0.32 * (1 - t), v[2]]; }, L, (t) => h * (0.35 + 0.75 * sin(min(1, t * 1.1) * 2.6)) + 0.002, 7), { large: 0.0185, epais: 0.005, pointe: 0.5, racineL: i === 0 ? 0.2 : 0.6, anneaux: 5, fonce: 0.84, trait: 0.15 });
      }
      T.mets(chemin(racine(c * 56, 74, 0.002), (p, t) => [c * (0.35 - 0.3 * t), -1, 0.25 - 0.5 * t], 0.115, (t) => 0.002 + 0.012 * t, 7, 0.55), { large: 0.0048, epais: 0.0026, anneaux: 5, trait: 0.3 });   // petite mèche échappée devant l'oreille
    }
    for (let i = 0; i < 6; i++) { const x = -0.028 + i * 0.0112; T.mets(chemin(poser(crane, [x, 0.215, 0.066 - 9 * x * x], 0.001), (q) => { const v = vers(q); return [v[0] * 0.4 - q[0] * 2 * doux(q[2], -0.04, -0.11), v[1] - 0.1, v[2]]; }, 0.262, (t) => 0.0068 + 0.0042 * sin(min(1, t * 1.02) * 2.6), 8), { large: 0.0145, epais: 0.0055, pointe: 0.5, racineL: 0.55, anneaux: 6, fonce: 0.86, trait: 0.05 }); }
    // bas de la nuque ramené vers le nœud
    for (let i = 0; i < 5; i++) { const x = -0.044 + i * 0.022, p = poser(crane, [x, 0.062, -0.1], 0.001); T.mets([p, poser(crane, [x * 0.6, 0.082, -0.125], 0.006), [x * 0.18, 0.098, -0.126]], { large: 0.012, epais: 0.004, pointe: 0.6, anneaux: 3 }); }
    // lien de cuir, puis la queue
    const os = (x, y) => { const a = doux(y, 0.09, 0.03), b = doux(y, -0.03, -0.13); return [[0, 1 - a], [1, a * (1 - b)], [2, a * b]]; };
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 2 * PI, r = k === 8 ? 0 : 0.0095, dx = cos(a) * r, dz = sin(a) * r, L = 0.235 + 0.05 * rnd(), e = 1.7 + 0.5 * rnd();
      T.mets([[dx * 0.8, 0.103, -0.121 + dz * 0.8], [dx * 1.05, 0.085, -0.138 + dz], [dx * 1.7 * e, 0.085 - L * 0.35, -0.15 + dz * 1.4], [dx * 1.6 * e + 0.004 * sin(k), 0.085 - L * 0.7, -0.143 + dz * 1.2], [dx * 0.7 + 0.008 * sin(k * 2), 0.085 - L, -0.132 + dz * 0.6]], { large: 0.0125, epais: 0.0085, pointe: 0.12, racineL: 0.55, anneaux: 5, haut: [dx, 0, dz - 0.004], os, trait: 0.7, fonce: 0.7 });
    }
    for (const [y, r] of [[0.1, 0.0162], [0.093, 0.0168]]) T.mets(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * 2 * PI; return [cos(a) * r, y - 0.1 * (sin(a) * r), -0.1305 + sin(a) * r]; }), { large: 0.0045, epais: 0.0035, pointe: 1, racineL: 1, anneaux: 9, haut: (x, yy, z) => [x, 0, z + 0.1305], ton: 0.32, bout: 1 });
    return T.fini('cheveux', ['head', 'meches', 'meches2']);
  },
  /** Longs, ondulés et libres : raie sur le côté, du volume aux tempes, ils se posent sur les épaules et dans le dos. */
  longs() {
    seme(21); const T = new Tresseur().ajoute(calotteDe('dense'), 1.0, [[0, 1]], (x, y, z) => (z < -0.03 ? [x * 8, y * 1.1] : [z * 8, y * 1.1])), raie = 0.017, D = PI / 180;
    const os = (x, y) => { const a = doux(y, 0.05, -0.02), b = doux(y, -0.06, -0.17); return [[0, 1 - a], [1, a * (1 - b)], [2, a * b]]; };
    const dehors = (x, y, z) => [x, 1.3 * max(0, y - 0.11), z + 0.012];   // sous le crâne, la mèche reste à plat, tournée vers le dehors : pas de vrille, pas de jour
    /** Une mèche. c : côté ; zr : où elle naît sur la raie ; th : où elle tombe (90 = oreille, 180 = nuque) ; bas : hauteur de la pointe ; h : volume ; r : écart en bas. */
    const meche1 = (c, zr, th, bas, h, { r = 0.102, avant = 0, large = 0.024, ton = 1, ph = 6.28 * rnd(), onde = 0.0065, pointe = 0.18 } = {}) => {
      const tour = (y, k, dz = 0) => { const a = th * D, o = onde * k; return [c * sin(a) * r + c * cos(a) * o * sin(y * 46 + ph), y, -0.012 + cos(a) * r * 1.06 + dz - sin(a) * o * sin(y * 46 + ph)]; };
      const P = [racineRaie(raie + c * 0.003, zr, 0.003), racine(c * (th * 0.72 + (zr > 0.03 ? -14 : 6)), 30, h * 0.75), racine(c * (th * 0.88), 52, h), racine(c * (th * 0.97), 74, h * 1.08), racine(c * th, 92, h * 1.05), tour(0.075, 0.6), tour(0.03, 1)];
      const reste = 0.03 - bas; for (let i = 1; i <= 3; i++) { const t = i / 3; P.push(tour(0.03 - reste * t, 1 + 0.5 * t, avant * t * t)); }
      const f = P[P.length - 1]; f[0] -= c * 0.012; f[2] += th > 120 ? 0.008 : -0.006;   // la pointe rentre
      T.mets(P, { haut: dehors, large, epais: 0.0075, pointe, racineL: 0.35, anneaux: 10, fonce: 0.72, bout: 1.18, os, ton, trait: 0.1 });
    };
    for (const c of [1, -1]) {
      for (let i = 0; i < 5; i++) meche1(c, i ? -0.05 : 0.0, 90 + i * 21, [-0.045, -0.06, -0.15, -0.178, -0.185][i], 0.008, { r: [0.09, 0.094, 0.099, 0.1, 0.1][i], ton: 0.8, large: 0.033, onde: 0.003, pointe: i > 1 ? 0.6 : 0.18 });   // dessous, dans l'ombre : larges, ils bouchent les jours entre les pointes
      for (const [zr, th, bas, h, o] of [[-0.075, 172, -0.175, 0.012, { r: 0.108 }], [-0.055, 150, -0.165, 0.014, { r: 0.112 }], [-0.03, 128, -0.125, 0.0155, { r: 0.114 }], [-0.005, 108, -0.06, 0.0165, { r: 0.112 }], [0.022, 92, -0.055, 0.0165, { r: 0.108, large: 0.025 }], [0.046, 76, -0.15, 0.0145, { r: 0.1, avant: 0.05, large: 0.02, ton: 1.08 }]]) meche1(c, zr, th, bas + 0.014 * rnd(), h, o);
      // deux mèches en rideau partent de la raie et couvrent le coin du front : le visage n'est plus découpé au carré
      for (const [k, ph, z, w, bas] of [[0, 57, 0.07, 0.0185, 0.045], [1, 48, 0.058, 0.021, 0.02]]) T.mets([racineRaie(raie + c * 0.002, z, 0.002), racine(c * 13 + 4, ph - 8, 0.0085), racine(c * 32, ph, 0.0125), racine(c * 51, ph + 9, 0.0135), racine(c * 66, ph + 22, 0.0145), [c * (0.093 + 0.004 * k), 0.085, 0.022 - 0.012 * k], [c * (0.095 + 0.004 * k), bas, 0.012 - 0.012 * k]], { large: w, epais: 0.0065, anneaux: 8, pointe: 0.2, racineL: 0.4, ton: 1.04, fonce: 0.78, bout: 1.05, trait: 0.25, os });
      // mèche fine échappée, qui encadre la joue
      T.mets([racineRaie(raie + c * 0.004, 0.06, 0.002), racine(c * 30 + 6, 46, 0.012), racine(c * 58, 68, 0.012), [c * 0.084, 0.105, 0.036], [c * 0.0815, 0.07, 0.045], [c * 0.076, 0.035, 0.05], [c * 0.079, 0.006, 0.048]], { large: 0.0105, epais: 0.005, anneaux: 8, pointe: 0.06, racineL: 0.4, ton: 1.1, trait: 0.25, os });
    }
    return T.fini('cheveux', ['head', 'meches', 'meches2']);
  },
  /** Raie au milieu, deux tresses qui passent devant les épaules. */
  tresses() {
    const G = versPole([0.074, 0.074, -0.034]), D = versPole([-0.074, 0.074, -0.034]);
    seme(33); const T = new Tresseur().ajoute(calotteDe('dense'), 1.0, [[0, 1]], (x, y, z) => (x > 0 ? G : D)(x, y, z));
    for (const c of [1, -1]) {
      const but = [c * 0.074, 0.074, -0.034], vers = (p) => unite(add(but, p, -1));
      for (const [ph, h, n, a0, a1] of [[88, 0.009, 4, 76, 172], [62, 0.0108, 6, 34, 176], [32, 0.0125, 5, 20, 172]]) for (let i = 0; i < n; i++) {
        const p = racine(c * (a0 + (i / (n - 1)) * (a1 - a0)), ph, 0.001), L = hypot(...add(but, p, -1)) * 1.16; if (p[0] * c < 0.003) p[0] = c * 0.003;
        T.mets(chemin(p, (q, t) => { const v = vers(q); return [v[0] + c * 0.45 * (1 - t), v[1] - 0.15, v[2]]; }, L, (t) => h * (0.35 + 0.75 * sin(min(1, t * 1.1) * 2.5)) + 0.002, 7), { large: 0.018, epais: 0.005, pointe: 0.45, racineL: 0.5, anneaux: 5, fonce: 0.82, trait: 0.15 });
      }
      // tresse à trois brins
      const axe = courbe([[c * 0.0745, 0.082, -0.03], [c * 0.0845, 0.045, -0.018], [c * 0.0885, 0.0, 0.004], [c * 0.0875, -0.05, 0.034], [c * 0.0835, -0.105, 0.062], [c * 0.0785, -0.165, 0.078], [c * 0.075, -0.215, 0.082]], 8), N = axe.length, o1 = c > 0 ? 1 : 2;
      const os = (x, y) => { const a = doux(y, 0.055, -0.03); return [[0, 1 - a], [o1, a]]; };
      for (let b = 0; b < 3; b++) {
        const P = []; for (let i = 0; i < 17; i++) { const t = i / 16, q = axe[min(N - 1, Math.round(t * (N - 1)))], f = t * 5.2 * PI + (b * 2 * PI) / 3, r = 0.0104 * (1 - 0.32 * t); P.push([q[0] + sin(f) * r, q[1], q[2] + sin(2 * f) * r * 0.55]); }
        T.mets(P, { large: 0.0102, epais: 0.0094, anneaux: 12, haut: [c * 0.25, 0.1, 1], profil: P.map((_, i) => (1 - 0.35 * (i / 16)) * (i === 16 ? 0.7 : 1)), os, trait: 0.5, fonce: 0.55, bout: 1.05 });
      }
      const f = axe[N - 1];
      T.mets([[f[0] - 0.011, f[1] + 0.003, f[2]], [f[0], f[1] + 0.004, f[2] + 0.011], [f[0] + 0.011, f[1] + 0.003, f[2]], [f[0], f[1] + 0.002, f[2] - 0.011], [f[0] - 0.011, f[1] + 0.003, f[2]]], { large: 0.006, epais: 0.003, pointe: 1, racineL: 1, haut: (x, y, z) => [x - f[0], 0, z - f[2]], ton: 0.34, os, bout: 1 });
      for (let k = 0; k < 3; k++) T.mets([[f[0], f[1], f[2]], [f[0] + (k - 1) * 0.006, f[1] - 0.02, f[2] + 0.003], [f[0] + (k - 1) * 0.005, f[1] - 0.045, f[2]]], { large: 0.008, epais: 0.006, anneaux: 3, haut: [0, 0, 1], os });
    }
    return T.fini('cheveux', ['head', 'tresseL', 'tresseR']);
  },
  /** Crépus, coupés court : une masse dense et bouclée. */
  crepus() {
    const T = new Tresseur().ajoute(calotteDe('crepus'), 1.0);
    return T.fini('cheveux');
  },
  /** Rasés de près : une ombre sur le crâne. */
  rase() { return { ...new Tresseur().ajoute(calotteDe('rase'), 0.95).fini('cheveux'), zones: ['ras'] }; },
};
export const NOMS_COIFFURES = Object.keys(COIFFURES);

const memo = {};
/** Calottes sculptées (lentes) : passées par la banque quand elle les a. */
let fournir = null;
export const brancheCalottes = (fn) => { fournir = fn; };
export const CALOTTES = {
  courts: () => fabriquer({
    nom: 'courts', champ: habit(crane, { region: cuirChevelu, epaisseur: (x, y, z) => 0.0008 + 0.0065 * doux(cuirChevelu.d(x, y, z), 0, -0.014) * (0.55 + 0.45 * doux(y, 0.12, 0.2)), plis: (x, y, z) => (touffes(x, y, z)[0] - 0.003) * doux(cuirChevelu.d(x, y, z), 0.001, -0.012), bord: 0.0007, pente: 0.8 }), maille: 0.0027, triangles: 860, finesse: 0.0012, ao: false, nomZone: 'cheveux',
    contour: ({ x, y, z }) => doux(cuirChevelu.d(x, y, z), -0.004, -0.02), couleur: ({ x, y, z }) => { const g = 0.72 + 0.28 * touffes(x, y, z)[1]; return [g, g, g]; }, poids: { seul: 'head' }, caches: [crane],
  }),
  dense: () => calotte(0.0062, 420),
  rase: () => calotte(0.0022, 420),
  crepus: () => {
    const b = (x, y, z) => { const q = 105, n = bruit(x * q, y * q, z * q), m = bruit(x * q * 2.1 + 5, y * q * 2.1, z * q * 2.1); return 0.0042 * n + 0.0024 * m; };
    return fabriquer({
      nom: 'crepus', champ: habit(crane, { region: cuirChevelu, epaisseur: (x, y, z) => 0.0015 + 0.0225 * doux(cuirChevelu.d(x, y, z), 0.002, -0.03) + 0.006 * doux(y, 0.17, 0.24), bord: 0.001, plis: b, pente: 1.2 }), maille: 0.0034, triangles: 1600,
      ao: crane.gonfle(0.004), portee: 0.02, nomZone: 'cheveux', couleur: ({ x, y, z }) => { const g = 0.72 + 0.42 * doux(b(x, y, z), -0.004, 0.0045); return [g, g, g]; }, poids: { seul: 'head' }, caches: [crane], finesse: 0.0018,
    });
  },
};
const calotteDe = (n) => (memo[n] ??= fournir ? fournir(n) : CALOTTES[n]());

const faites = {};
/** Coiffure placée sur la tête d'un genre. */
export function coiffure(nom, g) {
  const p = (faites[nom] ??= COIFFURES[nom]()), M = MESURES[g], pos = Float32Array.from(p.pos);
  for (let i = 0; i < pos.length; i += 3) { pos[i] *= M.tete; pos[i + 1] = pos[i + 1] * M.tete + M.yTete; pos[i + 2] = pos[i + 2] * M.tete + M.zTete; }
  return { ...p, pos };
}

// ───────── Barbes : une masse mince posée sur le visage (sculptée), puis des mèches qui suivent la joue, la moustache et le menton ─────────
export function pieceBarbe(g, nom, genre) {
  const v = reglages(g, nom), f = visage(g, nom, false), B = v.bouche, longue = genre === 'longue', ep = longue ? 0.0085 : 0.0062, S = MESURES[g];
  const region = champ((x, y, z) => {
    const ax = abs(x), joue = 0.0665 + 0.62 * max(0, ax - 0.034) + 1.5 * max(0, ax - 0.054) + 1.6 * max(0, ax - 0.063) - 0.01 * Math.exp(-(((ax - 0.04) / 0.012) ** 2));   // bord haut, creusé sur la joue
    const mous = max(abs(y - (B.y + 0.0135 - 0.12 * ax)) - 0.0062 - 0.0015 * doux(ax, 0.002, 0.012), ax - 0.031, 0.07 - z);
    const bouche = (1 - hypot(ax / (B.l + 0.0012), (y - B.y + 0.0015) / 0.0098)) * 0.0095;
    const bas = max(y - joue, z - 0.027 - 1.15 * max(0, 0.1 - y), bouche, 0.011 - z - 0.3 * max(0, y - 0.05), -0.004 - y + 0.55 * (0.05 - z));
    return min(mous, bas) * 0.75;
  });
  const mel = (x, y, z) => 0.0013 * bruit(x * 150, y * 45, z * 150) + 0.0005 * bruit(x * 330, y * 120, z * 330);
  const formes = longue ? fondre(0.02, capsule([0, 0.018, 0.066], [0, -0.032, 0.07], 0.031, 0.021), ellipsoide([0, 0.0, 0.056], [0.04, 0.026, 0.03])) : null;
  const R = formes ? champ((x, y, z) => min(region.d(x, y, z), y < 0.02 ? (hypot(x / 0.05, (z - 0.066) / 0.05) - 1) * 0.04 : 1)) : region;
  const mince = (y, z) => (0.16 + 0.84 * doux(z, 0.012, 0.066)) * (0.5 + 0.5 * doux(y, 0.075, 0.03)) * (1 + 0.55 * doux(z, 0.05, 0.08) * doux(y, 0.04, 0.02));   // presque rien devant l'oreille, plein au menton
  const barbe = habit(f, { region: R, epaisseur: (x, y, z) => 0.0004 + ep * doux(region.d(x, y, z), 0.0005, -0.014) * mince(y, z), forme: formes, fondu: 0.018, plis: mel, bord: 0.0005, pente: 0.9 }), loc = (x, y, z) => [x / S.tete, (y - S.yTete) / S.tete, (z - S.zTete) / S.tete];
  return fabriquer({
    nom: 'barbe', champ: surTete(g, barbe), maille: 0.0027, triangles: longue ? 330 : 520, ao: false, caches: [surTete(g, f)], marge: 0.0026, nomZone: 'poil', finesse: 0.0014, poids: { seul: 'head' },
    couleur: ({ x, y, z }) => { const q = loc(x, y, z), k = (0.62 + 0.38 * doux(region.d(...q), -0.002, -0.011)) * (0.86 + 90 * mel(...q)); return [k, k, k]; }, contour: ({ y }) => (y < S.yTete + 0.012 ? 0.5 : 0),
    zones: [{ nom: 'ras:bord', champ: champ((x, y, z) => { const q = loc(x, y, z); return -0.0036 - R.d(...q); }), couleur: () => [0.66, 0.66, 0.66] }],   // lisière : poils ras, la peau se devine
  });
}
const barbesFaites = {};
/** Les mèches de la barbe, posées au chargement (rapide). */
export function mechesBarbe(g, nom, genre) {
  const cle = `${g}/${nom}/${genre}`; if (barbesFaites[cle]) return barbesFaites[cle];
  const v = reglages(g, nom), f = visage(g, nom, false), B = v.bouche, longue = genre === 'longue', T = new Tresseur(), S = (x, y, z, h) => poser(f, [x, y, z], h), o = { haut: f, fonce: 0.7, bout: 1.12, trait: 0.12 };
  seme(17);
  for (const c of [1, -1]) {
    // moustache : deux mèches de chaque côté, de la gouttière vers les coins de la bouche
    const y0 = B.y + 0.0155, f1 = longue ? 0.017 : 0.005;
    T.mets([S(c * 0.0012, y0, 0.1, 0.0036), S(c * 0.0095, y0 - 0.0008, 0.098, 0.0062), S(c * 0.02, B.y + 0.0095, 0.09, 0.0062), S(c * (B.l + 0.004), B.y + 0.001, 0.08, 0.0046), S(c * (B.l + 0.0085), B.y - f1, 0.075, 0.0036)], { large: 0.0068, epais: 0.0042, pointe: 0.12, racineL: 0.55, anneaux: 5, ...o });
    T.mets([S(c * 0.0012, y0 - 0.004, 0.1, 0.003), S(c * 0.01, y0 - 0.0062, 0.098, 0.005), S(c * 0.019, B.y + 0.0055, 0.09, 0.0048), S(c * (B.l + 0.0015), B.y + 0.0005, 0.08, 0.003)], { large: 0.0052, epais: 0.0034, pointe: 0.12, racineL: 0.5, anneaux: 4, ...o });
  }
  if (longue) {   // menton : trois rangs qui se recouvrent, arrondis en bas, jamais en pointe de glaçon
    for (const [n, w, z0, y1, r] of [[3, 0.032, 0.052, -0.05, 0.0165], [4, 0.03, 0.074, -0.066, 0.0165], [3, 0.018, 0.086, -0.056, 0.015]]) for (let i = 0; i < n; i++) {
      const u = n > 1 ? (2 * i) / (n - 1) - 1 : 0, x = u * w, bas = y1 + 0.02 * u * u + ecart(0.006), e = ecart(0.003);
      T.mets([S(x, 0.034, z0 - 6 * x * x, 0.0005), S(x * 1.02, 0.008, z0, 0.0105), [x * 0.98 + e, -0.016, z0 - 0.002 - 5 * x * x], [x * 0.78 + e * 2, (bas - 0.016) / 2 - 0.004, z0 + 0.002 - 4 * x * x], [x * 0.5 + e * 2, bas, z0 - 0.004]], { large: r, epais: 0.0085, pointe: 0.22, racineL: 0.55, anneaux: 5, ...o, haut: [x * 6, 0.1, 1], trait: 0.35 });
    }
  }
  const p = T.fini('barbe'), M = MESURES[g]; p.zones = ['poil'];
  for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] *= M.tete; p.pos[i + 1] = p.pos[i + 1] * M.tete + M.yTete; p.pos[i + 2] = p.pos[i + 2] * M.tete + M.zTete; }
  return (barbesFaites[cle] = p);
}
export { ligneBouche, tube, union, garder, plan, BAS };
