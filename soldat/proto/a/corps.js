// Le corps humain du style « Conte » : proportions, squelette et volumes, pour l'homme et la femme.
// Environ 4 têtes de haut. Les membres sont modelés pendants (−y vers le bout), puis placés par leur os : la pose de repos
// écarte les bras à 42° et les jambes à 5°, mais une rotation nulle de l'os remet le membre droit, comme dans src/render/hero.js.
import { ellipsoide, capsule, boite, boule, tube, plan, fondre, creuser, garder, miroir, union, fabriquer, squelette } from '../../src/render/sculpt.js';
import { dansOs, rad } from './outils.js';

export const BRAS_ECART = 42, JAMBE_ECART = 5;

/** Mesures en mètres. */
export const MESURES = {
  homme: {
    menton: 1.292, tete: 1, hanches: 0.752, colonne: 0.885, poitrine: 1.015, cou: 1.225,
    epaule: [0.238, 1.16, -0.012], bras: 0.22, avantBras: 0.2, main: 1.16, hanche: 0.098, cuisse: 0.338, tibia: 0.309, cheville: 0.105,
  },
  femme: {
    menton: 1.232, tete: 0.965, hanches: 0.735, colonne: 0.858, poitrine: 0.978, cou: 1.168,
    epaule: [0.176, 1.104, -0.012], bras: 0.207, avantBras: 0.19, main: 1.03, hanche: 0.096, cuisse: 0.33, tibia: 0.303, cheville: 0.102,
  },
};
/** Repère de la tête : origine au bas du menton ; l'os de la tête est un peu au-dessus et en arrière. */
export const PIVOT_TETE = [0, 0.062, -0.03];
export const POIGNEE = [0.036, -0.074, 0.002];   // axe de la poignée dans la main droite (repère de la main, main pendante)
export const CAPE_COLS = 3, CAPE_RANGS = 5;

export function osDe(genre) {
  const m = MESURES[genre], k = m.tete, tete = [PIVOT_TETE[0] * k, m.menton + PIVOT_TETE[1] * k, PIVOT_TETE[2] * k + 0.012];
  const L = [
    { name: 'root', pos: [0, 0, 0], poids: false },
    { name: 'hips', parent: 'root', pos: [0, m.hanches, 0] },
    { name: 'spine', parent: 'hips', pos: [0, m.colonne - m.hanches, 0] },
    { name: 'chest', parent: 'spine', pos: [0, m.poitrine - m.colonne, 0] },
    { name: 'neck', parent: 'chest', pos: [0, m.cou - m.poitrine, -0.028] },
    { name: 'head', parent: 'neck', pos: [0, tete[1] - m.cou, tete[2] + 0.028], bout: [0, 0.25, 0.02] },
    { name: 'eyes', parent: 'head', pos: [0, 0.125 * k, 0.12 * k], poids: false },
  ];
  for (const [c, s] of [['L', 1], ['R', -1]]) {
    L.push(
      { name: `brow${c}`, parent: 'head', pos: [0.062 * k * s, 0.175 * k, 0.17 * k], poids: false },
      { name: `eye${c}`, parent: 'eyes', pos: [0.062 * k * s, 0, 0], poids: false },
      { name: `arm${c}`, parent: 'chest', pos: [m.epaule[0] * s, m.epaule[1] - m.poitrine, m.epaule[2]], rot: [0, 0, rad(BRAS_ECART) * s] },
      { name: `fore${c}`, parent: `arm${c}`, pos: [0, -m.bras, 0] },
      { name: `hand${c}`, parent: `fore${c}`, pos: [0, -m.avantBras, 0], bout: [0, -0.1 * m.main, 0] },
      { name: `thigh${c}`, parent: 'hips', pos: [m.hanche * s, 0, 0], rot: [0, 0, rad(JAMBE_ECART) * s] },
      { name: `shin${c}`, parent: `thigh${c}`, pos: [0, -m.cuisse, 0] },
      { name: `foot${c}`, parent: `shin${c}`, pos: [0, -m.tibia, 0], rot: [0, 0, -rad(JAMBE_ECART) * s], bout: [0, -0.07, 0.13] },
    );
  }
  L.push(
    { name: 'sword', parent: 'handR', pos: POIGNEE.map((v) => v * m.main), poids: false },
    { name: 'shield', parent: 'handL', pos: [-POIGNEE[0] * m.main, POIGNEE[1] * m.main, POIGNEE[2]], rot: [0, Math.PI / 2, 0], poids: false },
    { name: 'natte1', parent: 'head', pos: [0, 0.238 * k, -0.19 * k], poids: false },
    { name: 'natte2', parent: 'natte1', pos: [0, -0.12 * k, -0.07 * k], poids: false },
    { name: 'natte3', parent: 'natte2', pos: [0, -0.13 * k, 0.012 * k], poids: false },
  );
  // la cape : 3 colonnes de 4 os, comme dans hero.js
  for (let i = 0; i < CAPE_COLS; i++) for (let j = 1; j < CAPE_RANGS; j++) {
    const x = (i - 1) * 0.13;
    L.push({ name: `cape${i}${j}`, parent: j === 1 ? 'chest' : `cape${i}${j - 1}`, pos: j === 1 ? [x, m.epaule[1] - m.poitrine - 0.1, -0.16] : [0, -0.14, -0.012], poids: false });
  }
  return L;
}

