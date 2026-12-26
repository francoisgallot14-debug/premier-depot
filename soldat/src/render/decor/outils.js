// Boîte à outils du décor : petits calculs, fabrique de formes (Pate) et peinture des textures. Rien de propre à une zone ici.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/rng.js';

export const { sin, cos, abs, min, max, PI, floor, sqrt, exp } = Math;
/** Math.hypot est dix fois plus lent : le décor l’appelle des millions de fois en s’ouvrant. */
export const hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c);
export const borne = (v, a, b) => max(a, min(b, v));
export const doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mel = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const _c = new THREE.Color();
export const teinte = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
/** Une table de couleurs hexadécimales (ou de listes de couleurs) → les mêmes, prêtes pour la 3D. */
export const palette = (t) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Array.isArray(v) ? v.map(teinte) : teinte(v)]));
/** Une couleur écrite pour un shader. */
/**
 * Des couleurs données à un programme de la carte graphique à part de son texte. Les trois régions ont alors le même texte, donc le même programme :
 * en changeant de région, il n'y a rien à fabriquer. l : [[r, v, b], …] → la valeur d'un `uniform vec3 nom[n]`.
 */
export const tons = (l) => ({ value: l.map((c) => new THREE.Vector3(...c)) });
export const vec3 = (c) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;

// ───────────────────────── Fabrique de formes ─────────────────────────

/** Accumule des triangles ; un objet = une seule géométrie. nature : 0 feuilles, 1 écorce ou bois, 2 bouleau, 3 pierre, 4 uni, 5 brille tout seul. */
export class Pate {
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
      if (!k && abs(T.x) > 0.9) A.set(0, 0, 1);      // tube couché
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
export function icosphere(detail) {
  if (icos[detail]) return icos[detail];
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  return (icos[detail] = { p: Array.from(g.attributes.position.array), i: Array.from(g.index.array) });
}

// ───────────────────────── Textures peintes au démarrage ─────────────────────────

/** Peint une image en niveaux de gris qui se répète sans couture. `poser(x,y,r,f)` redessine f de l'autre côté du bord. */
export function peindre(n, fond, dessin) {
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
export const gris = (v, a = 1) => { const k = floor(borne(v, 0, 255)); return `rgba(${k},${k},${k},${a})`; };

/** Bruit doux qui se répète, étalé sur 0..255. */
export function bruit(n, rng, octaves = [4, 8, 16, 32], poids = [1, 0.55, 0.3, 0.16]) {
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

export function texture4(n, a, b, c, d, aniso) {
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
export const formeFeuille = (g, l, w) => { g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -w, l, 0); g.quadraticCurveTo(-l * 0.1, w, -l, 0); g.fill(); };

// ───────── Les deux textures communes ─────────

/** Grain du sol : R brins d'herbe, G feuilles mortes, B terre et cailloux, A bruit doux. */
export function grainSol(rng) {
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

/** Grain de la neige : R brins rares, G aiguilles et brindilles, B traces de pas (128 = neige lisse), A bruit doux. */
export function grainNeige(rng) {
  const n = 512;
  const brins = peindre(n, 118, (g, poser) => { for (let k = 0; k < 60; k++) poser(rng.range(0, n), rng.range(0, n), 30, () => { g.fillStyle = gris(rng.range(90, 150), 0.6); g.beginPath(); g.ellipse(0, 0, rng.range(10, 26), rng.range(5, 12), k, 0, 7); g.fill(); }); });
  const aiguilles = peindre(n, 0, (g, poser) => {
    for (let k = 0; k < 700; k++) { const a = rng.range(0, 6.3), l = rng.range(5, 13), v = rng.range(110, 255); poser(rng.range(0, n), rng.range(0, n), 16, () => { g.rotate(a); g.strokeStyle = gris(v); g.lineWidth = rng.range(1.2, 2.6); g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); }); }
  });
  const pas = peindre(n, 128, (g, poser) => {
    for (let k = 0; k < 34; k++) {                         // une semelle et un talon creux, un petit bourrelet clair
      const a = rng.range(0, 6.3), cote = k % 2 ? 1 : -1;
      poser(rng.range(0, n), rng.range(0, n), 34, () => {
        g.rotate(a); g.scale(cote, 1);
        for (const [dy, r, h] of [[-9, 8, 13], [13, 6.5, 7]]) { g.fillStyle = gris(172, 0.8); g.beginPath(); g.ellipse(-1.5, dy - 1.5, r + 3, h + 3, 0.12, 0, 7); g.fill(); g.fillStyle = gris(76, 0.95); g.beginPath(); g.ellipse(0, dy, r, h, 0.12, 0, 7); g.fill(); g.fillStyle = gris(98, 0.9); g.beginPath(); g.ellipse(1.4, dy + 1.6, r * 0.7, h * 0.72, 0.12, 0, 7); g.fill(); }
      });
    }
  });
  return texture4(n, brins, aiguilles, pas, bruit(n, rng), 4);
}

/** Matières du décor : R feuillage, G écorce, B bouleau, A pierre et mousse. 128 = neutre. */
export function grainDecor(rng) {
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
