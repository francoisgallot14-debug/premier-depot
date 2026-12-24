// Poses fixes du personnage : pieds et mains visés par leur position (cinématique inverse), le reste par des angles.
// Repère du modèle : +z devant, sa gauche en +x. Angles en degrés. Les longueurs des mains sont en « longueurs de bras »
// depuis l'épaule, pour que la même pose aille à l'homme et à la femme.
import * as THREE from 'three';

const _p = new THREE.Quaternion(), R = Math.PI / 180, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const UN = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4();
const base = (x, y, z) => Q().setFromRotationMatrix(_m.makeBasis(x, y, z));

/**
 * Une pose :
 *   bassin [x,y,z] déplacement, rBassin / rTorse / rCou / rTete [x,y,z] rotations (y : tourne vers sa gauche)
 *   piedD, piedG { p: [x, z], yaw, y, pointe }        genou : ouverture du genou en degrés
 *   mainD, mainG { p: [x,y,z] depuis l'épaule, ou h: [x,y,z] en mètres depuis les hanches ; coude: direction du coude ;
 *                  doigts, dos : directions des doigts et du dos de la main ; serre: 0 (ouverte) à 1 (poing) }
 *   epee { dir } , bouclier { n, haut }
 */
export const POSES = {
  repos: {   // debout, bras le long du corps : pose de contrôle
    piedD: { p: [-0.11, 0], yaw: -12 }, piedG: { p: [0.11, 0], yaw: 12 },
    mainD: { p: [-0.18, -0.95, 0.06], coude: [-0.5, 0, -1], doigts: [0.05, -1, 0.1], dos: [-1, -0.05, 0.25], serre: 0.25 },
    mainG: { p: [0.18, -0.95, 0.06], coude: [0.5, 0, -1], doigts: [-0.05, -1, 0.1], dos: [1, -0.05, 0.25], serre: 0.25 },
  },
  tranquille: {   // appui sur la jambe droite, main gauche à la ceinture
    bassin: [-0.03, -0.012, 0], rBassin: [0, 10, -5], rTorse: [-2, -6, 7], rCou: [0, 2, 1], rTete: [2, -4, -3],
    piedD: { p: [-0.1, -0.02], yaw: -10 }, piedG: { p: [0.17, 0.09], yaw: 28 },
    mainD: { p: [-0.26, -0.9, 0.1], coude: [-0.7, 0, -1], doigts: [0.0, -1, 0.15], dos: [-1, -0.05, 0.35], serre: 0.3 },
    mainG: { h: [0.185, 0.075, 0.06], coude: [1, 0.1, -0.55], doigts: [-0.55, -0.55, 0.55], dos: [0.35, 0.3, 0.75], serre: 0.35 },
  },
  armes: {   // arme et bouclier présentés : pose de contrôle
    piedD: { p: [-0.15, -0.05], yaw: -20 }, piedG: { p: [0.15, 0.08], yaw: 15 },
    mainD: { p: [-0.5, -0.55, 0.55], coude: [-0.6, -0.5, -0.8], doigts: [0.1, -0.2, 1], dos: [-1, 0.2, 0.1], serre: 1 },
    mainG: { p: [0.35, -0.45, 0.6], coude: [0.8, -0.5, -0.4], doigts: [-0.9, 0.0, 0.3], dos: [0.3, 0.1, 1], serre: 1 },
    epee: { dir: [-0.25, 1, 0.25], haut: [1, 0, 0] }, bouclier: { n: [0.25, 0.05, 1] },
  },
  marcheur: {   // jeune aventurier : épée basse, bouclier au côté, appui sur la jambe droite
    bassin: [-0.035, -0.014, 0], rBassin: [0, 10, -5], rTorse: [-3, -8, 8], rCou: [0, 3, 1], rTete: [1, 4, -4],
    piedD: { p: [-0.1, -0.03], yaw: -14 }, piedG: { p: [0.18, 0.11], yaw: 28 },
    mainD: { p: [-0.36, -0.86, 0.2], coude: [-0.7, 0, -1], doigts: [-0.1, -0.85, 0.35], dos: [-0.9, 0.1, 0.45], serre: 1 }, epee: { dir: [-0.42, -0.72, 0.62], haut: [0.5, 0.3, 0.6] },
    mainG: { p: [0.36, -0.62, 0.4], coude: [0.9, -0.2, -0.7], doigts: [-0.75, -0.3, 0.6], dos: [0.62, 0.05, 0.75], serre: 1 }, bouclier: { n: [0.62, 0.04, 0.78], haut: [0.12, 1, 0] },
  },
  epaule: {   // guerrière sûre d'elle : lame posée sur l'épaule, bouclier au bout du bras
    bassin: [0.035, -0.014, 0], rBassin: [0, -10, 6], rTorse: [-3, 10, -9], rCou: [0, -2, 0], rTete: [2, -6, 5],
    piedG: { p: [0.09, -0.02], yaw: 14 }, piedD: { p: [-0.19, 0.1], yaw: -30 },
    mainD: { p: [-0.36, -0.2, 0.5], coude: [-0.75, -1, -0.1], doigts: [0.15, 0.55, 0.8], dos: [-1, 0.1, 0.2], serre: 1 }, epee: { dir: [-0.1, 0.72, -0.68], haut: [1, 0, 0] },
    mainG: { p: [0.42, -0.8, 0.14], coude: [0.9, 0, -0.7], doigts: [0.12, -1, 0.12], dos: [0.9, 0.05, 0.42], serre: 1 }, bouclier: { n: [0.86, 0.05, 0.48], haut: [-0.4, 0.35, 0.8] },
  },
  heaume: {   // chevalier au repos : casque sous le bras, épée plantée devant lui
    bassin: [0.025, -0.012, 0], rBassin: [0, -6, 4], rTorse: [-4, 6, -5], rCou: [2, -2, 0], rTete: [0, -6, 2],
    piedG: { p: [0.12, -0.04], yaw: 16 }, piedD: { p: [-0.2, 0.09], yaw: -26 },
    mainD: { a: [-0.375, 1.005, 0.235], coude: [-1, 0.1, -0.5], doigts: [0.2, -0.62, 0.75], dos: [-0.3, 0.8, 0.55], serre: 0.5 }, epee: { p: [-0.345, 0.838, 0.3], dir: [0.02, -1, 0.05], haut: [0.3, 0, 1] },
    mainG: { a: [0.43, 0.965, 0.2], coude: [1, 0.2, -0.6], doigts: [-0.75, -0.25, 0.6], dos: [0.45, -0.85, 0.1], serre: 0.3 }, casque: { p: [0.335, 1.1, 0.085], dir: [0.5, 0.1, 0.86], haut: [0.16, 1, 0.05] },
  },
  detendue: {   // au camp : une main sur la hanche, l'autre libre
    bassin: [-0.04, -0.016, 0], rBassin: [0, 8, -7], rTorse: [-2, -8, 10], rCou: [0, 2, 2], rTete: [1, 6, -6],
    piedD: { p: [-0.09, -0.02], yaw: -12 }, piedG: { p: [0.17, 0.12], yaw: 30, genou: 6 },
    mainD: { h: [-0.17, 0.07, 0.035], coude: [-1, 0.15, -0.6], doigts: [0.5, -0.5, 0.6], dos: [-0.4, 0.3, 0.75], serre: 0.35 },
    mainG: { p: [0.27, -0.9, 0.16], coude: [0.7, 0, -1], doigts: [-0.02, -1, 0.2], dos: [0.95, -0.05, 0.3], serre: 0.35 },
  },
  garde: {   // au combat : bouclier devant, épée prête, genoux pliés
    bassin: [0, -0.075, 0.0], rBassin: [5, -30, 0], rTorse: [9, 6, 3], rCou: [0, 10, 0], rTete: [-8, 14, 0],
    piedG: { p: [0.25, 0.25], yaw: 14, genou: 10 }, piedD: { p: [-0.2, -0.3], yaw: -52, genou: 8, pointe: 10 },
    mainD: { p: [-0.72, -0.12, -0.05], coude: [-0.5, -0.9, -0.6], doigts: [-0.1, 0.7, 0.55], dos: [-0.9, 0.0, -0.35], serre: 1 }, epee: { dir: [-0.3, 0.86, -0.35], haut: [1, 0.2, 0] },
    mainG: { p: [0.42, -0.3, 0.72], coude: [0.95, -0.5, -0.1], doigts: [-0.85, 0.05, 0.5], dos: [0.45, 0.05, 0.85], serre: 1 }, bouclier: { n: [0.3, 0.02, 0.95], haut: [0.05, 1, 0] },
    cape: { tout: [14, 0, 0] },
  },
};
const VIDE = { bassin: [0, 0, 0], rBassin: [0, 0, 0], rTorse: [0, 0, 0], rCou: [0, 0, 0], rTete: [0, 0, 0] };

