// L'épée : sa traînée, et le Tourbillon (cercle au sol et lames de vent autour du soldat).
import * as THREE from 'three';
import { blendOpts, smooth } from './commun.js';
import { groundDisc, GROUND_VERT } from './sol.js';

// ───────────────────────── Traînée de l'épée ─────────────────────────

const SEGS = 30, MEMOIRE = 28, CASES = 9;
const DUREE_TRAINEE = 0.2;

export function createTrail(scene) {
  const nv = (SEGS + 1) * 2;
  const pos = new Float32Array(nv * 3), inf = new Float32Array(nv * 2), uv = new Float32Array(nv * 2), idx = [];
  for (let i = 0; i <= SEGS; i++) {
    uv.set([i / SEGS, 0, i / SEGS, 1], i * 4);
    if (i < SEGS) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aInf = new THREE.BufferAttribute(inf, 2).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos); geo.setAttribute('aInf', aInf);
  geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aInf, aUv; varying vec2 vUv, vInf;
      void main() { vUv = aUv; vInf = aInf; vec4 mv = viewMatrix * vec4(position, 1.0); mv.xyz *= 1.0 - 0.12 / max(1.0, length(mv.xyz)); gl_Position = projectionMatrix * mv; }`,
    // u : 0 à la lame, 1 au bout ; v : 0 côté garde, 1 à la pointe ; vInf : force, teinte (0 acier, 1 sang, 2 vent de la Charge)
    fragmentShader: `varying vec2 vUv, vInf;
      float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
      void main() {
        float u = vUv.x, v = vUv.y, f = clamp(vInf.x, 0.0, 1.0), px = fwidth(v) + 1e-5;
        float m = floor(v * 13.0), cut = 0.40 + 0.60 * h1(m + 3.0), a, k;
        vec3 doux, vif;
        if (vInf.y > 1.5) {                                  // sillage de la Charge : ruban de vent, symétrique
          float w = abs(v - 0.5) * 2.0;
          m = floor(w * 6.5); cut = 0.40 + 0.60 * h1(m + 3.0);   // mêmes mèches des deux côtés
          a = (1.0 - smoothstep(0.55, 1.0, w / (f * (1.0 - 0.5 * u) + 1e-3))) * step(0.34, h1(m + 21.0)) * smoothstep(0.0, 0.22, u);
          k = step(0.62, h1(m + 5.0));
          doux = vec3(0.93, 0.86, 0.70); vif = vec3(1.0, 0.99, 0.95);
          a *= mix(0.40, 0.75, k) * (1.0 - u * u);
        } else {                                             // croissant : plein à la pointe, il s'affine vers la garde
          float lo = mix(1.0, mix(0.10, 0.90, pow(u, 0.7)), f), hi = 1.0 - 0.12 * u * u;
          a = clamp(0.5 - (lo - v) / px, 0.0, 1.0) * clamp(0.5 - (v - hi) / px, 0.0, 1.0);
          k = clamp(0.5 - (mix(lo, hi, 0.42) - v) / px, 0.0, 1.0);
          doux = mix(vec3(1.0, 0.80, 0.42), vec3(0.80, 0.03, 0.17), vInf.y);
          vif = mix(vec3(1.0, 0.995, 0.95), vec3(1.0, 0.36, 0.38), vInf.y);
          vif = mix(vif, vec3(1.0, 0.93, 0.88), vInf.y * clamp(0.5 - (mix(lo, hi, 0.78) - v) / px, 0.0, 1.0));
          a *= mix(0.80, 0.98, k) * smoothstep(0.0, 0.25, f);
        }
        a *= 1.0 - smoothstep(cut - 0.05, cut, u);           // le bout se défait en mèches
        if (a < 0.004) discard;
        vec3 c = mix(doux, vif, k);
        gl_FragColor = vec4(c * a, a * 0.95);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 14; mesh.visible = false;
  scene.add(mesh);

  const H = new Float32Array(MEMOIRE * CASES); // [garde xyz, pointe xyz, âge, force, teinte], la plus récente en premier
  let count = 0;

  function update(dt, base, tip, force, teinte) {
    H.copyWithin(CASES, 0, (MEMOIRE - 1) * CASES);
    count = Math.min(MEMOIRE, count + 1);
    for (let i = 1; i < count; i++) H[i * CASES + 6] += dt;
    // la traînée part du premier quart de la lame et dépasse la pointe, pour un geste plus ample
    const dx = tip.x - base.x, dy = tip.y - base.y, dz = tip.z - base.z;
    H[0] = base.x + dx * 0.25; H[1] = base.y + dy * 0.25; H[2] = base.z + dz * 0.25;
    H[3] = tip.x + dx * 0.22; H[4] = tip.y + dy * 0.22; H[5] = tip.z + dz * 0.22;
    H[6] = 0; H[7] = force; H[8] = teinte;
    let on = false, arc = 0;                               // arc : chemin déjà parcouru par la pointe pendant le coup
    for (let i = 0; i < count && H[i * CASES + 6] < DUREE_TRAINEE; i++) {
      const p = i * CASES, n = p + CASES;
      if (H[p + 7] <= 0.01) continue;
      on = true;
      if (i < count - 1) arc += Math.hypot(H[p + 3] - H[n + 3], H[p + 4] - H[n + 4], H[p + 5] - H[n + 5]);
    }
    const ouvre = teinte > 1.5 ? 1 : smooth(0.35, 0.95, arc); // rien tant que le geste n'est pas lancé
    mesh.visible = on && count > 2 && ouvre > 0.01;
    if (!mesh.visible) return;
    let j = 0;
    for (let s = 0; s <= SEGS; s++) {
      const age = (s / SEGS) * DUREE_TRAINEE;
      while (j < count - 2 && H[(j + 1) * CASES + 6] < age) j++;
      const a0 = H[j * CASES + 6], a1 = H[(j + 1) * CASES + 6];
      const t = Math.min(1, Math.max(0, (age - a0) / Math.max(1e-5, a1 - a0)));
      const i0 = Math.max(0, j - 1) * CASES, i1 = j * CASES, i2 = (j + 1) * CASES, i3 = Math.min(count - 1, j + 2) * CASES;
      const t2 = t * t, t3 = t2 * t;
      for (let k = 0; k < 6; k++) {
        const a = H[i0 + k], b = H[i1 + k], c = H[i2 + k], d = H[i3 + k];
        pos[s * 6 + k] = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      }
      const f = (H[i1 + 7] + (H[i2 + 7] - H[i1 + 7]) * t) * ouvre, q = H[i1 + 8] + (H[i2 + 8] - H[i1 + 8]) * t;
      inf[s * 4] = inf[s * 4 + 2] = f; inf[s * 4 + 1] = inf[s * 4 + 3] = q;
    }
    aPos.needsUpdate = aInf.needsUpdate = true;
  }
  return { mesh, update, clear() { count = 0; mesh.visible = false; }, dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); } };
}

