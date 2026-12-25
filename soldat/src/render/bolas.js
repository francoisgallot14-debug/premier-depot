// Les bolas : trois pierres au bout de cordes. Elles tournoient en vol, puis s'enroulent autour des pattes de la bête
// tant qu'elle est ralentie. Deux appels de dessin en tout, seulement quand elles servent.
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

const MAX = 5;                   // avec le talent qui lance deux bolas, plusieurs monstres peuvent en porter
export function createBolas(scene, map, monstre = (state, id) => (state.mobs || state.wolves).find((o) => o.id === id)) {
  const mat = characterMaterial({ rim: 0.25 });
  const vol = new THREE.InstancedMesh(enVol(), mat, MAX), prise = new THREE.InstancedMesh(enroulees(), mat, MAX);
  vol.name = 'bolas'; prise.name = 'bolas-enroulees';
  for (const m of [vol, prise]) { m.castShadow = false; m.visible = false; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
  const o3 = new THREE.Object3D(), tenus = Array.from({ length: MAX }, () => ({ id: null, t: 0, vu: false }));
  let tour = 0;
  const pose = (m, i) => { o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); };
  const fini = (m, n) => { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; };
  /** Depuis quand ce monstre porte ses bolas : elles se serrent d'un coup au début. */
  function tenue(id, dt) {
    let l = null;
    for (let i = 0; i < MAX; i++) { if (tenus[i].id === id) { l = tenus[i]; break; } if (!l && tenus[i].id == null) l = tenus[i]; }
    if (!l) return 1;
    if (l.id !== id) { l.id = id; l.t = 0; }
    l.vu = true;
    return (l.t += dt);
  }
  return {
    update(dt, state) {
      let n = 0;
      tour += dt * 24;
      for (let i = 0; i < state.tirs.length && n < MAX; i++) {
        const t = state.tirs[i], w = t.genre === 'bolas' ? monstre(state, t.targetId) : null;
        if (!w) continue;
        const k = Math.min(1, t.t / t.dur), y0 = map.height(t.x, t.z) + 1.15, y1 = map.height(w.x, w.z) + 0.34;
        o3.position.set(t.x + (w.x - t.x) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * 0.35, t.z + (w.z - t.z) * k);
        o3.rotation.set(0.25, tour, 0.12); o3.scale.setScalar(0.55 + 0.6 * Math.min(1, k * 4));
        pose(vol, n++);
      }
      fini(vol, n);
      n = 0;
      for (let i = 0; i < MAX; i++) tenus[i].vu = false;
      const l = state.mobs || state.wolves;
      for (let i = 0; i < l.length && n < MAX; i++) {
        const w = l[i], r = w.effets ? w.effets.ralenti : w.slow;
        if (!r || w.mode === 'dead' || (w.effets && r.sort !== 'bolas')) continue;
        const t = tenue(w.id, dt), L = Math.max(w.size, (w.rayon || 0.5) * 1.8), serre = 1 + 0.9 * Math.exp(-t * 11) - 0.18 * Math.exp(-t * 5) * Math.sin(t * 26);   // elles se serrent d'un coup
        const fin = Math.min(1, r.t * 5), pas = Math.sin(state.time * 13) * Math.min(1, w.speed / 2);
        o3.position.set(w.x, map.height(w.x, w.z) + (0.17 + 0.02 * pas) * L, w.z);
        o3.rotation.set(0.05 * pas, w.yaw + 6 * Math.exp(-t * 9), 0.09 * pas); o3.scale.set(L * serre * fin, L * fin, L * serre * fin);
        pose(prise, n++);
      }
      fini(prise, n);
      for (let i = 0; i < MAX; i++) if (!tenus[i].vu) tenus[i].id = null;
    },
    clear() { vol.visible = prise.visible = false; vol.count = prise.count = 0; for (const t of tenus) t.id = null; },
    dispose() { scene.remove(vol, prise); vol.geometry.dispose(); prise.geometry.dispose(); vol.dispose(); prise.dispose(); mat.dispose(); },
  };
}
