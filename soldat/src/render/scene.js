// La scène : moteur de rendu, lumière de fin d'après-midi, brume, ciel, ombres et qualité.
import * as THREE from 'three';
import { shared } from './materials.js';

/** Réglages par qualité. La forêt lit les mêmes chiffres. */
export const QUALITES = {
  belle: {
    pixels: 2,            // densité de pixels maximale
    ombres: true,
    vue: 62,              // au-delà la brume cache tout (mètres)
    sousBois: 24,         // distance où poussent herbes et fougères
    densite: 1,
    rayons: true,         // rais de lumière
    lucioles: 130,
  },
  economie: {
    pixels: 1.25,
    ombres: false,
    vue: 48,
    sousBois: 16,
    densite: 0.6,
    rayons: false,
    lucioles: 45,
  },
};

/** Direction VERS le soleil (doré, assez bas, de côté au départ). */
export const SOLEIL = new THREE.Vector3(0.74, 0.86, 0.3).normalize();
/** Couleur de la brume, identique au fond. */
export const BRUME = 0x78aaa0;
/** Calque dessiné seulement dans la carte d'ombres (silhouettes simplifiées des arbres). */
export const CALQUE_OMBRE = 1;

/** La zone d'ombres est décalée d'autant de mètres vers là où on regarde. */
export const AVANCE_OMBRE = 5;
const COTE_OMBRE = 16;    // demi-taille de la zone d'ombres, en mètres
const TAILLE_OMBRE = 1024;

const f3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;

/** Couleur de la brume selon la direction du regard (fondu doré vers le soleil). Sert aussi au ciel. */
export const BRUME_GLSL = /* glsl */`
  vec3 teinteBrume(vec3 base, vec3 dir) {
    float s = max(dot(dir, ${f3(SOLEIL)}), 0.0);
    float plat = max(dot(normalize(dir.xz + 1e-4), normalize(${f3(SOLEIL)}.xz)), 0.0);
    vec3 c = mix(base, vec3(0.93, 0.83, 0.56), 0.5 * plat * plat * plat + 0.35 * s * s * s * s);
    c = mix(c, vec3(0.80, 0.88, 0.72), 0.55 * smoothstep(0.12, 0.8, dir.y));
    return mix(c, c * vec3(0.72, 0.80, 0.82), smoothstep(0.02, -0.5, dir.y));
  }`;

let patched = false;
/** Remplace la brume et le rendu des couleurs de three.js par les nôtres, pour TOUTES les matières. */
function patchShaders() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `
#ifdef USE_FOG
  varying vec3 vFogPos;
#endif`;
  // position par rapport à l'œil, dans les axes du monde
  C.fog_vertex = `
#ifdef USE_FOG
  vFogPos = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;
  C.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying vec3 vFogPos;
  #define vFogDepth length(vFogPos)
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${BRUME_GLSL}
  // part de brume (0 à 1) : distance + nappe au ras du sol + bord du monde
  float partBrume(vec3 rel) {
    float d = length(rel);
    #ifdef FOG_EXP2
      float k = d * fogDensity;
    #else
      float k = 1.65 * d / fogFar;
    #endif
    float f = 1.0 - exp(-k * k * sqrt(k));
    vec3 w = cameraPosition + rel;
    f += (1.0 - f) * 0.34 * exp(-max(w.y + 0.4, 0.0) * 0.55) * smoothstep(9.0, 34.0, d);
    return max(f, smoothstep(62.0, 90.0, length(w.xz)) * smoothstep(4.0, 26.0, d));
  }
#endif`;
  C.fog_fragment = `
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, teinteBrume(fogColor, vFogPos / max(vFogDepth, 0.001)), partBrume(vFogPos));
#endif`;
  // courbe douce (proche d'ACES) qui garde des couleurs franches ; ombres un peu bleutées, lumières un peu chaudes
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 courbeFilm(vec3 x) { return clamp((x * (2.3 * x + 0.10)) / (x * (2.2 * x + 0.62) + 0.13), 0.0, 1.0); }
vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float l = max(dot(color, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float lc = courbeFilm(vec3(l)).x;
  vec3 c = mix(color * (lc / l), courbeFilm(color), 0.7);
  c += vec3(-0.004, 0.003, 0.008) * (1.0 - lc);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.02);
  return clamp(c * mix(vec3(1.0), vec3(1.03, 1.0, 0.95), lc), 0.0, 1.0);
}`);
  // ombres : 4 lectures au lieu de 17 (bord net et lisse, façon dessin), fondu au bord de la zone
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
    /#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/, `
