// Le corps sous les habits : homme et femme. Tout vient de quelques volumes fondus, puis les habits l'épaississent.
import { ellipsoide, capsule, boule, tube, boite, plan, champ, fondre, garder, miroir, union } from '../../src/render/sculpt.js';
import { MESURES, ANGLE_BRAS } from './mesures.js';

/** Un bras complet dans son repère : épaule à l'origine, il pend le long de -y, le pouce vers +z, la paume vers -x. */
function brasPendant(g) {
  const M = MESURES[g], B = -M.bras, P = B - M.avant, h = g === 'homme', r = h ? 1 : 0.82, l = M.bras / 0.288;
  return fondre(0.028,
    capsule([0, 0, 0], [0, B, 0], 0.046 * r, 0.036 * r),
    ellipsoide([0.01, -0.035 * l, 0], [0.05 * r, 0.082 * l, 0.056 * r]).fondu(0.04),            // deltoïde
    ellipsoide([-0.004, -0.16 * l, 0.014 * r], [0.036 * r, 0.082 * l, 0.036 * r]).fondu(0.035),   // biceps
    ellipsoide([0.004, -0.14 * l, -0.018 * r], [0.036 * r, 0.09 * l, 0.034 * r]).fondu(0.035),    // triceps
    ellipsoide([0, B, -0.008], [0.033 * r, 0.04, 0.036 * r]),                                      // coude
    capsule([0, B, 0], [0, P, 0], 0.035 * r, 0.023 * r),
    ellipsoide([0.006, B - 0.066 * l, 0.004], [0.041 * r, 0.082 * l, 0.038 * r]).fondu(0.035),    // muscles de l'avant-bras
    ellipsoide([0, P + 0.006, 0.001], [0.0205 * r, 0.036, 0.0285 * r]));                          // poignet, plat
}
/** La paume (sans les doigts), même repère. s : taille. */
export function paume(g, gonfle = 0) {
  const M = MESURES[g], P = -M.bras - M.avant, s = (M.taille / 1.8) * (g === 'homme' ? 1 : 0.95);
  return fondre(0.014,
    ellipsoide([0, P + 0.004, 0.001], [0.0195 * s, 0.034, 0.027 * s]),
    boite([0.001, P - 0.053 * s, 0.001], [0.0135 * s, 0.043 * s, 0.0385 * s], 0.013 * s).fondu(0.02),
    ellipsoide([-0.008 * s, P - 0.036 * s, 0.024 * s], [0.0145 * s, 0.032 * s, 0.018 * s], [18, 0, 0]),   // base du pouce
    ellipsoide([-0.006 * s, P - 0.055 * s, -0.024 * s], [0.012 * s, 0.034 * s, 0.014 * s]),
    ellipsoide([0.004 * s, P - 0.09 * s, 0.001], [0.0125 * s, 0.014 * s, 0.038 * s])).gonfle(gonfle);       // articulations
}
/** Place un volume du bras pendant sur le corps (côté gauche). */
export const surEpaule = (g, v) => v.tourne(0, 0, ANGLE_BRAS, [0, 0, 0]).bouge(...MESURES[g].epaule);

