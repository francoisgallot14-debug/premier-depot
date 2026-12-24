// La forêt : sol peint, arbres, rochers, sous-bois, rais de lumière et petites vies.
// Tout est fabriqué ici par le code (aucun fichier image). Chaque sorte d'objet est un seul appel de
// dessin : quand la caméra bouge, on recopie dans les tampons seulement ce qui est visible.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { sceneryMaterial, toonRamp, shared } from './materials.js';
import { QUALITES, SOLEIL, CALQUE_OMBRE, OMBRE_GLSL, AVANCE_OMBRE } from './scene.js';

const { sin, cos, abs, min, max, hypot, PI, floor, sqrt, exp } = Math;
const borne = (v, a, b) => max(a, min(b, v));
const doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const _c = new THREE.Color();
const teinte = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };

/** Couleurs de la forêt : c'est ici qu'on change l'ambiance. */
const C = {
  ecorce: teinte(0x66503f), ecorceSombre: teinte(0x3d302e), ecorceClaire: teinte(0x92745a),
  mousse: teinte(0x6f9440), mousseSombre: teinte(0x3f6236),
  chene: [teinte(0x1f4a3f), teinte(0x3d7a42), teinte(0x86ad45)],     // dessous, milieu, dessus
  sapin: [teinte(0x1d4d4c), teinte(0x2b6a57), teinte(0x5a9f6c)],
  bouleau: [teinte(0x44703f), teinte(0x7c9f45), teinte(0xc2bd5c)],
  ecorceSapin: teinte(0x5b473e), tronc: teinte(0xe9e2d2), troncOmbre: teinte(0xa9aca6),
  pierre: teinte(0x7b8790), pierreSombre: teinte(0x465362), pierreClaire: teinte(0xa0a7a4),
  bois: teinte(0xd9b07a), boisCerne: teinte(0xa87443),
};

// ───────────────────────── Fabrique de formes ─────────────────────────

/** Accumule des triangles ; un objet = une seule géométrie. nature : 0 feuilles, 1 écorce, 2 bouleau, 3 pierre, 4 uni. */
class Pate {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.u = []; this.i = []; }

  get nb() { return this.p.length / 3; }

  sommet(x, y, z, nx, ny, nz, c, sway = 0, u = 0, v = 0, nature = 4) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]);
    this.s.push(sway); this.u.push(u, v, nature);
    return this.nb - 1;
  }

  tri(a, b, c) { this.i.push(a, b, c); }

  /** Normales lissées des sommets ajoutés depuis `v0` (triangles depuis `i0`). */
  lisse(v0, i0) {
    const { p, n, i } = this;
    for (let k = v0 * 3; k < n.length; k++) n[k] = 0;
    for (let k = i0; k < i.length; k += 3) {
      const [a, b, c] = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3];
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
    }
    for (let k = v0 * 3; k < n.length; k += 3) {
      const l = hypot(n[k], n[k + 1], n[k + 2]) || 1;
      n[k] /= l; n[k + 1] /= l; n[k + 2] /= l;
    }
  }

  /**
   * Tube le long de points [x,y,z,rayon]. couleur(t, angle, y) ; relief(t, angle) multiplie le rayon.
   */
  tube(pts, cotes, { couleur, relief, nature = 1, sway = () => 0, freqU = 1, freqV = 0.35, bout = false }) {
    const v0 = this.nb, i0 = this.i.length;
    let long = 0;
    const T = new THREE.Vector3(), A = new THREE.Vector3(1, 0, 0), B = new THREE.Vector3();
    pts.forEach((q, k) => {
      const a = pts[max(0, k - 1)], b = pts[min(pts.length - 1, k + 1)];
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      A.addScaledVector(T, -A.dot(T)).normalize();   // repère transporté : pas de vrille
      B.crossVectors(T, A);
      if (k) long += hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1], q[2] - pts[k - 1][2]);
      const t = k / (pts.length - 1);
      for (let j = 0; j <= cotes; j++) {
        const an = (j / cotes) * PI * 2, r = q[3] * (relief ? relief(t, an) : 1);
        const x = q[0] + (A.x * cos(an) + B.x * sin(an)) * r;
        const y = q[1] + (A.y * cos(an) + B.y * sin(an)) * r;
        const z = q[2] + (A.z * cos(an) + B.z * sin(an)) * r;
        this.sommet(x, y, z, 0, 0, 0, couleur(t, an, y), sway(t, y), (j / cotes) * freqU, long * freqV, nature);
      }
    });
    const m = cotes + 1;
    for (let k = 0; k < pts.length - 1; k++) {
      for (let j = 0; j < cotes; j++) {
        const a = v0 + k * m + j;
        this.i.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
      }
    }
    this.lisse(v0, i0);
    for (let k = 0; k < pts.length; k++) {           // recolle la couture
      const a = (v0 + k * m) * 3, b = a + cotes * 3;
      const x = this.n[a] + this.n[b], y = this.n[a + 1] + this.n[b + 1], z = this.n[a + 2] + this.n[b + 2];
      const l = hypot(x, y, z) || 1;
      for (const q of [a, b]) { this.n[q] = x / l; this.n[q + 1] = y / l; this.n[q + 2] = z / l; }
    }
    if (bout) {
      const q = pts[pts.length - 1], k = this.sommet(q[0], q[1] + q[3] * 0.3, q[2], 0, 1, 0, couleur(1, 0, q[1]), sway(1, q[1]));
      const a = v0 + (pts.length - 1) * m;
      for (let j = 0; j < cotes; j++) this.i.push(a + j, a + j + 1, k);
    }
  }

  /**
   * Masse arrondie bosselée. couleur(x,y,z,nx,ny,nz). feuilles : nombre de petites feuilles posées dessus.
   */
  masse({ c, r, detail = 2, bosses = 10, relief = 0.2, graine, couleur, nature = 0, sway = 0.6, freq = 0.36, plat = 0.6,
    feuilles = 0, tailleFeuille = 0.36, basFeuille = -0.75, douceur = 0.4, sousSol = -99 }) {
    const ico = icosphere(detail), nb = ico.p.length / 3, rng = createRng(graine);   // même graine = même forme à tous les niveaux
    const dirs = [];
    for (let k = 0; k < bosses; k++) {
      const y = 1 - (2 * (k + 0.5)) / bosses, a = k * 2.399 + rng.range(-0.4, 0.4), q = sqrt(1 - y * y);
      dirs.push([cos(a) * q, y, sin(a) * q, rng.range(0.6, 1)]);
    }
    const forme = (x, y, z) => {
      let b = 0;
      for (const d of dirs) b = max(b, doux(0.55, 1, x * d[0] + y * d[1] + z * d[2]) * d[3]);
      const k = 1 - relief * 0.6 + relief * b;
      return [c[0] + x * r[0] * k, c[1] + (y < 0 ? y * plat : y) * r[1] * k, c[2] + z * r[2] * k];
    };
    const P = new Float32Array(nb * 3), N = new Float32Array(nb * 3);
    for (let k = 0; k < nb; k++) P.set(forme(ico.p[k * 3], ico.p[k * 3 + 1], ico.p[k * 3 + 2]), k * 3);
    for (let k = 0; k < ico.i.length; k += 3) {
      const [a, b, d] = [ico.i[k] * 3, ico.i[k + 1] * 3, ico.i[k + 2] * 3];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1;
      for (const q of [a, b, d]) { N[q] += x / l; N[q + 1] += y / l; N[q + 2] += z / l; }
    }
    for (let k = 0; k < nb; k++) {                    // normales adoucies vers une boule : ombrage plus rond
      const q = k * 3, l = hypot(N[q], N[q + 1], N[q + 2]) || 1;
      let x = N[q] / l * (1 - douceur) + ico.p[q] * douceur, y = N[q + 1] / l * (1 - douceur) + ico.p[q + 1] * douceur, z = N[q + 2] / l * (1 - douceur) + ico.p[q + 2] * douceur;
      const m = hypot(x, y, z) || 1;
      N[q] = x / m; N[q + 1] = y / m; N[q + 2] = z / m;
    }
    // texture projetée face par face selon l'axe dominant
    const vus = new Map();
    for (let k = 0; k < ico.i.length; k += 3) {
      const t = [ico.i[k], ico.i[k + 1], ico.i[k + 2]];
      if (t.every((q) => P[q * 3 + 1] < sousSol)) continue;       // inutile : sous terre
      let ax = 0, ay = 0, az = 0;
      for (const q of t) { ax += ico.p[q * 3]; ay += ico.p[q * 3 + 1]; az += ico.p[q * 3 + 2]; }
      const axe = abs(ay) > abs(ax) && abs(ay) > abs(az) ? 1 : abs(ax) > abs(az) ? 0 : 2;
      for (const q of t) {
        const key = q * 3 + axe;
        let id = vus.get(key);
        if (id === undefined) {
          const x = P[q * 3], y = P[q * 3 + 1], z = P[q * 3 + 2];
          const [u, v] = axe === 1 ? [x, z] : axe === 0 ? [z, y] : [x, y];
          const n = [N[q * 3], N[q * 3 + 1], N[q * 3 + 2]];
          id = this.sommet(x, y, z, ...n, couleur(x, y, z, ...n), typeof sway === 'function' ? sway(x, y, z) : sway, u * freq + axe * 0.31, v * freq, nature);
          vus.set(key, id);
        }
        this.i.push(id);
      }
    }
    for (let k = 0; k < feuilles; k++) {
      const y = rng.range(basFeuille, 0.98), a = rng.range(0, PI * 2), q = sqrt(1 - y * y);
      const d = [cos(a) * q, y, sin(a) * q], o = forme(...d);
      this.feuille(o, d, tailleFeuille * rng.range(0.7, 1.25), rng, fois(couleur(o[0], o[1], o[2], ...d), rng.range(0.78, 1.36)), typeof sway === 'function' ? sway(...o) : sway);
    }
  }

  /** Une feuille stylisée (losange) posée sur une surface, qui dépasse un peu. */
  feuille(o, n, t, rng, col, sway) {
    const N = new THREE.Vector3(...n).normalize();
    const bas = new THREE.Vector3(rng.range(-0.5, 0.5), -0.75, rng.range(-0.5, 0.5));
    bas.addScaledVector(N, -bas.dot(N));
    if (bas.lengthSq() < 0.05) bas.set(rng.range(-1, 1), 0, rng.range(-1, 1)).addScaledVector(N, -bas.dot(N));
    bas.normalize();
    const S = new THREE.Vector3().crossVectors(N, bas);
    const lift = rng.range(0.25, 0.7);
    const at = (f, s, h) => [o[0] + bas.x * f * t + S.x * s * t + N.x * h * t, o[1] + bas.y * f * t + S.y * s * t + N.y * h * t, o[2] + bas.z * f * t + S.z * s * t + N.z * h * t];
    const u = rng.next(), v = rng.next(), clair = fois(col, 1.18);
    const p = [at(-0.5, 0, 0.02), at(0.05, -0.3, 0.06 + lift * 0.3), at(0.8, 0, lift), at(0.05, 0.3, 0.06 + lift * 0.3)];
    const ids = p.map((q, k) => this.sommet(q[0], q[1], q[2], N.x, N.y, N.z, k === 2 ? clair : col, sway * 1.15, u, v, 0));
    this.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }

  /** Triangles à facettes (sommets non partagés). pts : liste de points, faces : indices. */
  facettes(pts, faces, couleur, sway = 0, nature = 4) {
    for (const f of faces) {
      const [a, b, c] = f.map((k) => pts[k]);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const ids = [a, b, c].map((q) => this.sommet(q[0], q[1], q[2], x, y, z, typeof couleur === 'function' ? couleur(q, y) : couleur, typeof sway === 'function' ? sway(q) : sway, q[0] * 0.4, q[2] * 0.4 + q[1] * 0.4, nature));
      this.tri(...ids);
    }
  }

  finir() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('aUvk', new THREE.Float32BufferAttribute(this.u, 3));
    g.setIndex(this.i);
    return g;
  }
}

const icos = {};
function icosphere(detail) {
  if (icos[detail]) return icos[detail];
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  return (icos[detail] = { p: Array.from(g.attributes.position.array), i: Array.from(g.index.array) });
}

// ───────────────────────── Textures peintes au démarrage ─────────────────────────

/** Peint une image en niveaux de gris qui se répète sans couture. `poser(x,y,r,f)` redessine f de l'autre côté du bord. */
function peindre(n, fond, dessin) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = gris(fond); g.fillRect(0, 0, n, n);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const poser = (x, y, r, f) => {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx < -r || x + dx > n + r || y + dy < -r || y + dy > n + r) continue;
      g.save(); g.translate(x + dx, y + dy); f(g); g.restore();
    }
  };
  dessin(g, poser);
  return g.getImageData(0, 0, n, n).data;
}
const gris = (v, a = 1) => { const k = floor(borne(v, 0, 255)); return `rgba(${k},${k},${k},${a})`; };

/** Bruit doux qui se répète, étalé sur 0..255. */
function bruit(n, rng, octaves = [4, 8, 16, 32], poids = [1, 0.55, 0.3, 0.16]) {
  const out = new Float32Array(n * n);
  octaves.forEach((f, o) => {
    const t = Float32Array.from({ length: f * f }, () => rng.next());
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * f, y0 = floor(fy), ty = doux(0, 1, fy - y0);
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * f, x0 = floor(fx), tx = doux(0, 1, fx - x0);
        const a = t[(y0 % f) * f + (x0 % f)], b = t[(y0 % f) * f + ((x0 + 1) % f)];
        const c = t[((y0 + 1) % f) * f + (x0 % f)], d = t[((y0 + 1) % f) * f + ((x0 + 1) % f)];
        out[y * n + x] += ((a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty) * poids[o];
      }
    }
  });
  let lo = 9, hi = -9;
  for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let k = 0; k < out.length; k++) out[k] = ((out[k] - lo) / (hi - lo)) * 255;
  return out;
}

