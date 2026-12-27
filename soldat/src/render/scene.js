// La scène : moteur de rendu, lumière, brume, ciel, ombres et qualité. Chaque monde a son ambiance (decor/themes.js).
import * as THREE from 'three';
import { shared } from './materials.js';
import { THEMES } from './decor/themes.js';
import { peindreHorizon } from './decor/horizon.js';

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
    nappes: 18,           // voiles de brume au bord de la Blême (transparents : chers)
  },
  economie: {
    pixels: 1.25,
    ombres: false,
    vue: 48,
    sousBois: 16,
    densite: 0.6,
    rayons: false,
    lucioles: 45,
    nappes: 7,
  },
};

/** Direction VERS le soleil. Elle change avec le monde : lire ce vecteur au moment de s'en servir. */
export const SOLEIL = new THREE.Vector3(...THEMES.foret.soleil).normalize();
/** Calque dessiné seulement dans la carte d'ombres (silhouettes simplifiées des arbres). */
export const CALQUE_OMBRE = 1;

/** La zone d'ombres est décalée d'autant de mètres vers là où on regarde. */
export const AVANCE_OMBRE = 5;
const COTE_OMBRE = 16;    // demi-taille de la zone d'ombres, en mètres
const TAILLE_OMBRE = 1024;

/**
 * L'air du monde, partagé par TOUTES les matières (un seul tableau, envoyé tel quel à la carte graphique).
 * Chaque ligne : quatre nombres.
 */
export const AIR = new Float32Array(4 * 16);
const L = { soleil: 0, versSoleil: 1, versHaut: 2, versBas: 3, nappe: 4, bord: 5, veille: 6, veilleCouleur: 7, bleme: 8, feux: 9, teinte: 15 };
export const NB_FEUX = 3;
AIR.set([0, 0, 1, 0], 4 * L.veille); AIR.set([1, 1, 1, 0], 4 * L.teinte);

/** La toile de l'horizon du monde affiché (le ciel et les reflets de l'eau lisent la même). */
export const HORIZON = { value: null };

/** Rayon où l'on peut marcher : au-delà, la brume se referme. */
export function bordDuMonde(rayon) { AIR[4 * L.bord] = rayon + 6; AIR[4 * L.bord + 1] = rayon + 34; }

/** Allume la lumière n° i (0 à 2) : tout ce qui est à moins de `rayon` m est éclairé, personnages compris. force 0 = éteinte. */
export function poserFeu(i, x, y, z, rayon, c, force) {
  const k = 4 * (L.feux + i * 2);
  AIR[k] = x; AIR[k + 1] = y; AIR[k + 2] = z; AIR[k + 3] = rayon;
  AIR[k + 4] = c[0]; AIR[k + 5] = c[1]; AIR[k + 6] = c[2]; AIR[k + 7] = force;
}
/** La Veilleuse vue à travers la brume : une lueur dans sa direction. bleme : brume blanche à son pied (0 à 1). */
export function poserVeille(x, y, z, c, force, rayon, bleme) {
  AIR[4 * L.veille + 2] = y;
  const k = 4 * L.veilleCouleur, b = 4 * L.bleme;
  AIR[k] = c[0]; AIR[k + 1] = c[1]; AIR[k + 2] = c[2]; AIR[k + 3] = force;
  AIR[b] = x; AIR[b + 1] = z; AIR[b + 2] = rayon; AIR[b + 3] = bleme;
}

/** L'œil est monté de tant de mètres plus loin que d'habitude (vues hautes) : la brume, les contours et les finesses comptent à partir de là, sinon le héros lui-même s'y noie. */
export function poserRecul(m) { AIR[4 * L.versBas + 3] = shared.uRecul.value = m; }

/** Vague de lumière au ras de tout, à `rayon` m de la Veilleuse. force 0 = aucune. */
export function poserVague(rayon, force) { AIR[4 * L.veille + 3] = rayon; AIR[4 * L.teinte + 3] = force; }

// ───────────────────────── La Blême qui ferme une zone (bleme.js la fait vivre) ─────────────────────────

