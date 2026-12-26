// Le sol : une carte peinte par zone (sentiers, clairières, ombres, pieds des arbres, eau), sa matière et son maillage.
import * as THREE from 'three';
import { toonRamp, shared } from '../materials.js';
import { OMBRE_GLSL } from '../scene.js';
import { souvenir } from './memoire.js';
import { teinte, tons, abs, min, max, hypot, floor, sqrt, borne, doux } from './outils.js';

// ───────────────────────── Carte du sol ─────────────────────────

const PIXEL = 0.3125;     // mètres par point de la carte

/**
 * Carte lue par le sol et l'herbe : R distance au sentier (0 à 4 m), G clairière (0,5 = bord),
 * B ombre des feuillages (0 soleil, 1 ombre), A pied des arbres et des rochers.
 * cle : le nom de cette région. S'il est donné, le calcul est gardé pour la prochaine visite (les deux dernières régions, 1 à 2 Mo chacune).
 */
export function cuireCarte(map, ombres, S, { sentiers = map.trails, places = [], accessoires = [], cle = null } = {}) {
  const n = 2 * Math.ceil((map.radius + 24) / PIXEL), k = PIXEL, COTE_CARTE = n * k, demi = COTE_CARTE / 2;
  const monde = (i) => (i + 0.5) * k - COTE_CARTE / 2, index = (x) => floor((x + COTE_CARTE / 2) / k);
  /** Les points de la carte dans ce rectangle : i de i0 à i1, j de j0 à j1. Les longues boucles sont écrites sur place : appeler une fonction à chaque point les rend trois fois plus lentes. */
  let i0 = 0, i1 = 0, j0 = 0, j1 = 0;
  const cadre = (x0, x1, z0, z1) => { i0 = max(0, index(x0)); i1 = min(n - 1, index(x1)); j0 = max(0, index(z0)); j1 = min(n - 1, index(z1)); };
  const zone = (x0, x1, z0, z1, f) => { cadre(x0, x1, z0, z1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * n + i, monde(i), monde(j)); };
  const sx = S.x / S.y, sz = S.z / S.y, L = hypot(sx, sz), ux = sx / L, uz = sz / L, etire = sqrt(1 + L * L);
  function peins() {
    const sentier = new Float32Array(n * n).fill(4), clair = new Float32Array(n * n).fill(8);
    const jour = new Float32Array(n * n).fill(1), pied = new Float32Array(n * n);
    /** Un bout de sentier, de a à b. */
    function troncon(a, b) {
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      cadre(min(a.x, b.x) - 4, max(a.x, b.x) + 4, min(a.z, b.z) - 4, max(a.z, b.z) + 4);
      for (let j = j0; j <= j1; j++) for (let i = i0, q = j * n + i0, z = (j + 0.5) * k - demi - a.z; i <= i1; i++, q++) {
        const x = (i + 0.5) * k - demi - a.x, u = borne((x * dx + z * dz) / l2, 0, 1), X = x - dx * u, Z = z - dz * u, d = X * X + Z * Z;
        if (d < 16) { const r = sqrt(d); if (r < sentier[q]) sentier[q] = r; }
      }
    }
    /** Le pied d'un arbre, d'un rocher : terre et feuilles mortes autour. */
    function contact(o) {
      const R = o.r + 2.4, r = o.r * 0.7;
      cadre(o.x - R, o.x + R, o.z - R, o.z + R);
      for (let j = j0; j <= j1; j++) for (let i = i0, q = j * n + i0, z = (j + 0.5) * k - demi - o.z; i <= i1; i++, q++) {
        const x = (i + 0.5) * k - demi - o.x, d = x * x + z * z;
        if (d < R * R) { const v = 1 - doux(r, R, sqrt(d)); if (v > pied[q]) pied[q] = v; }
      }
    }
    /** L'ombre d'une boule de feuillage, projetée le long du soleil. */
    function feuillage(o) {
      const cx = o.x - sx * o.h, cz = o.z - sz * o.h, R = max(o.r, o.ry) * etire + 0.4, ra = hypot(o.r, o.ry * L), rb = o.r, f = o.force;
      cadre(cx - R, cx + R, cz - R, cz + R);
      for (let j = j0; j <= j1; j++) for (let i = i0, q = j * n + i0, z = (j + 0.5) * k - demi - cz; i <= i1; i++, q++) {
        const x = (i + 0.5) * k - demi - cx, a = (x * ux + z * uz) / ra, b = (-x * uz + z * ux) / rb, d = a * a + b * b;
        if (d < 1.2544) jour[q] *= 1 - f * (1 - doux(0.62, 1.12, sqrt(d)));
      }
    }
    /** L'ombre de ce qui est debout (tronc, rocher, mât) : un trait qui part de son pied. */
    function trait(o) {
      const dx = -sx * o.h, dz = -sz * o.h, l2 = dx * dx + dz * dz || 1e-6, r0 = o.r * 0.62, r1 = o.r * 1.05;
      cadre(min(o.x, o.x + dx) - o.r, max(o.x, o.x + dx) + o.r, min(o.z, o.z + dz) - o.r, max(o.z, o.z + dz) + o.r);
      for (let j = j0; j <= j1; j++) for (let i = i0, q = j * n + i0, z = (j + 0.5) * k - demi - o.z; i <= i1; i++, q++) {
        const x = (i + 0.5) * k - demi - o.x, u = borne((x * dx + z * dz) / l2, 0, 1), X = x - dx * u, Z = z - dz * u, d = X * X + Z * Z;
        if (d < r1 * r1) jour[q] *= 1 - 0.95 * (1 - doux(r0, r1, sqrt(d)));
      }
    }
    for (const t of sentiers) for (let s = 0; s < t.length - 1; s++) troncon(t[s], t[s + 1]);
    // terre battue (camps, puits, places) : comme un bout de sentier rond
    for (const o of places) {
      const R = o.r + 4;
      zone(o.x - R, o.x + R, o.z - R, o.z + R, (q, x, z) => { sentier[q] = min(sentier[q], max(0, hypot(x - o.x, z - o.z) - o.r + 1)); });
    }
    for (const g of map.glades) {
      const R = g.r + 8;
      zone(g.x - R, g.x + R, g.z - R, g.z + R, (q, x, z) => { clair[q] = min(clair[q], hypot(x - g.x, z - g.z) - g.r); });
    }
    for (const list of [map.trees, map.rocks, map.stumps, accessoires]) for (const o of list) contact(o);
    for (const o of ombres) feuillage(o);
    for (const t of map.trees) trait({ x: t.x, z: t.z, r: t.r, h: 6 });
    for (const t of map.rocks) trait({ x: t.x, z: t.z, r: t.r * 0.9, h: t.r * 0.7 });
    for (const t of map.stumps) trait({ x: t.x, z: t.z, r: t.r, h: 0.5 });
    for (const o of accessoires) trait(o);
    const data = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) ligne(j);
    function ligne(j) {
      for (let q = j * n, p = q * 4, fin = q + n; q < fin; q++, p += 4) {
        const l = jour[q];
        if (l < 1) data[p + 2] = borne((1 - l) * (1 - 0.8 * doux(1, -4.5, clair[q])) * (1 - 0.3 * doux(2.2, 0.4, sentier[q])), 0, 1) * 255;      // les clairières restent au soleil
        data[p] = (sentier[q] / 4) * 255; data[p + 1] = borne(0.5 - clair[q] / 16, 0, 1) * 255; data[p + 3] = pied[q] * 255;
      }
    }
    return data;
  }
  const data = cle ? souvenir('carte', cle, peins).slice() : peins();      // une copie : trouer() écrit dedans
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  /** Où se lit cet endroit dans la carte : les quatre valeurs s'y suivent. */
  const ou = (x, z) => (borne(index(z), 0, n - 1) * n + borne(index(x), 0, n - 1)) * 4, lire = (x, z, canal) => data[ou(x, z) + canal] / 255;
  /** Efface un rond d'ombre : une tache de soleil. */
  const trouer = (x, z, r) => {
    const R = r * etire;
    zone(x - R, x + R, z - R, z + R, (q, X, Z) => {
      const dx = X - x, dz = Z - z, d = hypot((dx * ux + dz * uz) / etire, -dx * uz + dz * ux);
      data[q * 4 + 2] *= doux(r * 0.55, r, d);
    });
  };
  return { tex, lire, ou, trouer, cote: COTE_CARTE };
}

