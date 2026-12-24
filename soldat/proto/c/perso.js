// Le personnage du style C (« Médiéval ») : on choisit le genre, le visage, la coiffure, la tenue… et on reçoit un modèle animable.
//   const p = createPerso({ genre: 'homme', visage: 'rude', peau: 'hale', cheveux: 'courts', couleurCheveux: 'brun', barbe: 'courte', tenue: 'cuir' });
//   scene.add(p.group); p.poser('garde');
import * as THREE from 'three';
import { creerPersonnage, porter, versRgb, mele, filtrer } from '../../src/render/sculpt.js';
import { prendre, existe } from './banque.js';
import './catalogue.js';
import { squelette, MESURES } from './mesures.js';
import { reglages, VISAGES } from './tete.js';
import { matierePersonnage, MATIERES } from './matiere.js';
import { coiffure, sousCheveux, mechesBarbe } from './cheveux.js';
import { refletPiece, changeOs } from './outils.js';
import { prendrePose, POSES } from './poses.js';
import { dessinVisage } from './visage-peint.js';
import { LAMES_TAILLE } from './tenue-plaques.js';

export const PEAUX = { clair: 0xd0a095, dore: 0xae7f6b, brun: 0x735348, ebene: 0x483430 };
export const CHEVEUX = { noir: 0x1e1a1b, brun: 0x3d281d, chatain: 0x57402f, blond: 0x9a825d, roux: 0x74402a, gris: 0x83827f };
export const YEUX = { brun: 0x4a2a16, noisette: 0x6b4a26, vert: 0x4c5f3a, bleu: 0x41637f, gris: 0x5f6b70 };
const couleur = (liste, v) => (typeof v === 'number' ? v : liste[v] ?? Object.values(liste)[0]);

/** Copie une pièce blanche en la teintant. fn(x, y, z, nx, ny, nz, zone) → [r,g,b] linéaire à multiplier. */
export function teinter(p, fn) {
  const col = Float32Array.from(p.col);
  for (let i = 0; i < p.zone.length; i++) { const a = i * 3, c = fn(p.pos[a], p.pos[a + 1], p.pos[a + 2], p.zones[p.zone[i]], p.nor[a + 1]); if (c) for (let k = 0; k < 3; k++) col[a + k] = Math.min(1, col[a + k] * c[k]); }
  return { ...p, col };
}

/** Attributs de la matière : numéro de matière, position et normale de repos. */
export function habille(geo, piece) {
  const n = piece.pos.length / 3, mat = new Float32Array(n * 4), ids = piece.zones.map((z) => MATIERES[z.split(':')[0]] ?? 0);
  for (let i = 0; i < n; i++) { mat[i * 4 + 2] = ids[piece.zone[i]]; if (piece.uv) { mat[i * 4] = piece.uv[i * 2]; mat[i * 4 + 1] = piece.uv[i * 2 + 1]; mat[i * 4 + 3] = piece.uvOn[i]; } }
  geo.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
  geo.setAttribute('aRepos', new THREE.BufferAttribute(Float32Array.from(piece.repos || piece.pos), 3));
  geo.setAttribute('aReposN', new THREE.BufferAttribute(Float32Array.from(piece.nor), 3));
}

/** Les emplacements d'équipement, et ce que porte chaque tenue. Un morceau absent est simplement vide. */
export const EMPLACEMENTS = ['tete', 'cou', 'epaules', 'dos', 'torse', 'mains', 'taille', 'jambes', 'pieds', 'arme', 'bouclier'];
export const TENUES = { linge: ['torse', 'taille', 'jambes'], depart: EMPLACEMENTS, cuir: EMPLACEMENTS, plaques: EMPLACEMENTS };
const DES_DEUX_COTES = ['epaules', 'mains', 'pieds'];

/**
 * tenue : 'linge' | 'depart' | 'cuir' | 'plaques'.
 * equipement (facultatif) : remplace un emplacement à la fois, par exemple { dos: 'plaques', tete: null }.
 * casque : 'tete' (porté), 'bras' (sous le bras gauche) ou false. Par défaut le visage reste découvert.
 */
