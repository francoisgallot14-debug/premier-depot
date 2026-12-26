// L'eau : une surface plate et sombre qui reflète le ciel, l'horizon et les feux. Opaque (rien à mélanger) : la rive est peinte dedans.
// Dans les cols, elle est gelée.
import * as THREE from 'three';
import { shared } from '../materials.js';
import { AIR, HORIZON, NB_FEUX, BRUME_GLSL } from '../scene.js';
import { tons, sin, cos, PI } from './outils.js';

const ecran = (hex) => { const c = new THREE.Color(hex).getRGB({}, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };

/** eaux : [{x, z, r, y}]. Si `partout` (demi-côté en mètres), une seule grande nappe au niveau de la première mare. */
export function creerEau(T, eaux, carte, fond, grain, partout = 0) {
  const p = [], idx = [];
  if (partout) { const y = eaux[0].y; p.push(-partout, y, -partout, partout, y, -partout, partout, y, partout, -partout, y, partout); idx.push(0, 2, 1, 0, 3, 2); } else {
    for (const e of eaux) {
      const o = p.length / 3, N = 28, r = e.r + 3.4; p.push(e.x, e.y + (T.eau.glace ? 0.03 : 0), e.z);
      for (let k = 0; k < N; k++) { const a = (k / N) * PI * 2; p.push(e.x + cos(a) * r, e.y + (T.eau.glace ? 0.03 : 0), e.z + sin(a) * r); idx.push(o, o + 1 + ((k + 1) % N), o + 1 + k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  const E = T.eau, m = new THREE.ShaderMaterial({
    fog: true, toneMapped: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uAir: { value: AIR }, uTime: shared.uTime, uHero: shared.uHero, uFond: { value: fond }, uCarte: { value: carte.tex }, uCote: { value: carte.cote }, uGrain: { value: grain }, uToile: HORIZON,
      uTeinte: tons([ecran(E.fond), ecran(E.bord), ecran(E.ecume), T.horizon.sombre, ecran(T.horizon.clair)]), uReflet: { value: E.reflet } },
    vertexShader: `varying vec3 vP; #include <fog_pars_vertex>
      void main() { vP = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/(#include <[a-z_]+>)/g, '\n$1\n'),
    fragmentShader: `varying vec3 vP; uniform sampler2D uFond, uCarte, uGrain, uToile; uniform float uTime, uCote, uReflet; uniform vec3 uHero, uTeinte[5];      // uTeinte : le fond, le bord, l'écume, la rive d'en face (2)
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 uv = vP.xz / uCote + 0.5;
        float prof = (texture2D(uFond, uv).r - 0.5) * 3.0;
        vec4 ca = texture2D(uCarte, uv);
        vec3 V = normalize(vFogPos);
        float a = texture2D(uGrain, vP.xz * 0.050 + uTime * vec2(0.010, 0.004)).a, b = texture2D(uGrain, vP.zx * 0.073 - uTime * vec2(0.006, 0.009)).a, f = texture2D(uGrain, vP.xz * 0.31 + uTime * vec2(-0.02, 0.013)).a;
        float jour = 1.0 - ca.b * 0.7, contact = 1.0 - 0.38 * smoothstep(0.62, 0.98, ca.a);      // ombre peinte, et contact sous ce qui est posé là
        ${E.glace ? `
        // glace : turquoise profond, veines claires, neige soufflée dessus
        float n1 = texture2D(uGrain, vP.xz * 0.031).a, n2 = texture2D(uGrain, vP.zx * 0.083 + 0.3).a, n3 = texture2D(uGrain, vP.xz * 0.21).a;
        float veine = smoothstep(0.030, 0.0, abs(n1 + n2 * 0.35 - 0.68)) + 0.6 * smoothstep(0.035, 0.0, abs(n2 + n3 * 0.22 - 0.60));
        vec3 R = reflect(V, normalize(vec3(n3 - 0.5, 9.0, n2 - 0.5)));
        vec3 c = mix(uTeinte[0], uTeinte[1], 0.25 + 0.45 * n1);
        c = mix(c, vec3(0.90, 0.97, 1.0), clamp(veine, 0.0, 1.0) * 0.65) * mix(0.72, 1.0, jour);
        c = mix(c, teinteBrume(fogColor, R), uReflet * (0.25 + 0.75 * pow(1.0 - max(-V.y, 0.0), 3.0)));
        c += vec3(1.0, 0.95, 0.85) * pow(max(dot(R, uAir[0].xyz), 0.0), 160.0) * 0.7 * jour;
        float rive = prof + (n3 - 0.5) * 0.22 + (n1 - 0.5) * 0.16;
        if (rive < 0.0) discard;                                  // la berge est celle du sol, dentelée par la neige
        float neige = smoothstep(0.64, 0.74, n1 * 0.6 + n3 * 0.25 + n2 * 0.3);
        c = mix(c, mix(vec3(0.50, 0.63, 0.80), vec3(0.86, 0.91, 0.97), jour), neige * 0.85);
        c = mix(c, vec3(0.90, 0.95, 1.0) * mix(0.72, 1.0, jour), 0.7 * smoothstep(0.045, 0.02, abs(rive - 0.05)));      // liseré de givre
        c *= mix(vec3(0.55, 0.75, 0.95), vec3(1.0), contact);` : `
        vec2 pente = vec2(a - 0.5 + (f - 0.5) * 0.35, b - 0.5 + (f - 0.5) * 0.35);
        // ronds autour des bottes quand on patauge
        float h = distance(vP.xz, uHero.xz), dedans = step(uHero.y - 1.0, vP.y - 0.03);
        pente += (vP.xz - uHero.xz) / max(h, 0.1) * sin(h * 11.0 - uTime * 7.0) * smoothstep(2.4, 0.3, h) * dedans * 0.55;
        vec3 N = normalize(vec3(pente.x, 2.6, pente.y)), R = reflect(V, N); R.y = abs(R.y);
        vec3 ciel = teinteBrume(fogColor, normalize(vec3(R.x, R.y * 0.9 + 0.03, R.z)));
        // la rive d'en face, à l'envers dans l'eau
        // (lue dans une version floue, de plus en plus quand on regarde à pic : sinon chaque ride redessine tous les troncs)
        vec2 t = textureLod(uToile, vec2(atan(R.z, R.x) / 6.28318 * 3.0, clamp((R.y * 0.55 + 0.02) / 0.62, 0.0, 1.0)), 2.5 + 4.0 * clamp(-V.y * 1.6, 0.0, 1.0)).rg;
        ciel = mix(ciel, ciel * uTeinte[3], t.r * 0.9); ciel = mix(ciel, uTeinte[4], t.g * 0.55);
        float fres = 0.40 + 0.60 * pow(1.0 - max(-V.y, 0.0), 2.5);
        vec3 c = mix(uTeinte[0], ciel, fres * uReflet) * mix(0.70, 1.0, jour);
        c += uAir[1].rgb * pow(max(dot(R, uAir[0].xyz), 0.0), 60.0) * 0.8 * jour;
        // les feux s'étirent dans l'eau
        for (int i = 0; i < ${NB_FEUX}; i++) { vec4 l = uAir[9 + i * 2], k = uAir[10 + i * 2]; vec3 d = l.xyz - vP; d.y *= 0.6; vec3 r2 = normalize(vec3(R.x, R.y * 0.6, R.z)); c += k.rgb * k.w * pow(max(dot(r2, normalize(d)), 0.0), 26.0) * smoothstep(l.w * 2.6, 2.0, length(d)) * (0.55 + a * 0.7); }
        // éclats du ciel sur les rides, puis la rive : vase, liseré clair qui va et vient
        c += ciel * smoothstep(0.66, 0.74, a * 0.55 + b * 0.35 + f * 0.25) * 0.28;
        float rive = prof + (f - 0.5) * 0.05;
        c = mix(uTeinte[1] * mix(0.7, 1.0, jour), c, smoothstep(-0.01, 0.11, rive));
        float on = 0.050 + 0.020 * sin(uTime * 0.9 + (a + b) * 14.0);
        c = mix(c, uTeinte[2], 0.50 * smoothstep(0.016, 0.004, abs(rive - on)));
        c = mix(c, uTeinte[2], 0.22 * dedans * smoothstep(0.10, 0.02, abs(h - 0.52 - 0.05 * sin(uTime * 3.0))));`}
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'eau'; mesh.renderOrder = 3.2; mesh.matrixAutoUpdate = false; mesh.frustumCulled = !partout;
  return mesh;
}
