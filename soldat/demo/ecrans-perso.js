// Les écrans du personnage (titre, création, fiche) avec un personnage d'essai et de vraies vignettes.
//   node scripts/shot.mjs demo/ecrans-perso.js --out test-output/ecrans-perso --size 390x844      (et 844x390)
//   en ouvrant la page avec #fiche, #creation ou #titre, on peut tout essayer à la main.
import * as THREE from 'three';
import style from '../src/ui/style.css';
import stylePerso from '../src/ui/personnage.css';
import { createTitre } from '../src/ui/titre.js';
import { createCreation } from '../src/ui/creation.js';
import { createFiche } from '../src/ui/fiche.js';
import { OBJETS, baseDe } from '../src/core/objets.js';
import { RARETES } from '../src/core/data.js';
import { personnageParDefaut, trouveChoix, valide } from '../src/core/perso.js';
import { createStage } from '../src/render/scene.js';
import { shared } from '../src/render/materials.js';
import { chargeHumains, pieceDe } from '../src/render/humains/index.js';
import { prepare, createLibre } from '../test-output/libre/perso-libre.js';
import { peint } from './interface-decor.js';

document.head.append(Object.assign(document.createElement('style'), { textContent: style + stylePerso }));
const canvas = document.getElementById('c'), root = document.getElementById('ui');
const foret = Object.assign(document.createElement('canvas'), { style: 'position:fixed;inset:0;width:100%;height:100%' });
canvas.after(foret);
const attends = (ms) => new Promise((r) => setTimeout(r, ms));

// ───────── Un petit studio, en attendant src/render/studio.js ─────────
const stage = createStage(canvas, { quality: 'belle', renderer: { preserveDrawingBuffer: true } }), { scene, renderer, sun } = stage;
scene.fog = null;
const ciel = scene.getObjectByName('ciel');
if (ciel) ciel.visible = false;
const fond = document.createElement('canvas');
fond.width = fond.height = 256;
{ const x = fond.getContext('2d'), g = x.createRadialGradient(128, 90, 8, 128, 120, 185); g.addColorStop(0, '#6b7770'); g.addColorStop(0.5, '#3f4a48'); g.addColorStop(1, '#1d2424'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
const fondTex = new THREE.CanvasTexture(fond);
fondTex.colorSpace = THREE.SRGBColorSpace;
const sol = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.4 }));
sol.receiveShadow = true;
scene.add(sol);
Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4 });
sun.shadow.camera.updateProjectionMatrix();
sun.target.position.set(0, 1, 0);
sun.target.updateMatrixWorld();
sun.position.set(0.5, 0.92, 0.62).normalize().multiplyScalar(30).add(sun.target.position);

