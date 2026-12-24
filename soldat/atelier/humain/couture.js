// Outils de couture et d'armurerie communs aux tenues : régions du corps, jupes et capes (nappes), sangles, boucles, clous.
import { champ, fondre, garder, plan, boite, ellipsoide, poser, fabriquer, assembler, doux, habit, plaque } from '../../src/render/sculpt.js';
import { RAC, lerp, borne, v3, normale } from './outils.js';
import { poidsMain } from './mains.js';
import { tete, cleDe } from './forge.js';

/** Hauteurs utiles d'un corps. */
export function reperes(c) {
  const M = c.M, H = c.genre === 'homme';
  return { H, yE: M.epaule[1], xE: M.epaule[0], yC: H ? 1.03 : 1.008, yT: H ? 1.09 : 1.065, yH: M.hanche[1], yG: M.genou[1], yP: M.cheville[1], yCou: M.neck[1], L: M.bras + M.avant, T: M.bras, F: M.avant, yOurlet: H ? 0.73 : 0.715 };
}

// ───────── Régions (distances signées, symétriques) ─────────
const bras = (M) => (x, y) => [((x - M.epaule[0]) - (y - M.epaule[1])) * RAC, ((x - M.epaule[0]) + (y - M.epaule[1])) * RAC];   // [le long du bras, vers l'extérieur]
/** Le tronc sans les bras (la frontière passe par l'aisselle). */
export const cote = (M, marge = 0) => (x, y) => (Math.abs(x) + 0.35 * (y - (M.epaule[1] - 0.115)) - (M.epaule[0] - 0.008) - marge) * 0.944;
/** Tronc de yBas à l'encolure, avec manche jusqu'à t = manche (0 : emmanchure, null : sans rien sur l'épaule). */
export function haut(M, { bas, manche = 0.05, col = 0.075, vCol = 0, large = 2.2, dos = 0.01, marge = 0.02 }) {
  const B = bras(M), C = cote(M, marge), yc = M.neck[1], zc = M.neck[2];
  return champ((x, y, z) => {
    const ax = Math.abs(x), [t, u] = B(ax, y);
    let r = Math.max(manche === null ? C(ax, y) : Math.min(C(ax, y), Math.max(t - manche, -t - 0.13, Math.abs(u) - 0.16)), bas - y);
    // encolure ronde, plus basse devant ; vCol : décolleté en V de cette profondeur
    const trou = Math.max(Math.hypot(ax, (z - zc) * 0.92) - col - 0.5 * Math.max(0, y - yc), yc + (z > zc ? -0.35 * (z - zc) : dos) - y);
    r = Math.max(r, -trou);
    if (vCol) r = Math.max(r, -Math.max((yc - vCol + ax * large - y) / Math.hypot(1, large), -z));
    return r;
  });
}
/** Manchon du bras entre t0 et t1 (depuis l'épaule). */
export const manchon = (M, t0, t1) => { const B = bras(M); return champ((x, y) => { const [t, u] = B(Math.abs(x), y); return Math.max(t0 - t, t - t1, Math.abs(u) - 0.13); }); };
/** Tranche horizontale des jambes. */
export const tranche = (y0, y1) => champ((x, y) => Math.max(y0 - y, y - y1, Math.abs(x) - 0.32));   // les mains, au même niveau au repos, n'en sont pas
/** Une jambe seulement (côté gauche si k = 1), utile pour une pièce asymétrique. */
export const unCote = (k) => plan([-k, 0, 0], 0);

/**
 * Quelques grands plis de tension autour d'un membre (coude, poignet, genou, cheville) : chaque pli est penché, ne fait pas
 * tout le tour, et n'a pas la même force que son voisin. plis : [distance depuis a, penché, côté en degrés (0 devant), force, largeur].
 */
export function plisMembre(a, b, plis, rayon = 0.13) {
  const L = v3.long(v3.moins(b, a)), n = v3.unite(v3.moins(b, a)), s = v3.unite(v3.croix(n, [0, 0, 1])), r = v3.croix(s, n);   // r : vers l'avant
  return (x, y, z) => {
    const q = [Math.abs(x) - a[0], y - a[1], z - a[2]], h = v3.scal(q, n); if (h < -0.06 || h > L + 0.06) return 0;
    const u = v3.scal(q, s), v = v3.scal(q, r); if (u * u + v * v > rayon * rayon) return 0;
    const g = Math.atan2(u, v); let e = 0;
    for (const [h0, pente, cote, force, large = 0.013] of plis) { const c = Math.cos(g - (cote * Math.PI) / 180), k = (h - h0 - pente * (1 - c) * 0.03) / large; e += force * (Math.exp(-k * k) - 0.45 * Math.exp(-((k + 1.7) ** 2))) * (0.12 + 0.88 * borne(0.5 + 0.6 * c) ** 1.5); }
    return e;
  };
}

