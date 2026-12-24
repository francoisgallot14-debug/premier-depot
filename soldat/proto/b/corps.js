// Le corps nu (jamais montré tel quel) : squelette et volumes de l'homme et de la femme.
// Pose de repos : bras écartés à 45°, jambes droites. Chaque os a son axe −y le long du membre, comme dans hero.js :
// un bras ou une jambe sans rotation pend tout droit.
import * as THREE from 'three';
import { ellipsoide, capsule, boite, tube, fondre, miroir, garder, plan } from '../../src/render/sculpt.js';
import { RAC, v3 } from './outils.js';

const QU = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

/** Toutes les mesures, en mètres. */
export const MESURES = {
  homme: {
    haut: 1.82, tete: 1.13, yeux: 1.645, zTete: 0.002,
    hips: 0.95, spine: 1.055, chest: 1.2, neck: [0, 1.445, -0.028], head: [0, 1.555, -0.012],
    epaule: [0.186, 1.39, -0.014], bras: 0.285, avant: 0.25,
    hanche: [0.094, 0.925, 0], genou: [0.112, 0.505, 0.012], cheville: [0.128, 0.092, -0.014], pied: 0.265,
    main: 1.06,
  },
  femme: {
    haut: 1.74, tete: 1.09, yeux: 1.571, zTete: 0.004,
    hips: 0.925, spine: 1.03, chest: 1.155, neck: [0, 1.385, -0.026], head: [0, 1.485, -0.012],
    epaule: [0.153, 1.327, -0.014], bras: 0.268, avant: 0.236,
    hanche: [0.09, 0.9, 0], genou: [0.1, 0.49, 0.012], cheville: [0.11, 0.088, -0.014], pied: 0.238,
    main: 0.94,
  },
};

/** Points du bras gauche, à 45° : t le long du bras depuis l'épaule, u vers l'extérieur, v vers l'avant. */
export const brasDe = (M) => (t, u = 0, v = 0) => [M.epaule[0] + (t + u) * RAC, M.epaule[1] + (u - t) * RAC, M.epaule[2] + v];
/** Place un volume dessiné dans le repère de la main gauche (−y : doigts, +x : dos de la main, +z : pouce). */
export function aLaMain(M, volume) { const p = brasDe(M)(M.bras + M.avant); return volume.echelle(M.main, [0, 0, 0]).tourne(0, 0, 45, [0, 0, 0]).bouge(...p); }
/** Place un volume dessiné dans le repère de la tête (origine : entre les yeux). */
export const aLaTete = (M, volume) => volume.echelle(M.tete, [0, 0, 0]).bouge(0, M.yeux, M.zTete);

// ───────── Squelette ─────────

