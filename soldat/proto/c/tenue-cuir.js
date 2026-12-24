// Tenue de cuir : gambison matelassé, cuirasse lacée à pans, calotte de cuir, écharpe, épaulières à lames, courte cape garance, gants, bottes.
import { ellipsoide, capsule, boite, tube, plan, champ, union, fondre, creuser, garder, miroir, habit, poser, fabriquer, doux, mele, bruit, courbe } from '../../src/render/sculpt.js';
import { MESURES, duBras } from './mesures.js';
import { corps, surEpaule, paume } from './corps.js';
import { crane, surTete } from './tete.js';
import { Bati, unite, fige, rigide, sansCache } from './outils.js';
import { capePiece, mantelet } from './cape.js';
import {
  surManches, T, Y, def, robe, encolure, etoffe, cuirP, nuance, zoneBras, manchon, lanieres, botte, tourDeTaille, boucle, sacoche, doigts, joindre, dome, plisManche, plisJambe, rayonVers, surTeteP, poidsMain,
} from './tenues.js';

const { sin, cos, PI, hypot, atan2, max, min, abs, exp } = Math;
const memo = {}, garde = (k, fn) => (memo[k] ??= fn());

/** Matelassage : des boudins cousus, verticaux sur le corps, en longueur sur les bras. */
export function piqures(g, force = 0, nb = 30) {
  if (!force) return () => 0;   // les coutures sont dessinées par la matière « matelas » : plus net, et sans triangles
  const E = MESURES[g].epaule, y = Y(g);
  return (x, yy, z) => {
    const u = abs(x) - E[0], v = yy - E[1], px = (u + v) * 0.70711, L = (u - v) * 0.70711, bras = doux(L, 0.03, 0.09) * (hypot(px, z - E[2]) < 0.12 ? 1 : 0);
    const c = abs(sin(0.5 * nb * atan2(x, z + 0.01))) ** 0.6, b = abs(sin(4.5 * atan2(px, z - E[2]) + 0.4)) ** 0.6;
    return force * ((c * (1 - bras) + b * bras) * 1.4 - 0.95) * (yy > y.epaule + 0.03 ? 0.4 : 1);
  };
}
export const gambison = (g, o = {}) => garde(`gamb${g}${JSON.stringify(o)}`, () => {
  const p = piqures(g), y = Y(g), m = plisManche(g, [[y.bras * 0.75, y.bras * 1.2, 0.05, 0.0045]]), q = (a, b, c) => p(a, b, c) + m(a, b, c), r = robe(g, { bas: 0.655, manche: 0.95, ep: 0.0125, blouse: 0.004, large: [0.214, 0.18], n: 6, force: 0.01, col: 0.074, graine: 0.6, poignet: 0.004, plis: q, ...o });
  const f = fige(r, [-0.64, 0.6 * y.k, -0.24, 0.64, y.cou + 0.06, 0.24]); f.piq = q; f.pli = r.pli; return f;
});
/** Emmanchure et encolure d'une cuirasse : ce qui reste d'un corsage sans manches. */
export function corsage(g, bas, { col = 0.092, bras = 0.09, marge = 0 } = {}) {
  const y = Y(g), M = MESURES[g], f = g === 'homme' ? 1 : 0.86;
  return creuser(0.012, garder(0.004, plan([0, 1, 0], y.cou - 0.022 * f), champ((x, yy) => bas(x) - yy), champ((x) => abs(x) - (M.epaule[0] + 0.012))), encolure(g, col, -0.012, 0.012), miroir(capsule(duBras(g, [0.012, 0.045, 0]), duBras(g, [0.03, -0.34, 0.0]), (bras + marge) * f, (bras + 0.03) * f)));
}
const cuirasse = (g) => garde(`cuirasse${g}`, () => {
  const y = Y(g), G = gambison(g), h = g === 'homme';
  const reg = corsage(g, (x) => y.taille - 0.024 - 0.012 * cos(x * 12)), c = habit(G, { region: reg, epaisseur: (x, yy) => 0.008 + 0.003 * doux(yy, y.taille + 0.04, y.taille - 0.02), forme: h ? null : ellipsoide([0, y.poitrine - 0.055, 0.018], [0.14, 0.105, 0.128]), fondu: 0.04, bord: 0.003, ourlet: { large: 0.013, epais: 0.0026 } });
  // les pans : sept lames de cuir autour des hanches, ouvertes devant
  const N = 7, haut = y.taille + 0.004, bas = y.taille - 0.205 * y.k, pan = champ((x, yy, z) => {
    const a = atan2(x, z), s = ((a / (2 * PI)) * N + 100.5) % 1 - 0.5, R = hypot(x, z), l = (abs(s) / N) * 2 * PI * R, w = (PI / N) * R - 0.0075 - 0.012 * doux(yy, bas + 0.03, bas) ** 2; return max(l - w, yy - haut, bas + 0.03 * (l / w) ** 4 - yy) * 0.8;
  });
  const p = habit(G, { region: pan, epaisseur: (x, yy) => 0.0085 + 0.007 * doux(yy, haut, bas), bord: 0.003, ourlet: { large: 0.01, epais: 0.0022 }, pente: 0.7 });
  return { G, c, p, tout: union(c, p), reg, pan };
});
export const torseCuir = (g) => cuirasse(g).tout;
/** Rivets : petites pyramides de quatre triangles. */
export function rivet(B, v, p, r = 0.0052, coul = T.laiton, zone = 'laiton:rivet', os = () => null) {
  const q = poser(v, p, 0), e = 0.003, n = unite([v.d(q[0] + e, q[1], q[2]) - v.d(q[0] - e, q[1], q[2]), v.d(q[0], q[1] + e, q[2]) - v.d(q[0], q[1] - e, q[2]), v.d(q[0], q[1], q[2] + e) - v.d(q[0], q[1], q[2] - e)]);
  const u = unite(abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0]), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], c = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI, d = u.map((k, m) => k * cos(a) + w[m] * sin(a)); c.push(B.sommet(q.map((k, m) => k + d[m] * r - n[m] * 0.001), unite(d.map((k, m) => k + n[m] * 0.7)), nuance(coul, 0.8), zone, os(), 0.3)); }
  const h = B.sommet(q.map((k, m) => k + n[m] * r * 0.72), n, nuance(coul, 1.25), zone, os(), 0.3); for (let i = 0; i < 5; i++) B.face(c[i], c[(i + 1) % 5], h);
}