// ───────── Nappes : jupes, capes, pans ─────────
/** Surface à deux faces suivant f(u, v) → [x, y, z] ; la face extérieure est celle dont la normale s'éloigne de « dedans ». envers : première rangée où la face intérieure existe. */
export function nappe(f, nu, nv, { epais = 0.008, ferme = false, dedans = [0, 0], envers = 0, zones = null, dehors = null, simple = false } = {}) {
  // nu, nv : nombre de cases, ou liste des positions (de 0 à 1) quand on veut des colonnes et des rangées à des endroits précis
  const Us = Array.isArray(nu) ? nu : Array.from({ length: ferme ? nu : nu + 1 }, (_, i) => i / nu), Vs = Array.isArray(nv) ? nv : Array.from({ length: nv + 1 }, (_, i) => i / nv);
  nu = ferme ? Us.length : Us.length - 1; nv = Vs.length - 1;
  const pos = [], nor = [], tri = [], zone = [], C = Us.length, h = 0.004, g = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < C; i++) {
    const u = Us[i], v = Vs[j], p = f(u, v), a = f(ferme ? u + h : Math.min(u + h, 1), v), b = f(ferme ? u - h : Math.max(u - h, 0), v), c = f(u, Math.min(v + h, 1)), d = f(u, Math.max(v - h, 0));
    let n = v3.unite(v3.croix(v3.moins(a, b), v3.moins(c, d)));
    const D = dehors ? dehors(p, u, v) : [p[0] - dedans[0], 0, p[2] - dedans[1]];
    if (v3.scal(n, D) < 0) n = n.map((q) => -q);
    g.push([p, n]);
  }
  if (simple) epais = 0;
  for (const s of [1, -1]) for (const [p, n] of g) { pos.push(...v3.plus(p, n, (s * epais) / 2)); nor.push(...n.map((q) => q * s)); }
  const N = g.length, id = (i, j, s) => s * N + j * C + (i % C);
  const t3 = (a, b, c, z) => { // sens donné par la normale voulue
    const P = (i) => pos.slice(i * 3, i * 3 + 3), n = v3.croix(v3.moins(P(b), P(a)), v3.moins(P(c), P(a))), m = [0, 1, 2].map((k) => nor[a * 3 + k] + nor[b * 3 + k] + nor[c * 3 + k]);
    if (v3.scal(n, m) < 0) tri.push(a, c, b); else tri.push(a, b, c); zone.push(z);
  };
  for (const s of simple ? [0] : [0, 1]) for (let j = s ? envers : 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const z = s ? 1 : zones ? zones(i, j, nu, nv) : 0;
    const a = id(i, j, s), b = id(i + 1, j, s), c = id(i, j + 1, s), d = id(i + 1, j + 1, s);
    if ((i + j) % 2) { t3(a, b, c, z); t3(b, d, c, z); } else { t3(a, b, d, z); t3(a, d, c, z); }
  }
  // tranches : bord haut, bord bas, côtés
  const bord = (a, b, a2, b2, sens, z = 0) => { // a,b dehors ; a2,b2 dedans ; sens : point vers lequel le bord regarde
    const P = (i) => pos.slice(i * 3, i * 3 + 3), n = v3.croix(v3.moins(P(b), P(a)), v3.moins(P(a2), P(a))), ok = v3.scal(n, sens) > 0;
    if (ok) tri.push(a, b, a2, b, b2, a2); else tri.push(a, a2, b, b, a2, b2); zone.push(z, z);
  };
  const dir = (j0, j1, i) => v3.moins(g[j0 * C + (i % C)][0], g[j1 * C + (i % C)][0]);
  if (!simple) for (let i = 0; i < nu; i++) { bord(id(i, nv, 0), id(i + 1, nv, 0), id(i, nv, 1), id(i + 1, nv, 1), dir(nv, nv - 1, i), zones ? zones(i, nv - 1, nu, nv) : 0); if (!envers) bord(id(i, 0, 0), id(i + 1, 0, 0), id(i, 0, 1), id(i + 1, 0, 1), dir(0, 1, i)); }
  if (!ferme && !simple) for (let j = 0; j < nv; j++) { bord(id(0, j, 0), id(0, j + 1, 0), id(0, j, 1), id(0, j + 1, 1), v3.moins(g[j * C][0], g[j * C + 1][0]), zones ? zones(0, j, nu, nv) : 0); bord(id(nu, j, 0), id(nu, j + 1, 0), id(nu, j, 1), id(nu, j + 1, 1), v3.moins(g[j * C + nu][0], g[j * C + nu - 1][0]), zones ? zones(nu - 1, j, nu, nv) : 0); }
  // on ne garde que les sommets utiles
  const neuf = new Map(), P2 = [], N2 = [], T2 = tri.map((v) => { if (!neuf.has(v)) { neuf.set(v, neuf.size); P2.push(...pos.slice(v * 3, v * 3 + 3)); N2.push(...nor.slice(v * 3, v * 3 + 3)); } return neuf.get(v); });
  return { pos: Float32Array.from(P2), nor: Float32Array.from(N2), tri: Uint32Array.from(T2), zone: Uint8Array.from(zone) };
}
/** Onde aux crêtes rondes et aux creux étroits, de −1 à 1. */
export const crete = (a) => 2 * Math.abs(Math.sin(a / 2)) ** 0.75 - 1;
/** Rayon du corps dans la direction a (0 devant, π/2 sa gauche) à la hauteur y, autour de l'axe (0, zc). */
export function rayon(volume, a, y, zc = 0) {
  const s = Math.sin(a), c = Math.cos(a);
  let r = 0.42;
  for (let i = 0; i < 60; i++) { const d = volume.d(s * r, y, zc + c * r); if (d < 2e-4) break; r -= d * 0.8; if (r < 0.02) break; }
  return r;
}
/**
 * Jupe ou pan de jupe : part de la ceinture (yH) en suivant le corps, puis s'évase jusqu'à yB.
 * a0, a1 : angles en degrés ; ep : écart en haut ; large : écart ajouté en bas (nombre ou [devant, côté, derrière]).
 */
