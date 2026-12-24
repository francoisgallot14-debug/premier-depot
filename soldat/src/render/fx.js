// Effets du combat : traînée d'épée, Tourbillon, Bouclier, Charge, saignement, impacts, cercle de cible,
// chiffres de dégâts et petites barres de vie. Formes de dessin animé dessinées par calcul (aucune image).
// Tout est réservé au départ : aucune création d'objet par image, 7 appels de dessin au maximum.
import * as THREE from 'three';
import { SOLDAT, SORTS, LOUP } from '../core/data.js';
import { createBolas } from './bolas.js';

// Couleurs directement en couleurs d'écran (les effets ne passent pas par la lumière).
const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const C = {
  creme: rgb(0xfff4d8), or: rgb(0xffc53d), ambre: rgb(0xff9f1c), sang: rgb(0xd3122f), rose: rgb(0xff6a6a),
  glace: rgb(0x9fdcff), bleu: rgb(0x4fb0f5), terre: rgb(0xd9c49a), terreSombre: rgb(0x9a7a52), fumee: rgb(0xe6e2d3),
  acier: rgb(0xdfeaf2), rouge: rgb(0xff4a36),
};
const FEUILLES = [rgb(0x7fb04a), rgb(0x4f8a45), rgb(0xe0a83a), rgb(0xc9702e)];

// ───────────────────────── Particules : une seule grille d'instances, un seul appel de dessin ─────────────────────────

const PUFF = 0, SPARK = 1, STAR = 2, RING = 3, SOL = 4, SLASH = 5, DROP = 6, LEAF = 7, BITE = 8, MOTE = 9, LINE = 10;
const DEVANT = [0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0]; // 1 = dessiné par-dessus la poussière
const MAX = 260;
// champs d'une particule dans le grand tableau
const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, S0 = 6, S1 = 7, ROT = 8, VROT = 9, LIFE = 10, AGE = 11,
  R = 12, G = 13, B = 14, A = 15, FORME = 16, SEED = 17, ASP = 18, GRAV = 19, DRAG = 20, ORB = 21, SOLY = 22, PAS = 23;

const PARTICLE_VERT = /* glsl */`
  attribute vec4 iPos, iDir, iCol, iInf;
  varying vec2 vP; flat varying vec4 vCol; flat varying vec4 vInf;
  void main() {
    vP = position.xy; vCol = iCol; vInf = iInf;
    int k = int(iInf.x + 0.5);
    float size = iPos.w, asp = iInf.w;
    if (k == 4) {                                   // à plat sur le sol (iDir.xyz = pente)
      vec3 n = normalize(iDir.xyz), t1 = normalize(cross(n, vec3(0.0, 0.0, 1.0))), t2 = cross(n, t1);
      vec4 mv = viewMatrix * vec4(iPos.xyz + (t1 * vP.x + t2 * vP.y) * size, 1.0);
      mv.xyz *= 1.0 - 0.35 / max(1.0, length(mv.xyz));
      gl_Position = projectionMatrix * mv;
      return;
    }
    vec4 c = viewMatrix * vec4(iPos.xyz, 1.0);
    // un peu rapproché de l'œil (même place à l'écran) : ne disparaît pas dans le corps du loup ou dans l'herbe
    float bias = k == 0 || k == 7 || k == 10 ? 0.25 : k == 3 ? 1.4 : 0.75;
    float pull = max(0.3, 1.0 - bias / length(c.xyz));
    c.xyz *= pull; size *= pull;
    vec2 q = vP;
    if (k == 1 || k == 6 || k == 10) {              // allongé dans le sens du mouvement
      vec3 v = mat3(viewMatrix) * iDir.xyz;
      float l = length(v.xy);
      vec2 d = l > 1e-4 ? v.xy / l : vec2(0.0, 1.0);
      float len = max(size * asp, size * iDir.w * l / max(length(v), 1e-4));
      c.xy += d * q.y * len + vec2(d.y, -d.x) * q.x * size;
    } else {
      q.y *= asp;
      float s = sin(iDir.w), co = cos(iDir.w);
      c.xy += vec2(q.x * co - q.y * s, q.x * s + q.y * co) * size;
    }
    gl_Position = projectionMatrix * c;
  }`;

