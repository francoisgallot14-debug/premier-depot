// Les poses : bassin, dos et tête par des angles (radians) ; mains et pieds par leur but, coudes et genoux calculés.
// Longueurs pour l'homme de 1,80 m, mises à l'échelle pour les autres. x vers sa gauche, z devant lui.
import * as THREE from 'three';
import { MESURES } from './mesures.js';

const V = (a) => new THREE.Vector3().fromArray(a), _m = new THREE.Matrix4();
/** Doigts : [premières phalanges, bouts, pouce] en radians, 0 = main ouverte. */
const MAINS = { detendue: [-0.32, -0.42, 0.1], poing: [-1.45, -1.62, 0.95], ouverte: [-0.08, -0.12, 0], tient: [-0.75, -0.8, 0.45], pose: [-0.18, -0.3, -0.1] };

/**
 * hanches : [dx, dy, dz] ; bassin, dos, torse, cou, tete : [penche, tourne, incline]
 * piedG / piedD : { p: [x, hauteur, z], cap, pointe } ; mainG / mainD : { p: [x, y, z] (relatif aux pieds), coude: [direction du coude], doigts, vers (direction des doigts), pouce }
 * epee : { vers, tranche } oriente la main droite pour que la lame aille dans cette direction ; tranche : le côté où regarde le fil
 */