#if defined( SHADOWMAP_TYPE_PCF )
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      vec2 uv = shadowCoord.xy * shadowMapSize - 0.5;
      vec2 f = fract( uv );
      uv = ( floor( uv ) + 0.5 ) * texelSize;
      float z = shadowCoord.z;
      shadow = mix(
        mix( texture2DCompare( shadowMap, uv, z ), texture2DCompare( shadowMap, uv + vec2( texelSize.x, 0.0 ), z ), f.x ),
        mix( texture2DCompare( shadowMap, uv + vec2( 0.0, texelSize.y ), z ), texture2DCompare( shadowMap, uv + texelSize, z ), f.x ),
        f.y );
      vec2 bord = abs( shadowCoord.xy * 2.0 - 1.0 );
      shadow = mix( shadow, 1.0, smoothstep( 0.86, 1.0, max( bord.x, bord.y ) ) );
    #elif defined( SHADOWMAP_TYPE_PCF_SOFT )`);
  // matières « dessin animé » : ombre propre et ombre portée ont la même teinte, et le passage de l'une
  // à l'autre est calculé (sinon la carte d'ombres fait des dents de scie sur les corps ronds)
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*\)) : 1\.0;\s*#endif/, `
    #ifdef TOON
      directLight.color *= eclairer( receiveShadow ? $1 : 1.0, geometryNormal, directLight.direction );
    #else
      directLight.color *= receiveShadow ? $1 : 1.0;
    #endif
    #endif`);
  C.lights_toon_pars_fragment += `
    vec3 eclairer( float jour, vec3 n, vec3 l ) {
      float r = getGradientIrradiance( n, l ).x;
      return mix( ${OMBRE_GLSL} / r, vec3( 1.0 ), min( jour, smoothstep( -0.05, 0.24, dot( n, l ) ) ) );
    }`;
}

/** Lumière restante à l'ombre (part du soleil, bleutée). */
export const OMBRE_GLSL = 'vec3(0.075, 0.115, 0.135)';