const cam = new THREE.PerspectiveCamera(16, 1, 0.5, 80);
const CADRES = { corps: [0.93, 2.02], visage: [1.6, 0.56], buste: [1.45, 0.8] };   // hauteur visée, mètres visibles
const vue = { zone: { x: 0, y: 0, w: innerWidth, h: innerHeight }, cadre: 'corps', tour: 0.3, zoom: 1 };
let modele = null, dernier = 0;
function rend() {
  const W = innerWidth, H = innerHeight, { zone: z } = vue, [y, haut] = CADRES[vue.cadre];
  const metres = haut / (vue.zoom * Math.min(z.h, z.w * 1.65)) * H, d = metres / 2 / Math.tan(cam.fov * Math.PI / 360);
  cam.aspect = W / H;
  cam.position.set(0, y + 0.12, d);
  cam.lookAt(0, y, 0);
  cam.setViewOffset(W, H, W / 2 - (z.x + z.w / 2), H / 2 - (z.y + z.h / 2), W, H);
  shared.uHero.value.set(0, 1, 0); shared.uEye.value.copy(cam.position);
  if (modele) modele.group.rotation.y = vue.tour;
  scene.background = fondTex;
  renderer.render(scene, cam);
}
const COIFFES = { rase: 'Buzzed', courts: 'Buzzed', mi_longs: 'Long', longs: 'Long', tresse: 'Long', queue: 'Long', chignon: 'Buns' };
const TENUES = { soldat: { tenue: 'paysan' }, rodeur: { tenue: 'rodeur' }, mage: { tenue: 'paysan', variante: '_3' } };
function armeFortune(famille) {
  const bois = new THREE.MeshToonMaterial({ color: 0x8a5a30 }), g = new THREE.Group(), clair = new THREE.MeshToonMaterial({ color: 0xffb43c, emissive: 0x7a3a00 });
  if (famille === 'baton') g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 1.65, 8), bois), new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 1).translate(0, 0.86, 0), clair));
  else g.add(new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.017, 6, 28, 1.9).rotateZ(-0.95).translate(-0.72, 0, 0), bois), new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1.17, 4).translate(-0.3, 0, 0), clair));
  return g;
}
async function fabrique(perso, classe) {
  const m = await createLibre({
    ...TENUES[classe], genre: perso.genre, capuche: false, armes: classe === 'soldat' ? 'cuir' : null, barbe: /courte|longue|bouc/.test(perso.barbe),
    cheveux: COIFFES[perso.cheveux] || 'SimpleParted', couleurCheveux: trouveChoix(perso, 'couleurCheveux')?.couleur || 0x5a3a22,
    peau: new THREE.Color(trouveChoix(perso, 'peau')?.couleur || '#ffffff').multiplyScalar(1.12),
  });
  m.poser('repos');
  if (classe !== 'soldat') {            // un arc ou un bâton de fortune, dans la main droite
    const g = armeFortune(classe === 'mage' ? 'baton' : 'arc');
    m.group.updateMatrixWorld(true);
    const p = m.os.middle_01_r.getWorldPosition(new THREE.Vector3());
    g.position.copy(p).add(new THREE.Vector3(0.01, classe === 'mage' ? 0.12 : 0, 0.03));
    g.rotation.y = 1.2;
    m.group.add(g);
  }
  return m;
}
async function montre(perso, classe) {
  const n = ++dernier, m = await fabrique(perso, classe);
  if (n !== dernier) return;
  modele?.group.removeFromParent();
  modele = m;
  scene.add(m.group);
  rend();
}

// ───────── Vignettes et portraits ─────────
const cible = new THREE.WebGLRenderTarget(160, 160, { samples: 4, colorSpace: THREE.SRGBColorSpace });
/** Dessine la scène dans un carré à part et en fait une image. */
function photo(camera) {
  renderer.setRenderTarget(cible);
  renderer.setClearColor(0x000000, 0);
  scene.background = null;
  renderer.clear();
  renderer.render(scene, camera);
  const px = new Uint8Array(160 * 160 * 4), c = document.createElement('canvas'), x = (c.width = c.height = 160, c.getContext('2d')), im = x.createImageData(160, 160);
  renderer.readRenderTargetPixels(cible, 0, 0, 160, 160, px);
  for (let y = 0; y < 160; y++) im.data.set(px.subarray((159 - y) * 640, (160 - y) * 640), y * 640);
  for (let i = 0; i < im.data.length; i += 4) for (let k = 0; k < 3; k++) { const v = im.data[i + k] / 255; im.data[i + k] = 255 * (v <= 0.0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); }
  x.putImageData(im, 0, 0);
  renderer.setRenderTarget(null);
  return c.toDataURL('image/webp', 0.85);
}
const seul = (g, f) => { const avant = modele?.group.visible; if (modele) modele.group.visible = false; sol.visible = false; scene.add(g); const r = f(); g.removeFromParent(); sol.visible = true; if (modele) modele.group.visible = avant; return r; };
const images = new Map();
async function image(objet) {
  if (!images.has(objet.base)) {
    let p = null;
    const f = baseDe(objet).famille;
    try { p = f === 'arc' || f === 'baton' ? { group: armeFortune(f), boite: new THREE.Box3(new THREE.Vector3(-0.1, -0.7, 0), new THREE.Vector3(0.1, 0.7, 0)), emplacement: 'arme' } : pieceDe(objet); } catch { /* pas encore sculpté */ }
    if (!p) { images.set(objet.base, null); return null; }
    const t = p.boite.getSize(new THREE.Vector3()), long = p.emplacement === 'arme', r = (long ? t.y : Math.max(t.x, t.y)) * (p.mesh ? long ? 0.36 : 0.56 : 0.6);
    p.group.rotation.set(0.12, long ? 0 : 0.4, long ? -0.7 : 0);
    const o = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 20);
    o.position.z = 8;
    images.set(objet.base, seul(p.group, () => photo(o)));
  }
  return images.get(objet.base);
}
const portraits = new Map();
async function portrait(perso) {
  const cle = JSON.stringify(perso);
  if (!portraits.has(cle)) {
    const m = await fabrique(perso, perso.classe || 'soldat'), c = new THREE.PerspectiveCamera(9, 1, 0.5, 30);
    c.position.set(0, 1.66, 3.6); c.lookAt(0, 1.63, 0);
    shared.uEye.value.copy(c.position);
    m.group.rotation.y = 0.35;
    portraits.set(cle, seul(m.group, () => photo(c)));
  }
  return portraits.get(cle);
}

