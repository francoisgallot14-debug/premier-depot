// Les petits objets solides des effets : flèches, couteaux, graines, piège, éclats et blocs de glace, plaques d'acier…
// Tous sont recopiés à chaque image dans un seul maillage : un appel de dessin, quel que soit le nombre d'objets.
//   objets.pose('fleche', x, y, z, yaw, tangage, roulis, taille)      à redonner à chaque image, comme un sprite
// Un modèle regarde +z, y vers le haut, en mètres.
import * as THREE from 'three';
import { SOLEIL } from '../scene.js';
import { blendOpts, hache } from './commun.js';

const PLACE = 11000;               // sommets au plus dans une image
const MAT = 0, GLACE = 1, VIF = 2, // matières : au soleil, translucide, qui luit tout seul
  TENU = 3, TRAIT = 4;             // ce qu'un personnage a en main : au soleil, et son contour ; à sa vraie profondeur, les doigts passent devant

// ───────────────────────── Modèles ─────────────────────────

/** Rassemble des triangles : positions, normales, couleurs (rouge, vert, bleu, opacité) et matière. */
class Pate {
  constructor() { this.p = []; this.c = []; this.m = []; }
  /** Une forme de three.js, déplacée par une matrice. col : 0xrrggbb, ou une fonction (x, y, z) → 0xrrggbb. */
  forme(g, col, { pos = [0, 0, 0], rot = [0, 0, 0], s = [1, 1, 1], a = 1, mat = MAT, trait = 0 } = {}) {
    const n = g.index ? g.toNonIndexed() : g, M = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s));
    const P = n.attributes.position, v = new THREE.Vector3(), gonfle = new THREE.Vector3();
    n.computeBoundingBox(); const mil = n.boundingBox.getCenter(new THREE.Vector3());
    // le contour sombre : la même forme, un peu gonflée et retournée (on n'en voit que le dos)
    if (trait) for (let i = 0; i < P.count; i += 3) for (const k of [0, 2, 1]) {
      v.fromBufferAttribute(P, i + k); gonfle.copy(v).sub(mil); const L = gonfle.length() || 1; v.addScaledVector(gonfle, trait / L).applyMatrix4(M);
      this.p.push(v.x, v.y, v.z); this.c.push(0.10, 0.08, 0.11, 1); this.m.push(VIF);
    }
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const h = typeof col === 'function' ? col(v.x, v.y, v.z) : col; v.applyMatrix4(M);
      this.p.push(v.x, v.y, v.z); this.c.push(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255, a); this.m.push(mat);
    }
    return this;
  }
  /** Une feuille mince, visible des deux côtés : liste de points [x, y, z] en éventail. */
  feuille(pts, col, mat = MAT, a = 1) {
    const h = [((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255, a];
    for (let i = 1; i < pts.length - 1; i++) for (const t of [[0, i, i + 1], [0, i + 1, i]]) for (const k of t) { this.p.push(...pts[k]); this.c.push(...h); this.m.push(mat); }
    return this;
  }
  finir() {
    const p = Float32Array.from(this.p), n = new Float32Array(p.length), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < p.length; i += 9) {
      o.fromArray(p, i); a.fromArray(p, i + 3).sub(o); b.fromArray(p, i + 6).sub(o); a.cross(b).normalize();
      for (let k = 0; k < 3; k++) a.toArray(n, i + k * 3);
    }
    return { p, n, c: Float32Array.from(this.c), m: Uint8Array.from(this.m), sommets: p.length / 3 };
  }
}
const cone = (r, h, n) => new THREE.ConeGeometry(r, h, n, 1).rotateX(Math.PI / 2), tube = (r, h, n, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n, 1).rotateX(Math.PI / 2);

