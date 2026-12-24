// Petit studio commun aux démos du loup : lumière, sol, planches de plusieurs vues.
import * as THREE from 'three';
import { shared, sceneryMaterial } from '../src/render/materials.js';

const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb3a2);
scene.fog = new THREE.Fog(0x8fb3a2, 18, 50);
scene.add(new THREE.HemisphereLight(0xcfe4f2, 0x59683f, 1.25));
export const sun = new THREE.DirectionalLight(0xffe2b4, 2.5);
sun.position.set(3.5, 7, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 25 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

/** Sol ; h(x,z) = hauteur. Rayures tous les 50 cm pour voir si les pattes glissent. */
export function ground(h = () => 0, stripes = false, size = 40, seg = 80) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const P = g.attributes.position, c = [];
  for (let i = 0; i < P.count; i++) {
    P.setY(i, h(P.getX(i), P.getZ(i)));
    c.push(1, 1, 1);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, sceneryMaterial({ fade: false, color: 0x6d9350 }));
  m.receiveShadow = true;
  scene.add(m);
  if (stripes) {
    const s = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 0.004, 0.03), new THREE.MeshBasicMaterial({ color: 0x4c6e38 }), 60);
    for (let i = 0; i < 60; i++) s.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0, (i - 30) * 0.5));
    scene.add(s);
  }
  return m;
}
export const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

/** Rend une case de la planche (colonne i, ligne j sur nx × ny). */
export function cell(i, j, nx, ny, from, at, fov = 30) {
  const w = innerWidth / nx, h = innerHeight / ny;
  renderer.setViewport(i * w, innerHeight - (j + 1) * h, w, h);
  renderer.setScissor(i * w, innerHeight - (j + 1) * h, w, h);
  renderer.setScissorTest(true);
  camera.fov = fov; camera.aspect = w / h; camera.updateProjectionMatrix();
  camera.position.set(...from); camera.lookAt(...at);
  shared.uEye.value.copy(camera.position);
  renderer.clear();
  renderer.render(scene, camera);
}
