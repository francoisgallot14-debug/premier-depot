// Vérifie les matières et le constructeur de personnages sur des formes simples.
import * as THREE from 'three';
import { buildRig } from '../src/render/rig.js';
import { sceneryMaterial, shared } from '../src/render/materials.js';
const canvas = document.getElementById('c');
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cc4b0); scene.fog = new THREE.Fog(0x9cc4b0, 15, 40);
const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100); cam.position.set(0, 3, 7); cam.lookAt(0, 1, 0);
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x5a6b3a, 1.4));
const sun = new THREE.DirectionalLight(0xffe0b0, 2.4); sun.position.set(4, 8, 5); sun.castShadow = true; scene.add(sun);
const white = (g) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; };
const ground = new THREE.Mesh(white(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2)), sceneryMaterial({ fade: false, color: 0x6f9a4a })); ground.receiveShadow = true; scene.add(ground);
const rig = buildRig(
  [{ name: 'hips', pos: [0, 1, 0] }, { name: 'arm', parent: 'hips', pos: [0.5, 0.5, 0] }],
  [{ geo: new THREE.SphereGeometry(0.5, 16, 12), bone: 'hips', color: (x, y) => (y > 0 ? 0xc03a2b : 0xf0e0c0) },
    { geo: new THREE.BoxGeometry(0.3, 0.9, 0.3), bone: 'arm', color: 0x4a6fa5, flat: true, pos: [0, -0.2, 0] }], { outline: 0.03 });
scene.add(rig.group);
const inst = new THREE.InstancedMesh(white(new THREE.ConeGeometry(0.8, 2.4, 7).translate(0, 1.2, 0)), sceneryMaterial({ wind: 0.05, color: 0x3f7a45 }), 3);
inst.castShadow = true;
[[-2.5, 0], [2.5, -1], [0.2, 3]].forEach(([x, z], i) => inst.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z))); scene.add(inst);
const shot = (name, f) => ({ name, run: () => { f(); shared.uHero.value.set(0, 1, 0); shared.uEye.value.copy(cam.position); r.render(scene, cam); } });
window.__shots = [shot('repos', () => {}), shot('flash', () => { rig.bones.arm.rotation.z = 1; rig.setFlash(0.7); }), shot('dissout', () => { rig.setFlash(0); rig.setDissolve(0.5); })];