export function squeletteDe(genre) {
  const M = MESURES[genre], os = [], monde = {};
  const ajoute = (name, parent, p, q = new THREE.Quaternion(), plus = {}) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(1, 1, 1));
    const l = parent ? monde[parent].clone().invert().multiply(m) : m, pos = new THREE.Vector3(), rot = new THREE.Quaternion();
    l.decompose(pos, rot, new THREE.Vector3());
    const e = new THREE.Euler().setFromQuaternion(rot);
    monde[name] = m;
    os.push({ name, ...(parent && { parent }), pos: pos.toArray(), rot: [e.x, e.y, e.z], ...plus });
  };
  ajoute('root', null, [0, 0, 0], undefined, { poids: false });
  ajoute('hips', 'root', [0, M.hips, 0]);
  ajoute('spine', 'hips', [0, M.spine, 0]);
  ajoute('chest', 'spine', [0, M.chest, 0]);
  ajoute('neck', 'chest', M.neck);
  ajoute('head', 'neck', M.head, undefined, { bout: [0, 0.2, 0.01] });
  const T = (x, y, z) => [x * M.tete, M.yeux + y * M.tete, M.zTete + z * M.tete];
  ajoute('eyes', 'head', T(0, 0, 0.06), undefined, { poids: false });
  for (const [c, k] of [['R', -1], ['L', 1]]) {
    const s = { poids: false }, bras = brasDe(M), m = (p) => [p[0] * k, p[1], p[2]], q = QU(0, 0, (Math.PI / 4) * k);
    ajoute(`brow${c}`, 'head', T(0.04 * k, 0.034, 0.09), undefined, s);
    ajoute(`lid${c}`, 'head', T(0.0405 * k, -0.001, 0.0535), undefined, s);        // paupière du haut
    ajoute(`eye${c}`, 'head', T(0.0405 * k, -0.001, 0.0535), undefined, s);        // regard
    ajoute(`mouth${c}`, 'head', T(0.025 * k, -0.073, 0.085), undefined, s);  // coin de la bouche
    ajoute(`arm${c}`, 'chest', m(bras(0)), q);
    ajoute(`pad${c}`, 'chest', m(bras(0)), q, s);                            // épaulière : suit le bras à moitié
    ajoute(`fore${c}`, `arm${c}`, m(bras(M.bras)), q);
    ajoute(`hand${c}`, `fore${c}`, m(bras(M.bras + M.avant)), q, { bout: [0, -0.12 * M.main, 0] });
    const h = (x, y, z) => { const t = M.bras + M.avant - y * M.main; return m(bras(t, x * M.main, z * M.main)); };
    ajoute(`fing${c}`, `hand${c}`, h(0, -0.09, 0), q, s);
    ajoute(`fing2${c}`, `fing${c}`, h(-0.004, -0.126, 0), q, s);
    ajoute(`thumb${c}`, `hand${c}`, h(-0.004, -0.034, 0.03), q, s);
    ajoute(c === 'R' ? 'sword' : 'shield', `hand${c}`, h(-0.024, -0.082, 0), q, s);
    // jambe
    const dir = (a, b) => { const d = v3.unite(v3.moins(b, a)); return QU(Math.atan2(-d[2], -d[1]), 0, Math.asin(d[0]) * k); };
    ajoute(`thigh${c}`, 'hips', m(M.hanche), dir(M.hanche, M.genou));
    ajoute(`shin${c}`, `thigh${c}`, m(M.genou), dir(M.genou, M.cheville));
    ajoute(`foot${c}`, `shin${c}`, m(M.cheville), undefined, { bout: [0, -M.cheville[1] * 0.62, 0.15] });
  }
  // cape : 3 colonnes de 4 os ; cheveux longs : une chaîne au milieu et deux tresses
  for (const [n, k] of [['L', 1], ['C', 0], ['R', -1]]) {
    for (let j = 0; j < 4; j++) ajoute(`cape${n}${j}`, j ? `cape${n}${j - 1}` : 'chest', [k * (0.13 + 0.035 * j), M.epaule[1] + 0.02 - 0.2 * j, -0.13 - 0.02 * j], undefined, { poids: false });
  }
  for (let j = 0; j < 3; j++) ajoute(`hair${j}`, j ? `hair${j - 1}` : 'head', T(0, 0.0 - 0.12 * j, -0.125), undefined, { poids: false });
  for (const [c, k] of [['L', 1], ['R', -1]]) for (let j = 0; j < 3; j++) ajoute(`braid${c}${j}`, j ? `braid${c}${j - 1}` : 'head', T(0.07 * k, -0.05 - 0.11 * j, -0.1), undefined, { poids: false });
  ajoute('helmet', 'chest', [0, M.epaule[1], 0], undefined, { poids: false });   // casque tenu sous le bras
  const place = (name) => new THREE.Vector3().setFromMatrixPosition(monde[name]).toArray();
  return { os, monde, place, M };
}

// ───────── Main gauche, à plat dans son repère : −y vers les doigts, paume vers −x, pouce vers +z ─────────

const DOIGTS = [[0.0305, -0.088, 0.076, 0.0107], [0.0105, -0.0935, 0.084, 0.011], [-0.0095, -0.0905, 0.078, 0.0106], [-0.0285, -0.083, 0.06, 0.0095]];
export function mainVolume({ gonfle = 0, separe = 0.004, fin = 1 } = {}) {
  const g = gonfle, doigts = DOIGTS.map(([z, y, l, r], i) => {
    const e = (i - 1.4) * -0.045;   // éventail léger
    r *= fin;
    return tube([[0.003, y + 0.02, z * 0.94], [0.004, y, z], [0.0, y - l * 0.38, z + l * 0.38 * e], [-0.012, y - l * 0.72, z + l * 0.72 * e], [-0.026, y - l * 0.97, z + l * e]],
      [r * 1.02 + g, r * 1.12 + g, r + g, r * 0.97 + g, r * 0.8 + g]);
  });
  const paume = fondre(0.018,
    boite([0.001, -0.052, -0.001], [0.0135 + g, 0.041, 0.036 * fin + g], 0.013),
    ellipsoide([-0.006, -0.036, 0.022], [0.0165 + g, 0.03, 0.02 + g]),                 // base du pouce
    ellipsoide([-0.004, -0.045, -0.022], [0.0145 + g, 0.034, 0.016 + g]),
    ellipsoide([0.006, -0.082, 0.001], [0.0125 + g, 0.016, 0.037 * fin + g]));         // jointures
  const pouce = tube([[-0.006, -0.02, 0.024], [-0.012, -0.045, 0.043], [-0.018, -0.07, 0.055], [-0.022, -0.096, 0.056]], [0.0135 * fin + g, 0.014 * fin + g, 0.0118 * fin + g, 0.0092 * fin + g]);
  return fondre(separe, fondre(0.012, paume, pouce.fondu(0.014)), ...doigts.map((d) => d.fondu(0.005)));
}