const COTE_BLEME = 111, MAILLE_BLEME = 2, COTE_NUEE = 128;         // la grille de core/brume.js ; les points du relief
/** Une seule image pour toutes les matières, même celles qui recopient leurs réglages (three.js la dédoublerait). */
const commune = (donnees, cote, sorte) => { const t = new THREE.DataTexture(donnees, cote, cote, THREE.RGFormat, sorte); t.magFilter = t.minFilter = THREE.LinearFilter; t.clone = () => t; t.needsUpdate = true; return t; };
/**
 * Ce que lisent toutes les matières du décor.
 *   uBlemeD : à quelle distance du bord est chaque point du sol (mètres ; négative : ouvert). Rouge avant, vert après : elle recule de l'un à l'autre
 *   uNuee : le relief de la brume, vu de dessus. Rouge : hauteur ; vert : lumière
 *   uBl : [présence, où elle en est de son recul (0 à 1), déchirure, heure] [couleur au jour, hauteur du dessus] [couleur des creux, part du ciel]
 */
export const BLEME = {
  uBlemeD: { value: commune(new Uint16Array(COTE_BLEME * COTE_BLEME * 2), COTE_BLEME, THREE.HalfFloatType) },
  uNuee: { value: commune(new Uint8Array(COTE_NUEE * COTE_NUEE * 2), COTE_NUEE, THREE.UnsignedByteType) },
  uBl: { value: new Float32Array(12) },
};
BLEME.uNuee.value.wrapS = BLEME.uNuee.value.wrapT = THREE.RepeatWrapping;

/** avant, apres : les grilles de distances de core/brume.js (111 x 111, un point tous les 2 m). */
export function poserBord(avant, apres) {
  const t = BLEME.uBlemeD.value, d = t.image.data, demi = THREE.DataUtils.toHalfFloat;
  for (let i = 0, j = 0; i < avant.length; i++) { d[j++] = demi(avant[i]); d[j++] = demi(apres[i]); }
  t.needsUpdate = true;
}
/** Son horloge revient à zéro toutes les 5000 s. Tout ce qui en dépend a fait alors un nombre entier de tours : elle ne saute pas. battement(n) : la vitesse d'un sinus qui en fait n. */
export const HEURE_BLEME = 5000, battement = (n, vitesse = 1) => ((n * 2 * Math.PI) / (HEURE_BLEME * vitesse)).toFixed(7);
/** presence 0 : plus de Blême, et plus rien à calculer. recul : 0 = le bord d'avant, 1 = celui d'après. dechire : 0 à 1, pendant qu'elle s'en va. */
export function poserBleme(presence, recul = 1, dechire = 0, heure = 0) { const u = BLEME.uBl.value; u[0] = presence; u[1] = recul; u[2] = dechire; u[3] = heure; }
/** jour, creux : ses deux couleurs, telles qu'à l'écran. haut : la hauteur de son dessus (m). */
export function teindreBleme(jour, creux, haut, ciel) { BLEME.uBl.value.set([...jour, haut, ...creux, ciel], 4); }

/** Où est le bord ? Pour ce qui flotte (sans brume ordinaire) : horsBleme vaut 1 à découvert, 0 dans la Blême. Marche aussi dans un vertexShader. */
export const BORD_GLSL = /* glsl */`
  #ifndef BORD_BLEME
  #define BORD_BLEME
  uniform vec4 uBl[3]; uniform sampler2D uBlemeD;
  float bordBleme(vec2 p) { vec2 d = textureLod(uBlemeD, p / ${(COTE_BLEME * MAILLE_BLEME).toFixed(1)} + 0.5, 0.0).rg; return mix(d.r, d.g, uBl[0].y); }
  float horsBleme(vec2 p) { return uBl[0].x > 0.0 ? 1.0 - uBl[0].x * smoothstep(-0.5, 3.5, bordBleme(p)) : 1.0; }
  #endif
`;

