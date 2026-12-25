// Petit studio des bêtes : la vraie lumière du jeu, un fond uni, des cases (plusieurs vues sur une image) et des étiquettes.
import * as THREE from 'three';
import { createStage } from '../src/render/scene.js';
import { shared, sceneryMaterial } from '../src/render/materials.js';

export const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } });
export const { scene, renderer, sun } = stage;
export const FOND = 0x4b5a58;
scene.fog = null;
scene.getObjectByName('ciel').visible = false;
scene.background = new THREE.Color(FOND);
renderer.autoClear = false;
const g = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2);
g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
export const sol = new THREE.Mesh(g, sceneryMaterial({ fade: false, color: 0x4f5f4a })); sol.receiveShadow = true; scene.add(sol);
/** Rayures tous les 50 cm, pour voir si les pieds glissent. */
export const rayures = new THREE.InstancedMesh(new THREE.BoxGeometry(8, 0.004, 0.03), new THREE.MeshBasicMaterial({ color: 0x39463a }), 80);
for (let i = 0; i < 80; i++) rayures.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0.004, (i - 40) * 0.5));
rayures.visible = false; scene.add(rayures);

const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 200), feuille = document.createElement('div');
feuille.style.cssText = 'position:fixed;inset:0;font:600 11px sans-serif;color:#fff;pointer-events:none;text-shadow:0 1px 2px #000'; document.body.append(feuille);
/** Efface l'image et les étiquettes. */
export function page() { feuille.textContent = ''; renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.clear(); }
/** Rend la case (i, j) sur nx × ny. */
export function vue(i, j, nx, ny, de, vers, fov = 20, texte = '') {
  const w = innerWidth / nx, h = innerHeight / ny, y = innerHeight - (j + 1) * h;
  renderer.setViewport(i * w, y, w, h); renderer.setScissor(i * w, y, w, h); renderer.setScissorTest(true);
  cam.fov = fov; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...de); cam.lookAt(...vers); cam.updateMatrixWorld();
  sun.target.position.set(vers[0], 0, vers[2]); sun.position.set(vers[0] + 14, 26, vers[2] + 20); sun.target.updateMatrixWorld();
  shared.uEye.value.copy(cam.position); shared.uTime.value = performance.now() / 1000;
  renderer.clear(); renderer.render(scene, cam);
  if (texte) { const e = document.createElement('span'); e.textContent = texte; e.style.cssText = `position:absolute;left:${i * w + 5}px;top:${j * h + 3}px`; feuille.append(e); }
}
export function pret(shots) { window.__shots = shots; }
