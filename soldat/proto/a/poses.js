// Poses fixes pour montrer le personnage. Une rotation nulle = membre pendant droit, comme dans src/render/hero.js.
// Les pieds se posent par calcul (le corps peut se déhancher, ils restent au sol). Un bras se donne en angles { bras, avant, main },
// ou par le but de la main { vers, coude } ; une arme tenue par { tenir, coude, lame } et un bouclier par { tenir, coude, ecu, haut }.
import * as THREE from 'three';

/** Distances en mètres pour l'homme (la femme les réduit à sa taille), x vers sa gauche, z devant. pied : [x, avance, ouverture, talon levé]. */
export const POSES = {
  droit: { brasD: { bras: [0, 0, -0.14], avant: [-0.2, 0, 0] }, brasG: { bras: [0, 0, 0.14], avant: [-0.2, 0, 0] } },
  // appui sur une jambe, bras souples
  repos: { hanches: [0.035, -0.012, 0], bassin: [0, -0.12, 0.09], taille: [0.02, 0.1, -0.09], torse: [0, 0.08, -0.07], tete: [0.02, 0.16, 0.06], piedG: [0.105, -0.02, 0.24], piedD: [-0.185, 0.09, -0.5], brasD: { bras: [0.14, 0, -0.24], avant: [-0.45, 0, 0.05], main: [0, 0, 0.08] }, brasG: { bras: [-0.1, 0, 0.2], avant: [-0.4, 0, 0], main: [0, 0, -0.08] } },
  // un poing sur la hanche, menton levé
  fier: { hanches: [-0.04, -0.012, 0], bassin: [0, 0.12, -0.1], taille: [-0.04, -0.08, 0.1], torse: [-0.05, -0.08, 0.08], tete: [-0.03, -0.16, -0.07], piedG: [0.2, 0.09, 0.5], piedD: [-0.105, -0.01, -0.18], brasD: { bras: [0.1, 0, -0.24], avant: [-0.42, 0, 0], main: [0, 0, 0.1] }, brasG: { vers: [0.225, 0.835, 0.06], coude: [1, -0.05, -0.55], main: [0.1, 0.5, -0.75] } },
  // armé, au calme : lame basse sur le côté, bouclier au flanc
  arme: { hanches: [0.032, -0.014, 0], bassin: [0, -0.14, 0.08], taille: [0.02, 0.08, -0.07], torse: [-0.02, 0.1, -0.06], tete: [0.02, 0.12, 0.05], piedG: [0.115, -0.03, 0.25], piedD: [-0.19, 0.1, -0.48], brasD: { tenir: [-0.45, 0.78, 0.13], coude: [-0.75, -0.1, -0.7], lame: [-0.3, -0.42, 0.85] }, brasG: { tenir: [0.4, 0.8, 0.16], coude: [0.9, -0.2, -0.5], ecu: [0.78, 0.1, 0.62], haut: [0, 1, 0] } },
  // aux aguets : genoux souples, bouclier relevé, lame prête
  aguets: { hanches: [0.02, -0.035, -0.02], bassin: [0.03, -0.3, 0.05], taille: [0.05, 0.08, -0.05], torse: [0.02, 0.1, -0.04], tete: [-0.05, 0.2, 0.03], piedG: [0.14, 0.12, 0.15], piedD: [-0.18, -0.13, -0.75], brasD: { tenir: [-0.5, 0.82, 0.05], coude: [-0.7, 0, -0.8], lame: [-0.42, -0.22, 0.88] }, brasG: { tenir: [0.33, 0.95, 0.27], coude: [1, -0.5, -0.2], ecu: [0.5, 0.05, 0.86], haut: [0.12, 1, 0] } },
  // en garde : bien campé, lame levée en arrière, bouclier devant
  garde: { hanches: [0, -0.065, -0.01], bassin: [0.06, -0.42, 0], taille: [0.1, 0.08, 0], torse: [0.08, 0.14, 0], tete: [-0.12, 0.22, 0], piedG: [0.15, 0.2, 0.1], piedD: [-0.19, -0.19, -0.75], brasD: { tenir: [-0.47, 1.13, -0.02], coude: [-0.6, -0.7, -0.5], lame: [-0.18, 0.88, 0.42] }, brasG: { tenir: [0.27, 0.97, 0.33], coude: [1, -0.6, -0.1], ecu: [0.3, 0.04, 0.95], haut: [0.1, 1, 0] } },
  // la lame posée sur l'épaule, sûr de lui
  epaule: { hanches: [-0.035, -0.012, 0], bassin: [0, 0.12, -0.09], taille: [-0.03, -0.06, 0.09], torse: [-0.04, -0.08, 0.07], tete: [0.0, -0.02, 0.06], piedG: [0.2, 0.1, 0.5], piedD: [-0.105, -0.02, -0.2], brasD: { tenir: [-0.29, 1.03, 0.235], coude: [-0.9, -0.75, 0.05], lame: [0.02, 0.73, -0.68] }, brasG: { tenir: [0.42, 0.78, 0.08], coude: [0.9, -0.1, -0.6], ecu: [0.82, 0.12, 0.56], haut: [-0.1, 1, 0.05] } },
  // la lame plantée devant soi, main sur la poignée
  plante: { hanches: [0.03, -0.012, 0], bassin: [0, -0.1, 0.07], taille: [-0.03, 0.06, -0.06], torse: [-0.05, 0.06, -0.05], tete: [0.03, 0.12, 0.02], piedG: [0.125, -0.02, 0.35], piedD: [-0.2, 0.06, -0.5], brasD: { tenir: [-0.3, 0.865, 0.3], coude: [-1, -0.1, -0.35], lame: [-0.05, -1, 0.06] }, brasG: { tenir: [0.43, 0.74, 0.1], coude: [0.9, -0.1, -0.5], ecu: [0.74, 0.06, 0.67], haut: [-0.06, 1, 0] } },
};