/** La Blême elle-même. On la voit de dessus, comme une mer de nuages : son relief ne dépend que du regard, pas de ce qu'elle cache. */
export const BLEME_GLSL = /* glsl */`
  ${BORD_GLSL}
  uniform sampler2D uNuee;
  // x : hauteur du relief, y : lumière. dir : du regard
  vec2 nuee(vec3 dir) {
    vec2 p = cameraPosition.xz + dir.xz * max(cameraPosition.y - uBl[1].w, 3.0) / sqrt(dir.y * dir.y + 0.05);
    float t = uBl[0].w, h = 1.3 * max(dir.y + 0.35, 0.0);      // h : de face, ses bancs s'étagent
    return textureLod(uNuee, vec2(0.0, h) + p * 0.027 + t * vec2(0.0080, 0.0032), 0.0).rg * 0.62 + textureLod(uNuee, vec2(h, h) + p.yx * 0.068 + t * vec2(-0.0066, 0.0110), 0.0).rg * 0.38;
  }
  vec3 teinteBleme(vec2 n, vec3 dir, vec3 air) {
    vec3 c = mix(uBl[2].rgb, uBl[1].rgb, clamp(n.x * 0.75 + (n.y - 0.5) * 1.5 + 0.12, 0.0, 1.0));
    c = mix(c, vec3(0.42, 0.74, 0.86), 0.55 * smoothstep(0.42, 0.16, n.x) * (0.55 + 0.45 * sin(uBl[0].w * ${battement(636)} + n.y * 14.0)));      // une lueur froide respire dans les creux
    return mix(air, c, uBl[2].w * smoothstep(0.62, 0.14, dir.y));      // au-dessus, le ciel revient
  }
  // c : ce qu'on verrait sans elle ; w : ce point dans le monde
  vec3 dansLaBleme(vec3 c, vec3 w, vec3 dir, vec3 air) {
    float d = bordBleme(w.xz), dechire = uBl[0].z;
    #ifdef TRONC_BLEME      // (part effacée de sa cime, hauteur sur le tronc) : il se voile autant que ce qu'on voit derrière lui, jamais plus (il ressortirait en blanc) ; en pleine brume seulement, il s'y noie
      if (TRONC_BLEME.x > 0.01) {
        float fond = bordBleme(w.xz + dir.xz * min(TRONC_BLEME.y / max(-dir.y, 0.15), 9.0));
        d = mix(d, max(d, fond + 2.0 * smoothstep(3.0, 5.5, fond)), TRONC_BLEME.x * smoothstep(0.4, 2.4, TRONC_BLEME.y));
      }
    #endif
    if (d < -2.0 - 4.0 * dechire) return c;
    vec2 n = nuee(dir);
    float e = d + (n.x - 0.5) * (3.0 + 9.0 * dechire) - 0.2 * max(w.y - 1.0, 0.0);      // les cimes en sortent un peu plus
    vec3 b = teinteBleme(n, dir, air) + vec3(0.10, 0.09, 0.07) * dechire * exp(-0.12 * (e - 1.5) * (e - 1.5));
    return mix(c, b, uBl[0].x * smoothstep(-0.9, 6.0, e));
  }`;

/** Couleur de l'air selon la direction du regard. Sert à la brume, au ciel et aux reflets sur l'eau. */
export const BRUME_GLSL = /* glsl */`
  #ifndef AIR
  #define AIR
  uniform vec4 uAir[16];
  vec3 teinteBrume(vec3 base, vec3 dir) {
    vec3 S = uAir[0].xyz;
    vec2 plat2 = normalize(dir.xz + 1e-4);
    float s = max(dot(dir, S), 0.0), plat = max(dot(plat2, normalize(S.xz)), 0.0);
    vec3 c = mix(base, uAir[1].rgb, uAir[1].w * plat * plat * plat + uAir[0].w * s * s * s * s);
    c = mix(c, uAir[2].rgb, uAir[2].w * smoothstep(uAir[5].z, uAir[5].w, dir.y));
    c = mix(c, c * uAir[3].rgb, smoothstep(0.02, -0.5, dir.y));
    // la Veilleuse : sa lueur traverse la brume et montre où elle est
    float v = max(dot(plat2, uAir[6].xy), 0.0); v *= v; v *= v; v *= v; v *= v;
    return mix(c, uAir[7].rgb, uAir[7].w * v * (0.45 + 0.55 * v) * smoothstep(0.75, 0.0, abs(dir.y - 0.12)));
  }
  #endif`;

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
  #ifndef HORS_BLEME
    ${BLEME_GLSL}
  #endif
  // uAir[3].w : l'œil est monté de tant de mètres, la brume commence d'autant plus loin
  // part de brume (0 à 1) : distance + nappe au ras du sol + bord du monde
  #ifndef PEU_DE_BRUME
    #define PEU_DE_BRUME 1.0
  #endif
  float partBrume(vec3 rel) {
    float d = max(length(rel) - uAir[3].w, 0.0);
    #ifdef FOG_EXP2
      float k = d * fogDensity * PEU_DE_BRUME;
    #else
      float k = 1.65 * d / fogFar;
    #endif
    float f = 1.0 - exp(-k * k * sqrt(k));
    vec3 w = cameraPosition + rel;
    f += (1.0 - f) * uAir[4].x * exp(-max(w.y + 0.4, 0.0) * uAir[4].y) * smoothstep(uAir[4].z, uAir[4].w, d);
    return max(f, smoothstep(uAir[5].x, uAir[5].y, length(w.xz)) * smoothstep(4.0, 26.0, d) * PEU_DE_BRUME);
  }
  // la lumière des feux tout proches réchauffe ce qu'elle touche (sol, arbres, personnages)
  vec3 lueurFeux(vec3 c, vec3 w) {
    vec3 chaud = vec3(0.0);
    for (int i = 0; i < ${NB_FEUX}; i++) {
      vec4 f = uAir[9 + i * 2], k = uAir[10 + i * 2];
      vec3 v = w - f.xyz; float a = max(0.0, 1.0 - dot(v, v) / (f.w * f.w));
      chaud += k.rgb * (a * a * k.w);
    }
    float clair = max(c.r, c.g);                       // en plein soleil, un feu se voit a peine
    return c + (c * (1.0 - c) * 1.9 + 0.05) * chaud * (1.0 - 0.72 * smoothstep(0.35, 0.85, clair));
  }
