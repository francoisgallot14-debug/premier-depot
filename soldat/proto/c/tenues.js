// Les habits : un morceau par emplacement (tête, cou, épaules, dos, torse, mains, taille, jambes, pieds, arme, bouclier), quatre tenues.
// Les morceaux qui existent des deux côtés (épaules, mains, pieds, jambes nues) sont sculptés à gauche et reflétés ensuite (perso.js).
import {
  ellipsoide, capsule, cylindre, boule, boite, tore, tube, plan, champ, union, fondre, creuser, garder, miroir, habit, plisAnneaux, poser,
  fabriquer, doux, mele, bruit, pres, versRgb,
} from '../../src/render/sculpt.js';
import { MESURES, ANGLE_BRAS, duBras, tourneZ } from './mesures.js';
import { corps, surEpaule, paume, pied } from './corps.js';
import { Bati, unite, courbe } from './outils.js';
import { surTete, crane } from './tete.js';

const { sin, cos, PI, hypot, atan2, max, min, abs, exp } = Math;

// ───────── Couleurs : teintures d'époque, un peu passées ─────────
export const T = {
  lin: 0xaea594, linSombre: 0x7d7364, ecru: 0x9a8f7c, laineBrune: 0x5f4f42, laineSombre: 0x3b322c, ocre: 0x856c45, garance: 0x743832, garanceSombre: 0x46201f,
  guede: 0x384a5a, guedeSombre: 0x212c38, mousse: 0x50553f, mousseSombre: 0x33372c, gris: 0x67655f, cuir: 0x59432f, cuirSombre: 0x36281f, cuirClair: 0x7b624a, cuirNoir: 0x2b231e,
  acier: 0x7d858b, acierSombre: 0x474e55, mailles: 0x737a80, laiton: 0x927841, bois: 0x6f5742, boisSombre: 0x483728, corde: 0x8e7f61, creme: 0xb5a88e,
};
const nuance = (c, k) => versRgb(c).map((v) => Math.min(1, v * k));

// ───────── Repères communs ─────────
/** Hauteurs utiles d'un genre (mètres). */
export function Y(g) {
  const M = MESURES[g], k = M.taille / 1.8;
  return { k, r: g === 'homme' ? 1 : 0.84, cou: M.neck[1], epaule: M.epaule[1], poitrine: M.chest[1] + 0.09 * k, taille: M.spine[1] + 0.022 * k, hanche: M.hips[1], genou: M.genou[1], cheville: M.cheville[1], bras: M.bras, avant: M.avant };
}
/** Cylindre qui enferme le bras gauche entre deux longueurs (0 = épaule), et son reflet. */
const zoneBras = (g, a, b, r = 0.125) => miroir(cylindre(duBras(g, [0, -a, 0]), duBras(g, [0, -b, 0]), r, r, 0.004));
/** Jupe : cône ovale entre deux hauteurs ; haut et bas = [demi-largeur, demi-profondeur, z]. */
function cone(y0, y1, A, B, puissance = 1) {
  return champ((x, y, z) => {
    const t = max(0, min(1, (y0 - y) / (y0 - y1))) ** puissance, a = A[0] + (B[0] - A[0]) * t, b = A[1] + (B[1] - A[1]) * t, c = A[2] + (B[2] - A[2]) * t;
    const q = hypot(x / a, (z - c) / b);
    return max((q - 1) * min(a, b) * 0.96, y - y0, y1 - y);
  }, { boite: [-max(A[0], B[0]), y1, -max(A[1], B[1]) - 0.05, max(A[0], B[0]), y0, max(A[1], B[1]) + 0.05], pente: 1.25 });
}
/** Fronces à la ceinture et longs plis de la jupe : réguliers à peu près, jamais tout à fait. */
function plisJupe({ y0, bas, n = 11, force = 0.022, fronce = 0.005, graine = 0, haut = 0.09 }) {
  return (x, y, z) => {
    const a = atan2(x, z), d = 0.75 * sin(a * 2 + graine) + 0.5 * sin(a * 5 + graine * 2.3), v = max(0, y0 - y);
    const c = abs(cos(0.5 * (n * a + d * 1.8 + v * 1.6 * sin(a * 3 + graine)))) ** 0.8, f = 0.5 + 0.5 * cos(n * 2.1 * a + d * 2.5);
    return force * doux(y, y0 + 0.01, bas) * (c * 1.5 - 0.4) * (0.72 + 0.28 * sin(a * 3 + graine)) + fronce * (f - 0.45) * (y > y0 ? exp(-(((y - y0) / haut) ** 2)) : exp(-(((y - y0) / 0.07) ** 2)));
  };
}
/** Plis tendus qui rayonnent depuis l'aisselle, sur la poitrine et le dos. */
const plisAisselle = (g, force = 0.0035) => { const M = MESURES[g], X = M.epaule[0] - 0.012, yy = M.epaule[1] - 0.085; return (x, y, z) => { const ax = abs(x), dx = ax - X, dy = y - yy, r = hypot(dx, dy), a = atan2(dy, -dx); return ax > X + 0.05 ? 0 : force * exp(-(((r - 0.07) / 0.06) ** 2)) * cos(a * 6 + (z > 0 ? 0.4 : 1.7) + (x > 0 ? 0.5 : 0)); }; };
/** Plis souples le long d'un membre : cassés, inclinés, jamais en anneaux réguliers. L : longueur le long du membre, g : angle autour. */
function pliSouple(L, g, a, b, pas, force, graine) {
  if (L < a - pas || L > b + pas) return 0;
  const w = doux(L, a - pas, a + pas * 0.6) * doux(L, b + pas, b - pas * 0.6), ph = (PI * L) / pas + 1.15 * sin(g + graine) + 0.6 * sin(2 * g + graine * 2.1) + 0.5 * sin(L * 31 + g), c = abs(cos(ph)) ** 0.75;
  return force * w * (c * 1.5 - 1.05) * (0.3 + 0.7 * (0.5 + 0.5 * sin(g * 1.0 + L * 19 + graine * 1.7)));
}
/** Manches. du = [[début, fin, pas, force]…] en longueur de bras depuis l'épaule. */
function plisManche(g, du) {
  const E = MESURES[g].epaule;
  return (x, y, z) => {
    const u = abs(x) - E[0], v = y - E[1], px = (u + v) * 0.70711, L = (u - v) * 0.70711; if (L < 0.02 || hypot(px, z - E[2]) > 0.13) return 0;
    let s = 0; const a = atan2(px, z - E[2]); for (const [q, r, pas, force] of du) s += pliSouple(L, a, q, r, pas, force, x < 0 ? 2.3 : 0.4); return s;
  };
}
/** Jambes. du = [[haut, bas, pas, force]…] en hauteur. */
const plisJambe = (g, du) => (x, y, z) => { const a = atan2(abs(x) - MESURES[g].genou[0], z); let s = 0; for (const [q, r, pas, force] of du) s += pliSouple(-y, a, -q, -r, pas, force, x < 0 ? 1.9 : 0.2); return s; };
const encolure = (g, r, dy = 0, dz = 0) => capsule([0, Y(g).cou + 0.012 + dy, MESURES[g].neck[2] + 0.02 + dz], [0, Y(g).cou + 0.34, -0.02], r * Y(g).r, 0.3);
/** Couleur d'étoffe : plus sombre en bas et au fond des plis, un peu lavée sur les épaules. */
const etoffe = (c, sombre, yb, yh, sale = 0, plis = null) => ({ x, y, z, ao, ny }) => {
  let k = mele(sombre, c, 0.25 + 0.75 * doux(y, yb - 0.05, yb + (yh - yb) * 0.55)); k = mele(k, nuance(c, 1.35), 0.32 * doux(ny, 0.25, 0.9)); k = mele(sombre, k, doux(ao, 0.2, 0.85)); if (plis) { const q = plis(x, y, z); k = mele(k, nuance(sombre, 0.75), 0.72 * doux(q, 0.0, -0.0075)); k = mele(k, nuance(c, 1.5), 0.3 * doux(q, 0.001, 0.008)); }
  if (sale) k = mele(k, 0x4a3a28, sale * doux(y + 0.05 * bruit(x * 14, y * 14, z * 14), yb + 0.13, yb)); return k;
};
const cuirP = (c, sombre) => ({ ao, ny, x, y, z }) => mele(sombre, mele(c, nuance(c, 1.5), 0.3 * doux(ny, 0.1, 0.9) + 0.22 * max(0, bruit(x * 23, y * 23, z * 23))), doux(ao, 0.25, 0.9));

