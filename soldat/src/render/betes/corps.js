// Le corps d'une bête prêt à dessiner : géométrie partagée par espèce, squelette et matières propres à chacune.
import * as THREE from 'three';
import texte from './banque.js';
import { decompresse, ouvre } from './lecture.js';
import { createSquelette } from './squelette.js';
import { matieresBete } from './matiere.js';

let promesse = null, banque = null;
const geometries = new Map();

/** Décompresse la banque, une seule fois (≈ 20 ms). À attendre avant le premier createBete. */
export function chargeBetes() { return (promesse ??= decompresse(texte).then((o) => (banque = ouvre(o)))); }
export const betesPretes = () => !!banque;
export const especeDe = (nom) => { if (!banque) throw new Error('bêtes : appeler d’abord await chargeBetes()'); return banque.espece(nom); };

/** Géométrie d'une espèce : la même pour toutes ses bêtes. */
function geometrieDe(E) {
  if (geometries.has(E.nom)) return geometries.get(E.nom);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(E.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(E.normale, 3)); g.setAttribute('aSmooth', new THREE.BufferAttribute(E.lisse, 3));
  g.setAttribute('color', new THREE.BufferAttribute(E.couleur, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(E.osRangs, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(E.osPoids, 4, true));
  g.setIndex(new THREE.BufferAttribute(E.idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, E.hauteur / 2, 0), E.hauteur * 2);
  geometries.set(E.nom, g);
  return g;
}

/** @param {string} nom espèce ; @param {object} o réglages de matieresBete */
export function createCorpsBete(nom, o) {
  const E = especeDe(nom), geo = geometrieDe(E), sq = createSquelette(E), { corps, contour, u } = matieresBete(o), group = new THREE.Group();
  const pose = (matiere) => { const m = new THREE.SkinnedMesh(geo, matiere); m.bindMode = THREE.DetachedBindMode; m.bind(sq.os, new THREE.Matrix4()); m.frustumCulled = false; m.boundingSphere = geo.boundingSphere; group.add(m); return m; };   // sinon three.js la calcule point par point, à chaque bête qui naît
  const mesh = pose(corps), trait = pose(contour);
  mesh.castShadow = mesh.receiveShadow = true;
  let dissous = 0, eclair = 0;
  return {
    E, group, mesh, trait, sq, u,
    setFlash(v) { if (v !== eclair) { eclair = v; corps.userData.flash.value = v; } },
    setDissolve(v) { if (v !== dissous) { dissous = v; corps.userData.dissolve.value = v; contour.userData.dissolve.value = v; } },
    dispose() { corps.dispose(); contour.dispose(); sq.dispose(); group.removeFromParent(); },
  };
}