#endif`;
  C.fog_fragment = `
#ifdef USE_FOG
  vec3 mondeP = cameraPosition + vFogPos;
  gl_FragColor.rgb = lueurFeux(gl_FragColor.rgb, mondeP) * uAir[15].rgb;
  float brumeK = partBrume(vFogPos);
  vec3 versP = vFogPos / max(vFogDepth, 0.001), airP = teinteBrume(fogColor, versP);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, airP, brumeK);
  // la Bleme : une brume blanche et froide au pied d'une Veilleuse eteinte
  vec2 bl = mondeP.xz - uAir[8].xy;
  float blK = uAir[8].w * smoothstep(uAir[8].z, uAir[8].z * 0.35, length(bl)) * smoothstep(9.0, -0.5, mondeP.y - uAir[6].z) * smoothstep(3.0, 16.0, vFogDepth - uAir[3].w);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.92, 0.95), blK);
  #ifndef HORS_BLEME                                  // les personnages et les bêtes ne sont jamais dedans
    if (uBl[0].x > 0.0) gl_FragColor.rgb = dansLaBleme(gl_FragColor.rgb, mondeP, versP, airP);
  #endif
  // la vague de lumiere qui part d'une Veilleuse quand on la rallume
  if (uAir[15].w > 0.001) { float o = length(bl) - uAir[6].w; gl_FragColor.rgb += vec3(1.0, 0.70, 0.30) * uAir[15].w * (o > 0.0 ? exp(-o * o * 0.12) : exp(o * 0.16)); }
#endif`;
  // le tableau de l'air est partagé par référence : le changer une fois change toutes les matières
  const air = { value: AIR };
  Object.assign(THREE.UniformsLib.fog, BLEME).uAir = air;
  for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms?.fogColor) Object.assign(s.uniforms, BLEME).uAir = air;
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

function creerCiel() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uBase: { value: new THREE.Color() }, uToile: HORIZON, uSombre: { value: new THREE.Vector3() }, uClair: { value: new THREE.Vector3() }, uAir: { value: AIR }, ...BLEME },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uBase, uSombre, uClair; uniform sampler2D uToile;
      ${BRUME_GLSL}${BLEME_GLSL}
      void main() {
        vec3 d = normalize(vDir), air = teinteBrume(uBase, d), c = air;
        // toile de l'horizon : rouge = silhouettes sombres, vert = lumiere (neige, nuages)
        vec2 t = texture2D(uToile, vec2(atan(d.z, d.x) / 6.28318 * 3.0, clamp((d.y + 0.08) / 0.62, 0.0, 1.0)), -8.0).rg;
        t *= smoothstep(-0.09, 0.14, d.y) * smoothstep(0.62, 0.25, d.y);
        c = mix(c, c * uSombre, t.r * 0.8);
        c = mix(c, uClair, t.g * 0.8);
        // le disque du soleil, noye dans l'air
        float s = max(dot(d, uAir[0].xyz), 0.0);
        c += uAir[1].rgb * uAir[0].w * (0.35 * pow(s, 90.0) + 0.6 * smoothstep(0.9975, 0.9990, s));
        if (uBl[0].x > 0.0) c = mix(c, teinteBleme(nuee(d), d, c), uBl[0].x);      // la Blême ferme aussi l'horizon
        gl_FragColor = vec4(c * uAir[15].rgb, 1.0);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m);
  dome.name = 'ciel';
  dome.frustumCulled = false;
  dome.renderOrder = 9; // en dernier : seulement là où rien d'autre n'est dessiné
  return dome;
}

