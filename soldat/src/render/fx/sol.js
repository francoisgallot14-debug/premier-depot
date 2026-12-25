// Ce qui est collé au sol autour des personnages : l'anneau de celui qu'on a choisi (ennemi ou ami) et les ombres rondes (qualité « économie »).
import * as THREE from 'three';
import { blendOpts } from './commun.js';

// ───────────────────────── Anneaux posés sur le sol ─────────────────────────

/** Couronne qui épouse le relief. Coordonnées locales en mètres dans l'attribut `aXZ`. */
export function groundDisc(r0, r1, segs, rows) {
  const xz = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const r = r0 + ((r1 - r0) * j) / rows;
    for (let i = 0; i < segs; i++) xz.push(Math.sin((i / segs) * Math.PI * 2) * r, Math.cos((i / segs) * Math.PI * 2) * r);
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * segs + i, b = j * segs + ((i + 1) % segs);
      idx.push(a, a + segs, b, b, a + segs, b + segs);
    }
  }
  const geo = new THREE.BufferGeometry();
  const y = new THREE.BufferAttribute(new Float32Array((xz.length / 2) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', y);
  geo.setAttribute('aXZ', new THREE.Float32BufferAttribute(xz, 2));
  geo.setIndex(idx);
  let lx = 1e9, lz = 1e9, ls = 0;
  return {
    geo,
    /** Pose la couronne en (x, z) ; ne recalcule que si elle a bougé. */
    place(map, x, z, scale, lift = 0.05) {
      if (Math.abs(x - lx) + Math.abs(z - lz) < 0.004 && Math.abs(scale - ls) < 0.002) return;
      lx = x; lz = z; ls = scale;
      const P = y.array;
      for (let i = 0; i < xz.length / 2; i++) {
        const px = x + xz[i * 2] * scale, pz = z + xz[i * 2 + 1] * scale;
        P[i * 3] = px; P[i * 3 + 1] = map.height(px, pz) + lift; P[i * 3 + 2] = pz;
      }
      y.needsUpdate = true;
    },
  };
}
export const GROUND_VERT = `attribute vec2 aXZ; varying vec2 vQ;
  void main() { vQ = aXZ; vec4 mv = viewMatrix * vec4(position, 1.0); mv.xyz *= 1.0 - 0.3 / max(1.0, length(mv.xyz)); gl_Position = projectionMatrix * mv; }`;

export function createTargetRing(scene) {
  const disc = groundDisc(0.55, 1.45, 40, 2);
  // uReach : à portée ; uVif : l'attaque est allumée ; uAmi : une personne, pas un ennemi
  const u = { uT: { value: 0 }, uReach: { value: 0 }, uVif: { value: 0 }, uAmi: { value: 0 }, uPop: { value: 0 }, uA: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide, uniforms: u, vertexShader: GROUND_VERT,
    fragmentShader: `varying vec2 vQ; uniform float uT, uReach, uVif, uAmi, uPop, uA;
      float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
      void main() {
        float r = length(vQ), px = fwidth(r) + 1e-5;
        float pop = uPop * uPop, R = 1.0 + 0.34 * pop, fort = uReach * uVif;
        float an = atan(vQ.x, vQ.y) / 6.28318;
        // loin : en pointillés ; à portée : plein. Attaque éteinte : fin et mat ; allumée : épais, vif, et 4 crans qui tournent quand ça frappe.
        float n = 14.0, dash = abs(fract(an * n) - 0.5) * 2.0;
        float gap = (dash - 0.56) / n * 3.14159;
        float th = max(mix(mix(0.032, 0.052, uVif), 0.085, fort), px * 1.6) + 0.05 * pop;
        float d = abs(r - R) - th;
        float loin = bord(max(d, gap), px), plein = bord(d, px);
        float cran = abs(fract((an + uT * 0.05) * 4.0) - 0.5) / 4.0 * 6.28318 * r;
        float dent = max(cran - (r - 0.70) * 0.62, r - 0.95);
        float a = mix(loin, max(plein, bord(dent, px) * fort), uReach) * mix(0.80, 1.0, uVif);
        float ombre = mix(bord(max(d - 0.02, gap - 0.012), px) * 0.34, max(bord(d - 0.04, px), bord(dent - 0.04, px) * fort) * 0.56, uReach);
        vec3 mat = vec3(0.93, 0.44, 0.27);
        vec3 vif = mix(vec3(1.0, 0.36, 0.16), vec3(1.0, 0.90, 0.62), bord(abs(r - R - 0.02) - th * 0.38, px) * fort);
        vec3 c = mix(mix(mat, vif, uVif), vec3(0.62, 0.87, 0.46), uAmi);
        c = mix(c, vec3(1.0), pop * 0.8);
        float fond = mix(fort * 0.10, 0.09, uAmi) * step(r, R) * smoothstep(0.55, 1.0, r);
        vec4 o = vec4(mix(vec3(0.20, 0.05, 0.04), vec3(0.05, 0.12, 0.05), uAmi) * ombre, ombre);
        o = o * (1.0 - fond) + vec4(mix(vec3(1.0, 0.45, 0.2), vec3(0.6, 0.9, 0.45), uAmi) * fond, fond);
        o = o * (1.0 - a) + vec4(c * a, a);
        gl_FragColor = o * uA;
      }`,
  });
  const mesh = new THREE.Mesh(disc.geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 11; mesh.visible = false;
  scene.add(mesh);
  return { mesh, u, disc, dispose() { scene.remove(mesh); disc.geo.dispose(); mat.dispose(); } };
}

// ───────────────────────── Ombre ronde sous les personnages (qualité « économie ») ─────────────────────────

export function createBlobs(scene, max) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const arr = new Float32Array(max * 8), buf = new THREE.InstancedInterleavedBuffer(arr, 8, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0));
  geo.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4));
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iA, iB; varying vec2 vP; varying float vA; // iA : centre + angle, iB : pente x/z, largeur, longueur
      void main() {
        vP = position.xy; vA = clamp(iB.w * 4.0, 0.0, 1.0);
        float s = sin(iA.w), c = cos(iA.w);
        vec2 q = vec2(position.x * iB.z, position.y * iB.w);
        vec3 w = vec3(q.x * c + q.y * s, 0.0, -q.x * s + q.y * c);
        w.y = -(w.x * iB.x + w.z * iB.y) + 0.04;
        vec4 mv = viewMatrix * vec4(iA.xyz + w, 1.0); mv.xyz *= 1.0 - 0.06 / max(1.0, length(mv.xyz));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vP; varying float vA;
      void main() { float a = 0.42 * smoothstep(1.0, 0.45, length(vP)) * vA; gl_FragColor = vec4(vec3(0.03, 0.07, 0.09) * a, a); }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false;
  scene.add(mesh);
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    put(map, x, z, yaw, w, l) {
      if (n >= max) return;
      const o = n++ * 8, q = 0.5;
      arr[o] = x; arr[o + 1] = map.height(x, z); arr[o + 2] = z; arr[o + 3] = yaw;
      arr[o + 4] = (map.height(x - q, z) - map.height(x + q, z)) / (2 * q);
      arr[o + 5] = (map.height(x, z - q) - map.height(x, z + q)) / (2 * q);
      arr[o + 6] = w; arr[o + 7] = l;
    },
    end() { geo.instanceCount = n; mesh.visible = n > 0; if (n) buf.needsUpdate = true; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