export const POSES = {
  repos: {
    hanches: [0.045, -0.018, 0], bassin: [0.02, 0.12, 0.078], dos: [0.01, -0.03, -0.06], torse: [0.02, -0.08, -0.055], cou: [0.05, 0, 0.03], tete: [-0.03, 0.12, 0.035],
    piedG: { p: [0.088, 0, -0.015], cap: 0.24 }, piedD: { p: [-0.155, 0, 0.1], cap: -0.42 },
    mainG: { p: [0.29, 0.835, 0.05], coude: [0.5, 0, -0.9], doigts: 'detendue' }, mainD: { p: [-0.3, 0.86, 0.1], coude: [-0.5, 0, -0.9], doigts: 'detendue' },
  },
  // une main sur la hanche, l'autre libre
  assure: {
    hanches: [-0.03, -0.012, 0], bassin: [0.02, -0.12, -0.05], dos: [0.02, 0.04, 0.035], torse: [0.02, 0.1, 0.04], cou: [0.04, 0, -0.02], tete: [-0.02, 0.1, -0.03],
    piedD: { p: [-0.12, 0, -0.02], cap: -0.24 }, piedG: { p: [0.18, 0, 0.1], cap: 0.45 },
    mainG: { p: [0.215, 1.035, 0.085], coude: [1, 0.1, -0.5], doigts: 'pose', vers: [-0.55, -0.62, 0.55], pouce: [-0.3, 0.2, -1] }, mainD: { p: [-0.33, 0.85, 0.04], coude: [-0.6, 0, -0.8], doigts: 'detendue' },
  },
  // bouclier remonté devant l'épaule, pointe de l'épée vers le sol
  fiere: {
    hanches: [-0.036, -0.014, 0], bassin: [0.02, -0.14, -0.06], dos: [0.01, 0.05, 0.04], torse: [0.0, 0.1, 0.045], cou: [0.04, 0, -0.02], tete: [-0.05, 0.02, -0.03],
    piedD: { p: [-0.115, 0, -0.03], cap: -0.22 }, piedG: { p: [0.185, 0, 0.12], cap: 0.5 },
    mainD: { p: [-0.36, 0.9, 0.15], coude: [-0.7, 0, -0.8], doigts: 'poing' }, epee: { vers: [-0.16, -0.9, 0.36], pouce: [0, 0, 1] },
    mainG: { p: [0.25, 1.07, 0.235], coude: [0.9, -0.5, -0.4], doigts: 'poing' }, bouclier: { face: [0.8, 0.1, 0.62], haut: [-0.12, 1, 0] },
  },
  // épée basse à droite, bouclier au bras gauche : au calme, armé
  arme: {
    hanches: [0.042, -0.02, 0], bassin: [0.02, 0.16, 0.075], dos: [0.02, -0.04, -0.055], torse: [0.03, -0.1, -0.055], cou: [0.05, 0, 0.02], tete: [-0.02, 0.0, 0.03],
    piedG: { p: [0.095, 0, 0.0], cap: 0.3 }, piedD: { p: [-0.17, 0, 0.09], cap: -0.45 },
    mainD: { p: [-0.35, 0.9, 0.13], coude: [-0.7, 0, -0.85], doigts: 'poing' }, epee: { vers: [-0.2, -0.88, 0.42], pouce: [0, 0, 1] },
    mainG: { p: [0.29, 1.0, 0.2], coude: [0.85, -0.3, -0.6], doigts: 'poing' }, bouclier: { face: [0.88, 0.06, 0.5], haut: [-0.05, 1, 0] },
  },
  // l'épée au repos sur l'épaule droite, le bouclier au côté
  epaule: {
    hanches: [0.044, -0.02, 0], bassin: [0.02, 0.14, 0.078], dos: [0.01, -0.03, -0.06], torse: [-0.01, -0.06, -0.05], cou: [0.05, 0, 0.02], tete: [-0.03, 0.04, 0.03],
    piedG: { p: [0.095, 0, 0.0], cap: 0.3 }, piedD: { p: [-0.17, 0, 0.1], cap: -0.45 },
    mainD: { p: [-0.3, 1.19, 0.27], coude: [-0.55, -0.9, -0.3], doigts: 'poing' }, epee: { vers: [0.06, 0.8, -0.6], tranche: [1, 0, 0] },
    mainG: { p: [0.3, 0.98, 0.17], coude: [0.85, -0.3, -0.6], doigts: 'poing' }, bouclier: { face: [0.9, 0.05, 0.45], haut: [-0.05, 1, 0] },
  },
  // en garde face au loup
  garde: {
    hanches: [0.0, -0.085, 0.01], bassin: [0.1, -0.3, 0], dos: [0.06, 0.04, 0], torse: [0.09, 0.06, 0.01], cou: [-0.04, 0.05, 0], tete: [-0.06, 0.14, 0],
    piedG: { p: [0.17, 0, 0.23], cap: 0.12 }, piedD: { p: [-0.2, 0, -0.23], cap: -0.85 },
    mainD: { p: [-0.43, 1.16, 0.06], coude: [-0.75, -0.6, -0.5], doigts: 'poing' }, epee: { vers: [-0.34, 0.86, -0.2], tranche: [1, 0.2, 0] },
    mainG: { p: [0.16, 1.18, 0.39], coude: [0.9, -0.75, 0.0], doigts: 'poing' }, bouclier: { face: [0.24, 0.04, 1], haut: [0, 1, 0] },
  },
  // le casque sous le bras gauche, la main droite sur la ceinture
  casque: {
    hanches: [0.028, -0.012, 0], bassin: [0.02, 0.1, 0.045], dos: [0.01, -0.02, -0.03], torse: [0.0, -0.06, -0.03], cou: [0.03, 0, 0.02], tete: [-0.04, 0.16, 0.02],
    piedG: { p: [0.13, 0, -0.01], cap: 0.3 }, piedD: { p: [-0.17, 0, 0.09], cap: -0.45 },
    mainG: { p: [0.3, 1.0, 0.235], coude: [0.9, 0, -0.7], doigts: 'tient', vers: [-0.25, -0.15, 1], pouce: [-0.7, 0.75, 0.1] }, mainD: { p: [-0.35, 0.86, 0.09], coude: [-0.6, 0, -0.8], doigts: 'poing' }, epee: { vers: [-0.18, -0.93, 0.33], pouce: [0, 0, 1] },
  },
  marche: {
    hanches: [0, -0.03, 0], bassin: [0.05, 0.12, 0], dos: [0.03, -0.08, 0], torse: [0.05, -0.14, 0], cou: [0, 0.04, 0], tete: [-0.03, 0.08, 0],
    piedG: { p: [0.09, 0, 0.29], cap: 0.08, pointe: -0.22 }, piedD: { p: [-0.095, 0.075, -0.3], cap: -0.1, pointe: 0.62 },
    mainD: { p: [-0.33, 0.9, 0.22], coude: [-0.5, 0, -1], doigts: 'poing' }, epee: { vers: [-0.25, -0.35, 0.9], pouce: [0, 0, 1] },
    mainG: { p: [0.34, 0.92, 0.0], coude: [0.6, 0, -0.9], doigts: 'poing' }, bouclier: { face: [0.95, 0.05, 0.1], haut: [0, 1, 0] },
  },
  portrait: { bassin: [0, 0, 0], tete: [0, 0, 0], mainG: { p: [0.33, 0.85, 0.03], coude: [0.5, 0, -0.9], doigts: 'detendue' }, mainD: { p: [-0.33, 0.85, 0.03], coude: [-0.5, 0, -0.9], doigts: 'detendue' } },
};

