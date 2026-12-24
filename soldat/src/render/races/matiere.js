// Rendu « dessin animé » commun à toutes les races, par-dessus characterMaterial : deux tons nets (soleil, ombre), sans taches.
// - L'ombre de forme et l'ombre portée ont la même valeur : une jambe à moitié dans l'ombre reste d'un seul bloc.
// - Le visage ne reçoit pas l'ombre des mèches et du casque qui le touchent (recul) : il reste lisible.
// - Le trait n'est pas noir : c'est la couleur de la matière, très foncée.
// Deux nombres par sommet (aMatiere) : x = matière (0 tissu et cuir, 0,4 emblème, 1 peau, 2 métal, 3 cheveux, 4 œil), y = recul de l'ombre en mètres.
import * as THREE from 'three';

const GENRES = { peau: 1, cuirChevelu: 1, levres: 1, bouche: 1, acier: 2, or: 2, laiton: 2, gorge: 2, fer: 1.8, cheveux: 3, blanc: 4, iris: 4, anneau: 4, embleme: 0.4, pupille: 4, reflet: 4, cil: 4 };
const RAMPE = `
  vec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) { return vec3(0.84 + 0.16 * smoothstep(0.3, 0.85, dot(normal, lightDirection))); }`;
// scene.js mêle déjà ombre de forme et ombre portée dans « eclairer » ; ici le passage est plus franc, et l'ombre se pose plus bas
const ECLAIRER = `#include <lights_toon_pars_fragment>
  float gJour = 0.0;
  vec3 eclairerPerso(float jour, vec3 n, vec3 l) { gJour = min(jour, smoothstep(0.03, 0.2, dot(n, l))); return vec3(gJour); }
  #define eclairer eclairerPerso`;

/** Matière de chaque zone, dans l'ordre des noms donnés. */
export const matieresDe = (zones) => Float32Array.from(zones, (n) => GENRES[n] ?? 0);

/**
 * Change la matière et le trait d'un personnage ({ material, outline }) ou d'une pièce seule.
 * La géométrie doit avoir l'attribut aMatiere (2 nombres par sommet : matieresDe, recul de l'ombre).
 */
export function habillerMatiere(rig) {
  const m = rig.material, avant = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    avant.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMatiere; varying float vMatiere;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatiere = aMatiere.x;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (aMatiere.x > 0.3 && aMatiere.x < 0.45) gl_Position = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.025, 0.0));   // emblème cousu : jamais mangé par les plis de la cape`)
      .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0].z -= (0.03 + aMatiere.y) * length(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2]));
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMatiere;').replace('#include <gradientmap_pars_fragment>', RAMPE).replace('#include <lights_toon_pars_fragment>', ECLAIRER).replace('float rimF =', `
        #if NUM_DIR_LIGHTS > 0
          vec3 vN = normalize(normal), vV = normalize(vViewPosition), vL = directionalLights[0].direction, soleil = directionalLights[0].color / PI;
          float nl = dot(vN, vL), jour = gJour;   // 0 à l'ombre, 1 au soleil
          float haut = 0.5 + 0.5 * inverseTransformDirection(vN, viewMatrix).y;
          // lumière de remplissage : l'ombre reste colorée et un peu violette, plus claire vers le haut
          vec3 fond = diffuseColor.rgb * soleil * mix(vec3(0.2, 0.17, 0.235), vec3(0.3, 0.27, 0.33), haut);
          if (vMatiere > 3.5) {          // œil : presque sans ombre, il doit briller
            outgoingLight = diffuseColor.rgb * mix(vec3(1.02, 1.0, 1.04), vec3(1.38, 1.3, 1.2), jour);
          } else if (vMatiere > 2.5) {   // cheveux : une bande de reflet nette, tournée vers la lumière
            outgoingLight += fond * (1.0 - jour);
            float h = dot(normalize(vL + vV + vec3(0.0, 0.45, 0.0)), vN);
            outgoingLight += (diffuseColor.rgb * 0.8 + 0.012) * soleil * smoothstep(0.9, 0.955, h) * (0.12 + 0.5 * jour);
          } else if (vMatiere > 1.5) {   // métal : ciel clair, horizon sombre
            outgoingLight += fond * vec3(1.0, 1.08, 1.12) * (1.0 - jour);
            vec3 rm = inverseTransformDirection(reflect(-vV, vN), viewMatrix);
            float y = rm.y + 0.06 * rm.x, eclat = smoothstep(0.9, 0.95, dot(reflect(-vV, vN), vL));
            float env = 0.72 - 0.26 * smoothstep(-0.4, -0.05, y) + 0.72 * smoothstep(0.08, 0.2, y) - 0.36 * smoothstep(0.45, 0.62, y) + 0.2 * smoothstep(0.78, 0.92, y);
            outgoingLight *= env * mix(vec3(0.97, 0.99, 1.04), vec3(0.95, 1.0, 1.07), smoothstep(-0.1, 0.2, y));
            outgoingLight += diffuseColor.rgb * vec3(1.0, 0.95, 0.85) * eclat * (0.3 + 1.3 * jour);
          } else if (vMatiere > 0.5) {   // peau : l'ombre est chaude, et son bord rougit
            outgoingLight += fond * vec3(1.55, 1.12, 0.98) * (1.0 - jour);
            outgoingLight += diffuseColor.rgb * soleil * vec3(0.2, 0.035, 0.015) * smoothstep(0.0, 0.35, jour) * smoothstep(0.95, 0.5, jour);
          } else outgoingLight += fond * (1.0 - jour);
        #endif
        float rimF =`);
  };
  m.customProgramCacheKey = () => 'character-aventure-4';
  if (rig.outline) {
    const t = rig.outline.material, av = t.onBeforeCompile;
    t.vertexColors = true; t.color.set(0xffffff);
    t.onBeforeCompile = (s, r) => {
      av.call(t, s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        float lt = dot(vColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb = mix(vColor.rgb * vColor.rgb / (lt + 0.02) * 0.1, vec3(0.008, 0.008, 0.016), 0.45);`);
    };
    t.customProgramCacheKey = () => 'outline-aventure';
  }
  return rig;
}
