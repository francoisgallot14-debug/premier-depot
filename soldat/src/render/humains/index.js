// Les humains du jeu : corps, visages, coiffures et tenues tirés d'une seule banque (modèles libres de Quaternius, CC0, plus nos pièces).
//
//   await chargeHumains({ reduit })                       décompresse la banque, une fois, au démarrage (reduit : images à moitié, téléphones modestes)
//   createHumain({ perso, equipement, niveauDetail })     → corps ; niveauDetail : 'heros' (≤ 16 000 triangles) ou 'figurant' (≤ 5 000)
//   corps.habille({ perso, equipement })                  change la tenue ou le visage ; les os restent les mêmes objets, `arme`, `bouclier` et `M` sont relus
//   pieceDe(objet)                                        → la pièce seule { group, boite, triangles, setFlash, setDissolve, dispose } (vignettes, butin)
//
// Un humain = un maillage + son contour = 2 appels de dessin (plus l'ombre).
//
// REPÈRES. Mètres, le personnage regarde +z, y vers le haut, `_l` = sa gauche = +x. Au repos : bras en croix, paumes vers le bas.
// Os (corps.os[nom]) : les 65 de Quaternius (root pelvis spine_01..03 neck_01 Head, clavicle upperarm lowerarm hand, index middle ring pinky thumb _01.._03 et _04_leaf,
// thigh calf foot ball), axe y local le long du membre ; leurs rotations de repos ne sont pas nulles : partir de corps.repos[nom] = { p, q (monde), lp, lq (local) }.
// En plus, tous droits au repos (rotation nulle dans le monde) :
//   oeil_l/r (tourner = regarder), paupiere_l/r (tourner sur x de 0 à corps.M.paupiere = fermer), sourcil_l/r, bouche_l/r (commissures) : enfants de Head ;
//   cape{i}{j} : i 0 à 2 (sa gauche, le milieu, sa droite), j 1 à 4 (de haut en bas), cape{i}1 enfant de spine_03 : une cape se simule en tournant ces 12 os ;
//   arme (enfant de hand_r) et bouclier (enfant de hand_l) : l'objet tenu, poignée à l'origine, debout le long de +y, belle face vers +z ;
//   corde, arc_haut, arc_bas, fleche (enfants de bouclier) : l'arc. Tirer : reculer corde.position.z, plier les branches en tournant sur x (haut et bas opposés).
// ATTACHES. corps.arme = la fiche de prise { famille, main 'r'|'l', os ('arme' ou 'bouclier'), mains, prise, axe, epaisseur, base, pointe, longueur, foyer, corde, pointes, allonge, lueur } en mètres
// dans le repère de l'os. L'arc se tient de la main gauche (os « bouclier »), l'épée et le bâton de la droite. corps.bouclier = { poignee, milieu, rayon } ou null.
// corps.serre(cote, k) : ferme la main 'l' ou 'r' (0 à 1) sur la vraie épaisseur de ce qu'elle tient. corps.fleche(oui) montre la flèche encochée (os « fleche »).
import * as THREE from 'three';
import { valide, RACES } from '../../core/perso.js';
import { OBJETS } from '../../core/objets.js';
import { litBanque, reflet } from './lecture.js';
import { creeMatiere, RANGEES, MATIERES } from './matiere.js';
import { assemble, squelette, place } from './corps.js';
import { tenue, TOILE } from './garde-robe.js';
import { coiffure, barbe } from './poils.js';
import { placeObjet, prepareMain } from './prises.js';
export { oriente, pose, POSES } from './poses.js';

let banque = null, attente = null;
/** Lit la banque. À appeler une fois au démarrage ; les appels suivants rendent la même promesse. */
export const chargeHumains = (o) => (attente ||= litBanque(o).then((b) => { for (const g of ['homme', 'femme']) HAUT_JUPE[g] = assouplis(b, g).pos.reduce((h, v, i) => (i % 3 === 1 && v > h ? v : h), 0) - 0.03; b.pieces.objets.fleche = enfuste(b.pieces.objets.fleche); return (banque = b); }));
/** L'arrière de la jupe suit le mollet qui se plie : sinon la botte traverse le tissu à chaque foulée. Et il a un peu plus d'ampleur.
 *  Provisoire, posé par l'assemblage : si atelier/quaternius/couture.mjs fait ce travail, retirer cette fonction, sinon la correction s'applique deux fois. */
