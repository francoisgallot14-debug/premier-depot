// Le sous-bois : herbes, fleurs, fougères, roseaux, champignons luisants… et où chaque plante pousse dans chaque monde.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { toonRamp, shared } from '../materials.js';
import { SOL_GLSL, couleursSol, soleilPeint } from './sol.js';
import { peintreFeuillage } from './arbres.js';
import { champignon } from './pierres.js';
import { Pate, icosphere, teinte, sin, cos, max, min, hypot, PI, sqrt, borne, doux, mel, fois } from './outils.js';

// ───────────────────────── Sous-bois ─────────────────────────

/** Matière du sous-bois : posée sur la carte du sol, s'écarte sous les pas, pousse en douceur au loin. */
export function matiereSemis(T, carte, grain, uPortee) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uCarte: { value: carte.tex }, uCote: { value: carte.cote }, uGrain: { value: grain }, uPortee, uSol: couleursSol(T) });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        ${SOL_GLSL}
        attribute vec4 aPose; attribute vec3 aVar; attribute vec2 aK;   // x,y,z,taille ; angle, rang, teinte ; part du sol, souplesse
        uniform vec3 uHero, uEye; uniform float uPortee; varying float vSoleil, vLuit;`)
      .replace('#include <color_vertex>', `
        vec4 ca = texture2D(uCarte, surCarte(aPose.xz));
        float cr = cos(aVar.x), sr = sin(aVar.x);
        float limite = uPortee * (1.0 - 0.6 * aVar.y);
        float taille = aPose.w * (1.0 - smoothstep(limite - 3.0, limite, distance(aPose.xz, uHero.xz)));
        vSoleil = soleilAuSol(aPose.xz, ca.b);
        vec3 sol = teinteHerbe(ca, texture2D(uGrain, aPose.xz * 0.023).a, texture2D(uGrain, aPose.xz * 0.083 + 0.37).a);
        vLuit = step(1.5, aK.x);                                    // 2 : brille tout seul
        vColor = mix(color, sol * color, min(aK.x, 1.0) * (1.0 - vLuit)) * (0.86 + 0.28 * aVar.z);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal.x * cr + normal.z * sr, normal.y, normal.z * cr - normal.x * sr);')
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position.x * cr + position.z * sr, position.y, position.z * cr - position.x * sr) * taille;
        float ph = uTime * 1.7 + aPose.x * 0.5 + aPose.z * 0.4;
        transformed.xz += vec2(sin(ph) + 0.4 * sin(ph * 2.3 + aVar.x), 0.7 * cos(ph * 0.9)) * aK.y * 0.07 * uWind * taille;
        vec2 ecart = aPose.xz + transformed.xz - uHero.xz;
        float pas = exp(-dot(ecart, ecart) * 2.6) * aK.y;           // l'herbe se couche autour des bottes
        transformed.xz += normalize(ecart + 1e-3) * pas * 0.32; transformed.y *= 1.0 - 0.55 * pas;
        // les hautes tiges se couchent entre la caméra et le personnage : on doit toujours le voir
        vec2 vise = uHero.xz - uEye.xz, q = aPose.xz - uEye.xz; float lv = max(length(vise), 0.1), av = dot(q, vise) / lv;
        float gene = max(smoothstep(3.4, 1.4, length(q)), smoothstep(1.7, 0.7, abs(q.x * vise.y - q.y * vise.x) / lv) * smoothstep(-0.5, 0.5, av) * smoothstep(lv + 0.6, lv - 0.6, av));
        transformed.y *= 1.0 - 0.80 * gene * smoothstep(0.5, 0.9, aPose.w * position.y + aPose.w * aK.y * 0.4);
        transformed += aPose.xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSoleil, vLuit;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_toon_fragment>', '#include <lights_toon_fragment>\nfloat soleil = vSoleil;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.3, vLuit);\n#include <opaque_fragment>');
    soleilPeint(s);
  };
  m.customProgramCacheKey = () => 'semis';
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

