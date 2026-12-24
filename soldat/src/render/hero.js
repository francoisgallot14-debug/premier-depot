// Le petit soldat : modèle (un seul maillage) et animation entièrement calculée.
// Trois parties : 1) la fabrication, 2) les poses et les gestes, 3) createHero().
// Repère du modèle : il regarde vers +z, sa gauche est du côté +x (épée à −x, bouclier à +x).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildRig } from './rig.js';
import { SORTS } from '../core/data.js';

// ───────────────────────── 1. Fabrication ─────────────────────────

const ROUGE = 0x9e3929, ROUGE_SOMBRE = 0x66231e, ROUGE_CLAIR = 0xb4503a;
const CREME = 0xf3e3bd, CREME_SOMBRE = 0xcfae7c;
const ACIER = 0x7e91a6, ACIER_SOMBRE = 0x4b5668, ACIER_CLAIR = 0xa9bccd;
const LAITON = 0xe0a63e, LAITON_SOMBRE = 0x9a6424;
const CUIR = 0x8a5430, CUIR_SOMBRE = 0x4f2d1c, CUIR_CLAIR = 0xb27a47;
const PEAU = 0xffd8b4, PEAU_SOMBRE = 0xf0ae86;

// Articulations dans la pose de construction (debout, bras le long du corps).
const Y_HANCHE = 0.6, CUISSE = 0.235, TIBIA = 0.235, CHEVILLE = 0.13, X_HANCHE = 0.118;
const EPAULE = [0.262, 1.075, 0], BRAS = 0.2, AVANT_BRAS = 0.185, POIGNEE = 0.07;
const LAME = 0.92; // longueur de la lame, depuis la garde
const CAPE_COLS = 3, CAPE_RANGS = 5;

const joints = {
  root: [0, 0, 0], hips: [0, Y_HANCHE, 0], spine: [0, 0.7, 0], chest: [0, 0.86, 0], head: [0, 1.17, 0],
  browR: [-0.09, 1.434, 0.214], browL: [0.09, 1.434, 0.214], eyes: [0, 1.362, 0.19],
};
const parents = { hips: 'root', spine: 'hips', chest: 'spine', head: 'chest', browR: 'head', browL: 'head', eyes: 'head' };
for (const [s, k] of [['R', -1], ['L', 1]]) {
  const x = EPAULE[0] * k, y = EPAULE[1], z = EPAULE[2];
  joints[`arm${s}`] = [x, y, z]; parents[`arm${s}`] = 'chest';
  joints[`fore${s}`] = [x, y - BRAS, z]; parents[`fore${s}`] = `arm${s}`;
  joints[`hand${s}`] = [x, y - BRAS - AVANT_BRAS, z]; parents[`hand${s}`] = `fore${s}`;
  joints[`thigh${s}`] = [X_HANCHE * k, Y_HANCHE, 0]; parents[`thigh${s}`] = 'hips';
  joints[`shin${s}`] = [X_HANCHE * k, Y_HANCHE - CUISSE, 0]; parents[`shin${s}`] = `thigh${s}`;
  joints[`foot${s}`] = [X_HANCHE * k, CHEVILLE, 0]; parents[`foot${s}`] = `shin${s}`;
}
joints.sword = [joints.handR[0], joints.handR[1] - POIGNEE, 0]; parents.sword = 'handR';
joints.shield = [joints.handL[0], joints.handL[1] - POIGNEE, 0]; parents.shield = 'handL';

const _pa = new THREE.Color(), _pb = new THREE.Color();
const mix = (a, b, t) => _pa.set(a).lerp(_pb.set(b), THREE.MathUtils.clamp(t, 0, 1)).getHex();
const smooth = (x, a, b) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Dégradé vertical : sombre en bas, clair en haut. */
const vert = (lo, hi, y0, y1) => (x, y) => mix(lo, hi, smooth(y, y0, y1));

/** Solide de révolution, profil [rayon, y] de bas en haut (extérieur), écrasé en x / z. */
function lathe(pts, seg = 16, sx = 1, sz = 1, arc = null) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, arc ? arc[0] : 0, arc ? arc[1] : Math.PI * 2);
  return g.scale(sx, 1, sz);
}
const ball = (r, ws = 10, hs = 7) => new THREE.SphereGeometry(r, ws, hs);
const at = (g, x, y, z) => g.translate(x, y, z);
/** Déforme une géométrie sommet par sommet puis recalcule l'éclairage lissé. */
function warp(g, fn) {
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5);
  m.computeVertexNormals();
  return m;
}
/** Tube le long d'un segment, rayon variable [t, r] : manches, jambes de pantalon. */
const limb = (yTop, yBot, radii, seg = 10) => lathe(radii.map(([t, r]) => [r, yBot + (yTop - yBot) * t]), seg);

