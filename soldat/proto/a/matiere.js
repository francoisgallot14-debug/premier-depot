// Matière « figurine peinte » : la matière des personnages du jeu (src/render/materials.js), plus un petit réglage par
// sorte de surface — peau aux ombres chaudes, cheveux satinés, métal poli, cuir ciré, yeux toujours lumineux.
// Un seul maillage, une seule matière : la sorte de surface est lue par sommet (attribut aMat), d'après le nom de la zone.
import * as THREE from 'three';

/** Zone peinte → sorte de surface [peau, satin (cheveux, cuir), métal, œil], de 0 à 1. */
const SORTES = {
  peau: [1, 0, 0, 0], levres: [1, 0.55, 0, 0], bouche: [0, 0, 0, 0], cils: [0, 0, 0, 0], oeil: [0, 0, 0, 1], iris: [0, 0, 0, 1], iris2: [0, 0, 0, 1], pupille: [0, 0, 0, 1], reflet: [0, 0, 0, 1], dents: [0, 0, 0, 0.6],
  cheveux: [0, 1, 0, 0], cuir: [0, 0.45, 0, 0], cuir2: [0, 0.45, 0, 0], bois: [0, 0.3, 0, 0], acier: [0, 0, 1, 0], acier2: [0, 0, 0.8, 0], laiton: [0, 0, 0.75, 0], lame: [0, 0, 0.7, 0], lame2: [0, 0, 0.7, 0], lame3: [0, 0, 0.5, 0], bois2: [0, 0.2, 0, 0], peinture: [0, 0.3, 0, 0], creme: [0, 0.3, 0, 0],
};

/** Remplace la matière d'un personnage rendu par creerPersonnage et colore son contour. */
export function habiller(rig, { trait = 0x4a3a40 } = {}) {
  const p = rig.piece, n = p.pos.length / 3, a = new Uint8Array(n * 4), S = p.zones.map((z) => SORTES[z] || [0, 0, 0, 0]);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = Math.round(S[p.zone[i]][k] * 255);
  rig.mesh.geometry.setAttribute('aMat', new THREE.BufferAttribute(a, 4, true));
  const m = rig.material, avant = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    avant(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;')
      // le corps ne se fait pas d'ombre à lui-même à moins de 9 cm : sinon la carte d'ombres dessine des taches sur les volumes ronds
      .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;', `
        shadowWorldPosition.xyz -= normalize( vec3( directionalShadowMatrix[ i ][ 0 ][ 2 ], directionalShadowMatrix[ i ][ 1 ][ 2 ], directionalShadowMatrix[ i ][ 2 ][ 2 ] ) ) * 0.09;
        vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;`));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat;').replace('float rimF =', `
        vec3 oeilV = normalize(vViewPosition), haut = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 fondC = max(diffuseColor.rgb, vec3(0.004));
        float jourF = dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / dot(fondC, vec3(0.3, 0.6, 0.1));
        #if NUM_DIR_LIGHTS > 0
          vec3 solD = directionalLights[0].direction;
        #else
          vec3 solD = haut;
        #endif
        vec3 demi = normalize(solD + oeilV);
        float eclat = max(dot(normal, demi), 0.0), clair = smoothstep(0.25, 1.1, jourF);
        // la lumière du ciel verdit les ombres : on garde sa force, on ramène sa teinte vers un lavis (lumière miel, ombre prune)
        vec3 lavis = fondC * jourF * mix(vec3(1.06, 0.955, 1.0), vec3(1.09, 0.98, 0.82), smoothstep(0.3, 1.0, jourF));
        outgoingLight = mix(outgoingLight, lavis, 0.62 + 0.23 * vMat.x);
        // tissu, cuir, bois : ombre un peu chaude, comme un lavis brun sur la figurine
        outgoingLight *= mix(vec3(1.0), mix(vec3(1.17, 0.98, 0.84), vec3(1.0), smoothstep(0.25, 0.85, jourF)), (1.0 - vMat.x) * (1.0 - vMat.z) * (1.0 - vMat.w));
        // peau : l'ombre vire au rouge brun au lieu du gris, et un passage orangé borde la lumière
        vec3 chaud = mix(vec3(1.25, 0.99, 0.9), vec3(1.0), smoothstep(0.22, 0.75, jourF));
        outgoingLight *= mix(vec3(1.0), chaud, vMat.x);
        outgoingLight += vMat.x * fondC * vec3(1.0, 0.45, 0.3) * 0.10 * (1.0 - smoothstep(0.1, 0.5, jourF));
        outgoingLight += vMat.x * vec3(1.0, 0.86, 0.72) * 0.075 * pow(eclat, 22.0) * clair;
        // cheveux et cuir : large reflet satiné, teinté par la couleur
        float satin = smoothstep(0.72, 0.98, eclat);
        outgoingLight += vMat.y * (fondC * 1.5 + 0.035) * satin * satin * clair;
        // métal : ciel au-dessus, sol sombre en dessous, bande claire à l'horizon
        vec3 rf = reflect(-oeilV, normal); float ry = dot(rf, haut);
        float ciel = smoothstep(-0.12, 0.2, ry), bande = exp(-pow((ry - 0.16) * 5.0, 2.0));
        vec3 refl = mix(vec3(0.42, 0.44, 0.46), vec3(1.12, 1.18, 1.24), ciel) + bande * 0.38;
        outgoingLight = mix(outgoingLight, outgoingLight * refl + fondC * 0.9 * pow(eclat, 30.0) * (0.25 + clair), vMat.z);
        // yeux : jamais éteints
        outgoingLight = mix(outgoingLight, fondC * 1.5, vMat.w * 0.62);
        float rimF =`);
  };
  m.customProgramCacheKey = () => 'conte';
  m.needsUpdate = true;
  if (rig.outline) { const o = rig.outline.material; o.vertexColors = true; o.color.set(trait); o.needsUpdate = true; }
  return rig;
}
