// La matière des personnages : la lumière « dessin animé » du jeu (materials.js), et des couleurs qui viennent d'une palette.
//
// Un seul atlas sert à tout le monde : « detail » (plis, usure, traits du visage), « masque » (zones 1, 2, 3 en rouge, vert, bleu ; noir : zone 0), « normale ».
// Chaque sommet porte aRangee : (rangée de la palette, zone imposée + 1 ou 0 pour lire le masque). La palette a 18 rangées de 4 couleurs ;
// le quatrième nombre d'une couleur est sa matière (MATIERES). Changer de couleur ne coûte donc que quelques nombres.
import * as THREE from 'three';
import { characterMaterial, outlineMaterial, shared } from '../materials.js';
import { reglages, TISSU_GLSL, pousseTissu } from './tissus.js';

export const RANGEES = { peau: 0, yeux: 1, cheveux: 2, cils: 3, tete: 4, cou: 5, epaules: 6, dos: 7, torse: 8, mains: 9, taille: 10, jambes: 11, pieds: 12, arme: 13, bouclier: 14, linge: 15, bas: 16 };
export const MATIERES = { etoffe: 0, cuir: 1, metal: 2, mailles: 3, soie: 4, peau: 6, cheveux: 7, oeil: 8, lueur: 9 };

const RAMPE = `
  vec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) { return vec3(0.84 + 0.16 * smoothstep(0.3, 0.85, dot(normal, lightDirection))); }`;
const ECLAIRER = `#include <lights_toon_pars_fragment>
  float gJour = 0.0;
  vec3 eclairerPerso(float jour, vec3 n, vec3 l) { gJour = min(jour, smoothstep(0.0, 0.2, dot(n, l))); return vec3(gJour); }
  #define eclairer eclairerPerso`;

/**
 * Matière et contour d'un personnage. images : { detail, masque, normale }. Rend { corps, contour, palette (Float32Array 18 × 4 × 4), eclats (18 × 4), marques, … }.
 * eclats : couleur et force du liseré de rareté de chaque rangée. marques : (taches, cicatrices, côté montré : après (+) ou avant (−) ce milieu du visage dans l'atlas, 1 : marques lues, 2 : avec peinture).
 */
