// Comment chaque objet se tient. L'objet garde sa vraie taille : les doigts se ferment sur l'épaisseur de sa poignée.
// Les fiches (milieu de la poignée, axe, épaisseur, pointe, corde, foyer…) viennent de l'atelier avec les modèles (banque.fiches, voir armes.mjs).
import * as THREE from 'three';

const DOIGTS = ['index', 'middle', 'ring', 'pinky'], PAUME = 0.0165, CHAIR = 0.0082, V = () => new THREE.Vector3();
const _a = V(), _h = V(), _q = new THREE.Quaternion();
const { hypot, atan2, asin, max, min } = Math;
/** Direction de la poignée dans la main au repos (bras en croix), vue de la main droite : du petit doigt vers l'index, et un peu vers l'avant du bras. */
const BIAIS = 0.16;   // le plateau s'écarte de l'avant-bras vers le coude : la manche ou le gantelet passe derrière
const PENTE = { epee: 0.3, baton: 0.16, arc: 0.1, bouclier: 0.06 };

/**
 * Place l'objet dans la main au repos. Repère d'un objet : poignée à l'origine, debout le long de +y, belle face vers +z.
 * Épée et bâton (main droite) : la lame sort du côté du pouce, un tranchant vers l'avant du bras. Bouclier (main gauche) : le plateau sur le dos du poing,
 * le haut du côté du pouce, l'avant-bras dans la sangle. Arc (main gauche) : le bras tendu montre la cible, la corde est vers le coude.
 */
export function placeObjet(S, cote, famille, epaisseur, p, q) {
  const R = S.repos, s = cote === 'l' ? 1 : -1, a = R[`index_01_${cote}`].p, b = R[`pinky_01_${cote}`].p, m = R[`middle_01_${cote}`].p;
  p.set((a.x + b.x + m.x) / 3 + s * (famille === 'arc' ? 0.002 : 0.008), m.y - PAUME - epaisseur / 2, (a.z + b.z) / 2);
  return orienteObjet(famille, cote, q);
}
/** L'orientation d'un objet dans la main au repos : la même pour tous les corps (les animations s'en servent aussi). */
export function orienteObjet(famille, cote, q) {
  const s = cote === 'l' ? 1 : -1, k = PENTE[famille] ?? 0.2, y = V().set(s * k, 0, 1).normalize(), x = V(), z = V();
  if (famille === 'bouclier') { _a.set(0, 1, 0); _h.crossVectors(y, _a); x.copy(_h).multiplyScalar(Math.cos(BIAIS)).addScaledVector(_a, Math.sin(BIAIS)); z.crossVectors(x, y); } else if (famille === 'arc') { z.set(1, 0, -k).normalize(); x.crossVectors(y, z); } else { x.set(s, 0, -k).normalize(); z.crossVectors(x, y); }
  return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/**
 * Prépare la fermeture d'une main : pour chaque os des doigts, sa rotation ouverte et sa rotation fermée. Ensuite serre(k) (0 : ouverte, 1 : fermée) ne fait que mêler.
 * prise : { p, q, epaisseur } (objet tenu, au repos) ou null (poing vide).
 */
export function prepareMain(S, cote, prise) {
  const R = S.repos, s = cote === 'l' ? 1 : -1, os = [], ouvert = [], ferme = [];
  const ajoute = (nom, angles) => { const r = R[nom], o = r.lq.clone(), f = r.lq.clone(); for (const [axe, ouv, fer] of angles) { _a.copy(axe).applyQuaternion(_q.copy(r.q).invert()); o.multiply(_q.setFromAxisAngle(_a, ouv)); f.multiply(new THREE.Quaternion().setFromAxisAngle(_a, fer)); } os.push(S.os[nom]); ouvert.push(o); ferme.push(f); };
  const axe = new THREE.Vector3(0, 0, -s); if (prise) _h.set(0, 1, 0).applyQuaternion(prise.q);
  DOIGTS.forEach((f, n) => {
    const P = [1, 2, 3].map((i) => R[`${f}_0${i}_${cote}`].p), F = R[`${f}_04_leaf_${cote}`].p, tous = [...P, F], xy = tous.map((p) => [p.x * s, p.y]), l = [0, 1, 2].map((i) => hypot(xy[i + 1][0] - xy[i][0], xy[i + 1][1] - xy[i][1])), a0 = [0, 1, 2].map((i) => atan2(-(xy[i + 1][1] - xy[i][1]), xy[i + 1][0] - xy[i][0])), flex = [];
    if (prise) {   // chaque phalange tourne jusqu'à toucher la poignée, ni dedans ni au-dessus
      const t = (P[0].z - prise.p.z) / _h.z, cx = (prise.p.x + _h.x * t) * s, cy = prise.p.y + _h.y * t, rayon = prise.epaisseur / 2 + CHAIR * (n === 3 ? 0.85 : 1); let [x, y] = xy[0], avant = 0;
      for (let i = 0; i < 3; i++) { const dx = cx - x, dy = -(cy - y), L = hypot(dx, dy), but = atan2(dy, dx) - asin(min(1, rayon / max(L, 1e-4))); const g = min([1.45, 1.75, 1.2][i], max(i ? 0.15 : -0.12, but - a0[i] - avant)); flex.push(g); avant += g; x += Math.cos(a0[i] + avant) * l[i]; y -= Math.sin(a0[i] + avant) * l[i]; }
    } else flex.push(1.25, 1.6, 0.9);
    for (let i = 0; i < 3; i++) ajoute(`${f}_0${i + 1}_${cote}`, [[axe, [0.22, 0.26, 0.16][i] + n * 0.05, flex[i]]]);
  });
  // le pouce passe sous la paume, puis se referme par-dessus les doigts
  const gros = prise ? min(1, max(0, (prise.epaisseur - 0.02) / 0.02)) : 0, dessous = new THREE.Vector3(s, 0, 0), dedans = new THREE.Vector3(0, -s, 0);
  const T = [1, 2, 3].map((i) => R[`thumb_0${i}_${cote}`].p).concat(R[`thumb_04_leaf_${cote}`].p), plie = [[0.75, 0.05], [0.25, 0.55 - 0.15 * gros], [0.1, 0.75 - 0.2 * gros]]; let k = 1;
  if (prise) for (; k > 0.3; k -= 0.05) {   // il s'ouvre jusqu'à ne plus entrer dans la poignée
    const Q = new THREE.Quaternion(), p = T[0].clone(); let pres = 9; for (let i = 0; i < 3; i++) { Q.multiply(_q.setFromAxisAngle(dessous, plie[i][0] * k)).multiply(_q.setFromAxisAngle(dedans, -plie[i][1] * k)); const d = V().copy(T[i + 1]).sub(T[i]).applyQuaternion(Q); for (const t of [0.5, 1]) { _a.copy(p).addScaledVector(d, t).sub(prise.p); pres = min(pres, _a.addScaledVector(_h, -_a.dot(_h)).length()); } p.add(d); }
    if (pres > prise.epaisseur / 2 + 0.0055) break;
  }
  plie.forEach(([a, b], i) => ajoute(`thumb_0${i + 1}_${cote}`, [[dessous, i ? 0 : 0.25, a * k], [dedans, 0.08, -b * k]]));
  return (k) => { for (let i = 0; i < os.length; i++) os[i].quaternion.copy(ouvert[i]).slerp(ferme[i], k); };
}
