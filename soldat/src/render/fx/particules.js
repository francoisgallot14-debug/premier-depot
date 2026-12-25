// Les petites formes dessinées face à l'œil : bouffées, étincelles, étoiles, flammes, éclats de glace…
// Deux façons de s'en servir, un seul appel de dessin :
//   add(FORME…) puis vel(…) : une particule qui vit sa vie ;
//   sprite(FORME…)          : une forme pour cette image seulement (un projectile, une flamme sur un monstre), à redonner à chaque image.
import * as THREE from 'three';
import { blendOpts, GLSL, lotInstances } from './commun.js';

export const PUFF = 0, SPARK = 1, STAR = 2, RING = 3, SOL = 4, SLASH = 5, DROP = 6, LEAF = 7, BITE = 8, MOTE = 9, LINE = 10,
  FLAMME = 11, CRISTAL = 12, FLOCON = 13, TRAIT = 14, COMETE = 15, POINTE = 16, BULLE = 17, ETOILE = 18, ECLAT = 19, MARQUE = 20, CRANE = 21, CROIX = 22;
const DEVANT = [0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]; // 1 = dessiné par-dessus la poussière
const MAX = 300, MAX_SPRITES = 170;
// champs d'une particule dans le grand tableau
export const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, S0 = 6, S1 = 7, ROT = 8, VROT = 9, LIFE = 10, AGE = 11,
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
    if (k == 14) {                                  // ruban tendu entre deux points (iDir : du milieu à la tête, en mètres)
      vec3 v = mat3(viewMatrix) * iDir.xyz, p = c.xyz + v * vP.y;
      vec3 cote = normalize(cross(v, p) + vec3(1e-5, 0.0, 0.0));
      float mince = max(size, 0.0011 * -p.z);      // jamais moins d'un pixel ou deux
      p += cote * vP.x * mince; p *= 1.0 - 0.10 / max(1.0, length(p));
      gl_Position = projectionMatrix * vec4(p, 1.0);
      return;
    }
    // un peu rapproché de l'œil (même place à l'écran) : ne disparaît pas dans le corps du loup ou dans l'herbe
    float bias = k == 0 || k == 7 || k == 10 || k == 15 || k == 16 ? 0.25 : k == 3 ? 1.4 : 0.75;
    float pull = max(0.3, 1.0 - bias / length(c.xyz));
    c.xyz *= pull; size *= pull;
    vec2 q = vP;
    if (k == 1 || k == 6 || k == 10 || k == 15 || k == 16) {   // allongé dans le sens du mouvement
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
  ${GLSL}
  float outq(float t) { t = 1.0 - clamp(t, 0.0, 1.0); return 1.0 - t * t * t; }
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
    } else if (k == 10) {                            // filet de vitesse
      float w = (1.0 - p.y * p.y) * (1.0 - t);
      a = bord(abs(p.x) - w, fw.x);
      add = 0.1;
    } else if (k == 11) {                            // langue de feu : trois tons, la base se défait en dernier
      float y = (p.y + 1.0) * 0.5, x = p.x + sin(y * 5.0 + s * 40.0 - t * 7.0) * 0.20 * y;
      float w = 0.80 * pow(max(0.0, 1.0 - y), 0.62) * smoothstep(-0.06, 0.20, y);
      float d = abs(x) - w, vide = smoothstep(0.45, 1.0, t) * 1.5 - 0.1;
      d = max(d, vide - length(vec2(p.x * 1.2, y * 1.6)));
      a = bord(d, px);
      c = mix(c * vec3(0.80, 0.38, 0.30), c, bord(d + 0.10, px));
      c = mix(c, vec3(1.0, 0.80, 0.26), bord(max(abs(x) - w * 0.55, y - 0.62) , px));
      c = mix(c, vec3(1.0, 0.97, 0.78), bord(max(abs(x) - w * 0.28, y - 0.38), px));
    } else if (k == 12 || k == 16) {                 // éclat de glace : losange taillé, une face claire, une face sombre
      float d = max(abs(p.x) * 1.75 + abs(p.y - 0.12) - 0.86, abs(p.x) - 0.40);
      a = bord(d, px) * (1.0 - smoothstep(0.75, 1.0, t));
      float arete = p.x - 0.10 + 0.12 * p.y;
      c = mix(c * vec3(0.50, 0.72, 0.92), mix(c, vec3(1.0), 0.35), bord(arete, px));
      c = mix(c, vec3(1.0), bord(max(d + 0.24, abs(arete + 0.16) - 0.07), px));
      c = mix(vec3(0.20, 0.45, 0.72), c, bord(d + 0.09, px));
    } else if (k == 13) {                            // flocon à six branches
      float an = mod(ang + 0.5236, 1.0472) - 0.5236; vec2 q = vec2(cos(an), abs(sin(an))) * r;
      float d = max(q.y - 0.09, q.x - 0.95);
      d = min(d, max(abs(q.x - 0.50 - q.y) - 0.09, q.y - 0.30));
      a = bord(d, px) * (1.0 - smoothstep(0.7, 1.0, t));
    } else if (k == 14) {                            // ruban : 1 traînée, 2 pointillé qui avance, 3 rayon plein
      float y = (p.y + 1.0) * 0.5, m = vInf.w, w;
      if (m < 1.5) { w = pow(y, 0.75); a = bord(abs(p.x) - w, fw.x) * smoothstep(0.0, 0.7, y); c = mix(c, vec3(1.0), 0.75 * bord(abs(p.x) - w * 0.45, fw.x) * y); }
      else if (m < 2.5) { a = bord(abs(p.x) - 0.9, fw.x) * step(0.5, fract(y * s - t)) * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.97, y); }
      else { w = 1.0 - t; a = bord(abs(p.x) - w, fw.x); c = mix(c, vec3(1.0), bord(abs(p.x) - w * 0.5, fw.x)); }
      add = 0.12;
    } else if (k == 15) {                            // comète : tête ronde, queue en langues
      float w = p.y > 0.40 ? sqrt(max(0.0, 1.0 - pow((p.y - 0.40) / 0.60, 2.0))) : pow(max(0.0, (p.y + 1.0) / 1.40), 0.8);
      float q = 1.0 - smoothstep(-0.9, 0.35, p.y);
      w *= 0.86 * (1.0 - q * 0.42 * (0.5 + 0.5 * sin(p.y * 9.0 + t * 34.0 + s * 20.0 + sign(p.x) * 1.7)));
      float d = abs(p.x) - w;
      a = bord(d, fw.x);
      c = mix(c * vec3(0.78, 0.50, 0.55), c, bord(d + 0.16, fw.x));
      c = mix(c, mix(c, vec3(1.0, 0.95, 0.70), 0.72), bord(max(abs(p.x) - w * 0.62, -p.y - 0.35), fw.x));
      c = mix(c, vec3(1.0, 0.99, 0.94), bord(length(vec2(p.x, (p.y - 0.42) * 0.8)) - 0.40, px));
      add = 0.08;
    } else if (k == 17) {                            // bulle qui monte puis éclate
      float g = t < 0.85 ? 0.78 : 0.78 + (t - 0.85) * 1.4;
      a = max(bord(abs(r - g) - 0.12 * step(t, 0.92), px), 0.45 * bord(r - g, px) * step(t, 0.85));
      a = max(a, bord(length(p - vec2(-0.28, 0.30)) - 0.17, px) * step(t, 0.85));
      c = mix(c, vec3(1.0), bord(length(p - vec2(-0.28, 0.30)) - 0.17, px));
    } else if (k == 18) {                            // petite étoile à cinq branches
      float tri = abs(fract(ang / 6.28318 * 5.0 + 0.25) - 0.5) * 2.0, e = mix(0.95, 0.44, tri);
      a = bord(r - e, px * 1.3);
      c = mix(c * vec3(0.55, 0.38, 0.30), mix(c, vec3(1.0), 0.35), bord(r - e * 0.74, px * 1.3));
    } else if (k == 19) {                            // éclair de lumière à quatre pointes
      float g = sin(min(1.0, t) * 3.14159), d = sqrt(abs(p.x)) + sqrt(abs(p.y)) - g;
      a = bord(d, px * 1.6);
      c = mix(c, vec3(1.0), bord(d + 0.22, px * 1.6));
      add = 0.35;
    } else if (k == 20) {                            // proie marquée : trois arcs et une pointe tournée vers elle
      float an = fract(ang / 6.28318 * 3.0 + 0.25);
      float d = max(abs(r - 0.80) - 0.10, 0.28 - abs(an - 0.5) - 0.12);
      float tri = max(abs(p.x) * 1.5 - (p.y + 0.46) * 0.95, p.y - 0.30);
      d = min(d, tri);
      a = max(bord(d, px), 0.75 * bord(d - 0.10, px));
      c = mix(vec3(0.20, 0.04, 0.03), c, bord(d, px));
      c = mix(c, vec3(1.0, 0.95, 0.8), bord(max(tri + 0.16, -p.y - 0.2), px));
    } else if (k == 22) {                            // petite croix ronde : il se soigne
      float g = max(0.02, smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.60, 1.0, t))); vec2 q = abs(p) / g; px /= g;
      float d = min(max(q.x - 0.24, q.y - 0.72), max(q.y - 0.24, q.x - 0.72));
      a = bord(d - 0.15, px) * smoothstep(0.02, 0.3, g);
      c = mix(c * vec3(0.10, 0.27, 0.16), c, bord(d, px));
      c = mix(c, vec3(0.96, 1.0, 0.86), 0.75 * bord(d + 0.13, px));
    } else {                                         // crâne : calotte, mâchoire, orbites qui luisent
      vec2 q = vec2(abs(p.x), p.y);
      float d = min(length(p - vec2(0.0, 0.18)) - 0.62, max(q.x - 0.34, abs(p.y + 0.48) - 0.26));
      float oeil = length((q - vec2(0.27, 0.12)) * vec2(1.0, 0.85)) - 0.18;
      a = max(bord(d, px), 0.85 * bord(d - 0.09, px));
      c = mix(vec3(0.09, 0.10, 0.20), mix(c * vec3(0.66, 0.74, 0.88), c, bord(-p.y - 0.10 + p.x * 0.25, px)), bord(d, px));
      c = mix(c, vec3(0.10, 0.11, 0.22), max(bord(oeil, px), bord(max(abs(q.x - 0.13) - 0.022, abs(p.y + 0.58) - 0.16), px)));
      c = mix(c, vec3(0.62, 0.92, 1.0), bord(oeil + 0.09, px));
    }
    a *= vCol.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(c * a, a * (1.0 - add));
  }`;

export function createParticles(scene, map, rand) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const lot = lotInstances(geo, MAX + MAX_SPRITES, ['iPos', 'iDir', 'iCol', 'iInf']), gpu = lot.arr;
  const mat = new THREE.ShaderMaterial({ ...blendOpts, vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx-particules'; mesh.frustumCulled = false; mesh.renderOrder = 16; mesh.visible = false;
  scene.add(mesh);

  const P = new Float32Array(MAX * PAS), S = new Float32Array(MAX_SPRITES * 16);
  let n = 0, ns = 0;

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

  /**
   * Une forme pour cette image seulement. t : où elle en est (0 à 1). (dx, dy, dz) : sa direction, pour les formes allongées ;
   * w : sa rotation (radians), ou son allongement si elle suit sa direction. asp : hauteur / largeur (TRAIT : genre de ruban).
   */
  function sprite(forme, x, y, z, taille, col, a = 1, t = 0, w = 0, asp = 1, seed = 0.3, dx = 0, dy = 1, dz = 0) {
    if (ns >= MAX_SPRITES) return;
    const o = ns++ * 16;
    S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = taille; S[o + 4] = dx; S[o + 5] = dy; S[o + 6] = dz; S[o + 7] = w;
    S[o + 8] = col[0]; S[o + 9] = col[1]; S[o + 10] = col[2]; S[o + 11] = a; S[o + 12] = forme; S[o + 13] = t; S[o + 14] = seed; S[o + 15] = asp;
  }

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
    // recopie pour la carte graphique : la poussière d'abord, les éclats par-dessus, les formes de l'image en dernier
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
    for (let i = 0; i < ns * 16; i++) gpu[g + i] = S[i];
    g += ns * 16; ns = 0;
    lot.envoie(g / 16);
    mesh.visible = g > 0;
  }
  return {
    P, add, vel, sprite, update, mesh, gpu, get count() { return n; }, get dessinees() { return geo.instanceCount; },
    clear() { n = ns = 0; mesh.visible = false; }, dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
