// Fabrique un personnage animable en UN SEUL maillage (un appel de dessin) à partir de morceaux
// simples accrochés à des os. Couleurs par sommet, pas de texture.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { characterMaterial, outlineMaterial } from './materials.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/**
 * @param {Array<{name: string, parent?: string, pos: [number,number,number], rot?: [number,number,number]}>} bones
 *   position de chaque os par rapport à son parent, dans la pose de repos.
 * @param {Array<{
 *   geo: THREE.BufferGeometry, bone: string, color: number|string|((x:number,y:number,z:number)=>THREE.ColorRepresentation),
 *   pos?: number[], rot?: number[], scale?: number|number[], flat?: boolean, outline?: boolean,
 *   blend?: {to: string, weight: (x:number,y:number,z:number)=>number}
 * }>} parts
 *   pos/rot/scale sont dans le repère de l'os. `color` peut être une fonction (coordonnées dans le repère
 *   de l'os) pour peindre des dégradés. `flat` = facettes ; sinon lissé. `blend` : partage un sommet entre
 *   deux os (poids 0 à 1 vers `to`) pour plier un coude ou un cou sans cassure.
 * @param {{outline?: number|false, outlineColor?: number, material?: object}} [opts]
 * @returns {{group: THREE.Group, mesh: THREE.SkinnedMesh, bones: Record<string, THREE.Bone>,
 *   rest: Record<string, {pos: THREE.Vector3, quat: THREE.Quaternion}>, material: THREE.Material,
 *   outline: THREE.SkinnedMesh|null, setFlash(v:number): void, setDissolve(v:number): void, dispose(): void}}
 */
export function buildRig(bones, parts, opts = {}) {
  const list = [], byName = {}, index = {}, rest = {};
  for (const b of bones) {
    const bone = new THREE.Bone();
    bone.name = b.name;
    bone.position.fromArray(b.pos);
    if (b.rot) bone.rotation.fromArray(b.rot);
    index[b.name] = list.length;
    list.push(bone);
    byName[b.name] = bone;
    rest[b.name] = { pos: bone.position.clone(), quat: bone.quaternion.clone() };
    if (b.parent) {
      if (!byName[b.parent]) throw new Error(`os « ${b.name} » : parent « ${b.parent} » inconnu`);
      byName[b.parent].add(bone);
    }
  }
  const roots = bones.filter((b) => !b.parent).map((b) => byName[b.name]);
  for (const r of roots) r.updateMatrixWorld(true);

  const pos = [], nor = [], smo = [], col = [], si = [], sw = [];
  for (const part of parts) {
    const bone = byName[part.bone];
    if (!bone) throw new Error(`os « ${part.bone} » inconnu`);
    _p.fromArray(part.pos || [0, 0, 0]);
    _q.setFromEuler(_e.fromArray(part.rot || [0, 0, 0]));
    const sc = part.scale ?? 1;
    if (Array.isArray(sc)) _s.fromArray(sc); else _s.setScalar(sc);
    _m.compose(_p, _q, _s);
    let g = part.geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(_m);
    // normales lissées sur tout le morceau : sert au contour (sinon la coque se déchire aux arêtes)
    const welded = g.clone();
    welded.deleteAttribute('normal');
    const w = mergeVertices(welded, 1e-4);
    w.computeVertexNormals();
    const lookup = new Map();
    const wp = w.attributes.position, wn = w.attributes.normal;
    const k3 = (x, y, z) => `${Math.round(x * 5e3)},${Math.round(y * 5e3)},${Math.round(z * 5e3)}`;
    for (let i = 0; i < wp.count; i++) lookup.set(k3(wp.getX(i), wp.getY(i), wp.getZ(i)), i);
    if (part.flat && g.index) g = g.toNonIndexed();
    if (part.flat) g.computeVertexNormals();
    if (g.index) g = g.toNonIndexed();
    if (_m.determinant() < 0) flipFaces(g);
    const P = g.attributes.position, N = g.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(bone.matrixWorld);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    const own = index[part.bone], to = part.blend ? index[part.blend.to] : 0;
    if (part.blend && to === undefined) throw new Error(`os « ${part.blend.to} » inconnu`);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      _c.set(typeof part.color === 'function' ? part.color(x, y, z) : part.color);
      col.push(_c.r, _c.g, _c.b);
      const wgt = part.blend ? THREE.MathUtils.clamp(part.blend.weight(x, y, z), 0, 1) : 0;
      si.push(own, to, 0, 0);
      sw.push(1 - wgt, wgt, 0, 0);
      v.set(x, y, z).applyMatrix4(bone.matrixWorld);
      pos.push(v.x, v.y, v.z);
      n.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(nm).normalize();
      nor.push(n.x, n.y, n.z);
      const j = lookup.get(k3(x, y, z));
      if (j === undefined || part.outline === false) smo.push(0, 0, 0);
      else {
        n.set(wn.getX(j), wn.getY(j), wn.getZ(j)).applyMatrix3(nm).normalize();
        smo.push(n.x, n.y, n.z);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aSmooth', new THREE.Float32BufferAttribute(smo, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.computeBoundingSphere();

  const material = characterMaterial(opts.material);
  const mesh = new THREE.SkinnedMesh(geo, material);
  const group = new THREE.Group();
  const skeleton = new THREE.Skeleton(list);
  for (const r of roots) mesh.add(r);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // les poses débordent de la sphère de repos ; main.js cache ce qui est loin
  group.add(mesh);
  let outline = null;
  if (opts.outline !== false) {
    outline = new THREE.SkinnedMesh(geo, outlineMaterial({ width: opts.outline || 0.02, color: opts.outlineColor }));
    outline.bind(skeleton, mesh.bindMatrix);
    outline.frustumCulled = false;
    group.add(outline);
  }
  return {
    group, mesh, bones: byName, rest, material, outline,
    setFlash(v) { material.userData.flash.value = v; },
    setDissolve(v) {
      material.userData.dissolve.value = v;
      if (outline) outline.material.userData.dissolve.value = v;
    },
    dispose() { geo.dispose(); material.dispose(); if (outline) outline.material.dispose(); skeleton.dispose(); },
  };
}

function flipFaces(g) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name], n = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const i1 = (i + 1) * n + k, i2 = (i + 2) * n + k, t = arr[i1];
        arr[i1] = arr[i2]; arr[i2] = t;
      }
    }
  }
}

/** Remet tous les os dans la pose de repos (à appeler avant de poser une image d'animation). */
export function resetPose(rig) {
  for (const name in rig.rest) {
    rig.bones[name].position.copy(rig.rest[name].pos);
    rig.bones[name].quaternion.copy(rig.rest[name].quat);
  }
}