function texture4(n, a, b, c, d, aniso) {
  const data = new Uint8Array(n * n * 4);
  const lire = (src, k) => (src.length === n * n ? src[k] : src[k * 4]);
  for (let k = 0; k < n * n; k++) {
    data[k * 4] = lire(a, k); data[k * 4 + 1] = lire(b, k); data[k * 4 + 2] = lire(c, k); data[k * 4 + 3] = lire(d, k);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

/** Feuille pointue dessinée autour de l'origine. */
const formeFeuille = (g, l, w) => { g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -w, l, 0); g.quadraticCurveTo(-l * 0.1, w, -l, 0); g.fill(); };

/** Grain du sol : R brins d'herbe, G feuilles mortes, B terre et cailloux, A bruit doux. */
function grainSol(rng) {
  const n = 512;
  const herbe = peindre(n, 118, (g, poser) => {
    for (let k = 0; k < 620; k++) {
      const x = rng.range(0, n), y = rng.range(0, n), v = 128 + rng.range(-62, 74), a0 = rng.range(0, PI * 2);
      poser(x, y, 40, () => {
        g.fillStyle = gris(v, 0.85);
        for (let j = 0; j < 5; j++) {
          const a = a0 + (j - 2) * 0.42, l = 13 + ((k * 7 + j * 13) % 15);
          g.beginPath(); g.moveTo(cos(a + 1.57) * 2.6, sin(a + 1.57) * 2.6);
          g.quadraticCurveTo(cos(a) * l * 0.6, sin(a) * l * 0.6, cos(a + 0.25) * l, sin(a + 0.25) * l);
          g.quadraticCurveTo(cos(a) * l * 0.5, sin(a) * l * 0.5, -cos(a + 1.57) * 2.6, -sin(a + 1.57) * 2.6); g.fill();
        }
      });
    }
  });
  const litiere = peindre(n, 0, (g, poser) => {
    for (let k = 0; k < 900; k++) {
      const a = rng.range(0, 6.3), l = rng.range(6, 11), v = rng.range(110, 255);
      poser(rng.range(0, n), rng.range(0, n), 14, () => { g.rotate(a); g.fillStyle = gris(v * 0.45); formeFeuille(g, l * 1.15, l * 0.85); g.fillStyle = gris(v); formeFeuille(g, l, l * 0.6); });
    }
  });
  const terre = peindre(n, 128, (g, poser) => {
    for (let k = 0; k < 130; k++) {
      const r = rng.range(14, 46), v = rng.range(96, 160);
      poser(rng.range(0, n), rng.range(0, n), 50, () => { g.fillStyle = gris(v, 0.35); g.beginPath(); g.ellipse(0, 0, r, r * 0.6, k, 0, 7); g.fill(); });
    }
    for (let k = 0; k < 150; k++) {
      const r = rng.range(2.5, 8), v = rng.range(150, 225), a = rng.range(-0.5, 0.5);
      poser(rng.range(0, n), rng.range(0, n), 14, () => {
        g.rotate(a);
        g.fillStyle = gris(62, 0.8); g.beginPath(); g.ellipse(1, 2, r * 1.15, r * 0.85, 0, 0, 7); g.fill();
        g.fillStyle = gris(v); g.beginPath(); g.ellipse(0, 0, r, r * 0.72, 0, 0, 7); g.fill();
      });
    }
  });
  return texture4(n, herbe, litiere, terre, bruit(n, rng), 4);
}

/** Matières du décor : R feuillage, G écorce, B bouleau, A pierre et mousse. 128 = neutre. */
function grainDecor(rng) {
  const n = 512;
  const feuilles = peindre(n, 92, (g, poser) => {
    for (let k = 0; k < 1500; k++) {
      const l = rng.range(10, 19), v = 60 + (k / 1500) * 105 + rng.range(-28, 40), a = PI / 2 + rng.range(-0.9, 0.9);
      poser(rng.range(0, n), rng.range(0, n), 24, () => { g.rotate(a); g.fillStyle = gris(v * 0.72, 0.8); formeFeuille(g, l * 1.12, l * 0.86); g.fillStyle = gris(v); formeFeuille(g, l, l * 0.62); });
    }
  });
  const ecorce = peindre(n, 128, (g, poser) => {
    for (let k = 0; k < 260; k++) {
      const x = rng.range(0, n), y = rng.range(0, n), l = rng.range(40, 150), v = rng.next() < 0.45 ? rng.range(40, 80) : rng.range(140, 200), w = rng.range(3, 11), d = rng.range(-14, 14);
      poser(x, y, 170, () => { g.fillStyle = gris(v, 0.75); g.beginPath(); g.moveTo(0, -l); g.quadraticCurveTo(d + w, 0, 0, l); g.quadraticCurveTo(d - w, 0, 0, -l); g.fill(); });
    }
  });
  const bouleau = peindre(n, 196, (g, poser) => {
    for (let k = 0; k < 60; k++) {
      const w = rng.range(20, 70), v = rng.range(150, 225);
      poser(rng.range(0, n), rng.range(0, n), 80, () => { g.fillStyle = gris(v, 0.5); g.beginPath(); g.ellipse(0, 0, w, 10, 0, 0, 7); g.fill(); });
    }
    for (let k = 0; k < 46; k++) {
      const w = rng.range(16, 62), h = rng.range(3, 10), v = rng.range(22, 60);
      poser(rng.range(0, n), rng.range(0, n), 80, () => {
        g.fillStyle = gris(v); formeFeuille(g, w, h);
        if (h > 7) { g.beginPath(); g.ellipse(0, 0, w * 0.4, h * 1.25, 0, 0, 7); g.fill(); }
      });
    }
  });
  const pierre = peindre(n, 128, (g, poser) => {
    for (let k = 0; k < 420; k++) {
      const l = rng.range(12, 44), v = rng.range(96, 168), a = rng.range(0, 6.3);
      poser(rng.range(0, n), rng.range(0, n), 50, () => { g.rotate(a); g.fillStyle = gris(v, 0.55); formeFeuille(g, l, l * 0.5); });
    }
    for (let k = 0; k < 26; k++) {
      const a = rng.range(0, 6.3), p = Array.from({ length: 5 }, () => rng.range(-9, 9));
      poser(rng.range(0, n), rng.range(0, n), 70, () => { g.rotate(a); g.strokeStyle = gris(56, 0.8); g.lineWidth = 2.6; g.beginPath(); p.forEach((q, j) => (j ? g.lineTo(j * 22 - 44, q) : g.moveTo(-44, q))); g.stroke(); });
    }
  });
  return texture4(n, feuilles, ecorce, bouleau, pierre, 2);
}

// ───────────────────────── Carte du sol ─────────────────────────

const COTE_CARTE = 160;   // mètres couverts
const N_CARTE = 512;

/**
 * Carte 512×512 lue par le sol et l'herbe : R distance au sentier (0 à 4 m), G clairière (0,5 = bord),
 * B ombre des feuillages (0 soleil, 1 ombre), A pied des arbres et des rochers.
 */
function cuireCarte(map, ombres) {
  const n = N_CARTE, k = COTE_CARTE / n;
  const sentier = new Float32Array(n * n).fill(4), clair = new Float32Array(n * n).fill(8);
  const jour = new Float32Array(n * n).fill(1), pied = new Float32Array(n * n);
  const monde = (i) => (i + 0.5) * k - COTE_CARTE / 2, index = (x) => floor((x + COTE_CARTE / 2) / k);
  const zone = (x0, x1, z0, z1, f) => {
    for (let j = max(0, index(z0)); j <= min(n - 1, index(z1)); j++) {
      for (let i = max(0, index(x0)); i <= min(n - 1, index(x1)); i++) f(j * n + i, monde(i), monde(j));
    }
  };
  for (const t of map.trails) {
    for (let s = 0; s < t.length - 1; s++) {
      const a = t[s], b = t[s + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      zone(min(a.x, b.x) - 4, max(a.x, b.x) + 4, min(a.z, b.z) - 4, max(a.z, b.z) + 4, (q, x, z) => {
        const u = borne(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1), d = hypot(x - a.x - dx * u, z - a.z - dz * u);
        if (d < sentier[q]) sentier[q] = d;
      });
    }
  }
  for (const g of map.glades) {
    const R = g.r + 8;
    zone(g.x - R, g.x + R, g.z - R, g.z + R, (q, x, z) => { clair[q] = min(clair[q], hypot(x - g.x, z - g.z) - g.r); });
  }
  for (const list of [map.trees, map.rocks, map.stumps]) {
    for (const o of list) {
      const R = o.r + 2.4;
      zone(o.x - R, o.x + R, o.z - R, o.z + R, (q, x, z) => { pied[q] = max(pied[q], 1 - doux(o.r * 0.7, R, hypot(x - o.x, z - o.z))); });
    }
  }
  // ombres portées : chaque silhouette projetée le long du soleil
  const sx = SOLEIL.x / SOLEIL.y, sz = SOLEIL.z / SOLEIL.y, L = hypot(sx, sz), ux = sx / L, uz = sz / L, etire = sqrt(1 + L * L);
  for (const o of ombres) {
    const cx = o.x - sx * o.h, cz = o.z - sz * o.h, R = max(o.r, o.ry) * etire + 0.4;
    zone(cx - R, cx + R, cz - R, cz + R, (q, x, z) => {
      const dx = x - cx, dz = z - cz, a = (dx * ux + dz * uz) / hypot(o.r, o.ry * L), b = (-dx * uz + dz * ux) / o.r;
      jour[q] *= 1 - o.force * (1 - doux(0.62, 1.12, hypot(a, b)));
    });
  }
  for (const o of [...map.trees.map((t) => ({ x: t.x, z: t.z, r: t.r, h: 6 })), ...map.rocks.map((t) => ({ x: t.x, z: t.z, r: t.r * 0.9, h: t.r * 0.7 })), ...map.stumps.map((t) => ({ x: t.x, z: t.z, r: t.r, h: 0.5 }))]) {
    const ex = o.x - sx * o.h, ez = o.z - sz * o.h, dx = ex - o.x, dz = ez - o.z, l2 = dx * dx + dz * dz;
    zone(min(o.x, ex) - o.r, max(o.x, ex) + o.r, min(o.z, ez) - o.r, max(o.z, ez) + o.r, (q, x, z) => {
      const u = borne(((x - o.x) * dx + (z - o.z) * dz) / l2, 0, 1), d = hypot(x - o.x - dx * u, z - o.z - dz * u);
      jour[q] *= 1 - 0.95 * (1 - doux(o.r * 0.62, o.r * 1.05, d));
    });
  }
  const data = new Uint8Array(n * n * 4);
  for (let q = 0; q < n * n; q++) {
    let ombre = 1 - jour[q];
    ombre *= 1 - 0.8 * doux(1, -4.5, clair[q]);             // les clairières restent au soleil
    ombre *= 1 - 0.3 * doux(2.2, 0.4, sentier[q]);
    data[q * 4] = (sentier[q] / 4) * 255;
    data[q * 4 + 1] = borne(0.5 - clair[q] / 16, 0, 1) * 255;
    data[q * 4 + 2] = borne(ombre, 0, 1) * 255;
    data[q * 4 + 3] = pied[q] * 255;
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  const lire = (x, z, canal) => data[(borne(index(z), 0, n - 1) * n + borne(index(x), 0, n - 1)) * 4 + canal] / 255;
  /** Efface un rond d'ombre : une tache de soleil. */
  const trouer = (x, z, r) => {
    const R = r * etire;
    zone(x - R, x + R, z - R, z + R, (q, X, Z) => {
      const dx = X - x, dz = Z - z, d = hypot((dx * ux + dz * uz) / etire, -dx * uz + dz * ux);
      data[q * 4 + 2] *= doux(r * 0.55, r, d);
    });
  };
  return { tex, lire, trouer };
}

/** Lecture commune (sol, herbe) : couleur de l'herbe et taches de soleil à un endroit. */
const SOL_GLSL = /* glsl */`
  uniform sampler2D uCarte, uGrain; uniform float uTime, uWind;
  vec2 surCarte(vec2 p) { return p / ${COTE_CARTE.toFixed(1)} + 0.5; }
  // lumière entre les feuilles : taches nettes qui bougent doucement avec le vent
  float soleilAuSol(vec2 p, float ombre) {
    vec2 v = vec2(sin(uTime * 0.7), cos(uTime * 0.53)) * 0.012 * uWind;
    float n = texture2D(uGrain, p * vec2(0.115, 0.098) + v).a * 0.62 + texture2D(uGrain, p.yx * 0.29 - v * 1.7).a * 0.38;
    float s = ombre * 0.70;
    return smoothstep(s - 0.045, s + 0.075, n);
  }
  vec3 teinteHerbe(vec4 carte, float large, float moyen) {
    float g = smoothstep(0.36, 0.66, carte.g + (moyen - 0.5) * 0.16);
    vec3 fond = mix(vec3(0.050, 0.150, 0.098), vec3(0.078, 0.195, 0.082), smoothstep(0.25, 0.75, large));
    vec3 c = mix(fond, mix(vec3(0.115, 0.262, 0.062), vec3(0.200, 0.318, 0.075), large), g);
    return mix(c, c * vec3(1.32, 1.14, 0.80), smoothstep(0.56, 0.62, moyen) * 0.5);
  }`;

/**
 * Dans une matière de three.js : soleil = min(ombre portée, taches de soleil peintes).
 * Le sol ne garde de la carte d'ombres que ce qui le frôle (soldat, loups, pieds des troncs) :
 * l'ombre des feuillages, elle, est peinte, donc pareille de près et de loin.
 */
function soleilPeint(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      float touche(sampler2D c, vec2 uv, float z) { float d = z - unpackRGBAToDepth(texture2D(c, uv)); return step(0.0, d) * step(d, ${(3.1 / 69).toFixed(4)}); }
      float ombreProche(sampler2D c, vec2 taille, float biais, vec4 p) {
        p.xyz /= p.w; p.z += biais;
        vec2 b = abs(p.xy * 2.0 - 1.0);
        if (max(b.x, b.y) > 1.0) return 1.0;
        vec2 t = 1.0 / taille, uv = p.xy * taille - 0.5, f = fract(uv);
        uv = (floor(uv) + 0.5) * t;
        float o = mix(mix(touche(c, uv, p.z), touche(c, uv + vec2(t.x, 0.0), p.z), f.x), mix(touche(c, uv + vec2(0.0, t.y), p.z), touche(c, uv + t, p.z), f.x), f.y);
        return 1.0 - o * (1.0 - smoothstep(0.86, 1.0, max(b.x, b.y)));
      }
    #endif`);
  const lumieres = THREE.ShaderChunk.lights_fragment_begin.replace(/#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS \)[\s\S]*?RE_Direct\(/, `
    float jour = soleil;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      directionalLightShadow = directionalLightShadows[ i ];
      jour = min(jour, ombreProche(directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ]));
    #endif
    directLight.color *= mix(${OMBRE_GLSL}, vec3(1.0), jour);
    RE_Direct(`);
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', lumieres);
}

function matiereSol(carte, grain) {
  const m = new THREE.MeshToonMaterial({ gradientMap: toonRamp() });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uCarte: { value: carte }, uGrain: { value: grain } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSol;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vSol; ${SOL_GLSL}`)
      .replace('#include <map_fragment>', `
        vec4 ca = texture2D(uCarte, surCarte(vSol));
        vec4 g1 = texture2D(uGrain, vSol * 0.19);
        float large = texture2D(uGrain, vSol * 0.023).a;
        float moyen = texture2D(uGrain, vSol * 0.083 + 0.37).a;
        float brins = g1.r - 0.46;
        vec3 herbe = teinteHerbe(ca, large, moyen);
        herbe *= 1.0 + brins * 1.15;
        herbe = mix(herbe, herbe * vec3(1.25, 1.12, 0.7), smoothstep(0.12, 0.3, brins) * 0.6);
        // feuilles mortes, surtout au pied des arbres et hors des clairières
        float tas = ca.a * 0.55 + (1.0 - smoothstep(0.35, 0.55, ca.g)) * 0.30 + (large - 0.5) * 0.7 + (g1.a - 0.5) * 0.35;
        float sousbois = smoothstep(0.47, 0.57, tas + brins * 0.25);
        vec3 humus = mix(vec3(0.085, 0.066, 0.044), vec3(0.150, 0.098, 0.050), g1.a);
        vec3 feuille = mix(vec3(0.20, 0.090, 0.035), vec3(0.46, 0.225, 0.060), g1.g);
        humus = mix(humus, feuille, smoothstep(0.18, 0.42, g1.g));
        vec3 sol = mix(herbe, humus, sousbois * 0.86);
        sol = mix(sol, feuille, smoothstep(0.62, 0.70, g1.g) * smoothstep(0.30, 0.50, tas) * 0.8);
        // sentier de terre : bord irrégulier où l'herbe mord sur la terre
        float bord = ca.r * 4.0 - 1.08 + (moyen - 0.5) * 1.5 + brins * 0.75;
        float terre = 1.0 - smoothstep(-0.10, 0.10, bord);
        float milieu = 1.0 - smoothstep(-1.1, -0.15, bord);
        vec3 chemin = mix(vec3(0.190, 0.112, 0.062), vec3(0.400, 0.262, 0.140), milieu * 0.75 + 0.25 * g1.a);
        chemin *= 0.52 + g1.b * 0.95;
        sol *= 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.42, abs(bord + 0.02)));
        sol = mix(sol, chemin, terre);
        sol *= 1.0 - 0.45 * smoothstep(0.55, 1.0, ca.a);
        diffuseColor.rgb *= sol;
        float soleil = soleilAuSol(vSol, ca.b);`);
    soleilPeint(s);
  };
  m.customProgramCacheKey = () => 'foret-sol';
  return m;
}

/**
 * Le sol en morceaux de 33 m (mailles de 1,8 m : moins de 2 cm d'écart avec map.height), plus un pourtour
 * lointain. Chaque morceau a une version allégée pour le lointain et une jupe qui bouche les raccords.
 */
function creerSol(map, matiere) {
  const g = new THREE.Group(), PASS = 33, eps = 0.05;
  const plaque = (x0, z0, taille, n, baisse, garder) => {
    const p = [], nn = [], k = taille / n, m1 = n + 1;
    const som = (i, j, bas) => {
      const x = x0 + i * k, z = z0 + j * k;
      p.push(x, map.height(x, z) - bas, z);
      const nx = (map.height(x - eps, z) - map.height(x + eps, z)) / (2 * eps), nz = (map.height(x, z - eps) - map.height(x, z + eps)) / (2 * eps), l = hypot(nx, 1, nz);
      nn.push(nx / l, 1 / l, nz / l);
    };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) som(i, j, baisse);
    const jupe = p.length / 3;
    for (let q = 0; q <= n; q++) { som(q, 0, 0.3); som(q, n, 0.3); som(0, q, 0.3); som(n, q, 0.3); }
    const idx = [];
    const remplir = (d) => {
      for (let j = 0; j < n; j += d) {
        for (let i = 0; i < n; i += d) {
          if (garder && !garder(x0 + (i + 0.5) * k, z0 + (j + 0.5) * k)) continue;
          const a = j * m1 + i, b = a + d, c = a + d * m1;
          idx.push(a, c, b, b, c, c + d);
        }
      }
      if (garder) return;
      for (let q = 0; q < n; q += d) {
        [[q, 1], [n * m1 + q, 1], [q * m1, m1], [q * m1 + n, m1]].forEach(([a, pas], cote) => {
          const b = a + pas * d, u = jupe + q * 4 + cote, v = u + 4 * d;
          if (cote === 0 || cote === 3) idx.push(a, b, u, b, v, u); else idx.push(a, u, b, b, u, v);
        });
      }
    };
    remplir(1);
    const fin = idx.length;
    remplir(garder ? 1 : 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    geo.setIndex(idx); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, matiere);
    m.receiveShadow = true; m.renderOrder = 3; m.matrixAutoUpdate = false;
    m.name = 'sol';
    m.userData = { x: x0 + taille / 2, z: z0 + taille / 2, demi: taille / 2, fin, total: idx.length };
    geo.setDrawRange(0, fin);
    g.add(m);
  };
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) plaque((i - 2) * PASS, (j - 2) * PASS, PASS, 18, 0);
  plaque(-112, -112, 224, 28, 0.15, (x, z) => max(abs(x), abs(z)) > 64);
  return g;
}

