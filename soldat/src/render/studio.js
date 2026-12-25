// Le studio : le personnage seul au bivouac, le soir, pour l'écran de création et la fiche.
// Il a sa propre scène et sa propre caméra, mais dessine avec le moteur et sur la toile du jeu : on dessine l'un OU l'autre.
//
//   const studio = createStudio(stage, { acteur })     acteur({ perso, equipement }) → { group, habille(), vitrine(dt, vue), dispose() } : createHero convient.
//                                                      Sans lui, le studio anime lui-même un humain (respiration, regard, clignements).
//   studio.ouvre({ perso, equipement })                puis à chaque image : studio.update(dt); studio.rend();   (à la place de stage.render)
//   studio.change({ perso, equipement })               nouvelle tenue ou nouveau visage, sans bouger la caméra
//   studio.cadre('corps' | 'buste' | 'visage' | 'dos') · tourne(dxPx) · zoom(f) · zone({ x, y, w, h })            zone : la place laissée libre, en pixels de la page
//   studio.prepare()                                   pendant le chargement du jeu, si possible : la première ouverture est alors sans attente
//   studio.ferme()                                     range le personnage ; le décor reste prêt pour la prochaine fois. dispose() rend tout.
//
// vue (donné à vitrine) : { pose, x, y } ; x, y : où regarder par rapport à la poitrine (radians, vers sa gauche et vers le haut).
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { RARETES } from '../core/data.js';
import { programmesPrets } from './attente.js';
import { shared } from './materials.js';
import { AIR } from './scene.js';
import { THEMES } from './decor/themes.js';
import { Pate, palette, teinte, mel, fois } from './decor/outils.js';
import { MODELES } from './decor/accessoires.js';
import { creerFeux } from './decor/feux.js';
import { createHumain, pose } from './humains/index.js';

const { sin, cos, exp, PI, max, min, abs, sqrt } = Math;
const borne = (v, a, b) => max(a, min(b, v));
const doux = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Où sont les choses, en mètres. Le personnage est à l'origine et regarde vers +z, la caméra. */
const FEU = [-1.0, 0, -1.25], LUNE = new THREE.Vector3(0.62, 0.5, -0.6).normalize(), FOND = -9;
/** Mètres visibles en hauteur et en largeur dans la zone, distance de l'œil, et de combien l'œil est au-dessus de ce qu'il vise. */
const CADRES = {
  corps: { haut: 2.1, large: 1.5, loin: 6.2, dessus: 0.3, tour: 0.32 },
  buste: { haut: 1.02, large: 1.0, loin: 3.3, dessus: 0.05, tour: 0.32 },
  visage: { haut: 0.53, large: 0.46, loin: 2.3, dessus: 0.015, tour: 0.3 },
};
const ZOOM = [0.4, 2.9];          // mètres visibles : au plus près, au plus loin
const PAR_PIXEL = 0.0105;         // radians par pixel de doigt : un demi-tour pour 300 px

// ───────────────────────── La lumière du personnage ─────────────────────────

/**
 * Ajoute à un personnage la lumière du bivouac : le feu dans son dos (chaud, il tremble) et la lune de l'autre côté (froide). La lumière de face est celle de la scène.
 * Les vignettes s'en servent aussi. lumiere : creeLumiere(). À appeler une fois, avant le premier dessin.
 */