/** Demi-largeur d'une feuille de chêne (0 = queue, 1 = pointe). */
function leafWidth(t) {
  let w = t < 0.14 ? 0.026 : 0.026 + 0.09 * Math.sin(Math.PI * Math.min(1, (t - 0.14) / 0.8));
  // trois lobes ronds de chaque côté, puis la pointe
  for (const [c, r, l] of [[0.27, 0.1, 0.17], [0.47, 0.115, 0.27], [0.69, 0.12, 0.28], [0.89, 0.11, 0.15]]) {
    const d = (t - c) / r;
    if (d * d < 1) w = Math.max(w, l * Math.sqrt(1 - d * d));
  }
  return t > 0.999 ? 0 : w;
}
/** Feuille de chêne en bande fine, hauteur 1, posée ensuite sur une surface par `map(x, y, v)`. */
function leaf(map, rows = 27) {
  const pos = [], v = new THREE.Vector3();
  const put = (x, y) => { map(x, y, v); pos.push(v.x, v.y, v.z); };
  const pt = (i, s) => { const t = i / rows, w = i === rows ? 0 : leafWidth(t); return [s * w, t - 0.5 + w * 0.3 * (1 - smooth(t, 0.7, 0.95)) - 0.04]; };
  const quad = (a, b, c, d) => { put(...a); put(...b); put(...c); put(...a); put(...c); put(...d); };
  for (let i = 0; i < rows; i++) {
    const c0 = [0, i / rows - 0.54], c1 = [0, (i + 1) / rows - 0.54];
    quad(c0, pt(i, 1), pt(i + 1, 1), c1);
    quad(pt(i, -1), c0, c1, pt(i + 1, -1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = mergeVertices(g, 1e-5);
  m.computeVertexNormals();
  return m;
}

/** Forme de repos de la cape : u de −1 (droite) à 1 (gauche), v de 0 (cou) à 1 (ourlet). */
function capePoint(u, v, out, off = 0) {
  const a = u * (1.18 - 0.1 * v), hem = 0.022 * Math.abs(Math.sin((u * 0.5 + 0.5) * Math.PI * 5));
  const y = 1.135 - v * (0.6 + hem) - 0.05 * u * u * (1 - v);
  const fold = 0.02 * v * Math.cos(u * 9.4);
  const rx = 0.285 + 0.06 * smooth(v, 0, 0.35) + 0.05 * v + fold + off;
  const rz = 0.2 + 0.075 * smooth(v, 0, 0.3) + 0.07 * v + fold + off;
  return out.set(Math.sin(a) * rx, y, -Math.cos(a) * rz);
}
/** Morceau de cape fermé (deux faces et tranche) entre v0 et v1. */
function capeSheet(v0, v1, nu, nv, half) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3();
  const id = (s, i, j) => s * (nu + 1) * (nv + 1) + j * (nu + 1) + i;
  for (const s of [1, -1]) {
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = -1 + (2 * i) / nu, v = v0 + ((v1 - v0) * j) / nv;
        capePoint(u, v, p, s * half);
        pos.push(p.x, p.y, p.z); uv.push(u, v);
      }
    }
  }
  const face = (a, b, c, d) => idx.push(a, c, b, a, d, c);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      face(id(0, i, j), id(0, i, j + 1), id(0, i + 1, j + 1), id(0, i + 1, j));
      face(id(1, i, j), id(1, i + 1, j), id(1, i + 1, j + 1), id(1, i, j + 1));
    }
    face(id(0, 0, j), id(1, 0, j), id(1, 0, j + 1), id(0, 0, j + 1));
    face(id(0, nu, j), id(0, nu, j + 1), id(1, nu, j + 1), id(1, nu, j));
  }
  for (let i = 0; i < nu; i++) {
    face(id(0, i, nv), id(1, i, nv), id(1, i + 1, nv), id(0, i + 1, nv));
    face(id(0, i, 0), id(0, i + 1, 0), id(1, i + 1, 0), id(1, i, 0));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const capeBone = (i, j) => (j === 0 ? 'chest' : `cape${i}${j}`);
/** Partage un sommet de cape (u, v) entre les 4 os voisins. */
function capeSkin(u, v) {
  const cu = THREE.MathUtils.clamp(((u + 1) / 2) * (CAPE_COLS - 1), 0, CAPE_COLS - 1 - 1e-6);
  const cv = THREE.MathUtils.clamp(v * (CAPE_RANGS - 1), 0, CAPE_RANGS - 1 - 1e-6);
  const i = Math.floor(cu), j = Math.floor(cv), a = cu - i, b = cv - j;
  return [capeBone(i, j), (1 - a) * (1 - b), capeBone(i + 1, j), a * (1 - b), capeBone(i, j + 1), (1 - a) * b, capeBone(i + 1, j + 1), a * b];
}

const torsoProfile = [[0.29, 0.52], [0.262, 0.6], [0.236, 0.665], [0.243, 0.74], [0.262, 0.84], [0.272, 0.94], [0.262, 1.02], [0.225, 1.085], [0.165, 1.125], [0.12, 1.14]];
const TX = 1.1, TZ = 0.88;
/** Point sur le torse, à l'angle a (0 = devant) et à la hauteur y, décalé de `off` vers l'extérieur. */
function onTorso(a, y, off, out) {
  let i = 0;
  while (i < torsoProfile.length - 2 && torsoProfile[i + 1][1] < y) i++;
  const [r0, y0] = torsoProfile[i], [r1, y1] = torsoProfile[i + 1];
  const r = r0 + (r1 - r0) * THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1) + off;
  return out.set(Math.sin(a) * r * TX, y, Math.cos(a) * r * TZ);
}
/** Lanière plate posée sur le torse, points [angle, y]. */
function strap(points, width, thick, n = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map(([a, y]) => new THREE.Vector3(a, y, 0)));
  const pos = [], idx = [], c = new THREE.Vector3(), d = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPoint(i / n, c); curve.getTangent(i / n, d);
    d.x *= 0.26; d.normalize();
    const da = (-d.y * width) / 0.26, dy = d.x * width;
    for (const [s, o] of [[-1, 0], [-1, thick], [1, thick], [1, 0]]) { onTorso(c.x + da * s, c.y + dy * s, o - 0.004, v); pos.push(v.x, v.y, v.z); }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = a + 1; idx.push(a, a + 4, b, b, a + 4, b + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Assemble tous les morceaux. Géométries données dans le repère du modèle, pose de construction. */
function buildSoldier() {
  const parts = [], skins = [];
  const add = (bone, geo, color, o = {}) => {
    const j = joints[bone];
    const paint = typeof color === 'function' ? (x, y, z) => color(x + j[0], y + j[1], z + j[2]) : color;
    parts.push({ geo, bone, color: paint, pos: [-j[0], -j[1], -j[2]], flat: o.flat, outline: o.outline });
    skins.push(o);
  };

  // — Tunique : jupe évasée qui suit les cuisses, liseré crème
  const jupe = (x, y, z) => {
    const k = 0.72 * (1 - smooth(y, 0.42, 0.62)), g = smooth(x, -0.09, 0.09);
    const up = smooth(y, 0.7, 0.92), low = 1 - k - up * (1 - k);
    return ['hips', low, 'chest', up, 'thighL', k * g, 'thighR', k * (1 - g)];
  };
  const skinTorso = (p) => jupe(p.x, p.y, p.z);
  const tissu = (x, y, z) => {
    const pli = 0.5 + 0.5 * Math.cos(Math.atan2(x, z) * 10);
    const bas = 1 - smooth(y, 0.45, 0.64);
    return mix(mix(ROUGE_SOMBRE, ROUGE, smooth(y, 0.42, 0.62) * 0.6 + 0.4 * smooth(y, 0.66, 0.86)), ROUGE_CLAIR, smooth(y, 0.8, 1.05) * 0.45 + bas * pli * 0.35);
  };
  const plis = (g) => warp(g, (v) => {
    const k = (1 - smooth(v.y, 0.44, 0.62)) * 0.055 * Math.cos(Math.atan2(v.x, v.z) * 10);
    v.x *= 1 + k; v.z *= 1 + k;
  });
  add('hips', plis(lathe([[0.2, 0.6], [0.275, 0.462], [0.302, 0.46], [0.29, 0.52], ...torsoProfile.slice(1)], 18, TX, TZ)), tissu, { skin: skinTorso, couture: (p) => p.y < 0.475 });
  add('hips', plis(lathe([[0.27, 0.43], [0.3, 0.424], [0.318, 0.432], [0.309, 0.472], [0.28, 0.474]], 18, TX, TZ)), vert(CREME_SOMBRE, CREME, 0.42, 0.47), { skin: skinTorso });
  // plastron crème en pointe, sous le col
  add('chest', strap([[-0.34, 1.105], [-0.2, 1.0], [0, 0.93], [0.2, 1.0], [0.34, 1.105]], 0.02, 0.012, 10), CREME);
  // — Ceinture et boucle
  add('hips', lathe([[0.232, 0.63], [0.258, 0.634], [0.258, 0.698], [0.232, 0.702]], 18, TX, TZ), vert(CUIR_SOMBRE, CUIR, 0.62, 0.69));
  add('hips', at(new RoundedBoxGeometry(0.095, 0.085, 0.03, 1, 0.012), 0, 0.666, 0.232), vert(LAITON_SOMBRE, LAITON, 0.63, 0.69));
  add('hips', at(new THREE.BoxGeometry(0.045, 0.035, 0.03), 0, 0.666, 0.24), CUIR_SOMBRE, { outline: false });
  // — Bandoulière et sacoche (hanche droite, un peu en arrière)
  const upper = (p) => { const u = smooth(p.y, 0.7, 0.92); return ['hips', 1 - u, 'chest', u]; };
  add('chest', strap([[0.62, 1.1], [0.3, 0.98], [-0.2, 0.86], [-0.75, 0.75], [-1.25, 0.67]], 0.022, 0.016), vert(CUIR_SOMBRE, CUIR_CLAIR, 0.6, 1.0), { skin: upper });
  const sac = (g) => g.rotateX(0.1).rotateY(-2.0).translate(-0.285, 0.565, -0.115);
  add('hips', sac(new RoundedBoxGeometry(0.21, 0.17, 0.1, 1, 0.034)), vert(CUIR_SOMBRE, CUIR, 0.47, 0.62));
  add('hips', sac(warp(new RoundedBoxGeometry(0.225, 0.115, 0.115, 1, 0.03), (v) => { if (v.y < 0) v.y -= 0.02 * Math.cos(v.x * 14); }).translate(0, 0.045, 0.004)), vert(CUIR, CUIR_CLAIR, 0.54, 0.66));
  add('hips', sac(at(ball(0.017, 7, 5), 0, 0.0, 0.066)), LAITON, { outline: false });

  // — Mailles autour du cou, col roulé de la cape
  add('chest', warp(new THREE.TorusGeometry(0.17, 0.052, 5, 18).rotateX(Math.PI / 2), (v) => { v.x *= 1.2; v.y = v.y * 0.95 + 1.142 - v.z * 0.12; }), (x, y, z) => mix(ROUGE_SOMBRE, ROUGE_CLAIR, smooth(y, 1.09, 1.19)));
  add('chest', at(ball(0.036, 8, 5).scale(1, 1, 0.6), 0, 1.112, 0.212), vert(LAITON_SOMBRE, LAITON, 1.08, 1.12));

  // — Tête : visage rond, joues roses, camail de mailles, casque
  const TY = 1.405;
  const visage = warp(ball(1, 14, 10), (v) => {
    const jaw = v.y < 0 ? 1 + v.y * 0.1 : 1;
    v.set(v.x * 0.238 * jaw, v.y * 0.232 + TY, v.z * 0.222 * jaw + (v.y < 0 ? 0.012 : 0));
  });
  add('head', visage, (x, y, z) => {
    const joue = Math.exp(-(((Math.abs(x) - 0.135) ** 2) + ((y - 1.3) ** 2)) / 0.003) * (z > 0 ? 1 : 0);
    return mix(mix(PEAU_SOMBRE, PEAU, smooth(y, 1.17, 1.3)), 0xe8765c, joue * 0.62);
  });
  add('head', at(ball(0.04, 8, 6).scale(1, 0.9, 0.95), 0, 1.312, 0.236), vert(PEAU_SOMBRE, 0xffb795, 1.28, 1.33), { outline: false });
  // camail : capuche de mailles ouverte en ovale autour du visage (révolution autour de z)
  const profil = [[0.176, 0.128], [0.2, 0.15], [0.232, 0.12], [0.252, 0.06], [0.258, -0.01], [0.245, -0.085], [0.21, -0.155], [0.14, -0.21], [0, -0.24]], rangs = profil.length - 1;
  const capuche = warp(lathe([...profil].reverse(), 22).rotateX(Math.PI / 2), (v) => { v.y = v.y * 0.95 + 1.375 - (v.y < -0.1 ? (v.y + 0.1) * 0.15 : 0); });
  // rangs d'écailles en dents de scie, une teinte par facette : de loin on lit des mailles
  add('head', capuche, ACIER, { facette: (n, y) => mix((n + (Math.floor(n / 2) % rangs)) % 2 ? 0x657082 : 0x758293, 0x3c4654, 0.6 * (1 - smooth(y, 1.16, 1.32))) });
  // casque : calotte, bord roulé qui descend sur la nuque, nasal, bandeau, rivets, arête, gland
  const bord = (v) => { const k = smooth(-v.z, -0.12, 0.24); return k; };
  // reflets peints : ciel en haut, bande sombre au milieu, éclat sur le côté gauche
  const tole = (x, y, z) => {
    const reflet = Math.exp(-(((x - 0.17) / 0.07) ** 2) - ((y - 1.65) / 0.05) ** 2);
    return mix(mix(ACIER_SOMBRE, mix(ACIER, ACIER_CLAIR, smooth(y, 1.62, 1.75)), smooth(y, 1.44, 1.63) * 0.85 + 0.15), 0xffffff, reflet * 0.7);
  };
  add('head', warp(lathe([[0.25, 1.462], [0.29, 1.452], [0.336, 1.445], [0.342, 1.458], [0.33, 1.47], [0.291, 1.482], [0.288, 1.55], [0.266, 1.62], [0.222, 1.68], [0.158, 1.724], [0.08, 1.748], [0, 1.755]], 24), (v) => {
    if (v.y < 1.475) { const k = bord(v); v.y += 0.012 - 0.087 * k; v.z -= 0.035 * k; } else if (v.y < 1.485) v.y -= 0.02 * bord(v);
  }), tole);
  add('head', lathe([[0.286, 1.49], [0.303, 1.492], [0.303, 1.54], [0.282, 1.543]], 24), vert(LAITON_SOMBRE, LAITON, 1.475, 1.54));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    add('head', at(ball(0.0175, 5, 3), Math.sin(a) * 0.303, 1.516, Math.cos(a) * 0.303), ACIER_CLAIR, { outline: false });
  }
  const nasal = new THREE.Shape([[-0.036, 0.004], [-0.025, -0.05], [-0.026, -0.1], [-0.037, -0.135], [-0.022, -0.156], [0.022, -0.156], [0.037, -0.135], [0.026, -0.1], [0.025, -0.05], [0.036, 0.004]].map(([x, y]) => new THREE.Vector2(x, y)));
  add('head', new THREE.ExtrudeGeometry(nasal, { depth: 0.016, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 1 }).rotateX(-0.1).translate(0, 1.525, 0.283), vert(LAITON_SOMBRE, LAITON, 1.37, 1.5));
  // arête en laiton, du front à la nuque
  const arete = new THREE.TorusGeometry(0.268, 0.021, 4, 14, Math.PI).rotateY(Math.PI / 2);
  add('head', warp(arete, (v) => { v.set(v.x * 1.2, v.y * 0.865 + 1.537, v.z * 1.1); }), vert(LAITON_SOMBRE, LAITON, 1.5, 1.7));
  add('head', lathe([[0, 1.745], [0.045, 1.752], [0.062, 1.772], [0.052, 1.79], [0, 1.795]], 10), vert(CUIR_SOMBRE, CUIR, 1.75, 1.79));
  add('head', lathe([[0.03, 1.785], [0.042, 1.8], [0.036, 1.835], [0.014, 1.862], [0, 1.872]], 10), vert(LAITON_SOMBRE, 0xf4c55c, 1.78, 1.85));
  // — Yeux, sourcils, bouche
  for (const k of [-1, 1]) {
    const eye = (r, sy, sz, dx, dy, dz, ws = 10, hs = 6) => ball(r, ws, hs).scale(1, sy, sz).rotateY(k * 0.33).rotateX(-0.03).translate(k * (0.086 + dx), 1.362 + dy, 0.2 + dz);
    add('eyes', eye(0.047, 1.22, 0.36, 0, 0, 0, 12, 7), vert(0xe2dcd2, 0xffffff, 1.32, 1.38), { outline: false });
    add('eyes', eye(0.03, 1.32, 0.4, -0.007, -0.003, 0.0165, 12, 6), (x, y) => mix(0x8a5530, 0x22140e, smooth(y, 1.325, 1.375)), { outline: false });
    add('eyes', eye(0.0105, 1.15, 0.5, 0.0, 0.019, 0.026, 5, 4), 0xffffff, { outline: false });
    add(k > 0 ? 'browL' : 'browR', ball(0.0145, 7, 5).scale(3.1, 1, 1).rotateZ(k * -0.05).rotateY(k * 0.42).translate(k * 0.09, 1.434, 0.214), 0x5a3520, { outline: false });
  }
  add('head', new THREE.TorusGeometry(0.036, 0.0085, 4, 8, Math.PI * 0.8).rotateZ(Math.PI * 1.1).rotateX(0.32).translate(0, 1.262, 0.214), 0x8c3b30, { outline: false });

  // — Bras (épaulière, manche rouge, brassard de cuir, gant)
  for (const [s, k] of [['R', -1], ['L', 1]]) {
    const [ax, ay] = joints[`arm${s}`], ye = ay - BRAS, yw = ye - AVANT_BRAS;
    const plie = (p) => { const u = smooth(p.y, ye - 0.05, ye + 0.05); return [`arm${s}`, u, `fore${s}`, 1 - u]; };
    add(`arm${s}`, at(limb(ay + 0.06, yw + 0.06, [[0, 0.055], [0.12, 0.07], [0.35, 0.076], [0.55, 0.084], [0.8, 0.092], [0.93, 0.07], [1, 0.02]]), ax, 0, 0), vert(ROUGE_SOMBRE, ROUGE_CLAIR, yw, ay + 0.02), { skin: plie });
    add(`arm${s}`, at(warp(lathe([[0.112, -0.075], [0.127, -0.066], [0.114, 0.015], [0.077, 0.072], [0, 0.098]], 12), (v) => { v.x += v.y < 0 ? k * 0.012 : 0; }), ax + k * 0.012, ay + 0.0, 0), vert(ACIER_SOMBRE, ACIER_CLAIR, ay - 0.08, ay + 0.09));
    add(`fore${s}`, at(lathe([[0.06, yw + 0.015], [0.078, yw + 0.02], [0.083, yw + 0.075], [0.092, yw + 0.115], [0.072, yw + 0.12]], 12), ax, 0, 0), vert(CUIR_SOMBRE, CUIR, yw, yw + 0.12));
    // gant : poignet évasé, paume, quatre doigts refermés sur la poignée (le long de z), pouce
    add(`hand${s}`, at(lathe([[0.05, yw - 0.05], [0.064, yw - 0.035], [0.074, yw + 0.0], [0.094, yw + 0.034], [0.078, yw + 0.036]], 12), ax, 0, 0), vert(CUIR_SOMBRE, CUIR_CLAIR, yw - 0.07, yw + 0.03));
    add(`hand${s}`, at(ball(0.076, 10, 8).scale(0.86, 0.95, 1.08), ax, yw - POIGNEE, 0), vert(CUIR_SOMBRE, CUIR_CLAIR, yw - 0.16, yw - 0.02));
    for (let i = 0; i < 4; i++) add(`hand${s}`, at(ball(0.03, 6, 4).scale(1.75, 1.3, 0.84), ax - k * 0.012, yw - POIGNEE - 0.042 + Math.abs(i - 1.5) * 0.006, -0.057 + i * 0.038), vert(CUIR, CUIR_CLAIR, yw - 0.15, yw - 0.08));
    add(`hand${s}`, ball(0.027, 7, 5).scale(1, 1.9, 1.05).rotateZ(k * 0.9).translate(ax - k * 0.055, yw - 0.055, 0.045), CUIR_CLAIR);
  }

  // — Jambes et grosses bottes
  for (const [s, k] of [['R', -1], ['L', 1]]) {
    const x = X_HANCHE * k, yk = Y_HANCHE - CUISSE;
    const plie = (p) => { const u = smooth(p.y, yk - 0.05, yk + 0.05); return [`thigh${s}`, u, `shin${s}`, 1 - u]; };
    add(`thigh${s}`, at(lathe([[0.07, 0.25], [0.09, 0.3], [0.095, 0.365], [0.102, 0.43], [0.11, 0.53], [0.06, 0.64]], 10), x, 0, 0), vert(0x4a3a33, 0x7c6350, 0.26, 0.52), { skin: plie });
    add(`shin${s}`, at(lathe([[0.05, 0.075], [0.084, 0.1], [0.08, 0.15], [0.09, 0.215], [0.1, 0.262], [0.085, 0.27]], 12), x, 0, 0.0), vert(0x5a3320, 0x7d4a2b, 0.09, 0.24));
    add(`shin${s}`, at(lathe([[0.096, 0.236], [0.113, 0.232], [0.12, 0.252], [0.112, 0.296], [0.09, 0.302]], 14), x, 0, 0), vert(CUIR, CUIR_CLAIR, 0.23, 0.3));
    // pied : gros bout rond, semelle à plat
    add(`foot${s}`, at(warp(ball(1, 12, 8), (v) => {
      const t = v.z, w = t > 0 ? 0.094 + 0.014 * Math.sin(t * 3) : 0.09;
      const h = t > 0 ? 0.105 - 0.028 * t : 0.115;
      v.set(v.x * w, Math.max(0.022, 0.06 + v.y * h), v.z * (t > 0 ? 0.185 : 0.112));
      if (v.y > 0.1 && v.z < 0.05) v.y += 0.015;
      if (t > 0.45) v.y += 0.026 * (t - 0.45);
    }), x + k * 0.004, 0, 0.012), (px, y, z) => mix(CUIR_SOMBRE, z > 0.1 ? 0x93592f : 0x7d4a2b, smooth(y, 0.02, 0.12)));
    add(`foot${s}`, at(warp(new THREE.CylinderGeometry(1, 1, 0.034, 16), (v) => { v.set(v.x * 0.1, v.y + 0.017 + Math.max(0, v.z - 0.45) * 0.04, v.z * (v.z > 0 ? 0.194 : 0.12)); }), x + k * 0.004, 0, 0.012), 0x553a29);
  }

  buildSword(add);
  buildShield(add);
  buildCape(add);
  return { parts, skins };
}