/** Une flèche, la pointe à l'origine : elle se plante par là. */
function fleche({ bois = 0xb98a52, plume = 0xf3ead2, plume2 = 0xc8553a, pointe = 0xdfe7ee, k = 1, long = 0.86 }) {
  const P = new Pate();
  P.forme(tube(0.014 * k, long, 4), bois, { pos: [0, 0, -long / 2 - 0.08] }).forme(cone(0.045 * k, 0.17 * k, 4), pointe, { pos: [0, 0, -0.085 * k] });
  for (const a of [0, Math.PI / 2]) { const c = Math.cos(a), s = Math.sin(a), e = 0.062 * k, z = -long - 0.05; P.feuille([[c * e, s * e, z - 0.05], [c * e, s * e, z + 0.13], [0, 0, z + 0.22], [-c * e, -s * e, z + 0.13], [-c * e, -s * e, z - 0.05], [0, 0, z]], a ? plume2 : plume); }
  return P;
}
/** Un cristal de glace debout, à cinq pans, le pied à l'origine. Haut de 1 m. */
function cristal(P, x, z, h, r, penche, tour, a = 0.92) {
  const g = new THREE.CylinderGeometry(r * 0.86, r, h * 0.62, 5, 1, true).translate(0, h * 0.31, 0), t = new THREE.ConeGeometry(r * 0.86, h * 0.38, 5, 1, true).translate(0, h * 0.81, 0), rot = [penche * Math.cos(tour), tour * 2, -penche * Math.sin(tour)];
  const col = (_, y) => (y < h * 0.12 ? 0x5fb0de : y < h * 0.70 ? 0xa9defa : 0xf2fbff);
  P.forme(g, col, { pos: [x, 0, z], rot, a, mat: GLACE }).forme(t, col, { pos: [x, 0, z], rot, a, mat: GLACE });
}
/** Un petit pain long, fendu trois fois, qui se mord du côté +z. reste : 0 à 1, combien il en reste. */
const LONG = 0.092;
function miche(reste) {
  const P = new Pate(), g = new THREE.SphereGeometry(1, 10, 8).rotateX(Math.PI / 2).toNonIndexed(), A = g.attributes.position, coupe = reste < 1 ? LONG * (reste * 1.62 - 0.78) : 9, v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), u = new THREE.Vector3();
  const pousse = (pts, h, mat) => { for (const p of pts) { P.p.push(p.x, p.y, p.z); P.c.push(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255, 1); P.m.push(mat); } };
  for (let i = 0; i < A.count; i += 3) {
    let mie = 0;
    v.forEach((p, k) => { p.fromBufferAttribute(A, i + k); p.set(p.x * 0.041, p.y * (p.y > 0 ? 0.038 : 0.029), p.z * LONG); if (p.z > coupe) { p.z = coupe + 0.012 * (hache(Math.round(p.x * 900), Math.round(p.y * 900)) - 0.6) - 0.02 * Math.exp(-((p.x * p.x + p.y * p.y) * 1800)); mie++; } });
    if (n.crossVectors(u.subVectors(v[1], v[0]), v[2].clone().sub(v[0])).lengthSq() < 1e-14) continue;
    const m = (v[0].y + v[1].y + v[2].y) / 3;
    pousse(v, mie === 3 ? 0xffedc2 : m < -0.010 ? 0x9a5a22 : m > 0.022 ? 0xdba055 : 0xbe7c38, TENU);
    pousse([v[0], v[2], v[1]].map((p) => p.clone().addScaledVector(u.set(p.x, p.y, p.z * 0.3).normalize(), 0.006)), 0x2a1710, TRAIT);
  }
  for (const z of [-0.046, 0, 0.046]) if (z + 0.02 < coupe) {                                                     // les fentes : la mie claire sous la croûte
    const y = (x, w) => 0.038 * Math.sqrt(Math.max(0, 1 - (x / 0.041) ** 2 - (w / LONG) ** 2)) + 0.0022, X = [-0.027, -0.014, 0, 0.014, 0.027], bord = (x, d) => { const w = z + x * 0.44 + d * (1 - (x / 0.036) ** 2); return [x, y(x, w), w]; };
    for (let i = 0; i < 4; i++) P.feuille([bord(X[i], -0.009), bord(X[i + 1], -0.009), bord(X[i + 1], 0.009), bord(X[i], 0.009)], 0xfff0c4, TENU);
  }
  return P;
}
function modeles() {
  const M = {};
  M.fleche = fleche({});
  M.fleche_ennemie = fleche({ bois: 0x5a4338, plume: 0x8a2f2a, plume2: 0x3a2b30, pointe: 0xb9c0c8 });
  M.fleche_lourde = fleche({ k: 1.45, long: 1.02, plume: 0xffd98a, plume2: 0xd2452e });
  M.fleche_coeur = fleche({ k: 1.6, long: 1.12, bois: 0x6b2f2a, plume: 0xff5a4a, plume2: 0xffc65a, pointe: 0xfff0c4 });
  M.fleche_plombee = fleche({ k: 1.25, plume: 0xb9c7d2, plume2: 0x55606e }).forme(new THREE.IcosahedronGeometry(0.085, 0), 0x6d7684, { pos: [0, 0, -0.22], trait: 0.018 });
  M.couteau = new Pate().forme(new THREE.OctahedronGeometry(1, 0), 0xe6eef4, { pos: [0, 0, 0.14], s: [0.012, 0.05, 0.24], trait: 0.1 }).forme(tube(0.028, 0.16, 5), 0x6b3d2a, { pos: [0, 0, -0.16] });
  M.graine = new Pate().forme(new THREE.OctahedronGeometry(1, 0), (x, y, z) => (z > 0.5 ? 0xf0d27a : 0x8d5aa8), { s: [0.13, 0.13, 0.25], trait: 0.14 });
  M.neige = new Pate().forme(new THREE.IcosahedronGeometry(0.42, 1), (x, y) => (y > 0.1 ? 0xffffff : 0xc3dcee), { trait: 0.035 });
  M.lame_brume = new Pate().feuille([[0, 0, 0.42], [-0.34, 0, 0.26], [-0.62, 0, -0.10], [-0.70, 0, -0.44], [-0.44, 0, -0.10], [0, 0, 0.10], [0.44, 0, -0.10], [0.70, 0, -0.44], [0.62, 0, -0.10], [0.34, 0, 0.26]], 0xdff4ff, VIF, 0.92)
    .feuille([[0, 0.02, 0.50], [-0.42, 0.02, 0.30], [-0.74, 0.02, -0.12], [-0.62, 0.02, -0.10], [-0.34, 0.02, 0.26], [0, 0.02, 0.42]], 0x6fb8f0, VIF, 0.85).feuille([[0, 0.02, 0.50], [0.42, 0.02, 0.30], [0.74, 0.02, -0.12], [0.62, 0.02, -0.10], [0.34, 0.02, 0.26], [0, 0.02, 0.42]], 0x6fb8f0, VIF, 0.85);
  M.ballot = new Pate().forme(new THREE.IcosahedronGeometry(0.17, 0), 0x9a7a3f, { trait: 0.025 });          // la Nasse roulée, en vol
  for (let i = 0; i < 4; i++) { const a = i * 1.571; M.ballot.forme(tube(0.012, 0.3, 3), 0xd8b06a, { pos: [Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.14], rot: [Math.sin(a) * 0.6, -Math.cos(a) * 0.6, 0] }).forme(new THREE.IcosahedronGeometry(0.055, 0), 0x767c88, { pos: [Math.cos(a) * 0.28, Math.sin(a) * 0.28, -0.28] }); }
  M.lest = new Pate().forme(new THREE.IcosahedronGeometry(0.12, 0), 0x7d828e, { trait: 0.022, s: [1, 0.8, 1] });
  M.boulet = new Pate().forme(new THREE.TorusGeometry(0.27, 0.035, 4, 12).rotateX(Math.PI / 2), 0x59606c, { trait: 0.02 }).forme(new THREE.IcosahedronGeometry(0.14, 0), 0x6d7684, { pos: [0.36, -0.02, 0.12], trait: 0.024 });   // ce que laisse la Flèche plombée
  // le piège : un socle, et une mâchoire qu'on pose deux fois (elle tourne autour de l'axe x)
  M.socle = new Pate().forme(new THREE.CylinderGeometry(0.40, 0.44, 0.05, 10), 0x4c515c, { pos: [0, 0.03, 0], trait: 0.03 }).forme(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 8), 0xc9a052, { pos: [0, 0.07, 0] });
  M.machoire = new Pate();
  const A = 9; for (let i = 0; i <= A; i++) {
    const a = (i / A) * Math.PI, x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46, b = ((i + 1) / A) * Math.PI;
    if (i < A) { const x2 = Math.cos(b) * 0.46, z2 = Math.sin(b) * 0.46; M.machoire.forme(new THREE.BoxGeometry(0.055, 0.06, Math.hypot(x2 - x, z2 - z) + 0.03), 0x9aa3b0, { pos: [(x + x2) / 2, 0, (z + z2) / 2], rot: [0, Math.atan2(x2 - x, z2 - z), 0], trait: 0.018 }); }
    if (i > 0 && i < A) M.machoire.forme(new THREE.ConeGeometry(0.045, 0.17, 4), 0xe9eff4, { pos: [x, 0.10, z], trait: 0.012 });
  }
  M.pic = new Pate(); cristal(M.pic, 0, 0, 1, 0.17, 0, 0);
  M.gel = new Pate();                                                                                          // la glace qui tient les pattes
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + hache(i, 1) * 0.5; cristal(M.gel, Math.cos(a) * 0.40, Math.sin(a) * 0.40, 0.34 + hache(i, 2) * 0.34, 0.12, 0.42, a + 1.57, 0.9); }
  M.givre = new Pate();                                                                                        // le ralenti de l'Éclat : quelques dents de givre
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; cristal(M.givre, Math.cos(a) * 0.40, Math.sin(a) * 0.40, 0.18 + hache(i, 3) * 0.14, 0.075, 0.5, a + 1.57, 0.9); }
  M.herbes = new Pate();                                                                                       // ce qui retient les jambes : des herbes noires
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + hache(i, 6) * 0.4, h = 0.55 + hache(i, 7) * 0.35, c = Math.cos(a), q = Math.sin(a);
    M.herbes.forme(new THREE.ConeGeometry(0.075, h * 0.62, 4).translate(0, h * 0.31, 0), 0x47705a, { pos: [c * 0.42, 0, q * 0.42], rot: [q * -0.28, 0, c * 0.28], trait: 0.02 });
    M.herbes.forme(new THREE.ConeGeometry(0.05, h * 0.62, 4).translate(0, h * 0.25, 0), 0x9ccf86, { pos: [c * 0.30, h * 0.42, q * 0.30], rot: [q * -1.0, 0, c * 1.0], trait: 0.018 });
  }
  // le tombeau : un gros bloc taillé, plus clair en haut ; 1 m de haut et de large, on l'étire à la taille du monstre
  const bloc = new THREE.CylinderGeometry(0.40, 0.52, 0.80, 7, 2, true).translate(0, 0.40, 0), haut = new THREE.ConeGeometry(0.40, 0.24, 7, 1, true).translate(0, 0.92, 0), Q = bloc.attributes.position;
  for (let i = 0; i < Q.count; i++) { const h = hache(Math.round(Q.getX(i) * 90), Math.round(Q.getZ(i) * 90) + Math.round(Q.getY(i) * 9)); Q.setX(i, Q.getX(i) * (0.92 + 0.2 * h)); Q.setZ(i, Q.getZ(i) * (0.92 + 0.2 * h)); }
  M.tombeau = new Pate().forme(bloc, (x, y) => (y < 0.25 ? 0x3d8fd2 : 0x74c2f4), { a: 0.58, mat: GLACE }).forme(haut, 0xd2f0ff, { a: 0.80, mat: GLACE });
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.2; cristal(M.tombeau, Math.cos(a) * 0.50, Math.sin(a) * 0.50, 0.26 + hache(i, 5) * 0.30, 0.10, 0.34, a + 1.57, 0.85); }
  // une plaque du Mur d'acier : un écu debout, le milieu à l'origine
  for (let i = 4; i > 0; i--) M[`miche${i}`] = miche(i / 4);                                                      // le pain du repas, entier, puis après chaque bouchée
  const bord2 = [[0, -0.52], [0.27, -0.22], [0.33, 0.16], [0.30, 0.44], [0, 0.52], [-0.30, 0.44], [-0.33, 0.16], [-0.27, -0.22]], ecu = (k, z) => bord2.map(([x, y]) => [x * k, y * k, z - (x * x * 0.7) * k]);
  M.plaque = new Pate().feuille([[0, 0, 0.01], ...ecu(1, 0), ecu(1, 0)[0]], 0x59677a, VIF, 0.62).feuille([[0, 0, 0.05], ...ecu(0.84, 0.03), ecu(0.84, 0.03)[0]], 0xa9bccb, MAT, 0.66);
  for (let i = 0; i < 8; i++) { const a = ecu(1, 0.03)[i], b = ecu(1, 0.03)[(i + 1) % 8], c = ecu(0.88, 0.05)[(i + 1) % 8], d = ecu(0.88, 0.05)[i]; M.plaque.feuille([a, b, c, d], 0xf4fbff, VIF, 0.95); }
  M.plaque.feuille([[0, 0.36, 0.08], [0.045, 0.05, 0.08], [0, -0.38, 0.08], [-0.045, 0.05, 0.08]], 0xffd36a, VIF, 0.9);
  for (const k in M) M[k] = M[k].finir();
  return M;
}
let banque = null;

