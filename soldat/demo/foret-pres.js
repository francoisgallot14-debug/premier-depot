// Gros plans : chaque sorte d'objet vue de près, pour juger le dessin.
import './foret.js';
const { stage, foret, map_: map } = globalThis;
const cam = stage.camera;
const { shared } = globalThis.partage;
/** Regarde (x,z,hauteur) depuis l'angle a (degrés), à la distance d et à la hauteur h. */
function plan(o, h, a, d, hy, fov = 40) {
  const r = (a * Math.PI) / 180, x = o.x - Math.sin(r) * d, z = o.z - Math.cos(r) * d, y = map.height(o.x, o.z);
  cam.fov = fov; cam.position.set(x, y + hy, z); cam.lookAt(o.x, y + h, o.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  shared.uTime.value = 12; shared.uFade.value = 0; shared.uHero.value.set(o.x + 40, 1, o.z);
  const hx = shared.uHero.value; hx.set(o.x, y - 40, o.z);
  stage.follow(o.x, y, o.z); foret.update(0.016, o.x, o.z, cam); stage.render();
}
const V = map.zone.veilleuse;
const libre = (l, f = () => true) => l.filter((q) => Math.hypot(q.x, q.z) < 60 && Math.hypot(q.x - V.x, q.z - V.z) > 20 && f(q)).sort((p, q) => map.gladeDistance(p.x, p.z) - map.gladeDistance(q.x, q.z));
const vues = {};
for (const type of ['chene', 'sapin', 'bouleau']) {
  const l = libre(map.trees, (t) => t.type === type);
  [0, 3, 7].forEach((k, i) => { vues[`${type}-${i}`] = () => { const t = l[k], g = map.glades.reduce((a, b) => (Math.hypot(a.x - t.x, a.z - t.z) < Math.hypot(b.x - t.x, b.z - t.z) ? a : b)); plan(t, 5.2, (Math.atan2(t.x - g.x, t.z - g.z) * 180) / Math.PI, 13, 3.2, 52); }; });
  vues[`${type}-pied`] = () => plan(l[1], 0.9, 200, 4.2, 2, 45);
}
libre(map.rocks).slice(0, 3).forEach((r, i) => { vues[`rocher-${i}`] = () => plan(r, 0.4, 20 + i * 90, 4.5, 2.2); });
vues.souche = () => plan(libre(map.stumps)[0], 0.4, 60, 3.6, 2.2);
vues.herbe = () => plan({ x: 3, z: 4.6 }, 0.2, 20, 4, 1.8);
vues.sousbois = () => plan({ x: -9, z: -13 }, 0.2, 120, 4.5, 2.2);
vues.sentier = () => plan({ x: 3, z: 14.5 }, 0.1, 10, 5, 3);
vues.fleurs = () => plan({ x: 18.5, z: -23 }, 0.1, 100, 4.5, 2);
window.__shots = Object.entries(vues).filter(([n]) => !globalThis.__seules || globalThis.__seules.includes(n)).map(([name, run]) => ({ name, run: async () => run() }));
stage.scene.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; });