const ECLAT = new THREE.Color(1.3, 1.36, 1.42); // plus clair que blanc : la lame brille même à l'ombre
function buildSword(add) {
  const [hx, hy] = joints.sword, put = (g) => at(g, hx, hy, 0);
  // lame : losange aplati, large, pointe en ogive ; facettes nettes
  const st = [[0.085, 0.05, 0.017], [0.13, 0.058, 0.018], [0.6, 0.05, 0.015], [LAME - 0.13, 0.047, 0.013], [LAME - 0.055, 0.03, 0.009], [LAME, 0, 0]];
  const pos = [], idx = [];
  for (const [z, w, e] of st) pos.push(0, w, z, e, w * 0.3, z, e, -w * 0.3, z, 0, -w, z, -e, -w * 0.3, z, -e, w * 0.3, z);
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < 6; k++) { const a = i * 6 + k, b = i * 6 + ((k + 1) % 6); idx.push(a, a + 6, b, b, a + 6, b + 6); }
  const lame = new THREE.BufferGeometry();
  lame.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  lame.setIndex(idx); lame.computeVertexNormals();
  // le tranchant est très clair, le plat légèrement bleuté : la lame se lit de loin
  add('sword', put(lame), (x, y, z) => (Math.abs(y - hy) > 0.032 || z > LAME - 0.1 ? ECLAT : mix(0xb4c6d6, 0xf4faff, smooth(z, 0.1, 0.7))), { flat: true });
  const garde = new THREE.CapsuleGeometry(0.024, 0.2, 2, 7);
  add('sword', put(warp(garde, (v) => { v.z += 0.075 + v.y * v.y * 2.4; v.x *= 1.25; const b = Math.abs(v.y) > 0.095 ? 1.3 : 1; v.x *= b; })), (x, y) => mix(LAITON_SOMBRE, LAITON, 0.4 + Math.abs(y - hy) * 6));
  add('sword', put(at(ball(0.03, 7, 4).scale(1.1, 1.1, 0.8), 0, 0, 0.083)), 0xf4c55c, { outline: false });
  add('sword', put(lathe([[0.023, -0.13], [0.026, -0.05], [0.023, 0.07]], 8).rotateX(Math.PI / 2)), CUIR_SOMBRE);
  add('sword', put(at(ball(0.039, 8, 5), 0, 0, -0.15)), (x, y, z) => mix(LAITON_SOMBRE, 0xf4c55c, smooth(y - hy, -0.03, 0.02)));
}

const RAYON_BOUCLIER = 0.335;
const bombe = (r) => 0.075 * (1 - (r / RAYON_BOUCLIER) ** 2) + 0.045; // creux du bouclier
function buildShield(add) {
  const [hx, hy] = joints.shield, R = RAYON_BOUCLIER;
  const put = (g) => at(g, hx, hy, 0);
  // profils de révolution autour de z : on tourne l'axe y vers +z
  const dish = (pts, seg = 24) => put(lathe(pts, seg).rotateX(Math.PI / 2));
  const ring = (r0, r1, n, dz = 0) => Array.from({ length: n + 1 }, (_, i) => { const r = r0 + ((r1 - r0) * i) / n; return [r, bombe(r) + dz]; });
  const usure = (a, b, c) => (x, y) => mix(b, y - hy > 0 ? c : a, Math.min(1, Math.abs(y - hy) / 0.4));
  add('shield', dish(ring(0.215, 0.05, 2)), usure(ROUGE_SOMBRE, ROUGE, ROUGE_CLAIR), { outline: false });
  add('shield', dish(ring(R - 0.02, 0.215, 2)), usure(CREME_SOMBRE, CREME, 0xfff3d2), { outline: false });
  add('shield', dish([[0.2, bombe(0.2) + 0.0], [0.212, bombe(0.21) + 0.007], [0.222, bombe(0.222) + 0.007], [0.232, bombe(0.232)]].reverse()), LAITON_SOMBRE, { outline: false });
  add('shield', put(at(new THREE.TorusGeometry(R, 0.026, 5, 24), 0, 0, bombe(R))), usure(ACIER_SOMBRE, ACIER, ACIER_CLAIR));
  add('shield', dish([[0.002, bombe(0) - 0.022], [0.12, bombe(0.12) - 0.022], [0.24, bombe(0.24) - 0.02], [R, bombe(R) - 0.014]], 24), (x, y) => mix(0x6b4226, 0xa87447, 0.5 + 0.5 * Math.sin((x - hx) * 62)), { outline: false });
  add('shield', dish([[0.062, bombe(0.06) - 0.006], [0.064, bombe(0.06) + 0.014], [0.05, bombe(0.05) + 0.028], [0.03, bombe(0) + 0.044], [0, bombe(0) + 0.052]], 12), usure(ACIER_SOMBRE, ACIER, ACIER_CLAIR));
  const H = 0.4;
  add('shield', put(leaf((x, y, v) => { const px = x * H * 1.12, py = y * H + 0.012; v.set(px, py, bombe(Math.min(R, Math.hypot(px, py))) + 0.009); })), (x, y) => (Math.abs(x - hx) < 0.004 ? CREME_SOMBRE : mix(CREME, 0xfff3d2, smooth(y - hy, -0.1, 0.2))), { outline: false });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2, r = 0.272;
    add('shield', put(at(ball(0.0165, 5, 3), Math.sin(a) * r, Math.cos(a) * r, bombe(r) + 0.004)), LAITON, { outline: false });
  }
  // dos : barre de bois et poignée
  add('shield', put(at(new THREE.BoxGeometry(0.055, 0.5, 0.028), 0, 0, 0.056)), 0x5c3820, { outline: false });
}

function buildCape(add) {
  const V = 0.93;
  const teinte = (x, y, z) => {
    const u = Math.atan2(x, -z), pli = Math.cos(u * 8.3);
    return mix(mix(ROUGE_SOMBRE, ROUGE, 0.35 + 0.65 * smooth(y, 0.5, 0.95)), pli > 0 ? ROUGE_CLAIR : ROUGE_SOMBRE, Math.abs(pli) * 0.4 * smooth(-y, -1.05, -0.65));
  };
  const skin = (p, uv) => capeSkin(uv.x, uv.y);
  add('chest', capeSheet(0, V, 14, 8, 0.007), teinte, { skin, couture: (p, uv) => uv.y > V - 0.01 });
  add('chest', capeSheet(V, 1, 20, 1, 0.011), (x, y) => mix(CREME_SOMBRE, CREME, smooth(y, 0.5, 0.56)), { skin });
  // feuille de chêne crème au milieu du dos
  const g = leaf((x, y, v) => { capePoint(-x * 0.92, 0.47 - y * 0.6, v, 0.02); });
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const P = g.attributes.position, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setXY(i, Math.atan2(P.getX(i) / 0.36, -P.getZ(i) / 0.3) / 1.13, (1.135 - P.getY(i)) / 0.6);
  add('chest', g, (x) => (Math.abs(x) < 0.003 ? CREME_SOMBRE : CREME), { skin, outline: false });
}

/** Construit le maillage puis pose les poids fins (4 os par sommet) et soude les sommets identiques. */
function createSoldierRig() {
  const bones = Object.keys(joints).map((name) => {
    const p = parents[name], j = joints[name], o = p ? joints[p] : [0, 0, 0];
    return { name, parent: p, pos: [j[0] - o[0], j[1] - o[1], j[2] - o[2]] };
  });
  const v = new THREE.Vector3(), uv = new THREE.Vector2();
  for (let i = 0; i < CAPE_COLS; i++) {
    for (let j = 1; j < CAPE_RANGS; j++) {
      capePoint(-1 + (2 * i) / (CAPE_COLS - 1), j / (CAPE_RANGS - 1), v);
      bones.push({ name: `cape${i}${j}`, pos: v.toArray() });
    }
  }
  const { parts, skins } = buildSoldier();
  const rig = buildRig(bones, parts, { outline: 0.0165, outlineColor: 0x2a1a1c, material: { rim: 0.3 } });
  const index = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const raw = rig.mesh.geometry, si = raw.attributes.skinIndex, sw = raw.attributes.skinWeight, lisse = raw.attributes.aSmooth, couleurs = raw.attributes.color, teinte = new THREE.Color();
  let k = 0;
  parts.forEach((part, n) => {
    const g = part.geo, idx = g.index, count = idx ? idx.count : g.attributes.position.count;
    const { skin, couture, facette } = skins[n];
    if (skin) {
      for (let i = 0; i < count; i++) {
        const src = idx ? idx.getX(i) : i;
        v.fromBufferAttribute(g.attributes.position, src);
        if (g.attributes.uv) uv.fromBufferAttribute(g.attributes.uv, src);
        const w = skin(v, uv);
        if (couture && couture(v, uv)) lisse.setXYZ(k + i, 0, 0, 0); // pas de trait au milieu d'une couture
        for (let c = 0; c < 4; c++) {
          si.array[(k + i) * 4 + c] = w[c * 2] ? index[w[c * 2]] : 0;
          sw.array[(k + i) * 4 + c] = w[c * 2 + 1] || 0;
        }
      }
    }
    if (facette) {
      for (let i = 0; i < count; i += 3) {
        teinte.set(facette(i / 3, v.fromBufferAttribute(g.attributes.position, idx.getX(i)).y));
        for (let c = 0; c < 3; c++) couleurs.setXYZ(k + i + c, teinte.r, teinte.g, teinte.b);
      }
    }
    k += count;
    g.dispose();
  });
  // sommets partagés : environ quatre fois moins de calcul pour le téléphone
  const welded = mergeVertices(raw, 1e-4);
  welded.boundingSphere = raw.boundingSphere;
  rig.mesh.geometry = welded;
  if (rig.outline) rig.outline.geometry = welded;
  return rig;
}

// ───────────────────────── 2. Poses et gestes ─────────────────────────
// Une pose = un tableau de nombres. Les mains sont données par leur position (repère du corps, relatif
// aux hanches) et l'orientation de l'arme ; les coudes et les genoux sont calculés (cinématique inverse).

const RACINE = 0, HANCHES = 5, BASSIN = 8, TORSE = 11, TETE = 14, EPEE = 17, EPEE_Q = 20, BOUCLIER = 24, BOUCLIER_Q = 27, PIED_D = 31, PIED_G = 36, N = 41;
const CHAMPS = { racine: RACINE, hanches: HANCHES, bassin: BASSIN, torse: TORSE, tete: TETE, piedD: PIED_D, piedG: PIED_G };

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _mat = new THREE.Matrix4(), _qq = new THREE.Quaternion();
/** Orientation d'une épée : `dir` = vers la pointe, `poing` = côté des phalanges (prolonge l'avant-bras). */
function swordQuat(dir, poing) {
  _z.fromArray(dir).normalize();
  _y.fromArray(poing).negate(); _y.addScaledVector(_z, -_y.dot(_z)).normalize();
  _x.crossVectors(_y, _z);
  return _qq.setFromRotationMatrix(_mat.makeBasis(_x, _y, _z));
}
/** Orientation du bouclier : `n` = direction vers laquelle il fait face. */
function shieldQuat(n, haut = [0, 1, 0]) {
  _z.fromArray(n).normalize();
  _y.fromArray(haut); _y.addScaledVector(_z, -_y.dot(_z)).normalize();
  _x.crossVectors(_y, _z);
  return _qq.setFromRotationMatrix(_mat.makeBasis(_x, _y, _z));
}
/** Fabrique une pose ; ce qui n'est pas précisé vient de `base` (ou 0). */
function pose(d, base = null) {
  const p = new Float32Array(N);
  if (base) p.set(base); else { p[EPEE_Q + 3] = 1; p[BOUCLIER_Q + 3] = 1; }
  for (const k in CHAMPS) if (d[k]) p.set(d[k], CHAMPS[k]);
  if (d.epee) { p.set(d.epee[0], EPEE); swordQuat(d.epee[1], d.epee[2]).toArray(p, EPEE_Q); }
  if (d.bouclier) { p.set(d.bouclier[0], BOUCLIER); shieldQuat(d.bouclier[1], d.bouclier[2]).toArray(p, BOUCLIER_Q); }
  return p;
}
const QUATS = [EPEE_Q, BOUCLIER_Q];
function normalizeQuats(p) {
  for (const q of QUATS) {
    const l = Math.hypot(p[q], p[q + 1], p[q + 2], p[q + 3]) || 1;
    p[q] /= l; p[q + 1] /= l; p[q + 2] /= l; p[q + 3] /= l;
  }
}
/** Suite de poses dans le temps, reliées par une courbe douce. `cles` : [[temps, pose, arrêt?], …]. */
function geste(cles) {
  const t = cles.map((c) => c[0]), p = cles.map((c) => Float32Array.from(c[1])), n = t.length;
  for (let i = 1; i < n; i++) {
    for (const q of QUATS) {
      let d = 0;
      for (let k = 0; k < 4; k++) d += p[i][q + k] * p[i - 1][q + k];
      if (d < 0) for (let k = 0; k < 4; k++) p[i][q + k] *= -1;
    }
  }
  const m = p.map((_, i) => {
    const v = new Float32Array(N);
    if (i > 0 && i < n - 1 && !cles[i][2]) for (let k = 0; k < N; k++) v[k] = (p[i + 1][k] - p[i - 1][k]) / (t[i + 1] - t[i - 1]);
    return v;
  });
  return { t, p, m, fin: t[n - 1] };
}
function sample(g, time, out) {
  const { t, p, m } = g, n = t.length;
  if (time <= t[0]) { out.set(p[0]); return out; }
  if (time >= t[n - 1]) { out.set(p[n - 1]); return out; }
  let i = 0;
  while (time > t[i + 1]) i++;
  const h = t[i + 1] - t[i], s = (time - t[i]) / h, s2 = s * s, s3 = s2 * s;
  const a = 2 * s3 - 3 * s2 + 1, b = (s3 - 2 * s2 + s) * h, c = -2 * s3 + 3 * s2, d = (s3 - s2) * h;
  const p0 = p[i], p1 = p[i + 1], m0 = m[i], m1 = m[i + 1];
  for (let k = 0; k < N; k++) out[k] = a * p0[k] + b * m0[k] + c * p1[k] + d * m1[k];
  normalizeQuats(out);
  return out;
}
/** Mélange `s` dans `p` avec un poids par morceau du corps. */
function mixRange(p, s, a, b, w) { for (let k = a; k < b; k++) p[k] += (s[k] - p[k]) * w; }
function mixQuat(p, s, q, w) {
  const d = p[q] * s[q] + p[q + 1] * s[q + 1] + p[q + 2] * s[q + 2] + p[q + 3] * s[q + 3], sg = d < 0 ? -1 : 1;
  for (let k = q; k < q + 4; k++) p[k] += (s[k] * sg - p[k]) * w;
}
function mixUpper(p, s, w, tete = 1) {
  mixRange(p, s, TORSE, TETE, w);
  mixRange(p, s, TETE, EPEE, w * tete);
  mixRange(p, s, EPEE, EPEE_Q, w); mixQuat(p, s, EPEE_Q, w);
  mixRange(p, s, BOUCLIER, BOUCLIER_Q, w); mixQuat(p, s, BOUCLIER_Q, w);
  normalizeQuats(p);
}
function mixAll(p, s, w) { mixRange(p, s, RACINE, TORSE, w); mixUpper(p, s, w); mixRange(p, s, PIED_D, N, w); }
function addRange(p, s, a, b, w) { for (let k = a; k < b; k++) p[k] += s[k] * w; }

