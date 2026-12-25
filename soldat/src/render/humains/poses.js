// Poses simples (garde, repos), os par os. Les vraies animations les remplacent ; elles servent aux portraits, aux vignettes et aux contrôles.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), SUITE = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head' };
for (const s of 'lr') Object.assign(SUITE, { [`clavicle_${s}`]: `upperarm_${s}`, [`upperarm_${s}`]: `lowerarm_${s}`, [`lowerarm_${s}`]: `hand_${s}`, [`thigh_${s}`]: `calf_${s}`, [`calf_${s}`]: `foot_${s}`, [`foot_${s}`]: `ball_${s}` });
const _b = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _d = V();
const repere = (d, u, q) => { _z.copy(d).normalize(); _x.copy(u).cross(_z).normalize(); _y.copy(_z).cross(_x); return q.setFromRotationMatrix(_b.makeBasis(_x, _y, _z)); };
/**
 * Oriente un os dans les axes du personnage : direction voulue, et vers où regarde son « avant » (genou, pouce, poitrine ; dessus du pied).
 * Ses parents doivent déjà être en place. d et u : Vector3. N'alloue rien.
 */
export function oriente(corps, nom, d, u) {
  const { repos, os } = corps, r = repos[nom]; if (nom === 'Head') _d.set(0, 1, 0); else if (nom === 'hand_l') _d.set(1, 0, 0); else if (nom === 'hand_r') _d.set(-1, 0, 0); else _d.copy(repos[SUITE[nom]].p).sub(r.p);
  repere(_d, /^foot/.test(nom) ? HAUT : AVANT, _q2).invert(); repere(d, u, _q1).multiply(_q2).multiply(r.q);
  let p = os[nom].parent; _q2.identity(); while (p && p.isBone) { _q2.premultiply(p.quaternion); p = p.parent; } os[nom].quaternion.copy(_q2.invert().multiply(_q1));
}
const HAUT = V(0, 1, 0), AVANT = V(0, 0, 1);

// [os, direction, « avant »], du bassin vers les bouts. x : sa gauche, y : haut, z : devant.
const DROIT = [['pelvis', [0, 1, 0], [0.1, 0, 1]], ['spine_01', [0, 1, 0.02], [0.05, 0, 1]], ['spine_02', [0, 1, -0.05], [0, 0, 1]], ['spine_03', [0, 1, -0.08], [-0.06, 0.05, 1]], ['neck_01', [0, 1, 0.22], [0, 0, 1]], ['Head', [0, 1, 0.02], [-0.04, 0, 1]], ['clavicle_l', [1, 0.1, 0], [0, 0, 1]], ['clavicle_r', [-1, 0.1, 0], [0, 0, 1]],
  ['thigh_l', [0.12, -1, 0.1], [0.25, 0, 1]], ['calf_l', [0.03, -1, -0.12], [0.25, 0, 1]], ['foot_l', [0.35, -0.55, 1], [0, 1, 0.5]], ['thigh_r', [-0.13, -1, -0.02], [-0.3, 0, 1]], ['calf_r', [-0.04, -1, -0.06], [-0.3, 0, 1]], ['foot_r', [-0.45, -0.55, 1], [0, 1, 0.5]]];
const FENTE = [['pelvis', [0, 1, 0.12], [-0.45, 0, 1]], ['spine_01', [0, 1, 0.16], [-0.35, 0, 1]], ['spine_02', [0, 1, 0.14], [-0.3, 0, 1]], ['spine_03', [0, 1, 0.1], [-0.25, 0, 1]], ['neck_01', [0, 1, 0.35], [-0.05, 0, 1]], ['Head', [0, 1, 0.08], [0.02, -0.05, 1]], ['clavicle_l', [1, 0.08, 0.25], [-0.2, 0, 1]], ['clavicle_r', [-1, 0.12, -0.1], [-0.2, 0, 1]],
  ['thigh_l', [0.22, -1, 0.5], [0.1, 0, 1]], ['calf_l', [0.03, -1, -0.28], [0.1, 0, 1]], ['foot_l', [0.1, -0.52, 1], [0, 1, 0.5]], ['thigh_r', [-0.26, -1, 0.02], [-0.5, 0, 1]], ['calf_r', [-0.12, -1, -0.6], [-0.5, 0, 1]], ['foot_r', [-0.5, -0.75, 0.9], [0, 1, 0.5]]];