// ───────────────────────── Le lot ─────────────────────────

const VERT = /* glsl */`
  attribute vec4 aCol; attribute float aMat; varying vec3 vN, vW; varying vec4 vC; varying float vM;
  void main() {
    vN = normal; vC = aCol; vM = aMat; vW = position;
    vec4 mv = viewMatrix * vec4(position, 1.0); if (aMat < 2.5) mv.xyz *= 1.0 - 0.06 / max(1.0, length(mv.xyz));
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = /* glsl */`
  varying vec3 vN, vW; varying vec4 vC; varying float vM; uniform vec3 uSoleil;
  void main() {
    vec3 n = normalize(vN), c = vC.rgb; float a = vC.a;
    float l = smoothstep(-0.05, 0.22, dot(n, uSoleil));
    if (vM < 0.5 || abs(vM - 3.0) < 0.5) c *= mix(vec3(0.56, 0.58, 0.74), vec3(1.08, 1.05, 0.98), l);
    else if (vM < 1.5) {                                  // glace : bords clairs, cœur transparent
      float fr = 1.0 - abs(dot(n, normalize(cameraPosition - vW)));
      c = mix(c * mix(vec3(0.72, 0.82, 0.95), vec3(1.06), l), vec3(0.97, 1.0, 1.0), smoothstep(0.45, 0.95, fr) * 0.75);
      a = mix(a, 1.0, smoothstep(0.55, 1.0, fr) * 0.6);
    }
    if (a < 0.02) discard;
    gl_FragColor = vec4(c * a, a);
  }`;

export function createObjets(scene) {
  const M = banque ||= modeles();
  const pos = new Float32Array(PLACE * 3), nor = new Float32Array(PLACE * 3), col = new Float32Array(PLACE * 4), mat1 = new Uint8Array(PLACE);
  const geo = new THREE.BufferGeometry(), at = [new THREE.BufferAttribute(pos, 3), new THREE.BufferAttribute(nor, 3), new THREE.BufferAttribute(col, 4), new THREE.BufferAttribute(mat1, 1)];
  ['position', 'normal', 'aCol', 'aMat'].forEach((n, i) => { geo.setAttribute(n, at[i].setUsage(THREE.DynamicDrawUsage)); });
  const plages = at.map(() => ({ start: 0, count: 0 }));
  // la glace et l'acier sont translucides mais écrivent leur profondeur : ce qui est derrière eux reste derrière
  const mat = new THREE.ShaderMaterial({ ...blendOpts, depthWrite: true, side: THREE.FrontSide, uniforms: { uSoleil: { value: SOLEIL } }, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx-objets'; mesh.frustumCulled = false; mesh.renderOrder = 11.5; mesh.visible = false;
  scene.add(mesh);
  let n = 0;
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), s3 = new THREE.Vector3();

  /** Recopie un modèle à la place que dit m4. */
  function ecrit(g, sx, sy, sz, a, eclair) {
    const N = g.sommets; if (n + N > PLACE) return;
    const E = m4.elements, a0 = E[0], a1 = E[1], a2 = E[2], b0 = E[4], b1 = E[5], b2 = E[6], c0 = E[8], c1 = E[9], c2 = E[10], P = g.p, Q = g.n, K = g.c, R = g.m, ix = 1 / (sx * sx || 1), iy = 1 / (sy * sy || 1), iz = 1 / (sz * sz || 1);
    for (let i = 0, o = n * 3, w = n * 4; i < N; i++, o += 3, w += 4) {
      const k = i * 3, px = P[k], py = P[k + 1], pz = P[k + 2], nx = Q[k] * ix, ny = Q[k + 1] * iy, nz = Q[k + 2] * iz;
      pos[o] = a0 * px + b0 * py + c0 * pz + E[12]; pos[o + 1] = a1 * px + b1 * py + c1 * pz + E[13]; pos[o + 2] = a2 * px + b2 * py + c2 * pz + E[14];
      nor[o] = a0 * nx + b0 * ny + c0 * nz; nor[o + 1] = a1 * nx + b1 * ny + c1 * nz; nor[o + 2] = a2 * nx + b2 * ny + c2 * nz;
      col[w] = K[i * 4] + (1 - K[i * 4]) * eclair; col[w + 1] = K[i * 4 + 1] + (1 - K[i * 4 + 1]) * eclair; col[w + 2] = K[i * 4 + 2] + (1 - K[i * 4 + 2]) * eclair; col[w + 3] = K[i * 4 + 3] * a;
      mat1[n + i] = R[i];
    }
    n += N;
  }

  return {
    mesh, modeles: M, get sommets() { return n; },
    /** Pose un objet pour cette image. yaw : là où il regarde ; tangage : + vers le bas ; roulis autour de son axe. eclair : 0 à 1, vers le blanc. */
    pose(nom, x, y, z, yaw = 0, tangage = 0, roulis = 0, sx = 1, sy = sx, sz = sx, a = 1, eclair = 0) {
      e.set(tangage, yaw, roulis); m4.compose(v.set(x, y, z), q.setFromEuler(e), s3.set(sx, sy, sz)); ecrit(M[nom], sx, sy, sz, a, eclair);
    },
    /** La même chose, à la place exacte d'une matrice sans échelle (une main). */
    tenu(nom, matrice, s = 1) { m4.copy(matrice).scale(s3.setScalar(s)); ecrit(M[nom], s, s, s, 1, 0); },
    /** Une seule fois par image, quand tout est posé. */
    envoie() {
      mesh.visible = n > 0;
      geo.setDrawRange(0, n);
      if (n) for (let i = 0; i < 4; i++) { plages[i].count = n * at[i].itemSize; at[i].updateRanges[0] = plages[i]; at[i].needsUpdate = true; }
      const dessines = n; n = 0; return dessines;
    },
    clear() { n = 0; mesh.visible = false; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
}
