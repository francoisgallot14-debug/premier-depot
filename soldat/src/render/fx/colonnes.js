// Les grandes formes debout : colonne de feu, lumière d'un niveau gagné, mur de givre, souffle de la vouivre.
// Un tube ouvert, tendu entre deux points, avec un dessin qui monte le long. Tous dans un seul appel de dessin.
import * as THREE from 'three';
import { blendOpts, GLSL, lotInstances } from './commun.js';

export const FEU = 0, LUMIERE = 1, VAGUE = 2, SOUFFLE = 3;
const PLACES = 12, TOURS = 30, RANGS = 7;

const VERT = /* glsl */`
  attribute vec4 iA, iB, iC, iD; varying vec2 vU; varying float vF; flat varying vec4 vI, vC;
  // iA : pied, dessin     iB : axe (long comme la forme), avancée     iC : rayons au pied et au bout, opacité, graine     iD : couleur
  void main() {
    vec3 axe = iB.xyz, n = normalize(axe), a = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), b = cross(n, a);
    float g = iA.w, t = iB.w, v = position.y, an = position.x * 6.28318, r = mix(iC.x, iC.y, v);
    if (g < 0.5) r *= (0.94 + 0.10 * sin(an * 4.0 + v * 5.0 - t * 9.0 + iC.w * 6.0)) * (1.0 + 0.22 * pow(1.0 - v, 5.0));
    vec3 d = a * cos(an) + b * sin(an);
    vec4 mv = viewMatrix * vec4(iA.xyz + axe * v + d * r, 1.0);
    vF = abs(dot(normalize(mat3(viewMatrix) * d), normalize(mv.xyz)));      // 1 : de face, 0 : sur le bord
    vU = vec2(position.x, v); vI = vec4(g, t, iC.z, iC.w); vC = iD;
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  varying vec2 vU; varying float vF; flat varying vec4 vI, vC;
  ${GLSL}
  float langue(float x, float s) { x = x * 6.28318; return 0.5 + 0.5 * sin(x * 5.0 + s * 9.0 + 1.4 * sin(x * 2.0 - s * 5.0)); }
  void main() {
    float g = vI.x, t = vI.y, s = vI.w, v = vU.y, x = vU.x, pv = fwidth(v) + 1e-4, a = 0.0, add = 0.0; vec3 c = vC.rgb;
    if (g < 0.5) {                                        // feu : il jaillit, tient, puis se défait par le bas
      float haut = min(1.0, t * 6.0), l = langue(x, s + t * 1.6), l2 = langue(x + 0.13, s * 3.0 - t * 2.3);
      float bout = haut * (0.55 + 0.45 * l), vide = max(smoothstep(0.40, 1.0, t) * 1.25 - 0.20 + 0.25 * l2 * step(0.4, t), 0.07 * l2 + 0.03 * l - 0.02);
      a = bord(max(v - bout, vide - v), pv);
      c = mix(c * vec3(0.86, 0.42, 0.34), c, bord(v - bout * (0.72 + 0.16 * l2), pv));
      c = mix(c, vec3(1.0, 0.78, 0.24), bord(v - bout * (0.42 + 0.22 * l2), pv));
      c = mix(c, vec3(1.0, 0.96, 0.72), bord(v - bout * (0.16 + 0.14 * l), pv));
      a *= mix(0.92, 0.60, vF * (1.0 - v)); add = 0.06;
    } else if (g < 1.5) {                                 // lumière : des rais dorés qui montent et s'amincissent
      float env = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.45, 1.0, t)), m = floor(x * 26.0), k = h1(m + s * 40.0), dx = abs(fract(x * 26.0) - 0.5) * 2.0;
      float larg = (0.35 + 0.55 * k) * env, monte = fract(k * 7.0 + t * (1.2 + k));
      float rai = bord(dx - larg, fwidth(x) * 52.0 + 1e-3) * step(0.25, k);
      a = (0.13 + 0.62 * rai * (0.55 + 0.45 * smoothstep(0.35, 0.0, abs(v - monte)))) * env * pow(1.0 - v, 1.3) * mix(1.0, 0.45, vF);
      c = mix(c, vec3(1.0, 0.99, 0.90), rai * (1.0 - v) * 0.7); add = 0.34;
    } else if (g < 2.5) {                                 // vague : un muret de brume ou de givre qui s'écarte
      float cr = 0.62 + 0.38 * abs(sin(x * 6.28318 * 7.0 + s * 20.0)) - 0.12 * sin(x * 6.28318 * 11.0 + s * 7.0), h = cr * (1.0 - t * t) * min(1.0, t * 9.0);
      a = bord(v - h, pv) * (1.0 - t) * mix(0.85, 0.45, vF);
      c = mix(c * vec3(0.72, 0.82, 0.95), c, bord(v - h * 0.82, pv)); c = mix(c, vec3(1.0), 0.75 * bord(max(v - h * 0.60, h * 0.18 - v), pv));
    } else {                                              // souffle : des langues qui filent vers le bout
      float av = min(1.0, t * 4.5), fin = smoothstep(0.55, 1.0, t) * 1.15, l = langue(x, s + 0.4), l2 = langue(x * 2.0, s - t * 3.0);
      float bout = av * (0.80 + 0.20 * l), debut = fin * (0.75 + 0.25 * l2);
      a = bord(max(v - bout, debut - v), pv);
      float file = fract(v * 2.2 - t * 5.0 + 0.35 * l + x * 3.0);
      c = mix(c * vec3(0.55, 0.74, 0.95), c, step(0.42, file)); c = mix(c, vec3(1.0), step(0.78, file) * 0.9);
      a *= mix(0.92, 0.55, vF) * (1.0 - 0.40 * v) * (0.62 + 0.38 * step(0.42, file));
    }
    a *= vI.z;
    if (a < 0.004) discard;
    gl_FragColor = vec4(c * a, a * (1.0 - add));
  }`;