const PENDANT = { l: [['upperarm_l', [0.36, -1, -0.06], [0.25, 0, 1]], ['lowerarm_l', [0.12, -0.85, 0.4], [0, 0.4, 1]], ['hand_l', [0.05, -0.9, 0.3], [0, 0.4, 1]]], r: [['upperarm_r', [-0.36, -1, -0.06], [-0.25, 0, 1]], ['lowerarm_r', [-0.14, -0.88, 0.35], [0, 0.3, 1]], ['hand_r', [-0.06, -0.95, 0.25], [0, 0.2, 1]]] };
export const POSES = {
  repos: {
    vide: [...DROIT, ...PENDANT.l, ...PENDANT.r],
    epee: [...DROIT, ['upperarm_l', [0.55, -1, 0.1], [0.2, 0.2, 1]], ['lowerarm_l', [-0.5, -0.32, 0.72], [0.15, 1, 0.3]], ['hand_l', [-0.55, -0.26, 0.7], [0.15, 1, 0.3]], ['upperarm_r', [-0.5, -1, -0.1], [-0.25, 0, 1]], ['lowerarm_r', [-0.3, -0.9, 0.3], [-0.1, 0.3, 1]], ['hand_r', [-0.22, -0.95, -0.12], [-0.28, -0.1, 1]]],
    arc: [...DROIT, ['upperarm_l', [0.44, -1, 0.05], [0.2, 0, 1]], ['lowerarm_l', [0.12, -0.7, 0.62], [-0.1, 0.8, 0.5]], ['hand_l', [0.08, -0.62, 0.68], [-0.25, 0.85, 0.5]], ...PENDANT.r],
    baton: [...DROIT, ...PENDANT.l, ['upperarm_r', [-0.62, -1, 0.05], [0, 0.2, 1]], ['lowerarm_r', [-0.42, -0.46, 0.85], [0, 1, 0.5]], ['hand_r', [-0.3, -0.05, 1], [0.03, 1, 0.05]]],
  },
  garde: {
    vide: [...FENTE, ['upperarm_l', [0.4, -0.85, 0.35], [0, 0.4, 1]], ['lowerarm_l', [-0.2, 0.25, 0.95], [0.1, 1, 0]], ['hand_l', [-0.2, 0.3, 0.9], [0.1, 1, 0]], ['upperarm_r', [-0.5, -0.85, -0.05], [0, 0.4, 1]], ['lowerarm_r', [0.1, 0.35, 0.9], [0.1, 1, 0]], ['hand_r', [0.1, 0.4, 0.9], [0.1, 1, 0]]],
    epee: [...FENTE, ['upperarm_l', [0.45, -0.8, 0.5], [0, 0.4, 1]], ['lowerarm_l', [-0.35, 0.12, 0.95], [0.1, 1, 0]], ['hand_l', [-0.4, 0.1, 0.9], [0.1, 1, 0]], ['upperarm_r', [-0.62, -0.75, -0.25], [0, 0.2, 1]], ['lowerarm_r', [-0.2, 0.05, 1], [0.1, 1, 0]], ['hand_r', [-0.05, -0.1, 1], [0.28, 1, 0]]],
    arc: [...FENTE, ['upperarm_l', [0.5, -0.32, 0.85], [0, 1, 0.3]], ['lowerarm_l', [0.12, 0.12, 1], [0, 1, 0]], ['hand_l', [0.1, 0.06, 1], [-0.12, 1, 0]], ['upperarm_r', [-0.75, -0.5, -0.1], [0, 0.4, 1]], ['lowerarm_r', [0.55, 0.12, 0.8], [0.1, 1, 0]], ['hand_r', [0.5, 0.05, 0.85], [0.1, 1, 0]]],
    baton: [...FENTE, ['upperarm_l', [0.45, -0.7, 0.5], [0, 0.4, 1]], ['lowerarm_l', [-0.1, 0.3, 0.9], [0.1, 1, 0]], ['hand_l', [0.05, 0.45, 0.8], [0.3, 1, 0]], ['upperarm_r', [-0.6, -0.75, 0.1], [0, 0.2, 1]], ['lowerarm_r', [-0.15, 0.1, 1], [0.1, 1, 0]], ['hand_r', [-0.05, 0.05, 1], [0.12, 1, 0.12]]],
  },
};
const _u = V(), _w = V(), _m = new THREE.Vector3();
/** Met le personnage dans une pose ('repos' ou 'garde'), les mains fermées sur ce qu'elles tiennent, les pieds au sol. */
export function pose(corps, nom = 'repos') {
  corps.remet(); const f = corps.arme ? corps.arme.famille : corps.bouclier ? 'epee' : 'vide';
  for (const [n, d, u] of POSES[nom][f]) oriente(corps, n, _u.set(...d), _w.set(...u));
  corps.serre('r', corps.arme && corps.arme.main === 'r' ? 1 : nom === 'garde' && f !== 'arc' ? 0.8 : f === 'arc' && nom === 'garde' ? 0.75 : 0.25); corps.serre('l', corps.bouclier || (corps.arme && corps.arme.main === 'l') ? 1 : 0.2);
  // la cape tombe droit, tournée comme le dos
  _q3.identity(); for (let p = corps.os.spine_03; p && p.isBone; p = p.parent) _q3.premultiply(p.quaternion); _q3.multiply(_q2.copy(corps.repos.spine_03.q).invert()); const a = 2 * Math.atan2(_q3.y, _q3.w); _q1.setFromAxisAngle(HAUT, a);
  _q2.identity(); for (let p = corps.os.spine_03; p && p.isBone; p = p.parent) _q2.premultiply(p.quaternion); _q2.invert().multiply(_q1); for (let i = 0; i < 3; i++) corps.os[`cape${i}1`].quaternion.slerp(_q2, 0.85);
  corps.group.updateMatrixWorld(true); let bas = 9; _u.setFromMatrixPosition(corps.group.matrixWorld); for (const s of ['l', 'r']) { bas = Math.min(bas, _m.setFromMatrixPosition(corps.os[`ball_${s}`].matrixWorld).y - _u.y - corps.repos[`ball_${s}`].p.y, _m.setFromMatrixPosition(corps.os[`foot_${s}`].matrixWorld).y - _u.y - corps.repos[`foot_${s}`].p.y); }
  corps.os.pelvis.position.y -= bas / corps.group.getWorldScale(_m).y; corps.group.updateMatrixWorld(true);
}
