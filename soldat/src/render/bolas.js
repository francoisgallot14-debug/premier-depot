// Les bolas : trois pierres au bout de cordes. Elles tournoient en vol, puis s'enroulent autour des pattes du loup
// tant qu'il est ralenti. Deux objets en tout, dessinés seulement quand ils servent.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { characterMaterial } from './materials.js';

const PIERRE = new THREE.Color(0x8d8f98), PIERRE2 = new THREE.Color(0x6c6f7a), CORDE = new THREE.Color(0xd8b06a), CUIR = new THREE.Color(0x8a4a2a);

function peint(g, c, bas = c) {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, col = new Float32Array(p.count * 3), t = new THREE.Color();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i++) { t.copy(bas).lerp(c, (p.getY(i) - min.y) / (max.y - min.y || 1)); col.set([t.r, t.g, t.b], i * 3); }
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  n.deleteAttribute('uv');
  return n;
}
/** Pierre cerclée de cuir, posée en (x, y, z). */
function pierre(x, y, z, r, tour) {
  const s = peint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.88, 1), PIERRE, PIERRE2);
  const l = peint(new THREE.TorusGeometry(r * 0.93, r * 0.2, 4, 12).rotateY(tour), CUIR);
  return [s.translate(x, y, z), l.translate(x, y, z)];
}
function enVol() {
  const l = [peint(new THREE.IcosahedronGeometry(0.045, 0), CUIR)];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, R = 0.42;
    l.push(peint(new THREE.CylinderGeometry(0.016, 0.016, R, 5).translate(0, R / 2, 0).rotateZ(Math.PI / 2).rotateY(a), CORDE));
    l.push(...pierre(-Math.cos(a) * R, 0, Math.sin(a) * R, 0.1, a));
  }
  return mergeGeometries(l);
}
function enroulees() {
  const l = [];
  for (const [r, y, inc] of [[0.27, 0, 0.16], [0.29, 0.07, -0.2], [0.26, 0.13, 0.1]]) {
    l.push(peint(new THREE.TorusGeometry(r, 0.019, 5, 20).rotateX(Math.PI / 2 + inc).scale(0.82, 1, 1.35).translate(0, y, 0), CORDE));
  }
  for (const [a, y] of [[0.5, -0.05], [2.5, 0.02], [4.4, -0.08]]) l.push(...pierre(Math.cos(a) * 0.27, y, Math.sin(a) * 0.42, 0.085, a));
  return mergeGeometries(l);
}

export function createBolas(scene, map) {
  const mat = characterMaterial({ rim: 0.25 });
  const vol = new THREE.Mesh(enVol(), mat), prise = new THREE.Mesh(enroulees(), mat);
  vol.name = 'bolas'; prise.name = 'bolas-enroulees';
  vol.castShadow = prise.castShadow = false;
  vol.visible = prise.visible = false;
  vol.frustumCulled = prise.frustumCulled = false;
  scene.add(vol, prise);
  let prisT = 0, id = null;
  return {
    /** Point où se trouvent les bolas en vol (pour la poussière), ou null. */
    get position() { return vol.visible ? vol.position : null; },
    update(dt, state) {
      const t = state.tirs[0], w = t && state.wolves.find((o) => o.id === t.targetId);
      vol.visible = !!w;
      if (w) {
        const k = Math.min(1, t.t / t.dur), x = t.x + (w.x - t.x) * k, z = t.z + (w.z - t.z) * k;
        const y0 = map.height(t.x, t.z) + 1.15, y1 = map.height(w.x, w.z) + 0.34;
        vol.position.set(x, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 0.35, z);
        vol.rotation.set(0.25, vol.rotation.y + dt * 24, 0.12);
        vol.scale.setScalar(0.55 + 0.6 * Math.min(1, k * 4));
      }
      const l = state.wolves.find((o) => o.slow && o.mode !== 'dead');
      prise.visible = !!l;
      if (!l) { id = null; return; }
      if (l.id !== id) { id = l.id; prisT = 0; }
      prisT += dt;
      const serre = 1 + 0.9 * Math.exp(-prisT * 11) - 0.18 * Math.exp(-prisT * 5) * Math.sin(prisT * 26);   // elles se serrent d'un coup
      const fin = Math.min(1, l.slow.t * 5);
      const pas = Math.sin(state.time * 13) * Math.min(1, l.speed / 2);
      prise.position.set(l.x, map.height(l.x, l.z) + (0.17 + 0.02 * pas) * l.size, l.z);
      prise.rotation.set(0.05 * pas, l.yaw + 6 * Math.exp(-prisT * 9), 0.09 * pas);
      prise.scale.set(l.size * serre * fin, l.size * fin, l.size * serre * fin);
    },
    clear() { vol.visible = prise.visible = false; id = null; },
    dispose() { scene.remove(vol, prise); vol.geometry.dispose(); prise.geometry.dispose(); mat.dispose(); },
  };
}