/** Modèles du sous-bois. noms : seulement ceux qui servent dans ce monde. */
export function geosSousBois(C, noms) {
  const out = {}, rng = createRng(77);
  const faire = (nom, f) => { if (!noms.has(nom)) return; const b = new Brin(); f(b); out[nom] = b.finirBrin(); };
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
    const [bas, haut] = C.fougere;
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
    const [bas, haut, nerv] = C.plante;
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
    if (!noms.has(nom)) return;
    const b = new Pate(), blobs = [{ c: [0, 0.3, 0], r: [0.46, 0.34, 0.44] }, { c: [0.38, 0.2, 0.16], r: [0.3, 0.24, 0.3] }, { c: [-0.34, 0.2, -0.2], r: [0.32, 0.25, 0.3] }];
    const peint = peintreFeuillage(pal, blobs, 0.0, 0.62);
    blobs.forEach((q, k) => b.masse({ c: q.c, r: q.r, detail: k ? max(0, detail - 1) : max(1, detail), bosses: 9, relief: 0.4, graine: 1200 + k, couleur: peint(q), plat: 0.8, feuilles: nf, tailleFeuille: 0.19, freq: 1.1, sway: 0.5, sousSol: detail ? 0.12 : 0.17, basFeuille: -0.15 }));
    if (baies) for (let k = 0; k < 7; k++) {
      const a = k * 2.4, y = 0.24 + 0.04 * (k % 5), q = sqrt(max(0, 1 - ((y - 0.3) / 0.36) ** 2)) * 0.47, x = cos(a) * q, z = sin(a) * q, r = 0.034, pts = [[x, y + r, z], [x - r, y - r, z - r], [x + r, y - r, z - r], [x, y - r, z + r]];
      b.facettes(pts, [[0, 2, 1], [0, 3, 2], [0, 1, 3]], baies);
    }
    out[nom] = b.finir();
  };
  buisson('buisson', C.buisson, C.baie, 2, 24);
  buisson('buisson_', C.buisson, null, 0, 0);
  buisson('ronce', C.ronce, null, 2, 26);
  buisson('ronce_', C.ronce, null, 0, 0);

  // ── marais ──
  faire('roseaux', (b) => {
    const bas = teinte(0x2e4a40), haut = teinte(0x9aa062), massue = teinte(0x4e382e), pale = teinte(0xb7a874);
    for (let k = 0; k < 9; k++) { const c = rng.range(0.8, 1.15); b.lame(k * 2.4 + rng.range(-0.3, 0.3), rng.range(0.02, 0.2), rng.range(0.9, 1.75), rng.range(0.022, 0.034), rng.range(0.12, 0.5), -0.1, fois(bas, c), fois(haut, c), 3, 0.7); }
    for (let k = 0; k < 3; k++) {                         // quenouilles
      const a = k * 2.2 + 0.7, d = 0.06 + 0.05 * k, x = cos(a) * d, z = sin(a) * d, h = 1.25 + k * 0.22, p = 0.14;
      b.lame(a, d, h, 0.011, p, -0.1, bas, pale, 1, 0.55);
      const X = x + cos(a) * p * 0.8, Z = z + sin(a) * p * 0.8, R = 0.034, y0 = h * 0.74 - 0.1, C6 = (y, r, c) => Array.from({ length: 4 }, (_, q) => { const w = q * 1.571; return b.s1(X + cos(w) * r, y, Z + sin(w) * r, [cos(w), 0.3, sin(w)], c, 0.6); });
      const r0 = C6(y0, R * 0.7, fois(massue, 0.7)), r1 = C6(y0 + 0.05, R, massue), r2 = C6(y0 + 0.24, R, fois(massue, 1.15)), top = b.s1(X, y0 + 0.44, Z, [0, 1, 0], pale, 0.65);
      for (let q = 0; q < 4; q++) { const j = (q + 1) % 4; for (const [u, v] of [[r0, r1], [r1, r2]]) { b.tri(u[q], v[q], u[j]); b.tri(u[j], v[q], v[j]); } b.tri(r2[q], top, r2[j]); }
    }
  });
  faire('nenuphar', (b) => {                               // feuilles rondes fendues, une fleur pâle ; posées sur l'eau
    const v1 = teinte(0x2f5a4c), v2 = teinte(0x7f9a5e), rose = teinte(0xf0c4dc), coeur = teinte(0xffd76a);
    [[0, 0, 0.42, 0.4], [0.62, 0.22, 0.3, 2.2], [0.1, 0.66, 0.34, 4.0], [-0.52, 0.3, 0.24, 5.2]].forEach(([x, z, r, a], k) => {
      const c = b.s1(x, 0.012, z, [0, 1, 0], mel(v1, v2, 0.75), 0), N = 9, e = [];
      for (let q = 0; q <= N; q++) { const w = a + 0.22 + (q / N) * (PI * 2 - 0.44); e.push(b.s1(x + cos(w) * r, 0.03 + 0.012 * sin(q * 2 + k), z + sin(w) * r, [cos(w) * 0.25, 0.95, sin(w) * 0.25], mel(v1, v2, 0.25 + 0.35 * (q % 2)), 0)); }
      for (let q = 0; q < N; q++) b.tri(c, e[q + 1], e[q]);
    });
    for (let k = 0; k < 9; k++) { const a = k * 2.399, i = k < 5 ? 1 : 0.6, w = 0.045, h = 0.05 + 0.09 * (1.4 - i), dx = cos(a), dz = sin(a), o = [0.02, 0.05, 0.05]; b.tri(b.s1(o[0] - dz * w, o[1], o[2] + dx * w, [0, 1, 0], rose, 0), b.s1(o[0] + dz * w, o[1], o[2] - dx * w, [0, 1, 0], rose, 0), b.s1(o[0] + dx * 0.17 * i, o[1] + h, o[2] + dz * 0.17 * i, [0, 1, 0], fois(rose, 1.2), 0)); }
    b.tri(b.s1(0.0, 0.1, 0.03, [0, 1, 0], coeur, 0), b.s1(0.05, 0.1, 0.05, [0, 1, 0], coeur, 0), b.s1(0.01, 0.12, 0.08, [0, 1, 0], coeur, 0));
  });
  faire('luisants', (b) => {                               // champignons qui luisent, chapeau bleu-vert
    const r2 = createRng(15), pied = teinte(0x8fd8c8);
    for (const [x, z, h, r] of [[0, 0, 0.26, 0.10], [0.17, 0.05, 0.17, 0.075], [-0.08, 0.15, 0.13, 0.06], [-0.14, -0.08, 0.19, 0.055]]) {
      const n0 = b.nb;
      champignon(b, x, 0, z, h, r, teinte(0x4fe0c0), r2, 7);
      for (let k = n0; k < b.nb; k++) { while (b.k.length < k * 2) b.k.push(0, 0); b.k.push(2, 0); if (b.p[k * 3 + 1] < h * 0.8) for (let q = 0; q < 3; q++) b.c[k * 3 + q] = pied[q] * 0.35; }
    }
  });
  // ── cols ──
  faire('seche', (b) => {                                  // herbe sèche qui perce la neige
    const bas = teinte(0x6f5a44), haut = teinte(0xd8b27a);
    for (let k = 0; k < 9; k++) b.lame(k * 2.4 + rng.range(-0.3, 0.3), rng.range(0.02, 0.1), rng.range(0.22, 0.5), rng.range(0.014, 0.022), rng.range(0.1, 0.3), -0.03, bas, fois(haut, rng.range(0.8, 1.2)), 2);
  });
  faire('givree', (b) => {                                 // touffes prises dans le givre
    const bas = teinte(0x7f9cc0), haut = teinte(0xf4faff);
    for (let k = 0; k < 7; k++) b.lame(k * 2.4 + rng.range(-0.3, 0.3), rng.range(0.02, 0.1), rng.range(0.16, 0.36), rng.range(0.02, 0.032), rng.range(0.08, 0.2), -0.03, bas, haut, 2);
  });
  faire('congere', (b) => {                                // petit bourrelet de neige
    b.part = 0;
    const A = teinte(0xb7cfe8), B = teinte(0xf6faff), N = 10, bord = [], mi = [];
    for (let k = 0; k < N; k++) { const a = (k / N) * PI * 2, r = 0.62 * (1 + 0.16 * sin(a * 2 + 1)), dx = cos(a), dz = sin(a); bord.push(b.s1(dx * r * 1.5, -0.06, dz * r, [dx * 0.5, 0.85, dz * 0.5], A, 0)); mi.push(b.s1(dx * r * 0.85 + 0.1, 0.13, dz * r * 0.52, [dx * 0.3, 0.95, dz * 0.3], B, 0)); }
    const c = b.s1(0.14, 0.2, 0, [0, 1, 0], B, 0);
    for (let k = 0; k < N; k++) { const j = (k + 1) % N; b.tri(bord[k], mi[k], bord[j]); b.tri(bord[j], mi[k], mi[j]); b.tri(mi[k], c, mi[j]); }
  });
  faire('glacons', (b) => {                                // pousses de cristal bleu, à peine lumineuses
    const A = teinte(0x4f9be0), B = teinte(0xe4f8ff);
    for (const [a, d, h, r] of [[0, 0, 0.42, 0.055], [1.2, 0.09, 0.27, 0.045], [2.9, 0.1, 0.33, 0.045], [4.4, 0.08, 0.2, 0.04], [5.4, 0.15, 0.14, 0.035]]) {
      const x = cos(a) * d, z = sin(a) * d, lx = x * 2.4, lz = z * 2.4;
      const n0 = b.nb, e = Array.from({ length: 5 }, (_, k) => { const w = k * 1.257 + a; return [x + cos(w) * r, -0.05, z + sin(w) * r]; }), f = e.map(([u, , v]) => [u + (lx - x) * 0.7, h * 0.72, v + (lz - z) * 0.7]), t = [lx, h, lz], pts = [...e, ...f, t], faces = [];
      for (let k = 0; k < 5; k++) { const j = (k + 1) % 5; faces.push([k, k + 5, j], [j, k + 5, j + 5], [k + 5, 10, j + 5]); }
      b.facettes(pts, faces, (q, ny) => mel(A, B, borne(q[1] / h * 0.7 + ny * 0.5, 0, 1)));
      while (b.k.length < n0 * 2) b.k.push(0, 0);
      for (let k = n0; k < b.nb; k++) b.k.push(2, 0);
    }
  });
  return out;
}

