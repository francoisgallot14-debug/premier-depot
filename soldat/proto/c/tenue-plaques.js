// Tenue de plaques : haubert de mailles, plastron à arête, braconnière, gorgerin, spallières, gantelets, harnois de jambe, bassinet, longue cape bleue.
import { ellipsoide, capsule, plan, champ, union, fondre, creuser, garder, miroir, habit, poser, fabriquer, doux, mele, bruit, courbe } from '../../src/render/sculpt.js';
import { MESURES, duBras } from './mesures.js';
import { corps, surEpaule } from './corps.js';
import { crane, surTete } from './tete.js';
import { Bati, unite, fige, rigide, sansCache } from './outils.js';
import { capePiece, fourrure } from './cape.js';
import { surManches, T, Y, def, robe, encolure, etoffe, cuirP, nuance, botte, tourDeTaille, boucle, joindre, dome, plisJambe, surTeteP } from './tenues.js';
import { corsage, gant, rivet, fourreau } from './tenue-cuir.js';

const { sin, cos, PI, hypot, atan2, max, min, abs, exp } = Math;
const memo = {}, garde = (k, fn) => (memo[k] ??= fn());
/** Acier peint : plus clair sur les bosses et les bords, sombre et un peu rouillé dans les creux. */
const acierP = (c = T.acier, s = T.acierSombre) => ({ x, y, z, ao, ny }) => mele(mele(s, 0x4a3a2c, 0.3 * max(0, bruit(x * 31, y * 31, z * 31))), nuance(c, 0.92 + 0.22 * doux(ny, -0.2, 0.8) + 0.12 * bruit(x * 17, y * 17, z * 17)), doux(ao, 0.25, 0.9));
const mailleP = ({ ao, ny }) => mele(0x3b4147, nuance(T.mailles, 1 + 0.15 * doux(ny, 0, 0.8)), doux(ao, 0.2, 0.9));