function jambe(g) {
  const { hanche: H, genou: G, cheville: C } = MESURES[g], h = g === 'homme', r = h ? 1 : 0.96, m = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const cu = (t, dx, dz) => { const p = m(H, G, t); return [p[0] + dx, p[1], p[2] + dz]; }, ti = (t, dx, dz) => { const p = m(G, C, t); return [p[0] + dx, p[1], p[2] + dz]; };
  const large = h ? 0.074 : 0.079;
  return fondre(0.035,
    capsule([H[0], H[1] - 0.02, H[2]], [G[0], G[1] + 0.03, G[2]], large, 0.05 * r),
    ellipsoide(cu(0.42, 0.004, 0.026), [0.058 * r, 0.155, 0.05], [2, 0, 2]).fondu(0.05),       // quadriceps
    ellipsoide(cu(0.5, 0, -0.026), [0.055 * r, 0.15, 0.045], [-2, 0, 0]).fondu(0.05),           // arrière de la cuisse
    ellipsoide(cu(0.16, -0.022, 0.002), [0.05 * r, 0.11, 0.062]).fondu(0.05),                     // intérieur
    ellipsoide([G[0], G[1] + 0.008, G[2] + 0.024], [0.037 * r, 0.046, 0.032]),                    // rotule
    ellipsoide([G[0], G[1] - 0.045, G[2] + 0.022], [0.026 * r, 0.028, 0.022]),
    capsule([G[0], G[1], G[2]], [C[0], C[1] + 0.02, C[2]], 0.047 * r, 0.03 * r),
    ellipsoide(ti(0.27, -0.01, -0.03), [0.036 * r, 0.098, 0.036], [4, 0, 0]).fondu(0.04),       // mollet, dedans
    ellipsoide(ti(0.24, 0.015, -0.026), [0.034 * r, 0.09, 0.034], [4, 0, 0]).fondu(0.04),
    ellipsoide(ti(0.3, 0.0, 0.014), [0.03 * r, 0.12, 0.024]).fondu(0.04),                          // tibia
    miroirX(ellipsoide([C[0] + 0.027 * r, C[1] + 0.012, C[2]], [0.012, 0.016, 0.015]), C[0]));     // malléoles
}
const miroirX = (v, x) => union(v, v.bouge(-x, 0, 0).reflet().bouge(x, 0, 0));
/** Pied nu, posé à plat. */
export function pied(g) {
  const { cheville: C } = MESURES[g], s = MESURES[g].taille / 1.8 * (g === 'homme' ? 1 : 0.95), x = C[0] + 0.004, z = C[2];
  const orteil = (dx, l, r) => capsule([x + dx, r + 0.001, z + (0.135 + l * 0.45) * s], [x + dx * 1.12, r * 0.95, z + (0.16 + l) * s], r, r * 0.86);
  return fondre(0.024,
    capsule([x - 0.004, C[1], z], [x - 0.002, 0.045 * s, z - 0.012], 0.031 * s, 0.033 * s),
    ellipsoide([x, 0.032 * s, z - 0.026 * s], [0.032 * s, 0.032 * s, 0.036 * s]),                      // talon
    capsule([x - 0.004, 0.052 * s, z + 0.022 * s], [x - 0.004, 0.024 * s, z + 0.12 * s], 0.036 * s, 0.022 * s).fondu(0.03),
    ellipsoide([x + 0.012, 0.022 * s, z + 0.085 * s], [0.034 * s, 0.02 * s, 0.06 * s]).fondu(0.03),
    ellipsoide([x, 0.024 * s, z + 0.128 * s], [0.045 * s, 0.021 * s, 0.032 * s], [0, 8, 0]),
    orteil(-0.029 * s, 0.03, 0.0145 * s).fondu(0.008), orteil(-0.006 * s, 0.033, 0.0105 * s).fondu(0.007), orteil(0.0125 * s, 0.026, 0.01 * s).fondu(0.007),
    orteil(0.0295 * s, 0.016, 0.0095 * s).fondu(0.007), orteil(0.0445 * s, 0.002, 0.0092 * s).fondu(0.007)).et(plan([0, -1, 0], 0), 0.004);
}

