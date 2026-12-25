// La silhouette de la cible, vue à travers le héros. Au corps à corps, le joueur garde la caméra qu'il a choisie et le héros
// reste plein et beau : la partie de sa cible qu'il cache apparaît par-dessus lui, en lueur chaude.
//
// Tout tient dans l'ordre des dessins, sans tampon ni image de plus : le héros d'abord (PREMIER), puis la silhouette, dessinée
// seulement là où quelque chose est déjà plus proche de l'œil (donc le héros, et lui seul), puis la cible et le reste du monde.
import * as THREE from 'three';

const PREMIER = -2, ENSUITE = -1;
/** Couleurs de la lueur (0 à 1) : un trait clair au bord, un rouge sombre dedans. On garde le plus clair de la lueur et du héros :
 *  les morceaux qui se recouvrent (pattes, touffes) ne s'ajoutent pas, et la cape reste lisible dessous. */
export const LUEUR = { bord: [0.98, 0.52, 0.24], dedans: [0.58, 0.12, 0.07] };

function matiere() {
  const m = new THREE.ShaderMaterial({
    name: 'silhouette',
    uniforms: { uForce: { value: 0 }, uBord: { value: new THREE.Vector3(...LUEUR.bord) }, uDedans: { value: new THREE.Vector3(...LUEUR.dedans) } },
    vertexShader: /* glsl */`
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec3 aSmooth; varying vec3 vN; varying vec3 vV;
      void main() {
        #include <beginnormal_vertex>
        if (dot(aSmooth, aSmooth) > 0.01) objectNormal = aSmooth;      // la même normale lissée que le contour : un seul trait par corps, pas un par touffe
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vN = transformedNormal; vV = -mvPosition.xyz;
      }`,
    fragmentShader: /* glsl */`
      uniform float uForce; uniform vec3 uBord, uDedans; varying vec3 vN; varying vec3 vV;
      void main() {
        float bord = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        gl_FragColor = vec4(mix(uDedans, uBord, smoothstep(0.7, 0.93, bord)) * uForce, 1.0);
        #include <colorspace_fragment>
      }`,
    depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.FrontSide,
    // « transparent » l'enverrait après tout le monde : on garde le mélange, mais à sa place dans l'ordre
    transparent: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  m.toneMapped = false;
  return m;
}

/** @param {THREE.Object3D} heros le groupe du héros : il passe en tête des dessins */
export function createSilhouettes(heros) {
  const mat = matiere();
  heros.traverse((o) => { if (o.isMesh) o.renderOrder = PREMIER; });
  return {
    /** Prépare la silhouette d'un corps animé (caché tant qu'on ne la demande pas). */
    pour(groupe) {
      const siennes = [];
      groupe.traverse((o) => { if (o.isSkinnedMesh && o.material?.userData?.flash) siennes.push(o); });
      const doubles = siennes.map((o) => {
        const s = new THREE.SkinnedMesh(o.geometry, mat);
        s.name = 'silhouette'; s.bindMode = o.bindMode; s.bind(o.skeleton, o.bindMatrix);
        s.frustumCulled = false; s.renderOrder = ENSUITE; s.visible = false; s.castShadow = s.receiveShadow = false; s.boundingSphere = o.boundingSphere;
        s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale);
        o.parent.add(s);
        return s;
      });
      return {
        /** 0 : rien (et aucun dessin) ; 1 : pleine lueur. Une seule cible à la fois. */
        montre(k) { const oui = k > 0.01; if (oui) mat.uniforms.uForce.value = k; for (const s of doubles) s.visible = oui; },
      };
    },
    dispose() { mat.dispose(); },
  };
}