const PARTICLE_FRAG = /* glsl */`
  varying vec2 vP; flat varying vec4 vCol; flat varying vec4 vInf;
  float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
  float outq(float t) { t = 1.0 - clamp(t, 0.0, 1.0); return 1.0 - t * t * t; }
  float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
  void main() {
    vec2 p = vP, fw = fwidth(p) + 1e-5;
    float px = max(fw.x, fw.y), t = vInf.y, s = vInf.z, r = length(p), ang = atan(p.y, p.x);
    vec3 c = vCol.rgb; float a = 0.0, add = 0.0;
    int k = int(vInf.x + 0.5);
    if (k == 0) {                                    // bouffée : nuage à bosses, deux tons, qui se creuse
      float b = 0.80 + 0.15 * abs(sin(ang * 2.5 + s * 20.0)) - 0.05 * sin(ang * 3.0 + s * 47.0);
      float e = smoothstep(0.25, 1.0, t);
      vec2 hc = vec2(cos(s * 40.0) * 0.45, -0.55) * (1.0 - e);
      float d = max(r - b, e * 1.35 - 0.12 - length(p - hc));
      a = bord(d, px);
      float lum = p.y * 0.75 - p.x * 0.4 + 0.18 * abs(sin(ang * 2.5 + s * 20.0));
      c = mix(c * vec3(0.74, 0.76, 0.84), c, bord(-0.02 - lum, px));
      c = mix(c, vec3(1.0), 0.45 * bord(0.52 - lum, px));
    } else if (k == 1) {                             // étincelle : goutte de lumière, pointe à l'arrière
      float w = p.y < 0.6 ? pow((p.y + 1.0) / 1.6, 1.3) : sqrt(max(0.0, 1.0 - pow((p.y - 0.6) / 0.4, 2.0)));
      w *= 0.9 * (1.0 - t * t);
      a = bord(abs(p.x) - w, fw.x);
      c = mix(c, vec3(1.0, 0.99, 0.92), bord(abs(p.x) - w * 0.5, fw.x));
      add = 0.15;
    } else if (k == 2) {                             // étoile d'impact : pointes inégales, puis elle s'ouvre
      float n = 6.0 + floor(h1(s) * 3.0), seg = ang / 6.28318 * n + s * 9.0, id = mod(floor(seg), n);
      float tri = abs(fract(seg) - 0.5) * 2.0;
      float tip = mix(0.62, 1.0, h1(id + s * 31.0));
      float e = 0.30 * tip / mix(0.30, tip, pow(tri, 0.55));
      e = mix(tip, 0.36, pow(tri, 0.62));
      float g = 0.35 + 0.65 * outq(t / 0.35), q = r / g;
      float hole = smoothstep(0.28, 0.95, t) * 1.05;
      a = bord(max(q - e, hole * e - q), px / g * 1.4);
      c = mix(c * vec3(0.82, 0.55, 0.45), c, bord(q - e * 0.88, px / g * 1.4));
      c = mix(c, vec3(1.0, 0.985, 0.9), bord(q - e * 0.62, px / g * 1.4));
    } else if (k == 3 || k == 4) {                   // onde de choc (face à l'œil ou au sol)
      float g = mix(0.2, 0.9, outq(t)), th = 0.10 * (1.0 - t) * (1.0 - t * 0.4);
      float cut = smoothstep(0.35, 1.0, t) * (0.6 + 0.6 * sin(ang * 5.0 + s * 30.0) * sin(ang * 3.0 + s * 11.0));
      th *= clamp(1.0 - cut, 0.0, 1.0);
      a = bord(abs(r - g) - th, px) * step(0.004, th);
      c = mix(c, vec3(1.0), 0.6 * bord(abs(r - g - th * 0.3) - th * 0.35, px));
    } else if (k == 5) {                             // entaille : grand croissant qui se trace puis s'efface
      float head = mix(-1.0, 1.35, outq(t / 0.3)), tail = mix(-1.0, 1.0, smoothstep(0.42, 1.0, t));
      float w = clamp(1.0 - p.x * p.x, 0.0, 1.0);
      float th = 0.62 * pow(w, 0.8) * smoothstep(0.0, 0.5, head - p.x) * smoothstep(0.0, 0.7, p.x - tail + 0.12);
      float mid = 0.75 * p.x * p.x - 0.32, d = abs(p.y - mid);
      a = bord(d - th, fw.y) * step(0.01, th);
      c = mix(c * vec3(0.42, 0.3, 0.45), c, bord(d - th * 0.8, fw.y));
      c = mix(c, vec3(1.0, 0.90, 0.86), bord(abs(p.y - mid + th * 0.12) - th * 0.36, fw.y));
    } else if (k == 6) {                             // goutte
      float w = p.y > 0.3 ? sqrt(max(0.0, 0.49 - pow(p.y - 0.3, 2.0))) : 0.7 * pow(max(0.0, (p.y + 1.0) / 1.3), 1.25);
      w *= 1.0 - smoothstep(0.75, 1.0, t);
      a = bord(abs(p.x) - w, fw.x);
      c = mix(c * vec3(0.45, 0.35, 0.45), c, bord(abs(p.x) - w * 0.72, fw.x));
      c = mix(c, vec3(1.0, 0.8, 0.78), bord(length(p - vec2(-0.2, 0.42)) - 0.17, px));
    } else if (k == 7) {                             // feuille qui voltige
      float fl = cos(s * 30.0 + t * 11.0);
      p.x /= max(0.18, abs(fl));
      float w = 0.52 * pow(max(0.0, 1.0 - p.y * p.y), 0.8) * (1.0 - 0.25 * p.y);
      a = bord(abs(p.x) - w, fw.x / max(0.18, abs(fl))) * (1.0 - smoothstep(0.8, 1.0, t));
      c *= p.x * fl > 0.0 ? 1.0 : 0.76;
      c = mix(c, c * 0.62, bord(abs(p.x) - 0.045, px * 2.0));
    } else if (k == 8) {                             // morsure : deux rangées de crocs qui claquent
      float open = t < 0.25 ? 0.42 * (1.0 - t * t * 16.0) : 0.0, up = step(0.0, p.y);
      float col = p.x * 1.55 + 0.5 * up, tri = abs(fract(col) - 0.5) * 2.0;   // 0 au milieu d'un croc, 1 entre deux
      float h = up > 0.5 ? 0.62 : 0.52, y = abs(p.y) - open + 0.34 * p.x * p.x * up;
      float w = 0.86 * clamp(y / h, 0.0, 1.0) * (1.0 - 0.25 * abs(p.x));      // pointe vers le milieu, large à la gencive
      float d = max((tri - w) * 0.32, max(y - h, -y));
      d = max(d, abs(p.x) - 0.95);
      a = bord(d - 0.06, px) * (1.0 - smoothstep(0.65, 1.0, t));
      c = mix(vec3(0.27, 0.02, 0.08), mix(c, c * vec3(0.93, 0.78, 0.70), bord(h * 0.72 - y, px)), bord(d, px));
    } else if (k == 9) {                             // petit éclat rond
      float w = 0.85 * (1.0 - t * t);
      a = bord(r - w, px);
      c = mix(c, vec3(1.0), bord(r - w * 0.55, px));
      add = 0.2;
    } else {                                         // filet de vitesse
      float w = (1.0 - p.y * p.y) * (1.0 - t);
      a = bord(abs(p.x) - w, fw.x);
      add = 0.1;
    }
    a *= vCol.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(c * a, a * (1.0 - add));
  }`;

/** Mélange commun : couleur déjà multipliée par l'opacité (opaque et lumineux dans le même appel). */
const blendOpts = {
  transparent: true, depthWrite: false, fog: false, toneMapped: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

function createParticles(scene, map, rand) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const gpu = new Float32Array(MAX * 16);
  const buf = new THREE.InstancedInterleavedBuffer(gpu, 16, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  ['iPos', 'iDir', 'iCol', 'iInf'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  geo.instanceCount = 0;
  const range = { start: 0, count: 0 };
  const mat = new THREE.ShaderMaterial({ ...blendOpts, vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 16;
  mesh.visible = false;
  scene.add(mesh);

  const P = new Float32Array(MAX * PAS);
  let n = 0;

  /** Réserve une particule ; renvoie sa place dans P. Si tout est pris, la plus ancienne laisse la sienne. */
  function add(forme, x, y, z, s0, s1, life, col, alpha = 1) {
    if (n >= MAX) { P.copyWithin(0, PAS, n * PAS); n--; }
    const o = n++ * PAS;
    P.fill(0, o, o + PAS);
    P[o + X] = x; P[o + Y] = y; P[o + Z] = z; P[o + S0] = s0; P[o + S1] = s1; P[o + LIFE] = life;
    P[o + R] = col[0]; P[o + G] = col[1]; P[o + B] = col[2]; P[o + A] = alpha;
    P[o + FORME] = forme; P[o + SEED] = rand(); P[o + ASP] = 1; P[o + ROT] = rand() * 6.283;
    P[o + SOLY] = forme === PUFF ? map.height(x, z) : -1e3;
    return o;
  }
  const vel = (o, vx, vy, vz, grav = 0, drag = 0) => {
    P[o + VX] = vx; P[o + VY] = vy; P[o + VZ] = vz; P[o + GRAV] = grav; P[o + DRAG] = drag;
  };

  function update(dt, cx, cz) {
    // avance, puis tasse le tableau en gardant l'ordre (sinon les bouffées clignotent entre elles)
    let w = 0;
    for (let i = 0; i < n; i++) {
      const o = i * PAS;
      const age = (P[o + AGE] += dt);
      if (age >= P[o + LIFE]) continue;
      if (age > 0) {
        const k = Math.exp(-P[o + DRAG] * dt);
        P[o + VX] *= k; P[o + VY] = P[o + VY] * k - P[o + GRAV] * dt; P[o + VZ] *= k;
        P[o + X] += P[o + VX] * dt; P[o + Y] += P[o + VY] * dt; P[o + Z] += P[o + VZ] * dt;
        P[o + ROT] += P[o + VROT] * dt;
        if (P[o + ORB]) {                       // tourne autour du soldat (feuilles et poussière du Tourbillon)
          const a = P[o + ORB] * dt, s = Math.sin(a), c = Math.cos(a), dx = P[o + X] - cx, dz = P[o + Z] - cz;
          P[o + X] = cx + dx * c + dz * s; P[o + Z] = cz - dx * s + dz * c;
        }
        if (P[o + Y] < P[o + SOLY] && P[o + FORME] !== PUFF) { P[o + Y] = P[o + SOLY]; P[o + AGE] = P[o + LIFE]; continue; }
      }
      if (w !== i) P.copyWithin(w * PAS, o, o + PAS);
      w++;
    }
    n = w;
    // recopie pour la carte graphique : la poussière d'abord, les éclats par-dessus
    let g = 0;
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < n; i++) {
        const o = i * PAS, forme = P[o + FORME];
        if (DEVANT[forme] !== layer || P[o + AGE] < 0) continue;
        const t = P[o + AGE] / P[o + LIFE], e = 1 - (1 - t) * (1 - t);
        gpu[g] = P[o + X]; gpu[g + 1] = P[o + Y]; gpu[g + 2] = P[o + Z];
        const size = (gpu[g + 3] = P[o + S0] + (P[o + S1] - P[o + S0]) * e);
        // une bouffée grossit posée sur le sol, elle ne s'enfonce pas dedans
        if (forme === PUFF) gpu[g + 1] = Math.max(gpu[g + 1], P[o + SOLY] + size * 0.74);
        const vx = P[o + VX], vy = P[o + VY], vz = P[o + VZ];
        if (forme === SOL) {
          const x = P[o + X], z = P[o + Z], q = 0.6;
          gpu[g + 4] = (map.height(x - q, z) - map.height(x + q, z)) / (2 * q);
          gpu[g + 5] = 1;
          gpu[g + 6] = (map.height(x, z - q) - map.height(x, z + q)) / (2 * q);
        } else { gpu[g + 4] = vx; gpu[g + 5] = vy; gpu[g + 6] = vz; }
        gpu[g + 7] = forme === SPARK || forme === DROP || forme === LINE
          ? P[o + VROT] * Math.hypot(vx, vy, vz) : P[o + ROT];   // étirement ∝ vitesse, sinon rotation
        gpu[g + 8] = P[o + R]; gpu[g + 9] = P[o + G]; gpu[g + 10] = P[o + B]; gpu[g + 11] = P[o + A];
        gpu[g + 12] = forme; gpu[g + 13] = t; gpu[g + 14] = P[o + SEED]; gpu[g + 15] = P[o + ASP];
        g += 16;
      }
    }
    geo.instanceCount = g / 16;
    mesh.visible = g > 0;
    if (g) { range.count = g; buf.updateRanges[0] = range; buf.needsUpdate = true; }
  }
  return { P, add, vel, update, mesh, get count() { return n; }, clear() { n = 0; }, dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); } };
}

