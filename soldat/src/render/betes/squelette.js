// Squelette léger : des tableaux de nombres au lieu d'objets three.js (12 bêtes tiennent dans une fraction de milliseconde).
// Chaque os a, au repos, une rotation nulle et sa place dans le corps. Toutes les matrices sont dans le repère du corps :
// le maillage est « détaché » (DetachedBindMode), seul le groupe se déplace dans le monde.
import * as THREE from 'three';

/** Ce que three.js attend d'un squelette, sans ses os : la carte graphique lit boneMatrices. */
const FAUX = new THREE.Bone();
class Os extends THREE.Skeleton {
  constructor(n) { super(Array.from({ length: n }, () => FAUX)); this.computeBoneTexture(); this.sale = true; }
  update() { if (this.sale && this.boneTexture !== null) { this.boneTexture.needsUpdate = true; this.sale = false; } }
}

/** @param {object} E espèce lue dans la banque (lecture.js) */
export function createSquelette(E) {
  const n = E.os.length, na = E.nbAnimes, parent = Int8Array.from(E.os, (o) => o.parent);
  const repos = new Float32Array(n * 3), place = new Float32Array(n * 3);   // place : par rapport au parent
  E.os.forEach((o, i) => { repos.set([o.x, o.y, o.z], i * 3); const p = E.os[o.parent]; place.set(p ? [o.x - p.x, o.y - p.y, o.z - p.z] : [o.x, o.y, o.z], i * 3); });
  const R = new Float32Array(n * 4), T = new Float32Array(n * 3), S = new Float32Array(n);   // pose en cours, dans le parent
  const M = new Float32Array(n * 12);   // rotation × taille (9) et place (3), dans le corps
  const plus = new Float32Array(n * 4); for (let i = 3; i < n * 4; i += 4) plus[i] = 1;   // rotations en plus, axes du corps
  const os = new Os(n), B = os.boneMatrices;
  const grand = new Float32Array(n).fill(1);   // taille en plus, os par os (0 : il disparaît)

  return {
    os, M, R, T, S, plus, grand, n,
    /** Repart de zéro avant de poser des animations. */
    vide() { R.fill(0); T.fill(0); S.fill(0); },
    /** Pose l'animation `clip` à l'instant t (0 à 1) par-dessus ce qui est là : w = 1 recouvre tout, 0,5 fait moitié-moitié. masque : 0 à 1 par os (ou null). */
    mele(clip, t, w, masque = null) {
      if (w <= 0) return;
      const k = clip.n, x = clip.boucle ? (t - Math.floor(t)) * k : (t < 0 ? 0 : t > 1 ? 1 : t) * (k - 1), a = Math.min(k - 1, Math.floor(x)), b = clip.boucle ? (a + 1) % k : Math.min(a + 1, k - 1), f = x - a, rot = clip.rot;
      for (let o = 0; o < na; o++) {
        const p = masque ? w * masque[o] : w; if (p <= 0) continue;
        const i = (o * k + a) * 4, j = (o * k + b) * 4, r = o * 4, v = o * 3, reste = 1 - p;
        let g = p * (1 - f), h = p * f;
        if (rot[i] * rot[j] + rot[i + 1] * rot[j + 1] + rot[i + 2] * rot[j + 2] + rot[i + 3] * rot[j + 3] < 0) h = -h;
        let X = rot[i] * g + rot[j] * h, Y = rot[i + 1] * g + rot[j + 1] * h, Z = rot[i + 2] * g + rot[j + 2] * h, W = rot[i + 3] * g + rot[j + 3] * h;
        if (R[r] * X + R[r + 1] * Y + R[r + 2] * Z + R[r + 3] * W < 0) { X = -X; Y = -Y; Z = -Z; W = -W; }
        R[r] = R[r] * reste + X; R[r + 1] = R[r + 1] * reste + Y; R[r + 2] = R[r + 2] * reste + Z; R[r + 3] = R[r + 3] * reste + W;
        const P = clip.pos[o], E2 = clip.ech[o];
        T[v] *= reste; T[v + 1] *= reste; T[v + 2] *= reste;
        if (P) { g = p * (1 - f); h = p * f; T[v] += P[a * 3] * g + P[b * 3] * h; T[v + 1] += P[a * 3 + 1] * g + P[b * 3 + 1] * h; T[v + 2] += P[a * 3 + 2] * g + P[b * 3 + 2] * h; }
        S[o] = S[o] * reste + (E2 ? p * (E2[a] * (1 - f) + E2[b] * f) : p);
      }
    },
    /** Rotation en plus d'un os, autour des axes du corps (x : baisse la tête, y : tourne à gauche, z : penche). */
    tourne(o, x, y, z) {
      if (o === undefined) return;
      const c1 = Math.cos(x / 2), s1 = Math.sin(x / 2), c2 = Math.cos(y / 2), s2 = Math.sin(y / 2), c3 = Math.cos(z / 2), s3 = Math.sin(z / 2), i = o * 4;
      plus[i] = s1 * c2 * c3 + c1 * s2 * s3; plus[i + 1] = c1 * s2 * c3 - s1 * c2 * s3; plus[i + 2] = c1 * c2 * s3 - s1 * s2 * c3; plus[i + 3] = c1 * c2 * c3 + s1 * s2 * s3;   // ordre YXZ
    },
    /** Calcule toutes les matrices. */
    pose() {
      for (let o = 0; o < n; o++) {
        const r = o * 4, m = o * 12, t = o * 3, p = parent[o];
        let x = R[r], y = R[r + 1], z = R[r + 2], w = R[r + 3], s = 1, tx = place[t], ty = place[t + 1], tz = place[t + 2];
        const l = x * x + y * y + z * z + w * w;
        if (l > 1e-8) { const q = 1 / Math.sqrt(l); x *= q; y *= q; z *= q; w *= q; tx += T[t]; ty += T[t + 1]; tz += T[t + 2]; s = S[o]; } else { x = y = z = 0; w = 1; }
        s *= grand[o];
        // rotation locale
        const a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y - w * z), a2 = 2 * (x * z + w * y), a3 = 2 * (x * y + w * z), a4 = 1 - 2 * (x * x + z * z), a5 = 2 * (y * z - w * x), a6 = 2 * (x * z - w * y), a7 = 2 * (y * z + w * x), a8 = 1 - 2 * (x * x + y * y);
        let m0, m1, m2, m3, m4, m5, m6, m7, m8;
        if (p >= 0) {
          const q = p * 12, b0 = M[q], b1 = M[q + 1], b2 = M[q + 2], b3 = M[q + 3], b4 = M[q + 4], b5 = M[q + 5], b6 = M[q + 6], b7 = M[q + 7], b8 = M[q + 8];
          m0 = b0 * a0 + b1 * a3 + b2 * a6; m1 = b0 * a1 + b1 * a4 + b2 * a7; m2 = b0 * a2 + b1 * a5 + b2 * a8;
          m3 = b3 * a0 + b4 * a3 + b5 * a6; m4 = b3 * a1 + b4 * a4 + b5 * a7; m5 = b3 * a2 + b4 * a5 + b5 * a8;
          m6 = b6 * a0 + b7 * a3 + b8 * a6; m7 = b6 * a1 + b7 * a4 + b8 * a7; m8 = b6 * a2 + b7 * a5 + b8 * a8;
          M[m + 9] = b0 * tx + b1 * ty + b2 * tz + M[q + 9]; M[m + 10] = b3 * tx + b4 * ty + b5 * tz + M[q + 10]; M[m + 11] = b6 * tx + b7 * ty + b8 * tz + M[q + 11];
        } else { m0 = a0; m1 = a1; m2 = a2; m3 = a3; m4 = a4; m5 = a5; m6 = a6; m7 = a7; m8 = a8; M[m + 9] = tx; M[m + 10] = ty; M[m + 11] = tz; }
        const X = plus[r], Y = plus[r + 1], Z = plus[r + 2], W = plus[r + 3];
        if (W < 0.999999) { // la rotation en plus se fait dans les axes du corps, autour de l'os
          const c0 = 1 - 2 * (Y * Y + Z * Z), c1 = 2 * (X * Y - W * Z), c2 = 2 * (X * Z + W * Y), c3 = 2 * (X * Y + W * Z), c4 = 1 - 2 * (X * X + Z * Z), c5 = 2 * (Y * Z - W * X), c6 = 2 * (X * Z - W * Y), c7 = 2 * (Y * Z + W * X), c8 = 1 - 2 * (X * X + Y * Y);
          const n0 = c0 * m0 + c1 * m3 + c2 * m6, n1 = c0 * m1 + c1 * m4 + c2 * m7, n2 = c0 * m2 + c1 * m5 + c2 * m8, n3 = c3 * m0 + c4 * m3 + c5 * m6, n4 = c3 * m1 + c4 * m4 + c5 * m7, n5 = c3 * m2 + c4 * m5 + c5 * m8, n6 = c6 * m0 + c7 * m3 + c8 * m6, n7 = c6 * m1 + c7 * m4 + c8 * m7, n8 = c6 * m2 + c7 * m5 + c8 * m8;
          m0 = n0; m1 = n1; m2 = n2; m3 = n3; m4 = n4; m5 = n5; m6 = n6; m7 = n7; m8 = n8;
        }
        M[m] = m0 * s; M[m + 1] = m1 * s; M[m + 2] = m2 * s; M[m + 3] = m3 * s; M[m + 4] = m4 * s; M[m + 5] = m5 * s; M[m + 6] = m6 * s; M[m + 7] = m7 * s; M[m + 8] = m8 * s;
        // matrice pour la carte graphique (colonnes) : ramène l'os à sa place de repos, puis pose
        const e = o * 16, rx = repos[t], ry = repos[t + 1], rz = repos[t + 2];
        B[e] = M[m]; B[e + 1] = M[m + 3]; B[e + 2] = M[m + 6]; B[e + 4] = M[m + 1]; B[e + 5] = M[m + 4]; B[e + 6] = M[m + 7]; B[e + 8] = M[m + 2]; B[e + 9] = M[m + 5]; B[e + 10] = M[m + 8];
        B[e + 12] = M[m + 9] - (B[e] * rx + B[e + 4] * ry + B[e + 8] * rz); B[e + 13] = M[m + 10] - (B[e + 1] * rx + B[e + 5] * ry + B[e + 9] * rz); B[e + 14] = M[m + 11] - (B[e + 2] * rx + B[e + 6] * ry + B[e + 10] * rz);
      }
      os.sale = true;
    },
    /** Point attaché à un os : (x, y, z) dans le corps au repos → dans le corps posé. */
    point(o, x, y, z, out) { const e = o * 16; return out.set(B[e] * x + B[e + 4] * y + B[e + 8] * z + B[e + 12], B[e + 1] * x + B[e + 5] * y + B[e + 9] * z + B[e + 13], B[e + 2] * x + B[e + 6] * y + B[e + 10] * z + B[e + 14]); },
    dispose() { os.dispose(); },
  };
}