// ───────── Peau nue ─────────
const os3 = (c, d) => (i) => d[i];
/** Doigts directs : r = grossissement (gant), habille = { zone, coul }. */
function doigts(B, g, { e = 0, zone = 'peau', coul = () => 0xffffff, ecailles = false } = {}) {
  const M = MESURES[g], s = (M.taille / 1.8) * (g === 'homme' ? 1 : 0.95), P = -M.bras - M.avant, W = (p) => duBras(g, p), H = tourneZ([1, 0, 0], ANGLE_BRAS);
  [[0.0285, 0.07, 0.0092, -0.004], [0.0095, 0.079, 0.0095, 0], [-0.0095, 0.073, 0.0091, -0.001], [-0.0275, 0.057, 0.008, -0.007]].forEach(([z, l, r, dy]) => {
    r = r * s + e; const y0 = P - 0.09 * s - dy * s, pt = (t, x) => W([x * s, y0 - t * l * s, z * s * (1 + 0.1 * t)]);
    const q = [[-0.28, 0.002], [0, 0.0022], [0.34, 0.0005], [0.59, -0.0035], [0.85, -0.009], [1.0, -0.0125]].map(([t, x]) => pt(t, x)), ep = ecailles ? [1.05, 1.16, 0.96, 1.12, 1.04, 0.74] : [0.98, 1.04, 0.95, 0.98, 0.9, 0.68];
    const o = [[['handL', 1]], [['handL', 0.55], ['doigtsL', 0.45]], [['doigtsL', 1]], [['doigtsL', 0.45], ['phalangesL', 0.55]], [['phalangesL', 1]], [['phalangesL', 1]]];
    B.tube(q, ep.map((k) => [r * k, r * k]), { cotes: 5, haut: H, zone, coul: (i) => coul(i / 5), os: os3(0, o), bouts: [false, true], trait: 0.8 });
  });
  const t = [[-0.004, -0.022, 0.016], [-0.009, -0.05, 0.0385], [-0.013, -0.074, 0.0525], [-0.0165, -0.094, 0.0585], [-0.0185, -0.108, 0.06]].map(([x, y, z]) => W([x * s, P + y * s, z * s]));
  B.tube(t, [0.0125, 0.0122, 0.0108, 0.0105, 0.0076].map((r) => r * s + e), { cotes: 6, haut: H, zone, coul: (i) => coul(i / 4), os: (i) => (i < 1 ? [['handL', 0.7], ['pouceL', 0.3]] : [['pouceL', 1]]), bouts: [false, true], trait: 0.8 });
}
/** Assemble une pièce sculptée et des morceaux directs. */
export function joindre(nom, ...P) { P = P.filter(Boolean); return assemblerSimple(P, nom); }
function assemblerSimple(P, nom) {
  const os = [], zones = [], n = P.reduce((s, p) => s + p.pos.length / 3, 0), nt = P.reduce((s, p) => s + p.tri.length, 0), num = (l, x) => { let i = l.indexOf(x); if (i < 0) i = l.push(x) - 1; return i; };
  const r = { nom, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), lis: new Float32Array(n * 3), col: new Float32Array(n * 3), zone: new Uint8Array(n), si: new Uint8Array(n * 4), sw: new Float32Array(n * 4), tri: new Uint32Array(nt), os, zones };
  let v = 0, t = 0;
  for (const p of P) { const k = p.pos.length / 3, co = p.os.map((x) => num(os, x)), cz = p.zones.map((x) => num(zones, x)); for (const a of ['pos', 'nor', 'lis', 'col']) r[a].set(p[a], v * 3); r.sw.set(p.sw, v * 4); for (let i = 0; i < k * 4; i++) r.si[v * 4 + i] = p.sw[i] > 0 ? co[p.si[i]] : 0; for (let i = 0; i < k; i++) r.zone[v + i] = cz[p.zone[i]]; for (let i = 0; i < p.tri.length; i++) r.tri[t + i] = p.tri[i] + v; v += k; t += p.tri.length; }
  return r;
}
const poidsMain = (g, ref) => ({ de: ref, lisse: 0.006 });

export const PIECES = {};
const def = (cle, fn) => { PIECES[cle] = fn; };