// ───────── Des données d'essai ─────────
const jour = 864e5, gens = {
  a: { genre: 'homme', cheveux: 'raie', couleurCheveux: 'chatain', barbe: 'courte', peau: 'clair' },
  b: { genre: 'femme', cheveux: 'longs', couleurCheveux: 'blond', peau: 'peche' },
  c: { genre: 'femme', cheveux: 'chignon', couleurCheveux: 'roux', peau: 'porcelaine' },
};
let parties = [
  { id: 'a', perso: { ...gens.a, nom: 'Aubert' }, classe: 'soldat', niveau: 7, zone: 'marais', date: Date.now() - 1000 },
  { id: 'b', perso: { ...gens.b, nom: 'Ysolde des Joncs' }, classe: 'rodeur', niveau: 12, zone: 'cols', date: Date.now() - 3 * jour },
  { id: 'c', perso: { ...gens.c, nom: 'Garance' }, classe: 'mage', niveau: 3, zone: 'foret', date: Date.now() - 40 * jour },
  null,
];
const RANGS = Object.keys(RARETES), OBJ = Object.values(OBJETS);
let uid = 1;
const objet = (o, score, r = 0) => ({ uid: uid++, base: o.id, score, rarete: RANGS[r] });
const par = (emplacement, n) => OBJ.filter((o) => o.emplacement === emplacement)[n];
const partie = { perso: valide({ ...gens.a, nom: 'Aubert' }), classe: 'soldat', niveau: 7, xp: 640, xpMax: 1100, equipement: {}, sac: [] };
for (const [e, n, s, r] of [['tete', 1, 24, 1], ['epaules', 0, 21, 0], ['torse', 2, 31, 2], ['mains', 1, 22, 0], ['cou', 0, 18, 0], ['taille', 2, 26, 1], ['jambes', 1, 20, 0], ['pieds', 2, 27, 1], ['arme', 2, 30, 2], ['bouclier', 1, 23, 0]]) partie.equipement[e] = objet(par(e, n), s, r);
partie.equipement.dos = null;
for (const [e, n, s, r] of [['dos', 0, 22, 0], ['tete', 2, 33, 2], ['mains', 2, 28, 1], ['pieds', 1, 19, 0], ['torse', 1, 25, 0], ['arme', 3, 41, 3], ['bouclier', 3, 29, 1], ['epaules', 1, 27, 1], ['cou', 1, 17, 0], ['taille', 1, 20, 0], ['jambes', 2, 28, 1], ['tete', 0, 14, 0], ['dos', 1, 26, 1], ['arme', 1, 24, 0]]) partie.sac.push(objet(par(e, n), s, r));
partie.sac.splice(4, 0, objet(OBJETS.arc_affut, 35, 2));

const journal = window.__journal = [];
const note = (t) => (...a) => { journal.push([t, ...a]); };