// ───────────────────────── Arbres ─────────────────────────

/** Assombrit les creux entre les masses d'un feuillage. */
function creux(blobs, moi, x, y, z) {
  let o = 0;
  for (const b of blobs) {
    if (b === moi) continue;
    const d = hypot((x - b.c[0]) / b.r[0], (y - b.c[1]) / b.r[1], (z - b.c[2]) / b.r[2]);
    o = max(o, doux(1.42, 0.92, d) * (y < b.c[1] + b.r[1] * 0.4 ? 1 : 0.55));
  }
  return o;
}

function peintreFeuillage(pal, blobs, bas, haut) {
  return (b) => (x, y, z, nx, ny) => {
    const h = doux(bas, haut, y), l = borne(0.5 + ny * 0.5, 0, 1);
    let c = mel(pal[0], pal[1], doux(0.05, 0.62, h * 0.45 + l * 0.6));
    c = mel(c, pal[2], doux(0.55, 1.05, h * 0.5 + l * 0.62));
    return mel(c, fois(pal[0], 0.62), creux(blobs, b, x, y, z) * 0.8);
  };
}

const CHENES = [
  { bend: [0.55, 0.2], noeud: 1, blobs: [
    { c: [0.35, 7.0, 0.1], r: [2.5, 1.9, 2.4] }, { c: [-1.95, 5.7, 0.7], r: [1.75, 1.3, 1.65] },
    { c: [2.15, 5.6, -0.8], r: [1.75, 1.25, 1.7] }, { c: [0.55, 5.25, 2.0], r: [1.6, 1.15, 1.5] },
    { c: [-0.4, 5.55, -2.05], r: [1.65, 1.2, 1.55] }, { c: [0.1, 8.5, -0.3], r: [1.65, 1.3, 1.6] }] },
  { bend: [-0.75, 0.35], noeud: 0, blobs: [
    { c: [-0.9, 6.9, 0.2], r: [2.3, 1.7, 2.2] }, { c: [1.5, 6.0, 0.9], r: [1.9, 1.35, 1.8] },
    { c: [-2.6, 5.4, -0.9], r: [1.6, 1.15, 1.5] }, { c: [0.6, 5.5, -1.9], r: [1.7, 1.2, 1.6] },
    { c: [-0.9, 5.2, 2.1], r: [1.55, 1.1, 1.45] }, { c: [0.6, 8.1, -0.2], r: [1.7, 1.35, 1.65] }] },
  { bend: [0.2, -0.85], noeud: 1, blobs: [
    { c: [0.1, 6.6, -0.8], r: [2.2, 1.6, 2.2] }, { c: [1.9, 5.5, 0.9], r: [1.8, 1.25, 1.65] },
    { c: [-2.0, 5.9, 0.5], r: [1.9, 1.35, 1.75] }, { c: [-0.3, 5.3, -2.7], r: [1.5, 1.05, 1.4] },
    { c: [0.2, 7.9, 0.7], r: [2.0, 1.4, 1.9] }, { c: [-0.4, 9.0, -0.5], r: [1.25, 1.0, 1.2] }] },
];

function chene(v, niveau) {
  const loin = niveau > 0, m = new Pate(), rng = createRng(100 + v), { blobs, bend, noeud } = CHENES[v];
  const nr = 5 + (v % 2), ph = rng.range(0, 6);
  // axe du tronc : une courbe avec du caractère
  const axe = (y) => {
    const t = y / 5;
    return [bend[0] * sin(t * 2.6) * t, bend[1] * sin(t * 2.2 + 0.5) * t];
  };
  const ys = loin ? niveau > 1 ? [-0.15, 0.8, 5.2] : [-0.15, 0.3, 1.0, 2.8, 5.2] : [-0.2, 0.1, 0.35, 0.75, 1.3, 2.1, 3.0, 4.0, 5.2];
  const rayon = (y) => 0.42 * (1 - 0.075 * y) * (y > 3.8 ? 0.94 : 1) + 0.42 * 0.5 * exp(-y * 2.4);
  const pts = ys.map((y) => { const [x, z] = axe(max(0, y)); return [x, y, z, rayon(y)]; });
  const relief = (t, an) => {
    const y = ys[Math.round(t * (ys.length - 1))], e = exp(-y * 2.2);
    const racine = (0.5 + 0.5 * cos(an * nr + ph)) ** 2;
    return 1 + e * (racine * 1.15 - 0.22) + 0.07 * sin(an * 3 + y * 1.1 + ph);
  };
  const couleur = (t, an, y) => {
    const creuxR = 0.5 + 0.5 * cos(an * nr + ph);
    let c = mel(C.ecorceSombre, C.ecorce, 0.35 + 0.65 * doux(0, 1.6, y) * 0.6 + creuxR * 0.35);
    c = mel(c, C.ecorceClaire, doux(2.2, 4.2, y) * 0.3);
    const vert = doux(1.5, 0.05, y + 0.5 * sin(an * 2 + ph)) * (0.35 + 0.65 * creuxR) + 0.45 * doux(0.2, 0.95, cos(an - 2.2)) * doux(3.4, 1.2, y);
    c = mel(c, mel(C.mousseSombre, C.mousse, creuxR), borne(vert, 0, 1) * 0.85);
    return fois(c, 0.62 + 0.38 * doux(-0.1, 0.5, y));
  };
  m.tube(pts, [14, 9, 4][niveau], { couleur, relief, freqU: 2, freqV: 0.3, sway: (t) => t * t * 0.25 });
  if (!loin) {
    // maîtresses branches
    blobs.forEach((b, k) => {
      if (k === 0) return;
      const y0 = 3.5 + (k % 3) * 0.45, [ax, az] = axe(y0), d = [b.c[0] - ax, b.c[1] - 0.2 - y0, b.c[2] - az];
      const pt = (t, r) => [ax + d[0] * t, y0 + d[1] * (t * t * 0.45 + t * 0.55) + 0.25 * sin(t * PI), az + d[2] * t, r];
      m.tube([pt(0, 0.2), pt(0.35, 0.16), pt(0.7, 0.115), pt(1, 0.07)], 5, {
        couleur: (t, an) => mel(C.ecorce, C.ecorceSombre, 0.3 + 0.45 * t + 0.25 * sin(an)), freqU: 1, freqV: 0.4, sway: (t) => 0.2 + t * 0.35,
      });
    });
    if (noeud) {   // un creux sombre dans le tronc, cerclé d'un bourrelet
      const y = 2.15, a = v === 0 ? 1.1 : 3.9, [x, z] = axe(y), r = rayon(y) * 1.02;
      const o = [x + cos(a) * r, y, z + sin(a) * r], n = [cos(a), 0, sin(a)], t = [-sin(a), 0, cos(a)];
      const at = (u, w, h) => [o[0] + t[0] * u + n[0] * h, o[1] + w, o[2] + t[2] * u + n[2] * h];
      const K = 9, cen = m.sommet(...at(0, 0, -0.02), ...n, [0.012, 0.009, 0.010], 0.02, 0, 0, 4);
      const ann = [[0.11, 0.17, 0.02, fois(C.ecorceSombre, 0.35)], [0.155, 0.225, 0.075, C.ecorceClaire], [0.225, 0.31, -0.02, C.ecorce]].map(([rx, ry, h, c]) => Array.from({ length: K }, (_, k) => {
        const q = (k / K) * PI * 2, e = h > 0.05 ? 0.5 : 0.85;
        return m.sommet(...at(cos(q) * rx, sin(q) * ry, h), n[0] * e - t[0] * cos(q) * 0.4, sin(q) * 0.6, n[2] * e - t[2] * cos(q) * 0.4, c, 0.02, k / K, 0.2, 1);
      }));
      for (let k = 0; k < K; k++) {
        const j = (k + 1) % K;
        m.tri(cen, ann[0][j], ann[0][k]);
        for (let q = 0; q < 2; q++) { m.tri(ann[q][k], ann[q][j], ann[q + 1][k]); m.tri(ann[q][j], ann[q + 1][j], ann[q + 1][k]); }
      }
    }
  }
  const peintre = peintreFeuillage(C.chene, blobs, 4.2, 9.4);
  const liste = loin ? blobs.map((b, k) => ({ c: b.c, r: b.r.map((q) => q * (niveau > 1 ? 1.16 : k ? 1.03 : 1.06)) })) : blobs;
  liste.forEach((b, k) => m.masse({
    c: b.c, r: b.r, detail: niveau ? 2 - niveau : k < 4 ? 2 : 1, bosses: 13, relief: [0.3, 0.26, 0][niveau], graine: 1000 + v * 20 + k, couleur: peintre(blobs[k]), plat: 0.72,
    feuilles: loin ? 0 : 38, tailleFeuille: 0.52, sway: loin ? 0.7 : (x, y, z) => 0.45 + 0.5 * hypot(x - b.c[0], z - b.c[2]) / b.r[0],
  }));
  return m.finir();
}

const SAPINS = [
  { h: 11.2, bas: 4.3, tiers: 8, l: 2.15, bend: 0.16 },
  { h: 10.2, bas: 4.0, tiers: 7, l: 2.45, bend: -0.24 },
  { h: 12.0, bas: 4.9, tiers: 8, l: 1.85, bend: 0.08 },
];