export function jupe(corps, { yH, yB, a0 = -180, a1 = 180, ep = 0.014, large = 0.05, plis = 9, force = 0.012, phase = 0, forme = 0.75, ourlet = () => 0 }) {
  const R = Math.PI / 180, L = Array.isArray(large) ? large : [large, large, large], N = 72, H = 9, tab = [];
  // rayon du corps à chaque hauteur ; en descendant, le tissu ne rentre jamais : il reste à l'aplomb du plus large
  for (let h = 0; h <= H; h++) tab.push(Array.from({ length: N }, (_, i) => { const r = rayon(corps, (i / N) * 2 * Math.PI - Math.PI, lerp(yH, yB, h / H)) + ep; return h ? Math.max(tab[h - 1][i] - 0.002, r) : r; }));
  const lire = (v, a) => { const q = ((a + Math.PI) / (2 * Math.PI)) * N, i = Math.floor(q), f = q - i, h = Math.min(Math.floor(v * H), H - 1), g = v * H - h, t = (l) => lerp(l[((i % N) + N) % N], l[(((i + 1) % N) + N) % N], f); return lerp(t(tab[h]), t(tab[h + 1]), g); };
  const pli = (a) => crete(plis * a + phase + 0.9 * Math.sin(a * 2 + 1 + phase)) * (0.72 + 0.28 * Math.sin(a * 3 + phase * 2));
  const f = (u, v) => {
    const a = lerp(a0, a1, u) * R, s = Math.sin(a), c = Math.cos(a), e = c > 0 ? lerp(L[1], L[0], c * c) : lerp(L[1], L[2], c * c);
    const y = lerp(yH, yB + ourlet(a / R), v), r = lire(v, a) + e * v ** (1 / forme) + force * doux(v, 0.05, 1) * pli(a);
    return [s * r, y, c * r];
  };
  f.pli = (x, z) => pli(Math.atan2(x, z));
  f.colonnes = (q = [0, 0.24, 0.5, 0.76]) => calees((a) => plis * a + phase + 0.9 * Math.sin(a * 2 + 1 + phase), a0 * R, a1 * R, q, a1 - a0 > 359.9);
  return f;
}
/** Colonnes calées sur les plis : la phase vaut un tour par pli ; q : où couper chaque pli (0 : le creux, 0,5 : la crête). */
export function calees(phase, a0, a1, q, ferme = false) {
  const l = [], T = 2 * Math.PI, n0 = Math.floor(phase(a0) / T) - 1, n1 = Math.ceil(phase(a1) / T) + 1;
  for (let k = n0; k <= n1; k++) for (const d of q) { const but = (k + d) * T; let lo = a0, hi = a1; if (phase(lo) > but || phase(hi) <= but) continue; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (phase(m) < but) lo = m; else hi = m; } l.push((lo - a0) / (a1 - a0)); }
  if (ferme) return l;
  const e = 0.35 / l.length; return [0, ...l.filter((u) => u > e && u < 1 - e), 1];
}