export function eclaire(group, lumiere) {
  group.traverse((o) => {
    const m = o.material;
    if (!m?.isMeshToonMaterial || m.userData.studio) return;
    m.userData.studio = true;
    m.fog = false;
    const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => {
      avant.call(m, s, r);
      Object.assign(s.uniforms, lumiere);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uFeuVue; uniform vec4 uLuneVue; uniform vec3 uEclat3;')
        .replace('#include <opaque_fragment>', `{
          vec3 sN = normalize(normal), versFeu = uFeuVue.xyz + vViewPosition;
          float dF = length(versFeu), bord = 1.0 - clamp(dot(sN, normalize(vViewPosition)), 0.0, 1.0);
          float kF = smoothstep(0.0, 0.85, dot(sN, versFeu / dF)) * uFeuVue.w / (0.7 + 0.35 * dF * dF);
          float kL = smoothstep(0.1, 0.75, dot(sN, uLuneVue.xyz)) * uLuneVue.w;
          outgoingLight += (diffuseColor.rgb + 0.035) * vec3(1.0, 0.44, 0.13) * kF * (0.5 + 4.0 * bord * bord);
          outgoingLight += (diffuseColor.rgb + 0.05) * vec3(0.34, 0.62, 1.0) * kL * bord * bord * 2.0;
          outgoingLight += uEclat3 * (0.08 + bord * bord);
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `${cle}-studio`;
  });
}
/** Les réglages de cette lumière, dans les axes de la caméra (à tenir à jour avec vise()). */
export const creeLumiere = () => ({ uFeuVue: { value: new THREE.Vector4(0, 0, 0, 1) }, uLuneVue: { value: new THREE.Vector4(0, 0, 0, 1) }, uEclat3: { value: new THREE.Color(0, 0, 0) } });
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
/** Place le feu (x, y, z, force) et la lune (direction, force) pour cette caméra. */
export function vise(lumiere, camera, fx, fy, fz, force, lune, forceLune) {
  _v.set(fx, fy, fz).applyMatrix4(camera.matrixWorldInverse); lumiere.uFeuVue.value.set(_v.x, _v.y, _v.z, force);
  _v.copy(lune).transformDirection(camera.matrixWorldInverse); lumiere.uLuneVue.value.set(_v.x, _v.y, _v.z, forceLune);
}

/** La lumière de face, douce, et le peu qui vient du ciel. Rend le soleil (avec son ombre). */
export function lampes(scene, { ombre = 1024, champ = 1.7, force = 3.3, douce = 1.25 } = {}) {
  const hemi = new THREE.HemisphereLight(0xb9cfe0, 0x7a5a42, douce), cle = new THREE.DirectionalLight(0xffd9aa, force);
  cle.castShadow = true; cle.shadow.mapSize.set(ombre, ombre); cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.012;
  Object.assign(cle.shadow.camera, { left: -champ, right: champ, top: champ, bottom: -champ, near: 1, far: 14 });
  cle.position.set(3.0, 4.7, 4.2); cle.target.position.set(0, 1, 0);
  scene.add(hemi, cle, cle.target);
  return cle;
}

// ───────────────────────── Le décor ─────────────────────────

const FOND_L = 34, FOND_H = 17, FOND_BAS = -2.5;   // la toile peinte, en mètres
/** La forêt, le soir : une toile peinte une fois, volontairement floue (comme derrière un portrait). */
function peintForet() {
  const L = 1024, H = 512, k = L / FOND_L, c = document.createElement('canvas'), g = c.getContext('2d'), rng = createRng(41);
  c.width = L; c.height = H;
  const X = (x) => (x + FOND_L / 2) * k, Y = (y) => H - (y - FOND_BAS) * k;
  const lueur = (o, x, y, r, teintes) => { const d = o.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * k); teintes.forEach((t, i) => d.addColorStop(i / (teintes.length - 1), t)); o.fillStyle = d; o.fillRect(0, 0, L, H); };
  /** Dessine en petit puis agrandit : un flou doux, sur tous les téléphones. */
  const couche = (e, alpha, dessin) => { const p = document.createElement('canvas'), q = p.getContext('2d'); p.width = L * e; p.height = H * e; q.scale(e, e); dessin(q); g.globalAlpha = alpha; g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, L, H); g.globalAlpha = 1; };
  const tronc = (o, x, l, penche, couleur, haut = FOND_H) => {
    o.fillStyle = couleur; o.beginPath(); o.moveTo(X(x - l * 1.25), Y(-0.6)); o.quadraticCurveTo(X(x - l * 0.55), Y(1.2), X(x - l * 0.45 + penche * 0.5), Y(haut / 2)); o.lineTo(X(x - l * 0.3 + penche), Y(haut)); o.lineTo(X(x + l * 0.3 + penche), Y(haut)); o.lineTo(X(x + l * 0.45 + penche * 0.5), Y(haut / 2)); o.quadraticCurveTo(X(x + l * 0.55), Y(1.2), X(x + l * 1.35), Y(-0.6)); o.fill();
    o.strokeStyle = couleur; o.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const y = rng.range(4, 10), s = rng.next() < 0.5 ? 1 : -1, a = rng.range(1.2, 2.8); o.lineWidth = l * 0.2 * k; o.beginPath(); o.moveTo(X(x + penche * y / haut), Y(y)); o.quadraticCurveTo(X(x + s * a * 0.6), Y(y + 0.4), X(x + s * a), Y(y + rng.range(0.7, 1.7))); o.stroke(); }
  };
  const feuillage = (o, n, y0, y1, r0, r1, couleurs) => { for (let i = 0; i < n; i++) { o.fillStyle = couleurs[i % couleurs.length]; o.beginPath(); o.ellipse(X(rng.range(-FOND_L / 2, FOND_L / 2)), Y(rng.range(y0, y1)), rng.range(r0, r1) * k, rng.range(r0, r1) * 0.62 * k, rng.range(-0.4, 0.4), 0, 7); o.fill(); } };
  const ciel = g.createLinearGradient(0, 0, 0, H);
  for (const [y, t] of [[14.5, '#060f16'], [9, '#0b1f29'], [5, '#123038'], [2.6, '#234a4c'], [0.9, '#21413f'], [0, '#17302f'], [-1.2, '#101f1f'], [-2.5, '#0c1818']]) ciel.addColorStop(borne(Y(y) / H, 0, 1), t);
  g.fillStyle = ciel; g.fillRect(0, 0, L, H);
  lueur(g, 2.4, 4.4, 7, ['rgba(178,226,212,0.42)', 'rgba(100,164,160,0.16)', 'rgba(70,130,135,0)']);
  couche(0.34, 0.85, (o) => { for (let i = 0; i < 34; i++) tronc(o, rng.range(-17, 17), rng.range(0.2, 0.4), rng.range(-0.4, 0.4), '#1d454a'); feuillage(o, 60, 6.6, 15, 1, 2.4, ['#17393f', '#1b4245']); });
  lueur(g, 1.6, 2.0, 6, ['rgba(140,204,190,0.20)', 'rgba(86,150,146,0.08)', 'rgba(70,130,130,0)']);
  couche(0.55, 0.96, (o) => { for (const x of [-15, -12.4, -9.7, -6.9, -4.6, -2.35, 3.3, 5.6, 7.7, 10.4, 13, 15.6]) tronc(o, x + rng.range(-0.4, 0.4), rng.range(0.42, 0.62), rng.range(-0.6, 0.6), '#0f292e'); feuillage(o, 70, 8, 15.5, 1, 2.3, ['#0d252a', '#123033', '#0b2025']); feuillage(o, 70, -0.6, 0.5, 0.45, 1.2, ['#12302f', '#0f2a2a']); });
  // des rais de lune entre les troncs
  couche(0.2, 1, (o) => { for (const [x, l, a] of [[-1.2, 0.5, 0.10], [1.4, 0.9, 0.13], [4.4, 0.6, 0.09]]) { const d = o.createLinearGradient(0, Y(12), 0, Y(0)); d.addColorStop(0, `rgba(200,235,215,${a})`); d.addColorStop(1, 'rgba(200,235,215,0)'); o.fillStyle = d; o.beginPath(); o.moveTo(X(x + 3.4), Y(12)); o.lineTo(X(x + 3.4 + l), Y(12)); o.lineTo(X(x + l * 2.4), Y(0)); o.lineTo(X(x - l), Y(0)); o.fill(); } });
  couche(0.6, 0.97, (o) => { for (const [x, l] of [[-13.6, 1.5], [-8.1, 1.2], [-3.9, 0.95], [6.5, 1.25], [11.8, 1.5]]) tronc(o, x, l, rng.range(-0.5, 0.5), '#07161a'); feuillage(o, 46, 10.2, 16, 1.2, 2.8, ['#07171b', '#0a1d20']); feuillage(o, 60, -1.4, 0.15, 0.5, 1.1, ['#0b1f1f', '#091a1b']); });
  // le feu éclaire la forêt derrière lui
  g.globalCompositeOperation = 'lighter';
  lueur(g, -2.7, 0.7, 5.6, ['rgba(255,132,46,0.62)', 'rgba(176,74,26,0.28)', 'rgba(80,32,12,0)']);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** La terre du bivouac, vue de dessus, sans lumière (elle est ajoutée au dessin). */
function peintSol() {
  const N = 512, c = document.createElement('canvas'), g = c.getContext('2d'), rng = createRng(17), P = (h) => `rgb(${h.map((v) => Math.round(v)).join(',')})`;
  c.width = c.height = N; g.fillStyle = '#5d5140'; g.fillRect(0, 0, N, N);
  const tache = (n, r0, r1, couleurs, a) => { for (let i = 0; i < n; i++) { const x = rng.range(0, N), y = rng.range(0, N), r = rng.range(r0, r1); g.globalAlpha = a; g.fillStyle = couleurs[i % couleurs.length]; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx < -r || x + dx > N + r || y + dy < -r || y + dy > N + r) continue; g.beginPath(); g.ellipse(x + dx, y + dy, r, r * rng.range(0.5, 1), rng.range(0, 3), 0, 7); g.fill(); } } g.globalAlpha = 1; };
  tache(90, 26, 70, ['#4e4a33', '#6b5a43', '#4a5434', '#574a39'], 0.35); tache(320, 3, 12, ['#6f5f48', '#463c2e', '#5b6238'], 0.4); tache(500, 0.8, 2.2, ['#8c7a5d', '#352c22', '#77705a'], 0.7);
  for (let i = 0; i < 330; i++) { const l = rng.range(4, 9), b = mel([150, 92, 44], [92, 74, 40], rng.next()); g.save(); g.translate(rng.range(0, N), rng.range(0, N)); g.rotate(rng.range(0, 7)); g.globalAlpha = 0.85; g.fillStyle = P(fois(b, rng.range(0.6, 1.1))); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.55, l, 0); g.quadraticCurveTo(0, l * 0.55, -l, 0); g.fill(); g.strokeStyle = 'rgba(50,30,16,0.55)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** La lumière du bivouac sur un point : feu proche, lune, et la brume du fond. Couleurs linéaires. */
const SOIR = /* glsl */`
  uniform float uFeu; uniform vec3 uOuFeu, uLuneMonde, uBrume;
  vec3 soir(vec3 c, vec3 p, vec3 n) {
    vec3 L = uOuFeu - p; float d2 = dot(L, L); L /= sqrt(d2);
    float feu = max(0.0, 0.25 + 0.75 * dot(n, L)) * uFeu / (0.22 + 0.62 * d2);
    vec3 l = mix(vec3(0.10, 0.12, 0.13), vec3(0.17, 0.25, 0.28), 0.5 + 0.5 * n.y) + vec3(0.20, 0.33, 0.38) * max(0.0, dot(n, uLuneMonde)) + vec3(1.7, 0.72, 0.22) * feu;
    return c * l;
  }
  vec3 brumeSoir(vec3 c, vec3 p) { return mix(c, uBrume, smoothstep(2.4, 7.6, length(p.xz)) * exp(-max(p.y, 0.0) * 0.2)); }`;

function creePlateau() {
  const groupe = new THREE.Group(), C = palette(THEMES.foret.couleurs), rng = createRng(12);
  const uSoir = { uFeu: { value: 1 }, uOuFeu: { value: new THREE.Vector3(FEU[0], 0.55, FEU[2]) }, uLuneMonde: { value: LUNE }, uBrume: { value: new THREE.Color('#152a29') } };
  const jetables = [], matiere = (o) => { const m = new THREE.ShaderMaterial({ fog: false, toneMapped: false, ...o, uniforms: { ...uSoir, ...o.uniforms } }); jetables.push(m); return m; };
  const maille = (g, m, ordre) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = ordre; jetables.push(g); groupe.add(o); return o; };

  // la toile du fond ; un grain très fin évite les bandes dans les dégradés sombres
  const foret = peintForet(), terre = peintSol(); jetables.push(foret, terre);
  const fond = new THREE.PlaneGeometry(FOND_L, FOND_H).translate(0, FOND_BAS + FOND_H / 2, FOND);
  maille(fond, matiere({ uniforms: { uToile: { value: foret } }, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uToile; uniform float uFeu; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(uToile, vUv).rgb;
        c *= mix(1.0, 0.93 + 0.07 * uFeu, smoothstep(0.35, 0.0, distance(vUv, vec2(0.42, 0.18))));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
      }` }), -2);

  // la terre, éclairée par le feu et par la lumière de face sous le personnage
  const sol = new THREE.PlaneGeometry(26, 14).rotateX(-PI / 2).translate(0, 0, -2);
  maille(sol, matiere({ uniforms: { uTerre: { value: terre } }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uTerre; varying vec3 vP; ${SOIR}
      void main() {
        vec3 c = texture2D(uTerre, vP.xz * 0.36).rgb;
        c = mix(c, c * vec3(0.62, 0.92, 0.58), smoothstep(1.3, 2.6, length(vP.xz * vec2(1.0, 1.25)) + (texture2D(uTerre, vP.xz * 0.11).g - 0.3) * 3.0));
        vec3 l = soir(c, vP, vec3(0.0, 1.0, 0.0)) + c * vec3(0.72, 0.62, 0.50) * exp(-dot(vP.xz, vP.xz) * 0.5);
        gl_FragColor = vec4(brumeSoir(l, vP), 1.0 - smoothstep(-5.2, -8.4, vP.z));
        #include <colorspace_fragment>
      }` }), -1);
  const ombre = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32).rotateX(-PI / 2).translate(0, 0.004, 0), new THREE.ShadowMaterial({ color: 0x080d12, opacity: 0.62, fog: false }));
  ombre.receiveShadow = true; ombre.renderOrder = -0.5; groupe.add(ombre); jetables.push(ombre.geometry, ombre.material);

  // le camp : foyer, tronc pour s'asseoir, tente, bannière du Guet, touffes d'herbe et fougères
  const camp = new Pate();
  /** Ajoute une chose du décor : posée en (x, z), tournée, à l'échelle s. */
  const pose3 = (nom, x, z, tour, s, v = 0) => {
    const m = new Pate(), a = camp.nb; MODELES[nom].fab(m, C, v, rng);
    const co = cos(tour) * s, si = sin(tour) * s;
    for (let i = 0; i < m.nb; i++) { const [X, Y, Z] = m.p.slice(i * 3, i * 3 + 3), [nx, ny, nz] = m.n.slice(i * 3, i * 3 + 3); camp.sommet(x + X * co + Z * si, Y * s, z - X * si + Z * co, (nx * co + nz * si) / s, ny, (-nx * si + nz * co) / s, m.c.slice(i * 3, i * 3 + 3), 0, 0, 0, m.u[i * 3 + 2]); }
    for (const i of m.i) camp.i.push(a + i);
  };
  pose3('feu_camp', FEU[0], FEU[2], 0.3, 0.8); pose3('tronc_mort', -2.55, -2.2, 0.75, 0.62); pose3('tente', 2.35, -4.1, -0.55, 0.95, 1);
  for (let i = 0; i < 260; i++) {
    const a = rng.range(0, PI * 2), r = 1.35 + 4.4 * rng.next() ** 0.7, x = cos(a) * r * 1.25, z = sin(a) * r * 0.9 - 0.7;
    if ((x - FEU[0]) ** 2 + (z - FEU[2]) ** 2 < 0.75 || z > 2.2) continue;
    const vert = mel(teinte(0x35603c), teinte(0x86a04a), rng.next()), h0 = rng.range(0.07, 0.2);
    for (let k = 0; k < 6; k++) { const b = rng.range(0, PI * 2), h = h0 * rng.range(0.6, 1.3), l = 0.008 + 0.006 * rng.next(), px = x + cos(b) * 0.05, pz = z + sin(b) * 0.05, q = h * 0.55; const c = fois(vert, 0.5), n = camp.nb; for (const s of [-1, 1]) camp.sommet(px + s * l, 0, pz, cos(b) * 0.3, 0.9, sin(b) * 0.3, c); camp.sommet(px + cos(b) * q, h, pz + sin(b) * q, cos(b) * 0.3, 0.9, sin(b) * 0.3, vert); camp.tri(n, n + 1, n + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(camp.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(camp.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(camp.c, 3)); g.setAttribute('aNature', new THREE.Float32BufferAttribute(camp.u.filter((_, i) => i % 3 === 2), 1)); g.setIndex(camp.i);
  maille(g, matiere({ vertexColors: true, side: THREE.DoubleSide, vertexShader: `attribute float aNature; varying vec3 vC; ${SOIR}
      void main() { vec3 n = normalize(normal); vC = brumeSoir(aNature > 4.5 && aNature < 5.5 ? color * 1.3 : soir(color, position, n), position); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0);\n#include <colorspace_fragment>\n}' }), 0);

  // flammes et halo du jeu ; braises qui montent, lucioles et ronds de lumière flous
  const feux = creerFeux(2); feux.ajouter('feu', FEU[0], 0.1, FEU[2], 0.62); groupe.add(...feux.meshes);
  const lueurs = creeLueurs(rng); jetables.push(lueurs.geometry, lueurs.material); groupe.add(lueurs);
  return { groupe, feux, lueurs, uSoir, dispose() { feux.dispose(); for (const j of jetables) j.dispose(); } };
}

/** Un seul dessin pour tous les points de lumière. aP : place et taille ; aC : couleur et sorte (0 : rond flou, loin ; 1 : braise qui monte ; 2 : luciole). */
function creeLueurs(rng) {
  const P = [], K = [], met = (x, y, z, t, c, f, sorte) => { P.push(x, y, z, t); K.push(c[0] * f, c[1] * f, c[2] * f, sorte); };
  const chaud = [1.0, 0.55, 0.2], or = [1.0, 0.82, 0.42], frais = [0.42, 0.85, 0.72], lune = [0.75, 0.95, 0.85];
  for (let i = 0; i < 20; i++) { const x = rng.range(-5.5, 5.5), pres = i % 3; met(x, rng.range(0.9, 4.4), rng.range(-8, -5.5), rng.range(0.1, 0.3), x < -1.2 && pres ? chaud : pres === 1 ? lune : frais, rng.range(0.035, 0.13), 0); }
  for (let i = 0; i < 22; i++) met(FEU[0] + rng.range(-0.25, 0.25), 0.3, FEU[2] + rng.range(-0.25, 0.25), rng.range(0.012, 0.024), mel(chaud, or, rng.next()), 1, 1);
  for (let i = 0; i < 9; i++) met(rng.range(-2.6, 2.6), rng.range(0.3, 1.9), rng.range(-4, -1.6), rng.range(0.022, 0.036), mel(or, frais, 0.35 * rng.next()), 0.9, 2);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(K), 4)); g.instanceCount = P.length / 4;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uGerbe: { value: 0 } },
    vertexShader: `attribute vec4 aP, aC; uniform float uTime, uGerbe; varying vec2 vU; varying vec3 vC; varying float vS;
      void main() {
        float s = aP.x * 17.0 + aP.w * 900.0 + aP.z * 5.0; vec3 w = aP.xyz; vU = position.xy; vS = aC.a; vC = aC.rgb; float t = aP.w;
        if (aC.a < 0.5) { vC *= 0.72 + 0.28 * sin(uTime * 0.7 + s); w.x += 0.05 * sin(uTime * 0.3 + s); }
        else if (aC.a < 1.5) {                      // braise : elle monte en serpentant puis s'eteint
          float v = fract(uTime * (0.16 + 0.1 * fract(s)) + fract(s * 1.7)); w += vec3(sin(v * 7.0 + s) * 0.14 + v * 0.35, v * (1.6 + fract(s * 3.1)), cos(v * 6.0 + s) * 0.12); vC *= (1.0 - v) * smoothstep(0.0, 0.08, v) * (0.75 + 0.25 * sin(uTime * 21.0 + s)) * (1.0 + uGerbe); t *= 1.0 - 0.5 * v;
        } else { w += vec3(sin(uTime * 0.31 + s) * 0.5, sin(uTime * 0.53 + s * 2.0) * 0.22, cos(uTime * 0.27 + s) * 0.3); vC *= pow(0.5 + 0.5 * sin(uTime * 1.1 + s * 3.0), 3.0); t *= 1.7; }
        vec4 p = viewMatrix * vec4(w, 1.0); p.xy += position.xy * t; gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vS;
      void main() { float d = length(vU); if (d > 1.0) discard;
        float a = vS < 0.5 ? smoothstep(1.0, 0.84, d) * (0.74 + 0.26 * smoothstep(0.5, 0.95, d)) : exp(-d * d * 5.0) + 0.9 * smoothstep(0.32, 0.12, d);
        gl_FragColor = vec4(vC * a, 1.0); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6.6; o.name = 'lueurs';
  return o;
}

// ───────────────────────── Le personnage vivant, sans partie en cours ─────────────────────────

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _qa = new THREE.Quaternion();
/** Un humain qui respire, cligne des yeux et suit du regard. Sert en attendant hero.vitrine (même forme). */
export function acteurSimple({ perso, equipement }) {
  const corps = createHumain({ perso, equipement }), os = [], cape = [];
  let posture = '', t = 0, cligne = 0, prochain = 1.6, tx = 0, ty = 0, ox = 0, oy = 0, vif = 0;
  /** Retient la pose de départ d'un os et les axes du personnage vus de son parent. */
  const retient = (nom) => { const o = corps.os[nom]; _q.identity(); for (let p = o.parent; p && p.isBone; p = p.parent) _q.premultiply(p.quaternion); _q.invert(); const a = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(_q); return { o, q: o.quaternion.clone(), x: a(1, 0, 0), y: a(0, 1, 0), z: a(0, 0, 1) }; };
  function installe(nom) { posture = nom; pose(corps, nom); os.length = cape.length = 0; for (const n of ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r']) os.push(retient(n)); for (let i = 0; i < 3; i++) for (let j = 1; j < 5; j++) cape.push(retient(`cape${i}${j}`)); }
  /** Tourne un os : penche (vers l'avant), tourne (vers sa gauche), roule (vers sa droite), en radians. */
  const bouge = (b, penche, tourne, roule) => { b.o.quaternion.copy(b.q); if (roule) b.o.quaternion.premultiply(_p.setFromAxisAngle(b.z, roule)); if (penche) b.o.quaternion.premultiply(_p.setFromAxisAngle(b.x, penche)); if (tourne) b.o.quaternion.premultiply(_p.setFromAxisAngle(b.y, tourne)); };
  installe('repos');
  return {
    group: corps.group, corps,
    habille(o) { corps.habille(o); installe(posture); },
    /** Une petite fierté : il se redresse et sourit (nouvelle pièce d'équipement). */
    fier() { vif = 1; },
    vitrine(dt, vue) {
      if (vue.pose !== posture) installe(vue.pose);
      t += dt; vif = max(0, vif - dt / 1.5);
      const f = sin(PI * min(1, (1 - vif) * 2.2)) * (vif > 0 ? 1 : 0), souffle = sin(t * 1.55) + 0.22 * sin(t * 3.1 + 0.6), balance = sin(t * 0.47) + 0.4 * sin(t * 0.83 + 1.3);
      // la tête suit doucement, les yeux d'abord
      const k = 1 - exp(-dt * 3.2), kO = 1 - exp(-dt * 13), hx = borne(vue.x * 0.72, -0.62, 0.62), hy = borne(vue.y * 0.7, -0.35, 0.3);
      tx += (hx - tx) * k; ty += (hy - ty) * k; ox += (borne(vue.x - tx, -0.42, 0.42) - ox) * kO; oy += (borne(vue.y - ty, -0.3, 0.3) - oy) * kO;
      const [s1, s2, s3, cou, tete, cl, cr, bl, br, al, ar] = os;
      bouge(s1, 0.006 * souffle, 0.02 * balance + tx * 0.06, 0.012 * balance); bouge(s2, -0.010 * souffle - 0.03 * f, tx * 0.08, -0.008 * balance); bouge(s3, -0.016 * souffle - 0.05 * f, tx * 0.08, -0.010 * balance);
      bouge(cou, 0.014 * souffle + 0.03 * f - ty * 0.35, tx * 0.36, 0.006 * balance); bouge(tete, 0.006 * souffle - 0.02 * f - ty * 0.65, tx * 0.42, 0.05 * tx + 0.01 * balance);
      bouge(cl, 0, 0, 0.018 * souffle + 0.05 * f); bouge(cr, 0, 0, -0.018 * souffle - 0.05 * f); bouge(bl, 0, 0, 0.012 * souffle + 0.03 * f); bouge(br, 0, 0, -0.012 * souffle - 0.03 * f); bouge(al, 0.012 * balance, 0, 0); bouge(ar, -0.012 * balance, 0, 0);
      for (let i = 0; i < 12; i++) { const j = i % 4; bouge(cape[i], j ? (0.01 + 0.012 * j) * (1 + sin(t * 1.3 - j * 0.9 + (i >> 2) * 0.7)) : 0, 0, 0.012 * j * sin(t * 0.9 + (i >> 2) - j)); }
      if ((prochain -= dt) < 0) { cligne = 1; prochain = Math.random() < 0.18 ? 0.28 : 2.2 + 3.6 * Math.random(); }
      cligne = max(0, cligne - dt / 0.17);
      corps.exprime('content', 0.22 + 0.7 * min(1, vif * 1.6)); corps.exprime('cligne', cligne > 0 ? sin(PI * cligne) : 0); corps.regarde(ox, oy);
    },
    dispose() { corps.dispose(); },
  };
}

// ───────────────────────── Le studio ─────────────────────────

/** @param {object} stage ce que rend createStage() */
export function createStudio(stage, { acteur: fabrique = acteurSimple } = {}) {
  const { renderer } = stage, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.3, 40), lumiere = creeLumiere(), air = new Float32Array(AIR.length), oeil = new THREE.Vector3(), taille = new THREE.Vector2();
  scene.background = new THREE.Color(0x10201f); lampes(scene);
  let dtFeu = 0, plateau = null, garde = null, pret = null, acteur = null, porte = '', ouvert = false, nom = 'corps';
  const socle = new THREE.Group(), vue = { pose: 'repos', x: 0, y: 0 }; scene.add(socle);
  // hauteurs du personnage, en mètres : le dessus de ce qu'il porte, ses yeux
  let sommet = 1.85, yeux = 1.68;
  // cadrage : ce qu'on veut et ce qu'on voit (haut : mètres visibles)
  let veut = CADRES.corps.haut, haut = veut, tour = CADRES.corps.tour, tourVu = tour, elan = 0, doigt = 0, zone = null, recadre = true, temps = 0, gerbe = 0, pouls = 0;
  const place = { x: 0, y: 0, w: 1, h: 1 };

  /** Bâtit le décor et fait préparer ses matières et celles du personnage par la carte graphique, sans bloquer. `garde` les retient : rouvrir le studio ne recompile rien. */
  function prepare() {
    if (pret) return pret;
    plateau = creePlateau(); scene.add(plateau.groupe);
    garde = createHumain({ perso: {} }); eclaire(garde.group, lumiere); scene.add(garde.group);
    const ombres = renderer.shadowMap.enabled; renderer.shadowMap.enabled = true;
    renderer.compile(scene, camera); pret = programmesPrets(renderer).catch(() => {}); renderer.shadowMap.enabled = ombres; scene.remove(garde.group); garde.mesh.geometry.dispose();
    return pret;
  }
  /** Mesure ce qui dépasse : chapeau, cimier, haut du bâton. */
  function mesure() {
    const c = acteur.corps, G = c?.mesh?.geometry; if (!G) return;
    const P = G.attributes.position, S = G.attributes.skinIndex, arme = c.skeleton.bones.indexOf(c.os.arme), garde = c.skeleton.bones.indexOf(c.os.bouclier); let h = 0;
    for (let i = 0; i < P.count; i++) if (P.getY(i) > h) { const b = S.getX(i); if (b !== arme && b !== garde) h = P.getY(i); }
    sommet = h; yeux = c.M.yeux;
    if (c.arme?.pointe) { c.group.updateWorldMatrix(true, true); sommet = max(sommet, _v.fromArray(c.arme.pointe).applyMatrix4(c.os[c.arme.os].matrixWorld).y); }
  }
  /** Ce qui est porté, en un texte : sert à savoir si l'équipement a changé. */
  const liste = (e) => Object.entries(e || {}).map(([k, o]) => (o ? `${k}:${o.base}${o.rarete}` : '')).sort().join();
  const rare = (e, avant) => { let r = null; for (const [k, o] of Object.entries(e || {})) if (o && !avant.includes(`${k}:${o.base}${o.rarete}`) && Object.keys(RARETES).indexOf(o.rarete) > Object.keys(RARETES).indexOf(r ?? 'commun')) r = o.rarete; return r; };

  const studio = {
    scene, camera,
    get ouvert() { return ouvert; },
    /** À appeler pendant un chargement, après chargeHumains() : la première ouverture est alors immédiate. Rend une promesse (l'attendre n'est pas obligatoire). */
    prepare,
    ouvre({ perso, equipement = null }) {
      prepare(); studio.ferme();
      acteur = fabrique({ perso, equipement }); porte = liste(equipement); eclaire(acteur.group, lumiere); socle.add(acteur.group); acteur.group.position.set(0, 0, 0);
      ouvert = true; recadre = true; elan = doigt = 0; nom = 'corps'; veut = CADRES.corps.haut; haut = veut * 1.16; tour = CADRES.corps.tour; tourVu = tour - 0.5; vue.x = vue.y = 0;
      acteur.vitrine(0, vue); mesure();
    },
    change({ perso, equipement = null }) {
      if (!acteur) { studio.ouvre({ perso, equipement }); return; }
      const neuf = liste(equipement), avant = porte;
      acteur.habille({ perso, equipement }); eclaire(acteur.group, lumiere); acteur.vitrine(0, vue); mesure();
      if (neuf !== avant) {                       // une pièce de plus : il se redresse, le feu crépite, un éclat de la couleur de la rareté
        porte = neuf; const r = rare(equipement, avant); gerbe = 1; pouls = r ? 1 : 0.45; lumiere.uEclat3.value.set(RARETES[r]?.couleur || '#ffd9a0'); eclat.copy(lumiere.uEclat3.value); acteur.fier?.();
      }
    },
    cadre(quoi) {
      nom = quoi; const C = CADRES[quoi === 'dos' ? 'corps' : quoi] || CADRES.corps; veut = C.haut; elan = 0;
      const but = quoi === 'dos' ? PI - 0.35 : C.tour; tour = but + Math.round((tour - but) / (2 * PI)) * 2 * PI;   // par le plus court
    },
    tourne(dx) { doigt += dx * PAR_PIXEL; },
    zoom(f) { veut = borne(veut / f, ...ZOOM); },
    zone(z) { zone = z; },
    /** Avance de dt secondes. Fait aussi avancer l'heure commune (shared.uTime) : ne pas le faire ailleurs pendant que le studio est ouvert. */
    update(dt) {
      if (!ouvert) return;
      temps += dt; shared.uTime.value += dt;
      // le doigt, puis l'élan
      if (doigt) { tour += doigt; elan += (borne(doigt / max(dt, 0.004), -9, 9) - elan) * 0.45; doigt = 0; } else { tour += elan * dt; elan *= exp(-dt * 6.5); }
      tourVu += (tour - tourVu) * (1 - exp(-dt * 16)); haut += (veut - haut) * (1 - exp(-dt * 6.5)); socle.rotation.y = tourVu;
      const vif = 0.9 + 0.07 * sin(temps * 9.1) + 0.05 * sin(temps * 15.3 + 1) + 0.04 * sin(temps * 4.3); gerbe = max(0, gerbe - dt / 1.2); pouls = max(0, pouls - dt / 0.8);
      plateau.uSoir.uFeu.value = vif * (1 + 0.5 * gerbe); plateau.lueurs.material.uniforms.uGerbe.value = 2.2 * gerbe; lumiere.uEclat3.value.copy(eclat).multiplyScalar(pouls * pouls * 0.55);
      dtFeu += dt; placeCamera(dt); vise(lumiere, camera, FEU[0], 0.75, FEU[2], (3.0 + 0.6 * gerbe) * vif, LUNE, 0.85);
      // il regarde le joueur quand il le peut, et de temps en temps ailleurs
      const a = Math.atan2(sin(-tourVu), cos(-tourVu)), ailleurs = sin(temps * 0.37) * sin(temps * 0.23 + 1), distrait = doux(0.62, 0.8, abs(ailleurs)) * Math.sign(ailleurs);
      vue.x = abs(a) < 1.5 ? a + distrait * 0.4 : 0.25 * distrait; vue.y = abs(a) < 1.5 ? Math.atan2(camera.position.y - yeux, camera.position.z) - abs(distrait) * 0.05 : 0;
      acteur.vitrine(dt, vue);
    },
    /** Dessine l'image du studio (à la place de stage.render). */
    rend() {
      if (!ouvert) return;
      const ombres = renderer.shadowMap.enabled, expo = renderer.toneMappingExposure; air.set(AIR); oeil.copy(shared.uEye.value);   // l'air et l'œil sont communs au jeu : on les emprunte, le temps d'une image
      plateau.feux.update(dtFeu, FEU[0], FEU[2]); dtFeu = 0; shared.uEye.value.copy(camera.position); renderer.shadowMap.enabled = true; renderer.toneMappingExposure = 1.0; renderer.info.reset();
      renderer.render(scene, camera);
      renderer.shadowMap.enabled = ombres; renderer.toneMappingExposure = expo; AIR.set(air); shared.uEye.value.copy(oeil);
    },
    ferme() { ouvert = false; if (acteur) { socle.remove(acteur.group); acteur.dispose(); acteur = null; } },
    dispose() { studio.ferme(); garde?.dispose(); plateau?.dispose(); plateau = garde = pret = null; },
  };
  const eclat = new THREE.Color(0, 0, 0);

  const { corps: A, buste: B, visage: F } = CADRES;
  /** Valeur entre les trois cadrages, selon ce qu'on voit : de près le visage, puis le buste, puis tout le corps. */
  const entre = (f, b, a) => (haut < B.haut ? f + (b - f) * doux(F.haut * 0.8, B.haut, haut) : b + (a - b) * doux(B.haut * 0.92, A.haut, haut));
  function placeCamera(dt) {
    renderer.getSize(taille); const W = taille.x || 1, H = taille.y || 1, z = zone && zone.w > 8 && zone.h > 8 ? zone : null, k = recadre ? 1 : 1 - exp(-dt * 9);
    const zx = z ? z.x : 0, zy = z ? z.y : 0, zw = z ? z.w : W, zh = z ? z.h : H; place.x += (zx - place.x) * k; place.y += (zy - place.y) * k; place.w += (zw - place.w) * k; place.h += (zh - place.h) * k; if (z || temps > 0.5) recadre = false;
    const grand = (sommet + 0.3) / A.haut, h = haut * entre(1, 1, grand), large = haut * entre(F.large / F.haut, B.large / B.haut, A.large / A.haut);
    const metres = max(h / place.h, large / place.w), loin = entre(F.loin, B.loin, A.loin), y = entre(yeux - 0.03, yeux - 0.24, (sommet - 0.06) / 2), dessus = entre(F.dessus, B.dessus, A.dessus);
    camera.fov = 2 * Math.atan((metres * H) / 2 / loin) * 180 / PI; camera.aspect = W / H;
    camera.position.set(0, y + dessus, loin); camera.lookAt(0, y, 0);
    camera.setViewOffset(W, H, W / 2 - (place.x + place.w / 2), H / 2 - (place.y + place.h / 2), W, H); camera.updateMatrixWorld();
    // le trait noir garde la même finesse à l'écran, du visage au corps entier
    const trait = acteur.corps?.contour?.material.userData.width; if (trait) trait.value = (metres * 1.4) / borne(loin / 8, 0.6, 2.2);
  }
  return studio;
}
