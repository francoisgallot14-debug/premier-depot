// Matières partagées : même lumière « dessin animé » pour le soldat, les loups et la forêt.
import * as THREE from 'three';

/** Valeurs communes à toutes les matières, mises à jour une fois par image par main.js. */
export const shared = {
  uTime: { value: 0 },
  uHero: { value: new THREE.Vector3() },   // centre du soldat (à ~1 m du sol)
  uEye: { value: new THREE.Vector3() },    // position de la caméra
  uCible: { value: new THREE.Vector4() },  // le loup visé (le soldat s'il n'y en a pas) ; w : 1 en combat
  uAmple: { value: 0 },                    // ce que ce monstre dépasse d'un loup, en mètres : devant un géant, on dégage plus large
  uFade: { value: 1 },                     // 1 = le décor s'efface entre la caméra et le soldat
  uRecul: { value: 0 },                    // de combien de mètres l'œil est plus loin du soldat que dans la vue proche
  uWind: { value: 1 },
};

/** Personnages et bêtes : la Blême ne les teinte jamais, même au ras du bord (voir BLEME_GLSL dans scene.js). */
const HORS_BLEME = '#define HORS_BLEME\n#include <common>';

let ramp = null;
/** Dégradé d'ombre en paliers doux (ombre franche, puis transition courte). */
export function toonRamp() {
  if (ramp) return ramp;
  const steps = [92, 104, 128, 205, 236, 250, 255, 255];
  ramp = new THREE.DataTexture(new Uint8Array(steps), steps.length, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
}

/**
 * Matière des personnages. Couleurs par sommet, liseré clair sur les bords, éclair blanc quand
 * on prend un coup (material.userData.flash.value de 0 à 1) et disparition (userData.dissolve 0 à 1).
 */
export function characterMaterial({ rim = 0.35, rimColor = 0xffe2b0, flashColor = 0xffffff, ...rest } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...rest });
  const u = {
    uRim: { value: rim }, uRimColor: { value: new THREE.Color(rimColor) },
    uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(flashColor) }, uDissolve: { value: 0 },
  };
  m.userData.flash = u.uFlash;
  m.userData.dissolve = u.uDissolve;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `${HORS_BLEME}
        uniform float uRim, uFlash, uDissolve; uniform vec3 uRimColor, uFlashColor;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${DITHER}
        if (uDissolve > dither4(gl_FragCoord.xy)) discard;`)
      .replace('#include <opaque_fragment>', `
        float rimF = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
        outgoingLight += uRimColor * rimF * uRim * (0.35 + 0.65 * clamp(normal.y + 0.3, 0.0, 1.0));
        outgoingLight = mix(outgoingLight, uFlashColor, uFlash);
        #include <opaque_fragment>`);
    hoistDither(s);
  };
  m.customProgramCacheKey = () => 'character';
  return m;
}

const DITHER = '/*dither*/';
function hoistDither(s) {
  // la fonction doit être déclarée hors de main()
  s.fragmentShader = s.fragmentShader.replace(DITHER, '').replace('void main() {', `
    float dither4(vec2 p) {
      ivec2 q = ivec2(mod(p, 4.0));
      int i = q.x + q.y * 4;
      float m = i==0?0.:i==1?8.:i==2?2.:i==3?10.:i==4?12.:i==5?4.:i==6?14.:i==7?6.:i==8?3.:i==9?11.:i==10?1.:i==11?9.:i==12?15.:i==13?7.:i==14?13.:5.;
      return (m + 0.5) / 16.0;
    }
    void main() {`);
}

/**
 * Contour sombre (coque retournée), à mettre sur une copie du maillage : mesh.clone() avec
 * cette matière, ou `outline:true` dans rig.js. L'épaisseur reste à peu près constante à l'écran.
 */