function sapin(v, niveau) {
  const loin = niveau > 0, m = new Pate(), rng = createRng(200 + v), S = SAPINS[v];
  const axe = (y) => S.bend * sin((y / S.h) * 3);
  const ys = loin ? [-0.15, 3.4, S.h * 0.8] : [-0.2, 0.15, 0.6, 1.6, 3.2, 5.5, S.h * 0.86];
  const ph = rng.range(0, 6);
  m.tube(ys.map((y) => [axe(y), y, 0, 0.34 * (1 - 0.075 * max(0, y)) + 0.15 * exp(-y * 2.6)]), loin ? 5 : 10, {
    couleur: (t, an, y) => {
      const c = mel(C.ecorceSombre, C.ecorceSapin, 0.4 + 0.5 * doux(0, 2, y) + 0.2 * sin(an * 5 + ph));
      return fois(mel(c, C.mousse, 0.75 * doux(0.9, 0.0, y + 0.3 * sin(an * 3 + ph))), (0.65 + 0.35 * doux(0, 0.6, y)) * (1 - 0.6 * doux(S.bas - 0.8, S.bas + 1.2, y)));
    },
    relief: (t, an) => 1 + (t < 0.4 ? 0.3 * (0.5 + 0.5 * cos(an * 5 + ph)) * (1 - t / 0.4) : 0), freqU: 2, freqV: 0.3, sway: (t) => t * 0.2,
  });
  const rng2 = createRng(250 + v);
  if (!loin) {                                          // quelques chicots morts sous les branches
    for (let k = 0; k < 4; k++) {
      const y = S.bas - 0.5 - k * 0.42, a = ph + k * 2.3, l = rng2.range(0.55, 0.95), x = axe(y);
      m.tube([[x + cos(a) * 0.2, y, sin(a) * 0.2, 0.045], [x + cos(a) * l * 0.7, y - 0.02, sin(a) * l * 0.7, 0.03], [x + cos(a + 0.2) * l * 1.3, y + 0.12, sin(a + 0.2) * l * 1.3, 0.006]], 3, { couleur: () => mel(C.ecorceSombre, C.ecorceSapin, 0.55), sway: () => 0.08 });
    }
  }
  const tiers = S.tiers;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1), y = S.bas + (S.h - S.bas - 0.55) * (t ** 0.9), L = S.l * (1 - t * 0.84) * (k ? 1 : 0.9);
    const cx = axe(y), chute = 0.7 * (0.4 + 0.6 * (1 - t));
    const n = Math.round(8.4 - t * 3.4), dec = rng.range(0, 6);
    const sombre = mel(C.sapin[0], C.sapin[1], t * 0.6), clair = mel(C.sapin[1], C.sapin[2], 0.35 + t * 0.5);
    const hy = (f) => 0.4 * (1 - f) - chute * f * f + 0.1 * f * f * f * f;   // profil d'une branche
    if (loin) {      // mêmes pointes au même endroit que de près : le changement de modèle ne se voit pas
      const B = Array.from({ length: n }, (_, j) => ({ a: dec + ((j + rng.range(-0.16, 0.16)) / n) * PI * 2, l: L * rng.range(0.82, 1.14), w: rng.next(), up: rng.range(-0.16, 0.16), t: rng.range(0.84, 1.2) }));
      const cen = m.sommet(cx, y + 0.62 + (k === tiers - 1 ? 0.7 : 0), 0, 0, 1, 0, mel(sombre, clair, 0.4), 0.6, 0.2, 0.2, 0), des = m.sommet(cx, y + 0.3, 0, 0, -1, 0, fois(sombre, 0.62), 0.6, 0.4, 0.3, 0), hau = [], bas = [];
      const pose = (a, r, h, c, u) => {
        const x = cos(a), z = sin(a);
        hau.push(m.sommet(cx + x * r, h, z * r, x * 0.6, 0.72, z * 0.6, c, 0.75, u, r * 0.3 + k * 0.23, 0));
        bas.push(m.sommet(cx + x * r, h - 0.03, z * r, x * 0.4, -0.75, z * 0.4, fois(c, 0.85), 0.75, u, r * 0.3, 0));
      };
      B.forEach((q, j) => {
        const p = B[(j + 1) % n], a2 = p.a + (j === n - 1 ? PI * 2 : 0);
        pose(q.a, q.l * 1.05, y + q.up + hy(1.05) - 0.05, fois(clair, q.t), j * 0.74);
        pose((q.a + a2) / 2, (q.l + p.l) * 0.31, y + hy(0.62) - 0.12, fois(mel(sombre, clair, 0.35), q.t), j * 0.74 + 0.37);
      });
      for (let j = 0; j < n * 2; j++) { const q = (j + 1) % (n * 2); m.tri(cen, hau[q], hau[j]); m.tri(des, bas[j], bas[q]); }
      continue;
    }
    // chaque étage : des branches en palmes dentelées qui retombent, avec un dessous plus sombre
    for (let j = 0; j < n; j++) {
      const a = dec + ((j + rng.range(-0.16, 0.16)) / n) * PI * 2, l = L * rng.range(0.82, 1.14), w = ((PI * 2 * L * 0.62) / n) * 1.32 * rng.range(0.9, 1.1);
      const dx = cos(a), dz = sin(a), sx = -dz, sz = dx, up = rng.range(-0.16, 0.16), tint = rng.range(0.84, 1.2);
      const pt = (f, s, h) => [cx + dx * f * l + sx * s * w, y + up + hy(f) + h, dz * f * l + sz * s * w];
      const col = (f, s) => fois(mel(sombre, clair, borne(f * 0.85 + abs(s) * 0.45 - 0.08, 0, 1)), tint);
      const som = (f, s, h) => {
        const q = [dx * (0.3 + f * 0.6) + sx * s * 1.1, 0.9, dz * (0.3 + f * 0.6) + sz * s * 1.1], r = hypot(...q);
        return m.sommet(...pt(f, s, h), q[0] / r, q[1] / r, q[2] / r, col(f, s), 0.35 + f * 0.65, f * 0.6 + j * 0.37, s * 0.5 + k * 0.23, 0);
      };
      const som2 = (f, s, h) => m.sommet(...pt(f, s, h - 0.03), dx * f * 0.6 + sx * s * 0.5, -0.75, dz * f * 0.6 + sz * s * 0.5, fois(col(f, s), 0.62 + 0.5 * f), 0.35 + f * 0.65, f * 0.6 + j * 0.37, s * 0.5 + k * 0.23, 0);
      const E = [[0.04, 0.16, -0.04], [0.36, 0.5, -0.17], [0.40, 0.33, -0.07], [0.62, 0.47, -0.17], [0.66, 0.28, -0.06], [0.85, 0.32, -0.14], [0.88, 0.14, -0.04], [1.08, 0.0, -0.06]];
      const e = [som(0, 0, 0.06), som(0.36, 0, 0.06), som(0.64, 0, 0.04), som(0.87, 0, 0.0)], tip = som(1.08, 0, -0.06);
      const d0 = som2(0.02, 0, 0.02), d1 = som2(0.6, 0, -0.02);
      for (const g of [1, -1]) {
        const b = E.slice(0, 7).map(([f, s, h]) => som(f, s * g, h)), u = E.map(([f, s, h]) => som2(f, s * g, h));
        const T = g > 0 ? (p, q, r) => m.tri(p, r, q) : (p, q, r) => m.tri(p, q, r), U = g > 0 ? (p, q, r) => m.tri(p, q, r) : (p, q, r) => m.tri(p, r, q);
        T(e[0], b[0], b[1]); T(e[0], b[1], e[1]); T(e[1], b[1], b[2]); T(e[1], b[2], b[3]); T(e[1], b[3], e[2]); T(e[2], b[3], b[4]); T(e[2], b[4], b[5]); T(e[2], b[5], e[3]); T(e[3], b[5], b[6]); T(e[3], b[6], tip);
        U(d0, u[0], u[1]); U(d0, u[1], d1); U(d1, u[1], u[3]); U(d1, u[3], u[5]); U(d1, u[5], u[7]);
      }
    }
  }
  if (!loin) {   // flèche
    const y = S.h - 0.75, x = axe(y);
    m.tube([[x, y, 0, 0.2], [x, S.h + 0.35, 0, 0.01]], 5, { couleur: (t) => mel(C.sapin[1], C.sapin[2], 0.4 + t * 0.6), nature: 0, sway: () => 0.8 });
  }
  return m.finir();
}

const BOULEAUX = [
  { bend: [0.5, 0.25], jumeau: 0, blobs: [
    { c: [0.55, 7.5, 0.2], r: [1.75, 1.5, 1.65] }, { c: [-0.75, 6.3, 0.55], r: [1.45, 0.95, 1.3] }, { c: [1.6, 6.1, -0.45], r: [1.4, 0.9, 1.25] },
    { c: [0.2, 5.5, -1.1], r: [1.3, 0.75, 1.15] }, { c: [0.45, 8.9, 0.1], r: [1.05, 1.15, 1.0] }, { c: [0.8, 5.2, 1.25], r: [1.1, 0.62, 1.0] }] },
  { bend: [-0.45, 0.5], jumeau: 1, blobs: [
    { c: [-0.7, 7.3, 0.5], r: [1.7, 1.35, 1.6] }, { c: [0.95, 6.6, -0.7], r: [1.6, 1.15, 1.5] }, { c: [-1.6, 5.9, -0.3], r: [1.3, 0.8, 1.2] },
    { c: [-0.1, 5.4, 1.5], r: [1.3, 0.75, 1.15] }, { c: [1.7, 5.4, 0.3], r: [1.15, 0.7, 1.05] }, { c: [-0.4, 8.7, 0.4], r: [1.05, 1.1, 1.0] }] },
];

function bouleau(v, niveau) {
  const loin = niveau > 0, m = new Pate(), { blobs, bend, jumeau } = BOULEAUX[v];
  const tronc = (bx, bz, r0, x0, z0, H) => {
    const ys = niveau > 1 ? [-0.1, H] : loin ? [-0.1, 2.6, H] : [-0.15, 0.2, 0.7, 1.7, 2.9, 4.3, 5.9, H];
    m.tube(ys.map((y) => { const t = max(0, y) / 6; return [x0 + bx * sin(t * 2.3) * t, y, z0 + bz * sin(t * 2.6) * t, r0 * (1 - 0.095 * max(0, y)) + r0 * 0.55 * exp(-y * 4)]; }), [8, 5, 3][niveau], {
      couleur: (t, an, y) => {
        const c = mel(C.troncOmbre, C.tronc, 0.45 + 0.55 * doux(0.2, 1.6, y) - 0.12 * sin(an * 2));
        return mel(c, mel(C.mousseSombre, C.ecorceSombre, 0.45), 0.85 * doux(0.75, 0.0, y + 0.22 * sin(an * 3 + v)));
      },
      nature: 2, freqU: 1, freqV: 0.36, sway: (t) => t * t * 0.4,
    });
  };
  tronc(bend[0], bend[1], 0.235, 0, 0, 7.6);
  if (jumeau) tronc(-bend[0] * 2.6, -bend[1] * 2.0, 0.15, 0.13, -0.1, 6.4);
  if (!loin) blobs.slice(1, 6).forEach((b, k) => {
    const y0 = 3.9 + k * 0.5, t = y0 / 6, x = bend[0] * sin(t * 2.3) * t, z = bend[1] * sin(t * 2.6) * t;
    m.tube([[x, y0, z, 0.075], [(x + b.c[0]) / 2, (y0 + b.c[1]) / 2 + 0.15, (z + b.c[2]) / 2, 0.05], [b.c[0], b.c[1], b.c[2], 0.02]], 4, { couleur: () => mel(C.troncOmbre, C.ecorceSombre, 0.45), nature: 2, sway: (q) => 0.3 + q * 0.4 });
  });
  const peintre = peintreFeuillage(C.bouleau, blobs, 4.8, 9.4);
  blobs.forEach((b, k) => m.masse({
    c: b.c, r: niveau > 1 ? fois(b.r, 1.16) : b.r, detail: niveau ? 2 - niveau : k < 3 ? 2 : 1, bosses: 11, relief: [0.42, 0.36, 0][niveau], graine: 1100 + v * 20 + k, couleur: peintre(b), plat: 0.85, freq: 0.5,
    feuilles: loin ? 0 : 42, tailleFeuille: 0.5, sway: loin ? 0.9 : (x, y, z) => 0.6 + 0.6 * hypot(x - b.c[0], z - b.c[2]) / b.r[0],
  }));
  return m.finir();
}

// silhouettes simples pour les ombres : [x, y, z, rayon, rayon vertical]
const SILHOUETTES = {
  chene: CHENES.map((t) => t.blobs.slice(0, 5).map((b) => [...b.c, b.r[0] * 0.84, b.r[1] * 0.8])),
  sapin: SAPINS.map((s) => [0.02, 0.3, 0.58, 0.82].map((t) => [0, s.bas + (s.h - s.bas) * t, 0, s.l * (0.86 - t * 0.78), 0.9])),
  bouleau: BOULEAUX.map((t) => t.blobs.slice(0, 5).map((b) => [...b.c, b.r[0] * 0.78, b.r[1] * 0.8])),
};

// ───────────────────────── Rochers et souches ─────────────────────────

function rocher(v) {
  const m = new Pate(), rng = createRng(400 + v), ico = icosphere(3), nb = ico.p.length / 3;
  const plans = Array.from({ length: 11 }, (_, k) => {
    const y = rng.range(-0.25, 1), a = k * 2.4 + rng.range(-0.4, 0.4), q = sqrt(max(0, 1 - y * y));
    return [cos(a) * q, y, sin(a) * q, rng.range(0.7, 0.93)];
  });
  const ecrase = [0.86, 0.66, 0.98][v], P = [], normales = [];
  for (let k = 0; k < nb; k++) {
    let [x, y, z] = [ico.p[k * 3], ico.p[k * 3 + 1], ico.p[k * 3 + 2]], d = 1.12, face = null;
    for (const q of plans) { const s = x * q[0] + y * q[1] + z * q[2]; if (s > 0.05 && q[3] / s < d) { d = q[3] / s; face = q; } }
    normales.push(face);
    P.push([x * d * (v === 1 ? 1.12 : 1), max(-0.25, y * d * ecrase), z * d]);
  }
  const v0 = m.nb, i0 = m.i.length;
  P.forEach((q) => m.sommet(...q, 0, 1, 0, C.pierre, 0, q[0] * 0.45 + q[1] * 0.2, q[2] * 0.45 + q[1] * 0.4, 3));
  for (let k = 0; k < ico.i.length; k += 3) if (P[ico.i[k]][1] > -0.24 || P[ico.i[k + 1]][1] > -0.24 || P[ico.i[k + 2]][1] > -0.24) m.tri(ico.i[k], ico.i[k + 1], ico.i[k + 2]);
  m.lisse(v0, i0);
  for (let k = 0; k < nb; k++) {          // chaque pan garde sa propre lumière : arêtes nettes
    const f = normales[k];
    if (f) { const n = [f[0], f[1] / ecrase, f[2]], l = hypot(...n); for (let a = 0; a < 3; a++) m.n[k * 3 + a] = m.n[k * 3 + a] * 0.25 + (n[a] / l) * 0.75; }
    const ny = m.n[k * 3 + 1], [x, y, z] = P[k];
    let c = mel(C.pierreSombre, C.pierre, doux(-0.1, 0.5, y) * 0.7 + 0.3 * doux(-0.4, 0.5, ny));
    c = mel(c, C.pierreClaire, 0.5 * doux(0.35, 0.9, ny));
    const mousse = doux(0.5, 0.62, ny * 0.8 + 0.22 * y + 0.2 * sin(x * 5.1 + v * 2) * cos(z * 4.3 + v));
    c = mel(c, mel(C.mousseSombre, C.mousse, doux(0.6, 1, ny)), mousse);
    c = mel(c, C.mousseSombre, 0.7 * doux(0.16, -0.02, y));
    m.c.splice(k * 3, 3, ...c);
  }
  return m.finir();
}

function champignon(m, x, y, z, h, r, chapeau, rng, K = 8) {
  const lean = rng.range(-0.18, 0.18) * h, sway = 0;
  const pied = teinte(0xefe3c8);
  m.tube([[x, y - 0.02, z, r * 0.42], [x + lean * 0.4, y + h * 0.5, z, r * 0.3], [x + lean, y + h, z, r * 0.34]], 5, { couleur: (t) => mel(fois(pied, 0.6), pied, t), nature: 4, sway: () => sway });
  const cx = x + lean, cy = y + h * 0.92, ann = [[1, 0.0, 0.1], [0.86, 0.34, 0.6], [0.5, 0.62, 0.85]].map(([a, b, n]) => Array.from({ length: K }, (_, k) => {
    const q = (k / K) * PI * 2;
    return m.sommet(cx + cos(q) * r * a, cy + b * r, z + sin(q) * r * a, cos(q) * (1 - n * 0.7), n, sin(q) * (1 - n * 0.7), mel(fois(chapeau, 0.72), fois(chapeau, 1.15), b * 1.4), sway, 0, 0, 4);
  }));
  const top = m.sommet(cx, cy + r * 0.72, z, 0, 1, 0, fois(chapeau, 1.2), sway, 0, 0, 4), des = m.sommet(cx, cy + 0.08 * r, z, 0, -1, 0, fois(pied, 0.55), sway, 0, 0, 4);
  for (let k = 0; k < K; k++) {
    const j = (k + 1) % K;
    for (let q = 0; q < 2; q++) { m.tri(ann[q][k], ann[q + 1][k], ann[q][j]); m.tri(ann[q][j], ann[q + 1][k], ann[q + 1][j]); }
    m.tri(ann[2][k], top, ann[2][j]); m.tri(des, ann[0][k], ann[0][j]);
  }
}

