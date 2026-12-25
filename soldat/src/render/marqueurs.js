// Les petites flammes au-dessus des têtes : dorée (une quête à prendre), bleue (à rendre ou à qui parler), grise (en cours).
// Un seul appel de dessin. Les dessins sont ceux de l'interface (ui/icons.js).
import * as THREE from 'three';
import { flamme } from '../ui/icons.js';

const PLACES = 8, COTE = 128, GENRES = ['doree', 'bleue', 'grise'];

/** Les trois flammes côte à côte. Elles se dessinent dès que le navigateur les a lues. */
function planche() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = COTE * GENRES.length; c.height = COTE;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  GENRES.forEach((g, i) => {
    const im = new Image();
    im.onload = () => { x.drawImage(im, i * COTE + 6, 6, COTE - 12, COTE - 12); t.needsUpdate = true; };
    im.src = `data:image/svg+xml;utf8,${encodeURIComponent(flamme(g).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${COTE}" height="${COTE}" `))}`;
  });
  return t;
}

export function createMarqueurs(scene) {
  const g = new THREE.InstancedBufferGeometry(), image = planche(), temps = { value: 0 };
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(PLACES * 4), 4).setUsage(THREE.DynamicDrawUsage), aG = new THREE.InstancedBufferAttribute(new Float32Array(PLACES), 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP); g.setAttribute('aG', aG); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { uImage: { value: image }, uT: temps },
    vertexShader: /* glsl */`attribute vec4 aP; attribute float aG; uniform float uT; varying vec2 vUv; varying float vA;
      void main() {
        vec4 v = viewMatrix * vec4(aP.x, aP.y + 0.05 * sin(uT * 2.2 + aP.x), aP.z, 1.0); float d = -v.z;
        // elle garde une taille lisible au loin, sans grossir de près
        float t = aP.w * clamp(d * 0.085, 0.62, 1.9);
        v.xy += vec2(position.x * t * (1.0 + 0.04 * sin(uT * 5.0 + aP.z)), position.y * t);
        vUv = vec2((position.x + 0.5 + aG) / 3.0, position.y); vA = smoothstep(34.0, 28.0, d) * smoothstep(1.2, 2.4, d);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`uniform sampler2D uImage; varying vec2 vUv; varying float vA;
      void main() { vec4 c = texture2D(uImage, vUv); if (c.a * vA < 0.02) discard; gl_FragColor = vec4(c.rgb, c.a * vA);
#include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'marqueurs'; mesh.frustumCulled = false; mesh.renderOrder = 7;
  scene.add(mesh);
  let n = 0;
  return {
    mesh,
    /** Recommence la liste, puis pose() pour chacune, puis fini(). */
    debut() { n = 0; },
    /** genre : 'nouvelle' | 'prete' | 'encours' (marqueur() du cœur) ; y : le bas de la flamme. */
    pose(genre, x, y, z, taille = 0.5) {
      if (n >= PLACES || !genre) return;
      aP.setXYZW(n, x, y, z, taille); aG.setX(n, genre === 'prete' ? 1 : genre === 'encours' ? 2 : 0); n++;
    },
    fini() { g.instanceCount = n; mesh.visible = n > 0; aP.needsUpdate = aG.needsUpdate = true; },
    update(dt) { temps.value = (temps.value + dt) % 1000; },
    dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); image.dispose(); },
  };
}
