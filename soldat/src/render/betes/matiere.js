// Matières des bêtes, par-dessus characterMaterial et outlineMaterial (qu'on ne modifie pas).
// Couleur de sommet à 4 nombres : rouge, vert, bleu, et « lueur » : de 0 à 1 = éclaire toute seule (yeux, braises),
// de 0 à −1 = part effacée en pointillés (corps de fumée).
import * as THREE from 'three';
import { characterMaterial, outlineMaterial, shared } from '../materials.js';

/**
 * @param {{ rim?: number, rimColor?: number, clair?: number }} o liseré ; clair : lumière gardée dans l'ombre (1 : normal ; plus pour les bêtes sombres)
 * → { corps, trait, u } ; u : uYeux (éclat des lueurs, 0 = éteintes), uGel (0 à 1 : pris dans la glace), uTeinte (rouge, vert, bleu, force)
 */
export function matieresBete({ rim = 0.3, rimColor = 0xcfe6f2, clair = 1, trait = 0.012, traitColor = 0x11131c } = {}) {
  const u = { uYeux: { value: 1 }, uGel: { value: 0 }, uTeinte: { value: new THREE.Vector4(1, 1, 1, 0) }, uClair: { value: clair }, uTime: shared.uTime };
  const corps = characterMaterial({ rim, rimColor }), avant = corps.onBeforeCompile;
  corps.onBeforeCompile = (s, r) => {
    avant.call(corps, s, r); Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader
      .replace('uniform float uRim,', 'uniform float uYeux, uGel, uTime, uClair; uniform vec4 uTeinte; uniform float uRim,')
      .replace('if (uDissolve > dither4(gl_FragCoord.xy)) discard;', 'if (max(uDissolve, -vColor.a) > dither4(gl_FragCoord.xy)) discard;')
      .replace('float rimF =', `
        // l'ombre garde de la couleur : jamais un trou noir
        outgoingLight += diffuseColor.rgb * vec3(0.17, 0.2, 0.27) * uClair;
        outgoingLight = mix(outgoingLight, outgoingLight * uTeinte.rgb * 1.6 + uTeinte.rgb * 0.06, uTeinte.a);
        if (uGel > 0.0) {
          float g = dot(outgoingLight, vec3(0.3, 0.5, 0.2));
          outgoingLight = mix(outgoingLight, vec3(0.16, 0.34, 0.5) + g * vec3(0.75, 0.95, 1.1), uGel * 0.8);
        }
        float rimF =`)
      .replace('outgoingLight = mix(outgoingLight, uFlashColor, uFlash);', `
        outgoingLight = mix(outgoingLight, vColor.rgb * uYeux, clamp(vColor.a, 0.0, 1.0));
        outgoingLight = mix(outgoingLight, uFlashColor, uFlash);`);
  };
  corps.customProgramCacheKey = () => 'bete-1';
  const contour = outlineMaterial({ width: trait, color: traitColor });
  return { corps, contour, u };
}