/** Applique une pose à un squelette { bones, rest }, M : mesures du corps. */
export function appliquer(rig, M, nom, monde = POSES) {
  const P = { ...VIDE, ...(typeof nom === 'string' ? monde[nom] || erreur(nom) : nom) }, b = rig.bones;
  for (const n in rig.rest) { b[n].position.copy(rig.rest[n].pos); b[n].quaternion.copy(rig.rest[n].quat); b[n].scale.copy(UN); }
  const tourne = (n, r, k = 1) => b[n].quaternion.setFromEuler(new THREE.Euler(r[0] * R * k, r[1] * R * k, r[2] * R * k, 'YXZ'));
  b.hips.position.add(V().fromArray(P.bassin));
  tourne('hips', P.rBassin); tourne('spine', P.rTorse, 0.5); tourne('chest', P.rTorse, 0.5); tourne('neck', P.rCou); tourne('head', P.rTete);
  b.root.updateMatrixWorld(true);
  const inv = _mInv(rig), pos = (n) => V().setFromMatrixPosition(b[n].matrixWorld).applyMatrix4(inv);
  const quat = (n) => { const q = Q(); b[n].matrixWorld.decompose(V(), q, V()); return q.premultiply(Q().setFromRotationMatrix(inv)); };
  const pose = (n, monde) => { b[n].quaternion.copy(quat(b[n].parent.name).invert().multiply(monde)); b[n].updateMatrixWorld(true); };

  /** Deux segments de l'os a vers la cible ; pole : côté du pli ; sens 1 genou, −1 coude. */
  const plie = (a, c, cible, pole, l1, l2, sens) => {
    const o = pos(a), d = cible.clone().sub(o), l = Math.min(l1 + l2 - 0.002, Math.max((l1 + l2) * 0.4, d.length()));
    d.normalize();
    const cos = (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), sin = Math.sqrt(Math.max(0, 1 - cos * cos)), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const coude = o.clone().addScaledVector(d, l1 * cos).addScaledVector(p, l1 * sin), fin = o.clone().addScaledVector(d, l);
    const oriente = (de, vers) => { const y = de.clone().sub(vers).normalize(), x = V().crossVectors(y, p.clone().multiplyScalar(sens)).normalize(); return base(x, y, V().crossVectors(x, y)); };
    pose(a, oriente(o, coude)); pose(c, oriente(coude, fin));
    return fin;
  };
  const tibia = rig.rest.shinL.pos.length(), jambier = rig.rest.footL.pos.length(), chev = M.cheville[1];
  for (const c of ['R', 'L']) {
    const F = c === 'R' ? P.piedD : P.piedG, k = c === 'R' ? -1 : 1, yaw = (F.yaw || 0) * R, pt = (F.pointe || 0) * R;
    const qf = Q().setFromEuler(new THREE.Euler(pt, yaw, (F.roule || 0) * R, 'YXZ'));
    const av = 0.115 * Math.sin(pt), cible = V().set(F.p[0], chev + (F.y || 0) + Math.max(av, 0), F.p[1]);   // talon levé : l'avant du pied reste au sol
    const ou = (yaw + (F.genou || 0) * R * k);
    plie(`thigh${c}`, `shin${c}`, cible, V().set(Math.sin(ou), 0.05, Math.cos(ou)), tibia, jambier, 1);
    pose(`foot${c}`, qf);
  }
  const L = M.bras + M.avant;
  for (const c of ['R', 'L']) {
    const F = c === 'R' ? P.mainD : P.mainG, k = c === 'R' ? -1 : 1, o = pos(`arm${c}`);
    const cible = F.h ? pos('hips').add(V().fromArray(F.h).applyQuaternion(quat('hips'))) : F.a ? V().fromArray(F.a) : o.clone().addScaledVector(V().fromArray(F.p), L);
    plie(`arm${c}`, `fore${c}`, cible, V().fromArray(F.coude || [0.5 * k, 0, -1]), M.bras, M.avant, -1);
    const y = V().fromArray(F.doigts).normalize().negate(), x = V().fromArray(F.dos).multiplyScalar(k); x.addScaledVector(y, -x.dot(y)).normalize();
    const qm = base(x, y, V().crossVectors(x, y));
    // l'avant-bras prend la moitié de la torsion du poignet
    const rel = quat(`fore${c}`).invert().multiply(qm), tw = 2 * Math.atan2(rel.y, rel.w), t = Math.atan2(Math.sin(tw), Math.cos(tw));
    b[`fore${c}`].quaternion.multiply(Q().setFromAxisAngle(V().set(0, 1, 0), t * 0.5)); b[`fore${c}`].updateMatrixWorld(true);
    pose(`hand${c}`, qm);
    const s = F.serre ?? 0.2;
    b[`fing${c}`].quaternion.setFromEuler(new THREE.Euler(0, 0, -k * (0.1 + 1.25 * s)));
    b[`fing2${c}`].quaternion.setFromEuler(new THREE.Euler(0, 0, -k * (0.1 + 1.5 * s)));
    b[`thumb${c}`].quaternion.identity().slerp(_p.setFromUnitVectors(V().set(-0.018 * k, -0.062, 0.027).normalize(), V().set(-0.046 * k, -0.044, 0.004).normalize()), s);   // il se referme sur l'index
    // épaulière : suit le bras aux deux tiers
    b[`pad${c}`].quaternion.copy(rig.rest[`pad${c}`].quat).slerp(b[`arm${c}`].quaternion, 0.6);
  }
  b.root.updateMatrixWorld(true);
  const vers = (n, z, haut) => { const Z = V().fromArray(z).normalize(), Y = V().fromArray(haut || [0, 1, 0]); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); pose(n, base(V().crossVectors(Y, Z), Y, Z)); };
  if (P.epee) { if (P.epee.p) deplace('sword', P.epee.p); vers('sword', P.epee.dir, P.epee.haut || [0, 1, 0.01]); }
  if (P.bouclier) { if (P.bouclier.p) deplace('shield', P.bouclier.p); vers('shield', P.bouclier.n, P.bouclier.haut); }
  if (P.casque) { deplace('helmet', P.casque.p); vers('helmet', P.casque.dir, P.casque.haut); }
  function deplace(n, p) { const w = V().fromArray(p).applyMatrix4(_mInv(rig).invert()); b[n].parent.worldToLocal(w); b[n].position.copy(w); b[n].updateMatrixWorld(true); }
  // cape et cheveux longs : ils pendent, quel que soit le buste
  const chute = quat('chest'), eCh = new THREE.Euler().setFromQuaternion(chute, 'YXZ');
  for (const n of ['L', 'C', 'R']) for (let j = 0; j < 4; j++) {
    const c = (P.cape && P.cape[n]) || (P.cape && P.cape.tout) || [0, 0, 0];
    // buste penché en arrière : le haut de la cape reste posé sur le dos, c'est le bas qui reprend l'aplomb
    const x = -eCh.x * (eCh.x > 0 ? [1, 0, 0, 0] : [0.1, 0.5, 0.4, 0])[j];
    b[`cape${n}${j}`].quaternion.setFromEuler(new THREE.Euler(x + c[0] * R * (j ? 1 : 0.6), 0, (j === 1 ? -eCh.z * 0.6 : j ? 0 : -eCh.z * 0.4) + c[2] * R));
  }
  const tete = new THREE.Euler().setFromQuaternion(quat('head'), 'YXZ');
  for (const n of ['hair', 'braidL', 'braidR']) for (let j = 0; j < 3; j++) b[`${n}${j}`].quaternion.setFromEuler(new THREE.Euler(j ? 0 : -tete.x * 0.7, 0, j ? 0 : -tete.z * 0.7));
  if (P.os) for (const n in P.os) b[n].quaternion.multiply(Q().setFromEuler(new THREE.Euler(...P.os[n].map((v) => v * R), 'YXZ')));
  b.root.updateMatrixWorld(true);
}
const _mInv = (rig) => { rig.mesh.updateMatrixWorld(true); return rig.mesh.matrixWorld.clone().invert(); };
const erreur = (n) => { throw new Error(`pose « ${n} » inconnue`); };