export function createColonnes(scene) {
  const p = [], idx = [];
  for (let j = 0; j <= RANGS; j++) for (let i = 0; i <= TOURS; i++) p.push(i / TOURS, j / RANGS, 0);
  for (let j = 0; j < RANGS; j++) for (let i = 0; i < TOURS; i++) { const a = j * (TOURS + 1) + i, b = a + TOURS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(idx);
  const lot = lotInstances(geo, PLACES, ['iA', 'iB', 'iC', 'iD']), A = lot.arr;
  const mat = new THREE.ShaderMaterial({ ...blendOpts, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx-colonnes'; mesh.frustumCulled = false; mesh.renderOrder = 12.5; mesh.visible = false;
  scene.add(mesh);
  const l = Array.from({ length: PLACES }, () => ({ on: false, dessin: 0, x: 0, y: 0, z: 0, ax: 0, ay: 1, az: 0, r0: 1, r1: 1, e0: 1, e1: 1, a: 1, graine: 0, r: 1, g: 1, b: 1, age: 0, vie: 1 }));
  let numero = 0;
  return {
    mesh, l,
    /** Dresse une colonne au point (x, y, z). ax, ay, az : son axe, en mètres. r0 → e0 : le rayon du pied au début et à la fin ; r1 → e1 : celui du bout. */
    pose(dessin, x, y, z, { ax = 0, ay = 1, az = 0, r0 = 1, r1 = r0, e0 = r0, e1 = r1, vie = 1, a = 1, retard = 0 }, col) {
      let m = l[0];
      for (const c of l) { if (!c.on) { m = c; break; } if (c.age / c.vie > m.age / m.vie) m = c; }
      m.on = true; m.dessin = dessin; m.x = x; m.y = y; m.z = z; m.ax = ax; m.ay = ay; m.az = az; m.r0 = r0; m.r1 = r1; m.e0 = e0; m.e1 = e1; m.vie = vie; m.a = a; m.age = -retard;
      m.r = col[0]; m.g = col[1]; m.b = col[2]; m.graine = (numero++ * 0.37) % 1;
      return m;
    },
    update(dt) {
      let n = 0;
      for (let i = 0; i < PLACES; i++) {
        const m = l[i];
        if (!m.on) continue;
        m.age += dt;
        if (m.age >= m.vie) { m.on = false; continue; }
        if (m.age < 0) continue;
        const o = n++ * 16, t = m.age / m.vie, e = 1 - (1 - t) * (1 - t);
        A[o] = m.x; A[o + 1] = m.y; A[o + 2] = m.z; A[o + 3] = m.dessin;
        A[o + 4] = m.ax; A[o + 5] = m.ay; A[o + 6] = m.az; A[o + 7] = t;
        A[o + 8] = m.r0 + (m.e0 - m.r0) * e; A[o + 9] = m.r1 + (m.e1 - m.r1) * e; A[o + 10] = m.a; A[o + 11] = m.graine;
        A[o + 12] = m.r; A[o + 13] = m.g; A[o + 14] = m.b; A[o + 15] = 0;
      }
      lot.envoie(n);
      mesh.visible = n > 0;
    },
    clear() { for (const m of l) m.on = false; mesh.visible = false; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