function assouplis(b, g) {
  const p = b.pieces[g]['cousu/jupe'], n = (nom) => b.os.findIndex((o) => o[0] === nom), [bassin, cg, cd, mg, md] = ['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r'].map(n), genou = place(b, g, 'calf_l')[1], doux = (x, a, c) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  const poids = new Map();
  for (let i = 0; i < p.n; i++) {
    const x = p.pos[i * 3], y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2] + 0.035, r = Math.hypot(x, z) || 1, derriere = doux(-z / r, 0.05, 0.75), bas = doux(genou + 0.07 - y, 0, 0.22);
    // la doublure n'a pas les mêmes points que l'endroit : on la rentre, sinon elle passe au travers
    if (p.nor[i * 3] * x + p.nor[i * 3 + 2] * z < 0) { const d = (0.022 * doux(genou + 0.45 - y, 0, 0.2) + 0.05 * bas) / r; p.pos[i * 3] -= x * d; p.pos[i * 3 + 2] -= z * d; }
    if (!(derriere * bas > 0)) continue;
    let gauche = 0, droite = 0, reste = 0; for (let k = 0; k < 4; k++) { const o = p.si[i * 4 + k], w = p.sw[i * 4 + k]; if (o === cg || o === mg) gauche += w; else if (o === cd || o === md) droite += w; else reste += w; }
    let avant = 0; for (let k = 0; k < 4; k++) if (p.si[i * 4 + k] === mg || p.si[i * 4 + k] === md) avant += p.sw[i * 4 + k];
    const m = Math.max(avant / (gauche + droite || 1), 0.92 * derriere * bas);
    poids.clear(); poids.set(cg, gauche * (1 - m)); poids.set(mg, gauche * m); poids.set(cd, droite * (1 - m)); poids.set(md, droite * m); poids.set(bassin, reste);
    const l = [...poids].sort((a, c) => c[1] - a[1]).slice(0, 4), total = l.reduce((s, e) => s + e[1], 0); let somme = 0;
    for (let k = 3; k >= 0; k--) { const w = k ? Math.round((l[k][1] / total) * 255) : 255 - somme; somme += w; p.si[i * 4 + k] = l[k][0]; p.sw[i * 4 + k] = w; }
    p.pos[i * 3 + 2] -= 0.045 * derriere * bas;
  }
  return p;
}
/** La flèche de la banque n'a que sa pointe et ses plumes : on lui met un fût (quatre faces), et des plumes claires comme au carquois. */
function enfuste(p) {
  const n = p.n, plus = (a, k, f) => { const r = new a.constructor(a.length + 8 * k); r.set(a); for (let i = 0; i < 8; i++) for (let q = 0; q < k; q++) r[a.length + i * k + q] = f(i, q); return r; };
  const c = (i) => Math.cos((i % 4) * Math.PI / 2), s = (i) => Math.sin((i % 4) * Math.PI / 2), T = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.push(n + i, n + j, n + 4 + j, n + i, n + 4 + j, n + 4 + i); }
  const os = p.si[0], zone = plus(p.zone, 1, () => 1); for (let i = 0; i < n; i++) if ((zone[i] & 7) === 3) zone[i] = 2;
  return { nom: 'fleche', n: n + 8, pos: plus(p.pos, 3, (i, q) => (q === 2 ? (i < 4 ? 0 : 0.662) : 0.0042 * (q ? s(i) : c(i)))), nor: plus(p.nor, 3, (i, q) => (q === 2 ? 0 : q ? s(i) : c(i))), uv: plus(p.uv, 2, (i, q) => p.uv[q]), si: plus(p.si, 4, (i, q) => (q ? 0 : os)), sw: plus(p.sw, 4, (i, q) => (q ? 0 : 255)), zone, tri: new p.tri.constructor([...p.tri, ...T]), tri2: new p.tri2.constructor([...p.tri2, ...T]) };
}
/** La banque lue (contrôles, ateliers) ; null avant chargeHumains. */
export const laBanque = () => banque;