const tourne = (dx) => { vue.tour += dx * 0.012; rend(); }, zoom = (f) => { vue.zoom = Math.max(0.8, Math.min(2.2, vue.zoom * f)); rend(); };
const zone = (z) => { vue.zone = z; rend(); };
const titre = createTitre(root, {
  parties: () => parties, portrait: (p) => portrait(valide(p) && { ...valide(p), classe: parties.find((x) => x?.perso === p)?.classe }),
  surJoue: note('joue'), surNouveau: (i) => { note('nouveau')(i); titre.ferme(); va('creation'); },
  surEfface: (id) => { note('efface')(id); parties = parties.map((p) => (p?.id === id ? null : p)); },
  surCopie: () => JSON.stringify({ jeu: 'petit-soldat', version: 2, perso: gens.a, niveau: 7, sac: partie.sac }),
  surColle: (i, t) => { if (!/petit-soldat/.test(t)) return false; parties[i] = { id: `n${i}`, perso: { ...gens.a, nom: 'Edern' }, classe: 'soldat', niveau: 7, zone: 'foret', date: Date.now() }; return true; },
});
const creation = createCreation(root, {
  surChange: (p, c) => { window.__pret = montre(p, c); }, surCadre: (c) => { vue.cadre = c; vue.zoom = 1; rend(); }, surTourne: tourne, surZoom: zoom, surZone: zone,
  surFini: (p, c) => { note('fini')(p, c); creation.ferme(); Object.assign(partie, { perso: p, classe: c }); va('fiche'); }, surAnnule: () => { note('annule')(); creation.ferme(); va('titre'); },
});
const fiche = createFiche(root, {
  lis: () => partie, image,
  surEquipe: (n) => { const i = partie.sac.findIndex((o) => o.uid === n), o = partie.sac[i], e = baseDe(o).emplacement, avant = partie.equipement[e]; note('equipe')(n); if (avant) partie.sac[i] = avant; else partie.sac.splice(i, 1); partie.equipement[e] = o; return { ok: true }; },
  surRetire: (e) => { note('retire')(e); partie.sac.push(partie.equipement[e]); partie.equipement[e] = null; return { ok: true }; },
  surJette: (n) => { note('jette')(n); partie.sac = partie.sac.filter((o) => o.uid !== n); return { ok: true }; },
  surTourne: tourne, surZoom: zoom, surZone: zone, surFerme: () => { note('ferme')(); va('titre'); }, surApparence: () => { note('apparence')(); fiche.ferme(); creation.ouvre({ perso: partie.perso, classe: partie.classe, premier: false }); },
});
async function va(nom) {
  for (const e of [titre, creation, fiche]) e.ferme();
  foret.style.display = nom === 'titre' ? '' : 'none';
  if (nom === 'titre') { peint(foret); titre.ouvre(); }
  if (nom === 'creation') creation.ouvre({ perso: gens.b, premier: true });
  if (nom === 'fiche') { vue.cadre = 'corps'; vue.zoom = 1; vue.tour = 0.3; fiche.ouvre(); await montre(partie.perso, partie.classe); }
}

const touche = (sel, n = 0, mot) => { const l = [...root.querySelectorAll(sel)].filter((b) => b.offsetParent && (!mot || b.textContent.includes(mot))); l[n].click(); };
const sens = innerHeight > innerWidth ? 'portrait' : 'paysage';
Object.assign(window, { __va: va, __vue: vue, __touche: touche, __partie: partie, __ecrans: { titre, creation, fiche }, __vide: () => { parties = [null, null, null, null]; } });
const PRISES = [
  ['titre', async () => { await va('titre'); await attends(1500); }],
  ['classe', async () => { await va('creation'); await attends(300); touche('.p-classe', 1); await attends(100); await window.__pret; }],
  ['apparence', async () => { touche('.p-gros', 0, 'Continuer'); await attends(100); touche('.p-onglet', 0, 'Cheveux'); await window.__pret; }],
  ['fiche', async () => { await va('fiche'); await attends(400); }],
  ['objet', async () => { touche('.p-poche', 8); }],
  ['objet-moins', async () => { touche('.p-poche', 0); }],
  ['objet-jeter', async () => { touche('.p-poche', 8); await attends(50); touche('.p-encre', 0, 'Jeter'); }],
  ['emplacement', async () => { touche('.p-etiquette .p-fermer'); await attends(50); touche('.p-colonne .p-arme'); }],
  ['teint', async () => { await va('creation'); touche('.p-gros'); await attends(50); touche('.p-onglet', 0, 'Teint'); await window.__pret; }],
  ['sans-nom', async () => { touche('.p-gros'); await attends(-300); }],
  ['effacer', async () => { await va('titre'); touche('.p-qui', 1); await attends(50); touche('.p-lien', 0, 'Effacer'); await attends(600); }],
  ['copier', async () => { touche('.p-encre', 0, 'Garder'); touche('.p-lien', 0, 'Copier'); }],
  ['premiere-fois', async () => { parties = [null, null, null, null]; await va('titre'); }],
  ['coller', async () => { touche('.p-lien', 0, 'Coller'); await attends(50); root.querySelector('textarea').value = 'bonjour'; touche('.p-encre', 0, 'Reprendre'); }],
];
prepare().then(async () => {
  for (const o of [...Object.values(partie.equipement), ...partie.sac]) if (o) await image(o);
  if (location.hash.length > 1) { va(location.hash.slice(1)); window.__ready = true; return; }
  window.__shots = PRISES.map(([name, run]) => ({ name: `${name}-${sens}`, run: async () => { await run(); await document.fonts.ready; await attends(750); if (foret.style.display) rend(); } }));
});