function souche() {
  const m = new Pate(), rng = createRng(500), nr = 6, ph = 1;
  const haut = 0.95, ys = [-0.24, 0.05, 0.25, 0.55, haut];
  m.tube(ys.map((y) => [0, y, 0, 0.98 * (0.94 + 0.3 * exp(-y * 4))]), 18, {
    relief: (t, an) => { const y = ys[Math.round(t * 4)]; return 1 + exp(-y * 3.4) * ((0.5 + 0.5 * cos(an * nr + ph)) ** 2 * 0.62 - 0.12) + 0.035 * sin(an * 7); },
    couleur: (t, an, y) => {
      const c = mel(C.ecorceSombre, C.ecorceClaire, 0.25 + 0.4 * doux(0, 0.9, y) + 0.25 * sin(an * 7));
      return mel(c, C.mousse, 0.9 * doux(0.35, 0.9, 0.5 + 0.5 * cos(an - 1.9) + 0.3 * sin(an * 5) - y * 0.25));
    },
    freqU: 2, freqV: 0.5,
  });
  // dessus : cernes du bois
  const K = 18, anneaux = [0.99, 0.9, 0.885, 0.72, 0.7, 0.54, 0.52, 0.36, 0.34, 0.18, 0.16];
  let avant = null;
  anneaux.forEach((r, q) => {
    const col = q === 0 ? C.ecorceSombre : q === 1 ? C.boisCerne : q % 2 ? mel(C.boisCerne, C.bois, 0.25) : C.bois;
    const cer = Array.from({ length: K }, (_, k) => { const a = (k / K) * PI * 2, d = r * 0.97 * (1 + 0.035 * sin(a * 7)) + 0.012 * sin(a * 3 + q); return m.sommet(cos(a) * d + (0.99 - r) * 0.08, haut + (q ? 0.0 : 0.02) + 0.02 * sin(a * 2 + 1), sin(a) * d, 0, 1, 0, col, 0, 0, 0, 4); });
    if (avant) for (let k = 0; k < K; k++) { const j = (k + 1) % K; m.tri(avant[k], cer[k], avant[j]); m.tri(avant[j], cer[k], cer[j]); }
    avant = cer;
  });
  const cen = m.sommet(0.07, haut, 0, 0, 1, 0, C.boisCerne, 0, 0, 0, 4);
  for (let k = 0; k < K; k++) m.tri(avant[k], cen, avant[(k + 1) % K]);
  const ocre = teinte(0xd98a35);
  for (const [a, d, h, r] of [[2.6, 1.32, 0.26, 0.2], [2.95, 1.45, 0.17, 0.14], [2.3, 1.42, 0.15, 0.12], [5.2, 1.4, 0.2, 0.16]]) champignon(m, cos(a) * d, 0, sin(a) * d, h, r, ocre, rng);
  return m.finir();
}

