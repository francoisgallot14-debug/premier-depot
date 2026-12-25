// Démo des humains : planches de contrôle (npm run shot -- demo/humains.js).
import * as THREE from 'three';
import { createStage } from '../src/render/scene.js';
import { shared } from '../src/render/materials.js';
import { OBJETS } from '../src/core/objets.js';
import { valide } from '../src/core/perso.js';
import { chargeHumains, createHumain, pieceDe, pose } from '../src/render/humains/index.js';

const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } }), { scene, renderer, sun } = stage;
stage.resize(); stage.setTheme?.('foret');
const format = innerWidth / innerHeight, veut = new URLSearchParams(location.search);
/** Tout un ensemble d'un coup. */
export const ensemble = (nom, { sans = [], famille = 'epee', rarete = 'commun', plus = {} } = {}) => { const e = {}; for (const o of Object.values(OBJETS)) if (o.ensemble === nom && !sans.includes(o.emplacement) && !e[o.emplacement] && (!o.famille || o.famille === famille || (o.famille === 'bouclier' && famille === 'epee'))) e[o.emplacement] = { base: o.id, score: 10, rarete }; for (const k in plus) e[k] = plus[k] && { base: plus[k], score: 10, rarete: OBJETS[plus[k]].ensemble === 'legende' ? 'legendaire' : rarete }; return e; };
export const P = (o) => valide({ cheveux: 'raie', ...o });
let sol = null;
function studio() {
  if (sol) return; scene.fog = null; scene.getObjectByName('ciel').visible = false; scene.background = new THREE.Color(0x3c464b); sol = new THREE.Mesh(new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x333c40 })); const o = new THREE.Mesh(sol.geometry, new THREE.ShadowMaterial({ opacity: 0.4 })); o.receiveShadow = true; o.position.y = 0.002; scene.add(sol, o);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.set(0, 1, 0); sun.target.updateMatrixWorld(); sun.position.set(0.5, 0.92, 0.62).normalize().multiplyScalar(30).add(sun.target.position); renderer.shadowMap.enabled = true; sun.castShadow = true;
}
let la = [];
/** Aligne des personnages et rend l'image. */
export function planche(gens, { dos = 0, y = 0.95, champ = 15.5, ecart = 0.98, pas = 'repos', recul = 9, tour = null, rangs = 1, x = 0 } = {}) {
  studio(); la.forEach((c) => c.dispose()); la = gens.map((g, i) => { const t0 = performance.now(), c = createHumain(g), t = performance.now() - t0; console.info(i, c.triangles, 'triangles', t.toFixed(1), 'ms'); pose(c, g.pose || pas); if (g.humeur) c.exprime(g.humeur, 1); const n = Math.ceil(gens.length / rangs), k = i % n, r = Math.floor(i / n); c.group.position.set((k - (n - 1) / 2) * ecart, 0, -r * 1.6); c.group.rotation.y = (dos ? Math.PI : 0) + (tour ?? (i % 2 ? -0.35 : 0.35)); scene.add(c.group); return c; });
  const cam = new THREE.PerspectiveCamera(champ, format, 0.5, 60); cam.position.set(x, y + 0.25, recul); cam.lookAt(x, y, 0); shared.uHero.value.set(0, 1, 0); shared.uEye.value.copy(cam.position); renderer.render(scene, cam);
}
export const GENS = [
  { perso: P({ genre: 'homme', cheveux: 'raie', couleurCheveux: 'brun', barbe: 'courte' }), equipement: ensemble('cuir', { sans: ['tete'] }) },
  { perso: P({ genre: 'femme', cheveux: 'longs', couleurCheveux: 'roux', peau: 'porcelaine' }), equipement: ensemble('affut', { famille: 'arc', sans: ['tete'] }) },
  { perso: P({ genre: 'homme', carrure: 'large', barbe: 'aucune', peau: 'hale' }), equipement: ensemble('plaques') },
  { perso: P({ genre: 'femme', cheveux: 'macarons', couleurCheveux: 'blanc', peau: 'brun' }), equipement: ensemble('givrelune', { famille: 'baton' }) },
  { perso: P({ genre: 'homme', cheveux: 'courts', peau: 'ebene' }), equipement: ensemble('encre', { famille: 'baton' }) },
  { perso: P({ genre: 'femme', cheveux: 'raie', couleurCheveux: 'noir' }), equipement: ensemble('nuit', { famille: 'arc' }) },
];
void pieceDe; void veut;
export const pret = lance();
async function lance() {
  const t0 = performance.now(); await chargeHumains(); console.info('banque lue en', (performance.now() - t0).toFixed(0), 'ms');
  const nu = [{ perso: P({ genre: 'homme' }) }, { perso: P({ genre: 'femme', cheveux: 'longs' }) }, { perso: P({ genre: 'homme', cheveux: 'courts' }), equipement: ensemble('depart') }, { perso: P({ genre: 'femme', cheveux: 'macarons' }), equipement: ensemble('depart', { famille: 'baton' }) }];
  const COUPES = ['rase', 'courts', 'raie', 'ebouriffes', 'boucles', 'mi_longs', 'longs', 'queue', 'tresse', 'chignon', 'macarons'], teintes = ['brun', 'blond', 'noir', 'chatain', 'roux', 'auburn'];
  const tetes = (genre) => COUPES.map((cheveux, i) => ({ perso: P({ genre, cheveux, couleurCheveux: teintes[i % 6] }) }));
  window.__shots = [...['homme', 'femme'].flatMap((g) => [0, 1].map((dos) => ({ name: `coupes-${g}${dos ? '-dos' : ''}`, run: () => planche(tetes(g).slice(0, 6), { champ: 5.4, y: 1.62, ecart: 0.42, dos }) })).concat([0, 1].map((dos) => ({ name: `coupes2-${g}${dos ? '-dos' : ''}`, run: () => planche(tetes(g).slice(5), { champ: 5.4, y: 1.62, ecart: 0.42, dos }) })))), { name: 'base', run: () => planche(nu) }, { name: 'base-dos', run: () => planche(nu, { dos: 1 }) }, { name: 'planche', run: () => planche(GENS, { champ: 17, ecart: 1 }) }, { name: 'dos', run: () => planche(GENS, { dos: 1, champ: 17, ecart: 1 }) }, { name: 'gros', run: () => planche(GENS.slice(0, 4), { champ: 6.2, y: 1.5, ecart: 0.62 }) }, { name: 'bas', run: () => planche(GENS.slice(0, 4), { champ: 6.2, y: 0.45, ecart: 0.62 }) }, { name: 'gros-dos', run: () => planche(GENS.slice(0, 4), { champ: 6.2, y: 1.5, ecart: 0.62, dos: 1 }) }];
}