// — Au repos, épée basse / en garde ; à l'arrêt puis en course —
const REPOS = pose({
  hanches: [0.012, -0.012, 0], torse: [0.02, 0.1, 0], tete: [0, 0, 0], bassin: [0, 0.08, 0],
  epee: [[-0.4, 0.655, 0.02], [-0.42, -0.6, -0.55], [0.55, -0.6, 0.0]], bouclier: [[0.505, 0.7, 0.04], [0.92, 0.12, -0.3]],
  piedD: [-0.15, 0, -0.03, 0, -0.34], piedG: [0.14, 0, 0.05, 0, 0.24],
});
// lame levée vers l'arrière, prête à partir : penchée en avant, elle passerait devant la tête du loup
const GARDE = pose({
  hanches: [0, -0.075, 0], bassin: [0.05, -0.28, 0], torse: [0.1, -0.12, 0.02], tete: [0.06, 0, 0],
  epee: [[-0.46, 1.1, 0.04], [-0.42, 0.82, -0.32], [-0.5, 0.1, 0.8]], bouclier: [[0.2, 0.93, 0.42], [0.16, 0.06, 1]],
  piedD: [-0.19, 0, -0.17, 0, -0.62], piedG: [0.16, 0, 0.19, 0, 0.1],
});
const COURSE = pose({
  racine: [0, 0, 0, 0.07, 0], hanches: [0, -0.035, 0], bassin: [0.08, 0, 0], torse: [0.3, 0, 0], tete: [0.0, 0, 0],
  epee: [[-0.43, 0.74, -0.04], [-0.5, -0.3, -0.8], [0.45, -0.65, -0.05]], bouclier: [[0.5, 0.775, 0.1], [0.9, 0.12, -0.25]],
});
const COURSE_GARDE = pose({
  racine: [0, 0, 0, 0.05, 0], hanches: [0, -0.05, 0], bassin: [0.08, 0, 0], torse: [0.27, -0.1, 0], tete: [0.0, 0, 0],
  epee: [[-0.45, 0.98, 0.03], [-0.3, 0.8, -0.28], [-0.75, -0.1, 0.5]], bouclier: [[0.25, 0.92, 0.38], [0.42, 0.06, 0.9]],
});
// l'épée passe par l'extérieur quand il se met en garde
const DEGAINE = pose({ epee: [[-0.52, 0.92, 0.14], [-0.92, 0.1, 0.1], [-0.05, -0.8, 0.5]], bouclier: [[0.36, 0.84, 0.3], [0.7, 0.1, 0.5]], hanches: [0, -0.1, 0], torse: [0.16, -0.25, 0], bassin: [0, -0.1, 0], piedD: [-0.18, 0, -0.1, 0, -0.5], piedG: [0.15, 0, 0.12, 0, 0.2] });
// au calme depuis un moment : il pose l'épée sur l'épaule
const EPAULE_EPEE = geste([[0, REPOS], [0.5, pose({ epee: [[-0.52, 0.84, 0.1], [-0.95, 0.12, -0.25], [0.2, -0.7, 0.5]] }, REPOS)], [1, pose({ epee: [[-0.37, 0.98, 0.2], [-0.2, 0.74, -0.62], [-0.55, 0.1, 0.8]] }, REPOS)]]);
const MISE_EN_GARDE = geste([[0, REPOS], [0.5, DEGAINE], [1, GARDE]]);
const MISE_EN_GARDE_COURSE = geste([[0, COURSE], [0.5, pose({ epee: [[-0.52, 0.9, 0.1], [-0.95, 0.15, -0.15], [-0.05, -0.7, 0.6]], hanches: [0, -0.05, 0], bouclier: [[0.35, 0.87, 0.27], [0.7, 0.1, 0.5]] }, COURSE)], [1, COURSE_GARDE]]);

// — Coups d'épée. hanches / bassin / pieds s'AJOUTENT à la marche ; le haut du corps remplace. —
const OUVERT = [[0.4, 0.82, 0.16], [0.85, 0.1, 0.45]]; // bouclier écarté pour laisser passer la lame
const COUPS = [
  // 0 : coup droit, de l'épaule droite vers la gauche
  geste([
    [0, pose({ epee: [[-0.42, 1.12, 0.08], [-0.1, 0.9, 0.2], [0, 0, 1]], bouclier: [[0.24, 0.93, 0.4], [0.2, 0.06, 1]], torse: [0.05, -0.3, 0] })],
    [0.09, pose({ epee: [[-0.44, 1.26, -0.1], [-0.35, 0.62, -0.68], [-0.3, 0.6, 0.6]], bouclier: [[0.27, 0.95, 0.4], [0.3, 0.05, 1]], torse: [-0.06, -0.78, 0.08], hanches: [0, 0.01, -0.05], bassin: [0, -0.2, 0], piedG: [0, 0.06, 0.05, -0.2, 0], tete: [0.04, 0.1, 0] })],
    [0.15, pose({ epee: [[-0.42, 1.14, 0.3], [-0.86, 0.36, 0.42], [0.2, -0.2, 1]], bouclier: [[0.36, 0.9, 0.28], [0.6, 0.05, 0.8]], torse: [0.1, -0.35, 0.03], hanches: [0, -0.02, 0.07], bassin: [0, -0.05, 0], piedG: [0, 0.03, 0.17, -0.1, 0], tete: [0.05, 0.05, 0] })],
    [0.206, pose({ epee: [[-0.08, 0.98, 0.5], [0.0, -0.16, 1], [1, -0.3, 0.1]], bouclier: [[0.42, 0.85, 0.12], [0.9, 0.08, 0.35]], torse: [0.2, 0.22, -0.03], hanches: [0, -0.055, 0.14], bassin: [0, 0.14, 0], piedG: [0, 0, 0.2, 0, 0], piedD: [0, 0, -0.02, 0.3, 0], tete: [0.08, 0, 0] })],
    [0.26, pose({ epee: [[0.27, 0.84, 0.36], [0.9, -0.3, 0.2], [0.3, -0.4, -1]], bouclier: [[0.44, 0.8, -0.02], [0.95, 0.1, -0.1]], torse: [0.26, 0.66, -0.06], hanches: [0.02, -0.07, 0.15], bassin: [0, 0.24, 0], piedG: [0, 0, 0.2, 0, 0], piedD: [0, 0, 0, 0.5, 0.1], tete: [0.1, 0.05, 0] })],
    [0.34, pose({ epee: [[0.3, 0.8, 0.2], [0.72, -0.28, -0.62], [0.3, -0.5, -0.6]], bouclier: [[0.45, 0.8, -0.05], [0.95, 0.1, -0.2]], torse: [0.24, 0.82, -0.06], hanches: [0.02, -0.065, 0.13], bassin: [0, 0.26, 0], piedG: [0, 0, 0.2, 0, 0], piedD: [0, 0, 0, 0.45, 0.1], tete: [0.08, 0.08, 0] }), 1],
    [0.5, pose({ epee: [[0.18, 0.86, 0.32], [0.85, 0.1, 0.0], [0.2, -0.6, 0.4]], bouclier: [[0.4, 0.84, 0.14], [0.8, 0.1, 0.4]], torse: [0.14, 0.4, 0], hanches: [0, -0.02, 0.04], bassin: [0, 0.1, 0], piedG: [0, 0.03, 0.08, 0, 0], piedD: [0, 0, 0, 0.15, 0] })],
  ]),
  // 1 : revers, de la gauche vers la droite
  geste([
    [0, pose({ epee: [[-0.25, 1.08, 0.26], [0.2, 0.9, 0.2], [0.4, 0, 1]], bouclier: [[0.3, 0.9, 0.3], [0.4, 0.06, 1]], torse: [0.08, 0.1, 0] })],
    [0.09, pose({ epee: [[0.1, 1.12, 0.36], [0.72, 0.5, -0.45], [0.7, 0.1, 0.8]], bouclier: [[0.43, 0.82, 0.06], [0.95, 0.1, 0.1]], torse: [0.02, 0.66, -0.05], hanches: [0, 0.0, -0.04], bassin: [0, 0.2, 0], piedD: [0.03, 0.06, 0.1, -0.1, 0], tete: [0.04, -0.08, 0] })],
    [0.15, pose({ epee: [[0.12, 1.06, 0.46], [0.85, 0.12, 0.5], [0.2, 0, 1]], bouclier: [[0.45, 0.8, 0.0], [0.95, 0.1, -0.1]], torse: [0.12, 0.36, -0.02], hanches: [0, -0.03, 0.07], bassin: [0, 0.08, 0], piedD: [0.05, 0.04, 0.3, -0.1, 0.2], tete: [0.05, -0.04, 0] })],
    [0.209, pose({ epee: [[-0.12, 0.98, 0.5], [0.0, -0.2, 1], [-0.7, -0.1, 0.3]], bouclier: [[0.45, 0.8, 0.0], [0.95, 0.1, -0.1]], torse: [0.18, -0.12, 0.02], hanches: [-0.02, -0.055, 0.13], bassin: [0, -0.08, 0], piedD: [0.05, 0, 0.36, 0, 0.3], piedG: [0, 0, -0.06, 0.3, 0], tete: [0.07, 0, 0] })],
    [0.26, pose({ epee: [[-0.44, 0.98, 0.3], [-0.92, 0.02, 0.2], [-0.4, -0.2, -0.8]], bouclier: [[0.42, 0.86, 0.12], [0.85, 0.1, 0.3]], torse: [0.16, -0.5, 0.06], hanches: [-0.03, -0.06, 0.13], bassin: [0, -0.2, 0], piedD: [0.05, 0, 0.36, 0, 0.3], piedG: [0, 0, -0.06, 0.45, 0], tete: [0.07, -0.04, 0] })],
    [0.34, pose({ epee: [[-0.5, 1.02, 0.08], [-0.75, 0.25, -0.6], [-0.7, 0, 0.5]], bouclier: [[0.36, 0.9, 0.24], [0.6, 0.1, 0.7]], torse: [0.1, -0.66, 0.06], hanches: [-0.03, -0.05, 0.1], bassin: [0, -0.24, 0], piedD: [0.05, 0, 0.36, 0, 0.3], piedG: [0, 0, -0.06, 0.4, 0], tete: [0.06, -0.06, 0] }), 1],
    [0.5, pose({ epee: [[-0.46, 1.06, 0.1], [-0.4, 0.75, -0.1], [-0.2, 0.1, 1]], bouclier: [[0.26, 0.93, 0.36], [0.35, 0.06, 1]], torse: [0.08, -0.35, 0.02], hanches: [0, -0.02, 0.03], bassin: [0, -0.08, 0], piedD: [0.02, 0.05, 0.14, 0, 0.1], piedG: [0, 0, 0, 0.1, 0] })],
  ]),
  // 2 : coup du haut, à la verticale, avec un petit saut
  geste([
    [0, pose({ epee: [[-0.38, 1.2, 0.1], [0, 1, 0.1], [0, 0, 1]], bouclier: [[0.24, 0.93, 0.4], [0.2, 0.06, 1]], torse: [0, -0.2, 0] })],
    [0.1, pose({ epee: [[-0.24, 1.5, -0.06], [0.1, 0.28, -0.95], [0, 1, 0.2]], bouclier: [[0.26, 1.04, 0.4], [0.3, 0.3, 1]], torse: [-0.24, -0.3, 0.04], hanches: [0, 0.055, -0.03], bassin: [-0.05, -0.1, 0], piedG: [0, 0.05, 0.05, 0.2, 0], piedD: [0, 0.04, 0.02, 0.4, 0], tete: [-0.06, 0.05, 0] })],
    [0.155, pose({ epee: [[-0.22, 1.42, 0.3], [0.05, 0.92, 0.4], [0, -0.2, 1]], bouclier: [[0.34, 0.95, 0.3], [0.6, 0.1, 0.8]], torse: [0.05, -0.1, 0.02], hanches: [0, 0.03, 0.08], bassin: [0.05, 0, 0], piedG: [0, 0.05, 0.16, -0.1, 0], piedD: [0, 0.02, 0, 0.5, 0], tete: [0.04, 0, 0] })],
    [0.2, pose({ epee: [[-0.12, 1.02, 0.52], [0.02, -0.08, 1], [0, -1, 0]], bouclier: [[0.42, 0.84, 0.14], [0.9, 0.05, 0.3]], torse: [0.36, 0.1, 0], hanches: [0, -0.07, 0.15], bassin: [0.12, 0.05, 0], piedG: [0, 0, 0.21, 0, 0], piedD: [0, 0, 0, 0.35, 0], tete: [0.02, 0, 0] })],
    [0.245, pose({ epee: [[-0.08, 0.78, 0.46], [0.03, -0.52, 0.85], [0, -0.9, -0.6]], bouclier: [[0.44, 0.8, 0.02], [0.95, 0.05, 0.0]], torse: [0.5, 0.16, 0], hanches: [0, -0.12, 0.17], bassin: [0.16, 0.08, 0], piedG: [0, 0, 0.21, 0, 0], piedD: [0, 0, 0, 0.5, 0], tete: [-0.02, 0, 0] })],
    [0.34, pose({ epee: [[-0.08, 0.76, 0.44], [0.05, -0.5, 0.85], [0, -0.9, -0.6]], bouclier: [[0.44, 0.8, 0.02], [0.95, 0.05, 0.0]], torse: [0.46, 0.16, 0], hanches: [0, -0.11, 0.15], bassin: [0.14, 0.08, 0], piedG: [0, 0, 0.21, 0, 0], piedD: [0, 0, 0, 0.45, 0], tete: [0, 0, 0] }), 1],
    [0.5, pose({ epee: [[-0.3, 0.9, 0.34], [-0.15, 0.4, 0.9], [0, -0.7, 0.6]], bouclier: [[0.34, 0.88, 0.28], [0.6, 0.06, 0.7]], torse: [0.2, -0.02, 0], hanches: [0, -0.04, 0.05], bassin: [0.04, 0, 0], piedG: [0, 0.03, 0.08, 0, 0], piedD: [0, 0, 0, 0.15, 0] })],
  ]),
];
// Entaille : grand coup remontant, du sol à droite jusqu'au ciel à gauche, le corps se déplie
const ENTAILLE = geste([
  [0, pose({ epee: [[-0.46, 0.86, 0.0], [-0.6, 0.1, -0.5], [-0.2, -1, 0.2]], bouclier: [[0.24, 0.93, 0.4], [0.2, 0.06, 1]], torse: [0.15, -0.3, 0] })],
  [0.075, pose({ epee: [[-0.44, 0.74, -0.16], [-0.42, -0.3, -0.85], [-0.4, -0.8, 0.3]], bouclier: [[0.2, 1.0, 0.42], [0.2, 0.1, 1]], torse: [0.42, -0.85, 0.16], hanches: [-0.03, -0.13, -0.04], bassin: [0.1, -0.25, 0], piedG: [0, 0.04, 0.12, -0.15, 0], tete: [-0.12, 0.12, 0] })],
  [0.12, pose({ epee: [[-0.42, 0.72, 0.26], [-0.78, -0.42, 0.42], [0.2, -0.5, 1]], bouclier: [[0.36, 0.95, 0.28], [0.65, 0.1, 0.7]], torse: [0.36, -0.42, 0.1], hanches: [0, -0.14, 0.09], bassin: [0.1, -0.05, 0], piedG: [0, 0, 0.24, 0, 0], tete: [-0.1, 0.05, 0] })],
  [0.16, pose({ epee: [[-0.06, 0.98, 0.52], [0.02, -0.02, 1], [0.8, 0.7, 0.1]], bouclier: [[0.44, 0.84, 0.06], [0.95, 0.1, 0.1]], torse: [0.14, 0.2, -0.05], hanches: [0, -0.05, 0.17], bassin: [0, 0.15, 0], piedG: [0, 0, 0.24, 0, 0], piedD: [0, 0, 0, 0.45, 0], tete: [-0.02, 0, 0] })],
  [0.215, pose({ epee: [[0.17, 1.36, 0.36], [0.62, 0.68, 0.32], [0.4, 0.5, -0.8]], bouclier: [[0.44, 0.74, -0.08], [0.95, -0.1, -0.25]], torse: [-0.12, 0.66, -0.16], hanches: [0.02, 0.045, 0.17], bassin: [-0.06, 0.3, 0], piedG: [0, 0.03, 0.24, 0.3, 0], piedD: [0, 0.02, 0.04, 0.8, 0.1], tete: [-0.12, 0.05, 0] })],
  [0.3, pose({ epee: [[0.12, 1.5, 0.18], [0.52, 0.72, -0.48], [0.3, 0.8, -0.2]], bouclier: [[0.43, 0.72, -0.12], [0.93, -0.12, -0.3]], torse: [-0.2, 0.8, -0.18], hanches: [0.02, 0.04, 0.15], bassin: [-0.08, 0.32, 0], piedG: [0, 0.0, 0.24, 0.15, 0], piedD: [0, 0.02, 0.04, 0.8, 0.1], tete: [-0.12, 0.08, 0] }), 1],
  [0.38, pose({ epee: [[0.1, 1.48, 0.18], [0.5, 0.75, -0.45], [0.3, 0.8, -0.2]], bouclier: [[0.43, 0.74, -0.08], [0.93, -0.08, -0.2]], torse: [-0.16, 0.74, -0.15], hanches: [0.02, 0.015, 0.13], bassin: [-0.05, 0.28, 0], piedG: [0, 0, 0.23, 0, 0], piedD: [0, 0, 0.03, 0.6, 0.1], tete: [-0.08, 0.06, 0] }), 1],
  [0.56, pose({ epee: [[-0.2, 1.3, 0.24], [0.0, 0.95, 0.1], [0.1, 0.1, 1]], bouclier: [[0.32, 0.88, 0.26], [0.6, 0.06, 0.7]], torse: [0.04, 0.2, 0], hanches: [0, -0.03, 0.05], bassin: [0, 0.08, 0], piedG: [0, 0.03, 0.1, 0, 0], piedD: [0, 0, 0, 0.2, 0] })],
]);