// ───────── Corps ─────────

function pied(M, nu) {
  const [ax, ay, az] = M.cheville, L = M.pied, z0 = az - 0.055, f = (k) => z0 + L * k;
  const base = fondre(0.03,
    ellipsoide([ax, 0.036, f(0.13)], [0.034, 0.038, 0.042]),
    capsule([ax, 0.055, f(0.22)], [ax + 0.006, 0.03, f(0.66)], 0.034, 0.028),
    ellipsoide([ax + 0.006, 0.024, f(0.72)], [0.045, 0.024, 0.05]),
    capsule([ax, ay + 0.03, az], [ax + 0.002, 0.045, f(0.45)], 0.034, 0.028));
  if (!nu) return fondre(0.02, base, ellipsoide([ax + 0.006, 0.022, f(0.87)], [0.042, 0.02, 0.036]));
  const orteils = [[-0.026, 0.93, 0.0155], [-0.004, 0.945, 0.0112], [0.0135, 0.92, 0.0105], [0.029, 0.88, 0.0098], [0.042, 0.83, 0.009]]
    .map(([x, z, r]) => capsule([ax + 0.004 + x * 0.92, 0.022, f(z - 0.14)], [ax + 0.006 + x, r * 0.92, f(z)], r * 0.98, r).fondu(0.007));
  return garder(0.004, fondre(0.012, base, ...orteils), plan([0, -1, 0], 0));
}