/** Silhouettes de troncs et de feuillages dans la brume, peintes une fois, pour l'horizon. */
function toileHorizon() {
  const w = 1024, h = 128, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  let a = 9;
  const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const wrap = (x, r, f) => { f(x); if (x < r) f(x + w); if (x > w - r) f(x - w); };
  for (let layer = 0; layer < 3; layer++) {
    const v = [46, 84, 130][layer];
    g.fillStyle = `rgb(${v},${v},${v})`;
    for (let i = 0; i < [60, 44, 26][layer]; i++) {
      const x = rnd() * w, l = (1.6 + layer * 1.3) * (0.6 + rnd()), lean = (rnd() - 0.5) * 8;
      wrap(x, 40, (X) => {
        g.beginPath(); g.moveTo(X - l, h); g.lineTo(X + l, h); g.lineTo(X + lean + l * 0.5, 0); g.lineTo(X + lean - l * 0.5, 0); g.fill();
      });
    }
    for (let i = 0; i < 90; i++) {
      const x = rnd() * w, y = h * (0.05 + 0.33 * rnd() - layer * 0.05), r = 9 + rnd() * 15;
      wrap(x, 40, (X) => { g.beginPath(); g.ellipse(X, y, r * 1.3, r * 0.8, 0, 0, 7); g.fill(); });
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  return t;
}

function creerCiel() {
  const toile = toileHorizon();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uBase: { value: new THREE.Color() }, uToile: { value: toile } },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uBase; uniform sampler2D uToile;
      ${BRUME_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = teinteBrume(uBase, d);
        float t = texture2D(uToile, vec2(atan(d.z, d.x) / 6.28318 * 3.0, clamp((d.y + 0.08) / 0.62, 0.0, 1.0)), -8.0).r;
        t *= smoothstep(-0.09, 0.14, d.y) * smoothstep(0.62, 0.25, d.y);
        c = mix(c, c * vec3(0.50, 0.66, 0.66), t * 0.8);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m);
  dome.name = 'ciel';
  dome.frustumCulled = false;
  dome.renderOrder = 9; // en dernier : seulement là où rien d'autre n'est dessiné
  dome.userData.toile = toile;
  return dome;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{quality?: 'belle'|'economie', renderer?: object}} [o] renderer : options en plus pour WebGLRenderer
 */
export function createStage(canvas, { quality = 'belle', renderer: options = {} } = {}) {
  patchShaders();
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance', ...options,
  });
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false; // render() remet à zéro : les chiffres comptent aussi les ombres

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BRUME);
  scene.fog = new THREE.FogExp2(BRUME, 0.027);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 140);
  camera.position.set(0, 4, -8);

  // ciel bleu-vert au-dessus, sol moussu dessous
  const hemi = new THREE.HemisphereLight(0xb2dfe2, 0x55694a, 2.2);
  const sun = new THREE.DirectionalLight(0xffd092, 4.0);
  sun.shadow.mapSize.set(TAILLE_OMBRE, TAILLE_OMBRE);
  Object.assign(sun.shadow.camera, { left: -COTE_OMBRE, right: COTE_OMBRE, top: COTE_OMBRE, bottom: -COTE_OMBRE, near: 1, far: 70 });
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);

  const ciel = creerCiel();
  scene.background.getRGB(ciel.material.uniforms.uBase.value, THREE.SRGBColorSpace);
  scene.add(ciel);

  // les silhouettes d'ombre ne sont visibles que pendant le dessin de la carte d'ombres
  const majOmbre = sun.shadow.updateMatrices;
  sun.shadow.updateMatrices = function updateMatrices(light) {
    camera.layers.enable(CALQUE_OMBRE);
    majOmbre.call(this, light);
  };
  scene.onAfterRender = () => camera.layers.disable(CALQUE_OMBRE);

  const stage = { renderer, scene, camera, sun, hemi, quality };
  let scale = 1, w = 0, h = 0;

  function applySize() {
    const q = QUALITES[stage.quality];
    const ratio = Math.min(globalThis.devicePixelRatio || 1, q.pixels) * scale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
  }

  /** À appeler quand l'écran change de taille ou de sens. */
  stage.resize = () => {
    w = canvas.clientWidth || innerWidth || 1;      // un cadre encore caché mesure 0 : jamais de division par 0
    h = canvas.clientHeight || innerHeight || 1;
    camera.aspect = w / h;
    camera.fov = w >= h ? 48 : 62; // champ par défaut, la caméra du jeu peut le changer ensuite
    camera.updateProjectionMatrix();
    applySize();
  };

  /** Réduit la densité de pixels (1 = normale) quand le téléphone peine. */
  stage.setPixelRatioScale = (k) => {
    const s = THREE.MathUtils.clamp(k, 0.4, 1);
    if (s !== scale) { scale = s; applySize(); }
  };

  stage.setQuality = (q) => {
    stage.quality = QUALITES[q] ? q : 'belle';
    const Q = QUALITES[stage.quality];
    renderer.shadowMap.enabled = Q.ombres;
    sun.castShadow = Q.ombres;
    scene.fog.density = 1.78 / Q.vue;
    if (w) applySize();
  };

  // repère du soleil, pour déplacer les ombres par pas d'un pixel (sinon elles tremblent)
  const axeX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SOLEIL).normalize();
  const axeY = new THREE.Vector3().crossVectors(SOLEIL, axeX);
  const c = new THREE.Vector3(), dir = new THREE.Vector3();
  const pas = (COTE_OMBRE * 2) / TAILLE_OMBRE;

  /** Le soleil et ses ombres suivent le soldat (zone un peu décalée vers là où on regarde). */
  stage.follow = (x, y, z) => {
    camera.getWorldDirection(dir);
    const l = Math.hypot(dir.x, dir.z) || 1;
    c.set(x + (dir.x / l) * AVANCE_OMBRE, y, z + (dir.z / l) * AVANCE_OMBRE);
    const u = Math.round(c.dot(axeX) / pas) * pas, v = Math.round(c.dot(axeY) / pas) * pas, p = c.dot(SOLEIL);
    sun.target.position.set(0, 0, 0).addScaledVector(axeX, u).addScaledVector(axeY, v).addScaledVector(SOLEIL, p);
    sun.position.copy(sun.target.position).addScaledVector(SOLEIL, 36);
    sun.target.updateMatrixWorld();
  };

  stage.render = () => {
    camera.updateMatrixWorld();
    shared.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    renderer.info.reset();
    renderer.render(scene, camera);
  };

  stage.dispose = () => {
    ciel.geometry.dispose(); ciel.material.dispose(); ciel.userData.toile.dispose();
    sun.dispose(); renderer.dispose();
  };

  stage.setQuality(quality);
  stage.resize();
  stage.follow(0, 0, 0);
  return stage;
}