function torse(g) {
  if (g === 'homme') {
    return fondre(0.06,
      ellipsoide([0, 1.285, -0.012], [0.166, 0.185, 0.115]),                                     // cage thoracique
      ellipsoide([0, 1.355, -0.02], [0.172, 0.1, 0.1]).fondu(0.05),
      miroir(ellipsoide([0.082, 1.335, 0.06], [0.08, 0.06, 0.04], [-14, 14, -8])).fondu(0.035),   // pectoraux
      miroir(ellipsoide([0.115, 1.27, -0.04], [0.05, 0.12, 0.06], [0, 0, 10])).fondu(0.05),       // grand dorsal
      ellipsoide([0, 1.09, 0], [0.138, 0.13, 0.098]).fondu(0.07),                                 // taille
      ellipsoide([0, 0.955, -0.008], [0.158, 0.1, 0.108]).fondu(0.07),                             // bassin
      miroir(ellipsoide([0.074, 0.91, -0.058], [0.078, 0.085, 0.066])).fondu(0.05),               // fessiers
      miroir(tube([[0.024, 1.528, -0.036], [0.082, 1.47, -0.034], [0.164, 1.434, -0.024]], [0.035, 0.035, 0.04])).fondu(0.04),   // trapèzes
      miroir(tube([[0.012, 1.44, 0.03], [0.08, 1.452, 0.03], [0.15, 1.446, -0.002]], [0.012, 0.012, 0.014])).fondu(0.03));      // clavicules
  }
  return fondre(0.06,
    ellipsoide([0, 1.215, -0.014], [0.138, 0.165, 0.098]),
    ellipsoide([0, 1.29, -0.022], [0.146, 0.085, 0.084]).fondu(0.05),
    miroir(ellipsoide([0.062, 1.235, 0.056], [0.066, 0.062, 0.046], [-6, 10, 0])).fondu(0.045),    // poitrine, tenue par l'habit
    miroir(ellipsoide([0.09, 1.2, -0.036], [0.044, 0.11, 0.054], [0, 0, 9])).fondu(0.05),
    ellipsoide([0, 1.045, -0.002], [0.115, 0.12, 0.084]).fondu(0.07),
    ellipsoide([0, 0.915, -0.008], [0.163, 0.1, 0.106]).fondu(0.075),
    miroir(ellipsoide([0.078, 0.865, -0.05], [0.082, 0.09, 0.066])).fondu(0.05),
    miroir(tube([[0.016, 1.436, -0.038], [0.066, 1.384, -0.034], [0.135, 1.354, -0.026]], [0.022, 0.026, 0.032])).fondu(0.036),
    miroir(tube([[0.011, 1.362, 0.02], [0.068, 1.373, 0.022], [0.125, 1.364, -0.006]], [0.01, 0.01, 0.012])).fondu(0.028));
}
function cou(g) {
  const M = MESURES[g], h = g === 'homme', N = M.neck, r = h ? 0.86 : 0.66;
  return fondre(0.03,
    capsule([0, N[1] - 0.05, N[2] + 0.006], [0, N[1] + 0.12, N[2] + 0.022], 0.053 * r, 0.042 * r),
    miroir(tube([[0.012, N[1] - 0.038, N[2] + 0.066], [0.036 * r, N[1] + 0.03, N[2] + 0.02 + 0.032 * r], [0.04 * r, N[1] + 0.105, N[2] + 0.01]], [0.0105, 0.011, 0.011])).fondu(0.018),   // sterno-mastoïdiens
    ...(h ? [ellipsoide([0, N[1] + 0.036, N[2] + 0.062], [0.01, 0.018, 0.011]).fondu(0.022)] : []));
}

/** Tête simplifiée, pour les poids d'os et les ombres (la vraie est dans tete.js). */
function teteSimple(g) {
  const M = MESURES[g], s = M.tete, y = M.yTete, z = M.zTete;
  return fondre(0.05, ellipsoide([0, y + 0.165 * s, z - 0.01 * s], [0.078 * s, 0.086 * s, 0.098 * s]), ellipsoide([0, y + 0.075 * s, z + 0.03 * s], [0.058 * s, 0.075 * s, 0.062 * s]));
}

const memo = {};
/** Tous les volumes d'un genre : { bras, jambe, torse, cou, main, corps, tronc } (bras et jambes des deux côtés). */
export function corps(g) {
  if (memo[g]) return memo[g];
  const C = {};
  C.brasG = surEpaule(g, brasPendant(g)); C.bras = miroir(C.brasG);
  C.paumeG = surEpaule(g, paume(g));
  const P = -MESURES[g].bras - MESURES[g].avant, s = MESURES[g].taille / 1.8;
  C.mainG = fondre(0.012, C.paumeG, surEpaule(g, boite([-0.008, P - 0.128 * s, 0], [0.013, 0.042 * s, 0.038 * s], 0.012)), surEpaule(g, capsule([-0.01, P - 0.03 * s, 0.03 * s], [-0.018, P - 0.09 * s, 0.062 * s], 0.012, 0.01)));   // main simplifiée
  C.jambeG = jambe(g); C.jambe = miroir(C.jambeG, 0.012);
  C.piedG = pied(g); C.pied = miroir(C.piedG);
  C.torse = torse(g); C.cou = cou(g); C.tete = teteSimple(g);
  C.tronc = fondre(0.05, C.torse, C.cou.fondu(0.034), miroir(garder(0.02, C.brasG, champ((x, y, z) => Math.hypot(x - MESURES[g].epaule[0], y - MESURES[g].epaule[1], z) - 0.2))).fondu(0.055));
  C.corps = fondre(0.045, C.torse, C.jambe.fondu(0.055), C.bras.fondu(0.055), C.cou.fondu(0.045), C.pied.fondu(0.03));
  C.entier = fondre(0.02, C.corps, miroir(C.mainG).fondu(0.015), C.tete.fondu(0.04));
  return (memo[g] = C);
}
export { boule, ellipsoide };