def('peau/bras', (g, ref) => {
  const C = corps(g), y = Y(g), v = surEpaule(g, garder(0, champ(() => -1), plan([0, 1, 0], -y.bras + 0.075), plan([0, -1, 0], y.bras + y.avant + 0.1 * y.k)));
  const B = new Bati(); doigts(B, g, { coul: (t) => { const k = 0.8 + 0.2 * doux(t, 0, 0.25); return [k, k * (1 - 0.07 * t), k * (1 - 0.09 * t)]; } });
  return joindre('bras', fabriquer({ nom: 'bras', champ: garder(0.0, fondre(0.012, C.brasG, C.paumeG.fondu(0.012)), v), maille: 0.0045, triangles: 330, importance: pres([duBras(g, [0, -y.bras - y.avant - 0.07, 0])], 0.05, 2.4), ombre: 0.4, teinteOmbre: 0xa05a48, nomZone: 'peau', couleur: 0xffffff, poids: poidsMain(g, ref) }), B.piece('doigts'));
});
def('peau/jambe', (g, ref) => {
  const C = corps(g), y = Y(g);
  return fabriquer({ nom: 'jambe', champ: garder(0, fondre(0.03, C.jambeG, C.piedG), plan([0, 1, 0], y.genou + 0.06), plan([-1, 0, 0], -0.005)), maille: 0.0042, triangles: 700, importance: pres([[MESURES[g].cheville[0], 0.02, 0.13]], 0.05, 3), ombre: 0.5, teinteOmbre: 0xa05a48, nomZone: 'peau', couleur: 0xffffff, poids: { de: ref, lisse: 0.01 } });
});

// ───────── Linge : tunique courte et culotte de toile ─────────
function robe(g, { bas, manche, ep = 0.009, large = [0.215, 0.18], blouse = 0.013, n = 12, force = 0.012, col = 0.074, graine = 0, plis = null, ceint = true, poignet = 0.012, paroi = 0.012 }) {
  const C = corps(g), y = Y(g), h = g === 'homme', yb = bas * y.k, tw = h ? [0.142, 0.104, -0.002] : [0.114, 0.086, -0.002];
  const region = creuser(0.006, union(cylindre([0, yb, 0], [0, y.cou + 0.09, 0], 0.255 * y.k), zoneBras(g, -0.06, manche * (y.bras + y.avant), 0.13)), encolure(g, col));
  const jupe = cone(y.taille + 0.01, yb - 0.02, tw, [large[0] * (h ? 1 : 0.97), large[1] * (h ? 1 : 0.97), -0.008], 0.82), pj = plisJupe({ y0: y.taille, bas: yb, n, force, graine }), pa = plisAisselle(g), pm = plis || (() => 0);
  const Lm = manche * (y.bras + y.avant);
  const P = (x, yy, z) => (abs(x) < 0.25 * y.k || yy < y.taille ? pj(x, yy, z) + pa(x, yy, z) : 0) + pm(x, yy, z), r = habit(C.corps, {
    region, forme: jupe, fondu: 0.05, epaisseur: (x, yy, z) => { const v = yy - y.taille, d = ceint ? (h ? 1 : 0.62) * blouse * exp(-(((v - 0.05) / 0.045) ** 2)) - 0.004 * exp(-((v / 0.018) ** 2)) : 0.006; const t = (abs(x) - MESURES[g].epaule[0]) * 1.414; return ep + d + poignet * doux(t, Lm * 0.45, Lm * 0.85); },
    plis: P, ourlet: { large: 0.012, epais: 0.0028 }, bord: 0.0035, creux: 0.17, paroi, pente: 0.75,
  });
  r.pli = P; return r;
}
def('torse/linge', (g, ref) => {
  const y = Y(g), r = robe(g, { bas: 0.715, manche: 0.7, ep: 0.0062, blouse: 0.013, large: [0.212, 0.172], n: 10, force: 0.022, col: 0.07, graine: 1, poignet: 0.013, plis: plisManche(g, [[0.09, y.bras * 1.4, 0.06, 0.005]]) });
  const fente = poser(r, [0, y.cou - 0.05, 0.1]), v = creuser(0.003, r, tube([[0, y.cou + 0.02, fente[2] + 0.004], [0, y.cou - 0.055, fente[2] + 0.004], [0, y.cou - 0.105 * y.k, fente[2] + 0.015]], [0.0075, 0.0055, 0.001]));
  const p = fabriquer({ nom: 'torse', champ: v, maille: 0.0062, triangles: 2700, importance: surManches(g), ao: union(corps(g).corps, r), portee: 0.07, ombre: 0.62, teinteOmbre: 0x7a6656, nomZone: 'lin:tunique', couleur: etoffe(T.lin, T.linSombre, 0.7 * y.k, y.epaule, 0, r.pli), zones: [{ nom: 'lin:ourlet', champ: r.lisiere(0.011), couleur: nuance(T.lin, 1.12) }], caches: [corps(g).corps], poids: { de: ref, lisse: 0.028 } });
  const B = new Bati(), lacet = (a, b) => B.tube([a, a.map((q, i) => (q + b[i]) / 2 + (i === 2 ? 0.003 : 0)), b].map((q) => poser(r, q, 0.0035)), [0.0017, 0.0017, 0.0017], { cotes: 4, zone: 'cuir:lacet', coul: () => T.cuir, os: () => [['chest', 1]], trait: 0.3 });
  for (let i = 0; i < 3; i++) { const yy = y.cou - 0.022 - i * 0.022; for (const c of [1, -1]) lacet([-0.012 * c, yy, 0.09], [0.012 * c, yy - 0.018, 0.095]); }
  return joindre('torse', p, B.piece('lacet'));
});
/** Corde ou ceinture : une boucle aplatie autour de la taille, posée sur ce qu'on porte (volume dessus). */
function tourDeTaille(dessus, yy, { penche = 0, large = 0.012, epais = 0.006, n = 22, zone = 'cuir:ceinture', coul = () => T.cuir, haut = 0.001, cotes = 6, incl = 0 } = {}) {
  const B = new Bati(), P = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, x = sin(a) * 0.3, z = cos(a) * 0.25; let p = [x, yy + penche * cos(a) + incl * sin(a), z]; p = rayonVers(dessus, p, [0, p[1], 0]); P.push(p.map((q, k) => (k === 1 ? q : q + unite([sin(a), 0, cos(a)])[k] * (epais * 0.6 + haut)))); }
  B.tube(P, P.map(() => [large, epais]), { cotes, ferme: true, haut: (i, p) => unite([p[0], 0, p[2]]), zone, coul: (i, a) => (typeof coul === 'function' ? coul(i, a) : coul), os: () => null, depart: cotes === 4 ? 0.5 : 0 });
  return { B, P };
}
/** Avance de p vers c jusqu'à toucher la surface du volume. */
function rayonVers(v, p, c) { const u = unite(c.map((q, i) => q - p[i])); let t = 0; for (let i = 0; i < 60; i++) { const q = p.map((w, k) => w + u[k] * t), d = v.d(...q); if (d < 0.0004) return q; t += max(d * 0.8, 0.0004); } return p.map((w, k) => w + u[k] * t); }
def('taille/linge', (g, ref) => {
  const y = Y(g), r = robe(g, { bas: 0.715, manche: 0.7, ep: 0.0085, blouse: 0.015, large: [0.212, 0.172], n: 10, force: 0.022, col: 0.07, graine: 1 }), { B, P } = tourDeTaille(r, y.taille, { large: 0.0062, epais: 0.0062, zone: 'lin:corde', coul: (i) => nuance(T.corde, 0.8 + 0.35 * (i % 2)), haut: 0 });
  const p = P[1]; for (const [dx, l] of [[0.008, 0.16], [-0.012, 0.125]]) B.tube([p, [p[0] + dx, p[1] - 0.03, p[2] + 0.014], [p[0] + dx * 2.2, p[1] - l * 0.6, p[2] + 0.024], [p[0] + dx * 2.4, p[1] - l, p[2] + 0.03]], [0.0055, 0.0052, 0.005, 0.0075], { cotes: 5, zone: 'lin:corde', coul: () => T.corde, os: () => [['hips', 0.75], ['thighL', 0.25]] });
  B.tube([[p[0] - 0.012, p[1], p[2] + 0.004], [p[0], p[1] + 0.003, p[2] + 0.011], [p[0] + 0.012, p[1] - 0.002, p[2] + 0.004]], [0.007, 0.0095, 0.007], { cotes: 5, zone: 'lin:corde', coul: () => T.corde, os: () => null });
  B.suivre(ref); return B.piece('taille');
});
def('jambes/linge', (g, ref) => {
  const C = corps(g), y = Y(g), yb = y.genou - 0.035 * y.k, M = MESURES[g];
  const pb = plisJambe(g, [[y.genou + 0.2, y.genou + 0.01, 0.062, 0.0055]]), plisB = (x, yy, z) => pb(x, yy, z) + 0.0065 * (abs(cos(atan2(abs(x) - M.genou[0], z) * 4.5 + 1)) ** 0.8 - 0.65) * doux(yy, y.genou + 0.2, y.genou);
  const large = miroir(capsule([M.hanche[0] + 0.004, y.genou + 0.32 * y.k, 0], [M.genou[0] + 0.002, y.genou + 0.02, 0.004], 0.098 * y.k, 0.076 * y.k));
  const v = habit(fondre(0.03, C.jambe, C.torse), { region: garder(0, champ(() => -1), plan([0, 1, 0], 0.8 * y.k), plan([0, -1, 0], -yb)), epaisseur: (x, yy) => 0.008 + 0.004 * doux(yy, y.genou + 0.1, y.genou), forme: large, fondu: 0.04, plis: plisB, ourlet: { large: 0.016, epais: 0.003 }, bord: 0.004, creux: 0.05, paroi: 0.012, pente: 0.8 });
  return fabriquer({ nom: 'jambes', champ: v, maille: 0.0065, triangles: 1100, ao: v, ombre: 0.6, teinteOmbre: 0x7a6656, nomZone: 'lin:braies', couleur: etoffe(T.ecru, 0x6d5f4b, yb, 0.85 * y.k, 0, plisB), caches: [C.jambe], poids: { de: ref, lisse: 0.014 } });
});