export function createPerso({ genre = 'homme', peau = 'clair', visage = 'franc', cheveux = 'courts', couleurCheveux = 'brun', barbe = 'aucune', yeux = null, couleurYeux = 'brun', detail = 'aucun', tenue = 'linge', equipement = {}, casque = false, expression = null, contour = 0.0042 } = {}) {
  const teint = versRgb(couleur(PEAUX, peau)), poil = couleur(CHEVEUX, couleurCheveux), v = reglages(genre, visage), M = MESURES[genre];
  const porte = {};
  for (const e of EMPLACEMENTS) { const t = e in equipement ? equipement[e] : TENUES[tenue].includes(e) ? tenue : null; if (t && existe(`${genre}/${e}/${t}`)) porte[e] = t; }
  if (!porte.torse) { porte.torse = 'linge'; porte.taille ??= 'linge'; }
  porte.jambes ??= 'linge';
  if (!casque && !('tete' in equipement)) delete porte.tete;
  if (casque === 'bras') delete porte.bouclier;   // le bras gauche tient déjà le casque
  // ce qu'une couche recouvre entièrement n'est pas dessiné : manche sous le brassard, chausses sous la botte et sous la jupe, cou sous le col
  const Y0 = M.epaule[1], X0 = M.epaule[0], bras = (x, y) => ((Math.abs(x) - X0 - (y - Y0)) * 0.70711 - M.bras) / M.avant, jupe = { linge: 0.715, depart: 0.595, cuir: 0.655, plaques: 0.585 }[porte.torse] * M.taille / 1.8;
  const manche = { depart: [0.44, 0.85], cuir: [0.18, 0.64], plaques: [0.27, 0.8] }[porte.mains], haute = { depart: M.cheville[1] + 0.02, cuir: M.genou[1] - 0.1, plaques: M.cheville[1] + 0.012 }[porte.pieds], col = { depart: M.neck[1] - 0.012, cuir: M.neck[1] - 0.006, plaques: M.neck[1] - 0.004 }[porte.cou];
  const allege = (p, e) => {
    const cache = e === 'torse' && manche ? (x, y) => { const t = bras(x, y); return Math.abs(x) > X0 + 0.1 && t > manche[0] && t < manche[1]; } : e === 'jambes' ? (x, y) => y > jupe + 0.1 || (haute && y < haute) : e === 'nue' && col ? (x, y, z) => y < col || (y < col + 0.05 && Math.hypot(x, z - M.neck[2] - 0.01) > 0.072 * M.taille / 1.8) : null;
    if (!cache) return p; const n = p.pos.length / 3, V = Uint8Array.from({ length: n }, (_, i) => (cache(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]) ? 1 : 0)), pos = Float32Array.from(p.pos);
    for (let i = 0; i < n; i++) {   // et le bord de la coupe est resserré, pour ne jamais percer la couche du dessus
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], c = x < 0 ? -1 : 1;
      if (e === 'torse' && Math.abs(x) > X0 + 0.1) { const t = bras(x, y); if (t > manche[0] - 0.05 && t < manche[1] + 0.05) { const L = (t * M.avant + M.bras) * 0.70711, ax = X0 + L, ay = Y0 - L; pos[i * 3] = c * (ax + (Math.abs(x) - ax) * 0.74); pos[i * 3 + 1] = ay + (y - ay) * 0.74; pos[i * 3 + 2] = M.epaule[2] + (z - M.epaule[2]) * 0.74; } } else if (e === 'jambes' && haute && y < haute + 0.02) { const t = (M.genou[1] - y) / (M.genou[1] - M.cheville[1]), ax = M.genou[0] + (M.cheville[0] - M.genou[0]) * t, az = M.genou[2] + (M.cheville[2] - M.genou[2]) * t - 0.01; pos[i * 3] = c * (ax + (Math.abs(x) - ax) * 0.8); pos[i * 3 + 2] = az + (z - az) * 0.8; }
    }
    return filtrer({ ...p, pos }, Uint8Array.from({ length: p.tri.length / 3 }, (_, t) => (V[p.tri[t * 3]] && V[p.tri[t * 3 + 1]] && V[p.tri[t * 3 + 2]] ? 0 : 1)));
  };
  const pieces = [], peint = () => teint, ajoute = (p) => { if (p) pieces.push(p); };
  const paire = (cle, fn = (p) => p) => { const p = fn(prendre(cle)); pieces.push(p, refletPiece(p)); };
  const poilT = versRgb(poil), ras = mele(poilT, teint.map((c) => c * 0.4), 0.3), teintPoil = (x, y, z, q) => (q.startsWith('ras') ? ras : poilT), sousCasque = casque === 'tete' && porte.tete;
  const coupe = sousCasque ? (cheveux === 'queue' || cheveux === 'longs' || cheveux === 'tresses' ? cheveux : 'rase') : cheveux;
  // le crâne n'est pas dessiné sous les cheveux ; sous un casque, la tempe reste : le bord du casque passe plus haut que les cheveux
  const nue = allege(teinter(prendre(`${genre}/tete/${visage}`), peint), 'nue'), cachee = coupe === 'chauve' ? null : sousCheveux(genre), S = cachee && Uint8Array.from({ length: nue.pos.length / 3 }, (_, i) => (cachee(nue.pos[i * 3], nue.pos[i * 3 + 1], nue.pos[i * 3 + 2]) && !(sousCasque && nue.pos[i * 3 + 2] > M.zTete - 0.03 && nue.pos[i * 3 + 1] < M.yTete + 0.2 * M.tete) ? 1 : 0));
  ajoute(S ? filtrer(nue, Uint8Array.from({ length: nue.tri.length / 3 }, (_, t) => (S[nue.tri[t * 3]] && S[nue.tri[t * 3 + 1]] && S[nue.tri[t * 3 + 2]] ? 0 : 1))) : nue); ajoute(prendre(`${genre}/yeux/${visage}`));
  if (coupe !== 'chauve') ajoute(teinter(sousCasque ? sansDessus(coiffure(coupe, genre), genre) : coiffure(coupe, genre), teintPoil));
  if (existe(`${genre}/barbe/${visage}/${barbe}`)) { ajoute(teinter(prendre(`${genre}/barbe/${visage}/${barbe}`), teintPoil)); ajoute(teinter(mechesBarbe(genre, visage, barbe), teintPoil)); }
  const gants = porte.mains === 'cuir' || porte.mains === 'plaques';
  // sous une manche longue, la peau du bras s'arrête au poignet : elle ne peut pas percer le tissu quand le coude plie
  const sousManche = ({ linge: 0.7, depart: 0.965, cuir: 0.95, plaques: 0.86 }[porte.torse] ?? 0.7) * (M.bras + M.avant) - 0.045;
  if (!gants) paire(`${genre}/peau/bras`, (p) => { const V = Uint8Array.from({ length: p.pos.length / 3 }, (_, i) => ((Math.abs(p.pos[i * 3]) - X0 - (p.pos[i * 3 + 1] - Y0)) * 0.70711 < sousManche ? 1 : 0)); return teinter(filtrer(p, Uint8Array.from({ length: p.tri.length / 3 }, (_, t) => (V[p.tri[t * 3]] && V[p.tri[t * 3 + 1]] && V[p.tri[t * 3 + 2]] ? 0 : 1))), peint); });
  if (porte.jambes === 'linge' || !porte.pieds) paire(`${genre}/peau/jambe`, (p) => teinter(p, peint));
  for (const e of EMPLACEMENTS) if (porte[e]) {
    const cle = `${genre}/${e}/${porte[e]}`;
    if (DES_DEUX_COTES.includes(e)) paire(cle);
    else if (e === 'tete' && casque === 'bras') ajoute(changeOs(prendre(cle), { head: 'casqueBras' }, sousLeBras(genre)));
    else ajoute(allege(prendre(cle), e));
  }
  const p = creerPersonnage(squelette(genre), pieces, { outline: contour, outlineColor: 0x2a1c17 });
  habille(p.mesh.geometry, assembleUv(p.piece, pieces));
  const trait = traitNet(p, pieces, M);
  if (expression) exprimer(p.mesh.geometry, v, M, expression);   // après habille : le dessin du visage suit la peau
  const dessin = dessinVisage({ genre, visage, peau: teint, poil, barbe, detail, chauve: coupe === 'chauve' });
  p.material.dispose();
  p.material = p.mesh.material = matierePersonnage({ visage: dessin, iris: couleur(YEUX, couleurYeux), tete: { y: M.yTete, z: M.zTete, s: M.tete }, oeil: v.oeil, epaule: M.epaule, lames: LAMES_TAILLE(genre) });
  p.setFlash = (x) => { p.material.userData.flash.value = x; };
  p.setDissolve = (x) => { p.material.userData.dissolve.value = x; p.outline.material.userData.dissolve.value = x; };
  const triangles = p.piece.tri.length / 3, detailTri = pieces.reduce((o, q) => { o[q.nom] = (o[q.nom] || 0) + q.tri.length / 3; return o; }, {});
  return { group: p.group, rig: p, porte, triangles, detailTri, poser: (nom) => prendrePose(p, genre, nom, porte.bouclier === 'plaques'), regard: (x, y) => p.material.userData.regard.value.set(x, y), dispose() { dessin.dispose(); trait.dispose(); p.dispose(); } };
}
/**
 * Le contour ne prend que les faces du dehors. L'envers d'une jupe ou d'une manche, et les rares triangles repliés par la
 * simplification, feraient passer un trait noir devant le tissu : ils sont retirés de l'index du contour (la forme n'en a pas besoin).
 */