// ───────── Volumes ─────────

/** Main gauche pendante : poignet à l'origine, doigts vers −y, paume vers −x, pouce vers +z. */
export function volumeMain(pose = 'ouverte') {
  const Z = [0.037, 0.0125, -0.0125, -0.036], long = [0.94, 1.06, 1, 0.8], R = [0.0152, 0.0158, 0.015, 0.0135];
  const paume = fondre(0.018,
    boite([0.001, -0.052, 0.0], [0.0215, 0.044, 0.047], 0.0165, [0, 0, 3]),
    ellipsoide([-0.016, -0.036, 0.03], [0.019, 0.032, 0.021], [18, 0, 0]),                          // muscle du pouce
    ellipsoide([-0.013, -0.045, -0.028], [0.014, 0.034, 0.016]),
    capsule([0, 0.02, 0], [0.001, -0.03, 0.001], 0.027, 0.03).fondu(0.02));
  const poing = pose === 'poing', c = [-POIGNEE[0], POIGNEE[1]];
  const doigts = Z.map((z, i) => {
    const r = R[i], l = long[i];
    let p;
    if (poing) {   // enroulés autour de la poignée
      const e = 0.0165 + r * 0.98, sur = (a, q = e) => [c[0] + Math.cos(rad(a)) * q, c[1] + Math.sin(rad(a)) * q, z * 0.93 + (i === 0 ? 0.001 : 0)];
      p = [sur(18, e + 0.004), sur(-32, e + 0.007), sur(-88, e + 0.003), sur(-140), sur(-196, e - 0.002), sur(-232, e - 0.001)];
    } else {       // détendus, un peu repliés, de plus en plus vers l'auriculaire
      const f = 1 + i * 0.16, b = [0.004, -0.088, z];
      p = [b, [0.001 - 0.002 * f, -0.088 - 0.036 * l, z * 1.03], [-0.011 - 0.006 * f, -0.088 - 0.067 * l, z * 1.03], [-0.028 - 0.008 * f, -0.088 - 0.089 * l, z * 1.02]];
    }
    return fondre(0.006, tube(p, p.map((_, j) => r * (1 - 0.055 * j))), boule(p[1], r * 1.06));
  });
  const pouce = poing
    ? tube([[-0.01, -0.03, 0.04], [-0.034, -0.048, 0.058], [-0.066, -0.07, 0.052], [-0.081, -0.092, 0.03]], [0.0195, 0.0185, 0.0172, 0.014])
    : tube([[-0.008, -0.028, 0.036], [-0.02, -0.052, 0.062], [-0.028, -0.082, 0.074], [-0.034, -0.105, 0.072]], [0.02, 0.0185, 0.0172, 0.0135]);
  const plis = Z.slice(0, 3).map((z, i) => capsule([-0.03, -0.087, (z + Z[i + 1]) / 2], [0.045, -0.087, (z + Z[i + 1]) / 2], 0.0016));
  return fondre(0.013, creuser(0.008, paume, ...plis), union(...doigts).fondu(0.009), pouce.fondu(0.016));
}