export function outlineMaterial({ color = 0x1c1a22, width = 0.02 } = {}) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: true });
  const u = { uWidth: { value: width }, uDissolve: { value: 0 }, uRecul: shared.uRecul };
  m.userData.width = u.uWidth;
  m.userData.dissolve = u.uDissolve;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWidth, uRecul; attribute vec3 aSmooth;')
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float viewZ = -(modelViewMatrix * vec4(position, 1.0)).z;
        float loin = smoothstep(12.0, 22.0, viewZ - uRecul);   // au loin il noircirait tout : il s'amincit
        transformed += aSmooth * uWidth * clamp(viewZ / 8.0, 0.6, 2.2) * (1.0 - loin);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 recul = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 0.25 * loin, 1.0);   // et passe derrière le corps
        gl_Position.z = recul.z / recul.w * gl_Position.w;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `${HORS_BLEME}\nuniform float uDissolve;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${DITHER}
        if (uDissolve > dither4(gl_FragCoord.xy)) discard;`);
    hoistDither(s);
  };
  m.customProgramCacheKey = () => 'outline';
  return m;
}

/**
 * Matière du décor (arbres, buissons, rochers, herbe). Marche avec InstancedMesh (+ instanceColor).
 * @param {{wind?: number, fade?: boolean}} o
 *   wind : amplitude du balancement en mètres, multipliée par l'attribut de sommet `aSway` (0 à 1)
 *          si `sway:true`, sinon par la hauteur locale.
 *   fade : s'efface en pointillés quand il cache le soldat ou le loup visé (entre la caméra et eux).
 */
export function sceneryMaterial({ wind = 0, fade = true, sway = false, ...rest } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), ...rest });
  const u = { uWindAmp: { value: wind } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uWind, uWindAmp; varying vec3 vWorldP;
        ${sway ? 'attribute float aSway;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 base = vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          base = instanceMatrix * base;
        #endif
        base = modelMatrix * base;
        ${wind ? `
        float swayK = ${sway ? 'aSway' : 'max(0.0, position.y)'} * uWindAmp * uWind;
        float ph = uTime * 1.3 + base.x * 0.35 + base.z * 0.27;
        transformed.x += (sin(ph) + 0.35 * sin(ph * 2.7 + position.y)) * swayK;
        transformed.z += (cos(ph * 0.8 + 1.0) * 0.7 + 0.3 * sin(ph * 3.1 + position.x)) * swayK;` : ''}
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWorldP = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uHero, uEye; uniform vec4 uCible; uniform float uFade, uAmple; varying vec3 vWorldP;
        ${fade ? `float cone(vec3 but, float marge, float ample) {   // 1 = entre l'œil et ce point (en s'arrêtant marge mètres avant)
          vec3 ray = but - uEye; float len = length(ray); ray /= len;
          // derrière lui (un mur qu'il longe de dehors, vu d'en haut), ce qui dépasse ne le cache presque jamais : on n'y touche qu'au ras de lui
          vec3 rel = vWorldP - uEye; float along = dot(rel, ray), c = (0.55 + (1.15 + ample) * clamp(along / len, 0.0, 1.0)) * (1.0 - 0.6 * smoothstep(0.1, 0.8, dot(vWorldP.xz - but.xz, ray.xz) / max(length(ray.xz), 0.01)));
          return (1.0 - smoothstep(c * 0.65, c, length(rel - ray * along))) * step(along, len - marge);
        }` : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${DITHER}
        ${fade ? `{
          float hide = max(max(cone(uHero, 0.7, 0.0), cone(uCible.xyz, mix(0.7, 0.2, uCible.w), uAmple)), 1.0 - smoothstep(1.8, 3.8, distance(vWorldP, uEye) / clamp(distance(uEye, uHero) / 7.5, 1.0, 1.7)));   // caméra reculée : on dégage plus loin
          if (hide * uFade * 0.97 > dither4(gl_FragCoord.xy)) discard;
        }` : ''}`);
    hoistDither(s);
  };
  m.customProgramCacheKey = () => `scenery-${wind ? 1 : 0}-${fade ? 1 : 0}-${sway ? 1 : 0}`;
  return m;
}