const harnois = (g) => garde(`h${g}`, () => {
  const y = Y(g), h = g === 'homme', f = h ? 1 : 0.86;
  const cadre = [-0.64, 0.53 * y.k, -0.25, 0.64, y.cou + 0.06, 0.25], drap0 = robe(g, { bas: 0.585, manche: 0.86, ep: 0.01, blouse: 0.0, large: [0.224, 0.19], n: 9, force: 0.024, col: 0.076, graine: 1.3, poignet: 0.002 }), drap = fige(drap0, cadre); drap.pli = drap0.pli;
  const Lb = y.bras + y.avant, coupe = champ((x, yy, z) => { const L = (abs(x) - MESURES[g].epaule[0] - (yy - MESURES[g].epaule[1])) * 0.70711; return max(0.662 * y.k - yy, abs(x) > 0.2 * y.k && yy > y.taille - 0.1 ? L - 0.66 * Lb : -1); });
  const maille = fige(habit(drap, { region: garder(0, coupe, champ((x, yy, z) => hypot(x, z + 0.02) < 0.085 * f && yy > y.cou + 0.02 ? 0.01 : -1)), epaisseur: 0.0062, bord: 0.003, pente: 0.75 }), cadre);
  const reg = corsage(g, () => y.taille - 0.012, { col: 0.094, bras: 0.098 });
  const globe = fondre(0.05, ellipsoide([0, y.poitrine + 0.005, 0.022], [0.172 * f, 0.165 * y.k, h ? 0.142 : 0.136], [-6, 0, 0]), ellipsoide([0, y.poitrine + 0.02, -0.038], [0.17 * f, 0.17 * y.k, 0.122 * f]), ellipsoide([0, y.taille + 0.035, 0.0], [0.151 * f, 0.09, 0.118 * f]), ellipsoide([0, y.poitrine - 0.03, 0.075], [0.03, 0.13 * y.k, 0.098], [-5, 0, 0]).fondu(0.05));
  const plastron = habit(maille, { region: reg, epaisseur: 0.0085, forme: globe, fondu: 0.03, bord: 0.0035, ourlet: { large: 0.0105, epais: 0.0034 }, plis: (x, yy, z) => (z > 0 ? 0.0085 * exp(-abs(x) / 0.011) * doux(yy, y.cou - 0.06, y.poitrine) : 0.004 * exp(-abs(x) / 0.01)) - 0.0022 * (z > 0 ? exp(-(((yy - y.poitrine + 0.085 + 0.9 * abs(x) * (abs(x) < 0.12 ? 1 : 0)) / 0.006) ** 2)) : 0) });
  const n = 4, pas = 0.041 * y.k, haut = y.taille + 0.008, brac = habit(maille, { region: champ((x, yy) => max(yy - haut, haut - n * pas - yy) * 0.9), epaisseur: (x, yy) => 0.009 + 0.012 * doux(haut - yy, 0, n * pas), bord: 0.003, pente: 0.7 });
  return { drap, maille, plastron, brac, haut, pas, tout: union(plastron, brac) };
});
export const torsePlaques = (g) => harnois(g).tout;
/** Où commencent les lames de la braconnière et leur pas : la matière les dessine. */
export const LAMES_TAILLE = (g) => [Y(g).taille + 0.008, 0.041 * Y(g).k];
def('torse/plaques', (g, ref) => {
  const y = Y(g), H = harnois(g), v = union(H.drap, H.maille, H.tout), B = new Bati();
  const p = fabriquer({
    nom: 'torse', champ: v, maille: 0.0058, triangles: 1700, aretes: 40, ao: union(corps(g).corps, v), portee: 0.05, ombre: 0.75, caches: [corps(g).corps], poids: { de: ref, lisse: 0.02 },
    nomZone: 'laine:cotte', couleur: etoffe(T.guede, T.guedeSombre, 0.58 * y.k, y.epaule, 0.2, H.drap.pli),
    importance: (x, yy, z) => (abs(x) > MESURES[g].epaule[0] + 0.06 && yy > y.taille - 0.12 ? 2.4 : 1),
    zones: [
      { nom: 'mailles', champ: H.maille.gonfle(0.0012), couleur: mailleP },
      { nom: 'lames:braconniere', champ: H.brac.gonfle(0.0012), couleur: acierP() },
      { nom: 'acier:plastron', champ: H.plastron.gonfle(0.0012), couleur: ({ x, y: yy, z, ao, ny }) => mele(0x23282c, acierP()({ x, y: yy, z, ao, ny }), 1 - 0.7 * (z > 0 ? 1 : 0) * exp(-(((abs(x) - 0.05 - 0.28 * max(0, yy - y.poitrine + 0.05)) / 0.0045) ** 2)) * doux(yy, y.taille + 0.02, y.taille + 0.06)) },
      { nom: 'laiton:bord', champ: garder(0, H.plastron.gonfle(0.0012), H.plastron.lisiere(0.0095), plan([0, -1, 0], -y.taille - 0.03)), couleur: T.laiton },
    ],
  });
  const bas = tourDeTaille(union(H.maille, H.tout), y.taille - 0.004, { large: 0.0075, epais: 0.0055, cotes: 4, n: 18, zone: 'laiton:bord', coul: () => T.laiton }).P;   // le bourrelet qui finit le plastron
  B.tube(bas, bas.map(() => [0.0075, 0.0055]), { cotes: 4, ferme: true, haut: (i, p) => unite([p[0], 0, p[2]]), zone: 'laiton:bord', coul: () => T.laiton, os: () => [['spine', 0.6], ['hips', 0.4]], depart: 0.5 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) rivet(B, H.brac, [s * 0.09, H.haut - (i + 0.62) * H.pas, 0.15], 0.0045, T.laiton, 'laiton:rivet', () => [['hips', 0.7], ['spine', 0.3]]);
  rigide(p, ['acier:plastron', 'laiton:bord'], (o) => (/^(arm|epauliere|neck|fore)/.test(o) ? 'chest' : o)); rigide(p, ['lames:braconniere'], (o) => (/^thigh/.test(o) ? 'hips' : o));
  return joindre('torse', sansCache(p, union(corps(g).corps, v)), B.piece('r'));
});
def('cou/plaques', (g, ref) => {   // gorgerin à deux lames
  const y = Y(g), h = g === 'homme' ? 1 : 0.86, M = MESURES[g], ax = (yy) => M.neck[2] + 0.006 + 0.12 * (yy - y.cou), R = (yy) => 0.0755 * h + 0.42 * max(0, y.cou + 0.012 - yy) + 0.06 * max(0, yy - y.cou - 0.035);
  const co = (e, a, b) => champ((x, yy, z) => { const q = hypot(x, (z - ax(yy)) * 0.96); return max((q - R(yy) - e) * 0.85, a - yy + 0.12 * (z > 0 ? -z : 0) + 0.0, yy - b - 0.1 * z); }, { boite: [-0.2, y.cou - 0.1, -0.2, 0.2, y.cou + 0.09, 0.2] });
  const bas = co(0.004, y.cou - 0.052, y.cou + 0.018), haut = co(0, y.cou - 0.02, y.cou + 0.052), rou = champ((x, yy, z) => hypot(hypot(x, (z - ax(yy)) * 0.96) - R(yy) - 0.0005, yy - (y.cou + 0.052 + 0.1 * z)) - 0.0045, { boite: [-0.2, y.cou, -0.2, 0.2, y.cou + 0.09, 0.2] });
  const v = creuser(0.002, union(bas, haut, rou), champ((x, yy, z) => (hypot(x, (z - ax(yy)) * 0.96) - R(yy) + 0.008) * 0.9 + (yy < y.cou + 0.0 ? 1 : 0), { boite: [-0.15, y.cou, -0.15, 0.15, y.cou + 0.1, 0.15] }));
  return fabriquer({ nom: 'cou', champ: v, maille: 0.0044, triangles: 400, aretes: 40, ao: union(v, corps(g).cou), portee: 0.03, nomZone: 'acier:gorgerin', couleur: acierP(), zones: [{ nom: 'laiton:bord', champ: rou.gonfle(0.0015), couleur: T.laiton }], poids: { de: ref, lisse: 0.02 } });
});
/** Les quatre lames de la spallière gauche, du col vers le bras : basses et larges, pas en boule. */
const LAMES = (g) => garde(`lames${g}`, () => [[[-0.002, -0.02, 0.002], [0.101, 0.08, 0.1], -0.05], [[0.012, -0.066, 0.002], [0.087, 0.084, 0.091], -0.09], [[0.012, -0.102, 0.002], [0.08, 0.082, 0.083], -0.129], [[0.011, -0.136, 0.001], [0.0725, 0.08, 0.075], -0.166]].map(([c, r, b]) => dome(g, c, r, b)));
def('epaules/plaques', (g) => {
  const E = MESURES[g].epaule, k = Y(g).k * (g === 'homme' ? 1 : 0.9), Lk = (x, yy) => ((abs(x) - E[0] - (yy - E[1])) * 0.70711) / k;
  const D = LAMES(g);
  const arete = (x, yy, z) => 0.0045 * exp(-abs(z - E[2]) / 0.009) * doux(Lk(x, yy), -0.06, 0.0), v = habit(union(...D), { region: champ(() => -1), epaisseur: 0.0005, plis: arete, bord: 0.001, pente: 0.8 }), B = new Bati();
  const p = fabriquer({ nom: 'epaules', champ: v, maille: 0.0046, triangles: 350, aretes: 40, ao: v, portee: 0.03, ombre: 0.75, nomZone: 'acier:spalliere', couleur: acierP(), zones: [[0.0385, 0.0475], [0.0795, 0.0885], [0.1195, 0.1285], [0.1565, 0.168]].map(([a, b], i) => ({ nom: i === 0 || i === 3 ? 'laiton:bord' : 'acier:bord', champ: champ((x, yy) => { const l = Lk(x, yy); return max(a - l, l - b); }), couleur: i === 0 || i === 3 ? T.laiton : nuance(T.acier, 1.25) })), poids: { seul: 'epauliereL' } });
  for (const [l, r] of [[0.032, 0.1], [0.074, 0.093], [0.114, 0.086]]) for (const a of [-0.85, 0.85]) rivet(B, v, duBras(g, [cos(a) * r * k, -l * k, sin(a) * r * k]), 0.005, T.laiton, 'laiton:rivet', () => [['epauliereL', 1]]);
  return joindre('epaules', p, B.piece('r'));
});
def('dos/plaques', (g, ref) => {
  const y = Y(g), B = capePiece(g, { long: 1.12 * y.k, bas: 0.43, recul: 0.2, coul: T.guede, sombre: T.guedeSombre, revers: 0x6b6355, lisere: 0x80693f, plisN: 5, graine: 1.9, dessous: union(harnois(g).maille, harnois(g).plastron) });
  fourrure(g, B, { dessous: fige(union(harnois(g).maille, harnois(g).plastron, miroir(LAMES(g)[0])), [-0.3, y.epaule - 0.22, -0.24, 0.3, y.cou + 0.08, 0.24], 0.006), metal: T.laiton }).suivre(ref);
  return B.piece('dos');
});
def('tete/plaques', (g) => {   // bassinet ouvert, pointe vers l'arrière, camail court dans la nuque
  const c0 = fondre(0.03, crane.gonfle(0.0155), ellipsoide([0, 0.215, -0.036], [0.056, 0.074, 0.07], [-14, 0, 0]), miroir(ellipsoide([0.05, 0.1, -0.012], [0.041, 0.075, 0.066])));
  const ouvert = champ((x, y, z) => { const a = abs(x), haut = 0.1865 - 1.6 * max(0, a - 0.034) ** 1.35 * 6, cote = 0.0685 - 0.12 * max(0, 0.13 - y); return max(y - haut, a - cote, 0.02 + 0.35 * max(0, 0.1 - y) - z); });
  const coque = garder(0.003, c0, champ((x, y, z) => 0.036 + 0.18 * max(0, z + 0.02) - y, { boite: [-0.14, 0.02, -0.18, 0.14, 0.32, 0.14] })), creux = fondre(0.03, crane.gonfle(0.0075), miroir(ellipsoide([0.044, 0.075, -0.012], [0.036, 0.085, 0.055])));
  const bord = champ((x, y, z) => hypot(ouvert.d(x, y, z), c0.d(x, y, z) + 0.001) - 0.0042, { boite: [-0.14, 0.02, -0.18, 0.14, 0.32, 0.14] }), arete = habit(coque, { region: champ(() => -1), epaisseur: 0.0004, plis: (x, y) => 0.0052 * exp(-abs(x) / 0.007) * doux(y, 0.16, 0.2), bord: 0.001, pente: 0.8 });
  const v = creuser(0.0015, arete, ouvert, creux), tout = union(v, garder(0, bord, champ((x, y) => 0.036 - y))), V = surTete(g, tout), B = new Bati(), M = MESURES[g], loc = (x, y, z) => [x / M.tete, (y - M.yTete) / M.tete, (z - M.zTete) / M.tete];
  for (let i = 0; i < 10; i++) { const a = -2.4 + (i / 9) * 4.8, p = [sin(a) * 0.12, abs(a) < 0.6 ? 0.197 : 0.052, -0.01 + cos(a) * 0.13]; if (abs(a) > 0.6 && p[2] > 0.03) continue; rivet(B, V, surTeteP(g, p), 0.0045, T.laiton, 'laiton:rivet', () => [['head', 1]]); }
  return joindre('tete', fabriquer({ nom: 'tete', champ: V, maille: 0.0042, triangles: 620, aretes: 40, ao: V, portee: 0.05, ombre: 0.8, nomZone: 'acier:bassinet', couleur: acierP(), zones: [{ nom: 'cuir:dedans', champ: champ((x, y, z) => creux.d(...loc(x, y, z)) - 0.0018), couleur: 0x2a2019 }, { nom: 'laiton:bord', champ: champ((x, y, z) => bord.d(...loc(x, y, z)) - 0.0012), couleur: T.laiton }], poids: { seul: 'head' } }), B.piece('r'));
});
def('mains/plaques', (g, ref) => {
  const y = Y(g), H = harnois(g), k = y.k * (g === 'homme' ? 1 : 0.92), B0 = -y.bras, L = y.avant;
  const canon = surEpaule(g, garder(0.003, fondre(0.02, capsule([0.004, B0 - 0.05 * k, 0.002], [0.001, B0 - L + 0.02, 0.001], 0.0525 * k, 0.0345 * k), ellipsoide([0.008, B0 - 0.08 * k, 0.004], [0.053 * k, 0.07 * k, 0.05 * k])), plan([0, 1, 0], B0 - 0.055 * k), plan([0, -1, 0], -(B0 - L + 0.035))));
  const cou = surEpaule(g, union(garder(0.004, ellipsoide([0.004, B0, -0.012 * k], [0.053 * k, 0.056 * k, 0.057 * k]), champ((x, yy, z) => z - 0.03 * k)), garder(0.003, ellipsoide([0.05 * k, B0, 0.004], [0.014 * k, 0.05 * k, 0.052 * k]), champ((x) => 0.03 * k - x))));
  const c = gant(g, ref, { ep: 0.0052, manchette: [0.037, 0.057, 0.074], zone: 'acier:gantelet', coul: acierP(), bord: ['laiton:bord', T.laiton], doigt: (t) => nuance(T.acier, 0.72 + 0.4 * abs(sin(t * 9.4))), zoneDoigt: 'acier:doigts', ecailles: true, triangles: 215, forme: (P, q) => [ellipsoide([0.014 * q, P - 0.05 * q, 0.002], [0.0125 * q, 0.052 * q, 0.042 * q])] });
  const v = union(canon, cou), p = fabriquer({ nom: 'canon', champ: v, maille: 0.005, triangles: 230, aretes: 40, ao: union(v, H.maille), portee: 0.03, nomZone: 'acier:canon', couleur: acierP(), zones: [{ nom: 'laiton:bord', champ: champ((x, yy) => abs((abs(x) - MESURES[g].epaule[0] - (yy - MESURES[g].epaule[1])) * 0.70711 + B0 - 0.0595 * k) - 0.0045), couleur: T.laiton }], poids: { seul: 'foreL' } });
  return joindre('mains', c.piece(), c.B.piece('d'), p);
});
def('taille/plaques', (g, ref) => {
  const y = Y(g), H = harnois(g), dessus = union(H.maille, H.tout), { B, P } = tourDeTaille(dessus, y.taille - 0.05 * y.k, { large: 0.0195, epais: 0.0045, cotes: 4, n: 24, penche: -0.022, incl: 0.02, coul: () => nuance(0x34261d, 1) }), p = P[0], n = P.length;
  boucle(B, [p[0], p[1], p[2] + 0.004], 0.02, 0.024);
  for (const i of [2, 3, 5, 6, 18, 19, 21, 22]) { const q = P[i], u = unite([q[0], 0, q[2]]), s = 0.0125; B.bloc([[-s, 0], [0, -s], [s, 0], [0, s]], 0.002, 0.008, (a, b, c) => [q[0] + u[0] * c + u[2] * a, q[1] + b, q[2] + u[2] * c - u[0] * a], { coul: () => T.laiton, zone: 'laiton:plaque', os: () => null, trait: 0.4 }); }
  B.tube([[p[0] + 0.018, p[1] - 0.004, p[2] + 0.005], [p[0] + 0.036, p[1] - 0.045, p[2] + 0.012], [p[0] + 0.04, p[1] - 0.13, p[2] + 0.022], [p[0] + 0.041, p[1] - 0.18, p[2] + 0.028]], [[0.013, 0.0035], [0.0135, 0.0034], [0.013, 0.0034], [0.009, 0.004]], { cotes: 4, haut: [0.1, 0, 1], zone: (i) => (i === 3 ? 'laiton:bout' : 'cuir:ceinture'), coul: (i) => (i === 3 ? T.laiton : 0x34261d), os: (i) => (i < 2 ? [['hips', 1]] : [['hips', 0.75], ['thighL', 0.25]]), depart: 0.5 });
  const t = P[Math.round(n * 0.25)];
  fourreau(B, [[t[0] + 0.02, t[1] - 0.002, t[2] + 0.02], [t[0] + 0.042, t[1] - 0.16, t[2] - 0.01], [t[0] + 0.062, t[1] - 0.36, t[2] - 0.05], [t[0] + 0.078, t[1] - 0.58, t[2] - 0.095]], { coul: 0x26303c, metal: T.laiton }); B.suivre(ref);
  const T0 = B.piece('taille'); return rigide(T0, T0.zones, (o) => (/^thigh/.test(o) ? 'hips' : o));
});
def('jambes/plaques', (g, ref) => {
  const C = corps(g), y = Y(g), M = MESURES[g], h = g === 'homme' ? 1 : 0.95, gx = M.genou[0], cuisse = garder(0, plan([0, 1, 0], 0.72 * y.k), plan([0, -1, 0], -y.cheville - 0.04));
  const v = habit(fondre(0.03, C.jambe, C.torse), { region: cuisse, epaisseur: 0.007, plis: plisJambe(g, [[y.genou + 0.2, y.genou + 0.02, 0.05, 0.003]]), bord: 0.003, pente: 0.8 });
  const X = (yy) => { const t = yy > y.genou ? (yy - y.genou) / (M.hanche[1] - y.genou) : (y.genou - yy) / (y.genou - y.cheville), A = M.genou, D = yy > y.genou ? M.hanche : M.cheville; return A[0] + (D[0] - A[0]) * t; };
  const cuissot = habit(v, { region: champ((x, yy, z) => max(yy - 0.715 * y.k - 0.05 * (abs(x) - X(yy)), y.genou + 0.052 - yy, -0.026 - z + 0.35 * max(0, X(yy) - abs(x)))), epaisseur: 0.0085, plis: (x, yy, z) => (z > 0 ? 0.0045 * exp(-abs(abs(x) - X(yy) - 0.004) / 0.008) : 0), bord: 0.003, ourlet: { large: 0.008, epais: 0.0026 }, pente: 0.8 });
  const greve = habit(v, { region: champ((x, yy) => max(yy - y.genou + 0.05, y.cheville + 0.028 - yy)), epaisseur: 0.0085, plis: (x, yy, z) => (z > 0 ? 0.0055 * exp(-abs(abs(x) - X(yy) - 0.002) / 0.007) : 0), bord: 0.003, ourlet: { large: 0.0075, epais: 0.0024 }, pente: 0.8 });
  const ge = miroir(union(garder(0.004, ellipsoide([gx + 0.002, y.genou + 0.01, 0.02], [0.0665 * h, 0.066, 0.065], [-4, 0, 0]), champ((x, yy, z) => -0.004 - z)), garder(0.003, ellipsoide([gx + 0.062 * h, y.genou + 0.006, 0.006], [0.0125, 0.046, 0.045]), champ((x) => gx + 0.042 * h - x)), ellipsoide([gx + 0.002, y.genou + 0.012, 0.074], [0.008, 0.044, 0.016])).fondu(0.004));
  return fabriquer({ nom: 'jambes', champ: union(v, cuissot, greve, ge), maille: 0.0052, triangles: 1060, aretes: 40, ao: union(v, cuissot, greve, ge), portee: 0.04, ombre: 0.75, nomZone: 'mailles:chausses', couleur: mailleP, zones: [{ nom: 'acier:greve', champ: greve.gonfle(0.0012), couleur: acierP() }, { nom: 'acier:cuissot', champ: cuissot.gonfle(0.0012), couleur: acierP() }, { nom: 'acier:genou', champ: ge.gonfle(0.0012), couleur: acierP() }], poids: { de: ref, lisse: 0.01 } });
});
def('pieds/plaques', (g, ref) => {
  const y = Y(g), z0 = MESURES[g].cheville[2], b = botte(g, ref, { haute: y.cheville + 0.045, ep: 0.0075, coul: T.acier, plis: 0, triangles: 420, evase: 0.004, semelle: 0.012, pointe: 0.022, zone: 'acier:soleret' }), pas = 0.026, t = (z) => (z - z0 - 0.02) / pas;
  const v = habit(b.tout, { region: champ((x, yy, z) => max(0.014 - yy, z0 + 0.02 - z)), epaisseur: (x, yy, z) => { const q = t(z); return 0.0012 + 0.0042 * (1 - (q - Math.floor(q))); }, bord: 0.0015, pente: 0.6 }), tout = union(b.tout, v);
  return b.piece({ champ: tout, ao: tout, aretes: 40, couleur: ({ x, y: yy, z, ao, ny }) => { const q = t(z), f = q - Math.floor(q); return mele(0x23282c, acierP()({ x, y: yy, z, ao, ny }), z > z0 + 0.02 ? 0.3 + 0.7 * doux(f, 0.0, 0.2) * doux(f, 1.0, 0.9) : 1); } });
});
export { creuser, encolure, cuirP };