/** Quaternion d'un os dont l'axe -y va dans la direction « bas » et l'axe z vers « avant ». */
function repere(bas, avant) {
  const y = bas.clone().normalize().negate(), z = avant.clone().addScaledVector(y, -avant.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, z));
}
const monde = (o) => ({ p: new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(o.matrixWorld)) });
function orienter(os, q) { const p = monde(os.parent).q.invert(); os.quaternion.copy(p.multiply(q)); os.updateMatrixWorld(true); }

/** Deux os et un but : place l'articulation du milieu du côté « pli ». sens : 1 genou (plie en arrière), -1 coude (plie en avant). */
function plier(haut, bas, but, pli, l1, l2, sens) {
  const S = monde(haut).p, d = but.clone().sub(S), L = Math.min(d.length(), (l1 + l2) * 0.9985), u = d.normalize(), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const n = pli.clone().addScaledVector(u, -pli.dot(u)).normalize(), M = S.clone().addScaledVector(u, a).addScaledVector(n, h), T = S.clone().addScaledVector(u, L);
  const av = n.multiplyScalar(sens);
  orienter(haut, repere(M.clone().sub(S), av)); orienter(bas, repere(T.sub(M), av));
}

export function prendrePose(rig, genre, nom, ecu = false) {
  const P = typeof nom === 'string' ? POSES[nom] : nom, M = MESURES[genre], s = M.taille / 1.8, B = rig.bones, l = genre === 'femme' ? 0.93 : 1;
  for (const n in rig.rest) { B[n].position.copy(rig.rest[n].pos); B[n].quaternion.copy(rig.rest[n].quat); }
  const angle = (n, v) => { if (v) B[n].quaternion.setFromEuler(new THREE.Euler(v[0], v[1], v[2], 'YXZ')); };
  if (P.hanches) B.hips.position.add(V(P.hanches).multiplyScalar(s));
  angle('hips', P.bassin); angle('spine', P.dos); angle('chest', P.torse); angle('neck', P.cou); angle('head', P.tete);
  rig.group.updateMatrixWorld(true);
  // les buts sont donnés dans le repère du personnage : on travaille groupe à l'origine
  const G = rig.group, garde = { p: G.position.clone(), q: G.quaternion.clone() }; G.position.set(0, 0, 0); G.quaternion.identity(); G.updateMatrixWorld(true);
  for (const [c, k, f, m] of [['L', 1, P.piedG, P.mainG], ['R', -1, P.piedD, P.mainD]]) {
    const F = f || { p: [M.cheville[0] * k / s, 0, M.cheville[2]], cap: 0.12 * k }, cap = F.cap || 0;
    const but = V([F.p[0] * s, M.cheville[1] + F.p[1] * s, F.p[2] * s]);
    plier(B[`thigh${c}`], B[`shin${c}`], but, V([Math.sin(cap) * 0.8 + 0.1 * k, 0, 1]), Math.hypot(...M.genou.map((v, i) => v - M.hanche[i])), Math.hypot(...M.cheville.map((v, i) => v - M.genou[i])), 1);
    orienter(B[`foot${c}`], new THREE.Quaternion().setFromEuler(new THREE.Euler(F.pointe || 0, cap, 0, 'YXZ')));
    if (F.pointe > 0) B[`toe${c}`].rotation.x = -F.pointe * 0.9;
    if (m) {
      const t = V([m.p[0] * s * l, m.p[1] * s, m.p[2] * s]);
      plier(B[`arm${c}`], B[`fore${c}`], t, V(m.coude), M.bras, M.avant, -1);
      if (m.vers) orienter(B[`hand${c}`], repere(V(m.vers), V(m.pouce)));
      const [a, b, p] = MAINS[m.doigts || 'detendue'];
      B[`doigts${c}`].rotation.z = a * k; B[`phalanges${c}`].rotation.z = b * k; B[`pouce${c}`].rotation.set(0.35 * p, -1.0 * p * k, -0.75 * p * k);   // le pouce passe devant les doigts
    }
    // l'épaulière suit le bras à moitié
    const e = B[`epauliere${c}`], repos = rig.rest[`epauliere${c}`].quat, pend = new THREE.Quaternion(); e.quaternion.copy(repos).slerp(B[`arm${c}`].quaternion, 0.5); void pend;
  }
  if (P.epee) {   // la main se tourne pour que la lame (axe z de la main) aille où il faut, le poignet restant plausible
    const lame = V(P.epee.vers).normalize(), av = monde(B.foreR), bas = new THREE.Vector3(0, -1, 0).applyQuaternion(av.q);
    const y = bas.clone().addScaledVector(lame, -bas.dot(lame)).normalize().negate();
    if (P.epee.tranche) { const t = V(P.epee.tranche); t.addScaledVector(lame, -t.dot(lame)).normalize(); if (t.dot(y) < 0) t.negate(); y.lerp(t, 0.7).normalize(); }   // le poignet tourne : on voit le plat de la lame
    const x = new THREE.Vector3().crossVectors(y, lame);
    orienter(B.handR, new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, y, lame)));
  }
  if (P.bouclier) {
    // le plat du bouclier longe l'avant-bras : on garde la direction voulue, à l'os près ; un écu reste pointe en bas
    const axe = new THREE.Vector3(0, 1, 0).applyQuaternion(monde(B.foreL).q), z = V(P.bouclier.face); z.addScaledVector(axe, -z.dot(axe)).normalize(); const y = ecu ? V(P.bouclier.haut).lerp(axe.y > 0 ? axe : axe.clone().negate(), 0.35) : axe, yy = y.addScaledVector(z, -y.dot(z)).normalize(), x = new THREE.Vector3().crossVectors(yy, z);
    orienter(B.shield, new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, yy, z)));
  }
  // cheveux longs et cape : ils pendent, quelle que soit l'inclinaison de la tête
  const pend = (n, fx = 0) => { const q = monde(B[n].parent).q.invert(), cap = new THREE.Euler().setFromQuaternion(monde(B.chest).q, 'YXZ').y; B[n].quaternion.copy(q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(fx, cap, 0, 'YXZ')))); B[n].updateMatrixWorld(true); };
  pend('meches', P.penche || 0.05); pend('tresseL'); pend('tresseR');
  if (B.cape01) for (let i = 0; i < 3; i++) pend(`cape${i}1`, P.cape || 0);
  G.position.copy(garde.p); G.quaternion.copy(garde.q); G.updateMatrixWorld(true);
}