const _a = new THREE.Color(), _b = new THREE.Color();
/** Couleur entre deux couleurs hexadécimales, écrite dans `out` (telle qu'à l'écran si `ecran`). */
function melange(out, a, b, k, ecran) {
  _a.set(a); _b.set(b); _a.lerp(_b, k);
  if (ecran) _a.getRGB(out, THREE.SRGBColorSpace); else out.copy(_a);
  return out;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{quality?: 'belle'|'economie', theme?: string, renderer?: object}} [o] renderer : options en plus pour WebGLRenderer
 */
export function createStage(canvas, { quality = 'belle', theme = 'foret', renderer: options = {} } = {}) {
  patchShaders();
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance', ...options,
  });
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false; // render() remet à zéro : les chiffres comptent aussi les ombres

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.FogExp2(0, 0.027);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 170);
  camera.position.set(0, 4, -8);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 2);   // lumière douce : ciel au-dessus, renvoi du sol dessous
  const sun = new THREE.DirectionalLight(0xffffff, 4);
  sun.shadow.mapSize.set(TAILLE_OMBRE, TAILLE_OMBRE);
  Object.assign(sun.shadow.camera, { left: -COTE_OMBRE, right: COTE_OMBRE, top: COTE_OMBRE, bottom: -COTE_OMBRE, near: 1, far: 70 });
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.05;
  scene.add(hemi, sun, sun.target);

  const ciel = creerCiel();
  scene.add(ciel);

  // les silhouettes d'ombre ne sont visibles que pendant le dessin de la carte d'ombres
  const majOmbre = sun.shadow.updateMatrices;
  sun.shadow.updateMatrices = function updateMatrices(light) {
    camera.layers.enable(CALQUE_OMBRE);
    majOmbre.call(this, light);
  };
  scene.onAfterRender = () => camera.layers.disable(CALQUE_OMBRE);

  const stage = { renderer, scene, camera, sun, hemi, quality, theme: null, chaleur: 0 };
  let scale = 1, w = 0, h = 0, vue = 1;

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
    scene.fog.density = 1.78 / (Q.vue * vue);
    if (w) applySize();
  };

  // repère du soleil, pour déplacer les ombres par pas d'un pixel (sinon elles tremblent)
  const axeX = new THREE.Vector3(), axeY = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0);
  const u3 = new THREE.Vector3();

  /** Change de monde : soleil, ciel, brume, horizon. rayon : là où l'on peut marcher (la brume cache la suite). */
  stage.setTheme = (id, { rayon = 56 } = {}) => {
    const T = THEMES[id] || THEMES.foret;
    stage.theme = THEMES[id] ? id : 'foret';
    SOLEIL.set(...T.soleil).normalize();
    axeX.crossVectors(haut, SOLEIL).normalize(); axeY.crossVectors(SOLEIL, axeX);
    const u = ciel.material.uniforms;
    HORIZON.value?.dispose();
    HORIZON.value = peindreHorizon(T.horizon.dessin);
    u.uSombre.value.set(...T.horizon.sombre);
    melange(_b, T.horizon.clair, T.horizon.clair, 0, true); u.uClair.value.set(_b.r, _b.g, _b.b);
    bordDuMonde(rayon);
    AIR.fill(0, 4 * L.feux, 4 * (L.feux + 2 * NB_FEUX)); AIR[4 * L.veilleCouleur + 3] = 0; AIR[4 * L.bleme + 3] = 0;
    stage.setChaleur(0);
  };

  /** 0 : la Veilleuse de la zone est éteinte (air froid) ; 1 : elle brûle (plus clair, plus chaud, on voit plus loin). */
  stage.setChaleur = (k) => {
    const T = THEMES[stage.theme], A = T.lumiere, B = { ...A, ...T.allumee }, l = (a, b) => a + (b - a) * k;
    stage.chaleur = k; vue = l(A.vue, B.vue);
    scene.fog.density = 1.78 / (QUALITES[stage.quality].vue * vue);
    // le fond est rangé en couleurs linéaires ; l'air, lui, se mélange en couleurs d'écran
    melange(scene.fog.color, A.brume, B.brume, k); scene.background.copy(scene.fog.color);
    scene.background.getRGB(ciel.material.uniforms.uBase.value, THREE.SRGBColorSpace);
    melange(hemi.color, A.ciel, B.ciel, k); melange(hemi.groundColor, A.solRenvoi, B.solRenvoi, k); hemi.intensity = l(A.douce, B.douce);
    melange(sun.color, A.couleurSoleil, B.couleurSoleil, k); sun.intensity = l(A.forceSoleil, B.forceSoleil);
    renderer.toneMappingExposure = l(A.exposition, B.exposition);
    const c = {}, range = (ligne, x, y, z, w4) => AIR.set([x, y, z, w4], 4 * ligne);
    range(L.soleil, SOLEIL.x, SOLEIL.y, SOLEIL.z, l(A.versSoleil.fin, B.versSoleil.fin));
    melange(c, A.versSoleil.c, B.versSoleil.c, k, true); range(L.versSoleil, c.r, c.g, c.b, l(A.versSoleil.large, B.versSoleil.large));
    melange(c, A.versHaut.c, B.versHaut.c, k, true); range(L.versHaut, c.r, c.g, c.b, l(A.versHaut.force, B.versHaut.force));
    range(L.versBas, ...A.versBas, AIR[4 * L.versBas + 3]);
    range(L.nappe, l(A.nappe.force, B.nappe.force), l(A.nappe.chute, B.nappe.chute), l(A.nappe.debut, B.nappe.debut), l(A.nappe.fin, B.nappe.fin));
    AIR[4 * L.bord + 2] = A.versHaut.debut; AIR[4 * L.bord + 3] = A.versHaut.fin;
    range(L.teinte, ...A.teinte.map((v, i) => l(v, B.teinte[i])), AIR[4 * L.teinte + 3]);
  };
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

  // three.js ne réclame les programmes de la carte d'ombres qu'au premier dessin, un par un, et la page reste bloquée à chacun. On les demande donc
  // avec les autres : la même matière de profondeur, vue par une scène sans brume et pour une image à part ; le dessin les retrouve tout faits.
  const FACE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };      // les mêmes que WebGLShadowMap
  const sansBrume = Object.create(scene, { fog: { value: null } }), profondeurs = new Map(), aPart = {};
  function prepareOmbres(groupe) {
    const l = new Map();
    groupe.traverse((o) => {
      if (!o.isMesh || !(o.castShadow || o.customDepthMaterial) || !o.material) return;
      const face = o.material.shadowSide ?? FACE[o.material.side], cle = `${o.isInstancedMesh ? 1 : 0}${o.isInstancedMesh && o.instanceColor ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${face}`;
      if (l.has(cle)) return;
      let m = profondeurs.get(cle);
      if (!m) { m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: face }); profondeurs.set(cle, m); }
      l.set(cle, Object.create(o, { material: { value: m } }));
    });
    const { getRenderTarget } = renderer;
    renderer.getRenderTarget = () => aPart;        // on le dit seulement : lui en donner une vraie arrêterait la page, le temps que la carte graphique la vérifie
    try { renderer.compile({ traverse: (f) => l.forEach((o) => f(o)), traverseVisible() {} }, camera, sansBrume); } finally { renderer.getRenderTarget = getRenderTarget; }
  }
  /**
   * Demande tout de suite les programmes de ce groupe (et de ses ombres), sans les attendre : la carte graphique les fabrique pendant qu'on construit
   * la suite. À appeler aussi souvent qu'on veut : ce qui est déjà demandé ne l'est pas deux fois.
   */
  stage.prepare = (groupe = scene) => {
    if (renderer.getContext().isContextLost()) return;
    renderer.compile(groupe, camera, scene);
    if (renderer.shadowMap.enabled) prepareOmbres(groupe);
  };

  stage.render = () => {
    camera.updateMatrixWorld();
    shared.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    // direction de la Veilleuse vue d'ici (sa lueur dans la brume)
    u3.set(AIR[4 * L.bleme] - shared.uEye.value.x, 0, AIR[4 * L.bleme + 1] - shared.uEye.value.z).normalize();
    AIR[4 * L.veille] = u3.x; AIR[4 * L.veille + 1] = u3.z;
    renderer.info.reset();
    renderer.render(scene, camera);
  };

  stage.dispose = () => {
    ciel.geometry.dispose(); ciel.material.dispose(); HORIZON.value?.dispose(); HORIZON.value = null;
    profondeurs.forEach((m) => m.dispose());
    sun.dispose(); renderer.dispose();
  };

  stage.setTheme(theme);
  stage.setQuality(quality);
  stage.resize();
  stage.follow(0, 0, 0);
  return stage;
}
