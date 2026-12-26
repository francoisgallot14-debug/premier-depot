// Matière commune à tout le décor solide (arbres, rochers, accessoires) : celle de materials.js + texture peinte,
// feuilles traversées par la lumière, neige posée sur ce qui regarde le ciel, parties qui brillent toutes seules.
import * as THREE from 'three';
import { sceneryMaterial } from '../materials.js';
import { TRONC } from './cime.js';

/**
 * detail : texture grainDecor. wind : balancement (m). fade : s'efface devant le soldat.
 * neige : 0 ou 1 (un réglage, pas un autre programme : les cols n'ont ainsi rien à fabriquer en arrivant). pose : accessoires déjà placés dans le monde (pas des instances). voile : part de brume (1 = normale), pour voir de loin.
 * creux : ses murs disparaissent vus de l'intérieur (la caméra peut se trouver dans la tour) ; étoffes et métal gardent leurs deux faces.
 */
export function matiereDecor(detail, { wind = 0, fade = true, neige = 0, pose = false, voile = 1, creux = false, ...reste } = {}) {
  const m = sceneryMaterial({ wind, fade, sway: true, ...reste });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.uDetail = { value: detail }; s.uniforms.uNeige = { value: neige };
    if (pose) s.vertexShader = s.vertexShader.replace('vec4 base = vec4(0.0, 0.0, 0.0, 1.0);', 'vec4 base = vec4(position, 1.0);');   // chacun son balancement
    // toiles et planches minces : l'ombre est lue un peu plus loin de la surface, sinon elles se rayent d'elles-mêmes
    if (pose) s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('directionalLightShadows[ i ].shadowNormalBias', '0.17'));
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aUvk; varying vec3 vUvk; varying float vCache; varying vec2 vCime; uniform vec3 uHero, uEye; uniform vec4 uCible; uniform float uAmple;${fade ? ' attribute float aCime;' : ''}\nfloat devant(vec2 p, vec2 but, float r) {   // 1 = tronc entre l'œil et ce point\n  vec2 ab = but - uEye.xz; p -= uEye.xz; float l2 = dot(ab, ab), d = dot(p, ab);\n  return (1.0 - smoothstep(r, r + 0.5 + 0.8 * uCible.w, length(p - ab * clamp(d / l2, 0.0, 1.0)))) * (1.0 - smoothstep(-0.7, -0.2, (d - l2) / sqrt(l2)));\n}`)
      .replace('#include <color_vertex>', `
        vUvk = aUvk; vColor = color; vCache = 0.0; vCime = vec2(0.0);
        ${fade ? `
        #ifdef USE_INSTANCING
          if (aUvk.z > 0.5 && aUvk.z < 2.5) {   // tronc devant le soldat ou le loup visé : il devient un fantôme sur toute sa hauteur
            vec2 p = instanceMatrix[3].xz; float r = 0.5 * length(instanceMatrix[0].xyz);
            vCache = max(devant(p, uHero.xz, r), devant(p, uCible.xz, r + 0.6 * uAmple));
          }
          if (aUvk.z < 2.5) vCime = vec2(aCime, position.y * length(instanceMatrix[1].xyz));      // aCime : 1 = cime effacée (cime.js) ; toujours 0 pour ce qui n'est pas un arbre
        #endif` : ''}
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(instanceColor, vec3(1.0), 0.8 * step(0.5, aUvk.z));
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${voile < 1 ? `#define PEU_DE_BRUME ${voile.toFixed(3)}\n` : ''}${fade ? '#define TRONC_BLEME vCime   // voir BLEME_GLSL dans scene.js\n' : ''}uniform sampler2D uDetail; uniform float uNeige; varying vec3 vUvk; varying float vCache; varying vec2 vCime;`)
      .replace('#include <map_fragment>', `
        ${creux ? 'if (!gl_FrontFacing && (abs(vUvk.z - 3.0) < 0.5 || vUvk.z > 4.5)) discard;   // la pierre, le mortier, les fenêtres' : ''}
        ${fade ? `if (vUvk.z < 0.5) {   // le feuillage tout près de l'œil s'efface largement
          float pres = distance(vWorldP, uEye);
          if ((1.0 - smoothstep(3.4, 5.6, pres)) * uFade > dither4(gl_FragCoord.xy)) discard;
        }
        if (max(vCache * 0.97, vCime.x * (vUvk.z < 0.5 ? step(1.9, vCime.y) : smoothstep(${TRONC[0].toFixed(2)}, ${TRONC[1].toFixed(2)}, vCime.y))) * uFade > dither4(gl_FragCoord.xy)) discard;` : ''}
        vec4 tx = texture2D(uDetail, vUvk.xy);
        float grain = vUvk.z < 0.5 ? tx.r : vUvk.z < 1.5 ? tx.g : vUvk.z < 2.5 ? tx.b : vUvk.z < 3.5 ? tx.a : 0.5;
        diffuseColor.rgb *= vUvk.z > 1.5 && vUvk.z < 2.5 ? vec3(grain * 1.3) : mix(vec3(0.42, 0.50, 0.58), vec3(1.62, 1.52, 1.36), grain);`)
      .replace('#include <lights_toon_fragment>', `
        if (uNeige > 0.5 && vUvk.z > 0.5 && vUvk.z < 4.5) {
          float ciel = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) + (texture2D(uDetail, vWorldP.xz * 0.33).a - 0.5) * 0.55;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.88, 0.97), smoothstep(0.50, 0.62, ciel));
        }
        #include <lights_toon_fragment>`)
      .replace('#include <opaque_fragment>', `
        #ifdef USE_FOG
          if (vUvk.z < 0.5) {
            float contre = max(dot(vFogPos / max(vFogDepth, 0.01), uAir[0].xyz), 0.0);
            float dessous = max(0.0, -dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
            outgoingLight += diffuseColor.rgb * (vec3(1.0, 0.86, 0.42) * contre * contre * (0.35 + grain) * 0.9 + vec3(0.26, 0.36, 0.20) * dessous);
          }
        #endif
        if (vUvk.z > 4.5 && vUvk.z < 5.5) outgoingLight = diffuseColor.rgb * 1.25;   // lanternes, braises, cristaux
        #include <opaque_fragment>`);
  };
  const cle = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `${cle}-decor-${pose ? 1 : 0}-${voile}-${creux ? 1 : 0}`;
  return m;
}