// ───────── Petites pièces ─────────
/** Tourne un volume dessiné face à +z pour qu'il regarde vers n, et le pose en q. */
export function orienter(v, q, n) {
  const yaw = (Math.atan2(n[0], n[2]) * 180) / Math.PI, pitch = (-Math.asin(borne(n[1], -1, 1)) * 180) / Math.PI;
  return v.tourne(pitch, 0, 0, [0, 0, 0]).tourne(0, yaw, 0, [0, 0, 0]).bouge(...q);
}
/** Clou à tête ronde posé sur un volume. */
export const clou = (sur, p, r = 0.007) => { const q = poser(sur, p, 0); return orienter(ellipsoide([0, 0, 0], [r, r, r * 0.65]), q, normale(sur, q)); };
/** Sangle qui suit la surface d'un volume : bande entre deux plans parallèles. n : normale du plan, h : sa position. */
export const sangle = (sur, n, h, large, epais, region = null) => {
  const u = v3.unite(n), b = champ((x, y, z) => Math.abs(x * u[0] + y * u[1] + z * u[2] - h) - large);
  return habit(sur, { region: region ? garder(0, b, region) : b, epaisseur: epais, bord: Math.min(epais * 0.5, 0.004) });
};
/** Sacoche de ceinture : corps arrondi, rabat et petit bouton. */
export function sacoche(sur, p, { l = 0.036, h = 0.042, e = 0.022 } = {}) {
  const q = poser(sur, p, e * 0.55), n = normale(sur, q), m = [n[0], 0, n[2]], L = Math.hypot(...m) || 1;
  return { corps: orienter(fondre(0.006, boite([0, -h * 0.35, 0], [l, h, e], 0.014), ellipsoide([0, -h * 0.75, 0.004], [l * 1.05, h * 0.62, e * 1.05])), q, m.map((v) => v / L)),
    rabat: orienter(habitRabat(l, h, e), q, m.map((v) => v / L)), bouton: (() => { const N = m.map((v) => v / L); return tete([q[0] + N[0] * e * 1.2, q[1] - h * 0.42, q[2] + N[2] * e * 1.2], N, 0.0095); })() };
}
const habitRabat = (l, h, e) => garder(0.002, fondre(0.006, boite([0, -h * 0.35, 0], [l, h, e], 0.014), ellipsoide([0, -h * 0.75, 0.004], [l * 1.05, h * 0.62, e * 1.05])).gonfle(0.0045), champ((x, y, z) => Math.max(0.27 * Math.abs(x) - 0.67 * h - y, -z - e * 0.2)));