// ───────── Départ : laine et cuir usés ─────────
def('torse/depart', (g, ref) => {
  const y = Y(g), O = { bas: 0.595, manche: 0.965, ep: 0.0105, blouse: 0.017, large: [0.232, 0.196], n: 10, force: 0.027, col: 0.078, graine: 2.2, poignet: 0.0035, plis: plisManche(g, [[0.09, y.bras * 1.25, 0.052, 0.0065], [y.bras * 1.3, y.bras * 1.8, 0.034, 0.0048]]) }, r = robe(g, O);
  const L = (y.bras + y.avant) * 0.965, poignetZ = zoneBras(g, L - 0.03, L + 0.05, 0.1), coude = duBras(g, [0.03, -y.bras - 0.01, -0.02]);
  const p = fabriquer({
    nom: 'torse', champ: r, maille: 0.0064, triangles: 2500, importance: surManches(g), ao: union(corps(g).corps, r), portee: 0.07, ombre: 0.62, nomZone: 'laine:cotte', couleur: etoffe(0x79664a, 0x41352a, 0.59 * y.k, y.epaule, 0.4, r.pli), caches: [corps(g).corps], poids: { de: ref, lisse: 0.028 },
    zones: [{ nom: 'laine:bande', champ: champ((x, yy) => max(yy - 0.63 * y.k, 0.612 * y.k - yy)), couleur: nuance(T.guede, 1.05) }, { nom: 'laine:poignet', champ: poignetZ, couleur: nuance(T.guede, 0.95) },
      { nom: 'cuir:piece', champ: champ((x, yy, z) => max(hypot(x - coude[0], yy - coude[1], z - coude[2]) - 0.056, z - 0.012)), couleur: T.cuir }, { nom: 'cuir:piece2', champ: champ((x, yy, z) => max(abs(x + 0.105 + 0.12 * (yy - 0.72)) - 0.036, abs(yy - 0.735 * y.k) - 0.043, -z)), couleur: nuance(T.gris, 0.7) }],
  });
  return p;
});
/** Chaperon rabattu : une pèlerine courte et sa capuche dans le dos. */
const memoChaperon = {}, chaperon = (g) => (memoChaperon[g] ??= (() => {
  const C = corps(g), y = Y(g), M = MESURES[g], sous = C.corps.gonfle(0.013), h = g === 'homme' ? 1 : 0.88;
  const bord = (x, z) => y.cou - 0.115 * h - 0.055 * doux(abs(x), 0.05, 0.02) * (z > 0 ? 1 : 1) + 0.03 * doux(abs(x), 0.09, 0.19) + 0.006 * cos(atan2(x, z) * 9);
  const region = garder(0, champ((x, yy, z) => (bord(x, z) - yy) * 0.8), champ((x, yy, z) => hypot(x, z * 1.05) - 0.232 * h));
  const col = tube(courbe([[0, y.cou + 0.002, 0.075 * h], [0.062 * h, y.cou + 0.022, 0.045], [0.088 * h, y.cou + 0.045, -0.03], [0.05 * h, y.cou + 0.052, -0.095], [0, y.cou + 0.046, -0.112], [-0.05 * h, y.cou + 0.052, -0.095], [-0.088 * h, y.cou + 0.045, -0.03], [-0.062 * h, y.cou + 0.022, 0.045]], 1, true), [0.02, 0.022, 0.025, 0.028, 0.03, 0.028, 0.025, 0.022], { ferme: true });
  const capuche = fondre(0.03, ellipsoide([0, y.cou - 0.002, -0.128], [0.088 * h, 0.062, 0.04], [18, 0, 0]), ellipsoide([0.004, y.cou - 0.062, -0.146], [0.058 * h, 0.066, 0.033], [6, 0, 4]), capsule([0.008, y.cou - 0.09, -0.15], [0.02, y.cou - 0.2, -0.15], 0.026, 0.012));
  const v = habit(sous, { region: union(creuser(0.006, region, encolure(g, 0.09, 0.02)), champ((x, yy, z) => min(col.d(x, yy, z), capuche.d(x, yy, z)) - 0.03)), epaisseur: 0.012, forme: fondre(0.02, col, capuche), fondu: 0.035, plis: (x, yy, z) => { const a = atan2(x, z + 0.02); return 0.0055 * cos(a * 8 + 1.4 * sin(a * 3)) * doux(yy, y.cou + 0.01, y.cou - 0.1) + 0.0045 * cos((yy - 0.5 * abs(x)) * 150 + 2 * sin(a * 2)) * doux(yy, y.cou - 0.05, y.cou + 0.02); }, ourlet: { large: 0.012, epais: 0.002 }, bord: 0.004, creux: 0.03, paroi: 0.013, pente: 0.9 });
  const w = creuser(0.012, v, capsule([0, y.cou - 0.06, M.neck[2] + 0.012], [0, y.cou + 0.2, M.neck[2] + 0.04], 0.056 * h, 0.075));
  return { w, sous, bord };
})());
def('cou/depart', (g, ref) => {
  const y = Y(g), C = corps(g), { w, sous, bord } = chaperon(g);
  return fabriquer({ nom: 'cou', champ: w, maille: 0.0062, triangles: 900, ao: union(w, C.corps), portee: 0.05, ombre: 0.7, nomZone: 'laine:chaperon', couleur: etoffe(T.guede, T.guedeSombre, y.cou - 0.2, y.cou + 0.08), zones: [{ nom: 'laine:lisere', champ: champ((x, yy, z) => max(yy - bord(x, z) - 0.015, z < -0.06 && abs(x) < 0.07 ? 0.01 : -1)), couleur: nuance(T.guedeSombre, 1.1) }], caches: [sous], poids: { de: ref, lisse: 0.03 } });
});
def('jambes/depart', (g, ref) => {
  const C = corps(g), y = Y(g), M = MESURES[g], yb = y.cheville - 0.01;
  const pc = plisJambe(g, [[y.genou + 0.15, y.genou - 0.06, 0.046, 0.006]]);
  const v = habit(fondre(0.03, C.jambe, C.torse, C.pied), { region: garder(0, champ(() => -1), plan([0, 1, 0], 0.7 * y.k), plan([0, -1, 0], -yb)), epaisseur: (x, yy) => 0.007 + 0.005 * doux(yy, y.genou - 0.08, y.genou + 0.12), plis: pc, bord: 0.003, pente: 0.8 });
  // bandes de toile autour du mollet : l'enroulement est dessiné par la matière « bandes »
  const w = habit(v, { region: garder(0, plan([0, 1, 0], y.genou - 0.085), plan([0, -1, 0], -y.cheville - 0.012)), epaisseur: 0.0055, bord: 0.002, pente: 0.9 });
  const p = fabriquer({ nom: 'jambes', champ: union(v, w), maille: 0.0056, triangles: 1000, ao: v, ombre: 0.55, nomZone: 'laine:chausses', couleur: etoffe(T.gris, 0x3f3b37, 0.08, 0.8 * y.k, 0.4, pc), zones: [{ nom: 'bandes:mollet', champ: garder(0, plan([0, 1, 0], y.genou - 0.085), plan([0, -1, 0], -0.05)), couleur: ({ y: yy, ao }) => mele(0x5b4d3b, mele(T.ecru, T.linSombre, 0.5 * doux(yy, 0.3, 0.1)), doux(ao, 0.2, 0.8)) }], poids: { de: ref, lisse: 0.01 } });
  return p;
});
/** Chaussure ou botte gauche. haute : hauteur du haut ; gros : cuir plus épais. */
function botte(g, ref, { haute, ep = 0.0055, coul = T.cuir, sombre = T.cuirSombre, plis = 0.004, revers = 0, triangles = 640, semelle = 0.012, zones = [], pointe = 0, zone = 'cuir:botte', forme = null, evase = 0.008 }) {
  const C = corps(g), y = Y(g), M = MESURES[g], s = y.k * (g === 'homme' ? 1 : 0.95), x = M.cheville[0] + 0.004, z = M.cheville[2];
  const chausson = fondre(0.02, capsule([x - 0.002, 0.034 * s, z - 0.022 * s], [x + 0.001, 0.03 * s, z + 0.1 * s], 0.033 * s, 0.036 * s), ellipsoide([x + 0.002, 0.026 * s, z + 0.135 * s], [0.045 * s, 0.024 * s, 0.05 * s + pointe * 0.4], [0, 6, 0]), capsule([x - 0.004, 0.026 * s, z + 0.12 * s], [x - 0.001, 0.021, z + (0.172 + pointe) * s], 0.026 * s, 0.014 * s), ellipsoide([x - 0.004, 0.056 * s, z + 0.045 * s], [0.032 * s, 0.03 * s, 0.06 * s], [24, 0, 0]));
  const base = fondre(0.018, garder(0, C.jambeG, plan([0, 1, 0], haute + 0.05)), chausson, ...(forme ? [forme] : [])), pj = plis ? plisAnneaux({ a: [M.cheville[0], y.cheville + min(0.16, haute - y.cheville - 0.02), 0], b: [M.cheville[0], y.cheville - 0.005, 0], pas: 0.03, force: plis, biais: 0.9, rayon: 0.12 }) : null;
  const haut = habit(base, { region: garder(0, plan([0, 1, 0], haute), plan([0, -1, 0], -0.002)), epaisseur: (a, yy) => ep + evase * doux(yy, y.cheville - 0.01, haute), plis: pj, ourlet: { large: 0.012, epais: 0.0025 }, bord: 0.003, pente: 0.9 });
  const sem = habit(chausson, { region: garder(0, plan([0, 1, 0], semelle), plan([0, -1, 0], 0)), epaisseur: ep + 0.0045, bord: 0.0025 }), rev = revers ? habit(union(haut), { region: garder(0, plan([0, 1, 0], haute + 0.006), plan([0, -1, 0], -(haute - revers))), epaisseur: 0.006, bord: 0.003 }) : null;
  const tout = union(haut, sem, ...(rev ? [rev] : []));
  return { tout, haut, sem, rev, piece: (extra = {}) => fabriquer({ nom: 'pieds', champ: tout, maille: 0.0052, triangles, ao: tout, portee: 0.03, ombre: 0.35, nomZone: zone, couleur: cuirP(coul, sombre), zones: [{ nom: 'cuir:semelle', champ: plan([0, 1, 0], semelle), couleur: nuance(sombre, 0.7) }, ...(rev ? [{ nom: 'cuir:revers', champ: plan([0, -1, 0], -(haute - revers)), couleur: cuirP(T.cuirClair, T.cuir) }] : []), ...zones], poids: { de: ref, lisse: 0.008 }, ...extra }) };
}
def('pieds/depart', (g, ref) => {
  const y = Y(g), b = botte(g, ref, { haute: y.cheville + 0.05, coul: 0x614a38, sombre: 0x382a21, plis: 0.003, triangles: 480, evase: 0.004 }), B = new Bati(), M = MESURES[g], c = [M.cheville[0], y.cheville + 0.018, M.cheville[2]];
  const P = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * PI; return rayonVers(b.tout, [c[0] + sin(a) * 0.12, c[1] + 0.006 * cos(a), c[2] + cos(a) * 0.12], c); }).map((p) => p.map((q, k) => q + unite([p[0] - c[0], 0, p[2] - c[2]])[k] * 0.002));
  B.tube(P, P.map(() => [0.0062, 0.003]), { cotes: 4, ferme: true, haut: (i, p) => [p[0] - c[0], 0, p[2] - c[2]], zone: 'cuir:laniere', coul: () => T.cuirSombre, os: () => [['shinL', 0.6], ['footL', 0.4]], depart: 0.5, trait: 0.5 });
  return joindre('pieds', b.piece(), B.piece('lien'));
});
/** Brassard et gant : manchon sur l'avant-bras gauche entre deux longueurs (0 = coude, 1 = poignet). */
function manchon(g, sous, a, b, ep, evase = 0) {
  const y = Y(g), Z = (t) => duBras(g, [0, -y.bras - y.avant * t, 0]);
  return habit(sous, { region: cylindre(Z(a), Z(b), 0.1, 0.1), epaisseur: (x, yy, z) => { const t = ((x - MESURES[g].epaule[0]) * 1.414 - y.bras) / y.avant; return ep + evase * doux(t, b, a); }, bord: 0.0025, ourlet: { large: 0.008, epais: 0.002 } });
}
const lanieres = (g, B, v, ts, { large = 0.007, epais = 0.0028, coul = T.cuirSombre, boucle = true } = {}) => {
  const y = Y(g); for (const t of ts) { const c = duBras(g, [0, -y.bras - y.avant * t, 0]), ax = tourneZ([0, -1, 0], ANGLE_BRAS), u = tourneZ([1, 0, 0], ANGLE_BRAS), P = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI, d = [u[0] * cos(a), u[1] * cos(a), sin(a)]; return rayonVers(v, c.map((q, k) => q + d[k] * 0.11), c).map((q, k) => q + d[k] * epais * 0.6); });
    B.tube(P, P.map(() => [large, epais]), { cotes: 4, ferme: true, haut: (i, p) => p.map((q, k) => q - c[k]), zone: 'cuir:laniere', coul: () => coul, os: () => [['foreL', 1]], depart: 0.5, trait: 0.5 });
    if (boucle) { const p = P[1]; B.tube([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => p.map((q, k) => q + ax[k] * i * 0.0095 + (k === 2 ? j * 0.0075 : 0) + unite(p.map((w, m) => w - c[m]))[k] * 0.003)), [0.0021, 0.0021, 0.0021, 0.0021], { cotes: 4, ferme: true, haut: u, zone: 'laiton:boucle', coul: () => T.laiton, os: () => [['foreL', 1]], trait: 0.3 }); } }
};
def('mains/depart', (g, ref) => {
  const C = corps(g), v = manchon(g, C.brasG.gonfle(0.012), 0.36, 0.93, 0.005, 0.003), B = new Bati(); lanieres(g, B, v, [0.47, 0.64, 0.81], { boucle: false, large: 0.0045 });
  return joindre('mains', fabriquer({ nom: 'mains', champ: v, maille: 0.005, triangles: 260, ao: v, nomZone: 'cuir:brassard', couleur: cuirP(0x614a38, T.cuirSombre), caches: [C.brasG.gonfle(0.011)], poids: { de: ref } }), B.piece('l'));
});
/** Boucle de ceinture, sacoche, fourreau : petits morceaux directs. */
function boucle(B, p, w, h, coul = T.laiton) {
  const q = [[-w, -h], [0, -h * 1.08], [w, -h], [w * 1.1, 0], [w, h], [0, h * 1.08], [-w, h], [-w * 1.1, 0]].map(([x, yy]) => [p[0] + x, p[1] + yy, p[2] + 0.006 - 1.2 * (x * x)]);
  B.tube(q, q.map(() => [0.0042, 0.0038]), { cotes: 5, ferme: true, haut: [0, 0, 1], zone: 'laiton:boucle', coul: () => coul, os: () => null, trait: 0.7 });
  B.tube([[p[0] - w, p[1], p[2] + 0.009], [p[0] + w * 0.9, p[1], p[2] + 0.01]], [0.0022, 0.0016], { cotes: 4, zone: 'laiton:boucle', coul: () => coul, os: () => null, trait: 0.3 });
}
function sacoche(B, ref, p, s, { coul = T.cuir, tourne = 0.35, os = [['hips', 0.7], ['thighR', 0.3]] } = {}) {
  const c = cos(tourne), n = sin(tourne), W = (x, y, z) => [p[0] + (x * c + z * n) * s, p[1] + y * s, p[2] + (z * c - x * n) * s], o = { os: () => os, zone: 'cuir:sacoche' };
  const f = (x, y, k) => { const d = (1 - (x / 0.046) ** 4) * (1 - ((y + 0.042) / 0.05) ** 4); return W(x, y, (k ? 0.004 : 0) + 0.012 + 0.02 * max(d, 0) * (0.75 - y * 5)); };
  B.drap((u, v) => { const a = (u - 0.5) * 2, x = 0.045 * a * (1 - 0.12 * (1 - v)), y = -0.092 * v ** 0.95 - 0.004 * a * a; return f(x, y * (1 - 0.1 * a * a)); }, 5, 5, { epais: 0.004, coul: (u, v) => nuance(coul, 0.72 + 0.4 * (1 - v)), ...o });
  B.drap((u, v) => { const a = (u - 0.5) * 2, y = 0.004 - 0.058 * v * (1 - 0.35 * a * a * v), q = f(0.047 * a, y, true); return v < 0.02 ? W(0.044 * a, 0.004, 0.004) : q; }, 5, 3, { epais: 0.005, coul: (u, v) => nuance(coul, 1.05 + 0.25 * v), ...o });
  B.tube([f(0, -0.028, true), f(0, -0.05, true), f(0, -0.066, true)].map((q) => [q[0], q[1], q[2] + 0.003 * s]), [[0.007 * s, 0.003], [0.007 * s, 0.003], [0.0045 * s, 0.003]], { cotes: 4, zone: 'cuir:laniere', coul: () => T.cuirSombre, os: () => os, depart: 0.5, trait: 0.4 });
}
/** Ce qui se porte sous la ceinture selon la tenue (pour poser la ceinture dessus). */
const dessusTorse = {};
export const volumeTorse = (g, t) => dessusTorse[`${g}/${t}`]?.();
const robeDepart = (g) => { const y = Y(g); return robe(g, { bas: 0.595, manche: 0.965, ep: 0.0105, blouse: 0.017, large: [0.232, 0.196], n: 10, force: 0.027, col: 0.078, graine: 2.2, poignet: 0.0035, plis: null, y }); };
def('taille/depart', (g, ref) => {
  const y = Y(g), { B, P } = tourDeTaille(robeDepart(g), y.taille, { large: 0.0165, epais: 0.0042, cotes: 4, coul: (i, a) => nuance(T.cuir, 0.85 + 0.25 * sin(i * 1.7)) }), p = P[0];
  boucle(B, [p[0], p[1], p[2] + 0.002], 0.018, 0.02);
  B.tube([[p[0] + 0.02, p[1], p[2] + 0.004], [p[0] + 0.05, p[1] - 0.004, p[2] + 0.006], [p[0] + 0.062, p[1] - 0.05, p[2] + 0.012], [p[0] + 0.066, p[1] - 0.12, p[2] + 0.022]], [[0.0135, 0.0032], [0.0135, 0.0032], [0.013, 0.0032], [0.009, 0.003]], { cotes: 4, zone: 'cuir:ceinture', coul: () => T.cuir, haut: [0.2, 0, 1], os: (i) => (i < 2 ? [['spine', 0.5], ['hips', 0.5]] : [['hips', 0.7], ['thighL', 0.3]]), depart: 0.5 });
  const q = P[Math.round(P.length * 0.84)]; sacoche(B, null, [q[0] - 0.006, q[1] - 0.012, q[2] + 0.006], 1.02 * y.k, { coul: 0x5f4835, tourne: -0.95 });
  B.suivre(ref); return B.piece('taille');
});
def('dos/depart', (g, ref) => {   // couverture roulée, portée en travers du dos
  const y = Y(g), B = new Bati(), h = g === 'homme' ? 1 : 0.88, a = [-0.17 * h, y.poitrine + 0.075, -0.155], b = [0.185 * h, y.taille + 0.055, -0.15], ax = unite(b.map((q, i) => q - a[i])), W = (t, r = 0) => a.map((q, i) => q + (b[i] - q) * t);
  const n = 11, P = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), p = W(t); p[2] -= 0.02 * sin(t * PI) + (g === 'homme' ? 0.012 : 0); return p; });
  B.tube(P, P.map((_, i) => { const t = i / (n - 1), s = (abs(t - 0.24) < 0.06 || abs(t - 0.76) < 0.06) ? 0.83 : 1; return [0.056 * s * h, 0.053 * s * h]; }), { cotes: 9, haut: [0, 0, 1], zone: 'laine:couverture', coul: (i, g2) => (i === 1 || i === n - 2 ? nuance(T.garance, 0.9) : nuance(T.mousse, 0.78 + 0.28 * sin(g2 * 2 + i))), os: () => [['chest', 0.8], ['spine', 0.2]] });
  for (const [s, i] of [[-1, 0], [1, n - 1]]) for (const r of [0.036, 0.018]) { const c = P[i].map((q, k) => q + ax[k] * s * (0.034 + (r < 0.02 ? 0.003 : -0.004))), u = [0, 0, 1], v2 = [ax[1], -ax[0], 0]; B.tube(Array.from({ length: 9 }, (_, m) => { const f = (m / 9) * 2 * PI; return c.map((q, k) => q + (u[k] * cos(f) + v2[k] * sin(f)) * r * h); }), Array(9).fill([0.0075, 0.006]), { cotes: 4, ferme: true, haut: ax, zone: 'laine:couverture', coul: () => nuance(T.mousse, r < 0.02 ? 0.75 : 1.05), os: () => [['chest', 0.8], ['spine', 0.2]], trait: 0.5 }); }
  for (const t of [0.24, 0.76]) { const c = P[Math.round(t * (n - 1))], u = [0, 0, 1], v2 = [ax[1], -ax[0], 0]; B.tube(Array.from({ length: 11 }, (_, m) => { const f = (m / 11) * 2 * PI; return c.map((q, k) => q + (u[k] * cos(f) + v2[k] * sin(f)) * 0.0515 * h); }), Array(11).fill([0.008, 0.004]), { cotes: 4, ferme: true, haut: (i, p) => p.map((q, k) => q - c[k]), zone: 'cuir:laniere', coul: () => T.cuir, os: () => [['chest', 0.8], ['spine', 0.2]], depart: 0.5, trait: 0.5 }); }
  // la courroie passe sur l'épaule droite, descend sur la poitrine et revient sous le bras gauche
  const pts = [[-0.15 * h, y.poitrine + 0.085, -0.15], [-0.128 * h, y.cou - 0.075, -0.13], [-0.108 * h, y.cou - 0.008, -0.03], [-0.095 * h, y.cou - 0.045, 0.06], [-0.045 * h, y.poitrine + 0.05, 0.13], [0.035 * h, y.poitrine - 0.045, 0.14], [0.115 * h, y.taille + 0.085, 0.1], [0.165 * h, y.taille + 0.06, 0.0], [0.15 * h, y.taille + 0.055, -0.1]], S = union(corps(g).torse.gonfle(0.0215), chaperon(g).w), Q = courbe(pts, 3).map((p) => rayonVers(S.gonfle(0.0115), [p[0] * 1.6, p[1] + (p[1] > y.cou - 0.09 ? 0.14 : 0), p[2] * 1.8], [p[0] * 0.4, p[1] - (p[1] > y.cou - 0.09 ? 0.1 : 0), p[2] * 0.2]));
  B.tube(Q, Q.map(() => [0.014, 0.0032]), { cotes: 4, haut: (i, p) => { const q = [0, 0, 0], e = 0.03; q[0] = S.d(p[0] + e, p[1], p[2]) - S.d(p[0] - e, p[1], p[2]); q[1] = S.d(p[0], p[1] + e, p[2]) - S.d(p[0], p[1] - e, p[2]); q[2] = S.d(p[0], p[1], p[2] + e) - S.d(p[0], p[1], p[2] - e); return unite(q); }, zone: 'cuir:laniere', coul: () => nuance(T.cuir, 1.05), os: () => null, depart: 0.5 }).suivre(ref);
  return B.piece('dos');
});
/** Calotte d'épaule (côté gauche) : un dôme coupé en bas, repère du bras qui pend. */
const dome = (g, c, r, bas, k = Y(g).k * (g === 'homme' ? 1 : 0.9)) => surEpaule(g, garder(0.004, ellipsoide(c.map((v) => v * k), r.map((v) => v * k)), plan([0, -1, 0], -bas * k), plan([-1, 0, 0], 0.075 * k)));
def('epaules/depart', (g) => {   // simple coque de cuir bouilli, cousue en deux pans et ourlée (côté gauche ; reflétée)
  const E = MESURES[g].epaule, L = (x, yy) => (abs(x) - E[0] - (yy - E[1])) * 0.70711, k = Y(g).k * (g === 'homme' ? 1 : 0.9), v = union(dome(g, [0.004, -0.03, 0.002], [0.083, 0.086, 0.084], -0.074), dome(g, [0.01, -0.062, 0.002], [0.0735, 0.086, 0.077], -0.112)), n = v;
  return fabriquer({ nom: 'epaules', champ: n, maille: 0.005, triangles: 300, ao: n, nomZone: 'cuir:spaliere', couleur: cuirP(0x4c3a2c, 0x271d16), zones: [{ nom: 'cuir:couture', champ: champ((x, yy) => abs(L(x, yy) - 0.07 * k) - 0.0035), couleur: 0x241a13 }, { nom: 'cuir:lisere', champ: champ((x, yy) => 0.099 * k - L(x, yy)), couleur: cuirP(T.cuirClair, T.cuir) }], poids: { seul: 'epauliereL' } });
});
def('tete/depart', (g) => {   // cale de lin nouée sous le menton
  const v = habit(crane, { region: champ((x, yy, z) => { const a = abs(x), front = 0.188 - 0.15 * doux(z, 0.06, 0.0) - yy; return max(front, z > 0.006 && yy < 0.165 ? 0.02 : -1, 0.062 - yy + 0.3 * max(0, a - 0.05)) * 0.8; }), epaisseur: (x, yy, z) => 0.0075 + 0.0035 * doux(yy, 0.14, 0.23) + 0.0016 * cos(atan2(x, yy - 0.15) * 14) * doux(z, 0.0, -0.09), bord: 0.0025, ourlet: { large: 0.007, epais: 0.002 } });
  const B = new Bati(); for (const c of [1, -1]) { const P = courbe([[c * 0.079, 0.1, 0.0], [c * 0.072, 0.066, 0.016], [c * 0.052, 0.022, 0.034], [c * 0.016, -0.008, 0.05], [0, -0.0105, 0.054]], 3).map((p) => p); B.tube(P.map((p) => surTeteP(g, p)), P.map(() => [0.0062, 0.0024]), { cotes: 4, haut: (i) => [c, -0.4 * i / 8, 0], zone: 'lin:cale', coul: () => T.creme, os: () => [['head', 1]], depart: 0.5, trait: 0.5 }); }
  return joindre('tete', fabriquer({ nom: 'tete', champ: surTete(g, v), maille: 0.0042, triangles: 650, ao: surTete(g, v), nomZone: 'lin:cale', couleur: etoffe(nuance(T.creme, 1.1), T.linSombre, MESURES[g].yTete + 0.05, MESURES[g].yTete + 0.24), caches: [surTete(g, crane)], poids: { seul: 'head' } }), B.piece('brides'));
});
const surTeteP = (g, p) => { const M = MESURES[g]; return [p[0] * M.tete, p[1] * M.tete + M.yTete, p[2] * M.tete + M.zTete]; };

/** Les manches gardent assez de triangles pour rester rondes. */
const surManches = (g) => (x, y, z) => (abs(x) > MESURES[g].epaule[0] + 0.06 && y > Y(g).taille - 0.12 ? 3.5 : 1);
export { surManches, dome, doigts, robe, cone, plisJupe, plisManche, plisJambe, plisAisselle, encolure, etoffe, cuirP, nuance, zoneBras, manchon, lanieres, botte, tourDeTaille, boucle, sacoche, rayonVers, surTeteP, def, dessusTorse, poidsMain, paume, pied, boule, boite, tore };