export function createWhirlGround(scene) {
  const disc = groundDisc(0.12, 1.12, 44, 4);
  const u = { uAng: { value: 0 }, uDir: { value: 1 }, uA: { value: 0 }, uPulse: { value: 1 }, uGrow: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide, uniforms: u, vertexShader: GROUND_VERT,
    fragmentShader: `varying vec2 vQ; uniform float uAng, uDir, uA, uPulse, uGrow;
      float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
      void main() {
        float r = length(vQ) / uGrow, px = fwidth(r) + 1e-5;
        float an = (atan(vQ.x, vQ.y) - uAng) * uDir / 6.28318;      // 0 devant la lame, négatif derrière
        // bord : la vraie portée du sort, plus vif juste derrière l'épée
        float tail = fract(-an * 2.0);
        float th = mix(0.034, 0.010, tail);
        float edge = bord(abs(r - 0.985) - th, px);
        // spirales de vent
        float sp = fract(-an * 3.0 + r * 1.15), larg = 0.34 * smoothstep(0.18, 0.55, r) * smoothstep(1.0, 0.75, r);
        float arm = bord((abs(sp - 0.25) - larg * 0.5) * 0.35, px) * step(0.02, larg);
        float arm2 = bord((abs(sp - 0.72) - larg * 0.16) * 0.35, px) * step(0.02, larg);
        // battement à chaque coup
        float pr = mix(0.25, 1.0, 1.0 - (1.0 - uPulse) * (1.0 - uPulse)), pt = 0.068 * (1.0 - uPulse);
        float pul = bord(abs(r - pr) - pt, px) * step(0.004, pt);
        float fond = 0.16 * step(r, 1.0) * smoothstep(0.1, 0.9, r);
        vec4 o = vec4(vec3(0.24, 0.17, 0.08) * fond, fond);
        float a = max(arm * 0.30, arm2 * 0.42);
        o = o * (1.0 - a) + vec4(vec3(1.0, 0.93, 0.74) * a, a);
        a = pul * 0.68; o = o * (1.0 - a) + vec4(vec3(1.0, 0.96, 0.82) * a, a);
        float ob = bord(abs(r - 0.985) - th - 0.012, px) * 0.45;
        o = o * (1.0 - ob) + vec4(vec3(0.30, 0.14, 0.02) * ob, ob);
        a = edge * mix(1.0, 0.72, tail); o = o * (1.0 - a) + vec4(mix(vec3(1.0, 0.95, 0.78), vec3(1.0, 0.70, 0.20), smoothstep(0.0, 0.6, tail)) * a, a);
        gl_FragColor = o * uA;
      }`,
  });
  const mesh = new THREE.Mesh(disc.geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.visible = false;
  scene.add(mesh);
  return { mesh, u, disc, dispose() { scene.remove(mesh); disc.geo.dispose(); mat.dispose(); } };
}