/** Combien de chaque plante au plus à l'image. */
export const PLACES = {
  herbe: 1200, hautes: 420, fougere: 260, plante: 300, marguerites: 260, boutons: 220, clochettes: 160, champignons: 80, cailloux: 160, branche: 40,
  roseaux: 260, nenuphar: 90, luisants: 70, seche: 300, givree: 420, congere: 90, glacons: 60,
};

/**
 * Ce qui pousse dans chaque monde. Une ligne : [plante, essais par m², règle(c, v) → taille ou 0].
 * c : { td distance au sentier (m), g clairière (0,5 = bord, plus = dedans), pied (près d'un tronc ou rocher), eau (m d'eau, négatif = au sec) }
 * v(f, d) : taches naturelles entre 0 et 1 ; h(a, b) : hasard ; libre(r) : rien de dur à moins de r.
 */
const PLANTS = {
  foret: [
    [['herbe', 'hautes'], 3.3, (c, v, h, libre, out) => {
      if (c.td < 1.15 + h(-0.15, 0.3)) return 0;
      const rare = doux(0.3, 0.8, v(0.55, 1)) * (c.g > 0.5 ? 0.42 : 0.72) + (c.g > 0.5 ? 0 : 0.14 * doux(1.6, 2.6, c.td));
      if (h(0, 1) < rare || (c.pied > 0.8 && h(0, 1) < 0.5)) return 0;
      if (h(0, 1) < (c.g > 0.42 && c.g < 0.62 ? 0.2 : 0.05)) { out.i = 1; return h(0.75, 1.1); }
      return h(0.75, 1.3) * (c.g > 0.5 ? 1.05 : 0.95);
    }],
    ['fougere', 0.24, (c, v, h, libre) => (c.td < 1.7 || c.g > 0.46 || !libre(0.12) || v(0.24, 4) + c.pied * 0.35 + h(-0.2, 0.2) < 0.6 ? 0 : h(0.75, 1.25))],
    ['plante', 0.3, (c, v, h, libre) => (c.td < 1.45 || c.g > 0.5 || !libre(0.05) || v(0.33, 9) + c.pied * 0.3 + h(-0.2, 0.2) < 0.62 ? 0 : h(0.8, 1.35))],
    [['marguerites', 'boutons', 'clochettes'], 0.55, (c, v, h, libre, out) => {
      if (c.td < 1.3) return 0;
      const t = v(0.42, 6) + h(-0.12, 0.12);
      if (c.g > 0.47) { if (t > 0.6) return h(0.8, 1.2); if (t < 0.36) { out.i = 1; return h(0.8, 1.25); } return 0; }
      out.i = 2; return t > 0.74 ? h(0.85, 1.25) : 0;
    }],
    ['roseaux', 0.5, (c, v, h) => (c.eau > -0.35 && c.eau < 0.4 && c.td > 1.4 && v(0.4, 3) + h(-0.15, 0.15) > 0.42 ? h(0.7, 1.15) : 0)],
    ['nenuphar', 0.2, (c, v, h) => (c.eau > 0.25 && v(0.3, 8) + h(-0.1, 0.1) > 0.45 ? h(0.7, 1.4) : 0)],
    ['buisson', 0.045, (c, v, h, libre) => (c.td > 2 && c.g < 0.47 && libre(0.3) ? h(0.75, 1.05) : 0), -0.03],
    ['champignons', 0.07, (c, v, h) => (c.td > 1.5 && c.pied > 0.25 && c.pied < 0.85 ? h(0.8, 1.6) : 0)],
    ['cailloux', 0.16, (c, v, h) => (c.td < 1.7 && c.td > 0.75 || (c.pied > 0.4 && h(0, 1) < 0.25) ? h(0.55, 1.25) : 0), -0.02],
    ['branche', 0.022, (c, v, h, libre) => (c.td > 0.9 && c.g < 0.5 && libre(0.35) ? h(0.7, 1.35) : 0)],
  ],
  marais: [
    [['herbe', 'hautes'], 2.6, (c, v, h, libre, out) => {
      if (c.eau > -0.06 || c.td < 1.1 + h(-0.1, 0.3) || h(0, 1) < doux(0.25, 0.75, v(0.45, 2)) * 0.8) return 0;
      if (h(0, 1) < 0.16) { out.i = 1; return h(0.8, 1.25); }
      return h(0.8, 1.4);
    }],
    ['roseaux', 0.9, (c, v, h) => (c.eau > -0.45 && c.eau < 0.42 && c.td > 1.6 && v(0.3, 3) + h(-0.15, 0.15) > 0.5 ? h(0.75, 1.25) : 0)],
    ['nenuphar', 0.16, (c, v, h) => (c.eau > 0.25 && c.td > 2.2 && v(0.2, 8) + h(-0.1, 0.1) > 0.52 ? h(0.7, 1.5) : 0)],
    ['luisants', 0.07, (c, v, h) => (c.eau < -0.1 && c.td > 1.3 && (c.pied > 0.2 && c.pied < 0.9 || v(0.2, 5) > 0.72) ? h(0.8, 1.7) : 0)],
    ['fougere', 0.2, (c, v, h, libre) => (c.eau > -0.15 || c.td < 1.7 || !libre(0.12) || v(0.24, 4) + c.pied * 0.35 + h(-0.2, 0.2) < 0.62 ? 0 : h(0.75, 1.3))],
    ['plante', 0.22, (c, v, h, libre) => (c.eau > -0.1 || c.td < 1.45 || !libre(0.05) || v(0.33, 9) + c.pied * 0.3 + h(-0.2, 0.2) < 0.66 ? 0 : h(0.8, 1.4))],
    ['buisson', 0.03, (c, v, h, libre) => (c.eau < -0.2 && c.td > 2 && c.g < 0.47 && libre(0.3) ? h(0.7, 1.05) : 0), -0.03],
    ['cailloux', 0.12, (c, v, h) => (c.td < 1.7 && c.td > 0.75 && c.eau < 0 ? h(0.5, 1.1) : 0), -0.02],
    ['branche', 0.04, (c, v, h, libre) => (c.td > 0.9 && libre(0.35) && c.eau < 0.1 ? h(0.7, 1.5) : 0)],
  ],
  cols: [
    [['seche', 'givree'], 0.8, (c, v, h, libre, out) => {
      if (c.td < 1.3 || v(0.4, 2) + h(-0.18, 0.18) < 0.60 + (c.g > 0.5 ? 0.02 : 0)) return 0;
      out.i = v(0.16, 7) > 0.5 ? 1 : 0; return h(0.75, 1.35);
    }],
    ['congere', 0.05, (c, v, h, libre) => (c.td > 2.2 && libre(0.7) ? h(0.6, 1.9) : 0), -0.02],
    ['glacons', 0.02, (c, v, h, libre) => (c.td > 1.8 && libre(0.2) && (c.pied > 0.15 || v(0.2, 5) > 0.75) ? h(0.7, 1.7) : 0)],
    ['cailloux', 0.16, (c, v, h) => (c.td < 1.8 && c.td > 0.8 || (c.pied > 0.3 && h(0, 1) < 0.3) ? h(0.6, 1.5) : 0), -0.02],
    ['buisson', 0.022, (c, v, h, libre) => (c.td > 2 && libre(0.3) ? h(0.6, 0.95) : 0), -0.03],
    ['branche', 0.018, (c, v, h, libre) => (c.td > 0.9 && libre(0.35) ? h(0.7, 1.35) : 0)],
  ],
};