/** Une pièce, ou son reflet si son nom commence par ~. */
function piece(genre, nom) {
  const B = banque.pieces[genre]; if (B[nom]) return B[nom]; if (nom[0] !== '~') return banque.pieces.objets[nom] || null;
  return (B[nom] = B[nom.slice(1)] ? reflet(B[nom.slice(1)], banque.reflets) : null);
}

// ───────── Couleurs ─────────
const _c = new THREE.Color(), RARES = { commun: null, soigne: ['#ffe0a8', 0.26], rare: ['#4aa8ff', 0.7], legendaire: ['#ffa02e', 0.85] };
// la lumière du jeu est forte et chaude : tout est posé un peu plus sombre que sa pastille
const POSE = { peau: [0.8, 0.65, 0.62], cheveux: [0.6, 0.58, 0.58], etoffe: [0.7, 0.7, 0.72], soie: [0.72, 0.72, 0.74], cuir: [0.72, 0.7, 0.7], metal: [0.86, 0.86, 0.86], mailles: [0.86, 0.86, 0.86] }, UN = [1, 1, 1];
function teinte(M, rangee, zone, texte) { const [m, hex] = texte.split(' '), k = POSE[m] || UN; _c.set(hex); const i = (rangee * 4 + zone) * 4; M.palette[i] = _c.r * k[0]; M.palette[i + 1] = _c.g * k[1]; M.palette[i + 2] = _c.b * k[2]; M.palette[i + 3] = MATIERES[m]; }
const rangee = (M, r, c) => c.forEach((t, z) => teinte(M, r, z, t));
const mele = (a, b, t) => `#${_c.set(a).lerp(new THREE.Color(b), t).getHexString()}`;
const couleur = (perso, r) => RACES[perso.race].options[r].find((c) => c.id === perso[r]).couleur;

function peintVisage(M, perso) {
  const peau = couleur(perso, 'peau'), poil = couleur(perso, 'couleurCheveux'), iris = couleur(perso, 'couleurYeux'), P = (h) => `peau ${h}`;
  const rides = perso.detail === 'rides' ? `#${_c.set(peau).multiply(new THREE.Color(0.5, 0.36, 0.3)).getHexString()}` : peau;
  rangee(M, RANGEES.peau, [P(peau), P(rides), P(mele(peau, poil, perso.cheveux === 'rase' ? 0.2 : 0.96)), P(mele(peau, poil, { aucune: 0, naissante: 0.4 }[perso.barbe] ?? 0.55))]);
  rangee(M, RANGEES.yeux, ['oeil #f1ece4', `oeil ${iris}`, 'oeil #0c0a0d', 'oeil #ffffff']); rangee(M, RANGEES.cheveux, Array(4).fill(`cheveux ${poil}`)); rangee(M, RANGEES.cils, Array(4).fill(`cheveux ${mele(poil, '#120d0c', 0.75)}`));
  const milieu = perso.genre === 'femme' ? 0.375 : 0.125, d = perso.detail; M.marques.set(d === 'taches' ? 0.85 : 0, /^cicatrice/.test(d) ? 1 : 0, d === 'cicatrice_oeil' ? -milieu : milieu, d === 'peinture' ? 2 : d === 'aucun' || d === 'rides' ? 0 : 1);
}

