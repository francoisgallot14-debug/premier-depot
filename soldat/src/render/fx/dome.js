// Le dôme : Bouclier du soldat (facettes de verre bleu) et Voile du mage (la même coque, en écharpes de brume).
import * as THREE from 'three';
import { blendOpts } from './commun.js';

export const DOME = { rayon: 1.2, hauteur: 0.92, etirement: 1.1 };

export function createDome(scene) {
  const ico = new THREE.IcosahedronGeometry(1, 2);
  const p = ico.attributes.position, nf = p.count / 3;
  const cen = new Float32Array(p.count * 3), bar = new Float32Array(p.count * 4), v = new THREE.Vector3();
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let f = 0; f < nf; f++) {
    v.set(0, 0, 0);
    for (let i = 0; i < 3; i++) { v.x += p.getX(f * 3 + i) / 3; v.y += p.getY(f * 3 + i) / 3; v.z += p.getZ(f * 3 + i) / 3; }
    const r = rnd();
    for (let i = 0; i < 3; i++) {
      cen.set([v.x, v.y, v.z], (f * 3 + i) * 3);
      bar.set([i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, r], (f * 3 + i) * 4);
    }
  }
  ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
  ico.setAttribute('aC', new THREE.BufferAttribute(cen, 3));
  ico.setAttribute('aBar', new THREE.BufferAttribute(bar, 4));
  const u = {
    uC: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector3(DOME.rayon, DOME.rayon * DOME.etirement, DOME.rayon) },
    uPop: { value: 1 }, uBreak: { value: 0 }, uA: { value: 1 }, uLife: { value: 1 }, uT: { value: 0 }, uGround: { value: 0 }, uVoile: { value: 0 },
    uHits: { value: [new THREE.Vector4(0, 1, 0, 9), new THREE.Vector4(0, 1, 0, 9), new THREE.Vector4(0, 1, 0, 9)] },
  };
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec3 aC; attribute vec4 aBar; uniform vec3 uC, uSize; uniform float uPop, uBreak;
      varying vec3 vN, vW; varying vec4 vBar; varying float vBorn; varying vec3 vCen;
      vec3 tourne(vec3 p, vec3 k, float a) { float c = cos(a), s = sin(a); return p * c + cross(k, p) * s + k * dot(k, p) * (1.0 - c); }
      void main() {
        vec3 q = position - aC; float r = aBar.w;
        // apparition : les facettes se posent de bas en haut, en dépassant un peu
        float b = clamp((uPop * 1.9 - (aC.y * 0.5 + 0.5) * 0.9) / 0.5, 0.0, 1.0);
        float over = 1.0 + 0.9 * sin(b * 3.14159) * (1.0 - b);
        q *= b;
        vec3 cen = aC * mix(0.72, 1.0, b) * mix(1.0, over, 0.35);
        if (uBreak > 0.0) {                               // éclats : ils partent, tournent et tombent
          float e = 1.0 - pow(1.0 - uBreak, 2.2);
          cen *= 1.0 + e * (0.55 + 1.1 * r);
          cen.y -= uBreak * uBreak * (0.7 + r * 0.8);
          q = tourne(q, normalize(vec3(r - 0.5, 0.6, fract(r * 7.0) - 0.5)), e * (3.0 + 6.0 * r)) * (1.0 - uBreak * uBreak) * (0.75 + 0.35 * r);
        }
        vec4 w = vec4(uC + (cen + q) * uSize, 1.0);
        vN = position; vW = w.xyz; vBar = aBar; vBorn = b; vCen = aC;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `varying vec3 vN, vW; varying vec4 vBar; varying float vBorn; varying vec3 vCen;
      uniform float uBreak, uA, uLife, uT, uGround, uVoile; uniform vec4 uHits[3];
      float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
      void main() {
        vec3 n = normalize(vN), e = normalize(cameraPosition - vW);
        float fr = 1.0 - abs(dot(n, e)), r = vBar.w, brise = step(0.0001, uBreak);
        float m = min(vBar.x, min(vBar.y, vBar.z)), pm = fwidth(m) + 1e-5;
        float ligne = bord(m - max(0.016, pm * 0.5), pm) * (gl_FrontFacing ? 1.0 : 0.25 + 0.75 * brise);
        // le liseré maigrit avec ce qu'il reste à encaisser ; des facettes s'éteignent
        float lar = mix(0.10, 0.36, uLife), pf = fwidth(fr) + 1e-4;
        float lis = bord(1.0 - lar - fr, pf), vif = bord(1.0 - lar * 0.42 - fr, pf);
        float trou = step(uLife + 0.10, r);
        float bal = fract(uT * 0.30 + r * 0.04), sweep = smoothstep(0.10, 0.0, abs(dot(vCen, vec3(0.55, 0.8, 0.25)) - mix(-1.6, 1.6, bal)));
        float fill = (gl_FrontFacing ? 0.035 + 0.12 * fr + 0.07 * r * r + 0.24 * sweep : 0.05 + 0.10 * fr) * (1.0 - trou);   // léger : on voit bien les loups au travers
        float a = fill + ligne * (0.16 + 0.30 * fr) * (1.0 - 0.6 * trou);
        vec3 c = mix(vec3(0.24, 0.58, 1.0), vec3(0.84, 0.95, 1.0), clamp(sweep + ligne * 0.6, 0.0, 1.0));
        a = mix(a, 0.56 + 0.12 * r, lis); c = mix(c, vec3(0.36, 0.70, 1.0), lis);
        a = mix(a, 0.92, vif); c = mix(c, vec3(0.93, 0.99, 1.0), vif);
        if (uVoile > 0.5) {                               // le Voile du mage : des écharpes de brume qui s'enroulent, sans facettes
          float lon = atan(n.x, n.z), v1 = sin(lon * 2.0 + n.y * 5.0 - uT * 1.7), v2 = sin(lon * 3.0 - n.y * 6.0 + uT * 1.1 + 1.7), s0 = mix(0.93, 0.30, uLife);
          float e1 = bord(s0 - v1, fwidth(v1) + 1e-3), e2 = bord(s0 + 0.25 - v2, fwidth(v2) + 1e-3), dev = gl_FrontFacing ? 1.0 : 0.45;
          a = (0.05 + 0.16 * fr + 0.20 * e1 + 0.24 * e2) * dev; c = mix(vec3(0.62, 0.64, 0.97), vec3(0.90, 0.92, 1.0), max(e2, e1 * 0.4));
          a = mix(a, 0.62, lis * dev); c = mix(c, vec3(0.74, 0.77, 1.0), lis);
          a = mix(a, 0.90, vif * dev); c = mix(c, vec3(0.97, 0.97, 1.0), vif);
        }
        // trait lumineux au contact du sol
        float sol = 1.0 - smoothstep(0.02, 0.10, abs(vW.y - uGround - 0.05));
        a = max(a, sol * 0.75 * (1.0 - brise)); c = mix(c, vec3(0.9, 0.98, 1.0), sol);
        // ondes aux points d'impact
        for (int i = 0; i < 3; i++) {
          float t = uHits[i].w; if (t > 1.0) continue;
          float d = acos(clamp(dot(normalize(vCen), uHits[i].xyz), -1.0, 1.0));
          float onde = smoothstep(0.42, 0.0, abs(d - t * 2.3)) * (1.0 - t);
          float choc = smoothstep(0.65, 0.0, d) * (1.0 - smoothstep(0.0, 0.45, t));
          float k = clamp(onde * 0.75 + choc, 0.0, 1.0);
          a = max(a, k * 0.8); c = mix(c, vec3(0.96, 1.0, 1.0), k * 0.85);
        }
        a = mix(a, 0.62 + 0.38 * max(r, ligne), brise); c = mix(c, mix(mix(vec3(0.36, 0.70, 1.0), vec3(0.70, 0.73, 1.0), uVoile), vec3(0.93, 0.98, 1.0), max(ligne, step(0.6, r))), brise);
        c = mix(c, vec3(1.0), (1.0 - vBorn) * 0.8);
        a *= uA * step(0.01, vBorn);
        if (a < 0.004) discard;
        gl_FragColor = vec4(c * a, a * 0.94);
      }`,
  });
  const mesh = new THREE.Mesh(ico, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 12; mesh.visible = false;
  scene.add(mesh);
  return { mesh, u, dispose() { scene.remove(mesh); ico.dispose(); mat.dispose(); } };
}