/**
 * Profondeur de l'eau autour des mares, sur la même emprise : 0,5 = la rive, 1 = 1,5 m d'eau, 0 = au sec.
 * eaux : [{x, z, r, y}] avec y = niveau de l'eau. gel : la glace est au ras du sol, on compte alors la distance à sa rive. Rend null s'il n'y a pas d'eau.
 */
export function cuireEau(map, eaux, cote, gel = false) {
  if (!eaux.length) return null;
  const n = Math.ceil(cote / 0.45), k = cote / n, data = new Uint8Array(n * n);
  for (const e of eaux) {
    const R = e.r + 5, i = (v) => borne(floor((v + cote / 2) / k), 0, n - 1);
    for (let b = i(e.z - R); b <= i(e.z + R); b++) for (let a = i(e.x - R); a <= i(e.x + R); a++) {
      const x = (a + 0.5) * k - cote / 2, z = (b + 0.5) * k - cote / 2, p = (gel ? (e.r - hypot(x - e.x, z - e.z)) * 0.12 : e.y - map.height(x, z)) / 3 + 0.5;
      data[b * n + a] = max(data[b * n + a], borne(min(p, 0.55 - (hypot(x - e.x, z - e.z) - e.r) * 0.12), 0, 1) * 255);      // plus loin que la berge : au sec, même en contrebas
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return tex;
}

/** Les couleurs du sol d'un monde, dans l'ordre où les programmes les lisent : herbe (2), herbe claire (2), reflet, humus (2), feuilles mortes (2), chemin (2), vase. */
export const couleursSol = ({ sol: s }) => tons([...s.herbe.map(teinte), ...s.herbeClaire.map(teinte), s.reflet, ...s.humus.map(teinte), ...s.feuille.map(teinte), ...s.chemin.map(teinte), teinte(s.vase)]);
const HUMUS = ['uSol[5]', 'uSol[6]'], FEUILLE = ['uSol[7]', 'uSol[8]'], CHEMIN = ['uSol[9]', 'uSol[10]'], VASE = 'uSol[11]';
/** Lecture commune (sol, herbe) : couleur de l'herbe et taches de soleil à un endroit. */
export const SOL_GLSL = /* glsl */`
  uniform vec3 uSol[12];      // voir couleursSol
  uniform sampler2D uCarte, uGrain; uniform float uTime, uWind, uCote;
  vec2 surCarte(vec2 p) { return p / uCote + 0.5; }
  // lumière entre les feuilles : taches nettes qui bougent doucement avec le vent
  float soleilAuSol(vec2 p, float ombre) {
    vec2 v = vec2(sin(uTime * 0.7), cos(uTime * 0.53)) * 0.012 * uWind;
    float n = texture2D(uGrain, p * vec2(0.115, 0.098) + v).a * 0.62 + texture2D(uGrain, p.yx * 0.29 - v * 1.7).a * 0.38;
    float s = ombre * 0.70;
    return smoothstep(s - 0.045, s + 0.075, n);
  }
  vec3 teinteHerbe(vec4 carte, float large, float moyen) {
    float g = smoothstep(0.36, 0.66, carte.g + (moyen - 0.5) * 0.16);
    vec3 fond = mix(uSol[0], uSol[1], smoothstep(0.25, 0.75, large));
    vec3 c = mix(fond, mix(uSol[2], uSol[3], large), g);
    return mix(c, c * uSol[4], smoothstep(0.56, 0.62, moyen) * 0.5);
  }`;

/**
 * Dans une matière de three.js : soleil = min(ombre portée, taches de soleil peintes).
 * Le sol ne garde de la carte d'ombres que ce qui le frôle (soldat, loups, pieds des troncs) :
 * l'ombre des feuillages, elle, est peinte, donc pareille de près et de loin.
 */
export function soleilPeint(s) {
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

/** Ce qui recouvre le sol, écrit pour chaque monde. Entrées : ca (carte), g1 (grain), large, moyen, brins ; sortie : sol. */
const SURFACES = {
  /** Herbe, feuilles mortes au pied des arbres, sentier de terre où l'herbe mord. Sert à la forêt et au marais. */
  herbe: `
    vec3 herbe = teinteHerbe(ca, large, moyen);
    herbe *= 1.0 + brins * 1.15;
    herbe = mix(herbe, herbe * vec3(1.25, 1.12, 0.7), smoothstep(0.12, 0.3, brins) * 0.6);
    // feuilles mortes, surtout au pied des arbres et hors des clairières
    float tas = ca.a * 0.55 + (1.0 - smoothstep(0.35, 0.55, ca.g)) * 0.30 + (large - 0.5) * 0.7 + (g1.a - 0.5) * 0.35;
    float sousbois = smoothstep(0.47, 0.57, tas + brins * 0.25);
    vec3 humus = mix(${HUMUS[0]}, ${HUMUS[1]}, g1.a);
    vec3 feuille = mix(${FEUILLE[0]}, ${FEUILLE[1]}, g1.g);
    humus = mix(humus, feuille, smoothstep(0.18, 0.42, g1.g));
    vec3 sol = mix(herbe, humus, sousbois * 0.86);
    sol = mix(sol, feuille, smoothstep(0.62, 0.70, g1.g) * smoothstep(0.30, 0.50, tas) * 0.8);
    // sentier de terre : bord irrégulier où l'herbe mord sur la terre
    float bord = ca.r * 4.0 - 1.08 + (moyen - 0.5) * 1.5 + brins * 0.75;
    float terre = 1.0 - smoothstep(-0.10, 0.10, bord);
    float milieu = 1.0 - smoothstep(-1.1, -0.15, bord);
    vec3 chemin = mix(${CHEMIN[0]}, ${CHEMIN[1]}, milieu * 0.75 + 0.25 * g1.a);
    chemin *= 0.52 + g1.b * 0.95;
    sol *= 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.42, abs(bord + 0.02)));
    sol = mix(sol, chemin, terre);
    sol *= 1.0 - 0.45 * smoothstep(0.55, 1.0, ca.a);`,
  /** Neige soufflée par le vent, roche et aiguilles qui percent, chemin tassé plein de traces de pas. */
  neige: `
    vec3 sol = teinteHerbe(ca, large, moyen);
    // vaguelettes du vent, creux bleutés
    float vague = texture2D(uGrain, vec2(vSol.x * 0.035 + vSol.y * 0.012, vSol.y * 0.12)).a, fine = texture2D(uGrain, vec2(vSol.x * 0.11, vSol.y * 0.42 + vSol.x * 0.1)).a;
    float creux = smoothstep(0.62, 0.30, vague * 0.65 + fine * 0.35);
    sol = mix(sol, sol * vec3(0.72, 0.84, 1.02), creux * 0.75);
    sol *= 0.95 + 0.10 * smoothstep(0.52, 0.60, fine);
    // au pied des arbres et des rochers : aiguilles, terre gelée
    float nu = smoothstep(0.62, 0.86, ca.a * 0.95 + (g1.a - 0.5) * 0.7 + (large - 0.5) * 0.4);
    vec3 roche = mix(${HUMUS[0]}, ${HUMUS[1]}, g1.a); roche = mix(roche, mix(${FEUILLE[0]}, ${FEUILLE[1]}, g1.g), smoothstep(0.45, 0.65, g1.g) * 0.7);
    sol = mix(sol, roche, nu * 0.8);
    // chemin : neige tassée, creusée de pas, avec un bourrelet clair de chaque côté
    float bord = ca.r * 4.0 - 1.25 + (moyen - 0.5) * 1.3 + (g1.a - 0.5) * 0.5;
    float tasse = 1.0 - smoothstep(-0.25, 0.10, bord);
    vec3 chemin = mix(${CHEMIN[1]}, ${CHEMIN[0]}, smoothstep(0.55, 0.32, g1.a * 0.6 + large * 0.4));
    chemin = mix(chemin, ${HUMUS[1]}, 0.45 * smoothstep(0.56, 0.70, g1.a + (0.5 - ca.r * 2.0) * 0.3));
    chemin *= 0.50 + g1.b * 1.0;
    sol = mix(sol, sol * 1.10, smoothstep(0.42, 0.0, abs(bord - 0.32)));
    sol = mix(sol, chemin, tasse * 0.92);
    // traces isolées à côté du chemin
    sol *= mix(1.0, 0.62 + g1.b * 0.76, smoothstep(1.7, 0.3, bord) * (1.0 - tasse) * 0.6);
    #ifdef USE_FOG
      vec2 paillette = floor(vSol * 24.0); float hz = fract(sin(dot(paillette, vec2(12.9898, 78.233))) * 43758.5453);
      sol += vec3(0.9, 0.95, 1.0) * step(0.988, hz) * pow(max(0.0, sin(hz * 900.0 + dot(vFogPos, vec3(2.1, 1.3, 1.7)))), 6.0) * smoothstep(16.0, 5.0, length(vFogPos)) * (1.0 - tasse);
    #endif`,
};

/** T : le monde (themes.js). carte : cuireCarte. fond : cuireEau, ou null. */
export function matiereSol(T, carte, grain, fond) {
  const m = new THREE.MeshToonMaterial({ gradientMap: toonRamp() }), sorte = T.neige ? 'neige' : 'herbe';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uCarte: { value: carte.tex }, uCote: { value: carte.cote }, uGrain: { value: grain }, uFond: { value: fond }, uSol: couleursSol(T) });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSol;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vSol; uniform sampler2D uFond; ${SOL_GLSL}`)
      .replace('#include <map_fragment>', `
        vec4 ca = texture2D(uCarte, surCarte(vSol));
        vec4 g1 = texture2D(uGrain, vSol * 0.19);
        float large = texture2D(uGrain, vSol * 0.023).a;
        float moyen = texture2D(uGrain, vSol * 0.083 + 0.37).a;
        float brins = g1.r - 0.46;
        ${SURFACES[sorte]}
        ${fond ? `// rive : la terre se gorge d'eau et fonce, puis la vase
        float prof = (texture2D(uFond, surCarte(vSol)).r - 0.5) * 3.0 + (g1.a - 0.5) * 0.10 + (moyen - 0.5) * 0.14;
        sol = mix(sol, ${VASE} * (0.6 + g1.b * 0.75), smoothstep(-0.26, -0.05, prof));` : ''}
        diffuseColor.rgb *= sol;
        float soleil = soleilAuSol(vSol, ca.b);`);
    soleilPeint(s);
  };
  m.customProgramCacheKey = () => `sol-${sorte}-${fond ? 1 : 0}`;
  return m;
}

/**
 * Le sol en morceaux de 33 m (mailles de 1,8 m : moins de 2 cm d'écart avec map.height), plus un pourtour
 * lointain. Chaque morceau a une version allégée pour le lointain et une jupe qui bouche les raccords.
 */
export function plaquesDuSol(map) {
  const l = [], PASS = 33, eps = 0.05, nb = Math.ceil((map.radius + 7) / PASS);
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
    l.push({ geo, repere: { x: x0 + taille / 2, z: z0 + taille / 2, demi: taille / 2, fin, total: idx.length } });
  };
  for (let j = 0; j < nb * 2; j++) for (let i = 0; i < nb * 2; i++) plaque((i - nb) * PASS, (j - nb) * PASS, PASS, 18, 0);
  const bout = 8 * Math.ceil((nb * PASS + 46) / 8);
  plaque(-bout, -bout, bout * 2, bout / 4, 0.15, (x, z) => max(abs(x), abs(z)) > nb * PASS - 2);
  return l;
}
/** Le sol, prêt à poser dans la scène. */
export function creerSol(matiere, plaques) {
  const g = new THREE.Group();
  for (const { geo, repere } of plaques) {
    const m = new THREE.Mesh(geo, matiere);
    m.receiveShadow = true; m.renderOrder = 3; m.matrixAutoUpdate = false; m.name = 'sol'; m.userData = repere;
    geo.setDrawRange(0, repere.fin); g.add(m);
  }
  return g;
}
