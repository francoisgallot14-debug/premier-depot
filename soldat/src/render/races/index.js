// Les corps des personnages : lit la banque d'une race, assemble le corps et ce qu'il porte en UN maillage animable.
//   await chargeRace('humain')                     une fois, au démarrage
//   const corps = createCorps({ perso, equipement })
//   corps.habille({ perso, equipement })           change sur place : même groupe, même géométrie, mêmes os
// Ajouter une race : un dossier comme humain/, une ligne dans RACES ci-dessous, une ligne dans src/core/perso.js.
import * as THREE from 'three';
import { characterMaterial, outlineMaterial } from '../materials.js';
import { valide } from '../../core/perso.js';
import { baseDe } from '../../core/objets.js';
import { decompresse, ouvre } from './lecture.js';
import { habillerMatiere, matieresDe } from './matiere.js';
import { PLACES, TENUS, tenue, modeleDe, pieceProche } from './garde-robe.js';
import { ARMES, BOUCLIERS, TENUE, placePoignee } from './prises.js';
import { HUMAIN } from './humain/index.js';

const RACES = { humain: HUMAIN };
const promesses = new Map(), pretes = new Map();

/** Décompresse la banque d'une race. On peut l'appeler plusieurs fois : le travail n'est fait qu'une fois. */
export function chargeRace(id = 'humain') {
  if (!RACES[id]) return Promise.reject(new Error(`race « ${id} » inconnue`));
  if (!promesses.has(id)) promesses.set(id, decompresse(RACES[id].texte).then((octets) => {
    const race = RACES[id], banque = ouvre(octets, race.squeletteDe('homme').os.map((o) => o.name)), codees = new Map();
    const codee = (p) => { if (!codees.has(p.id)) codees.set(p.id, race.codee(p, banque.zones)); return codees.get(p.id); };
    const r = { race, banque, codee, existe: (n) => banque.a(n), matieres: matieresDe(banque.zones) };
    pretes.set(id, r);
    return r;
  }));
  return promesses.get(id);
}
const prete = (id) => { const r = pretes.get(id); if (!r) throw new Error(`race « ${id} » : appeler d'abord await chargeRace('${id}')`); return r; };
/** Les pièces de la banque (vérifications, outils) : { noms, zones, a(id), piece(id) }. */
export const banqueDe = (id = 'humain') => prete(id).banque;

const TRAIT = 0.0068;   // épaisseur du contour, en mètres
const ATTRIBUTS = [['position', 3, Float32Array], ['normal', 3, Float32Array], ['aSmooth', 3, Float32Array], ['color', 3, Float32Array], ['aMatiere', 2, Float32Array], ['skinIndex', 4, Uint8Array], ['skinWeight', 4, Float32Array]];

/** Fiche d'un objet tenu ; à défaut de fiche, une prise simple devinée sur la pièce. */
function ficheDe(table, modele, p) {
  if (table[modele]) return { modele, ...table[modele] };
  console.warn(`prises.js : pas de fiche pour « ${modele} »`);
  let haut = 0, bas = 0, r = 0; for (let i = 0; i < p.pos.length; i += 3) { haut = Math.max(haut, p.pos[i + 2]); bas = Math.min(bas, p.pos[i + 2]); r = Math.max(r, Math.hypot(p.pos[i], p.pos[i + 1])); }
  if (table === ARMES) return { modele, famille: 'epee', mains: 1, prise: [0, 0, 0], axe: [0, 0, 1], epaisseur: 0.033, longueur: haut - bas, base: [0, 0, 0.07], pointe: [0, 0, haut] };
  return { modele, ...BOUCLIERS.depart, rayon: r };
}

/**
 * perso : objet plat de src/core/perso.js. equipement : { emplacement: { base, … } | null } (state.equipement), ou { emplacement: { modele } }.
 * casque : 'tete', ou 'bras' (tenu sous le bras gauche, pour les présentations).
 */