// — Bouclier levé : il s'arc-boute un court instant —
const PARADE = geste([
  [0, pose({}, GARDE)],
  [0.07, pose({ epee: [[-0.44, 0.98, -0.02], [-0.45, 0.7, -0.3], [-0.2, 0.1, 1]], bouclier: [[0.24, 0.8, 0.34], [0.3, -0.25, 1]], torse: [0.24, 0.1, 0], tete: [0.12, 0, 0], hanches: [0, -0.07, 0], piedG: [0, 0.05, 0, 0, 0] })],
  [0.17, pose({ epee: [[-0.47, 0.96, -0.1], [-0.6, 0.62, -0.4], [-0.2, 0.1, 1]], bouclier: [[0.1, 1.16, 0.47], [0.04, 0.24, 1]], torse: [-0.02, -0.3, 0], tete: [-0.04, 0, 0], hanches: [0, -0.02, 0.05], piedG: [0, 0, 0.06, 0, 0] })],
  [0.27, pose({ epee: [[-0.47, 0.96, -0.1], [-0.6, 0.62, -0.4], [-0.2, 0.1, 1]], bouclier: [[0.12, 1.06, 0.46], [0.06, 0.12, 1]], torse: [0.14, -0.22, 0], tete: [0.06, 0, 0], hanches: [0, -0.1, 0.04], piedG: [0, 0, 0.06, 0, 0] })],
  [0.42, pose({ epee: [[-0.46, 0.98, -0.04], [-0.5, 0.7, -0.3], [-0.2, 0.1, 1]], bouclier: [[0.13, 1.07, 0.46], [0.08, 0.12, 1]], torse: [0.12, -0.2, 0], tete: [0.05, 0, 0], hanches: [0, -0.07, 0.03], piedG: [0, 0, 0.04, 0, 0] })],
  [0.6, pose({}, GARDE)],
]);
// hanches et pieds de la parade s'ajoutent : pas ceux de la garde
for (const i of [0, PARADE.p.length - 1]) PARADE.p[i].fill(0, RACINE, TORSE).fill(0, PIED_D, N);
for (let i = 1; i < PARADE.m.length - 1; i++) for (let k = 0; k < N; k++) PARADE.m[i][k] = (PARADE.p[i + 1][k] - PARADE.p[i - 1][k]) / (PARADE.t[i + 1] - PARADE.t[i - 1]);

// — Tourbillon : bras tendus, lame à l'horizontale —
const TOURBILLON = pose({
  hanches: [0, -0.05, 0], bassin: [0, 0, 0], torse: [0.04, 0.32, 0], tete: [0.04, 0.12, 0],
  epee: [[-0.62, 1.0, 0.16], [-1, 0.0, -0.08], [-0.3, 0, 1]], bouclier: [[0.55, 0.98, -0.1], [0.78, 0.1, -0.62]],
  piedD: [-0.13, 0, -0.02, 0.2, -0.2], piedG: [0.13, 0, 0.02, 0.2, 0.2],
});
// — Charge : couché derrière le bouclier, épée en arrière —
const CHARGE = pose({
  racine: [0, -0.02, 0, 0.3, 0], hanches: [0, -0.06, -0.05], bassin: [0.12, -0.15, 0], torse: [0.42, -0.42, 0], tete: [-0.3, 0.05, 0],
  epee: [[-0.5, 0.86, -0.18], [-0.42, 0.12, -0.9], [-0.4, -0.7, 0.2]], bouclier: [[0.08, 0.98, 0.5], [0.05, 0.1, 1]],
});
// — Fin de charge : pieds plantés, buste en arrière (s'ajoute) —
const FREIN = geste([
  [0, pose({ racine: [0, 0, 0, 0.1, 0], hanches: [0, -0.04, 0] })],
  [0.07, pose({ racine: [0, 0, 0, -0.12, 0], hanches: [0, -0.15, -0.06], bassin: [-0.1, 0, 0], piedG: [0.02, 0, 0.22, -0.18, 0], piedD: [-0.04, 0, -0.1, 0, -0.1] })],
  [0.2, pose({ racine: [0, 0, 0, -0.05, 0], hanches: [0, -0.13, 0], piedG: [0.02, 0, 0.22, 0, 0], piedD: [-0.04, 0, -0.1, 0.1, -0.1] })],
  [0.55, pose({})],
]);

// — Mort : il encaisse, plie, bascule en arrière et reste étendu —
const MORT = geste([
  [0, pose({}, GARDE)],
  [0.12, pose({ racine: [0, 0, -0.03, -0.12, 0.03], hanches: [0, -0.06, -0.02], bassin: [-0.05, 0.1, 0], torse: [-0.3, 0.35, 0.08], tete: [-0.4, 0.2, 0.05], epee: [[-0.52, 1.1, 0.1], [-0.5, 0.75, 0.1], [0, -0.2, 1]], bouclier: [[0.42, 0.9, 0.26], [0.75, 0.2, 0.6]], piedD: [-0.17, 0.02, -0.18, 0.1, -0.5], piedG: [0.16, 0, 0.1, 0, 0.15] })],
  [0.42, pose({ racine: [0, 0, -0.06, -0.1, -0.03], hanches: [0, -0.2, -0.02], bassin: [0.05, 0, 0], torse: [0.36, -0.05, -0.04], tete: [0.5, 0, -0.1], epee: [[-0.46, 0.72, 0.14], [-0.5, -0.35, 0.6], [0, -1, 0]], bouclier: [[0.44, 0.72, 0.1], [0.92, 0.1, 0.2]], piedD: [-0.17, 0, -0.16, 0.2, -0.5], piedG: [0.16, 0, 0.08, 0, 0.2] })],
  [0.66, pose({ racine: [0, 0.03, -0.12, -0.68, 0.03], hanches: [0, -0.13, 0], bassin: [0, 0, 0], torse: [0.1, 0.05, 0.04], tete: [0.4, 0.05, 0.08], epee: [[-0.56, 0.98, 0.16], [-0.8, 0.2, 0.4], [0, -0.3, 1]], bouclier: [[0.56, 0.92, 0.18], [0.5, 0.2, 0.9]], piedD: [-0.19, 0.0, -0.02, -0.3, -0.5], piedG: [0.18, 0, 0.12, -0.4, 0.3] })],
  [0.83, pose({ racine: [0, 0.2, -0.17, -1.5, 0], hanches: [0, -0.02, 0], torse: [0.02, 0, 0], tete: [0.4, 0, 0.1], epee: [[-0.62, 1.1, -0.02], [-0.72, 0.3, 0.02], [-0.3, 0.8, -0.1]], bouclier: [[0.56, 0.98, -0.02], [0.24, 0.05, 1]], piedD: [-0.19, 0.03, 0.2, -0.9, -0.5], piedG: [0.18, 0.07, 0.24, -1.0, 0.4] }), 1],
  [0.95, pose({ racine: [0, 0.225, -0.17, -1.42, 0], hanches: [0, -0.02, 0], torse: [0.1, 0, 0], tete: [0.62, 0.1, 0.12], epee: [[-0.6, 1.08, 0.05], [-0.72, 0.36, 0.1], [-0.3, 0.8, -0.1]], bouclier: [[0.55, 0.96, 0.05], [0.3, 0.05, 1]], piedD: [-0.19, 0.0, 0.22, -0.8, -0.55], piedG: [0.18, 0.02, 0.27, -0.9, 0.45] })],
  [1.1, pose({ racine: [0, 0.208, -0.17, -1.52, 0], hanches: [0, -0.02, 0], torse: [0.04, 0, 0.02], tete: [0.4, 0.26, 0.16], epee: [[-0.62, 1.1, -0.04], [-0.72, 0.34, 0.0], [-0.3, 0.8, -0.1]], bouclier: [[0.56, 0.98, -0.03], [0.22, 0.05, 1]], piedD: [-0.2, 0.0, 0.22, -0.85, -0.6], piedG: [0.19, 0.0, 0.27, -0.9, 0.5] }), 1],
  [1.6, pose({ racine: [0, 0.206, -0.17, -1.53, 0], hanches: [0, -0.02, 0], torse: [0.04, 0, 0.02], tete: [0.42, 0.36, 0.18], epee: [[-0.62, 1.1, -0.05], [-0.72, 0.34, 0.0], [-0.3, 0.8, -0.1]], bouclier: [[0.56, 0.98, -0.04], [0.2, 0.05, 1]], piedD: [-0.2, 0.0, 0.22, -0.85, -0.7], piedG: [0.19, 0.0, 0.27, -0.9, 0.6] }), 1],
]);
// — Il se relève : un genou à terre, appuyé sur l'épée, puis debout —
const RELEVE = geste([
  [0, pose({ hanches: [0, -0.3, -0.02], bassin: [0.1, 0, 0], torse: [0.5, 0, 0], tete: [0.6, 0, 0], epee: [[-0.24, 1.2, 0.4], [0, -1, 0.03], [0.1, 0, 1]], bouclier: [[0.46, 0.78, 0.14], [0.9, 0.1, 0.3]], piedD: [-0.14, 0.08, -0.3, 1.1, -0.1], piedG: [0.16, 0, 0.2, 0, 0.1] })],
  [0.22, pose({ hanches: [0, -0.31, 0], bassin: [0.12, 0, 0], torse: [0.54, 0, 0], tete: [0.5, 0, 0], epee: [[-0.24, 1.2, 0.4], [0, -1, 0.03], [0.1, 0, 1]], bouclier: [[0.46, 0.78, 0.14], [0.9, 0.1, 0.3]], piedD: [-0.14, 0.08, -0.3, 1.1, -0.1], piedG: [0.16, 0, 0.2, 0, 0.1] })],
  [0.55, pose({ hanches: [0, -0.12, 0.06], bassin: [0.1, 0, 0], torse: [0.4, 0, 0], tete: [0.1, 0, 0], epee: [[-0.28, 1.04, 0.36], [-0.15, -0.95, 0.1], [0, 0, 1]], bouclier: [[0.45, 0.78, 0.12], [0.9, 0.1, 0.2]], piedD: [-0.15, 0.02, -0.18, 0.5, -0.2], piedG: [0.15, 0, 0.16, 0, 0.15] })],
  [0.85, pose({ hanches: [0, 0.0, 0.0], torse: [-0.08, 0.1, 0], tete: [-0.1, 0, 0], epee: [[-0.42, 0.74, 0.14], [-0.5, -0.6, 0.2], [0, -0.7, 0.5]], bouclier: [[0.44, 0.76, 0.05], [0.92, 0.12, -0.2]], piedD: [-0.15, 0, -0.03, 0, -0.34], piedG: [0.14, 0, 0.05, 0, 0.24] })],
  [1.15, pose({}, REPOS)],
]);