// ───────── Expressions ─────────
// sourcil [hauteur en mm, angle en degrés (positif : froncé)], paupiere : degrés de fermeture, bouche [écart, hauteur] des coins en mm.
// Suffixe D ou G : un seul côté.
export const EXPRESSIONS = {
  calme: {},
  decide: { sourcil: [-2.2, 9], paupiere: 5, bouche: [0, -0.8] },
  farouche: { sourcil: [-3.6, 15], paupiere: 6, bouche: [-0.5, -2.2] },
  sourire: { sourcil: [1.6, -3], paupiere: 5, bouche: [2.6, 3.4] },
  malice: { sourcilD: [2.6, -4], sourcilG: [-1.6, 6], paupiere: 7, boucheG: [2.4, 3.6], boucheD: [0.6, 0.4] },
  sage: { sourcil: [0.6, -4], paupiere: 3, bouche: [1, 1.2] },
  inquiet: { sourcil: [2.6, -13], paupiere: -2, bouche: [-0.6, -1.8] },
};
const YEUX_FORMES = { calmes: 0, grands: -5, plisses: 5, fatigues: 4 };
/** Pose l'expression et la forme des yeux (n'ajoute rien à la précédente). */
export function exprimer(rig, nom, yeux = 'calmes') {
  const e = EXPRESSIONS[nom] || EXPRESSIONS.calme, b = rig.bones, r = rig.rest;
  for (const [c, k, C] of [['R', -1, 'D'], ['L', 1, 'G']]) {
    const so = e[`sourcil${C}`] || e.sourcil || [0, 0], bo = e[`bouche${C}`] || e.bouche || [0, 0], pa = (e.paupiere || 0) + YEUX_FORMES[yeux];
    b[`brow${c}`].position.copy(r[`brow${c}`].pos); b[`brow${c}`].position.y += (so[0] + (yeux === 'grands' ? 0.8 : 0)) / 1000; b[`brow${c}`].rotation.set(0, 0, k * so[1] * R);
    b[`lid${c}`].rotation.set(pa * R, 0, yeux === 'fatigues' ? -k * 7 * R : yeux === 'plisses' ? k * 3 * R : 0);
    b[`mouth${c}`].position.copy(r[`mouth${c}`].pos); b[`mouth${c}`].position.x += (k * bo[0]) / 1000; b[`mouth${c}`].position.y += bo[1] / 1000;
  }
}