/** Feuille de chêne simplifiée : contour autour de (0,0), haute de 2. */
const FEUILLE = (() => { const d = [[0.05, -1.25], [0.06, -0.82], [0.3, -0.78], [0.42, -0.6], [0.3, -0.42], [0.5, -0.3], [0.62, -0.06], [0.42, 0.06], [0.52, 0.28], [0.52, 0.5], [0.3, 0.52], [0.26, 0.78], [0, 1]]; return [...d, ...d.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; })();
export const feuille = (cx, cy, h, sens = 1) => { const p = plaque(FEUILLE.map(([x, y]) => [x * h * 0.92, y * h]), 10); return champ((x, y, z) => (z * sens > 0 ? p.d(x - cx, y - cy, 0) : 1)); };

/** Soleil à huit rayons courts, dessiné à plat en (cx, cy). */
export const soleil = (cx, cy, k = 1, sens = 1) => champ((x, y, z) => {
  if (z * sens < 0) return 1;
  const X = (x - cx) / k, Y = (y - cy) / k, R = Math.hypot(X, Y), p = Math.abs((((Math.atan2(X, Y) / (Math.PI / 4)) % 1) + 1.5) % 1 - 0.5) * 2;   // 1 entre deux rayons
  return Math.min(R - 0.033, Math.max((R - 0.05 - 0.055 * Math.max(0, 1 - p * 1.7)) * 0.5, 0.043 - R)) * k;
});


// ───────── Fabrication ─────────
/** Volume qui cache sûrement ce qui est dessous, s'il y en a un. */
export const couvrant = (p) => (p.couvre === false ? null : p.couvre || (p.champ && p.champ.couvre ? p.champ : null));
/** Parties d'une tenue → une seule pièce. autres : { nom: volumes } qui peuvent la cacher (masques). */
export function coudre(nom, parties, c, { masques = {}, budget = 0 } = {}) {
  const total = parties.reduce((s, p) => s + (p.triangles || 0), 0), echelle = budget && total > budget ? budget / total : 1;
  parties = parties.map((p) => ({ ...p, triangles: p.triangles && Math.round((p.triangles * echelle) / 2) * 2 }));
  const l = parties.map(({ seul, lisse = 0.012, cape, main, couvre, os, caches, jupe: J, champ: V, ...o }) => {
    const p = fabriquer({ nom, ...o, ...(V && { champ: V }), ...(caches && { caches: caches.flat() }), masques: cape ? {} : masques, marge: 0.02, poids: os || cape ? { seul: 'chest' } : seul ? { seul: [seul].flat()[0] } : { de: c.ref, lisse } });
    const n = p.pos.length / 3;
    if (Array.isArray(seul)) { p.os = seul; for (let i = 0; i < n; i++) p.si[i * 4] = p.pos[i * 3] > 0 ? 0 : 1; }
    if (os === 'genou') { p.os = ['thighL', 'shinL', 'thighR', 'shinR']; for (let i = 0; i < n; i++) { const q = p.pos[i * 3] > 0 ? 0 : 2; p.si[i * 4] = q; p.si[i * 4 + 1] = q + 1; p.sw[i * 4] = 0.55; p.sw[i * 4 + 1] = 0.45; } }
    if (main) poidsMain(p, main);
    if (cape) poidsCape(p, c.M, cape.origine);
    if (J) poidsJupe(p, c);
    return p;
  });
  return joindre(nom, l);
}
export function joindre(nom, l) {
  const p = l.length === 1 ? l[0] : assembler(l, nom), noms = new Set(l.flatMap((q) => Object.keys(q.masques || {})));
  if (l.length > 1 && noms.size) {
    p.masques = {};
    for (const n of noms) { const m = new Uint8Array(p.tri.length / 3); let o = 0; for (const q of l) { const t = q.tri.length / 3; if (q.masques && q.masques[n]) m.set(q.masques[n], o); o += t; } if (m.some((v) => v)) p.masques[n] = m; }
  }
  p.nom = nom; p.stats = { brut: l.reduce((s, q) => s + (q.stats ? q.stats.brut : 0), 0), triangles: p.tri.length / 3 };
  return p;
}
/** Poids d'une jupe : elle suit les hanches, et de plus en plus les cuisses vers le bas ; au milieu, moitié l'une moitié l'autre (elle ne se fend pas). */
function poidsJupe(p, c) {
  const r = reperes(c), n = p.pos.length / 3; p.os = ['hips', 'thighL', 'thighR']; p.si = new Uint8Array(n * 4); p.sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const g = doux(p.pos[i * 3], -0.1, 0.1), t = 0.78 * doux(p.pos[i * 3 + 1], r.yC - 0.03, r.yOurlet + 0.06); p.si.set([0, 1, 2, 0], i * 4); p.sw.set([1 - t, t * g, t * (1 - g), 0], i * 4); }
  return p;
}
/** Poids d'une cape : trois colonnes de quatre os. */
export function poidsCape(p, M, origine = null) {
  p.os = ['chest', ...['L', 'C', 'R'].flatMap((n) => [0, 1, 2, 3].map((j) => `cape${n}${j}`))]; const n = p.pos.length / 3; p.si = new Uint8Array(n * 4); p.sw = new Float32Array(n * 4);
  const poids = ([x, y], k, w) => {
    const h = borne((M.epaule[1] + 0.02 - y) / 0.2, 0, 3.999), larg = 0.13 + 0.035 * h, q = borne(1 - x / larg, 0, 2), c0 = Math.min(Math.floor(q), 1), cf = q - c0, j = Math.min(Math.floor(h), 3), libre = doux(y, M.epaule[1] - 0.02, M.epaule[1] - 0.14);
    const add = (b, v) => { if (v > 0) w[b] = (w[b] || 0) + v * k; };
    add(0, 1 - libre); for (const [c, a] of [[c0, 1 - cf], [c0 + 1, cf]]) add(1 + c * 4 + j, libre * a);
    return w;
  };
  for (let i = 0; i < n; i++) {
    const P = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], w = {}, o = origine && origine.get(cleDe(...P));
    // un emblème suit exactement le triangle de cape sur lequel il est cousu
    if (o) for (const [s, k] of o) poids(s, Math.max(k, 0), w); else poids(P, 1, w);
    const e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((t, x) => t + x[1], 0);
    e.forEach(([k, v], q2) => { p.si[i * 4 + q2] = +k; p.sw[i * 4 + q2] = v / s; });
  }
  return p;
}