/** Pied gauche : cheville à l'origine, orteils vers +z ; h : hauteur de la cheville. */
function volumePied(h, k = 1) {
  const orteil = (x, z, l, r) => capsule([x, -h + r * 0.92, z], [x * 1.04, -h + r * 0.85, z + l], r, r * 0.86);
  return garder(0.008, fondre(0.03,
    capsule([0, 0.03, -0.004], [0, -0.045, -0.012], 0.041, 0.043),
    ellipsoide([0, -h + 0.042, -0.043], [0.037, 0.044, 0.041]),                                       // talon
    capsule([0, -0.03, 0.01], [0.002, -h + 0.034, 0.1], 0.043, 0.032),                                // cou-de-pied
    ellipsoide([0.002, -h + 0.027, 0.108], [0.05, 0.027, 0.05]),
    ellipsoide([0.024, -h + 0.02, 0.04], [0.024, 0.02, 0.07]),                                        // bord extérieur
    union(orteil(-0.031, 0.135, 0.044, 0.0195), orteil(-0.004, 0.142, 0.034, 0.0145), orteil(0.016, 0.137, 0.031, 0.0138), orteil(0.034, 0.128, 0.027, 0.013), orteil(0.05, 0.114, 0.024, 0.0125)).fondu(0.014)),
    plan([0, -1, 0], h)).echelle(k, [0, -h, 0]);
}

