// Planches du bestiaire :  node scripts/shot.mjs demo/betes.js --out test-output/betes --size 1500x1000
// planche (au repos), planche-attaque (l'annonce de leur grosse attaque), yeux (les têtes), et les trois chefs à côté d'un repère de 1,80 m.
import * as THREE from 'three';
import { createBete, chargeBetes, ESPECES_DESSINEES } from '../src/render/betes/index.js';
import { BESTIAIRE } from '../src/core/bestiaire.js';
import { page, vue, pret, scene } from './betes-studio.js';

const map = { height: () => 0 }, DT = 1 / 60;
const effets = () => ({ etourdi: null, racine: null, ralenti: null, brule: null, poison: null });
/** Une bête posée au centre, amenée à l'instant voulu : f(m, t) règle le monstre. */
export function pose(espece, duree, f, hero = { x: 1.5, z: 4, alive: true }) {
  const F = BESTIAIRE[espece], m = { id: 1, espece, x: 0, z: 0, yaw: 0, size: (F.taille[0] + F.taille[1]) / 2, coat: 0, mode: 'chase', haut: F.hauteur, effets: effets(), hurtT: 9, deadT: 0 };
  const b = createBete(m), state = { map, hero };
  scene.add(b.group);
  for (let t = 0; t < duree; t += DT) { f(m, t); b.update(DT, m, state); }
  return { m, b, F, h: b.hauteur + F.hauteur };
}
/** La technique la plus parlante de l'espèce, arrêtée juste avant le coup. */
function annonce(m, t) {
  const F = BESTIAIRE[m.espece], d = Object.values(F.techniques)[0];
  if (d) { m.technique ??= { id: d.id, def: d, t: 0, delai: d.delai, course: null, canal: 0 }; m.technique.t = Math.max(0, t - 0.4); } else { m.bite ??= { t: 0, hitAt: F.impact, dur: F.dureeGeste }; m.bite.t = Math.max(0, t - 0.4); }
}
const avantLeCoup = (e) => { const F = BESTIAIRE[e], d = Object.values(F.techniques)[0]; return 0.4 + (d ? d.delai * 0.62 : F.impact * 0.66); };

const planche = (nom, f, duree) => ({ name: nom, run() {
  page();
  ESPECES_DESSINEES.forEach((e, i) => {
    const { b, h } = pose(e, duree(e), f), d = Math.max(h, b.rayon * 1.5);
    vue(i % 4, Math.floor(i / 4), 4, 4, [d * 2.0, h * 0.55 + d * 0.75, d * 2.9], [0, h * 0.5, 0], 27, `${BESTIAIRE[e].nom} — ${b.hauteur.toFixed(1)} m`);
    b.dispose();
  });
} });

const tetes = { name: 'yeux', run() {
  page(); const p = new THREE.Vector3();
  ESPECES_DESSINEES.forEach((e, i) => {
    const { b, m } = pose(e, 1.2, (w) => { w.mode = 'alert'; }, { x: 0.4, z: 6, alive: true });
    if (b.corps) { const E = b.corps.E, o = E.os[E.numero[{ renard: 'Head', cerf: 'Head', cerf_givre: 'Head', vouivre: 'Face' }[e] || 'Head']]; b.corps.sq.point(E.numero[o.nom], o.x, o.y, o.z, p); b.corps.group.updateMatrixWorld(true); p.applyMatrix4(b.corps.group.matrixWorld); } else b.rig.bones.head.getWorldPosition(p);
    const k = { roi_vesse: 1.7, vouivre: 1.5, yeti: 1.1, champignon: 0.9, crane_errant: 0.85, spectre: 0.9, grenouille: 0.75 }[e] || 0.5 * m.size;
    vue(i % 4, Math.floor(i / 4), 4, 4, [p.x + k * 1.6, p.y + k * 0.75, p.z + k * 4.4], [p.x, p.y + k * 0.12, p.z + k * 0.2], 24, BESTIAIRE[e].nom);
    b.dispose();
  });
} };

/** Un chef et, à sa gauche, une silhouette de 1,80 m. */
const chef = (e) => ({ name: `chef-${e}`, run() {
  page();
  const homme = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.28, 6, 14), new THREE.MeshToonMaterial({ color: 0xd8b27a })); homme.position.y = 0.9; homme.castShadow = true; scene.add(homme);
  const regle = new THREE.GridHelper(20, 20, 0x2f3d30, 0x3d4d3e); regle.position.y = 0.005; scene.add(regle);
  for (const [i, f, t] of [[0, () => {}, 1.4], [1, annonce, avantLeCoup(e)]]) {
    const { b, h } = pose(e, t, f), d = Math.max(h, 2.6) * (e === 'vouivre' ? 1.15 : 1); homme.position.set(-(b.rayon + 1.1), 0.9, e === 'vouivre' ? 1.6 : 0.4);
    vue(0, i, 1, 2, [d * 0.9, h * 0.3 + d * 0.35, d * 2.9], [-0.5, h * (e === 'vouivre' ? 0.62 : 0.52), 0], 27, i ? 'Il annonce son attaque' : `${BESTIAIRE[e].nom} : ${b.hauteur.toFixed(1)} m · repère : 1,80 m`);
    b.dispose();
  }
  homme.removeFromParent(); regle.removeFromParent();
} });

chargeBetes().then(() => pret([planche('planche', (m) => { m.mode = 'idle'; }, () => 1.3), planche('planche-attaque', annonce, avantLeCoup), tetes, ...['croc_gris', 'roi_vesse', 'vouivre'].map(chef)]));