export function createCorps({ perso, equipement = {}, casque = 'tete' } = {}) {
  let P = valide(perso);
  const { race, banque, codee, existe, matieres } = prete(P.race), genre = P.genre;
  let S = race.squeletteDe(genre, P.carrure);

  // ───────── Os ─────────
  const liste = [], bones = {}, rest = {};
  for (const o of S.os) {
    const b = new THREE.Bone(); b.name = o.name; liste.push(b); bones[o.name] = b;
    rest[o.name] = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    if (o.parent) bones[o.parent].add(b);
  }
  const numero = Object.fromEntries(liste.map((b, i) => [b.name, i])), inverses = liste.map(() => new THREE.Matrix4()), M = {}, _e = new THREE.Euler();
  /** Place les os au repos pour cette carrure (les mêmes objets, d'autres longueurs d'épaules et de hanches). */
  function repose() {
    S = race.squeletteDe(genre, P.carrure); Object.assign(M, S.M);
    S.os.forEach((o, i) => { const r = rest[o.name], b = liste[i]; r.pos.fromArray(o.pos); r.quat.setFromEuler(_e.fromArray(o.rot)); b.position.copy(r.pos); b.quaternion.copy(r.quat); inverses[i].copy(S.monde[o.name]).invert(); });
    for (const n in TENUE) { rest[n].quat.copy(TENUE[n]); bones[n].quaternion.copy(TENUE[n]); }   // bien en main, avant tout geste
  }
  repose();

  // ───────── Maillage : des tableaux assez grands, remplis au début ; le reste n'est pas dessiné ─────────
  const geo = new THREE.BufferGeometry(); let placeV = 0, placeT = 0;
  function agrandit(nv, nt) {
    if (nv <= placeV && nt <= placeT) return;
    if (placeV) geo.dispose();   // libère les anciens tableaux de la carte graphique
    if (nv > placeV) { placeV = Math.max(nv, 14000); for (const [n, k, T] of ATTRIBUTS) geo.setAttribute(n, new THREE.BufferAttribute(new T(placeV * k), k)); }
    if (nt > placeT) { placeT = Math.max(nt, 16000); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(placeT * 3), 1)); }
  }
  const material = characterMaterial({ rim: 0.16 }), group = new THREE.Group(), skeleton = new THREE.Skeleton(liste, inverses);
  agrandit(1, 1);
  const mesh = new THREE.SkinnedMesh(geo, material), outline = new THREE.SkinnedMesh(geo, outlineMaterial({ width: TRAIT }));
  mesh.add(bones.root);
  mesh.bind(skeleton, new THREE.Matrix4()); outline.bind(skeleton, mesh.bindMatrix);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = outline.frustumCulled = false;   // les poses débordent de la sphère de repos
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2.2);
  group.add(mesh, outline);
  const rig = {
    group, mesh, outline, material, bones, rest, skeleton, M,
    setFlash(v) { material.userData.flash.value = v; },
    setDissolve(v) { material.userData.dissolve.value = v; outline.material.userData.dissolve.value = v; },
  };
  habillerMatiere(rig);

  // ───────── Habiller ─────────
  let formes = new Map(), faces = new Map(), teintes = null;   // morceaux déjà calculés, gardés tant qu'ils servent
  const corps = { group, rig, M, race: P.race, genre, porte: {}, triangles: 0, arme: null, bouclier: null, habille, exprime, cligne, dispose };
  const visage = { nom: 'calme', force: 1, cligne: 0 };

  const cachesDe = (m) => { const q = banque.piece(m.id).masques; return m.caches.filter((c) => q[c]); };
  /** Positions, normales, trait, couleurs et os d'un morceau pour CE corps. */
  function forme(m, neuves) {
    const p = banque.piece(m.id), os = m.tenu ? TENUS[m.tenu] : (m.retouches.find((r) => r.os) || {}).os, teint = codee(p);
    const caches = cachesDe(m), cle = `${m.id}|${P.carrure}|${teint ? teintes.cle : ''}|${m.retouches.map((r) => r.cle).join()}|${caches.join()}`;
    let f = neuves.get(cle) || formes.get(cle);
    if (!f) {
      f = { pos: p.pos, nor: p.nor, lis: p.lis, col: teint ? race.traduire(p, banque.zones, teintes) : p.col, si: p.si, sw: p.sw };
      if (caches.length || m.retouches.some((r) => r.fait)) f.pos = Float32Array.from(p.pos);
      if (caches.length) rentre(p, caches, f.pos);
      for (const r of m.retouches) { if (r.fait) r.fait(p, f.pos, M, f.col); if (r.trait) r.trait(p, f.lis = Float32Array.from(f.lis), M); }
      if (m.tenu) place(f, S.monde[os], race.tenus); else if (!os) { const D = race.deformation(genre, P.carrure); if (D) f = race.deformer(f, D); }
      if (os) { f.si = new Uint8Array(p.nv * 4).fill(numero[os]); f.sw = new Float32Array(p.nv * 4); for (let i = 0; i < p.nv; i++) f.sw[i * 4] = 1; }
    }
    neuves.set(cle, f);
    return f;
  }
  /** Triangles qui restent visibles sous ce qui est porté par-dessus. */
  function visibles(m, neuves) {
    const p = banque.piece(m.id), l = cachesDe(m); if (!l.length) return p.tri;
    const cle = `${m.id}|${l.join()}`; let t = neuves.get(cle) || faces.get(cle);
    if (!t) {
      t = new Uint16Array(p.tri.length); let n = 0;
      for (let i = 0; i < p.nt; i++) { let cache = 0; for (const c of l) if (p.masques[c][i]) { cache = 1; break; } if (!cache) { t[n++] = p.tri[i * 3]; t[n++] = p.tri[i * 3 + 1]; t[n++] = p.tri[i * 3 + 2]; } }
      t = t.subarray(0, n);
    }
    neuves.set(cle, t);
    return t;
  }

  /** Change l'apparence et l'équipement sur place. Rend false s'il faut recréer le corps (autre race ou autre genre). */
  function habille({ perso: qui = P, equipement: quoi = equipement, casque: ou = casque } = {}) {
    const N = valide(qui);
    if (N.race !== P.race || N.genre !== genre) return false;
    const autreCarrure = N.carrure !== P.carrure; P = N; equipement = quoi; casque = ou;
    if (autreCarrure) repose();
    if (!teintes || teintes.peau !== P.peau || teintes.cheveux !== P.couleurCheveux || teintes.yeux !== P.couleurYeux) teintes = { ...race.teintesDe(P), peau: P.peau, cheveux: P.couleurCheveux, yeux: P.couleurYeux };
    corps.porte = tenue(existe, genre, equipement);
    if (casque === 'bras' && corps.porte.tete) delete corps.porte.bouclier;   // le bras gauche est déjà pris par le casque
    const l = race.morceaux({ perso: P, porte: corps.porte, existe, piece: banque.piece, places: PLACES, casque }), nf = new Map(), nt = new Map();
    let v = 0, t = 0;
    const prets = l.map((m) => { const p = banque.piece(m.id), tri = visibles(m, nt); if (!tri.length) return null; const f = forme(m, nf); v += p.nv; t += tri.length; return { m, p, f, tri }; }).filter(Boolean);
    agrandit(v, t / 3);
    const A = geo.attributes, [pos, nor, lis, col, mat, si, sw] = ATTRIBUTS.map(([n]) => A[n].array), ind = geo.index.array;
    v = 0; t = 0;
    for (const { m, p, f, tri } of prets) {
      pos.set(f.pos, v * 3); nor.set(f.nor, v * 3); lis.set(f.lis, v * 3); col.set(f.col, v * 3); si.set(f.si, v * 4); sw.set(f.sw, v * 4);
      for (let i = 0, j = v * 2; i < p.nv; i++) { mat[j++] = matieres[p.zone[i]]; mat[j++] = m.recul; }
      for (let i = 0; i < tri.length; i++) ind[t + i] = tri[i] + v;
      v += p.nv; t += tri.length;
    }
    // seul le début des tableaux part vers la carte graphique
    for (const [n, k] of ATTRIBUTS) { A[n].clearUpdateRanges(); A[n].addUpdateRange(0, v * k); A[n].needsUpdate = true; }
    geo.index.clearUpdateRanges(); geo.index.addUpdateRange(0, t); geo.index.needsUpdate = true;
    geo.setDrawRange(0, t);
    formes = nf; faces = nt; corps.triangles = t / 3; corps.sommets = v;
    // ce que tiennent les mains
    corps.arme = corps.porte.arme ? ficheDe(ARMES, corps.porte.arme, banque.piece(`arme/${corps.porte.arme}`)) : null;
    corps.bouclier = corps.porte.bouclier ? ficheDe(BOUCLIERS, corps.porte.bouclier, banque.piece(`bouclier/${corps.porte.bouclier}`)) : null;
    for (const [os, cote, ep] of [['sword', 'R', corps.arme && corps.arme.epaisseur], ['shield', 'L', corps.bouclier && corps.bouclier.poignee.epaisseur]]) if (ep) { placePoignee(M, cote, ep * race.tenus, rest[os].pos); bones[os].position.copy(rest[os].pos); }
    race.exprime(rig, visage.nom, visage.force, P.yeux, visage.cligne);
    return true;
  }

  /** Expression du visage (calme, sourire, effort, colere, douleur, surprise, ferme), de 0 à 1. N'alloue rien. */
  function exprime(nom, force = 1) { visage.nom = nom; visage.force = force; race.exprime(rig, nom, force, P.yeux, visage.cligne); }
  /** Paupières qui se ferment par-dessus l'expression : 0 ouvertes, 1 fermées. */
  function cligne(k) { visage.cligne = k; race.exprime(rig, visage.nom, visage.force, P.yeux, k); }
  function dispose() { group.removeFromParent(); geo.dispose(); material.dispose(); outline.material.dispose(); skeleton.dispose(); formes.clear(); faces.clear(); }

  habille();
  return corps;
}

