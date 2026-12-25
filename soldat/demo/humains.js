// Démo des humains : planches de contrôle (npm run shot -- demo/humains.js).
import * as THREE from 'three';
import { createStage } from '../src/render/scene.js';
import { shared } from '../src/render/materials.js';
import { OBJETS } from '../src/core/objets.js';
import { valide } from '../src/core/perso.js';
import { chargeHumains, createHumain, pieceDe, pose } from '../src/render/humains/index.js';

export const stage = createStage(document.getElementById('c'), { quality: 'belle', renderer: { preserveDrawingBuffer: true } }), { scene, renderer, sun } = stage;
stage.resize(); stage.setTheme?.('foret');
const format = innerWidth / innerHeight;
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
export function planche(gens, { dos = 0, y = 0.95, champ = 15.5, ecart = 0.98, pas = 'repos', recul = 9, tour = null, rangs = 1, etage = 0, x = 0 } = {}) {
  studio(); la.forEach((c) => c.dispose()); la = gens.map((g, i) => { const t0 = performance.now(), c = createHumain(g), t = performance.now() - t0; console.info(i, c.triangles, 'triangles', t.toFixed(1), 'ms'); pose(c, g.pose || pas); if (g.regarde) c.regarde(...g.regarde); if (g.humeur) c.exprime(g.humeur, 1); if (g.flash) c.setFlash(g.flash); if (g.fond) c.setDissolve(g.fond); const n = Math.ceil(gens.length / rangs), k = i % n, r = Math.floor(i / n); c.group.position.set((k - (n - 1) / 2) * ecart, etage ? (0.5 - r) * etage : 0, etage ? r * 0.5 : -r * 1.6); c.group.rotation.y = (dos ? Math.PI : 0) + (tour ?? (i % 2 ? -0.35 : 0.35)); scene.add(c.group); return c; });
  const cam = new THREE.PerspectiveCamera(champ, format, 0.5, 60); cam.position.set(x, y + 0.25, recul); cam.lookAt(x, y, 0); shared.uHero.value.set(0, 1, 0); shared.uEye.value.copy(cam.position); renderer.render(scene, cam); return la;
}
export const GENS = [
  { perso: P({ genre: 'homme', cheveux: 'raie', couleurCheveux: 'brun', barbe: 'courte' }), equipement: ensemble('cuir', { sans: ['tete'] }) },
  { perso: P({ genre: 'femme', cheveux: 'longs', couleurCheveux: 'roux', peau: 'porcelaine' }), equipement: ensemble('affut', { famille: 'arc', sans: ['tete'] }) },
  { perso: P({ genre: 'homme', carrure: 'large', barbe: 'aucune', peau: 'hale' }), equipement: ensemble('plaques') },
  { perso: P({ genre: 'femme', cheveux: 'macarons', couleurCheveux: 'blanc', peau: 'brun' }), equipement: ensemble('givrelune', { famille: 'baton' }) },
  { perso: P({ genre: 'homme', cheveux: 'courts', peau: 'ebene' }), equipement: ensemble('encre', { famille: 'baton' }) },
  { perso: P({ genre: 'femme', cheveux: 'raie', couleurCheveux: 'noir' }), equipement: ensemble('nuit', { famille: 'arc' }) },
];
/** Des objets seuls, en rangées : { base, rarete }. */
export function vitrine(rangees, { haut = 1.5, dx = 0.62, tour = 0, champ = 20, y = 0, penche = 0 } = {}) {
  studio(); la.forEach((c) => c.dispose()); sol.visible = false; la = rangees.flatMap((objets, j) => objets.map((o, i) => { const c = pieceDe(o); c.group.position.set((i - (objets.length - 1) / 2) * dx, 1 + ((rangees.length - 1) / 2 - j) * haut, 0); c.group.rotation.set(0, tour, penche); scene.add(c.group); return c; }));
  const cam = new THREE.PerspectiveCamera(champ, format, 0.5, 60); cam.position.set(0, 1 + y, 9); cam.lookAt(0, 1 + y, 0); shared.uEye.value.copy(cam.position); renderer.render(scene, cam); sol.visible = true;
}
export const ARMES = {}; for (const f of ['epee', 'bouclier', 'arc', 'baton']) ARMES[f] = Object.values(OBJETS).filter((o) => o.famille === f).map((o) => ({ base: o.id, rarete: o.ensemble === 'legende' ? 'legendaire' : 'commun' }));
const V = (genre, o, plus) => ({ perso: P({ genre, ...o }), equipement: ensemble('depart', { sans: ['arme', 'bouclier'] }), ...plus });
export const VISAGES = [
  V('homme', { cheveux: 'raie', couleurCheveux: 'brun', barbe: 'courte', couleurYeux: 'bleu', peau: 'peche' }), V('femme', { cheveux: 'tresse', couleurCheveux: 'roux', peau: 'porcelaine', detail: 'taches', couleurYeux: 'vert' }), V('homme', { cheveux: 'boucles', couleurCheveux: 'noir', peau: 'ebene', visage: 'carre', barbe: 'bouc' }), V('femme', { cheveux: 'macarons', couleurCheveux: 'noir', peau: 'dore', visage: 'rond', yeux: 'amande' }),
  V('homme', { cheveux: 'longs', couleurCheveux: 'gris', barbe: 'longue', peau: 'hale', detail: 'cicatrice_oeil', visage: 'long' }), V('femme', { cheveux: 'boucles', couleurCheveux: 'chatain', peau: 'ambre', couleurYeux: 'miel' }), V('homme', { cheveux: 'rase', couleurCheveux: 'noir', barbe: 'naissante', peau: 'brun', sourcils: 'epais' }), V('femme', { cheveux: 'chignon', couleurCheveux: 'blond', peau: 'peche', detail: 'peinture', couleurYeux: 'gris' }),
];
export const pret = lance();
async function lance() {
  const t0 = performance.now(); await chargeHumains(); console.info('banque lue en', (performance.now() - t0).toFixed(0), 'ms');
  const large = format > 1;
  window.__shots = [
    { name: 'planche', run: () => planche(GENS, large ? { champ: 18, ecart: 0.92 } : { champ: 30, ecart: 0.95, rangs: 2 }) },
    { name: 'dos', run: () => planche(GENS, large ? { dos: 1, champ: 18, ecart: 0.92 } : { dos: 1, champ: 30, ecart: 0.95, rangs: 2 }) },
    { name: 'visages', run: () => planche(VISAGES, { champ: 7.2, y: 1.58, ecart: 0.46, tour: 0.16, rangs: 2, etage: 0.56 }) },
    { name: 'armes', run: () => vitrine([[...ARMES.epee, ...ARMES.bouclier], [...ARMES.arc, ...ARMES.baton]], { haut: 1.55, dx: 0.6, champ: 21, tour: 0.35 }) },
  ];
}