function traitNet(p, pieces, M) {
  const { pos, nor, tri } = p.piece, garde = [], sol = M.hips[1] + 0.06, X = M.epaule[0], Y = M.epaule[1], Z = M.epaule[2];
  let t = 0;
  for (const q of pieces) for (const fin = t + q.tri.length; t < fin; t += 3) {
    const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    if (n[0] * (nor[a] + nor[b] + nor[c]) + n[1] * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + n[2] * (nor[a + 2] + nor[b + 2] + nor[c + 2]) <= 0) continue;
    const x = (pos[a] + pos[b] + pos[c]) / 3, y = (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, z = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3, s = x < 0 ? -1 : 1;
    if (['torse', 'mains', 'brassard'].includes(q.nom)) {
      if (q.nom === 'torse' && Math.abs(Math.abs(x) - X) < 0.055 && Math.abs(y - Y + 0.075) < 0.095) continue;   // emmanchure : trop de couches serrées, et l'épaulière est devant
      const e = Math.max(0, ((Math.abs(x) - X) - (y - Y)) / 2); let r = null;
      if (Math.abs(x) > X + 0.02 && e > 0.05 && y > sol - 0.2) r = [x - s * (X + e), y - (Y - e), z - Z]; else if (q.nom === 'torse' && y < sol) r = [x, 0, z];
      if (r && (n[0] * r[0] + n[1] * r[1] + n[2] * r[2]) / (l * (Math.hypot(...r) || 1)) < 0.12) continue;
    }
    garde.push(tri[t], tri[t + 1], tri[t + 2]);
  }
  const G = p.mesh.geometry, g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]);
  g.setIndex(garde); g.boundingSphere = G.boundingSphere; p.outline.geometry = g; return g;
}
/** Une expression : coins de la bouche, joues et sourcils déplacés de quelques millimètres (-1 à 1). */
function exprimer(geo, v, M, { sourire = 0, sourcils = 0 }) {
  const P = geo.attributes.position, G = (a, b) => Math.exp(-a * a - b * b), B = v.bouche, O = v.oeil;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) / M.tete, y = (P.getY(i) - M.yTete) / M.tete, z = (P.getZ(i) - M.zTete) / M.tete, a = Math.abs(x), c = x < 0 ? -1 : 1; if (y < 0.01 || y > 0.17 || z < 0.03) continue;
    const coin = G((a - B.l * 1.05) / 0.013, (y - B.y) / 0.012), joue = G((a - 0.04) / 0.018, (y - 0.088) / 0.014), dedans = G((a - 0.014) / 0.012, (y - O.y - 0.018) / 0.009), dehors = G((a - 0.042) / 0.016, (y - O.y - 0.021) / 0.009);
    P.setXYZ(i, P.getX(i) + M.tete * c * (0.0026 * sourire * coin - 0.0012 * Math.min(sourcils, 0) * -dedans), P.getY(i) + M.tete * (0.0044 * sourire * coin + 0.0022 * sourire * joue + sourcils * (0.0034 * dedans + 0.0018 * dehors)), P.getZ(i) + M.tete * (0.0018 * Math.max(sourire, 0) * joue - 0.0012 * sourire * coin));
  }
  P.needsUpdate = true;
}
/** Sous un casque, il ne reste des cheveux que ce qui dépasse en bas ; la racine est resserrée, pour sortir de dessous le bord et non au travers. */
function sansDessus(p, g) {
  const M = MESURES[g], y = M.yTete + 0.07 * M.tete, zc = M.zTete - 0.012, pos = Float32Array.from(p.pos);
  for (let i = 0; i < pos.length; i += 3) { const t = Math.max(0, Math.min(1, ((pos[i + 1] - M.yTete) / M.tete + 0.075) / 0.11)), k = 1 - 0.27 * t * t * (3 - 2 * t); pos[i] *= k; pos[i + 2] = zc + (pos[i + 2] - zc) * k; }
  return filtrer({ ...p, pos }, Uint8Array.from({ length: p.tri.length / 3 }, (_, t) => (p.pos[p.tri[t * 3] * 3 + 1] < y || p.pos[p.tri[t * 3 + 1] * 3 + 1] < y ? 1 : 0)));
}
/** Place le casque (sculpté sur la tête) sous le bras gauche, l'ouverture vers le bas et l'avant. */
function sousLeBras(g) {
  const M = MESURES[g], s = M.taille / 1.8, c = [0, M.yTete + 0.16 * M.tete, M.zTete - 0.01], b = [0.285 * s, M.hips[1] + 0.135 * s, 0.075], q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.35, 0.5, -0.3)), v = new THREE.Vector3();
  return (p) => { v.set(p[0] - c[0], p[1] - c[1], p[2] - c[2]).applyMatrix4(q); return [v.x + b[0], v.y + b[1], v.z + b[2]]; };
}
function assembleUv(tout, pieces) {
  const n = tout.pos.length / 3; if (!pieces.some((p) => p.uv)) return tout;
  const uv = new Float32Array(n * 2), uvOn = new Float32Array(n); let o = 0;
  for (const p of pieces) { const k = p.pos.length / 3; if (p.uv) { uv.set(p.uv, o * 2); if (p.uvOn) uvOn.set(p.uvOn, o); else uvOn.fill(1, o, o + k); } o += k; }
  return { ...tout, uv, uvOn };
}
export { VISAGES, POSES, mele, porter, existe };