// ───────── Habillage ─────────
const EMPLACEMENTS = ['jambes', 'pieds', 'torse', 'mains', 'taille', 'epaules', 'cou', 'dos', 'tete'];
/** La liste des pièces à fondre, et les couleurs posées dans la palette. */
function compose(M, perso, equipement, leger) {
  const g = perso.genre, L = [], R = RANGEES, T = {}; for (const e of [...EMPLACEMENTS, 'arme', 'bouclier']) { const o = equipement?.[e]; T[e] = (o && tenue(o.base)) || TOILE[e] || null; }
  const met = (nom, r, plus) => { const p = piece(g, nom); if (p) L.push({ p, rangee: r, leger, ...plus }); else if (nom !== 'ceinture/paysan') throw new Error(`pièce inconnue : ${g} ${nom}`); };
  peintVisage(M, perso); M.eclats.fill(0);
  for (const e of [...EMPLACEMENTS, 'arme', 'bouclier']) { const o = equipement?.[e], q = o && RARES[o.rarete]; if (T[e]) rangee(M, R[e], T[e].c); if (q) { _c.set(q[0]); M.eclats.set([_c.r, _c.g, _c.b, q[1]], R[e] * 4); } }
  rangee(M, R.linge, T.torse.dc || T.torse.c); rangee(M, R.bas, T.jambes.dc || T.jambes.c);   // ce qui est porté dessous
  // tête
  const coiffe = T.tete?.coiffe ?? null, cache = coiffe === 'capuche' || coiffe === 'casque';
  const veste = [...T.torse.p, ...(T.torse.d || [])].includes('torse/rodeur');
  met('tete', R.peau, { visage: true, trait: 0.6, col: veste ? COL[g] : null, sans: cache ? DERRIERE[g] : null }); met('yeux', R.yeux, { trait: 0 }); met('cils', R.cils, { visage: true, trait: 0 }); met('sourcils', R.cheveux, { visage: true, sourcils: true, trait: 0 });
  for (const h of coiffure(banque, g, perso.cheveux, coiffe)) L.push({ rangee: R.cheveux, leger, ...h }); for (const b of barbe(banque, g, perso.barbe)) L.push({ rangee: R.cheveux, leger, visage: true, ...b });
  if (T.tete) for (const n of T.tete.p) met(n, R.tete);
  // torse, jambes, pieds : la jambe rentre dans la botte
  const large = T.torse.p.includes('cousu/manches/larges');
  const bottes = T.pieds.p[0] === 'pieds/rodeur' ? 'hautes' : 'basses', J = place(banque, g, 'calf_l');
  const plastron = T.torse.p.includes('cousu/cuirasse'), xManche = place(banque, g, 'hand_l')[0] - 0.13, xCoude = place(banque, g, 'lowerarm_l')[0] + 0.035, fin = large ? xCoude : T.mains && /brassards|gantelets/.test(T.mains.p.join()) ? xManche : 9, garde = { sans: (P, i) => Math.abs(P[i]) > fin }, dessous = { sans: (P, i) => Math.abs(P[i]) < 0.27 || Math.abs(P[i]) > fin };   // la manche s'arrête dans le brassard ou dans la manche large
  // ce que chaque pièce du haut cache sous une autre
  const jupe = T.torse.p.includes('cousu/jupe') ? { sans: (P, i) => P[i + 1] < HAUT_JUPE[g] } : null, caches = (n) => (n === 'manches/paysan' && g === 'homme' ? dessous : n.startsWith('manches/') ? garde : /^torse/.test(n) ? jupe : null);
  for (const n of T.torse.d || []) met(n, R.linge, plastron && n === 'torse/rodeur' ? SOUS_PLASTRON[g] : caches(n));
  for (const n of T.torse.p) met(n, R.torse, caches(n));
  const sousBotte = bottes === 'hautes' ? (P, i) => P[i + 1] < 0.36 : (P, i) => P[i + 1] < 0.25, mollet = { x: J[0], z: J[2] - 0.012, y: bottes === 'hautes' ? 0.515 : 0.4, r: g === 'homme' ? 0.058 : 0.053, pente: 1.1 }; for (const n of T.jambes.d || T.jambes.p) met(n, T.jambes.d ? R.bas : R.jambes, { mollet, sans: sousBotte }); if (T.jambes.d) for (const n of T.jambes.p) met(n, R.jambes);
  for (const n of T.pieds.p) met(n, R.pieds);
  // mains : nues, gantées ou en mitaines ; pas de brassards sous des manches larges
  const I0 = place(banque, g, 'index_01_l'), mains = (T.mains?.p || ['mains:peau']).filter((n) => !large || !/brassards|gantelets/.test(n)); for (const n of mains) { const [nom, c] = n.split(':'); met(nom, c === 'peau' ? R.peau : R.mains, c === 'gant' ? { gonfle: 0.0014 } : nom === 'mitaines' ? { gonfle: 0.002 } : nom === 'doigts' ? { sans: (P, i) => Math.abs(P[i]) < I0[0] + 0.02 && P[i + 2] < I0[2] + 0.018 } : null); } if (!mains.includes('brassards')) met('poignets', mains.includes('mains:gant') ? R.mains : R.peau, mains.includes('mains:gant') ? { gonfle: 0.0014 } : null);
  const etole = T.epaules?.p.includes('cousu/mantelet') ? SOUS_ETOLE[g] : null;       // une étole couvre le haut de la cape : on ne le dessine pas, il la traverserait
  for (const e of ['taille', 'epaules', 'cou', 'dos']) if (T[e]) for (const n of T[e].p) met(n, R[e], etole && n.startsWith('cousu/cape/') ? { sans: etole, rentre: g === 'homme' ? 1.35 : 1.33 } : null);
  return { L, T };
}
const COL = { homme: { y: 1.594, z: -0.038, rx: 0.067, rz: 0.046, gorge: 0.043 }, femme: { y: 1.535, z: -0.043, rx: 0.059, rz: 0.046, gorge: 0.040 } };   // l'intérieur du col droit de la veste
const HAUT_JUPE = { homme: 0, femme: 0 };   // sous le haut de la jupe, les basques de la veste ne servent plus (mesuré à la lecture)
const SOUS_ETOLE = { homme: (P, i) => P[i + 1] > 1.41, femme: (P, i) => P[i + 1] > 1.4 };
const SOUS_PLASTRON = { homme: { sans: (P, i) => P[i + 1] > 1.09 && P[i + 1] < 1.37 && Math.abs(P[i]) < 0.172 }, femme: { sans: (P, i) => P[i + 1] > 1.09 && P[i + 1] < 1.33 && Math.abs(P[i]) < 0.15 } };
/** Sous un casque ou une capuche, l'arrière du crâne ne se voit jamais. */
const DERRIERE = Object.fromEntries([['homme', 1.699], ['femme', 1.6565]].map(([g, y]) => [g, (P, i) => P[i + 1] > y + 0.055 || (P[i + 2] < -0.035 && P[i + 1] > y - 0.03)]));