// ───────────────────────── Tourbillon : lames de vent autour du soldat ─────────────────────────

// [angle de départ, longueur en radians, rayon, hauteur, largeur, inclinaison (0 à plat, 1 debout), teinte]
const LAMES = [
  [0.0, 3.6, 2.70, 0.92, 0.80, 0.55, 0],
  [3.1, 2.8, 2.40, 0.62, 0.60, 0.65, 0],
  [1.7, 2.2, 1.85, 1.30, 0.34, 0.6, 1],
  [4.6, 2.4, 2.95, 0.34, 0.30, 0.7, 1],
];

export function createWhirlwind(scene) {
  const a0 = [], a1 = [], uv = [], idx = [], N = 26;
  LAMES.forEach((l, k) => {
    for (let i = 0; i <= N; i++) {
      for (let v = 0; v < 2; v++) { uv.push(i / N, v, 0); a0.push(l[0], l[1], l[2], l[3]); a1.push(l[4], l[5], l[6], k); }
      if (i < N) { const o = (k * (N + 1) + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(uv, 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(a0, 4));
  geo.setAttribute('aB', new THREE.Float32BufferAttribute(a1, 4));
  geo.setIndex(idx);
  const u = { uC: { value: new THREE.Vector3() }, uAng: { value: 0 }, uDir: { value: 1 }, uA: { value: 0 }, uGrow: { value: 1 }, uT: { value: 0 }, uEyeA: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 aA, aB; uniform vec3 uC; uniform float uAng, uDir, uGrow, uT, uEyeA;
      varying vec4 vI; varying float vFront;
      void main() {
        float u = position.x, v = position.y - 0.5;
        float an = uAng + uDir * (aA.x - u * aA.y) + (aB.w > 1.5 ? uT * uDir * 1.7 : 0.0);
        float wob = 0.10 * sin(an * 2.0 + aB.w * 2.1 + uT * 3.0);
        float r = (aA.z + v * aB.x * (1.0 - aB.y) * 2.0) * uGrow - 0.35 * u * u;
        vec3 w = uC + vec3(sin(an) * r, aA.w + wob + v * aB.x * aB.y * 1.6, cos(an) * r);
        vI = vec4(u, position.y, aB.z, aB.w);
        vFront = 0.5 + 0.5 * cos(an - uEyeA);              // 1 = entre l'œil et le soldat
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `varying vec4 vI; varying float vFront; uniform float uA, uT;
      float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
      float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
      void main() {
        float u = vI.x, v = abs(vI.y - 0.5) * 2.0, px = fwidth(vI.y) * 2.0 + 1e-5;
        // la forme maigrit quand l'effet s'éteint
        float w = smoothstep(0.0, 0.10, u) * pow(max(0.0, 1.0 - u), 0.85) * uA;
        float a = bord(v - w, px) * step(0.01, w);
        // fines entailles dans la lame de vent
        float raie = abs(vI.y - 0.5 - 0.10 * sin(u * 5.0 + vI.w)) * 2.0;
        a *= 1.0 - bord(raie - 0.085 * smoothstep(0.15, 0.6, u), px) * 0.9;
        float coeur = bord(v - w * 0.42, px);
        vec3 c = mix(mix(vec3(0.80, 0.90, 0.97), vec3(1.0, 0.80, 0.36), vI.z), vec3(1.0, 0.99, 0.94), max(coeur, 1.0 - smoothstep(0.05, 0.3, u)));
        a *= mix(0.95, 0.62, vFront * vFront) * (1.0 - 0.4 * u);
        if (a < 0.004) discard;
        gl_FragColor = vec4(c * a, a * 0.92);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 13; mesh.visible = false;
  scene.add(mesh);
  return { mesh, u, dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); } };
}