// ───────────────────────── 3. Le personnage vivant ─────────────────────────

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const FERMER_MAIN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const TOURS = 6; // tours complets pendant le Tourbillon : il finit exactement face à son cap

/** Angle du Tourbillon à l'instant t : il se lance, tourne à vitesse constante, puis freine. */
function whirlAngle(t) {
  const T = SORTS.tourbillon.duree, a = 0.26, b = 0.45, w = (TOURS * TAU) / (T - (a + b) / 2);
  if (t <= a) return (w * t * t) / (2 * a);
  if (t <= T - b) return w * (t - a / 2);
  const r = Math.max(0, T - t);
  return TOURS * TAU - (w * r * r) / (2 * b);
}

/**
 * Crée le soldat.
 * update(dt, state) place le groupe et choisit l'animation ; onEvent(e, state) pour chaque événement du jeu.
 */
export function createHero() {
  const rig = createSoldierRig();
  const { group, bones } = rig;
  group.name = 'soldat';
  bones.shield.quaternion.copy(FERMER_MAIN).invert();

  // pose en cours, pose précédente (départ des enchaînements), brouillons
  const P = new Float32Array(N), S = new Float32Array(N), B = new Float32Array(N), avant = new Float32Array(N), depart = new Float32Array(N), ajout = new Float32Array(N), ajoutVoulu = new Float32Array(N);
  avant.set(REPOS);
  let time = 0, phase = 0, idle = 0, lastX = NaN, lastZ = 0, lastYaw = 0;
  let speed = 0, move = 0, run = 0, garde = 0, dirX = 0, dirZ = 1, basYaw = 0, recule = false, virage = 0, elan = 0;
  let souffleT = 0, regard = 0, epaule = 0, arriere = 0;
  let spin = 0, tourne = 0, fonce = 0, vivant = true;
  let blow = null, coup = null, coupT = 9, coupFondu = 1;
  let paradeT = 9, freinT = 9, morT = 0, releveT = 9;
  let flash = 0, grimace = 0, clin = 2, doux = 1;
  // petites secousses à ressort : [buste avant/arrière, buste gauche/droite, hanches, bouclier]
  const choc = new Float32Array(4), chocV = new Float32Array(4);
  // rotation sur place, pied droit puis gauche : cap au sol, cap quitté, avancée du petit pas (1 = posé)
  const ancre = [0, 0], repart = [0, 0], pasT = [1, 1];
  /** Dernier pied posé, pour la poussière : n augmente à chaque pas. */
  const step = { n: 0, x: 0, z: 0, side: 1 };

  // vecteurs réutilisés : rien n'est créé pendant le jeu
  const rootQ = new THREE.Quaternion(), rootP = new THREE.Vector3(), hipsQ = new THREE.Quaternion(), hipsP = new THREE.Vector3();
  const chestQ = new THREE.Quaternion(), chestP = new THREE.Vector3(), q = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), hq = new THREE.Quaternion();
  const e = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), pole = new THREE.Vector3(), end = new THREE.Vector3();
  const vx = new THREE.Vector3(), vy = new THREE.Vector3(), vz = new THREE.Vector3(), elbow = new THREE.Vector3(), M = new THREE.Matrix4();
  const coude = [new THREE.Vector3(-0.7, -0.3, -0.6), new THREE.Vector3(0.7, -0.3, -0.6)]; // direction du pli, adoucie
  const cheville = [new THREE.Vector3(), new THREE.Vector3()];
  const euler = (out, x, y, z) => out.setFromEuler(e.set(x, y, z, 'YXZ'));

  /** Deux segments articulés de `from` vers `to`. `sens` : 1 = le pli va vers l'avant (genou), −1 = coude. */
  function solve(from, to, l1, l2, sens) {
    vz.subVectors(to, from);
    const len = Math.min(l1 + l2 - 0.0015, Math.max((l1 + l2) * 0.42, vz.length()));
    vz.normalize();
    end.copy(from).addScaledVector(vz, len);
    const cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    pole.addScaledVector(vz, -pole.dot(vz)).normalize();
    elbow.copy(from).addScaledVector(vz, l1 * cos).addScaledVector(pole, l1 * sin);
    orient(from, elbow, sens, q1);
    orient(elbow, end, sens, q2);
  }
  function orient(from, to, sens, out) {
    vy.subVectors(from, to).normalize();
    vx.copy(pole).multiplyScalar(sens);
    vx.crossVectors(vy, vx).normalize();
    b.crossVectors(vx, vy);
    out.setFromRotationMatrix(M.makeBasis(vx, vy, b));
  }

  /** Le mouvement des pieds : le pied posé recule exactement à la vitesse du sol. */
  function foot(o, k, p, amp, D, appui, haut, yaw, fwd) {
    p -= Math.floor(p);
    let along, y = 0, pitch;
    if (p < appui) {
      const u = p / appui;
      along = amp - p * D;
      pitch = u < 0.18 ? -0.22 * (1 - u / 0.18) : u > 0.5 ? 0.95 * ((u - 0.5) / 0.5) ** 1.6 : 0;
    } else {
      const u = (p - appui) / (1 - appui), u2 = u * u, u3 = u2 * u, tan = -Math.min(1.4, D * (1 - appui) * 0.55);
      const back = amp - appui * D;
      along = (2 * u3 - 3 * u2 + 1) * back + (u3 - 2 * u2 + u) * tan + (-2 * u3 + 3 * u2) * amp + (u3 - u2) * tan;
      const l = Math.sin(Math.PI * Math.pow(u, 0.8));
      y = haut * l * (1.15 - 0.45 * u);
      pitch = u < 0.3 ? 0.95 + 0.25 * Math.sin((u / 0.3) * Math.PI) : 0.95 + (-0.22 - 0.95) * smooth(u, 0.3, 0.92);
    }
    // en reculant ou de côté, le pied se déroule moins
    pitch *= pitch > 0 ? 0.35 + 0.65 * clamp01(fwd) : clamp01(fwd);
    const side = 0.088 * k, cy = Math.cos(yaw), sy = Math.sin(yaw);
    S[o] = side * cy + dirX * along;
    S[o + 1] = y;
    S[o + 2] = -side * sy + dirZ * along - sy * k * 0.065 * Math.abs(dirX);   // de côté, les jambes se croisent sans se toucher
    S[o + 3] = pitch;
    S[o + 4] = yaw + 0.1 * k;
  }

  function update(dt, state) {
    const h = state.hero, map = state.map;
    time += dt;
    // — Ce qui a bougé depuis la dernière image —
    if (!(Math.abs(h.x - lastX) + Math.abs(h.z - lastZ) < 5)) { lastX = h.x; lastZ = h.z; lastYaw = h.yaw; cape.ready = false; }
    const mx = h.x - lastX, mz = h.z - lastZ, dist = Math.hypot(mx, mz), inv = dt > 1e-5 ? 1 / dt : 0;
    const yawRate = wrap(h.yaw - lastYaw) * inv;
    lastX = h.x; lastZ = h.z; lastYaw = h.yaw;
    const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw), charging = !!h.charge, whirling = !!h.whirl;
    const v = Math.min(dist * inv, charging ? 30 : 9), before = speed;
    speed += (v - speed) * ease(dt, charging ? 40 : 20);
    if (dist > 1e-4 && speed > 0.15) {
      const k = ease(dt, 16);
      dirX += ((mx * cy - mz * sy) / dist - dirX) * k;
      dirZ += ((mx * sy + mz * cy) / dist - dirZ) * k;
    }
    const moveAvant = move;
    move += (smooth(speed, 0.12, 0.9) - move) * ease(dt, 18);
    run += (smooth(speed, 1.7, 4.4) - run) * ease(dt, 12);
    elan += (THREE.MathUtils.clamp((speed - before) * inv * 0.012, -0.22, 0.2) * (charging ? 0 : 1) - elan) * ease(dt, 9);
    virage += (THREE.MathUtils.clamp(yawRate, -6, 6) * Math.min(speed, 6) * 0.0065 - virage) * ease(dt, 9);

    // — Changements d'état —
    if (h.alive !== vivant) {
      vivant = h.alive;
      depart.set(avant);
      if (vivant) { releveT = 0; cape.ready = false; blow = null; coupT = 9; } else { morT = 0; blow = null; coupT = 9; paradeT = freinT = releveT = 9; }
    }
    if (h.blow && h.blow !== blow) {
      blow = h.blow; coupT = 0; coupFondu = 0; depart.set(avant);
      coup = blow.kind === 'entaille' ? ENTAILLE : COUPS[blow.variant % 3];
    }
    coupT = h.blow ? h.blow.t : coupT + dt;
    paradeT += dt; freinT += dt;
    const combat = h.alive && (h.inCombat || h.targetId != null || charging || whirling);
    garde += combat ? Math.min(1 - garde, dt * 5.5) : -Math.min(garde, dt * 2.2);

    // — Pose de base : repos ou garde, à l'arrêt ou en mouvement —
    const g = garde * garde * (3 - 2 * garde);
    sample(MISE_EN_GARDE, g, P);
    sample(MISE_EN_GARDE_COURSE, g, S);
    const marche = Math.max(run, move * (0.35 + 0.35 * g));
    mixRange(P, S, RACINE, TORSE, move);
    mixUpper(P, S, marche);

    // — Jambes —
    const fwd = dirZ, angle = Math.atan2(dirX, dirZ);
    recule = Math.abs(angle) > (recule ? 1.65 : 1.83);        // un pas de côté pur (1,57) donne toujours la même posture
    arriere += ((recule ? 1 : 0) - arriere) * ease(dt, 12);
    const lat = recule ? wrap(angle + Math.PI) : angle;
    const wantYaw = THREE.MathUtils.clamp(lat, -1.15, 1.15) * 0.78 * Math.min(1, move * 1.2) * (whirling ? 0 : 1);
    basYaw += (wantYaw - basYaw) * ease(dt, 13);
    const side = Math.abs(Math.sin(angle));
    let D = speed < 8 ? 0.72 + 0.235 * Math.min(speed, 6) - 0.32 * side * run : 7.2; // distance d'un cycle (deux pas)
    const amp = Math.min(0.32, 0.17 + 0.03 * speed) * (1 - 0.18 * side), appui = Math.min(0.62, (2 * amp) / D);
    const old = phase;
    phase += dist / D;
    if (Math.floor(old * 2) !== Math.floor(phase * 2) && move > 0.4 && vivant) {
      step.side = Math.floor(phase * 2) % 2 ? 1 : -1;
      step.x = h.x + cy * 0.1 * step.side; step.z = h.z - sy * 0.1 * step.side; step.n++;
    }
    const haut = 0.055 + 0.125 * run, w0 = phase * TAU;
    foot(PIED_D, -1, phase, amp, D, appui, haut, basYaw, fwd);
    foot(PIED_G, 1, phase + 0.5, amp, D, appui, haut, basYaw, fwd);
    mixRange(P, S, PIED_D, N, move);
    // il se replace à petits pas quand il tourne sur place ou s'arrête
    P[PIED_D + 1] += 0.035 * clamp01(Math.abs(move - moveAvant) * inv / 9);
    // un pied posé garde sa place et son cap au sol ; quand le corps a trop tourné, il se lève et se repose, l'un après l'autre
    const plante = vivant && !whirling && !charging ? 1 - move : 0;
    for (let i = 0; i < 2; i++) {
      const o = i ? PIED_G : PIED_D;
      if (plante < 0.02) { ancre[i] = h.yaw; pasT[i] = 1; continue; }
      if (pasT[i] < 1) {
        const but = h.yaw + THREE.MathUtils.clamp(yawRate * 0.1, -0.3, 0.3);   // il se repose un peu en avance
        pasT[i] = Math.min(1, pasT[i] + dt / 0.16);
        ancre[i] = repart[i] + wrap(but - repart[i]) * smooth(pasT[i], 0, 1);
      } else if (pasT[1 - i] >= 1) {
        const ecart = Math.abs(wrap(ancre[i] - h.yaw));
        if (ecart > (Math.abs(yawRate) > 0.2 ? 0.35 : 0.12) && ecart >= Math.abs(wrap(ancre[1 - i] - h.yaw)) - 1e-6) { pasT[i] = 0; repart[i] = ancre[i]; }
      }
      const t = THREE.MathUtils.clamp(wrap(ancre[i] - h.yaw), -0.9, 0.9) * plante, ct = Math.cos(t), st = Math.sin(t), x = P[o], z = P[o + 2];
      P[o] = x * ct + z * st; P[o + 2] = z * ct - x * st; P[o + 4] += t;
      if (pasT[i] < 1) P[o + 1] += 0.05 * plante * Math.sin(Math.PI * pasT[i]);
    }

    // hanches et buste portés par la foulée (le buste tourne à l'opposé du bassin)
    const appuiMid = w0 * 2 - appui * TAU, bob = Math.cos(appuiMid), amorti = move * (1 - fonce * 0.3);
    P[HANCHES + 1] -= amorti * (0.012 + 0.038 * run) * (0.25 + bob);
    P[HANCHES] -= amorti * 0.022 * Math.cos(w0 - appui * Math.PI) * (1 - 0.4 * run);
    P[BASSIN + 1] += basYaw + amorti * (0.12 + 0.12 * run) * Math.cos(w0 - 0.2) * clamp01(0.4 + fwd);
    P[BASSIN + 2] += amorti * 0.055 * Math.cos(w0 - appui * Math.PI);
    P[TORSE + 1] -= basYaw * 0.85 + amorti * (0.2 + 0.24 * run) * Math.cos(w0 - 0.25) * (1 - 0.4 * g);
    P[TORSE + 2] -= amorti * 0.05 * Math.cos(w0 - appui * Math.PI);
    P[TORSE] += amorti * run * 0.035 * bob - 0.22 * run * arriere * move;
    P[TETE] -= amorti * run * 0.03 * bob;
    P[RACINE + 3] += elan; P[RACINE + 4] -= virage;
    const bras = amorti * (1 - 0.6 * g) * (0.05 + 0.09 * run) * Math.cos(w0 - 0.1);
    P[EPEE + 2] -= bras; P[EPEE + 1] += Math.abs(bras) * 0.3 + amorti * run * 0.02 * bob;
    P[BOUCLIER + 2] += bras; P[BOUCLIER + 1] += amorti * run * 0.02 * bob;

    // respiration, balancement, regard au loin de temps en temps
    souffleT += dt * (2.1 + 1.2 * garde);
    const calme = 1 - move, souffle = Math.sin(souffleT);
    idle = move > 0.1 || combat ? 0 : idle + dt;
    P[TORSE] += calme * 0.022 * souffle; P[TETE] -= calme * 0.02 * souffle;
    P[EPEE + 1] += calme * 0.008 * souffle; P[BOUCLIER + 1] += calme * 0.009 * souffle;
    const appuiPied = Math.sin(time * 0.75) * calme * (1 - g);
    P[HANCHES] += 0.022 * appuiPied; P[BASSIN + 2] += 0.03 * appuiPied; P[TORSE + 2] -= 0.035 * appuiPied;
    const cyc = idle % 8.5, cyc2 = idle % 21;
    regard += ((smooth(cyc, 2.6, 3.1) - smooth(cyc, 4.1, 4.5) * 2 + smooth(cyc, 5.7, 6.2)) * calme - regard) * ease(dt, 9);
    epaule += (smooth(cyc2, 8.6, 9.4) - smooth(cyc2, 17, 17.8) - epaule) * ease(dt, idle ? 9 : 13);
    if (epaule > 0.003) {
      sample(EPAULE_EPEE, epaule, S);
      const w = smooth(epaule, 0, 0.12);
      mixRange(P, S, EPEE, EPEE_Q, w); mixQuat(P, S, EPEE_Q, w); normalizeQuats(P);
    }
    P[TETE + 1] += 0.75 * regard; P[TORSE + 1] += 0.14 * regard; P[TETE] -= 0.05 * Math.abs(regard);
    // en garde : petit rebond sur les jambes
    const saute = Math.abs(Math.sin(time * 4.4)) * calme * g;
    P[HANCHES + 1] += 0.026 * saute - 0.012 * g * calme; P[PIED_D + 3] += 0.16 * saute; P[EPEE + 2] += 0.012 * Math.sin(time * 4.4) * calme * g;

    ajoutVoulu.fill(0);
    // — Coup d'épée : le haut du corps remplace, hanches et pieds s'ajoutent —
    let frappe = 0;
    if (coup && coupT < coup.fin + 0.24 && vivant && !whirling) {
      coupFondu = Math.min(1, coupFondu + dt / 0.06);
      frappe = 1 - smooth(coupT, coup.fin - 0.08, coup.fin + 0.24);
      sample(coup, coupT, S);
      if (coupFondu < 1) { B.set(depart); mixUpper(B, S, coupFondu); addRange(ajoutVoulu, S, RACINE, TORSE, frappe); addRange(ajoutVoulu, S, PIED_D, N, frappe * (1 - move)); S.set(B); } else { addRange(ajoutVoulu, S, RACINE, TORSE, frappe); addRange(ajoutVoulu, S, PIED_D, N, frappe * (1 - move)); }
      S[TORSE + 1] -= basYaw * 0.8;
      mixUpper(P, S, frappe);
    }
    // — Bouclier levé —
    if (paradeT < PARADE.fin && vivant) {
      const w = smooth(paradeT, 0, 0.07) * (1 - smooth(paradeT, PARADE.fin - 0.16, PARADE.fin)), libre = (1 - frappe) * w;
      sample(PARADE, paradeT, S);
      mixRange(P, S, TORSE, EPEE, libre);
      mixRange(P, S, EPEE, EPEE_Q, libre); mixQuat(P, S, EPEE_Q, libre);
      mixRange(P, S, BOUCLIER, BOUCLIER_Q, w); mixQuat(P, S, BOUCLIER_Q, w);
      normalizeQuats(P);
      addRange(ajoutVoulu, S, RACINE, TORSE, w * (1 - tourne)); addRange(ajoutVoulu, S, PIED_D, N, libre * (1 - move));
    }
    // — Tourbillon —
    tourne += ((whirling ? 1 : 0) - tourne) * ease(dt, whirling ? 24 : 13);
    if (whirling) spin = whirlAngle(h.whirl.t); else if (spin) { spin = wrap(spin); spin *= Math.exp(-dt * 14); if (Math.abs(spin) < 1e-3) spin = 0; }
    if (tourne > 0.002) {
      S.set(TOURBILLON);
      const pas = Math.sin(spin * 2 + 0.6);
      S[PIED_D + 1] = 0.075 * Math.max(0, pas); S[PIED_G + 1] = 0.075 * Math.max(0, -pas);
      S[PIED_D + 3] = 0.25 + 0.4 * Math.max(0, pas); S[PIED_G + 3] = 0.25 + 0.4 * Math.max(0, -pas);
      S[HANCHES + 1] += 0.018 * Math.abs(pas);
      mixRange(P, S, RACINE, TORSE, tourne); mixUpper(P, S, tourne); mixRange(P, S, PIED_D, N, tourne);
      // tout le corps penche vers où il se déplace
      P[RACINE + 3] += tourne * dirZ * Math.min(0.14, speed * 0.026); P[RACINE + 4] -= tourne * dirX * Math.min(0.14, speed * 0.026);
    }
    // — Charge —
    fonce += ((charging ? 1 : 0) - fonce) * ease(dt, charging ? 26 : 20);
    if (fonce > 0.002) {
      S.set(CHARGE);
      S[HANCHES + 1] += 0.02 - 0.08 * bob; S[EPEE + 2] += 0.05 * Math.sin(w0); S[TORSE + 1] += 0.1 * Math.cos(w0);
      mixRange(P, S, RACINE, TORSE, fonce); mixUpper(P, S, fonce * (1 - frappe));
    }
    if (freinT < FREIN.fin && vivant) { sample(FREIN, freinT, S); addRange(ajoutVoulu, S, RACINE, TORSE, 1 - move * 0.7); addRange(ajoutVoulu, S, PIED_D, N, 1 - move); }

    // les ajouts sont légèrement filtrés : aucun à-coup quand deux gestes s'enchaînent
    const kA = ease(dt, 55);
    for (let i = 0; i < N; i++) ajout[i] += (ajoutVoulu[i] - ajout[i]) * kA;
    addRange(P, ajout, RACINE, TORSE, 1); addRange(P, ajout, PIED_D, N, 1);

    // — Relevé, puis mort : tout le corps —
    if (releveT < RELEVE.fin) {
      releveT += dt * (1 + 2.2 * move);
      sample(RELEVE, releveT, S);
      mixAll(P, S, (1 - smooth(releveT, RELEVE.fin - 0.25, RELEVE.fin)) * (1 - 0.8 * move));
    }
    if (!vivant) {
      morT = Math.max(morT + dt, 0);
      sample(MORT, Math.max(h.deadT, 0), S);
      const w = smooth(morT, 0, 0.1);
      if (w < 1) { B.set(depart); mixAll(B, S, w); P.set(B); } else P.set(S);
    }
    avant.set(P);

    // — Secousses (coups reçus, coups bloqués) —
    for (let left = dt; left > 1e-6;) {
      const s = Math.min(left, 1 / 90); left -= s;
      for (let i = 0; i < 4; i++) { chocV[i] += (-340 * choc[i] - 21 * chocV[i]) * s; choc[i] += chocV[i] * s; }
    }
    const kc = vivant ? 1 : 0.3;
    P[TORSE] -= choc[0] * kc; P[TORSE + 1] += choc[1] * kc; P[TETE] -= choc[0] * 0.7 * kc; P[TETE + 1] += choc[1] * 0.6 * kc; P[TETE + 2] += choc[1] * 0.5 * kc;
    P[HANCHES + 1] -= choc[2] * kc; P[HANCHES + 2] -= Math.abs(choc[0]) * 0.12 * kc;
    P[BOUCLIER + 2] -= choc[3] * kc; P[BOUCLIER + 1] += choc[3] * 0.25 * kc;

    group.position.set(h.x, map.height(h.x, h.z), h.z);
    group.rotation.y = h.yaw;
    doux = ease(dt, 28);
    solveBody(map, h);
    face(dt);
    group.updateMatrixWorld(true);
    cape.update(dt, group.position.y, mx * inv, mz * inv);
  }

  /** Transforme la pose P en rotations d'os. */
  function solveBody(map, h) {
    const sy = Math.sin(h.yaw), cy = Math.cos(h.yaw), cs = Math.cos(spin), ss = Math.sin(spin);
    rootQ.setFromAxisAngle(a.set(1, 0, 0), P[RACINE + 3]);
    rootQ.multiply(q.setFromAxisAngle(a.set(0, 0, 1), P[RACINE + 4])).multiply(q.setFromAxisAngle(a.set(0, 1, 0), spin));
    rootP.set(P[RACINE], P[RACINE + 1], P[RACINE + 2]);
    // bassin
    euler(hq, P[BASSIN], P[BASSIN + 1], P[BASSIN + 2]);
    bones.hips.quaternion.copy(hq);
    bones.hips.position.set(P[HANCHES], Y_HANCHE + P[HANCHES + 1], P[HANCHES + 2]);
    hipsQ.multiplyQuaternions(rootQ, hq);
    // chevilles : position voulue selon le déroulé du pied et la pente du sol
    let drop = 0;
    for (let i = 0; i < 2; i++) {
      const o = i ? PIED_G : PIED_D, k = i ? 1 : -1, fx = P[o] * cs + P[o + 2] * ss, fz = -P[o] * ss + P[o + 2] * cs;
      const pitch = P[o + 3], yaw = P[o + 4] + spin, sp = Math.sin(pitch), cp = Math.cos(pitch), piv = pitch > 0 ? 0.11 + 0.055 * smooth(pitch, 0, 0.7) : -0.075;
      const gy = vivant ? map.height(h.x + fx * cy + fz * sy, h.z - fx * sy + fz * cy) - map.height(h.x, h.z) : 0;
      const ay = CHEVILLE * cp + piv * sp, az = CHEVILLE * sp - piv * cp + piv;
      cheville[i].set(fx + Math.sin(yaw) * az, P[o + 1] + ay + gy, fz + Math.cos(yaw) * az);
      a.set(X_HANCHE * k, 0, 0).applyQuaternion(hipsQ).add(b.copy(bones.hips.position).applyQuaternion(rootQ)).add(rootP);
      const dx = cheville[i].x - a.x, dz = cheville[i].z - a.z, L = CUISSE + TIBIA - 0.003, r2 = L * L - dx * dx - dz * dz;
      const top = cheville[i].y + Math.sqrt(Math.max(0.03, r2));
      if (vivant) drop = Math.min(drop, Math.max(-0.12, top - a.y));   // pied levé compris : sinon tout le corps tombe quand il se pose
    }
    rootP.y += drop; // les hanches descendent juste ce qu'il faut pour que le pied touche le sol
    bones.root.position.copy(rootP);
    bones.root.quaternion.copy(rootQ);
    hipsP.copy(bones.hips.position).applyQuaternion(rootQ).add(rootP);
    for (let i = 0; i < 2; i++) {
      const s = i ? 'L' : 'R', o = i ? PIED_G : PIED_D, k = i ? 1 : -1, yaw = P[o + 4] + spin;
      a.set(X_HANCHE * k, 0, 0).applyQuaternion(hipsQ).add(hipsP);
      pole.set(k * 0.12, 0, 1).applyQuaternion(hipsQ);
      pole.x += Math.sin(yaw) * 0.8; pole.z += Math.cos(yaw) * 0.8;
      solve(a, cheville[i], CUISSE, TIBIA, 1);
      bones[`thigh${s}`].quaternion.copy(hipsQ).invert().multiply(q1);
      bones[`shin${s}`].quaternion.copy(q1).invert().multiply(q2);
      euler(q, P[o + 3], yaw, 0);
      bones[`foot${s}`].quaternion.copy(q2).invert().multiply(q);
    }
    // colonne : la torsion se partage entre le ventre et la poitrine
    euler(bones.spine.quaternion, P[TORSE] * 0.45, P[TORSE + 1] * 0.45, P[TORSE + 2] * 0.45);
    euler(bones.chest.quaternion, P[TORSE] * 0.55, P[TORSE + 1] * 0.55, P[TORSE + 2] * 0.55);
    chestP.copy(bones.spine.position).applyQuaternion(hipsQ).add(hipsP);
    chestQ.multiplyQuaternions(hipsQ, bones.spine.quaternion);
    chestP.add(a.copy(bones.chest.position).applyQuaternion(chestQ));
    chestQ.multiply(bones.chest.quaternion);
    // la tête garde son cap pendant que le buste tourne
    euler(q, P[TETE], P[TETE + 1], P[TETE + 2]);
    bones.head.quaternion.copy(chestQ).invert().multiply(rootQ).multiply(q);
    arm('R', -1, EPEE, EPEE_Q);
    arm('L', 1, BOUCLIER, BOUCLIER_Q);
  }

  function arm(s, k, o, oq) {
    hq.set(P[oq], P[oq + 1], P[oq + 2], P[oq + 3]).normalize();
    c.set(P[o] + P[HANCHES], P[o + 1] + P[HANCHES + 1], P[o + 2] + P[HANCHES + 2]);
    if (k > 0) { c.add(a.set(0, 0, -0.075).applyQuaternion(hq)); hq.multiply(FERMER_MAIN); }
    c.add(a.set(0, POIGNEE, 0).applyQuaternion(hq)); // du poing vers le poignet
    c.applyQuaternion(rootQ).add(rootP);
    hq.premultiply(rootQ);
    const bone = bones[`arm${s}`], rest = rig.rest[`arm${s}`].pos, reach = BRAS + AVANT_BRAS;
    a.copy(rest).applyQuaternion(chestQ).add(chestP);
    // l'épaule avance un peu quand le bras se tend
    b.subVectors(c, a);
    const over = b.length() - reach * 0.96;
    if (over > 0) { b.setLength(Math.min(over, 0.055)); a.add(b); }
    bone.position.copy(a).sub(chestP).applyQuaternion(q.copy(chestQ).invert());
    // le coude part vers l'extérieur et l'arrière ; si le bras pointe déjà par là, il se plie vers le haut
    pole.set(k * 0.74, -0.3, -0.6);
    b.subVectors(c, a).normalize().applyQuaternion(q.copy(rootQ).invert());
    const u = smooth(b.dot(pole), 0.55, 0.92), pli = coude[k > 0 ? 1 : 0];
    if (u > 0) pole.lerp(b.set(k * 0.3, 0.75, -0.6), u);
    pole.copy(pli.lerp(pole, doux)).applyQuaternion(rootQ);
    solve(a, c, BRAS, AVANT_BRAS, -1);
    bone.quaternion.copy(chestQ).invert().multiply(q1);
    bones[`fore${s}`].quaternion.copy(q1).invert().multiply(q2);
    bones[`hand${s}`].quaternion.copy(q2).invert().multiply(hq);
  }

  /** Visage : clignements, sourcils froncés au combat, grimace quand il a mal ; éclair blanc bref. */
  function face(dt) {
    clin -= dt;
    if (clin < -0.13) clin = 1.6 + 2.4 * (0.5 + 0.5 * Math.sin(time * 12.9898));
    grimace = Math.max(0, grimace - dt * 3.2);
    const ouvert = vivant ? Math.min(clin < 0 ? 0.12 : 1, 1 - 0.7 * smooth(grimace, 0.1, 0.6)) * (1 - 0.14 * garde) : 1 - 0.9 * smooth(morT, 0.1, 0.4);
    bones.eyes.scale.y += (ouvert - bones.eyes.scale.y) * ease(dt, 45);
    const fronce = vivant ? Math.max(garde * 0.75, smooth(grimace, 0, 0.5)) : -0.5;
    for (let i = 0; i < 2; i++) {
      const br = i ? bones.browL : bones.browR, k = i ? 1 : -1, r = i ? rig.rest.browL.pos : rig.rest.browR.pos;
      br.position.y += (r.y - 0.02 * fronce - br.position.y) * ease(dt, 20);
      br.rotation.z += (k * 0.42 * fronce - br.rotation.z) * ease(dt, 20);
    }
    if (flash > 0) { flash = Math.max(0, flash - dt * 8); rig.setFlash(flash * flash * 0.6); }
  }

  const cape = createCape(rig);

  /** Réagit aux événements du jeu (voir docs/SPEC.md). */
  function onEvent(ev) {
    if (ev.type === 'hit' && ev.target === 'hero') {
      const k = (step.n + Math.round(time * 7)) % 2 ? 1 : -1;
      chocV[0] += 10; chocV[1] += 7 * k; chocV[2] += 1.5; chocV[3] += 0.8;
      flash = 1; grimace = 1;
    } else if (ev.type === 'absorb') {
      chocV[0] += 3; chocV[1] -= 2; chocV[2] += 1.3; chocV[3] += 3;
    } else if (ev.type === 'shield_start') paradeT = 0;
    else if (ev.type === 'charge_end') freinT = 0;
    else if (ev.type === 'combat' && ev.on && vivant) chocV[2] += 0.9;
  }

  return {
    group, rig, update, onEvent, step,
    /** Pointe et base de la lame dans le monde (justes après update). */
    swordTip: (out) => out.set(0, 0, LAME).applyMatrix4(bones.sword.matrixWorld),
    swordBase: (out) => out.set(0, 0, 0.13).applyMatrix4(bones.sword.matrixWorld),
    dispose() { rig.mesh.geometry.dispose(); rig.dispose(); },
  };
}