const e = new THREE.Euler(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), V = () => new THREE.Vector3();
const vy = V(), vx = V(), vz = V(), pole = V(), de = V(), vers = V(), coude = V();
const tourne = (b, r) => b.quaternion.setFromEuler(e.set(r[0], r[1], r[2], 'YXZ'));

export function appliquerPose(perso, P) {
  const { rig, mesures: m, group } = perso, B = rig.bones, T = m.menton / 1.292;
  for (const n in rig.rest) { B[n].position.copy(rig.rest[n].pos); B[n].quaternion.copy(rig.rest[n].quat); }
  const h = P.hanches || [0, 0, 0];
  B.hips.position.x += h[0] * T; B.hips.position.y += h[1] * T; B.hips.position.z += h[2] * T;
  tourne(B.hips, P.bassin || [0, 0, 0]); tourne(B.spine, P.taille || [0, 0, 0]); tourne(B.chest, P.torse || [0, 0, 0]);
  const t = P.tete || [0, 0, 0]; tourne(B.neck, t.map((v) => v * 0.4)); tourne(B.head, t.map((v) => v * 0.6));
  const inv = new THREE.Matrix4(), parent = new THREE.Quaternion();
  group.updateMatrixWorld(true); inv.copy(group.matrixWorld).invert();
  // orientation d'un os dans le repère du groupe
  const parentDe = (os) => { M.copy(os.parent.matrixWorld).premultiply(inv); parent.setFromRotationMatrix(new THREE.Matrix4().extractRotation(M)); };
  const fixer = (os, x, y, z) => { q.setFromRotationMatrix(M.makeBasis(x, y, z)); const r = q.clone(); parentDe(os); os.quaternion.copy(parent.invert().multiply(r)); os.updateMatrixWorld(true); };
  /** Deux segments de a au but : le milieu part vers pole ; signe : l'axe z local regarde le pli (genou, 1) ou son dos (coude, −1). */
  const plier = (haut, bas, l1, l2, but, dir, signe) => {
    de.setFromMatrixPosition(haut.matrixWorld).applyMatrix4(inv);
    const d = V().subVectors(but, de), len = Math.min(l1 + l2 - 0.002, Math.max(d.length(), Math.abs(l1 - l2) + 0.03)); d.normalize();
    pole.copy(dir).addScaledVector(d, -dir.dot(d)).normalize();
    const cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    coude.copy(de).addScaledVector(d, l1 * cos).addScaledVector(pole, l1 * sin);
    const fin = de.clone().addScaledVector(d, len);
    for (const [os, a, b] of [[haut, de, coude], [bas, coude, fin]]) { vy.subVectors(a, b).normalize(); vz.copy(pole).multiplyScalar(signe).addScaledVector(vy, -signe * pole.dot(vy)).normalize(); vx.crossVectors(vy, vz).normalize(); fixer(os, vx, vy, vz); }
    return fin;
  };
  for (const c of ['D', 'G']) {
    const n = c === 'D' ? 'R' : 'L', k = c === 'D' ? -1 : 1, b = P[`bras${c}`], [arm, fore, hand] = [B[`arm${n}`], B[`fore${n}`], B[`hand${n}`]];
    if (b.bras) { tourne(arm, b.bras); tourne(fore, b.avant || [0, 0, 0]); tourne(hand, b.main || [0, 0, 0]); arm.updateMatrixWorld(true); } else {
      const dir = V().fromArray(b.coude);
      if (b.vers) { plier(arm, fore, m.bras, m.avantBras, V().fromArray(b.vers).multiplyScalar(T), dir, -1); tourne(hand, b.main || [0, 0, 0]); hand.updateMatrixWorld(true); } else {
        const outil = B[c === 'D' ? 'sword' : 'shield'], cible = V().fromArray(b.tenir).multiplyScalar(T), but = cible.clone(), y = V(), x = V(), z = V();
        for (let i = 0; i < 6; i++) {   // on tourne la main, on regarde où tombe l'objet, on corrige le poignet
          plier(arm, fore, m.bras, m.avantBras, but, dir, -1);
          if (b.lame) { z.fromArray(b.lame).normalize(); y.setFromMatrixColumn(fore.matrixWorld, 1).transformDirection(inv); y.addScaledVector(z, -y.dot(z)).normalize(); x.crossVectors(y, z); }
          else { x.fromArray(b.ecu).normalize(); y.fromArray(b.haut); y.addScaledVector(x, -y.dot(x)).normalize(); z.crossVectors(x, y); }
          fixer(hand, x, y, z);
          but.add(cible.clone().sub(vers.setFromMatrixPosition(outil.matrixWorld).applyMatrix4(inv)));
        }
      }
    }
    // jambe : deux segments, de la hanche au sol
    const [px, av, ouvre, talon = 0] = P[`pied${c}`] || [k * 0.13, 0, k * 0.2, 0], but = V().set(px * T, m.cheville + talon * 0.13, (av - talon * 0.02) * T);
    plier(B[`thigh${n}`], B[`shin${n}`], m.cuisse, m.tibia, but, V().set(Math.sin(ouvre * 0.8), 0, Math.cos(ouvre * 0.8)), 1);
    const pied = B[`foot${n}`]; q.setFromEuler(e.set(talon * 0.9, ouvre, 0, 'YXZ')); const r = q.clone(); parentDe(pied); pied.quaternion.copy(parent.invert().multiply(r)); pied.updateMatrixWorld(true);
  }
  // la cape reste d'aplomb quand le buste se penche
  const s = (P.taille ? P.taille[0] : 0) + (P.torse ? P.torse[0] : 0) + (P.bassin ? P.bassin[0] : 0), penche = (P.taille ? P.taille[2] : 0) + (P.torse ? P.torse[2] : 0) + (P.bassin ? P.bassin[2] : 0);
  for (let i = 0; i < 3; i++) if (B[`cape${i}1`]) tourne(B[`cape${i}1`], [-s * 0.6 + (P.cape || 0), 0, -penche * 0.8]);
  group.updateMatrixWorld(true);
}