def('torse/cuir', (g, ref) => {
  const y = Y(g), { G, c, p, tout } = cuirasse(g), v = union(G, tout), bordPan = p.lisiere(0.009), B = new Bati();
  const piece = fabriquer({
    nom: 'torse', champ: v, maille: 0.0056, triangles: 2300, importance: surManches(g), ao: union(corps(g).corps, v), portee: 0.05, ombre: 0.68, caches: [corps(g).corps], poids: { de: ref, lisse: 0.022 },
    nomZone: 'matelas:gambison', couleur: etoffe(nuance(T.ecru, 0.92), 0x4c4031, 0.65 * y.k, y.epaule, 0.25, (a, b, c) => G.pli(a, b, c) * 1.4),
    zones: [
      { nom: 'cuir:cuirasse', champ: c.gonfle(0.0012), couleur: ({ x, y: yy, z, ao, ny }) => mele(cuirP(0x4d392a, 0x241a13)({ x, y: yy, z, ao, ny }), 0x241a13, 0.35 * doux(abs(abs(x) - 0.072 - 0.1 * max(0, 1.27 * y.k - yy)), 0.004, 0.0) * (z > 0 ? 1 : 0)) },
      { nom: 'cuir:bord', champ: garder(0, c.gonfle(0.0012), c.lisiere(0.0115)), couleur: cuirP(T.cuirClair, T.cuir) },
      { nom: 'cuir:pans', champ: p.gonfle(0.0012), couleur: (q) => mele(cuirP(T.cuirClair, T.cuir)(q), cuirP(0x5a4433, 0x2a1f17)(q), doux(bordPan.d(q.x, q.y, q.z), -0.001, 0.003)) },
    ],
  });
  rigide(piece, ['cuir:cuirasse'], (o) => (/^(epauliere|fore)/.test(o) ? 'chest' : o));
  const L = (a, b) => { const m = a.map((q, i) => (q + b[i]) / 2); B.tube([a, m, b].map((q, i) => { const s = rayonVers(c, [q[0], q[1], 0.24], [q[0], q[1], 0]); return [s[0], s[1], s[2] + (i === 1 ? 0.0075 : 0.004)]; }), [0.0021, 0.0021, 0.0021], { cotes: 4, zone: 'cuir:lacet', coul: () => T.corde, os: () => null, trait: 0.3 }); };
  for (let i = 0; i < 4; i++) { const yy = y.poitrine + 0.04 - i * 0.048 * y.k; for (const s of [1, -1]) L([-0.014 * s, yy, 0.15], [0.014 * s, yy - 0.03, 0.15]); }
  B.suivre(ref);
  for (let i = 0; i < 7; i++) { const a = ((i + 0.0) / 7) * 2 * PI; for (const d of [-0.12, 0.12]) rivet(B, p, [sin(a + d * 1.4) * 0.2, y.taille - 0.034, cos(a + d * 1.4) * 0.17], 0.0055, T.laiton, 'laiton:rivet', () => [['hips', 0.8], ['spine', 0.2]]); }
  return joindre('torse', sansCache(piece, union(corps(g).corps, v)), B.piece('l'));
});
def('cou/cuir', (g, ref) => {   // écharpe de laine, deux tours serrés autour du cou
  const y = Y(g), h = g === 'homme' ? 1 : 0.84, B = new Bati(), n = 12;
  for (const [r, yy, e, ph, inc] of [[0.074, y.cou + 0.008, 0.021, 0, 0.02], [0.067, y.cou + 0.038, 0.018, 1.1, 0.012]]) {
    const P = Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return [sin(a) * r * h * 1.06, yy * 1 - inc * cos(a) + 0.006 * sin(3 * a + ph), MESURES[g].neck[2] + 0.012 + cos(a) * r * h * 0.98]; });
    B.tube(P, P.map((_, i) => [e * (0.92 + 0.16 * sin(i * 2.3 + ph)) * h ** 0.5, e * (0.82 + 0.15 * sin(i * 1.7 + ph))]), { cotes: 7, ferme: true, haut: (i, p) => unite([p[0], 0, p[2] - MESURES[g].neck[2] - 0.012]), zone: 'laine:echarpe', coul: (i, a) => mele(0x635233, 0x9c875c, 0.5 + 0.45 * sin(a * 3 + i * 1.3 + ph)), os: () => [['chest', 0.55], ['neck', 0.45]] });
  }
  return B.piece('cou');
});
const LAMES_CUIR = (g) => garde(`lames${g}`, () => [[[0.002, -0.014, 0.0], [0.095, 0.082, 0.091], -0.05], [[0.012, -0.066, 0.0], [0.078, 0.084, 0.08], -0.098], [[0.011, -0.1, 0.0], [0.071, 0.088, 0.073], -0.142]].map(([c, r, b]) => dome(g, c, r, b)));
def('epaules/cuir', (g) => {
  const L = LAMES_CUIR(g), v = union(...L), E = MESURES[g].epaule, k = Y(g).k * (g === 'homme' ? 1 : 0.9), long = (x, yy) => ((abs(x) - E[0] - (yy - E[1])) * 0.70711) / k, B = new Bati();
  const p = fabriquer({ nom: 'epaules', champ: v, maille: 0.0046, triangles: 330, ao: v, portee: 0.03, ombre: 0.7, nomZone: 'cuir:lames', couleur: cuirP(0x543f2f, 0x281d15), zones: [[0.041, 0.051], [0.089, 0.099], [0.133, 0.15]].map(([a, b]) => ({ nom: 'cuir:bord', champ: champ((x, yy) => { const l = long(x, yy); return max(a - l, l - b); }), couleur: cuirP(T.cuirClair, T.cuir) })), poids: { seul: 'epauliereL' } });
  for (const [l, r] of [[0.036, 0.088], [0.084, 0.082]]) for (const a of [-0.75, 0.05, 0.85]) rivet(B, v, duBras(g, [cos(a) * r * k, -l * k, sin(a) * r * k]), 0.0055, T.laiton, 'laiton:rivet', () => [['epauliereL', 1]]);
  return joindre('epaules', p, B.piece('r'));
});
def('dos/cuir', (g, ref) => {
  const y = Y(g), B = capePiece(g, { long: 0.62 * y.k, bas: 0.3, recul: 0.176, coul: T.garance, sombre: T.garanceSombre, revers: 0x4a2a22, use: 0.8, plisN: 4.5, graine: 0.7, dessous: union(gambison(g), cuirasse(g).c, corps(g).corps.gonfle(0.03)) });
  mantelet(g, B, { dessous: fige(union(gambison(g), cuirasse(g).c, miroir(LAMES_CUIR(g)[0])), [-0.3, y.epaule - 0.22, -0.24, 0.3, y.cou + 0.08, 0.24], 0.006), coul: T.garance, sombre: T.garanceSombre, metal: T.laiton }).suivre(ref);
  return B.piece('dos');
});
def('tete/cuir', (g) => {   // calotte de cuir à quatre pans, bandeau clouté, couvre-nuque
  const reg = champ((x, yy, z) => { const a = abs(x); return max((z > 0.0 ? 0.186 - 0.002 * cos(a * 30) : 0.186 - 0.115 * doux(z, 0.0, -0.045) - 0.03 * doux(a, 0.05, 0.075) * doux(z, 0.02, -0.01)) - yy, -1) * 0.8; });
  const v = habit(crane, { region: reg, epaisseur: (x, yy, z) => 0.0125 + 0.0035 * doux(yy, 0.15, 0.24) + 0.0038 * max(exp(-((x / 0.0055) ** 2)), exp(-(((z + 0.012) / 0.0055) ** 2))) * doux(yy, 0.19, 0.205), bord: 0.0035, ourlet: { large: 0.017, epais: 0.0036 } }), V = surTete(g, v), B = new Bati();
  for (let i = 0; i < 9; i++) { const a = -1.5 + (i / 8) * 3; rivet(B, V, surTeteP(g, [sin(a) * 0.1, 0.1955, -0.01 + cos(a) * 0.12]), 0.0048, T.laiton, 'laiton:rivet', () => [['head', 1]]); }
  return joindre('tete', fabriquer({ nom: 'tete', champ: V, maille: 0.0042, triangles: 700, ao: V, nomZone: 'cuir:calotte', couleur: cuirP(0x574131, 0x2a1f17), zones: [{ nom: 'cuir:bandeau', champ: surTete(g, v.lisiere(0.0165)), couleur: cuirP(T.cuirClair, T.cuir) }], caches: [surTete(g, crane)], poids: { seul: 'head' } }), B.piece('r'));
});
/** Main gantée : paume, manchette évasée, doigts. */
export function gant(g, ref, { ep = 0.0032, manchette = [0.034, 0.047, 0.062], zone, coul, bord, doigt, zoneDoigt = zone, ecailles = false, plus = [], triangles = 300, forme = null, colorePaume = null }) {
  const y = Y(g), k = y.k * (g === 'homme' ? 1 : 0.92), P = -y.bras - y.avant, B = new Bati(), [r0, r1, l] = manchette.map((v) => v * k);
  const cone = surEpaule(g, garder(0.002, capsule([0.002, P - 0.012, 0], [0.002, P + l + 0.05, 0], r0, r1 + (r1 - r0) * (0.05 / l)), plan([0, 1, 0], P + l), plan([0, -1, 0], -(P - 0.006))));
  const main = surEpaule(g, paume(g, ep)), v = union(fondre(0.008, main, ...(forme ? forme(P, k) : [])), cone, ...plus), Lb = (x, yy) => (abs(x) - MESURES[g].epaule[0] - (yy - MESURES[g].epaule[1])) * 0.70711;
  doigts(B, g, { e: ep * 0.62, zone: zoneDoigt, coul: doigt, ecailles });
  return { v, B, piece: (extra = {}) => fabriquer({ nom: 'mains', champ: v, maille: 0.0044, triangles, ao: v, portee: 0.03, nomZone: zone, couleur: colorePaume || coul, zones: [{ nom: bord[0], champ: champ((x, yy) => { const L = Lb(x, yy); return max(-P - l - 0.002 - L, L - (-P - l + 0.0085)); }), couleur: bord[1] }], poids: poidsMain(g, ref), ...extra }) };
}
def('mains/cuir', (g, ref) => {
  const cl = cuirP(0x624a37, 0x30241c), c = gant(g, ref, { zone: 'cuir:gant', coul: cl, bord: ['cuir:bord', cuirP(T.cuirClair, T.cuir)], doigt: (t) => nuance(0x624a37, 0.8 + 0.25 * t), triangles: 205 }), v = manchon(g, gambison(g), 0.1, 0.72, 0.0085, 0.002), B = new Bati();
  lanieres(g, B, v, [0.25, 0.55], { large: 0.0065, boucle: false });
  return joindre('mains', c.piece(), c.B.piece('d'), fabriquer({ nom: 'brassard', champ: v, maille: 0.0055, triangles: 150, ao: v, nomZone: 'cuir:brassard', couleur: cuirP(0x4d392a, 0x241a13), zones: [{ nom: 'cuir:bord', champ: v.lisiere(0.008), couleur: cuirP(T.cuirClair, T.cuir) }], caches: [gambison(g)], poids: { de: ref, lisse: 0.006 } }), B.piece('l'));
});
def('taille/cuir', (g, ref) => {
  const y = Y(g), C = cuirasse(g), dessus = union(C.G, C.tout), { B, P } = tourDeTaille(dessus, y.taille - 0.003, { large: 0.0225, epais: 0.0045, cotes: 4, n: 24, incl: 0.006, coul: () => nuance(0x38291f, 1) }), p = P[0], n = P.length;
  boucle(B, [p[0], p[1], p[2] + 0.003], 0.021, 0.026);
  for (const i of [2, 4, 20, 22]) { const q = P[i], u = unite([q[0], 0, q[2]]); B.tube([q.map((c, k) => c + u[k] * 0.002), q.map((c, k) => c + u[k] * 0.0085)], [0.0068, 0.0045], { cotes: 4, zone: 'laiton:clou', coul: () => T.laiton, os: () => null, bouts: [false, true], trait: 0.3 }); }
  const s = P[Math.round(n * 0.86)]; sacoche(B, null, [s[0] - 0.008, s[1] - 0.016, s[2] + 0.008], 1.08 * y.k, { coul: 0x523e2c, tourne: -0.85 });
  const t = P[Math.round(n * 0.25)];   // fourreau de l'épée, sur la hanche gauche
  const F = [[t[0] + 0.02, t[1] - 0.005, t[2] + 0.02], [t[0] + 0.04, t[1] - 0.16, t[2] - 0.03], [t[0] + 0.054, t[1] - 0.36, t[2] - 0.09], [t[0] + 0.064, t[1] - 0.56, t[2] - 0.155]];
  fourreau(B, F, { coul: 0x3a2518, metal: T.laiton }); B.suivre(ref);
  return B.piece('taille');
});
/** Fourreau plat, chape et bouterolle de métal. */
export function fourreau(B, F, { coul, metal, large = 0.027 }) {
  const os = () => [['hips', 0.85], ['thighL', 0.15]], m = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
  B.tube(F, [[large, 0.0105], [large * 0.96, 0.01], [large * 0.86, 0.0095], [large * 0.68, 0.008]], { cotes: 6, haut: [1, 0.1, 0], zone: 'cuir:fourreau', coul: (i, a) => nuance(coul, 0.8 + 0.35 * abs(cos(a))), os });
  B.tube([F[0], m(F[0], F[1], 0.24)], [[large * 1.1, 0.0135], [large * 1.06, 0.0125]], { cotes: 6, haut: [1, 0.1, 0], zone: 'laiton:chape', coul: () => metal, os });
  B.tube([m(F[2], F[3], 0.72), F[3], F[3].map((q, i) => q + (F[3][i] - F[2][i]) * 0.05)], [[large * 0.86, 0.0115], [large * 0.74, 0.0105], [large * 0.3, 0.007]], { cotes: 6, haut: [1, 0.1, 0], zone: 'laiton:bouterolle', coul: () => metal, os });
}
def('jambes/cuir', (g, ref) => {
  const C = corps(g), y = Y(g), M = MESURES[g], pc = plisJambe(g, [[y.genou + 0.2, y.genou + 0.05, 0.05, 0.005], [y.genou - 0.03, y.genou - 0.1, 0.03, 0.004]]);
  const v = habit(fondre(0.03, C.jambe, C.torse), { region: garder(0, champ(() => -1), plan([0, 1, 0], 0.74 * y.k), plan([0, -1, 0], -y.genou + 0.2)), epaisseur: 0.0085, plis: pc, bord: 0.003, pente: 0.8 });
  const gx = M.genou[0], ge = fondre(0.012, miroir(ellipsoide([gx + 0.002, y.genou + 0.012, 0.022], [0.066 * (g === 'homme' ? 1 : 0.97), 0.07, 0.064], [-6, 0, 0])), miroir(ellipsoide([gx + 0.002, y.genou + 0.014, 0.077], [0.03, 0.04, 0.018])));
  const genouillere = garder(0.004, ge, champ((x, yy, z) => -0.004 - z)), sangle = habit(v, { region: union(champ((x, yy) => abs(yy - y.genou - 0.062) - 0.0095), champ((x, yy) => abs(yy - y.genou + 0.042) - 0.0085)), epaisseur: 0.004, bord: 0.0015 });
  return fabriquer({ nom: 'jambes', champ: union(v, genouillere, sangle), maille: 0.0055, triangles: 900, ao: union(v, genouillere), portee: 0.04, ombre: 0.62, nomZone: 'laine:chausses', couleur: etoffe(0x4b4438, 0x25211c, 0.3, 0.8 * y.k, 0.2, pc), zones: [{ nom: 'cuir:genou', champ: genouillere.gonfle(0.0012), couleur: ({ x, y: yy, z, ao, ny }) => mele(cuirP(T.cuirClair, T.cuir)({ x, y: yy, z, ao, ny }), cuirP(0x543f2f, 0x281d15)({ x, y: yy, z, ao, ny }), doux(hypot((abs(x) - gx) * 1.2, yy - y.genou - 0.012), 0.058, 0.046)) }, { nom: 'cuir:sangle', champ: sangle.gonfle(0.001), couleur: 0x33221a }], poids: { de: ref, lisse: 0.012 } });
});
def('pieds/cuir', (g, ref) => {
  const y = Y(g), M = MESURES[g], haute = y.genou - 0.068, b = botte(g, ref, { haute, ep: 0.0075, coul: 0x523d2e, sombre: 0x2a1f17, plis: 0.0045, revers: 0.05, triangles: 410, evase: 0.007, semelle: 0.014 }), B = new Bati();
  for (const [yy, pen, bou] of [[y.cheville + 0.018, 0.5, true], [haute - 0.092, 0.05, true]]) {
    const t = (yy - y.cheville) / (y.genou - y.cheville), c = [M.cheville[0] + (M.genou[0] - M.cheville[0]) * t, yy, M.cheville[2] + (M.genou[2] - M.cheville[2]) * t], P = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * PI; return rayonVers(b.tout, [c[0] + sin(a) * 0.14, yy + pen * 0.03 * cos(a) * 1, c[2] + cos(a) * 0.14], [c[0], yy + pen * 0.012, c[2]]); }).map((p) => { const u = unite([p[0] - c[0], 0, p[2] - c[2]]); return p.map((q, k) => q + u[k] * 0.0022); });
    const os = () => (yy < 0.2 ? [['shinL', 0.6], ['footL', 0.4]] : [['shinL', 1]]);
    B.tube(P, P.map(() => [0.0085, 0.0034]), { cotes: 4, ferme: true, haut: (i, p) => [p[0] - c[0], 0, p[2] - c[2]], zone: 'cuir:laniere', coul: () => 0x33221a, os, depart: 0.5, trait: 0.5 });
    if (bou) { const p = P[2]; if (yy < 0.2) B.tube([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [p[0] + 0.0045 - j * 0.003, p[1] + i * 0.012, p[2] + 0.003 + j * 0.009]), Array(4).fill(0.0024), { cotes: 4, ferme: true, haut: [1, 0, 0.4], zone: 'laiton:boucle', coul: () => T.laiton, os, trait: 0.3 }); }
  }
  return joindre('pieds', b.piece(), B.piece('s'));
});
export { boite, tube, bruit, zoneBras, min };