/** Où pousse quoi. eau(x, z) : profondeur (négatif = au sec) ; passages : trouées à garder ouvertes. Rend { plante: [{x, y, z, s, rot, v}] }. */
export function semer(map, carte, T, eau, ouvert) {
  const rng = createRng(map.seed * 31 + 5), L = {}, R = map.radius + 7, c = { td: 0, g: 0, pied: 0, eau: -9 }, out = { i: 0 }, D = carte.tex.image.data;
  let X = 0, Z = 0, ok = true, rr = 0;
  const poser = (nom, x, z, s, extra = 0) => { (L[nom] ||= []).push({ x, y: (nom === 'nenuphar' ? map.height(x, z) + c.eau : map.height(x, z)) + extra, z, s, rot: rng.range(0, PI * 2), v: rng.next() }); };
  const v = (f, d) => 0.5 + 0.25 * (sin(X * f + d) * cos(Z * f * 0.9 - d) + sin((X + Z) * f * 0.63 + d * 2) * cos((X - Z) * f * 0.57));
  const touche = (o) => { if (hypot(o.x - X, o.z - Z) < o.r + rr) ok = false; };
  const libre = (r) => { ok = true; rr = r; map.forNear(X, Z, r + 1.2, touche); return ok; };
  for (const [noms, parM2, regle, extra] of PLANTS[T.id]) {
    const n = Math.round(4 * R * R * parM2), liste = Array.isArray(noms) ? noms : [noms], aquatique = T.id === 'marais' || noms === 'roseaux' || noms === 'nenuphar';
    for (let k = 0; k < n; k++) {
      X = rng.range(-R, R); Z = rng.range(-R, R);
      if (hypot(X, Z) > R) continue;
      const q = carte.ou(X, Z); c.td = (D[q] / 255) * 4; c.g = D[q + 1] / 255; c.pied = D[q + 3] / 255; c.eau = eau(X, Z);
      if (!aquatique && c.eau > -0.05) continue;
      out.i = 0;
      const s = regle(c, v, rng.range, libre, out);
      if (s > 0) poser(liste[out.i], X, Z, s, extra);
    }
  }
  // fourré tout autour : on comprend qu'on ne va pas plus loin
  if (T.id !== 'cols') for (let a = 0, pas = 1.45 / map.radius; a < PI * 2; a += pas) {
    for (const [r, s] of [[1.6, 1.5], [3.5, 2.1], [5.6, 2.7]]) {
      const q = a + rng.range(-0.01, 0.01), d = map.radius + r + rng.range(-0.5, 0.6);
      X = cos(q) * d; Z = sin(q) * d;
      if (libre(0.1) && !ouvert(X, Z)) poser('ronce', X, Z, s * rng.range(0.75, 1.25), -0.08);
    }
  }
  return L;
}