const memo = new Map();
/** Tous les volumes d'un corps, dans la pose de repos : { m, os, S (os par nom), torse, bras, mains, jambes, pieds, cou, nu, mannequin }. */
export function corpsDe(genre) {
  if (memo.has(genre)) return memo.get(genre);
  const m = MESURES[genre], os = osDe(genre), S = Object.fromEntries(squelette(os).map((o) => [o.nom, o])), H = genre === 'homme';
  const [ex, ey, ez] = m.epaule;
  const cou = H
    ? fondre(0.03, capsule([0, m.cou - 0.06, -0.032], [0, m.menton + 0.075, -0.022], 0.067, 0.058), miroir(tube([[0.062, m.menton + 0.05, -0.028], [0.05, m.cou + 0.03, 0.012], [0.018, m.cou - 0.045, 0.052]], [0.014, 0.018, 0.012])).fondu(0.02), ellipsoide([0, m.menton - 0.022, 0.034], [0.015, 0.02, 0.014]).fondu(0.02))
    : fondre(0.03, capsule([0, m.cou - 0.06, -0.032], [0, m.menton + 0.07, -0.022], 0.05, 0.045), miroir(tube([[0.05, m.menton + 0.045, -0.026], [0.04, m.cou + 0.03, 0.008], [0.015, m.cou - 0.04, 0.042]], [0.01, 0.013, 0.01])).fondu(0.02));
  const torse = H ? fondre(0.06,
    ellipsoide([0, 1.055, -0.006], [0.212, 0.156, 0.138]),                                             // cage
    ellipsoide([0, 0.905, 0.004], [0.142, 0.13, 0.11]),                                              // ventre
    ellipsoide([0, 0.79, -0.004], [0.15, 0.095, 0.114]),                                             // bassin
    miroir(ellipsoide([0.088, 1.085, 0.078], [0.09, 0.066, 0.052], [0, 12, 10])).fondu(0.035),        // pectoraux
    miroir(ellipsoide([0.12, 1.03, -0.07], [0.082, 0.125, 0.062], [0, 0, -12])).fondu(0.05),          // grand dorsal
    miroir(capsule([0.035, m.cou + 0.012, -0.05], [ex * 0.86, ey + 0.028, -0.03], 0.05, 0.05)).fondu(0.05),   // trapèzes
    miroir(ellipsoide([0.08, 0.775, -0.075], [0.085, 0.08, 0.062])).fondu(0.05))                      // fessiers
    : fondre(0.055,
      ellipsoide([0, 1.008, -0.004], [0.152, 0.14, 0.11]),
      ellipsoide([0, 0.878, 0.0], [0.106, 0.125, 0.086]),
      ellipsoide([0, 0.768, -0.004], [0.158, 0.09, 0.115]),
      miroir(ellipsoide([0.06, 1.022, 0.052], [0.07, 0.062, 0.054], [0, 8, 6])).fondu(0.07),
      miroir(ellipsoide([0.095, 0.99, -0.055], [0.066, 0.11, 0.052], [0, 0, -10])).fondu(0.05),
      miroir(capsule([0.028, m.cou + 0.01, -0.044], [ex * 0.86, ey + 0.022, -0.026], 0.036, 0.042)).fondu(0.045),
      miroir(ellipsoide([0.082, 0.752, -0.068], [0.084, 0.08, 0.062])).fondu(0.05));
  const f = H ? 1.14 : 0.9, B = m.bras, A = m.avantBras;
  const hautBras = fondre(0.03,
    capsule([0, 0, 0], [0, -B, 0], 0.062 * f, 0.044 * f),
    ellipsoide([0.012, -0.022, 0], [0.066 * f, 0.082, 0.07 * f]),                                      // épaule
    ellipsoide([-0.004, -B * 0.52, 0.02], [0.043 * f, 0.07, 0.04 * f]), ellipsoide([0.004, -B * 0.5, -0.022], [0.044 * f, 0.08, 0.038 * f]));
  const avantBras = fondre(0.03,
    capsule([0, 0, 0], [0, -A, 0], 0.045 * f, 0.029 * f + 0.001),
    ellipsoide([0.007, -A * 0.3, 0.008], [0.047 * f, 0.075, 0.048 * f]), ellipsoide([-0.006, -A * 0.36, -0.012], [0.04 * f, 0.07, 0.038 * f]),
    ellipsoide([0, 0.0, -0.018], [0.034 * f, 0.036, 0.032 * f]));                                      // coude
  const bras = fondre(0.025, dansOs(S.armL, hautBras), dansOs(S.foreL, avantBras));
  const main = (pose) => dansOs(S.handL, volumeMain(pose).echelle(m.main, [0, 0, 0]));
  const j = H ? 1 : 0.96, C = m.cuisse, T = m.tibia;
  const cuisse = fondre(0.04,
    capsule([0, -0.01, 0], [0, -C, 0], 0.09 * j, 0.056 * j),
    ellipsoide([0.012, -C * 0.4, 0.024], [0.074 * j, 0.145, 0.066 * j]), ellipsoide([-0.018, -C * 0.28, -0.004], [0.066 * j, 0.11, 0.074 * j]),
    ellipsoide([0, -C * 0.45, -0.03], [0.062 * j, 0.13, 0.056 * j]));
  const jambe = fondre(0.028,
    capsule([0, 0, 0], [0, -T, 0], 0.052 * j, 0.034 * j),
    ellipsoide([0, 0.004, 0.022], [0.043 * j, 0.044, 0.036 * j]),                                      // rotule
    miroir(ellipsoide([0.02, -T * 0.32, -0.026], [0.036 * j, 0.082, 0.042 * j])), miroir(boule([0.034, -T + 0.004, -0.004], 0.0165)).fondu(0.02));
  const pied = dansOs(S.footL, volumePied(m.cheville, H ? 1 : 0.92));
  const jambes = fondre(0.028, dansOs(S.thighL, cuisse), dansOs(S.shinL, jambe));
  const tout = (pose) => fondre(0.045, torse, cou.fondu(0.045), miroir(fondre(0.02, bras, main(pose).fondu(0.016))).fondu(0.055), miroir(fondre(0.025, jambes, pied.fondu(0.025)), 0.008).fondu(0.055));
  const r = { genre, m, os, S, torse, cou, bras, main, jambes, pied, nu: tout('ouverte'), sansMains: fondre(0.045, torse, cou.fondu(0.045), miroir(bras).fondu(0.055), miroir(jambes, 0.008).fondu(0.055), miroir(pied).fondu(0.025)) };
  memo.set(genre, r);
  return r;
}

const refs = new Map();
/** Corps entier avec ses poids d'os : toutes les autres pièces en héritent. */
export function referenceDe(genre) {
  if (refs.has(genre)) return refs.get(genre);
  const c = corpsDe(genre), y = c.m.menton + 0.02;
  const tete = ellipsoide([0, c.m.menton + 0.2, 0], [0.15, 0.2, 0.16]);
  const r = fabriquer({ nom: 'reference', champ: fondre(0.02, c.nu, tete), maille: 0.01, triangles: 9000, ao: false, couleur: 0xd9a27c, symetrie: true, poids: { os: c.os, regions: [{ volume: plan([0, -1, 0.35], -y), os: 'head', fondu: 0.05 }] } });
  refs.set(genre, r);
  return r;
}
