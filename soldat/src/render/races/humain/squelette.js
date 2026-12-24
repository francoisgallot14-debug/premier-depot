// Le squelette humain : toutes les mesures du corps, et la place des os. L'atelier sculpte dessus, la page anime dessus.
// Pose de repos : bras écartés à 45°, jambes droites. Chaque os a son axe −y le long du membre :
// un bras ou une jambe sans rotation pend tout droit.
import * as THREE from 'three';
import { deformation } from './carrure.js';

const RAC = Math.SQRT1_2, QU = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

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

const faits = new Map();
/** { os, monde, place, M } : la liste des os (format de creerPersonnage), leur place au repos, et les mesures de CE corps. */
export function squeletteDe(genre, carrure = 'moyenne') {
  const cle = `${genre} ${carrure}`;
  if (faits.has(cle)) return faits.get(cle);
  const D = deformation(genre, carrure), B0 = MESURES[genre], p = (q) => (D ? D(q[0], q[1], q[2], [0, 0, 0]) : [...q]);
  // la carrure déplace les attaches (épaules, hanches, genoux, chevilles) ; les bras et les jambes gardent leur longueur
  const M = { ...B0, carrure, epaule: p(B0.epaule), hanche: p(B0.hanche), genou: p(B0.genou), cheville: p(B0.cheville) };
  const os = [], monde = {};
  const ajoute = (name, parent, pos0, q = new THREE.Quaternion(), plus = {}) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos0), q, new THREE.Vector3(1, 1, 1));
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
    const s = { poids: false }, bras = brasDe(M), m = (v) => [v[0] * k, v[1], v[2]], q = QU(0, 0, (Math.PI / 4) * k);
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
    ajoute(c === 'R' ? 'sword' : 'shield', `hand${c}`, h(-0.024, -0.082, 0), q, s);   // l'objet tenu : prises.js ajuste la place à l'épaisseur
    // jambe
    const dir = (a, b) => { const d = [0, 1, 2].map((i) => b[i] - a[i]), l = Math.hypot(...d); return QU(Math.atan2(-d[2], -d[1]), 0, Math.asin(d[0] / l) * k); };
    ajoute(`thigh${c}`, 'hips', m(M.hanche), dir(M.hanche, M.genou));
    ajoute(`shin${c}`, `thigh${c}`, m(M.genou), dir(M.genou, M.cheville));
    ajoute(`foot${c}`, `shin${c}`, m(M.cheville), undefined, { bout: [0, -M.cheville[1] * 0.62, 0.15] });
  }
  // cape : 3 colonnes de 4 os ; cheveux longs : une chaîne au milieu et deux tresses
  for (const [n, k] of [['L', 1], ['C', 0], ['R', -1]]) {
    for (let j = 0; j < 4; j++) ajoute(`cape${n}${j}`, j ? `cape${n}${j - 1}` : 'chest', p([k * (0.13 + 0.035 * j), B0.epaule[1] + 0.02 - 0.2 * j, -0.13 - 0.02 * j]), undefined, { poids: false });
  }
  for (let j = 0; j < 3; j++) ajoute(`hair${j}`, j ? `hair${j - 1}` : 'head', T(0, 0.0 - 0.12 * j, -0.125), undefined, { poids: false });
  for (const [c, k] of [['L', 1], ['R', -1]]) for (let j = 0; j < 3; j++) ajoute(`braid${c}${j}`, j ? `braid${c}${j - 1}` : 'head', T(0.07 * k, -0.05 - 0.11 * j, -0.1), undefined, { poids: false });
  ajoute('helmet', 'chest', [0, B0.epaule[1], 0], undefined, { poids: false });   // casque tenu sous le bras
  const place = (name) => new THREE.Vector3().setFromMatrixPosition(monde[name]).toArray(), s = { os, monde, place, M };
  faits.set(cle, s);
  return s;
}