const RENTRE = 0.006;
/** Le bord de ce qui passe sous une autre pièce est rentré de quelques millimètres : il ne la perce pas quand le corps bouge. */
function rentre(p, caches, pos) {
  const vu = new Uint8Array(p.nv);   // 1 : touche un triangle visible, 2 : touche un triangle caché
  for (let i = 0, j = 0; i < p.nt; i++) { let c = 1; for (const n of caches) if (p.masques[n][i]) { c = 2; break; } vu[p.tri[j++]] |= c; vu[p.tri[j++]] |= c; vu[p.tri[j++]] |= c; }
  for (let v = 0, i = 0; v < p.nv; v++, i += 3) if (vu[v] === 3) { pos[i] -= p.nor[i] * RENTRE; pos[i + 1] -= p.nor[i + 1] * RENTRE; pos[i + 2] -= p.nor[i + 2] * RENTRE; }
}

const _v = new THREE.Vector3(), _n = new THREE.Matrix3();
/** Pose un objet tenu (dessiné à l'origine de son os) à sa place au repos. */
function place(f, mat, k) {
  const pos = new Float32Array(f.pos.length), nor = new Float32Array(pos.length), lis = new Float32Array(pos.length); _n.setFromMatrix4(mat);
  for (let i = 0; i < pos.length; i += 3) { _v.fromArray(f.pos, i).multiplyScalar(k).applyMatrix4(mat).toArray(pos, i); _v.fromArray(f.nor, i).applyMatrix3(_n).toArray(nor, i); _v.fromArray(f.lis, i).applyMatrix3(_n).toArray(lis, i); }
  f.pos = pos; f.nor = nor; f.lis = lis;
}