export function creeMatiere(images, force = 2.5, trait = 0.0055, recul = 0.006) {
  const palette = new Float32Array(288).fill(1), eclats = new Float32Array(72);
  const u = { uPal: { value: palette }, uEclat: { value: eclats }, uMasque: { value: images.masque }, uForce: { value: force }, uMarques: { value: new THREE.Vector4() }, uPeinture: { value: new THREE.Color('#2c4f8f') }, uTime: shared.uTime }, tissu = reglages();
  const corps = characterMaterial({ vertexColors: false, map: images.detail, normalMap: images.normale, normalScale: new THREE.Vector2(1, -1), rim: 0.3 }), avant = corps.onBeforeCompile;
  corps.onBeforeCompile = (s, r) => {
    avant.call(corps, s, r); Object.assign(s.uniforms, u, tissu);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aRangee; uniform vec4 uPal[72], uEclat[18];
        varying vec4 vC0, vC1, vC2, vC3, vEclat; varying float vPeau;`)
      .replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>${TISSU_GLSL}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>${pousseTissu(true)}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        int rg = int(aRangee.x + 0.5) * 4, zn = int(aRangee.y + 0.5) - 1;
        if (zn >= 0) vC0 = vC1 = vC2 = vC3 = uPal[rg + zn]; else { vC0 = uPal[rg]; vC1 = uPal[rg + 1]; vC2 = uPal[rg + 2]; vC3 = uPal[rg + 3]; }
        vEclat = uEclat[rg / 4]; if (aRangee.z > 0.5) vEclat.a *= 0.4; vPeau = aRangee.x < 0.5 ? 1.0 : 0.0;`)
      // le visage ne recoit pas l'ombre des meches qui le touchent : il reste lisible
      .replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vDirectionalShadowCoord[0].z -= (0.03 + 0.12 * vPeau) * length(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2]));
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uMasque; uniform float uForce, uTime; uniform vec4 uMarques; uniform vec3 uPeinture;
        varying vec4 vC0, vC1, vC2, vC3, vEclat; varying float vPeau;`)
      .replace('#include <map_fragment>', `
        vec3 dt = texture2D(map, vMapUv).rgb * uForce, mq = clamp(texture2D(uMasque, vMapUv).rgb * 1.3 - 0.15, 0.0, 1.0);   // les traits fins bavent un peu d'une couleur sur l'autre
        float w0 = max(0.0, 1.0 - mq.r - mq.g - mq.b), mat = vC0.a, wm = w0; vec4 teinte;
        if (vC0.a > 6.5 && vC0.a < 7.5) { teinte = vC0; }   // cheveux : leur place du masque sert aux marques du visage
        else {
          if (mq.r > wm) { wm = mq.r; mat = vC1.a; } if (mq.g > wm) { wm = mq.g; mat = vC2.a; } if (mq.b > wm) mat = vC3.a;
          teinte = (vC0 * w0 + vC1 * mq.r + vC2 * mq.g + vC3 * mq.b) / max(w0 + mq.r + mq.g + mq.b, 0.001);
        }
        if (vPeau > 0.5 && uMarques.w > 0.5 && vMapUv.x < 0.5 && vMapUv.y > 0.5 && vMapUv.y < 0.75) {
          vec3 q = texture2D(uMasque, vMapUv + vec2(0.5, 0.0)).rgb;
          teinte.rgb = mix(teinte.rgb, teinte.rgb * vec3(0.62, 0.44, 0.34), q.r * uMarques.x);
          float ci = q.g * uMarques.y * (uMarques.z > 0.0 ? step(uMarques.z, vMapUv.x) : step(vMapUv.x, -uMarques.z));
          teinte.rgb = mix(teinte.rgb, teinte.rgb * vec3(0.8, 0.42, 0.38) + vec3(0.06, 0.012, 0.012), min(1.0, ci * 1.25));
          if (uMarques.w > 1.5) teinte.rgb = mix(teinte.rgb, uPeinture, q.b * 0.88);
        }
        // mailles : des anneaux en quinconce, qui se fondent de loin
        if (mat > 2.5 && mat < 3.5) {
          vec2 p = vMapUv * vec2(330.0, 400.0); float loinM = clamp(1.6 - 2.6 * max(fwidth(p.x), fwidth(p.y)), 0.0, 1.0); p.x += 0.5 * mod(floor(p.y), 2.0); vec2 f = fract(p) - 0.5;
          float an = smoothstep(0.2, 0.05, abs(length(f * vec2(1.0, 0.86)) - 0.36)); dt *= mix(0.78, 0.36 + 0.95 * an, loinM);
        }
        diffuseColor.rgb = teinte.rgb * dt;`)
      .replace('#include <gradientmap_pars_fragment>', RAMPE).replace('#include <lights_toon_pars_fragment>', ECLAIRER)
      .replace('float rimF =', `
        #if NUM_DIR_LIGHTS > 0
          vec3 vN = normalize(normal), vV = normalize(vViewPosition), vL = directionalLights[0].direction, soleil = directionalLights[0].color / PI;
          float jour = gJour, haut = 0.5 + 0.5 * inverseTransformDirection(vN, viewMatrix).y, face = clamp(dot(vN, vV), 0.0, 1.0), ombre = 1.0 - jour;
          // lumiere de remplissage : a l'ombre des arbres le personnage reste colore et lisible, eclaire d'en haut
          vec3 fond = diffuseColor.rgb * soleil * mix(vec3(0.15, 0.135, 0.17), vec3(0.36, 0.335, 0.35), haut);
          vec3 R = reflect(-vV, vN); float h = dot(normalize(vL + vV), vN);
          if (mat > 8.5) {               // lueur : eclaire toute seule
            outgoingLight = diffuseColor.rgb * (1.15 + 0.25 * sin(uTime * 2.3)) * (0.75 + 0.9 * face * face);
          } else if (mat > 7.5) {        // oeil : presque sans ombre, il doit briller
            outgoingLight = diffuseColor.rgb * mix(vec3(0.92, 0.9, 0.94), vec3(1.4, 1.34, 1.26), jour);
          } else if (mat > 6.5) {        // cheveux : une bande de reflet, tournee vers la lumiere
            outgoingLight += fond * ombre;
            outgoingLight += (teinte.rgb * dt.g * 0.9 + 0.012) * soleil * smoothstep(0.8, 0.95, dot(normalize(vL + vV + vec3(0.0, 0.45, 0.0)), vN)) * (0.14 + 0.42 * jour);
          } else if (mat > 5.5) {        // peau : l'ombre est chaude, et son bord rougit
            outgoingLight += fond * vec3(1.42, 1.1, 1.0) * ombre;
            outgoingLight += diffuseColor.rgb * soleil * vec3(0.2, 0.035, 0.015) * smoothstep(0.0, 0.35, jour) * smoothstep(0.95, 0.5, jour);
            outgoingLight += diffuseColor.rgb * soleil * 0.16 * smoothstep(0.93, 0.99, h) * jour;
          } else if (mat > 3.5) {        // soie : un reflet large et doux, dans la couleur de l'etoffe
            outgoingLight += fond * ombre + diffuseColor.rgb * soleil * smoothstep(0.55, 0.95, h) * (0.12 + 0.35 * jour);
          } else if (mat > 1.5) {        // metal et mailles : ciel clair, horizon sombre
            outgoingLight += fond * vec3(1.08, 1.12, 1.15) * ombre;
            vec3 rm = inverseTransformDirection(R, viewMatrix); float y = rm.y + 0.06 * rm.x, plein = mat < 2.5 ? 1.0 : 0.55;
            float env = 0.74 - 0.28 * smoothstep(-0.4, -0.05, y) + 0.78 * smoothstep(0.08, 0.2, y) - 0.36 * smoothstep(0.45, 0.62, y) + 0.24 * smoothstep(0.78, 0.92, y);
            outgoingLight *= mix(1.0, env, plein) * mix(vec3(0.97, 0.99, 1.04), vec3(0.96, 1.0, 1.06), smoothstep(-0.1, 0.2, y));
            outgoingLight += diffuseColor.rgb * vec3(1.0, 0.95, 0.85) * smoothstep(0.88, 0.95, dot(R, vL)) * (0.3 + 1.3 * jour) * plein;
          } else {                       // etoffe ; cuir : un reflet mat en plus
            outgoingLight += fond * ombre;
            if (mat > 0.5) outgoingLight += (teinte.rgb * 0.6 + 0.02) * soleil * smoothstep(0.72, 0.96, h) * (0.05 + 0.3 * jour) * dt.g;
          }
          // rarete : un lisere de couleur, qui respire a peine
          outgoingLight += vEclat.rgb * (vEclat.a * pow(1.0 - face, 3.9) * (0.85 + 0.15 * sin(uTime * 1.7 + vViewPosition.y * 3.0)));
        #endif
        float rimF =`);
  };
  corps.customProgramCacheKey = () => 'humain';
  const contour = outlineMaterial({ width: trait }), av = contour.onBeforeCompile;
  contour.onBeforeCompile = (s, r) => {
    av.call(contour, s, r); Object.assign(s.uniforms, { uPal: u.uPal }, tissu);
    s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>${TISSU_GLSL}`).replace('#include <skinning_vertex>', `#include <skinning_vertex>${pousseTissu(false)}`);
    s.vertexShader = s.vertexShader.replace('- 0.25 * loin', `- 0.25 * loin - ${recul.toFixed(4)} - (dot(aSmooth, aSmooth) < 0.01 ? 0.1 : 0.0)`);   // un peu en retrait : le contour d'une couche ne perce pas celle qui la couvre (et là où il n'y en a pas, il passe loin derrière)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRangee; uniform vec4 uPal[72]; varying vec3 vTrait; varying float vSans;').replace('#include <project_vertex>', `#include <project_vertex>
        vSans = dot(aSmooth, aSmooth) < 0.01 ? 1.0 : 0.0;   // un triangle entier sans contour (l'interieur d'une cape) n'est pas dessine du tout
        vec3 ct = uPal[int(aRangee.x + 0.5) * 4 + max(0, int(aRangee.y + 0.5) - 1)].rgb; vTrait = ct * ct / (dot(ct, vec3(0.3, 0.55, 0.15)) + 0.02); vTrait = aRangee.x < 0.5 ? vTrait * 0.16 : mix(vTrait * 0.1, vec3(0.008, 0.008, 0.016), 0.45);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTrait; varying float vSans;').replace('#include <color_fragment>', 'if (vSans > 0.995) discard; diffuseColor.rgb = vTrait;');
  };
  contour.customProgramCacheKey = () => `humain-contour${recul}`;
  return { corps, contour, tissu, palette, eclats, marques: u.uMarques.value, peinture: u.uPeinture.value, u };
}