// ───────────────────────── Traînée de l'épée ─────────────────────────

const SEGS = 30, MEMOIRE = 28, CASES = 9;
const DUREE_TRAINEE = 0.2;

function createTrail(scene) {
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

// ───────────────────────── Anneaux posés sur le sol ─────────────────────────

/** Couronne qui épouse le relief. Coordonnées locales en mètres dans l'attribut `aXZ`. */
function groundDisc(r0, r1, segs, rows) {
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
const GROUND_VERT = `attribute vec2 aXZ; varying vec2 vQ;
  void main() { vQ = aXZ; vec4 mv = viewMatrix * vec4(position, 1.0); mv.xyz *= 1.0 - 0.3 / max(1.0, length(mv.xyz)); gl_Position = projectionMatrix * mv; }`;

function createTargetRing(scene) {
  const disc = groundDisc(0.55, 1.45, 40, 2);
  const u = { uT: { value: 0 }, uReach: { value: 0 }, uPop: { value: 0 }, uA: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    ...blendOpts, side: THREE.DoubleSide, uniforms: u, vertexShader: GROUND_VERT,
    fragmentShader: `varying vec2 vQ; uniform float uT, uReach, uPop, uA;
      float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
      void main() {
        float r = length(vQ), px = fwidth(r) + 1e-5;
        float pop = uPop * uPop, R = 1.0 + 0.34 * pop;
        float an = atan(vQ.x, vQ.y) / 6.28318;
        // loin : fin, pâle, en pointillés. À portée : plein, épais, avec 4 crans qui tournent.
        float n = 14.0, dash = abs(fract(an * n) - 0.5) * 2.0;
        float gap = (dash - 0.56) / n * 3.14159;
        float th = mix(max(0.030, px * 1.6), max(0.085, px * 1.6), uReach) + 0.05 * pop;
        float d = abs(r - R) - th;
        float loin = bord(max(d, gap), px), plein = bord(d, px);
        float cran = abs(fract((an + uT * 0.05) * 4.0) - 0.5) / 4.0 * 6.28318 * r;
        float dent = max(cran - (r - 0.70) * 0.62, r - 0.95);
        float a = mix(loin * mix(0.78, 0.95, smoothstep(0.02, 0.05, px)), max(plein, bord(dent, px)), uReach);
        float ombre = mix(bord(max(d - 0.02, gap - 0.012), px) * 0.30, max(bord(d - 0.045, px), bord(dent - 0.04, px)) * 0.62, uReach);
        vec3 pale = vec3(0.98, 0.96, 0.88);
        vec3 vif = mix(vec3(1.0, 0.36, 0.16), vec3(1.0, 0.90, 0.62), bord(abs(r - R - 0.02) - th * 0.38, px));
        vec3 c = mix(mix(pale, vif, uReach), vec3(1.0), pop * 0.8);
        float fond = uReach * 0.10 * step(r, R) * smoothstep(0.55, 1.0, r);
        vec4 o = vec4(vec3(0.20, 0.05, 0.04) * ombre, ombre);
        o = o * (1.0 - fond) + vec4(vec3(1.0, 0.45, 0.2) * fond, fond);
        o = o * (1.0 - a) + vec4(c * a, a);
        gl_FragColor = o * uA;
      }`,
  });
  const mesh = new THREE.Mesh(disc.geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 11; mesh.visible = false;
  scene.add(mesh);
  return { mesh, u, disc, dispose() { scene.remove(mesh); disc.geo.dispose(); mat.dispose(); } };
}

function createWhirlGround(scene) {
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

function createWhirlwind(scene) {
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

// ───────────────────────── Bouclier : dôme à facettes ─────────────────────────

const DOME = { rayon: 1.2, hauteur: 0.92, etirement: 1.1 };

function createDome(scene) {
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
    uPop: { value: 1 }, uBreak: { value: 0 }, uA: { value: 1 }, uLife: { value: 1 }, uT: { value: 0 }, uGround: { value: 0 },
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
      uniform float uBreak, uA, uLife, uT, uGround; uniform vec4 uHits[3];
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
        a = mix(a, 0.62 + 0.38 * max(r, ligne), brise); c = mix(c, mix(vec3(0.36, 0.70, 1.0), vec3(0.93, 0.98, 1.0), max(ligne, step(0.6, r))), brise);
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

// ───────────────────────── Ombre ronde sous les personnages (qualité « économie ») ─────────────────────────

function createBlobs(scene, max) {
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

// ───────────────────────── Chiffres et barres de vie (HTML par-dessus le canvas) ─────────────────────────

export const FX_CSS = `
.fx-calque{position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict;user-select:none;-webkit-user-select:none}
.fx-n,.fx-b{position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity}
.fx-n{font:800 30px/1 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em;white-space:nowrap;color:#fff;
 text-shadow:2px 0 #1a1420,-2px 0 #1a1420,0 2px #1a1420,0 -2px #1a1420,1.5px 1.5px #1a1420,-1.5px 1.5px #1a1420,1.5px -1.5px #1a1420,-1.5px -1.5px #1a1420,0 4px 3px rgba(10,6,14,.45)}
.fx-n.fx-auto{color:#fffdf6}
.fx-n.fx-tourbillon{color:#ffc23c}
.fx-n.fx-entaille{color:#ff5468}
.fx-n.fx-saignement{color:#ff5b6e}
.fx-n.fx-morsure{color:#ff5a3c}
.fx-n.fx-absorbe{color:#a6e0ff}
.fx-n.fx-alerte{color:#ffd23c;font-size:44px}
.fx-b{width:46px;height:7px;margin:-3.5px 0 0 -23px;border-radius:4px;background:#1b1620;box-shadow:0 0 0 1.5px #1b1620,0 2px 4px rgba(8,6,12,.4);overflow:hidden}
.fx-b i{position:absolute;inset:0;transform-origin:0 50%;border-radius:3px}
.fx-b .fx-perte{background:#fff0c9}
.fx-b .fx-vie{background:linear-gradient(#ff8a66,#e8452f)}
.fx-b.fx-cible{width:60px;height:9px;margin:-4.5px 0 0 -30px;border-radius:5px;box-shadow:0 0 0 1.5px #1b1620,0 0 0 2.5px #ffe3b0,0 2px 5px rgba(8,6,12,.5)}
`;

const NB_CHIFFRES = 24, NB_BARRES = 8;
// taille affichée (1 = 30 px), durée, hauteur de montée en px
const STYLE = {
  auto: { s: 0.86, vie: 0.95, monte: 26 },
  tourbillon: { s: 0.80, vie: 0.8, monte: 24 },
  entaille: { s: 1, vie: 1.1, monte: 30 },
  saignement: { s: 0.85, vie: 0.9, monte: 22 },
  morsure: { s: 0.92, vie: 1, monte: -26 },          // négatif : il tombe (c'est toi qui perds des PV)
  absorbe: { s: 0.76, vie: 0.9, monte: -22 },
  alerte: { s: 1, vie: 0.95, monte: 6 },
};

function createOverlay(overlay) {
  if (!document.getElementById('fx-css')) {
    const st = document.createElement('style');
    st.id = 'fx-css'; st.textContent = FX_CSS;
    document.head.appendChild(st);
  }
  const root = document.createElement('div');
  root.className = 'fx-calque';
  root.setAttribute('aria-hidden', 'true');
  overlay.appendChild(root);
  const size = { w: 1, h: 1 };
  const measure = () => { size.w = overlay.clientWidth || innerWidth; size.h = overlay.clientHeight || innerHeight; };
  measure();
  const ro = globalThis.ResizeObserver ? new ResizeObserver(measure) : null;
  ro?.observe(overlay);

  const nums = [];
  for (let i = 0; i < NB_CHIFFRES; i++) {
    const el = document.createElement('b');
    el.className = 'fx-n';
    el.appendChild(document.createTextNode(''));
    root.appendChild(el);
    nums.push({ el, on: false, genre: '', x: 0, y: 0, z: 0, age: 0, side: 0, push: 0, goal: 0, big: 1, follow: 0, sx: 0, sy: 0, half: 12, h: 24, by: 0, up: 0, num: 0 });
  }
  const bars = [];
  for (let i = 0; i < NB_BARRES; i++) {
    const el = document.createElement('div');
    el.className = 'fx-b';
    el.innerHTML = '<i class="fx-perte"></i><i class="fx-vie"></i>';
    root.insertBefore(el, root.firstChild);
    bars.push({ el, perte: el.firstChild, vie: el.lastChild, id: 0, a: 0, ghost: 1, wait: 0, shown: -1, shownG: -1, cible: false, hide: true });
  }
  return { root, size, nums, bars, measure, dispose() { ro?.disconnect(); root.remove(); } };
}

// ───────────────────────── Assemblage ─────────────────────────

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * @param {THREE.Scene} scene
 * @param {{map: object, quality?: 'belle'|'economie', overlay?: HTMLElement}} o
 *   overlay : élément qui recouvre exactement le canvas (chiffres et barres). Sans lui, pas de chiffres.
 */
export function createFx(scene, { map, quality = 'belle', overlay = null } = {}) {
  let seed = 1234567;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rr = (a, b) => a + (b - a) * rand();

  const parts = createParticles(scene, map, rand);
  const { P, add, vel } = parts;
  const trail = createTrail(scene);
  const ring = createTargetRing(scene);
  const ground = createWhirlGround(scene);
  const wind = createWhirlwind(scene);
  const dome = createDome(scene);
  const blobs = createBlobs(scene, 20);
  const bolas = createBolas(scene, map);
  const ui = overlay ? createOverlay(overlay) : null;

  let eco = quality === 'economie';
  let time = 0;
  const tip = new THREE.Vector3(), base = new THREE.Vector3(), lastTip = new THREE.Vector3(), v3 = new THREE.Vector3();
  let hadTip = false, tipAng = 0, wake = false;
  let whirlA = 0, whirlOn = false, spin = 0, spinDir = 1, dustT = 0, leafT = 0;
  let shieldOn = false, shieldEnd = 0, shieldFade = 0, hitSlot = 0;
  let chargeOn = false, chargeT = 0;
  let ringId = null, ringA = 0, ringPop = 0, ringX = 0, ringZ = 0, ringS = 1;
  let stepT = 0;
  let numero = 0;
  const alerted = new Map();            // dernier « ! » de chaque loup
  const later = [];                     // petits retards (corps qui touche le sol) : [temps, genre, x, z]
  for (let i = 0; i < 6; i++) later.push({ t: -1, kind: '', x: 0, z: 0 });

  const count = (n) => (eco ? Math.max(1, Math.round(n * 0.6)) : n);
  const wolfOf = (state, id) => { for (const w of state.wolves) if (w.id === id) return w; return null; };

  // ── petites recettes ──
  function dust(x, y, z, n, force, size, col = C.terre, alpha = 0.9) {
    for (let i = 0; i < count(n); i++) {
      const a = (i / n) * 6.283 + rr(-0.4, 0.4), v = force * rr(0.6, 1.1);
      const o = add(PUFF, x + Math.sin(a) * 0.2, y + rr(0.05, 0.25), z + Math.cos(a) * 0.2, size * rr(0.35, 0.5), size * rr(0.8, 1.15), rr(0.45, 0.75), col, alpha);
      vel(o, Math.sin(a) * v, rr(0.3, 1) * force * 0.25, Math.cos(a) * v, -0.3, 4.5);
      P[o + VROT] = rr(-0.8, 0.8);
    }
  }
  function sparks(x, y, z, n, force, size, col, dx = 0, dz = 0) {
    for (let i = 0; i < count(n); i++) {
      const a = rr(0, 6.283), up = rr(-0.3, 1), h = Math.sqrt(Math.max(0, 1 - up * up * 0.8)), v = force * rr(0.55, 1.1);
      const o = add(SPARK, x, y, z, size * rr(0.7, 1.1), size * 0.5, rr(0.22, 0.4), col);
      vel(o, (Math.sin(a) * h + dx) * v, (up * 0.8 + 0.25) * v, (Math.cos(a) * h + dz) * v, 9, 3);
      P[o + VROT] = 0.8; P[o + ASP] = 2.2;                 // allongement selon la vitesse, longueur minimale
    }
  }
  function leaves(x, z, n, r, up, orb = 0) {
    for (let i = 0; i < count(n); i++) {
      const a = rr(0, 6.283), d = r * Math.sqrt(rr(0.15, 1)), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      const o = add(LEAF, px, map.height(px, pz) + 0.1, pz, rr(0.09, 0.15), rr(0.09, 0.14), rr(0.9, 1.5), FEUILLES[(rand() * 4) | 0]);
      vel(o, Math.sin(a) * 0.5, up * rr(0.6, 1.2), Math.cos(a) * 0.5, 1.6, 0.7);
      P[o + VROT] = rr(-5, 5); P[o + ORB] = orb * rr(0.6, 1.1);
    }
  }
  function drops(x, y, z, n, v = 1.5) {
    for (let i = 0; i < count(n); i++) {
      const a = rr(0, 6.283), h = rr(0.3, 1) * v;
      const o = add(DROP, x + Math.sin(a) * 0.22, y + rr(-0.1, 0.12), z + Math.cos(a) * 0.22, rr(0.055, 0.085), 0.06, 0.9, C.sang);
      vel(o, Math.sin(a) * h, rr(0.6, 1.7) * v * 0.7, Math.cos(a) * h, 9.5, 0.3);
      P[o + VROT] = 0.35; P[o + ASP] = 1.35; P[o + SOLY] = map.height(x, z) + 0.03;
    }
  }

  // ── chiffres ──
  function number(genre, text, x, y, z, { side = 0, big = 1, follow = 0 } = {}) {
    if (!ui) return;
    let n = null, oldest = ui.nums[0];
    for (const c of ui.nums) {
      if (!c.on) { n = c; break; }
      if (c.age > oldest.age) oldest = c;
    }
    n = n || oldest;
    const st = STYLE[genre], h = 27 * st.s * big, half = text.length * 9 * st.s * big;
    n.on = false;
    // les chiffres déjà là s'écartent d'un cran (vers le haut, ou vers le bas pour ceux du soldat) : ils ne se recouvrent pas
    const seen = camM && genre !== 'alerte' && toScreen(x, y, z) > 0;
    const px = seen ? v3.x + side : 0, py = seen ? v3.y - 14 : 0;
    for (const c of ui.nums) {
      if (c.on && c.genre === 'alerte' && c.follow === follow && genre !== 'alerte') c.age = Math.max(c.age, STYLE.alerte.vie * 0.88);
    }
    Object.assign(n, { on: true, genre, x, y, z, side, big, follow, age: 0, push: 0, goal: 0, half, h, sx: px, sy: py, by: py, up: y - map.height(x, z), num: ++numero });
    if (seen) spread(Math.sign(st.monte));
    n.el.firstChild.data = text;
    n.el.className = `fx-n fx-${genre}`;
  }
  /** Espace les chiffres qui se suivent : chaque ancien doit finir un cran plus loin que les plus récents. */
  function spread(dir) {
    for (let pass = 0; pass < 4; pass++) {
      for (const a of ui.nums) {
        if (!a.on || a.genre === 'alerte' || Math.sign(STYLE[a.genre].monte) !== dir) continue;
        for (const b of ui.nums) {
          if (!b.on || b.num >= a.num || b.genre === 'alerte' || Math.sign(STYLE[b.genre].monte) !== dir) continue;
          if (Math.abs(a.sx - b.sx) > a.half + b.half) continue;
          const gap = restOf(b) - restOf(a) + (a.by - b.by) * dir, need = (a.h + b.h) * 0.5;
          if (gap < need && gap > -need * 1.5) b.goal += need - gap;
        }
      }
    }
  }
  const restOf = (c) => Math.abs(STYLE[c.genre].monte) + c.goal;
  const riseOf = (c) => { const t = Math.min(1, c.age / STYLE[c.genre].vie); return STYLE[c.genre].monte * (1 - (1 - t) * (1 - t)); };

  const HX = { dx: 0, dz: 1 };
  /** Direction du loup vers le soldat. */
  function toHero(state, w) {
    const h = state.hero, dx = h.x - w.x, dz = h.z - w.z, d = Math.hypot(dx, dz) || 1;
    HX.dx = dx / d; HX.dz = dz / d;
    return d;
  }

  /** Côté libre du soldat à l'écran : à l'opposé du loup qui mord (décalage en px). */
  const freeSide = () => (camM && HX.dx * camM.elements[0] + HX.dz * camM.elements[8] < 0 ? -46 : 46);

  function onHit(e, state, refs) {
    if (e.target === 'hero') {
      const h = state.hero, w = wolfOf(state, e.fromId), y = map.height(h.x, h.z);
      let dx = 0, dz = 1;
      if (w) { toHero(state, w); dx = -HX.dx; dz = -HX.dz; }
      const x = h.x + dx * 0.38, z = h.z + dz * 0.38;
      add(STAR, x, y + 0.9, z, 0.52, 0.56, 0.32, C.rouge);
      const o = add(BITE, x, y + 0.9, z, 0.36, 0.31, 0.36, C.creme); P[o + ROT] = rr(-0.25, 0.25);
      sparks(x, y + 0.95, z, 4, 3.5, 0.06, C.rouge);
      number('morsure', `−${e.amount}`, h.x, y + 1.35, h.z, { side: freeSide(), follow: -1 });
      return;
    }
    const w = wolfOf(state, e.target), size = w?.size || 1, y = map.height(e.x, e.z);
    const d = w ? toHero(state, w) : 1, k = Math.min(0.6 * size, d * 0.5);
    const cx = e.x + HX.dx * k, cz = e.z + HX.dz * k, cy = y + 0.72 * size;
    const top = y + 1.42 * size;
    if (e.source === 'saignement') {
      drops(e.x + HX.dx * 0.25, y + 0.7 * size, e.z + HX.dz * 0.25, 5, 1.2);
      number('saignement', String(e.amount), e.x, top - 0.2, e.z, { side: 50, follow: e.target });
    } else if (e.source === 'entaille') {
      const o = add(SLASH, e.x + HX.dx * k * 0.6, cy + 0.05, e.z + HX.dz * k * 0.6, 0.84, 0.94, 0.42, C.sang);
      P[o + ROT] = -0.62 + rr(-0.12, 0.12); P[o + ASP] = 0.34;
      add(STAR, cx, cy, cz, 0.5, 0.55, 0.26, C.rose);
      sparks(cx, cy, cz, 5, 5, 0.06, C.rose, -HX.dx * 0.5, -HX.dz * 0.5);
      drops(cx, cy, cz, 7, 2.2);
      number('entaille', String(e.amount), e.x, top, e.z, { follow: e.target });
    } else {
      const whirl = e.source === 'tourbillon', s = e.kill ? 0.95 : whirl ? 0.52 : 0.62;
      add(STAR, cx, cy, cz, s, s * 1.08, e.kill ? 0.38 : 0.26, whirl ? C.or : C.ambre);
      sparks(cx, cy, cz, whirl ? 4 : 6, e.kill ? 7 : 5, 0.06, C.or, -HX.dx * 0.5, -HX.dz * 0.5);
      number(whirl ? 'tourbillon' : 'auto', String(e.amount), e.x, top, e.z, { big: e.kill ? 1.16 : 1, follow: e.target });
    }
    if (e.kill) {
      add(RING, e.x, cy + 0.1, e.z, 1.1, 1.35, 0.4, C.creme, 0.95);
      sparks(e.x, cy, e.z, 8, 7.5, 0.075, C.creme);
    }
  }

  function delay(t, kind, x, z) {
    const s = later.find((l) => l.t < 0) || later[0];
    s.t = t; s.kind = kind; s.x = x; s.z = z;
  }
  function runLater(dt) {
    for (const l of later) {
      if (l.t < 0) continue;
      l.t -= dt;
      if (l.t > 0) continue;
      l.t = -1;
      const y = map.height(l.x, l.z);
      if (l.kind === 'chute') dust(l.x, y, l.z, 8, 2.2, 0.42, C.fumee);
      else { dust(l.x, y + 0.2, l.z, 7, 1.2, 0.5, C.fumee); motes(l.x, y, l.z, 7, C.creme); }
    }
  }
  function motes(x, y, z, n, col) {
    for (let i = 0; i < count(n); i++) {
      const a = rr(0, 6.283), d = rr(0.1, 0.7);
      const o = add(MOTE, x + Math.sin(a) * d, y + rr(0.1, 0.8), z + Math.cos(a) * d, rr(0.035, 0.06), 0.03, rr(0.7, 1.3), col);
      vel(o, 0, rr(0.8, 1.9), 0, 0, 0.8); P[o + ORB] = rr(-0.8, 0.8) * 0;
    }
  }

  /** À appeler pour chaque événement renvoyé par update() du jeu. */
  function onEvent(e, state, refs) {
    const h = state.hero;
    switch (e.type) {
      case 'hit': onHit(e, state, refs); break;
      case 'absorb': {
        const w = wolfOf(state, e.fromId), y = map.height(h.x, h.z);
        if (w) toHero(state, w); else { HX.dx = 0; HX.dz = -1; }
        const s = dome.u.uHits.value[hitSlot = (hitSlot + 1) % 3];
        v3.set(-HX.dx, 0.05, -HX.dz).normalize();
        s.set(v3.x, v3.y, v3.z, 0);
        const r = DOME.rayon * 0.98, x = h.x - HX.dx * r, z = h.z - HX.dz * r;
        add(STAR, x, y + 0.95, z, 0.42, 0.5, 0.26, C.bleu);
        sparks(x, y + 0.95, z, 6, 4, 0.055, C.glace, -HX.dx * 0.7, -HX.dz * 0.7);
        number('absorbe', String(e.amount), h.x, y + 1.35, h.z, { side: freeSide(), follow: -1 });
        break;
      }
      case 'shield_start': {
        const y = map.height(h.x, h.z);
        dome.u.uPop.value = 0; dome.u.uBreak.value = 0; shieldEnd = 0; shieldFade = 0;
        for (const s of dome.u.uHits.value) s.w = 9;
        const o = add(SOL, h.x, y + 0.06, h.z, 2, 2.3, 0.45, C.glace); P[o + ASP] = 1;
        motes(h.x, y, h.z, 8, C.glace);
        break;
      }
      case 'shield_end':
        if (e.reason === 'brise') {
          const y = map.height(h.x, h.z);
          shieldEnd = 2; dome.u.uBreak.value = 0.0001;
          add(RING, h.x, y + 0.95, h.z, 1.7, 2.1, 0.4, C.glace, 0.9);
          sparks(h.x, y + 1, h.z, 9, 6.5, 0.06, C.glace);
        } else { shieldEnd = 1; motes(h.x, map.height(h.x, h.z), h.z, 6, C.glace); }
        shieldFade = 0;
        break;
      case 'slow_start': {
        const w = wolfOf(state, e.targetId), y = map.height(e.x, e.z);
        add(SOL, e.x, y + 0.06, e.z, 1.1, 1.3, 0.36, C.creme, 0.8);
        dust(e.x, y, e.z, 6, 2, 0.32);
        sparks(e.x, y + 0.35, e.z, 5, 3.5, 0.05, C.creme);
        if (w && !e.refreshed) number('alerte', 'Ralenti', e.x, y + 1.6 * w.size, e.z, { follow: e.targetId, big: 0.62 });
        break;
      }
      case 'whirl_start':
        spin = refs?.hero && hadTip ? tipAng : h.yaw;
        dust(h.x, map.height(h.x, h.z), h.z, 9, 4.2, 0.4);
        leaves(h.x, h.z, 8, 2.2, 3, spinDir * 3.2);
        break;
      case 'whirl_tick': {
        ground.u.uPulse.value = 0;
        const R0 = SORTS.tourbillon.rayon;
        for (let i = 0; i < count(5); i++) {
          const a = rr(0, 6.283), x = h.x + Math.sin(a) * R0 * 0.93, z = h.z + Math.cos(a) * R0 * 0.93;
          const o = add(PUFF, x, map.height(x, z) + 0.1, z, 0.12, rr(0.26, 0.4), rr(0.4, 0.6), C.terre, 0.85);
          vel(o, Math.sin(a) * 1.4, 0.7, Math.cos(a) * 1.4, 0, 3); P[o + ORB] = spinDir * 1.6;
        }
        leaves(h.x, h.z, 3, 2.8, 2.6, spinDir * 2.8);
        break;
      }
      case 'whirl_end': dust(h.x, map.height(h.x, h.z), h.z, 7, 3.4, 0.34); break;
      case 'charge_start': {
        const y = map.height(e.x, e.z), w = wolfOf(state, e.targetId);
        if (w) toHero(state, w);
        dust(e.x, y, e.z, 9, 2.6, 0.52);
        for (let i = 0; i < count(6); i++) {          // la terre part vers l'arrière
          const o = add(PUFF, e.x, y + 0.15, e.z, 0.14, rr(0.3, 0.5), rr(0.4, 0.65), C.terre, 0.95);
          vel(o, HX.dx * rr(3, 7) + rr(-1.6, 1.6), rr(0.6, 2), HX.dz * rr(3, 7) + rr(-1.6, 1.6), 1, 4.5);
        }
        add(SOL, e.x, y + 0.06, e.z, 1.5, 1.9, 0.38, C.creme, 0.85);
        chargeT = 0;
        break;
      }
      case 'charge_end': {
        const y = map.height(e.x, e.z), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
        const x = e.x + fx * 0.8, z = e.z + fz * 0.8;
        add(SOL, x, y + 0.06, z, 2.3, 2.9, 0.5, C.creme);
        dust(x, y, z, 11, 4.6, 0.5);
        if (e.reached) { add(STAR, x, y + 0.8, z, 0.85, 0.95, 0.3, C.ambre); sparks(x, y + 0.7, z, 9, 7, 0.07, C.creme, fx * 0.5, fz * 0.5); }
        leaves(x, z, 6, 1.3, 2.8);
        break;
      }
      case 'aggro':
        if (time - (alerted.get(e.id) ?? -9) < 3) break;     // une seule fois par alerte
        alerted.set(e.id, time);
        number('alerte', '!', e.x, map.height(e.x, e.z) + 1.75, e.z, { follow: e.id });
        break;
      case 'target': if (e.id != null) ringPop = 1; break;
      case 'wolf_death': delay(0.42, 'chute', e.x, e.z); delay(LOUP.cadavre - 0.5, 'fin', e.x, e.z); break;
      case 'wolf_respawn': {
        const w = wolfOf(state, e.id);
        if (w) { dust(w.x, map.height(w.x, w.z), w.z, 9, 2, 0.5, C.fumee); leaves(w.x, w.z, 6, 0.8, 2.6); }
        break;
      }
      case 'hero_death': delay(0.55, 'chute', e.x, e.z); break;
      case 'hero_revive': {
        const y = map.height(e.x, e.z);
        trail.clear(); hadTip = false;
        add(SOL, e.x, y + 0.06, e.z, 2, 2.4, 0.7, C.or);
        motes(e.x, y, e.z, 16, C.or); dust(e.x, y, e.z, 7, 2, 0.4, C.fumee);
        break;
      }
      default:
    }
  }

  // ── mises à jour ──
  function updateSword(dt, state, refs) {
    const h = state.hero, hero = refs?.hero;
    if (!hero?.swordTip) return;
    hero.swordTip(tip); hero.swordBase(base);
    const speed = hadTip ? Math.hypot(tip.x - lastTip.x - h.vx * dt, tip.y - lastTip.y, tip.z - lastTip.z - h.vz * dt) / dt : 0;
    let force = 0, teinte = 0;
    if (h.blow && h.alive) {
      const b = h.blow, k = b.t - b.hitAt;
      teinte = b.kind === 'entaille' ? 1 : 0;
      force = smooth(5, 15, speed) * smooth(-0.10, -0.06, k) * (1 - smooth(0.10, 0.17, k)); // ni l'armement, ni le retour
      if (teinte) force = Math.min(1, force * 1.2);
    } else if (h.whirl) force = 0.9 * smooth(3, 8, speed);
    if (h.charge) {                                        // sillage entre les deux épaules
      const c = h.charge, x = h.x - c.dx * 0.45, z = h.z - c.dz * 0.45, y = map.height(x, z) + 0.45;
      if (!wake) { trail.clear(); wake = true; }
      trail.update(dt, v3.set(x - c.dz * 0.55, y, z + c.dx * 0.55), lastTip.set(x + c.dz * 0.55, y, z - c.dx * 0.55), 1, 2);
    } else {
      if (wake) { trail.clear(); wake = false; }
      trail.update(dt, base, tip, force, teinte);
    }
    // sens et angle de rotation de la lame, pour caler les lames de vent dessus
    const a = Math.atan2(tip.x - h.x, tip.z - h.z);
    if (h.whirl && hadTip) {
      let da = a - tipAng;
      da -= Math.round(da / 6.28318) * 6.28318;
      if (Math.abs(da) > 0.02 && Math.abs(da) < 2.4) {
        spinDir = Math.sign(da);
        let err = a - spin; err -= Math.round(err / 6.28318) * 6.28318;
        spin += da + err * 0.35;
      } else spin += spinDir * 13 * dt;
    } else spin += spinDir * 9 * dt;
    tipAng = a; lastTip.copy(tip); hadTip = true;
  }

  function updateWhirl(dt, state, camera) {
    const h = state.hero, on = !!h.whirl;
    if (on && !whirlOn) whirlA = 0;
    whirlOn = on;
    whirlA = on ? Math.min(1, whirlA + dt * 6) : Math.max(0, whirlA - dt * 3.2);
    const show = whirlA > 0;
    ground.mesh.visible = wind.mesh.visible = show;
    if (!show) return;
    const R0 = SORTS.tourbillon.rayon, y = map.height(h.x, h.z), grow = on ? 0.55 + 0.45 * (1 - (1 - whirlA) ** 3) : 1 + 0.12 * (1 - whirlA);
    const g = ground.u, w = wind.u;
    g.uPulse.value = Math.min(1, g.uPulse.value + dt / 0.38);
    g.uAng.value = w.uAng.value = spin;
    g.uDir.value = w.uDir.value = spinDir;
    g.uA.value = whirlA; g.uGrow.value = Math.min(1.1, grow);
    ground.disc.place(map, h.x, h.z, R0, 0.05);
    w.uC.value.set(h.x, y, h.z); w.uA.value = whirlA; w.uGrow.value = grow; w.uT.value = time;
    w.uEyeA.value = Math.atan2(camera.position.x - h.x, camera.position.z - h.z);
    if (!on) return;
    dustT += dt; leafT += dt;
    const every = eco ? 0.09 : 0.055;
    while (dustT > every) {
      dustT -= every;
      const a = spin + rr(-0.5, 0.5) + (rand() < 0.5 ? Math.PI : 0), r = R0 * rr(0.72, 0.98);
      const x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r;
      const o = add(PUFF, x, map.height(x, z) + 0.08, z, rr(0.06, 0.1), rr(0.18, 0.34), rr(0.35, 0.6), rand() < 0.7 ? C.terre : C.fumee, 0.85);
      vel(o, 0, rr(0.4, 1.3), 0, 0, 1.5); P[o + ORB] = spinDir * rr(2, 3.6);
    }
    while (leafT > 0.12) { leafT -= 0.12; leaves(h.x, h.z, 1, R0 * 0.95, 2.4, spinDir * 3.4); }
  }

  function updateShield(dt, state) {
    const h = state.hero, u = dome.u, s = h.shield;
    if (s) {
      if (!shieldOn && u.uPop.value >= 1) u.uPop.value = 0;
      shieldOn = true; shieldEnd = 0;
      u.uPop.value = Math.min(1, u.uPop.value + dt / 0.34);
      u.uBreak.value = 0;
      u.uLife.value += (s.amount / s.max - u.uLife.value) * (1 - Math.exp(-10 * dt));
      // il clignote de plus en plus vite pendant les 1,5 dernières secondes
      const k = 1.5 - s.t;
      u.uA.value = k > 0 ? 0.62 + 0.38 * Math.cos(k * (9 + k * 5)) : 1;
    } else if (shieldOn) {
      shieldFade += dt;
      if (shieldEnd === 2) {
        u.uBreak.value = Math.min(1, shieldFade / 0.65);
        u.uA.value = 1 - smooth(0.6, 1, u.uBreak.value);
        if (shieldFade >= 0.65) shieldOn = false;
      } else {
        u.uA.value = Math.max(0, 1 - shieldFade / 0.45);
        u.uPop.value = Math.max(0.35, 1 - shieldFade * 0.9);
        if (shieldFade >= 0.45) shieldOn = false;
      }
      if (!shieldOn) { u.uPop.value = 1; u.uLife.value = 1; shieldEnd = 0; }
    }
    dome.mesh.visible = shieldOn;
    if (!shieldOn) return;
    const y = map.height(h.x, h.z);
    u.uC.value.set(h.x, y + DOME.hauteur, h.z); u.uGround.value = y; u.uT.value = time;
    for (const q of u.uHits.value) if (q.w < 1.01) q.w += dt / 0.55;
  }

  function updateCharge(dt, state) {
    const h = state.hero, c = h.charge;
    chargeOn = !!c;
    if (!c) return;
    chargeT += dt;
    const y = map.height(h.x, h.z), V = SORTS.charge.vitesse;
    const every = eco ? 0.05 : 0.032;
    while (chargeT > every) {
      chargeT -= every;
      // le vent file de chaque côté, au ras du sol : jamais devant le visage ni sur le loup
      const side = (rand() < 0.5 ? -1 : 1) * rr(0.7, 1.3), hgt = rr(0.1, 0.9), back = rr(0, 0.5);
      const x = h.x - c.dx * back + c.dz * side, z = h.z - c.dz * back - c.dx * side;
      const o = add(LINE, x, y + hgt, z, 0.03, 0.016, rr(0.18, 0.28), C.creme, 0.5);
      vel(o, c.dx * V * 0.25, 0, c.dz * V * 0.25); P[o + VROT] = rr(5, 8); P[o + ASP] = 7;
      for (let i = 0; i < (rand() < 0.24 ? 2 : 1); i++) {
        const p = add(PUFF, h.x - c.dx * 0.3 + rr(-0.25, 0.25), y + 0.12, h.z - c.dz * 0.3 + rr(-0.25, 0.25), 0.12, rr(0.28, 0.46), rr(0.35, 0.6), C.terre, 0.92);
        vel(p, -c.dx * 1.5 + rr(-1, 1), rr(0.4, 1.4), -c.dz * 1.5 + rr(-1, 1), 0, 3.5);
      }
    }
  }

  function updateRing(dt, state) {
    const h = state.hero, t = h.targetId == null ? null : wolfOf(state, h.targetId), alive = t && t.mode !== 'dead' && h.alive;
    const u = ring.u;
    if (alive) {
      if (ringId !== t.id) { ringId = t.id; ringPop = 1; ringA = 0; u.uReach.value = 0; }
      ringX = t.x; ringZ = t.z; ringS = 0.98 * (t.size || 1);
      const reach = Math.hypot(t.x - h.x, t.z - h.z) <= SOLDAT.portee ? 1 : 0;
      if (reach && u.uReach.value === 0) ringPop = Math.max(ringPop, 0.6);
      u.uReach.value = reach ? Math.min(1, u.uReach.value + dt * 8) : Math.max(0, u.uReach.value - dt * 6);
      ringA = Math.min(1, ringA + dt * 9);
    } else { ringId = null; ringA = Math.max(0, ringA - dt * 7); }
    ringPop = Math.max(0, ringPop - dt * 3.6);
    ring.mesh.visible = ringA > 0;
    if (!ring.mesh.visible) return;
    u.uPop.value = ringPop; u.uA.value = ringA; u.uT.value = time;
    ring.disc.place(map, ringX, ringZ, ringS, 0.06);
  }

  function updateBlobs(state) {
    if (!eco) { blobs.mesh.visible = false; return; }
    const h = state.hero;
    blobs.begin();
    blobs.put(map, h.x, h.z, h.yaw, 0.55, 0.55);
    for (const w of state.wolves) {
      if (Math.hypot(w.x - h.x, w.z - h.z) > 34) continue;
      const s = w.size * (w.mode === 'dead' ? Math.max(0, 1 - Math.max(0, w.deadT - LOUP.cadavre + 1)) : 1);
      if (s > 0.02) blobs.put(map, w.x, w.z, w.yaw, 0.45 * s, 0.95 * s);
    }
    blobs.end();
  }

  let camM = null, camP = null;
  /** Point du monde → pixels ; renvoie la profondeur (négative = derrière l'œil). */
  function toScreen(x, y, z) {
    v3.set(x, y, z).applyMatrix4(camM);
    const depth = -v3.z;
    if (depth < 0.3) return -1;
    v3.applyMatrix4(camP);
    v3.x = (v3.x * 0.5 + 0.5) * ui.size.w; v3.y = (0.5 - v3.y * 0.5) * ui.size.h;
    return depth;
  }

  function updateNumbers(dt, state) {
    for (const n of ui.nums) {
      if (!n.on) continue;
      n.age += dt;
      const st = STYLE[n.genre], t = n.age / st.vie;
      if (t >= 1) { n.on = false; n.el.style.opacity = '0'; continue; }
      if (n.follow) {
        const w = n.follow === -1 ? state.hero : wolfOf(state, n.follow);   // -1 : le soldat
        if (w && (w.mode !== 'dead')) { n.x = w.x; n.z = w.z; n.y = map.height(w.x, w.z) + n.up; }
      }
      n.push += (n.goal - n.push) * (1 - Math.exp(-22 * dt));
      const depth = toScreen(n.x, n.y, n.z);
      if (depth < 0) { n.el.style.opacity = '0'; continue; }
      // il claque (petit → grand → normal), monte, puis s'efface
      const pop = n.age < 0.07 ? 0.45 + 0.75 * (n.age / 0.07) : 1.2 - 0.2 * smooth(0.07, 0.2, n.age);
      const s = (st.s * n.big * pop) / 1.2;
      const dir = st.monte < 0 ? -1 : 1, x = v3.x + n.side;
      let y = v3.y - riseOf(n) - n.push * dir - 14;
      n.sx = x; n.sy = y; n.by = v3.y - 14;
      if (n.genre === 'alerte') y += Math.sin(Math.min(1, n.age / 0.3) * Math.PI) * -10;
      n.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${s.toFixed(3)})`;
      n.el.style.opacity = (1 - smooth(0.68, 1, t)).toFixed(2);
    }
  }

  function updateBars(dt, state) {
    const h = state.hero;
    for (const w of state.wolves) {
      const fight = w.mode === 'chase' || w.mode === 'alert';
      const want = w.mode !== 'dead' && (fight || w.hp < w.maxHp - 0.5) && Math.hypot(w.x - h.x, w.z - h.z) < 26;
      let bar = null, free = null;
      for (const b of ui.bars) { if (b.id === w.id) { bar = b; break; } if (!b.id && !free) free = b; }
      if (!bar) {
        if (!want || !free) continue;
        bar = free; bar.id = w.id; bar.a = 0; bar.ghost = w.hp / w.maxHp;
      }
      bar.a = want ? Math.min(1, bar.a + dt * 7) : Math.max(0, bar.a - dt * 4);
      const k = w.hp / w.maxHp;
      if (bar.ghost > k + 0.001) { if (w.hurtT > 0.28) bar.ghost = Math.max(k, bar.ghost - dt * 0.9); } else bar.ghost = k;
      if (bar.a <= 0) { bar.id = 0; }
      const depth = bar.a > 0 ? toScreen(w.x, map.height(w.x, w.z) + 1.28 * w.size, w.z) : -1;
      if (depth < 0 || v3.x < -60 || v3.x > ui.size.w + 60 || v3.y < -20 || v3.y > ui.size.h + 20) {
        if (!bar.hide) { bar.hide = true; bar.el.style.opacity = '0'; }
        continue;
      }
      bar.hide = false;
      const cible = h.targetId === w.id;
      if (cible !== bar.cible) { bar.cible = cible; bar.el.className = cible ? 'fx-b fx-cible' : 'fx-b'; }
      const s = Math.max(0.62, Math.min(1.05, 10.5 / depth));
      bar.el.style.transform = `translate3d(${v3.x.toFixed(1)}px,${(v3.y - 4).toFixed(1)}px,0) scale(${s.toFixed(3)})`;
      bar.el.style.opacity = bar.a.toFixed(2);
      if (Math.abs(k - bar.shown) > 0.002) { bar.shown = k; bar.vie.style.transform = `scaleX(${k.toFixed(3)})`; }
      if (Math.abs(bar.ghost - bar.shownG) > 0.004) { bar.shownG = bar.ghost; bar.perte.style.transform = `scaleX(${bar.ghost.toFixed(3)})`; }
    }
  }

  return {
    onEvent,
    /**
     * Une fois par image, APRÈS refs.hero.update, les loups et la caméra (matrices à jour), avant le rendu.
     * refs = { hero, wolf(id) }
     */
    update(dt, state, refs, camera) {
      dt = Math.min(0.1, Math.max(1e-4, dt));
      time += dt;
      runLater(dt);
      updateSword(dt, state, refs);
      updateWhirl(dt, state, camera);
      updateShield(dt, state);
      updateCharge(dt, state);
      updateRing(dt, state);
      bolas.update(dt, state);
      updateBlobs(state);
      parts.update(dt, state.hero.x, state.hero.z);
      if (ui) {
        camM = camera.matrixWorldInverse; camP = camera.projectionMatrix;
        updateNumbers(dt, state);
        updateBars(dt, state);
      }
    },
    setQuality(q) { eco = q === 'economie'; },
    /** Nouvelle partie : plus rien à l'écran. */
    clear() {
      parts.clear(); trail.clear(); bolas.clear(); hadTip = wake = false;
      whirlA = 0; shieldOn = false; ringId = null; ringA = 0;
      alerted.clear();
      for (const l of later) l.t = -1;
      if (ui) {
        for (const n of ui.nums) { n.on = false; n.el.style.opacity = '0'; }
        for (const b of ui.bars) { b.id = 0; b.a = 0; b.hide = true; b.el.style.opacity = '0'; }
      }
    },
    /** À appeler si l'élément `overlay` change de taille sans que le navigateur le signale. */
    resize() { ui?.measure(); },
    dispose() {
      for (const o of [parts, trail, ring, ground, wind, dome, blobs, bolas]) o.dispose();
      ui?.dispose();
    },
    /** Pour les démos et les mesures. */
    debug: { parts, trail, ring, ground, wind, dome, blobs, ui },
  };
}