/**
 * Une pièce d'équipement seule, prête à dessiner (vignettes, butin au sol) : centrée sur l'origine, sa belle face vers +z, lame vers le haut.
 * objet : objet de la partie, identifiant du catalogue, ou { emplacement, modele }.
 * → { group, mesh, outline, boite (Box3), triangles, emplacement, modele, dispose() }, ou null si rien n'est sculpté.
 */
export function pieceDe(objet, { race = 'humain', genre = 'homme' } = {}) {
  const { banque, race: R, existe, matieres } = prete(race), emplacement = (objet && objet.emplacement) || baseDe(objet)?.emplacement, voulu = modeleDe(objet);
  const modele = emplacement && voulu && pieceProche(existe, genre, emplacement, voulu); if (!modele) return null;
  const p = banque.piece(`${TENUS[emplacement] ? '' : `${genre}/`}${PLACES[emplacement]}/${modele}`), pos = Float32Array.from(p.pos), nor = Float32Array.from(p.nor), lis = Float32Array.from(p.lis);
  const tourne = (f) => { for (const A of [pos, nor, lis]) for (let i = 0; i < A.length; i += 3) f(A, i, p.pos[i] < 0 ? -1 : 1, A === pos); };
  if (emplacement === 'arme') tourne((A, i) => { const y = A[i + 1]; A[i + 1] = A[i + 2]; A[i + 2] = -y; });
  if (emplacement === 'dos') tourne((A, i) => { A[i] = -A[i]; A[i + 2] = -A[i + 2]; });   // cape, sac : on montre le dessus
  if (emplacement === 'mains') {   // les deux gants côte à côte, doigts vers le bas, dos vers nous
    const M = R.squeletteDe(genre).M, L = M.bras + M.avant + 0.05, q = Math.SQRT1_2;
    tourne((A, i, s, estPos) => { let x = A[i] * s, y = A[i + 1], z = A[i + 2]; if (estPos) { x -= M.epaule[0] + L * q; y -= M.epaule[1] - L * q; z -= M.epaule[2]; } const u = (x + y) * q, t = (y - x) * q; A[i] = s * (-z + (estPos ? 0.075 : 0)); A[i + 1] = t; A[i + 2] = u; });
  }
  const geo = new THREE.BufferGeometry(), mat = new Float32Array(p.nv * 2); for (let i = 0; i < p.nv; i++) mat[i * 2] = matieres[p.zone[i]];
  for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['aSmooth', lis, 3], ['color', p.col, 3], ['aMatiere', mat, 2]]) geo.setAttribute(n, new THREE.BufferAttribute(a, k));
  geo.setIndex(new THREE.BufferAttribute(p.tri, 1)); geo.center(); geo.computeBoundingBox(); geo.computeBoundingSphere();
  const material = characterMaterial({ rim: 0.16 }), mesh = new THREE.Mesh(geo, material), outline = new THREE.Mesh(geo, outlineMaterial({ width: TRAIT })), group = new THREE.Group();
  mesh.castShadow = mesh.receiveShadow = true; group.add(mesh, outline); habillerMatiere({ material, outline });
  return { group, mesh, outline, boite: geo.boundingBox.clone(), triangles: p.nt, emplacement, modele, dispose() { group.removeFromParent(); geo.dispose(); material.dispose(); outline.material.dispose(); } };
}