/** Crée un humain. Voir l'en-tête du fichier. */
export function createHumain({ perso, equipement = null, niveauDetail = 'heros' } = {}) {
  if (!banque) throw new Error('appeler et attendre chargeHumains() d’abord');
  const S = squelette(banque), M = creeMatiere(banque.images, banque.force, ...(niveauDetail === 'heros' ? [0.0055, 0.006] : [0.0065, 0.016])), group = new THREE.Group(), mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), M.corps), contour = new THREE.SkinnedMesh(mesh.geometry, M.contour);
  group.name = 'humain'; mesh.castShadow = mesh.receiveShadow = true; group.add(S.racine, mesh, contour); const borne = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4); mesh.boundingSphere = contour.boundingSphere = borne;
  const identite = new THREE.Matrix4(); mesh.bind(S.skeleton, identite); contour.bind(S.skeleton, identite);
  const mains = { l: null, r: null }, p = new THREE.Vector3(), q = new THREE.Quaternion(); let garde = {};
  const corps = {
    group, mesh, contour, os: S.os, repos: S.repos, skeleton: S.skeleton, M: {}, genre: null, perso: null, equipement: null, triangles: 0, arme: null, bouclier: null, materiaux: M,
    /** Remet tous les os au repos (bras en croix). */
    remet: S.remet, serre: (cote, k) => mains[cote](k),
    habille({ perso: neuf = corps.perso, equipement: porte = corps.equipement } = {}) {
      const P = valide(neuf), leger = niveauDetail !== 'heros'; corps.perso = P; corps.equipement = porte; corps.robe = !!(porte?.torse && tenue(porte.torse.base)?.robe); corps.genre = P.genre;
      const { L, T } = compose(M, P, porte, leger); S.regle(P.genre, P.carrure); const R = S.repos, numero = (n) => banque.os.findIndex((o) => o[0] === n);
      // les objets tenus gardent leur vraie taille
      corps.arme = corps.bouclier = null; const tenu = { l: null, r: null };
      for (const e of ['arme', 'bouclier']) { const t = porte?.[e] && T[e]; if (!t) continue; const nom = t.p[0], f = banque.fiches[nom], main = f.famille === 'arc' || f.famille === 'bouclier' ? 'l' : 'r', os = main === 'l' ? 'bouclier' : 'arme', ep = f.epaisseur ?? f.poignee.epaisseur; if (tenu[main]) continue;
        placeObjet(S, main, f.famille, ep, p, q); S.pose(os, p, q); tenu[main] = { p: p.clone(), q: q.clone(), epaisseur: ep }; L.push({ p: piece(P.genre, nom), rangee: RANGEES[e], leger, objet: true, os: numero(os) }); if (e === 'arme') corps.arme = { ...f, main, os }; else corps.bouclier = { ...f, main, os };
        if (f.famille === 'arc') { S.pose('corde', p.set(...f.corde).applyQuaternion(q).add(tenu.l.p), q); for (const b of ['arc_haut', 'arc_bas']) S.pose(b, tenu.l.p, q); S.pose('fleche', p, q); } }
      if (corps.arme?.famille === 'arc') { const k = piece(P.genre, 'cousu/carquois'); if (k) L.push({ p: k, rangee: RANGEES.bouclier, leger }); L.push({ p: piece(P.genre, 'fleche'), rangee: RANGEES.bouclier, leger, objet: true, os: numero('fleche') }); rangee(M, RANGEES.bouclier, ['cuir #6a452a', 'etoffe #e9dcc0', 'cuir #4d3220', 'metal #c99a4a']); }
      mains.l = prepareMain(S, 'l', tenu.l); mains.r = prepareMain(S, 'r', tenu.r);
      // la géométrie neuve remplace l'ancienne
      const G = assemble(banque, P.genre, P, L); poseObjets(G, L, S); G.boundingSphere = borne; mesh.geometry.dispose(); mesh.geometry = contour.geometry = G; corps.triangles = G.index.count / 3; if (!S.skeleton.boneTexture) S.skeleton.computeBoneTexture(); mesh.bind(S.skeleton, identite); contour.bind(S.skeleton, identite);
      const long = (a, b) => R[a].p.distanceTo(R[b].p); garde = {};
      Object.assign(corps.M, { taille: P.genre === 'homme' ? 1.81 : 1.767, tete: R.Head.p.y, yeux: banque.corps[P.genre].oeil.niveau, epaule: R.upperarm_l.p.x, bras: long('upperarm_l', 'lowerarm_l'), avantBras: long('lowerarm_l', 'hand_l'), main: long('hand_l', 'middle_01_l'), hanche: R.thigh_l.p.x, hautHanche: R.thigh_l.p.y, cuisse: long('thigh_l', 'calf_l'), jambe: long('calf_l', 'foot_l'), cheville: R.foot_l.p.y, pied: long('foot_l', 'ball_l'), bassin: R.pelvis.p.y, cou: R.neck_01.p.y, paupiere: 0.62 });
      return corps;
    },
    /** Humeur du visage : 'cligne', 'content', 'fache', 'inquiet', 'effort', 'surpris', 'triste' ; force 0 à 1. Elles se mêlent ; 'regarde' : voir regarde(). */
    exprime(nom, force = 1) { garde[nom] = force; const O = S.os, r = S.repos, v = (n) => garde[n] || 0, c = v('content'), f = v('fache'), e = v('effort'), i = v('inquiet'), s = v('surpris'), t = v('triste');
      for (const k of ['l', 'r']) { const m = k === 'l' ? 1 : -1, so = O[`sourcil_${k}`], bo = O[`bouche_${k}`], pa = O[`paupiere_${k}`], ls = r[`sourcil_${k}`], lb = r[`bouche_${k}`];
        so.position.copy(ls.lp); so.quaternion.copy(ls.lq); deplace(so, -0.0022 * f * m - 0.0012 * e * m, 0.004 * s + 0.0018 * i - 0.0034 * f - 0.0028 * e + 0.001 * c, 0); incline(so, m * (0.3 * f + 0.16 * e - 0.26 * i - 0.3 * t));
        bo.position.copy(lb.lp); deplace(bo, m * (0.0022 * c + 0.0016 * e - 0.0016 * s), 0.0036 * c - 0.003 * f - 0.0034 * t - 0.0014 * i, -0.0008 * c); pa.quaternion.copy(r[`paupiere_${k}`].lq); incline(pa, 0, Math.min(1, v('cligne') + 0.22 * f + 0.4 * e + 0.12 * c + 0.2 * t - 0.12 * s) * corps.M.paupiere); } },
    /** Tourne les yeux : x vers sa gauche, y vers le haut (radians, ±0,4). */
    regarde(x, y) { for (const k of ['l', 'r']) { const o = S.os[`oeil_${k}`]; o.quaternion.copy(S.repos[`oeil_${k}`].lq); incline(o, 0, -y, x); } },
    /** Montre ou cache la flèche encochée. */
    fleche(oui) { S.os.fleche.scale.setScalar(oui ? 1 : 0.0001); },
    setFlash(k) { M.corps.userData.flash.value = k; }, setDissolve(k) { M.corps.userData.dissolve.value = M.contour.userData.dissolve.value = k; contour.visible = k < 0.98; },
    dispose() { mesh.geometry.dispose(); M.corps.dispose(); M.contour.dispose(); S.skeleton.dispose(); group.removeFromParent(); },
  };
  // déplacements dans les axes de la tête, sans allocation
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _i = new THREE.Quaternion(), _e = new THREE.Euler();
  function deplace(o, x, y, z) { o.position.add(_v.set(x, y, z).applyQuaternion(_i.copy(S.repos.Head.q).invert())); }
  function incline(o, z, x = 0, y = 0) { o.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z))); }
  return corps.habille({ perso, equipement });
}
/** Les objets sont dessinés dans leur propre repère : on les porte à leur place dans la main, au repos. */
function poseObjets(G, L, S) {
  const P = G.attributes.position, N = G.attributes.normal, A = G.attributes.aSmooth, v = new THREE.Vector3(), q = new THREE.Quaternion(); let i = 0;
  for (const e of L) { const vus = e.compte; if (!e.objet) { i += vus; continue; } const r = S.repos[banque.os[e.os][0]]; q.copy(r.q); for (const f = i + vus; i < f; i++) { v.fromBufferAttribute(P, i).applyQuaternion(q).add(r.p); P.setXYZ(i, v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyQuaternion(q); N.setXYZ(i, v.x, v.y, v.z); v.fromBufferAttribute(A, i).applyQuaternion(q); A.setXYZ(i, v.x, v.y, v.z); } }
}

/** Une pièce seule, prête à dessiner : objet du sac ({ base, rarete }) ou identifiant. Centrée sur sa boîte, tournée vers +z. */
export function pieceDe(objet, { genre = 'homme' } = {}) {
  const o = typeof objet === 'string' ? { base: objet } : objet, t = tenue(o.base), b = OBJETS[o.base]; if (!t || !b) return null;
  const M = creeMatiere(banque.images, banque.force, 0.004), r = RANGEES[b.emplacement], P = valide({ genre }), L = []; rangee(M, r, t.c); rangee(M, RANGEES.linge, t.dc || t.c); const e = RARES[o.rarete]; if (e) { _c.set(e[0]); M.eclats.set([_c.r, _c.g, _c.b, e[1]], r * 4); }
  for (const [liste, rg] of [[t.d || [], RANGEES.linge], [t.p, r]]) for (const n of liste) { const [nom, c] = n.split(':'); if (c === 'peau') continue; const p = piece(genre, nom); if (p) L.push({ p, rangee: rg, leger: false, objet: true, gonfle: c === 'gant' ? 0.0014 : 0, sans: UNE_SEULE.has(b.emplacement) ? (Q, i) => Q[i] < 0 : null }); }
  const G = assemble(banque, genre, P, L); G.computeBoundingBox(); const boite = G.boundingBox, c = boite.getCenter(new THREE.Vector3()); G.translate(-c.x, -c.y, -c.z); G.computeBoundingBox(); G.computeBoundingSphere(); G.deleteAttribute('skinIndex'); G.deleteAttribute('skinWeight');
  const group = new THREE.Group(), mesh = new THREE.Mesh(G, M.corps), contour = new THREE.Mesh(G, M.contour); mesh.castShadow = true; group.add(mesh, contour); group.name = `piece ${o.base}`;
  return { group, mesh, contour, boite: G.boundingBox, triangles: G.index.count / 3, emplacement: b.emplacement, setFlash(k) { M.corps.userData.flash.value = k; }, setDissolve(k) { M.corps.userData.dissolve.value = M.contour.userData.dissolve.value = k; }, dispose() { G.dispose(); M.corps.dispose(); M.contour.dispose(); group.removeFromParent(); } };
}
const UNE_SEULE = new Set(['mains']);   // une main suffit pour montrer un gant