/** Matière du décor : celle de materials.js + texture peinte + feuilles traversées par la lumière. */
function matiereDecor(detail, { wind = 0, fade = true } = {}) {
  const m = sceneryMaterial({ wind, fade, sway: true });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.uDetail = { value: detail };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aUvk; varying vec3 vUvk; varying float vCache; uniform vec3 uHero, uEye; uniform vec4 uCible;\nfloat devant(vec2 p, vec2 but, float r) {   // 1 = tronc entre l\'œil et ce point\n  vec2 ab = but - uEye.xz; p -= uEye.xz; float l2 = dot(ab, ab), d = dot(p, ab);\n  return (1.0 - smoothstep(r, r + 0.5 + 0.8 * uCible.w, length(p - ab * clamp(d / l2, 0.0, 1.0)))) * (1.0 - smoothstep(-0.7, -0.2, (d - l2) / sqrt(l2)));\n}')
      .replace('#include <color_vertex>', `
        vUvk = aUvk; vColor = color; vCache = 0.0;
        ${fade ? `
        #ifdef USE_INSTANCING
          if (aUvk.z > 0.5 && aUvk.z < 2.5) {   // tronc devant le soldat ou le loup visé : il devient un fantôme sur toute sa hauteur
            vec2 p = instanceMatrix[3].xz; float r = 0.5 * length(instanceMatrix[0].xyz);
            vCache = max(devant(p, uHero.xz, r), devant(p, uCible.xz, r));
          }
        #endif` : ''}
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(instanceColor, vec3(1.0), 0.8 * step(0.5, aUvk.z));
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail; varying vec3 vUvk; varying float vCache;')
      .replace('#include <map_fragment>', `
        ${fade ? `if (vUvk.z < 0.5) {   // le feuillage tout près de l'œil s'efface largement
          float pres = distance(vWorldP, uEye);
          if ((1.0 - smoothstep(3.4, 5.6, pres)) * uFade > dither4(gl_FragCoord.xy)) discard;
        }
        if (vCache * uFade * 0.8 > dither4(gl_FragCoord.xy)) discard;` : ''}
        vec4 tx = texture2D(uDetail, vUvk.xy);
        float grain = vUvk.z < 0.5 ? tx.r : vUvk.z < 1.5 ? tx.g : vUvk.z < 2.5 ? tx.b : vUvk.z < 3.5 ? tx.a : 0.5;
        diffuseColor.rgb *= vUvk.z > 1.5 && vUvk.z < 2.5 ? vec3(grain * 1.3) : mix(vec3(0.42, 0.50, 0.58), vec3(1.62, 1.52, 1.36), grain);`)
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
          if (vUvk.z < 0.5) {
            float contre = max(dot(vFogPos / max(vFogDepth, 0.01), vec3(${SOLEIL.toArray().map((v) => v.toFixed(4)).join(',')})), 0.0);
            float dessous = max(0.0, -dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
            outgoingLight += diffuseColor.rgb * (vec3(1.0, 0.86, 0.42) * contre * contre * (0.35 + grain) * 0.9 + vec3(0.26, 0.36, 0.20) * dessous);
          }
        #endif
        #include <opaque_fragment>`);
  };
  const cle = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${cle}-decor`;
  return m;
}

// ───────────────────────── Lots d'objets fixes, triés et découpés selon la vue ─────────────────────────

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Tampon d'instances réécrit sans créer d'objet ; n'envoie que la partie utile. */
class Tampon {
  constructor(attr) { this.a = attr; this.plage = { start: 0, count: 0 }; attr.setUsage(THREE.DynamicDrawUsage); }

  envoyer(count) {
    this.plage.start = 0; this.plage.count = count * this.a.itemSize;
    this.a.updateRanges.length = 0;
    this.a.updateRanges.push(this.plage);
    this.a.needsUpdate = true;
  }
}

/**
 * Un modèle répété : objets = [{x, y, z, sx, sy, rot, tilt?, col?}], niveaux = [{geo, mat, jusque}] (du plus près au plus loin).
 */
class Lot {
  constructor(groupe, nom, objets, niveaux, { haut, rayon, ordre = 1, portee = Infinity, arbre = false }) {
    const n = objets.length;
    Object.assign(this, { n, nb: 0, haut, rayon, portee, niveaux, arbre });
    this.pos = new Float32Array(n * 4); this.mats = new Float32Array(n * 16); this.cols = new Float32Array(n * 3);
    objets.forEach((o, k) => {
      this.pos.set([o.x, o.y, o.z, o.sx], k * 4);
      _m4.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.tilt || 0, o.rot, o.tilt2 || 0)), _s.set(o.sx, o.sy ?? o.sx, o.sx)).toArray(this.mats, k * 16);
      this.cols.set(o.col || [1, 1, 1], k * 3);
    });
    this.maille = niveaux.map((l, q) => {
      const im = new THREE.InstancedMesh(l.geo, l.mat, max(1, n));
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max(1, n) * 3), 3);
      im.count = 0; im.visible = false; im.frustumCulled = false; im.receiveShadow = true;
      im.renderOrder = ordre + q * 0.1; im.name = `${nom}-${q}`; im.matrixAutoUpdate = false;
      groupe.add(im);
      return { im, t: new Tampon(im.instanceMatrix), tc: new Tampon(im.instanceColor), n: 0 };
    });
    this.ordre = new Uint16Array(n); this.dist = new Float32Array(n);
  }

  /** Garde ce que la caméra voit, du plus proche au plus loin. */
  trier(vue, ex, ez, loin) {
    const { pos, ordre, dist } = this;
    const lim = min(this.portee * (loin / QUALITES.belle.vue), loin);
    let nb = 0;
    for (let k = 0; k < this.n; k++) {
      const x = pos[k * 4], y = pos[k * 4 + 1], z = pos[k * 4 + 2], s = pos[k * 4 + 3];
      const d = Math.sqrt((x - ex) * (x - ex) + (z - ez) * (z - ez));   // hypot crée des nombres jetables
      if (d > lim + 2 || !vue(x, y + this.haut * s, z, this.rayon * s)) continue;
      let j = nb++;                                        // tri par insertion : peu d'objets
      while (j > 0 && dist[j - 1] > d) { dist[j] = dist[j - 1]; ordre[j] = ordre[j - 1]; j--; }
      dist[j] = d; ordre[j] = k;
    }
    this.nb = nb;
  }

  /** Remplit les tampons. `demi` raccourcit toutes les distances, `plafond` celle du modèle détaillé. */
  remplir(demi, plafond) {
    const { ordre, dist, maille, nb } = this;
    for (const l of maille) l.n = 0;
    for (let j = 0; j < nb; j++) {
      const k = ordre[j];
      let q = 0;
      while (q < maille.length - 1 && dist[j] > (q ? this.niveaux[q].jusque * demi : min(this.niveaux[0].jusque * demi, plafond))) q++;
      const l = maille[q], i = l.n++, M = l.im.instanceMatrix.array, T = l.im.instanceColor.array;
      for (let a = 0; a < 16; a++) M[i * 16 + a] = this.mats[k * 16 + a];
      for (let a = 0; a < 3; a++) T[i * 3 + a] = this.cols[k * 3 + a];
    }
    for (const l of maille) {
      l.im.count = l.n; l.im.visible = l.n > 0;
      if (l.n) { l.t.envoyer(l.n); l.tc.envoyer(l.n); }
    }
  }
}

// ───────────────────────── Sous-bois ─────────────────────────

/** Matière du sous-bois : posée sur la carte du sol, s'écarte sous les pas, pousse en douceur au loin. */
function matiereSemis(carte, grain, uPortee) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uCarte: { value: carte }, uGrain: { value: grain }, uPortee });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        ${SOL_GLSL}
        attribute vec4 aPose; attribute vec3 aVar; attribute vec2 aK;   // x,y,z,taille ; angle, rang, teinte ; part du sol, souplesse
        uniform vec3 uHero; uniform float uPortee; varying float vSoleil;`)
      .replace('#include <color_vertex>', `
        vec4 ca = texture2D(uCarte, surCarte(aPose.xz));
        float cr = cos(aVar.x), sr = sin(aVar.x);
        float limite = uPortee * (1.0 - 0.6 * aVar.y);
        float taille = aPose.w * (1.0 - smoothstep(limite - 3.0, limite, distance(aPose.xz, uHero.xz)));
        vSoleil = soleilAuSol(aPose.xz, ca.b);
        vec3 sol = teinteHerbe(ca, texture2D(uGrain, aPose.xz * 0.023).a, texture2D(uGrain, aPose.xz * 0.083 + 0.37).a);
        vColor = mix(color, sol * color, aK.x) * (0.86 + 0.28 * aVar.z);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal.x * cr + normal.z * sr, normal.y, normal.z * cr - normal.x * sr);')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position.x * cr + position.z * sr, position.y, position.z * cr - position.x * sr) * taille;
        float ph = uTime * 1.7 + aPose.x * 0.5 + aPose.z * 0.4;
        transformed.xz += vec2(sin(ph) + 0.4 * sin(ph * 2.3 + aVar.x), 0.7 * cos(ph * 0.9)) * aK.y * 0.07 * uWind * taille;
        vec2 ecart = aPose.xz + transformed.xz - uHero.xz;
        float pas = exp(-dot(ecart, ecart) * 2.6) * aK.y;           // l'herbe se couche autour des bottes
        transformed.xz += normalize(ecart + 1e-3) * pas * 0.32; transformed.y *= 1.0 - 0.55 * pas;
        transformed += aPose.xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSoleil;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_toon_fragment>', '#include <lights_toon_fragment>\nfloat soleil = vSoleil;');
    soleilPeint(s);
  };
  m.customProgramCacheKey = () => 'foret-semis';
  return m;
}

/** Petite fabrique pour le sous-bois : part = 1 si la couleur suit celle du sol. */
class Brin extends Pate {
  constructor() { super(); this.k = []; this.part = 0; }

  s1(x, y, z, n, c, souple) { this.k.push(this.part, souple); return super.sommet(x, y, z, n[0], n[1], n[2], c); }

  finirBrin() {
    const g = this.finir();
    g.deleteAttribute('aSway'); g.deleteAttribute('aUvk');
    while (this.k.length < this.nb * 2) this.k.push(0, 0);
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 2));
    return g;
  }

  /** Feuille longue courbée, en ruban pointu. */
  lame(a, r0, long, larg, penche, y0, bas, haut, seg = 2, souple = 1) {
    const dx = cos(a), dz = sin(a), sx = -dz * larg, sz = dx * larg;
    let g = null, d = null;
    for (let q = 0; q <= seg; q++) {
      const t = q / seg, f = r0 + penche * t * t, y = y0 + long * (t - 0.28 * t * t * min(1.4, penche / long)), w = q === seg ? 0 : (1 - t * 0.55) * (q ? 1 : 0.75);
      const n = [dx * 0.25, 0.95, dz * 0.25], c = mel(bas, haut, t), k = souple * t;
      if (q === seg) { const p = this.s1(dx * f, y, dz * f, n, c, k); this.tri(g, d, p); break; }
      const ng = this.s1(dx * f - sx * w, y, dz * f - sz * w, n, c, k), nd = this.s1(dx * f + sx * w, y, dz * f + sz * w, n, c, k);
      if (q) { this.tri(g, d, ng); this.tri(d, nd, ng); }
      g = ng; d = nd;
    }
  }
}

const BLANC = [1, 1, 1];
function geosSousBois() {
  const out = {}, rng = createRng(77);
  const faire = (nom, f) => { const b = new Brin(); f(b); out[nom] = b.finirBrin(); };
  faire('herbe', (b) => {
    b.part = 1;
    for (let k = 0; k < 8; k++) b.lame(k * 2.4 + rng.range(-0.3, 0.3), rng.range(0.02, 0.15), k % 2 ? rng.range(0.14, 0.24) : rng.range(0.26, 0.4), rng.range(0.026, 0.038), rng.range(0.06, 0.2), -0.03, [0.72, 0.78, 0.8], [1.75, 1.65, 1.15], k % 2 ? 1 : 2);
  });
  faire('herbe_', (b) => {   // la même au loin, avec moins de brins
    b.part = 1;
    for (let k = 0; k < 3; k++) b.lame(k * 2.1 + 0.3, 0.07, 0.28 + 0.04 * k, 0.05, 0.15, -0.03, [0.72, 0.78, 0.8], [1.75, 1.65, 1.15], 2);
  });
  faire('hautes', (b) => {
    b.part = 1;
    for (let k = 0; k < 7; k++) b.lame(k * 2.4 + rng.range(-0.3, 0.3), rng.range(0.02, 0.12), rng.range(0.38, 0.62), rng.range(0.024, 0.034), rng.range(0.12, 0.34), -0.03, [0.7, 0.76, 0.8], [2.1, 1.8, 1.1], k % 2 ? 2 : 3);
    b.part = 0;
    const epi = teinte(0xd8b56a);
    for (let k = 0; k < 2; k++) {
      const a = k * 2.6 + 0.4, x = cos(a) * 0.16, z = sin(a) * 0.16, h = 0.66 + k * 0.05;
      b.lame(a, 0.03, h, 0.008, 0.13, 0, epi, epi, 1);
      for (const [q, w] of [[0, 0.013], [0.055, 0.016], [0.11, 0.011]]) { const c = [0, 1, 0]; const p = [b.s1(x - w, h * 0.78 + q, z, c, epi, 0.8), b.s1(x + w, h * 0.78 + q, z, c, epi, 0.8), b.s1(x * 1.15, h * 0.78 + q + 0.13, z * 1.15, c, fois(epi, 1.3), 0.95)]; b.tri(...p); }
    }
  });
  faire('fougere', (b) => {
    const bas = teinte(0x1e5538), haut = teinte(0x74a846);
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * PI * 2 + rng.range(-0.2, 0.2), L = rng.range(0.5, 0.7), H = rng.range(0.34, 0.5), dx = cos(a), dz = sin(a);
      const axe = (t) => [dx * L * t, H * (1.9 * t - 1.25 * t * t), dz * L * t];
      const N = 5;
      for (let k = 0; k < N; k++) {
        const t0 = 0.12 + 0.8 * (k / N), t1 = t0 + 0.16, w = 0.18 * sin(PI * (0.18 + 0.78 * (k + 0.4) / N)), c0 = mel(bas, haut, t0 * 0.8), c1 = mel(bas, haut, 0.25 + t0);
        for (const g of [-1, 1]) {
          const p = axe(t0), q = axe(t1), e = axe(t0 + 0.13), n = [dx * 0.2 - dz * g * 0.25, 0.9, dz * 0.2 + dx * g * 0.25];
          b.tri(b.s1(...p, n, c0, t0), b.s1(...q, n, c0, t1), b.s1(e[0] - dz * w * g, e[1] - 0.05, e[2] + dx * w * g, n, c1, t1));
        }
      }
      const p = axe(0.86), q = axe(1.04); b.tri(b.s1(p[0] - dz * 0.03, p[1], p[2] + dx * 0.03, [0, 1, 0], haut, 0.9), b.s1(p[0] + dz * 0.03, p[1], p[2] - dx * 0.03, [0, 1, 0], haut, 0.9), b.s1(...q, [0, 1, 0], haut, 1));
      const u = axe(0), w2 = axe(0.5); b.tri(b.s1(u[0] - dz * 0.014, 0, u[2] + dx * 0.014, [0, 1, 0], bas, 0), b.s1(u[0] + dz * 0.014, 0, u[2] - dx * 0.014, [0, 1, 0], bas, 0), b.s1(...w2, [0, 1, 0], bas, 0.5));
    }
  });
  faire('plante', (b) => {
    const bas = teinte(0x1f5a40), haut = teinte(0x5f9d4c), nerv = teinte(0x8fc067);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + rng.range(-0.2, 0.2), L = rng.range(0.26, 0.4), H = rng.range(0.1, 0.24), w = L * 0.34, dx = cos(a), dz = sin(a);
      const pt = (t, s, h) => [dx * L * t - dz * w * s, H * (1.7 * t - t * t * 1.05) + h, dz * L * t + dx * w * s];
      const n = (s) => [dx * 0.15 - dz * s * -0.4, 0.9, dz * 0.15 + dx * s * -0.4];
      const o = b.s1(...pt(0, 0, 0), [0, 1, 0], bas, 0), m1 = b.s1(...pt(0.5, 0, -0.02), [0, 1, 0], nerv, 0.4), t = b.s1(...pt(1.08, 0, -0.02), [0, 1, 0], haut, 0.8);
      const g = b.s1(...pt(0.45, 1, 0.035), n(1), haut, 0.45), d = b.s1(...pt(0.45, -1, 0.035), n(-1), mel(bas, haut, 0.65), 0.45);
      b.tri(o, g, m1); b.tri(o, m1, d); b.tri(m1, g, t); b.tri(m1, t, d);
    }
  });
  const fleurs = (nom, petale, coeur, tige, nbP, r, h, forme) => faire(nom, (b) => {
    for (let k = 0; k < 4; k++) {
      const a = k * 2.4 + 0.5, d = 0.05 + 0.065 * k, x = cos(a) * d, z = sin(a) * d, H = h * rng.range(0.7, 1.15), lx = x * 1.35, lz = z * 1.35;
      b.tri(b.s1(x - 0.014, 0, z, [0, 1, 0], tige, 0), b.s1(x + 0.014, 0, z, [0, 1, 0], tige, 0), b.s1(lx, H, lz, [0, 1, 0], tige, 0.8));
      const R = r * rng.range(0.85, 1.15), penche = rng.range(-0.25, 0.25);
      if (forme === 'marguerite') {
        const c = b.s1(lx, H + 0.012, lz, [0, 1, 0], coeur, 0.8);
        for (let q = 0; q < nbP; q++) {
          const u = (q / nbP) * PI * 2, v = u + (PI / nbP) * 0.86, w = u - (PI / nbP) * 0.86, y = (t) => H + cos(t) * penche * R + 0.02;
          b.tri(c, b.s1(lx + cos(v) * R, y(v), lz + sin(v) * R, [0, 1, 0], petale, 0.85), b.s1(lx + cos(w) * R, y(w), lz + sin(w) * R, [0, 1, 0], petale, 0.85));
        }
        const e = Array.from({ length: 5 }, (_, q) => b.s1(lx + cos(q * 1.257) * R * 0.34, H + 0.024, lz + sin(q * 1.257) * R * 0.34, [0, 1, 0], coeur, 0.85));
        b.tri(e[0], e[2], e[1]); b.tri(e[0], e[3], e[2]); b.tri(e[0], e[4], e[3]);
      } else {                                               // clochettes pendantes
        for (let q = 0; q < 3; q++) {
          const y = H * (0.98 - q * 0.17), u = a + q * 2.2, bx = lx * (1 - q * 0.05) + cos(u) * 0.045, bz = lz * (1 - q * 0.05) + sin(u) * 0.045;
          const s = b.s1(bx, y + 0.02, bz, [0, 1, 0], fois(petale, 1.35), 0.8), e = Array.from({ length: 3 }, (_, j) => b.s1(bx + cos(j * 2.09 + u) * R * 0.55, y - R * 1.2, bz + sin(j * 2.09 + u) * R * 0.55, [cos(j * 2.09 + u) * 0.5, 0.7, sin(j * 2.09 + u) * 0.5], petale, 0.85));
          for (let j = 0; j < 3; j++) b.tri(s, e[(j + 1) % 3], e[j]);
        }
      }
    }
    b.part = 1;
    for (let k = 0; k < 3; k++) b.lame(k * 2.2, 0.03, h * 0.5, 0.03, 0.12, 0, [0.75, 0.8, 0.8], [1.7, 1.6, 1.2], 2);
  });
  fleurs('marguerites', teinte(0xfff6e2), teinte(0xf0b028), teinte(0x5d8a3c), 7, 0.068, 0.34, 'marguerite');
  fleurs('boutons', teinte(0xf6c335), teinte(0xe0862a), teinte(0x5d8a3c), 5, 0.055, 0.26, 'marguerite');
  fleurs('clochettes', teinte(0x7d86dd), teinte(0xffffff), teinte(0x3f7a4c), 5, 0.06, 0.36, 'cloche');
  faire('champignons', (b) => {
    const r2 = createRng(5), roux = teinte(0xc9793a);
    champignon(b, 0, 0, 0, 0.17, 0.11, roux, r2, 6); champignon(b, 0.16, 0, 0.06, 0.1, 0.07, roux, r2, 5);
  });
  faire('cailloux', (b) => {
    const r2 = createRng(8), ico = icosphere(0);
    for (const [x, z, r] of [[0, 0, 0.13], [0.2, 0.08, 0.08], [-0.06, 0.2, 0.065]]) {
      const pts = []; for (let k = 0; k < 12; k++) { const j = r2.range(0.8, 1.15) * r; pts.push([x + ico.p[k * 3] * j * 1.2, ico.p[k * 3 + 1] * j * 0.7 + r * 0.25, z + ico.p[k * 3 + 2] * j]); }
      const f = []; for (let k = 0; k < ico.i.length; k += 3) f.push([ico.i[k], ico.i[k + 1], ico.i[k + 2]]);
      b.facettes(pts, f, (q, ny) => mel(C.pierreSombre, C.pierreClaire, 0.45 + 0.5 * ny));
    }
  });
  faire('branche', (b) => {
    const col = (t, an) => mel(C.ecorceSombre, C.ecorceClaire, 0.3 + 0.35 * sin(an) + 0.2 * t);
    b.tube([[-0.62, 0.04, 0, 0.05], [-0.2, 0.06, 0.07, 0.045], [0.22, 0.05, -0.03, 0.036], [0.7, 0.09, 0.08, 0.012]], 5, { couleur: col });
    b.tube([[-0.1, 0.06, 0.05, 0.026], [0.06, 0.11, 0.25, 0.02], [0.24, 0.1, 0.38, 0.006]], 4, { couleur: col });
    b.tube([[0.2, 0.05, -0.03, 0.022], [0.36, 0.1, -0.2, 0.006]], 4, { couleur: col });
  });
  const buisson = (nom, pal, baies, detail, nf) => {
    const b = new Pate(), blobs = [{ c: [0, 0.3, 0], r: [0.46, 0.34, 0.44] }, { c: [0.38, 0.2, 0.16], r: [0.3, 0.24, 0.3] }, { c: [-0.34, 0.2, -0.2], r: [0.32, 0.25, 0.3] }];
    const peint = peintreFeuillage(pal, blobs, 0.0, 0.62);
    blobs.forEach((q, k) => b.masse({ c: q.c, r: q.r, detail: k ? max(0, detail - 1) : max(1, detail), bosses: 9, relief: 0.4, graine: 1200 + k, couleur: peint(q), plat: 0.8, feuilles: nf, tailleFeuille: 0.19, freq: 1.1, sway: 0.5, sousSol: detail ? 0.12 : 0.17, basFeuille: -0.15 }));
    if (baies) for (let k = 0; k < 7; k++) {
      const a = k * 2.4, y = 0.24 + 0.04 * (k % 5), q = sqrt(max(0, 1 - ((y - 0.3) / 0.36) ** 2)) * 0.47, x = cos(a) * q, z = sin(a) * q, r = 0.034, pts = [[x, y + r, z], [x - r, y - r, z - r], [x + r, y - r, z - r], [x, y - r, z + r]];
      b.facettes(pts, [[0, 2, 1], [0, 3, 2], [0, 1, 3]], baies);
    }
    out[nom] = b.finir();
  };
  buisson('buisson', [teinte(0x1c4a3a), teinte(0x3c7a45), teinte(0x7fae4c)], teinte(0xd8662e), 2, 24);
  buisson('buisson_', [teinte(0x1c4a3a), teinte(0x3c7a45), teinte(0x7fae4c)], null, 0, 0);
  buisson('ronce', [teinte(0x1a463c), teinte(0x33704b), teinte(0x6aa055)], null, 2, 26);
  buisson('ronce_', [teinte(0x1a463c), teinte(0x33704b), teinte(0x6aa055)], null, 0, 0);
  return out;
}

const CASE = 4, N_CASES = 34, BORD = (CASE * N_CASES) / 2;

/** Une sorte de plante : toutes ses positions rangées par case de 4 m, dans l'ordre où elles disparaissent au loin. */
class Semis {
  constructor(groupe, nom, geo, matiere, liste, capacite, { source = null, de = -Infinity, a = Infinity } = {}) {
    this.de = de; this.a = a;                       // distances (m) entre lesquelles ce modèle sert
    if (source) { this.debut = source.debut; this.data = source.data; } else this.ranger(liste);
    this.cap = min(capacite, max(1, this.data.length / 7));
    const g = new THREE.InstancedBufferGeometry();
    g.index = geo.index;
    for (const n of ['position', 'normal', 'color', 'aK']) g.setAttribute(n, geo.attributes[n]);
    this.tampon = new THREE.InstancedInterleavedBuffer(new Float32Array(this.cap * 7), 7, 1);
    this.tampon.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPose', new THREE.InterleavedBufferAttribute(this.tampon, 4, 0));
    g.setAttribute('aVar', new THREE.InterleavedBufferAttribute(this.tampon, 3, 4));
    g.instanceCount = 0;
    this.geo = g; this.n = 0; this.plage = { start: 0, count: 0 };
    this.mesh = new THREE.Mesh(g, matiere);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
    this.mesh.name = nom;
    groupe.add(this.mesh);
  }

  ranger(liste) {
    const cases = Array.from({ length: N_CASES * N_CASES }, () => []);
    for (const o of liste) {
      const i = floor((o.x + BORD) / CASE), j = floor((o.z + BORD) / CASE);
      if (i >= 0 && j >= 0 && i < N_CASES && j < N_CASES) cases[j * N_CASES + i].push(o);
    }
    this.debut = new Uint32Array(cases.length + 1);
    this.data = new Float32Array(liste.length * 7);
    let q = 0;
    cases.forEach((l, k) => {
      this.debut[k] = q;
      l.forEach((o, r) => { this.data.set([o.x, o.y, o.z, o.s, o.rot, (r + 0.5) / l.length, o.v], q * 7); q++; });
    });
    this.debut[cases.length] = q;
  }

  /** Ajoute les plantes d'une case dont le bord le plus proche est à `d` mètres (portée R). */
  case(k, d, R, densite) {
    const a = this.debut[k], n = this.debut[k + 1] - a;
    if (!n || d < this.de || d >= this.a) return;
    const garde = min(1, (1 - max(0, d) / R) / 0.6) * densite;
    const nb = min(Math.ceil(n * garde), this.cap - this.n);
    if (nb <= 0) return;
    const src = this.data, dst = this.tampon.array;
    for (let i = a * 7, j = this.n * 7, e = i + nb * 7; i < e; i++, j++) dst[j] = src[i];
    this.n += nb;
  }

  finir() {
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.plage.start = 0; this.plage.count = this.n * 7;
    this.tampon.updateRanges.length = 0; this.tampon.updateRanges.push(this.plage);
    this.tampon.needsUpdate = true;
  }
}

/** Où pousse quoi. */
function semer(map, carte) {
  const rng = createRng(map.seed * 31 + 5), L = {};
  const poser = (nom, x, z, s, extra = 0) => { (L[nom] ||= []).push({ x, y: map.height(x, z) + extra, z, s, rot: rng.range(0, PI * 2), v: rng.next() }); };
  const vague = (x, z, f, d) => 0.5 + 0.25 * (sin(x * f + d) * cos(z * f * 0.9 - d) + sin((x + z) * f * 0.63 + d * 2) * cos((x - z) * f * 0.57));
  const libre = (x, z, r) => { let ok = true; map.forNear(x, z, r + 1.2, (o) => { if (hypot(o.x - x, o.z - z) < o.r + r) ok = false; }); return ok; };
  const R = 63;
  const jeter = (parM2, f) => {
    const n = Math.round(4 * R * R * parM2);
    for (let k = 0; k < n; k++) {
      const x = rng.range(-R, R), z = rng.range(-R, R), d = hypot(x, z);
      if (d < R) f(x, z, { td: carte.lire(x, z, 0) * 4, g: carte.lire(x, z, 1), pied: carte.lire(x, z, 3), d });
    }
  };
  jeter(3.3, (x, z, c) => {
    if (c.td < 1.15 + rng.range(-0.15, 0.3)) return;
    const rare = doux(0.3, 0.8, vague(x, z, 0.55, 1)) * (c.g > 0.5 ? 0.42 : 0.72) + (c.g > 0.5 ? 0 : 0.14 * doux(1.6, 2.6, c.td));
    if (rng.next() < rare || (c.pied > 0.8 && rng.next() < 0.5)) return;
    if (rng.next() < (c.g > 0.42 && c.g < 0.62 ? 0.2 : 0.05)) poser('hautes', x, z, rng.range(0.75, 1.1));
    else poser('herbe', x, z, rng.range(0.75, 1.3) * (c.g > 0.5 ? 1.05 : 0.95));
  });
  jeter(0.24, (x, z, c) => {
    if (c.td < 1.7 || c.g > 0.46 || !libre(x, z, 0.12)) return;
    if (vague(x, z, 0.24, 4) + c.pied * 0.35 + rng.range(-0.2, 0.2) > 0.6) poser('fougere', x, z, rng.range(0.75, 1.25));
  });
  jeter(0.3, (x, z, c) => {
    if (c.td < 1.45 || c.g > 0.5 || !libre(x, z, 0.05)) return;
    if (vague(x, z, 0.33, 9) + c.pied * 0.3 + rng.range(-0.2, 0.2) > 0.62) poser('plante', x, z, rng.range(0.8, 1.35));
  });
  jeter(0.55, (x, z, c) => {
    if (c.td < 1.3) return;
    const v = vague(x, z, 0.42, 6) + rng.range(-0.12, 0.12);
    if (c.g > 0.47) { if (v > 0.6) poser('marguerites', x, z, rng.range(0.8, 1.2)); else if (v < 0.36) poser('boutons', x, z, rng.range(0.8, 1.25)); }
    else if (v > 0.74) poser('clochettes', x, z, rng.range(0.85, 1.25));
  });
  jeter(0.045, (x, z, c) => { if (c.td > 2 && c.g < 0.47 && libre(x, z, 0.3)) poser('buisson', x, z, rng.range(0.75, 1.05), -0.03); });
  jeter(0.07, (x, z, c) => { if (c.td > 1.5 && c.pied > 0.25 && c.pied < 0.85) poser('champignons', x, z, rng.range(0.8, 1.6)); });
  jeter(0.16, (x, z, c) => { if (c.td < 1.7 && c.td > 0.75 || (c.pied > 0.4 && rng.next() < 0.25)) poser('cailloux', x, z, rng.range(0.55, 1.25), -0.02); });
  jeter(0.022, (x, z, c) => { if (c.td > 0.9 && c.g < 0.5 && libre(x, z, 0.35)) poser('branche', x, z, rng.range(0.7, 1.35)); });
  // fourré tout autour : on comprend qu'on ne va pas plus loin
  for (let a = 0; a < PI * 2; a += 0.0255) {
    for (const [r, s] of [[57.6, 1.5], [59.5, 2.1], [61.6, 2.7]]) {
      const q = a + rng.range(-0.01, 0.01), d = r + rng.range(-0.5, 0.6);
      if (libre(cos(q) * d, sin(q) * d, 0.1)) poser('ronce', cos(q) * d, sin(q) * d, s * rng.range(0.75, 1.25), -0.08);
    }
  }
  return L;
}

// ───────────────────────── Rais de lumière, pollen, feuilles, papillons ─────────────────────────

const S3 = `vec3(${SOLEIL.toArray().map((v) => v.toFixed(5)).join(',')})`;

function creerRais(lieux, map) {
  const n = lieux.length, p = [], a = [], b = [], idx = [];
  lieux.forEach((o, k) => {
    for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.push(o.x, map.height(o.x, o.z) - 0.2, o.z); a.push(s, t); b.push(o.l, o.w, o.f); }
    idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aCoin', new THREE.Float32BufferAttribute(a, 2));
  g.setAttribute('aRai', new THREE.Float32BufferAttribute(b, 3));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: shared.uTime },
    vertexShader: `attribute vec2 aCoin; attribute vec3 aRai; uniform float uTime; varying vec3 vC; varying float vF;
      void main() {
        vec3 axe = ${S3}, bas = position, vers = cameraPosition - (bas + axe * 4.0);
        vec3 cote = normalize(cross(axe, vers));
        float d = length(vers.xz);
        // plus fort quand on regarde vers le soleil ; effacé tout près et au loin
        float face = 0.45 + 0.55 * max(0.0, dot(normalize(-vers), axe) * 0.5 + 0.5);
        vF = aRai.z * face * smoothstep(3.5, 9.0, d) * (1.0 - smoothstep(26.0, 40.0, d));
        vec3 w = bas + axe * (aCoin.y * aRai.x) + cote * aCoin.x * aRai.y * (0.75 + 0.5 * aCoin.y);
        if (vF < 0.01) w = bas;
        vC = vec3(aCoin, bas.x + bas.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: `varying vec3 vC; varying float vF; uniform float uTime;
      void main() {
        float x = vC.x, b = 1.0 - x * x;
        float raies = 0.72 + 0.28 * sin(x * 7.0 + vC.z + sin(uTime * 0.23 + vC.z) * 1.4) * sin(x * 3.1 - uTime * 0.17 + vC.z * 2.0);
        float l = smoothstep(0.0, 0.16, vC.y) * (1.0 - smoothstep(0.45, 1.0, vC.y));
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.52) * (b * b * raies * l * vF), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'rais'; mesh.matrixAutoUpdate = false; mesh.visible = n > 0;
  return mesh;
}

/** Poussières dorées et lucioles qui flottent autour du soldat (un seul objet Points). */
function creerPollen(nb) {
  const rng = createRng(11), g = new THREE.BufferGeometry(), p = [], v = [];
  for (let k = 0; k < nb; k++) { p.push(rng.next(), rng.next(), rng.next()); v.push(rng.next(), k % 5 === 0 ? 1 : 0); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    uniforms: { uTime: shared.uTime, uHero: shared.uHero, uEye: shared.uEye, uPx: { value: 400 } },
    vertexShader: `attribute vec2 aV; uniform float uTime, uPx; uniform vec3 uHero, uEye; varying float vA; varying float vL;
      void main() {
        vec3 T = vec3(26.0, 6.0, 26.0);
        vec2 av = normalize(uHero.xz - uEye.xz + 1e-3);
        vec3 c = uHero + vec3(av.x, 0.0, av.y) * 6.0;
        vec3 q = position * T + vec3(uTime * 0.22, sin(uTime * 0.31 + aV.x * 40.0) * 0.5 - uTime * 0.05, uTime * 0.13 + sin(uTime * 0.4 + aV.x * 60.0) * 0.6);
        vec3 r = mod(q - c + T * 0.5, T) - T * 0.5;
        vec3 w = c + r + vec3(0.0, 1.2, 0.0);
        float bord = max(abs(r.x) / T.x, abs(r.z) / T.z) * 2.0;
        vec4 mv = viewMatrix * vec4(w, 1.0);
        float bat = 0.5 + 0.5 * sin(uTime * (1.2 + aV.x * 1.6) + aV.x * 50.0);
        vL = aV.y;
        vA = (1.0 - smoothstep(0.75, 1.0, bord)) * mix(0.55, 0.25 + 0.75 * bat * bat, aV.y) * smoothstep(1.5, 4.0, -mv.z) * (1.0 - smoothstep(0.7, 1.0, abs(r.y) / 3.0));
        gl_PointSize = clamp(uPx * mix(0.055, 0.17, aV.y) * (0.6 + 0.8 * aV.x) / -mv.z, 1.5, 40.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; varying float vL;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float k = max(0.0, 1.0 - d);
        gl_FragColor = vec4(mix(vec3(1.0, 0.90, 0.62), vec3(1.0, 0.93, 0.45), vL) * (k * k * 0.8 + smoothstep(0.55, 0.25, d) * 0.5) * vA, 1.0);
      }`,
  });
  const pts = new THREE.Points(g, m), taille = new THREE.Vector2();
  pts.frustumCulled = false; pts.renderOrder = 7; pts.name = 'pollen';
  pts.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(taille); m.uniforms.uPx.value = taille.y * cam.projectionMatrix.elements[5] * 0.5; };
  return pts;
}

/** Feuilles qui tombent (losanges tournoyants) et papillons (deux ailes) : un appel de dessin chacun. */
function creerVolants(map) {
  const rng = createRng(21), vert = `attribute vec4 aG; attribute vec3 aT; varying vec3 vCol; varying float vLoin; uniform float uTime; uniform vec3 uHero, uEye;`;
  const frag = `varying vec3 vCol; varying float vLoin; ${''}
    void main() { gl_FragColor = vec4(mix(vCol, vec3(0.47, 0.667, 0.627), vLoin), 1.0); }`;
  const faire = (nom, base, idx, inst, corps) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(base, 3)); g.setIndex(idx);
    g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(inst.flatMap((q) => q.slice(0, 4))), 4));
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(inst.flatMap((q) => q.slice(4))), 3));
    g.instanceCount = inst.length;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: false, toneMapped: false, uniforms: { uTime: shared.uTime, uHero: shared.uHero, uEye: shared.uEye },
      vertexShader: `${vert} void main() { vec3 w; ${corps} vLoin = 1.0 - exp(-pow(distance(w, cameraPosition) * 0.028, 2.5)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, fragmentShader: frag,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 2.5; mesh.name = nom; mesh.matrixAutoUpdate = false;
    return mesh;
  };
  const or = [[0.86, 0.62, 0.22], [0.80, 0.42, 0.18], [0.72, 0.72, 0.28]];
  const feuilles = faire('feuilles', [-0.06, 0, 0, 0, 0.008, 0.032, 0.07, 0, 0, 0, 0.008, -0.032], [0, 1, 2, 0, 2, 3],
    Array.from({ length: 26 }, (_, k) => [rng.next(), rng.next(), rng.next(), rng.next(), ...or[k % 3]]), `
      vec3 T = vec3(24.0, 8.0, 24.0); vec2 av = normalize(uHero.xz - uEye.xz + 1e-3);
      vec3 c = uHero + vec3(av.x, 0.0, av.y) * 6.0; float t = uTime + aG.w * 100.0;
      vec3 q = aG.xyz * T + vec3(sin(t * 0.9) * 0.9 + t * 0.12, -t * (0.42 + aG.w * 0.25), cos(t * 0.7) * 0.7);
      vec3 r = mod(q - c + T * 0.5, T) - T * 0.5;
      float a = t * 1.3, b = sin(t * 1.9) * 0.9; vec3 p = position * (0.8 + aG.w * 0.5) * (1.0 - smoothstep(0.8, 1.0, max(abs(r.x), abs(r.z)) / 12.0)) * smoothstep(2.5, 5.0, distance(c + r, uEye));
      p = vec3(p.x, p.y * cos(b) - p.z * sin(b), p.y * sin(b) + p.z * cos(b)); p = vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
      w = c + r + vec3(0.0, 2.6, 0.0) + p; vCol = aT * (0.75 + 0.35 * abs(cos(b)));`);
  const ailes = [[1.0, 0.95, 0.80], [0.98, 0.74, 0.30], [0.66, 0.80, 0.98]], pap = [];
  map.glades.forEach((g) => { for (let k = 0; k < 3; k++) { const a = rng.range(0, 6.3), d = rng.range(0.3, 0.75) * g.r, x = g.x + cos(a) * d, z = g.z + sin(a) * d; pap.push([x, map.height(x, z) + 0.8, z, rng.next(), ...ailes[k]]); } });
  const papillons = faire('papillons', [0, 0, 0.03, 0.08, 0, 0.065, 0.062, 0, -0.045, 0, 0, -0.025, 0, 0, 0.03, -0.08, 0, 0.065, -0.062, 0, -0.045, 0, 0, -0.025], [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], pap, `
      float t = uTime * 0.55 + aG.w * 90.0, bat = sin(uTime * 13.0 + aG.w * 30.0) * 0.95 + 0.25;
      vec3 c = aG.xyz + vec3(sin(t) * 1.7 + sin(t * 2.3) * 0.5, 0.35 * sin(t * 1.7) + 0.12 * sin(t * 6.0), cos(t * 0.8) * 1.6 + cos(t * 2.7) * 0.4);
      float a = atan(cos(t) * 1.7 + cos(t * 2.3) * 1.15, -sin(t * 0.8) * 1.28 - sin(t * 2.7) * 1.08);
      vec3 p = position; float s = abs(p.x); p = vec3(p.x * cos(bat), s * sin(bat), p.z);
      p *= (1.0 - smoothstep(18.0, 26.0, distance(aG.xyz, cameraPosition))) * smoothstep(2.5, 4.5, distance(c, cameraPosition)) * smoothstep(2.5, 4.5, distance(c, uHero)); // jamais sur le soldat
      w = c + vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a)); vCol = aT * (0.72 + 0.28 * smoothstep(0.0, 0.06, s));`);
  return [feuilles, papillons];
}

// ───────────────────────── Silhouettes d'ombre ─────────────────────────
// Vu du soleil, un feuillage est un disque dentelé et un tronc un rectangle : très peu de triangles.

const AXE_X = new THREE.Vector3(0, 1, 0).cross(SOLEIL).normalize(), AXE_Y = SOLEIL.clone().cross(AXE_X);

/** Matrice d'une silhouette. Avec `tour`, disque face au soleil ; sinon rectangle debout. */
function matSilhouette(x, y, z, r, ry, tour) {
  const X = AXE_X, Y = AXE_Y, S = SOLEIL;
  if (tour === undefined) return [X.x * r, X.y * r, X.z * r, 0, 0, ry, 0, 0, S.x, S.y, S.z, 0, x, y, z, 1];
  const h = hypot(r * hypot(Y.x, Y.z), ry * Y.y), c = cos(tour), s = sin(tour);
  const a = [X.x * r, X.y * r, X.z * r], b = [Y.x * h, Y.y * h, Y.z * h];
  return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s, 0, b[0] * c - a[0] * s, b[1] * c - a[1] * s, b[2] * c - a[2] * s, 0, S.x, S.y, S.z, 0, x, y, z, 1];
}

function disqueFeuillu() {
  const rng = createRng(61), p = [0, 0, 0], idx = [], K = 7;
  for (let k = 0; k < K; k++) { const a = (k / K) * PI * 2, r = rng.range(0.66, 0.9); p.push(cos(a) * r, sin(a) * r, 0); idx.push(0, 1 + k, 1 + ((k + 1) % K)); }
  for (let k = 0; k < 12; k++) {       // feuilles détachées sur le pourtour : la lumière passe entre elles
    const a = (k / 12) * PI * 2 + rng.range(-0.15, 0.15), r = rng.range(0.82, 1.08), t = rng.range(0.13, 0.24), b = rng.range(0, 6.28), n = p.length / 3;
    for (const [q, w] of [[0, 1], [2.3, 0.75], [4.0, 0.75]]) p.push(cos(a) * r + cos(b + q) * t * w, sin(a) * r + sin(b + q) * t * w, 0);
    idx.push(n, n + 1, n + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}

// ───────────────────────── Assemblage ─────────────────────────

const MODELES = {
  chene: { fab: chene, n: 3, haut: 6, rayon: 5.4, base: 1 },
  sapin: { fab: sapin, n: 3, haut: 6, rayon: 6.4, base: 1 },
  bouleau: { fab: bouleau, n: 2, haut: 5.4, rayon: 5, base: 1 },
};

/**
 * La forêt, à partir de state.map.
 * update(dt, heroX, heroZ, camera?) : à appeler après avoir placé la caméra. Sans `camera`, on la devine
 * avec shared.uEye et shared.uHero.
 */
export function createForest(map, { quality = 'belle' } = {}) {
  const group = new THREE.Group();
  group.name = 'foret';
  const rng = createRng(map.seed * 101 + 3);
  const jetables = [];
  const garder = (x) => { jetables.push(x); return x; };

  const grain = garder(grainSol(createRng(41))), detail = garder(grainDecor(createRng(42)));
  const pres = garder(matiereDecor(detail, { wind: 0.06, fade: true })), loinM = garder(matiereDecor(detail, { fade: false })), fixe = garder(matiereDecor(detail, { fade: true }));

  // arbres du jeu + quelques rangées de plus dans la brume, hors d'atteinte
  const arbres = map.trees.map((t) => ({ ...t }));
  for (let k = 0, essais = 0; k < 150 && essais < 4000; essais++) {
    const a = rng.range(0, PI * 2), d = rng.range(72.5, 86), x = cos(a) * d, z = sin(a) * d;
    if (arbres.some((t) => hypot(t.x - x, t.z - z) < 2.8)) continue;
    arbres.push({ x, z, type: rng.pick(['chene', 'sapin', 'sapin', 'bouleau']), scale: rng.range(1, 1.45), rot: rng.range(0, 6.28), edge: true, dehors: true });
    k++;
  }
  const familles = {}, boules = [], troncs = [], bake = [];
  for (const t of arbres) {
    const M = MODELES[t.type], v = rng.int(0, M.n - 1), h = t.scale * rng.range(0.94, 1.12), clair = rng.range(0.8, 1.2), chaud = rng.range(-0.12, 0.16);
    const y = map.height(t.x, t.z), cr = cos(t.rot), sr = sin(t.rot);
    (familles[t.type + v] ||= { M, type: t.type, v, l: [] }).l.push({ x: t.x, y, z: t.z, sx: t.scale, sy: h, rot: t.rot, col: [clair * (1 + chaud), clair, clair * (1 - chaud * 0.6)] });
    if (t.dehors) continue;
    // le rectangle commence à 2,6 m : le sol ne lit que les ombres proches (les personnages), celle du tronc y est déjà peinte
    troncs.push(matSilhouette(t.x - SOLEIL.x * t.r * 0.9, y + 2.6, t.z - SOLEIL.z * t.r * 0.9, t.scale * (t.type === 'chene' ? 0.36 : t.type === 'sapin' ? 0.28 : 0.18), h * 5.4 - 2.6));
    for (const [bx, by, bz, r, ry] of SILHOUETTES[t.type][v]) {
      const x = t.x + (bx * cr + bz * sr) * t.scale, z = t.z + (bz * cr - bx * sr) * t.scale, H = by * h;
      const px = x - (SOLEIL.x / SOLEIL.y) * H, pz = z - (SOLEIL.z / SOLEIL.y) * H, dg = map.gladeDistance(px, pz);
      if (dg < -2.2) continue;                        // une clairière reste ouverte à la lumière
      boules.push(matSilhouette(x, y + H, z, r * t.scale, ry * h, rng.range(0, 6.28)));
      bake.push({ x, z, h: H, r: r * t.scale * 1.12, ry: ry * h * 1.12, force: 0.82 });
    }
  }

  const carte = cuireCarte(map, bake);
  garder(carte.tex);
  // rais de lumière : là où le feuillage laisse un trou, de préférence près des sentiers et dans les clairières
  const lieux = [];
  map.glades.forEach((g, k) => { for (let i = 0; i < (k ? 2 : 3); i++) { const a = rng.range(0, 6.28), d = g.r * rng.range(0.55, 0.95); lieux.push({ x: g.x + cos(a) * d, z: g.z + sin(a) * d, l: rng.range(11, 15), w: rng.range(0.8, 1.5), f: rng.range(0.2, 0.3) }); } });
  for (let essais = 0; lieux.length < 70 && essais < 3000; essais++) {
    const a = rng.range(0, 6.28), d = sqrt(rng.next()) * 58, x = cos(a) * d, z = sin(a) * d;
    if (map.gladeDistance(x, z) < 1 || carte.lire(x, z, 2) > (essais > 1200 ? 0.8 : 0.5) || lieux.some((o) => hypot(o.x - x, o.z - z) < 5.5)) continue;
    lieux.push({ x, z, l: rng.range(11, 15), w: rng.range(0.5, 1.15), f: rng.range(0.2, 0.34) });
  }
  for (const o of lieux) carte.trouer(o.x, o.z, o.w * 1.25);
  carte.tex.needsUpdate = true;

  const matSol = garder(matiereSol(carte.tex, grain)), sol = creerSol(map, matSol);
  group.add(sol);

  const lots = [];
  for (const f of Object.values(familles)) {
    lots.push(new Lot(group, `${f.type}${f.v}`, f.l, [
      { geo: garder(f.M.fab(f.v, 0)), mat: pres, jusque: 15 },
      { geo: garder(f.M.fab(f.v, 1)), mat: pres, jusque: 26 },   // s'efface aussi : il peut être entre la caméra et le soldat
      ...(f.type === 'sapin' ? [] : [{ geo: garder(f.M.fab(f.v, 2)), mat: loinM, jusque: Infinity }]),
    ], { haut: f.M.haut, rayon: f.M.rayon, arbre: true }));
  }
  for (let v = 0; v < 3; v++) {
    const l = map.rocks.filter((_, k) => k % 3 === v).map((r) => ({ x: r.x, y: map.height(r.x, r.z) - 0.06 * r.r, z: r.z, sx: r.r, rot: r.rot, col: BLANC }));
    lots.push(new Lot(group, `rocher${v}`, l, [{ geo: garder(rocher(v)), mat: fixe, jusque: Infinity }], { haut: 0.4, rayon: 1.3, ordre: 1.5, portee: 48 }));
  }
  lots.push(new Lot(group, 'souche', map.stumps.map((s) => ({ x: s.x, y: map.height(s.x, s.z), z: s.z, sx: s.r, rot: s.rot })), [{ geo: garder(souche()), mat: fixe, jusque: Infinity }], { haut: 0.5, rayon: 1.7, ordre: 1.5, portee: 42 }));

  // sous-bois
  const uPortee = { value: 24 }, matSemis = garder(matiereSemis(carte.tex, grain, uPortee));
  const geos = geosSousBois(), listes = semer(map, carte);
  const CAP = { herbe: 1200, hautes: 420, fougere: 260, plante: 300, marguerites: 260, boutons: 220, clochettes: 160, champignons: 80, cailloux: 160, branche: 40 };
  const semis = Object.keys(CAP).filter((n) => listes[n]).map((n) => { garder(geos[n]); return new Semis(group, n, geos[n], matSemis, listes[n], CAP[n], n === 'herbe' ? { a: 7 } : {}); });
  semis.push(new Semis(group, 'herbe_', garder(geos.herbe_), matSemis, null, 1800, { source: semis[0], de: 7 }));
  for (const s of semis) garder(s.geo);

  for (const [nom, portee] of [['buisson', 42], ['ronce', 41]]) {
    lots.push(new Lot(group, nom, listes[nom].map((o) => ({ x: o.x, y: o.y, z: o.z, sx: o.s, rot: o.rot, col: fois([1.06 - o.v * 0.12, 1, 0.9 + o.v * 0.14], 0.82 + ((o.v * 7) % 1) * 0.36) })), [
      { geo: garder(geos[nom]), mat: pres, jusque: nom === 'ronce' ? 9.5 : 12 }, { geo: garder(geos[`${nom}_`]), mat: pres, jusque: Infinity },
    ], { haut: 0.3, rayon: 0.7, ordre: 1.6, portee }));
  }

  // silhouettes d'ombre : boules et troncs, seulement dans la carte d'ombres
  const matOmbre = garder(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ombre = (geo, liste) => {
    const im = new THREE.InstancedMesh(garder(geo), matOmbre, liste.length);
    im.castShadow = true; im.frustumCulled = false; im.count = 0; im.layers.set(CALQUE_OMBRE); im.matrixAutoUpdate = false; im.name = 'ombre';
    group.add(im);
    return { im, liste, t: new Tampon(im.instanceMatrix) };
  };
  const ombres = [ombre(disqueFeuillu(), boules), ombre(new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), troncs)];

  const rais = creerRais(lieux, map), volants = creerVolants(map);
  // toutes les poussières existent dès le départ : la qualité ne change que le nombre dessiné, sans rien recompiler
  const pollen = creerPollen(Math.max(QUALITES.belle.lucioles, QUALITES.economie.lucioles));
  group.add(rais, ...volants, pollen);

  let Q = QUALITES[quality] || QUALITES.belle;
  // ───── découpe selon la vue ─────
  const cam2 = new THREE.PerspectiveCamera(75, 1.9, 0.2, 100), frustum = new THREE.Frustum(), VP = new THREE.Matrix4();
  const oeil = new THREE.Vector3(1e9, 0, 0), regard = new THREE.Vector3(), e2 = new THREE.Vector3(), r2 = new THREE.Vector3();
  let hx0 = 1e9, hz0 = 1e9, ox0 = 1e9, oz0 = 1e9, fov0 = 0, asp0 = 0;
  const MARGE = 1.6, proches = new Float32Array(16);
  const vue = (x, y, z, r) => {
    const pl = frustum.planes;
    for (let k = 0; k < 4; k++) { const p = pl[k]; if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r - MARGE) return false; }
    return true;
  };

  function decouper(cam, hx, hz) {
    VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(VP);
    const demi = Q === QUALITES.belle ? 1 : 0.5;
    for (const m of sol.children) {                  // morceaux perdus dans la brume : cachés ; lointains : allégés
      const { x, z, demi: c, fin, total } = m.userData, d = hypot(max(0, abs(x - oeil.x) - c), max(0, abs(z - oeil.z) - c));
      m.visible = d < Q.vue || c > 50;
      if (d > 27) m.geometry.setDrawRange(fin, total - fin); else m.geometry.setDrawRange(0, fin);
    }
    for (const l of lots) l.trier(vue, oeil.x, oeil.z, Q.vue);
    // jamais plus de N arbres détaillés à la fois, même dans un fourré
    proches.fill(99);
    for (const l of lots) {
      if (!l.arbre) continue;
      for (let j = 0; j < l.nb && l.dist[j] < proches[proches.length - 1]; j++) {
        let k = proches.length - 1;
        while (k > 0 && proches[k - 1] > l.dist[j]) { proches[k] = proches[k - 1]; k--; }
        proches[k] = l.dist[j];
      }
    }
    const plafond = proches[Q === QUALITES.belle ? 7 : 5];
    for (const l of lots) l.remplir(demi, l.arbre ? plafond : Infinity);
    const R = Q.sousBois, i0 = max(0, floor((hx - R + BORD) / CASE)), i1 = min(N_CASES - 1, floor((hx + R + BORD) / CASE));
    const j0 = max(0, floor((hz - R + BORD) / CASE)), j1 = min(N_CASES - 1, floor((hz + R + BORD) / CASE));
    for (const s of semis) s.n = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = (i + 0.5) * CASE - BORD, cz = (j + 0.5) * CASE - BORD, d = hypot(cx - hx, cz - hz) - CASE * 0.71 - 0.8;
        if (d > R || !vue(cx, map.height(cx, cz) + 0.3, cz, CASE * 0.71 - MARGE + 1.4)) continue;
        const k = j * N_CASES + i;
        for (const s of semis) s.case(k, d, R, Q.densite);
      }
    }
    for (const s of semis) s.finir();
  }

  /** Recopie les silhouettes proches (le soleil est fixe : seul le déplacement compte). */
  function majOmbres(cx, cz) {
    const cu = cx * AXE_X.x + cz * AXE_X.z, cv = cx * AXE_Y.x + map.height(cx, cz) * AXE_Y.y + cz * AXE_Y.z;
    for (const { im, liste, t } of ombres) {
      const M = im.instanceMatrix.array;
      let n = 0;
      for (const o of liste) {
        const u = o[12] * AXE_X.x + o[14] * AXE_X.z - cu, v = o[12] * AXE_Y.x + o[13] * AXE_Y.y + o[14] * AXE_Y.z - cv;
        if (abs(u) > (im === ombres[0].im ? 20 : 17.6) || v > 20 || v < (im === ombres[0].im ? -20 : -22)) continue;
        const i = n++ * 16;
        for (let a = 0; a < 16; a++) M[i + a] = o[a];
      }
      im.count = n; im.visible = n > 0;
      if (n) t.envoyer(n);
    }
  }

  function setQuality(q) {
    Q = QUALITES[q] || QUALITES.belle;
    uPortee.value = Q.sousBois;
    rais.visible = Q.rayons;
    for (const o of ombres) { o.im.castShadow = Q.ombres; if (!Q.ombres) o.im.visible = false; }
    pollen.geometry.setDrawRange(0, Q.lucioles);
    oeil.set(1e9, 0, 0); ox0 = 1e9;
  }

  /** À appeler à chaque image, après la caméra. */
  function update(dt, heroX, heroZ, camera) {
    let cam = camera;
    if (!cam) {
      cam = cam2; cam.position.copy(shared.uEye.value); cam.lookAt(shared.uHero.value);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    }
    e2.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(r2);
    const bouge = e2.distanceToSquared(oeil) > 0.36 || r2.dot(regard) < 0.9995 || hypot(heroX - hx0, heroZ - hz0) > 0.6 || abs(cam.projectionMatrix.elements[5] - fov0) > 0.02 || cam.projectionMatrix.elements[0] !== asp0 && abs(cam.projectionMatrix.elements[0] - asp0) > 0.02;
    if (bouge) {
      oeil.copy(e2); regard.copy(r2); hx0 = heroX; hz0 = heroZ;
      fov0 = cam.projectionMatrix.elements[5]; asp0 = cam.projectionMatrix.elements[0];
      decouper(cam, heroX, heroZ);
    }
    if (Q.ombres) {                                   // même décalage que stage.follow
      const l = hypot(r2.x, r2.z) || 1, cx = heroX + (r2.x / l) * AVANCE_OMBRE, cz = heroZ + (r2.z / l) * AVANCE_OMBRE;
      if (hypot(cx - ox0, cz - oz0) > 1.2) { ox0 = cx; oz0 = cz; majOmbres(cx, cz); }
    }
  }

  function dispose() {
    for (const j of jetables) j.dispose();
    sol.children.forEach((m) => m.geometry.dispose());
    for (const m of [rais, ...volants, pollen]) { m.geometry.dispose(); m.material.dispose(); }
    group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    group.clear();
  }

  setQuality(quality);
  return { group, update, setQuality, dispose };
}