export function corpsDe(genre) {
  const M = MESURES[genre], H = genre === 'homme', B = brasDe(M), T = M.bras, F = M.avant;
  const torse = H ? fondre(0.05,
    ellipsoide([0, 1.262, -0.012], [0.152, 0.165, 0.112]),                                          // cage
    ellipsoide([0, 1.36, -0.018], [0.17, 0.07, 0.085]),                                              // haut du torse
    miroir(ellipsoide([0.078, 1.305, 0.062], [0.083, 0.052, 0.042], [0, 12, 10])).fondu(0.035),     // pectoraux
    miroir(ellipsoide([0.112, 1.245, -0.045], [0.052, 0.125, 0.06], [0, 0, 10])),                    // dorsaux
    ellipsoide([0, 1.09, 0.0], [0.121, 0.125, 0.086]),                                               // taille
    ellipsoide([0, 0.965, -0.004], [0.14, 0.085, 0.096]),                                            // bassin
    miroir(ellipsoide([0.062, 0.915, -0.05], [0.074, 0.078, 0.062])),                                // fessiers
    miroir(tube([[0.02, 1.49, -0.045], [0.072, 1.432, -0.04], [0.165, 1.4, -0.025]], [0.034, 0.036, 0.034])).fondu(0.045))   // trapèzes
    : fondre(0.05,
      ellipsoide([0, 1.215, -0.012], [0.123, 0.15, 0.098]),
      ellipsoide([0, 1.3, -0.016], [0.138, 0.058, 0.072]),
      miroir(ellipsoide([0.062, 1.225, 0.066], [0.06, 0.056, 0.046], [0, 14, 8])).fondu(0.04),
      miroir(ellipsoide([0.09, 1.2, -0.038], [0.04, 0.1, 0.05], [0, 0, 8])),
      ellipsoide([0, 1.065, 0.0], [0.099, 0.12, 0.076]),
      ellipsoide([0, 0.935, -0.004], [0.148, 0.092, 0.096]),
      miroir(ellipsoide([0.064, 0.89, -0.048], [0.08, 0.082, 0.066])),
      miroir(tube([[0.016, 1.44, -0.04], [0.06, 1.372, -0.036], [0.135, 1.34, -0.022]], [0.027, 0.029, 0.027])).fondu(0.045));
  const r = H ? 1 : 0.8;
  const bras = fondre(0.028,
    ellipsoide(B(0.03, 0.006, 0), [0.066 * r, 0.088 * r, 0.066 * r], [0, 0, 45]),                    // deltoïde
    capsule(B(0.0, 0, 0), B(T, 0, 0), 0.052 * r, 0.037 * r),
    ellipsoide(B(T * 0.56, 0, 0.018 * r), [0.042 * r, 0.082, 0.038 * r], [0, 0, 45]),                // biceps
    ellipsoide(B(T * 0.5, 0.004, -0.02 * r), [0.044 * r, 0.09, 0.036 * r], [0, 0, 45]),              // triceps
    capsule(B(T, 0, 0), B(T + F, 0, 0), 0.037 * r, 0.0265 * r),
    ellipsoide(B(T + F * 0.27, 0.007 * r, 0.004), [0.046 * r, 0.082, 0.041 * r], [0, 0, 45]),        // avant-bras
    ellipsoide(B(T + F * 0.98, 0, 0), [0.0215 * r + 0.001, 0.035, 0.03 * r + 0.001], [0, 0, 45]));   // poignet
  const main = aLaMain(M, mainVolume({ fin: H ? 1 : 0.92 }));
  const [hx, hy] = M.hanche, [kx, ky, kz] = M.genou, [ax, ay, az] = M.cheville, g = H ? 1 : 0.97;
  const jambe = fondre(0.035,
    capsule([hx, hy, -0.002], [kx, ky, kz], 0.078 * (H ? 1 : 1.03), 0.05 * g),
    ellipsoide([hx + 0.018, hy - 0.13, 0.018], [0.07, 0.165, 0.07]),                                 // cuisse
    ellipsoide([kx, ky, kz + 0.012], [0.045 * g, 0.05, 0.044 * g]),                                  // rotule
    capsule([kx, ky, kz], [ax, ay, az], 0.046 * g, 0.031 * g),
    ellipsoide([kx + 0.006, ky - 0.12, -0.026], [0.05 * g, 0.105, 0.046 * g], [4, 0, 0]),            // mollet
    ellipsoide([ax, ay + 0.004, az], [0.034 * g, 0.03, 0.036 * g]));                                 // chevilles
  const nu = pied(M, true), chausse = pied(M, false);
  const [ny, nz] = [M.neck[1], M.neck[2]], [ty, tz] = [M.head[1], M.head[2]];
  const cou = fondre(0.02,
    capsule([0, ny - 0.05, nz - 0.0], [0, ty + 0.03, tz - 0.002], H ? 0.057 : 0.0435, H ? 0.0555 : 0.0425),
    miroir(tube([[0.012, ny - 0.052, nz + 0.082 * (H ? 1 : 0.86)], [0.03, ny + 0.01, nz + 0.057 * (H ? 1 : 0.8)], [0.054 * (H ? 1 : 0.84), ty + 0.02, tz + 0.012]], [0.009, 0.0135, 0.014].map((v) => v * (H ? 1 : 0.75)))).fondu(0.018),
    ...(H ? [ellipsoide([0, ny + 0.035, nz + 0.054], [0.012, 0.018, 0.012]).fondu(0.02)] : []));
  const clavicules = miroir(tube([[0.014, ny - 0.052, nz + 0.082 * (H ? 1 : 0.86)], [M.epaule[0] * 0.5, ny - 0.04, nz + 0.075 * (H ? 1 : 0.84)], [M.epaule[0] * 0.92, ny - 0.032 - (H ? 0 : 0.008), nz + 0.04]], [0.008, 0.0095, 0.008])).fondu(0.02);
  const tronc = fondre(0.05, torse, cou.fondu(0.04), clavicules);
  const corps = fondre(0.05, tronc, miroir(fondre(0.014, bras, main.fondu(0.014))).fondu(0.055), miroir(fondre(0.02, jambe, nu)).fondu(0.03));
  const habillable = fondre(0.05, tronc, miroir(fondre(0.014, bras, main)).fondu(0.055), miroir(fondre(0.03, jambe, chausse)).fondu(0.03));
  return { M, corps, habillable, tronc, bras, main, jambe, nu, chausse, cou, B };
}