/** La cape : une petite grille de points qui tombent, traînent dans l'air et butent sur le corps. */
function createCape(rig) {
  const C = CAPE_COLS, R = CAPE_RANGS, n = C * R, DT = 1 / 90;
  const pos = new Float64Array(n * 3), old = new Float64Array(n * 3), rest = new Float64Array(n * 3), from = new Float64Array(C * 3), to = new Float64Array(C * 3);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), nn = new THREE.Vector3();
  const M = new THREE.Matrix4(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), gq = new THREE.Quaternion();
  const restQ = [], liens = [], chest = rig.bones.chest, bones = [];
  const id = (i, j) => (j * C + i) * 3;
  const get = (arr, k, out) => out.set(arr[k], arr[k + 1], arr[k + 2]);
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { capePoint(-1 + (2 * i) / (C - 1), j / (R - 1), v).toArray(rest, id(i, j)); }
  const link = (a, b, k) => liens.push(a, b, get(rest, a, v).distanceTo(get(rest, b, w)), k); // [point, point, longueur, raideur]
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < C; i++) {
      if (j) link(id(i, j - 1), id(i, j), 1);
      if (i && j) { link(id(i - 1, j), id(i, j), 0.6); link(id(i - 1, j - 1), id(i, j), 0.35); link(id(i, j - 1), id(i - 1, j), 0.35); }
      if (j > 1) link(id(i, j - 2), id(i, j), 0.18);
    }
    if (j) link(id(0, j), id(C - 1, j), 0.25);
  }
  /** Repère local d'un point à partir de ses voisins. */
  function frame(arr, i, j, out) {
    get(arr, id(Math.min(C - 1, i + 1), j), t1).sub(get(arr, id(Math.max(0, i - 1), j), v));
    get(arr, id(i, Math.max(0, j - 1)), t2).sub(get(arr, id(i, Math.min(R - 1, j + 1)), v));
    t1.normalize(); nn.crossVectors(t1, t2).normalize(); t2.crossVectors(nn, t1);
    return out.setFromRotationMatrix(M.makeBasis(t1, t2, nn));
  }
  for (let j = 1; j < R; j++) for (let i = 0; i < C; i++) { restQ.push(frame(rest, i, j, new THREE.Quaternion()).invert()); bones.push(rig.bones[`cape${i}${j}`]); }

  // le corps vu par la cape : quelques boules
  const boules = [['chest', 0, 0.94, 0.0, 0.262], ['spine', 0, 0.76, 0, 0.246], ['hips', 0, 0.6, 0, 0.262], ['hips', 0, 0.47, 0, 0.285], ['chest', 0, 1.06, 0.02, 0.225], ['hips', -0.27, 0.56, -0.1, 0.12],
    ['thighR', -0.118, 0.44, 0, 0.115], ['thighL', 0.118, 0.44, 0, 0.115], ['shinR', -0.118, 0.24, 0, 0.12], ['shinL', 0.118, 0.24, 0, 0.12], ['armR', -0.262, 1.02, 0, 0.1], ['armL', 0.262, 1.02, 0, 0.1]]
    .map(([b, x, y, z, r]) => ({ bone: rig.bones[b], local: new THREE.Vector3(x - joints[b][0], y - joints[b][1], z - joints[b][2]), r, p: new THREE.Vector3() }));
  let hPrev = DT, temps = 0, ondeT = 0, ventX = 0, ventZ = 0, px = 0, pz = 0;

  const api = {
    ready: false,
    /** (vx, vz) : vitesse du soldat dans le monde ; sol : hauteur du sol sous lui. */
    update(dt, sol, vx, vz) {
      temps += dt;
      for (let i = 0; i < C; i++) {
        get(rest, id(i, 0), v).sub(w.fromArray(joints.chest)).applyMatrix4(chest.matrixWorld).toArray(to, i * 3);
      }
      for (const b of boules) b.p.copy(b.local).applyMatrix4(b.bone.matrixWorld);
      if (!api.ready) {
        for (let k = 0; k < n; k++) get(rest, k * 3, v).sub(w.fromArray(joints.chest)).applyMatrix4(chest.matrixWorld).toArray(pos, k * 3);
        old.set(pos); from.set(to); api.ready = true; ventX = ventZ = 0; px = rig.group.position.x; pz = rig.group.position.z;
      }
      if (dt > 1e-5) {
        // la cape voyage avec lui ; sa vitesse devient un vent contraire (plafonné : jamais de tissu étiré)
        const mx = rig.group.position.x - px, mz = rig.group.position.z - pz, v = Math.hypot(vx, vz), f = v > 9 ? 9 / v : 1, k = 1 - Math.exp(-dt * 14);
        px += mx; pz += mz;
        for (let p = 0; p < n * 3; p += 3) { pos[p] += mx; old[p] += mx; pos[p + 2] += mz; old[p + 2] += mz; }
        for (let p = 0; p < C * 3; p += 3) { from[p] += mx; from[p + 2] += mz; }
        ventX += (-vx * f - ventX) * k; ventZ += (-vz * f - ventZ) * k;
        const steps = Math.min(8, Math.ceil(dt / DT - 1e-6)), h = Math.min(dt, 0.1) / steps;
        for (let s = 1; s <= steps; s++) { step(s / steps, sol, h); hPrev = h; }
        from.set(to);
      }
      write();
    },
  };

  function step(k, sol, h) {
    for (let i = 0; i < C * 3; i++) { pos[i] = from[i] + (to[i] - from[i]) * k; old[i] = pos[i]; }
    const force = Math.hypot(ventX, ventZ), air = 2.9, E = chest.matrixWorld.elements;
    ondeT += h * (9 + force);
    const brise = Math.sin(temps * 1.7) * 0.3 + 0.2;
    for (let j = 1; j < R; j++) {
      for (let i = 0; i < C; i++) {
        const p = id(i, j);
        const sx = (pos[p] - old[p]) / hPrev, sy = (pos[p + 1] - old[p + 1]) / hPrev, sz = (pos[p + 2] - old[p + 2]) / hPrev;
        // l'air pousse le tissu, une onde le fait claquer quand il va vite
        const onde = force * Math.sin(ondeT - j * 1.5 + i * 0.9) * (j / R);
        old[p] = pos[p]; old[p + 1] = pos[p + 1]; old[p + 2] = pos[p + 2];
        pos[p] += (sx + (ventX + brise - sx) * air * h) * h;
        pos[p + 1] += (sy + (-9.8 + force * 0.55 - sy * air + onde * 1.5) * h) * h;
        pos[p + 2] += (sz + (ventZ + brise * 0.6 - sz) * air * h) * h;
      }
    }
    for (let it = 0; it < 3; it++) {
      for (let l = 0; l < liens.length; l += 4) {
        const a = liens[l], b = liens[l + 1], len = liens[l + 2], stiff = liens[l + 3];
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        const wa = a < C * 3 ? 0 : 1, f = ((d - len) / d) * stiff / (wa + 1);
        if (wa) { pos[a] += dx * f; pos[a + 1] += dy * f; pos[a + 2] += dz * f; }
        pos[b] -= dx * f; pos[b + 1] -= dy * f; pos[b + 2] -= dz * f;
      }
      for (let p = C * 3; p < n * 3; p += 3) {
        for (let l = 0; l < boules.length; l++) {
          const o = boules[l], dx = pos[p] - o.p.x, dy = pos[p + 1] - o.p.y, dz = pos[p + 2] - o.p.z, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < o.r * o.r && d2 > 1e-8) { const f = o.r / Math.sqrt(d2); pos[p] = o.p.x + dx * f; pos[p + 1] = o.p.y + dy * f; pos[p + 2] = o.p.z + dz * f; }
        }
        if (pos[p + 1] < sol + 0.025) { pos[p + 1] = sol + 0.025; old[p] += (pos[p] - old[p]) * 0.6; old[p + 2] += (pos[p + 2] - old[p + 2]) * 0.6; }
        // elle reste derrière lui et sous ses épaules : jamais retournée par-dessus la tête
        const x = pos[p] - E[12], y = pos[p + 1] - E[13], z = pos[p + 2] - E[14];
        const haut = x * E[4] + y * E[5] + z * E[6] - (0.275 - 0.05 * Math.floor(p / (C * 3))), devant = x * E[8] + y * E[9] + z * E[10] - 0.1;
        if (haut > 0) { pos[p] -= E[4] * haut; pos[p + 1] -= E[5] * haut; pos[p + 2] -= E[6] * haut; }
        if (devant > 0) { pos[p] -= E[8] * devant; pos[p + 1] -= E[9] * devant; pos[p + 2] -= E[10] * devant; }
      }
    }
  }
  /** Points du monde → os de la cape (repère du groupe). */
  function write() {
    inv.copy(rig.mesh.matrixWorld).invert();
    gq.setFromRotationMatrix(inv);
    let k = 0;
    for (let j = 1; j < R; j++) {
      for (let i = 0; i < C; i++, k++) {
        const b = bones[k];
        get(pos, id(i, j), b.position).applyMatrix4(inv);
        b.quaternion.multiplyQuaternions(gq, frame(pos, i, j, q)).multiply(restQ[k]);
        b.updateMatrixWorld(true);
      }
    }
  }
  return api;
}
