// Les vignettes : l'image d'un objet (sa vraie pièce 3D) et le portrait d'un personnage, sur fond transparent.
//
//   const v = createVignettes(stage)
//   v.objet(objet) → Promise<adresse d'image ou null>        objet : { base, … } ; la rareté n'y est pas dessinée, c'est l'interface qui la montre
//   v.portrait(perso, equipement) → Promise<adresse>         v.vide() : oublie tout (et rend la mémoire de la carte graphique)
//
// Elles se fabriquent une par une, quand le téléphone a un instant : la pièce, puis son dessin, puis l'image. Chacune n'est faite qu'une fois.
// L'adresse est une image « data: » : rien à libérer, elle survit même si la carte graphique perd sa mémoire.
import * as THREE from 'three';
import { OBJETS } from '../core/objets.js';
import { programmesPrets } from './attente.js';
import { shared } from './materials.js';
import { createHumain, pieceDe, pose } from './humains/index.js';
import { creeLumiere, eclaire, lampes, vise } from './studio.js';

const COTE = 192;                 // pixels : net à 56 px sur tous les écrans, et jusqu'à 90 px pour un portrait
const MARGE = 1.1;                // un peu d'air autour de l'objet
const PORTRAITS = 24;             // portraits gardés en mémoire

/** Comment présenter chaque emplacement : [penche, tourne, roule] en radians. `garde` : on ne montre que cette part du haut (un bâton entier serait illisible). `enfle` : mètres d'épaisseur en plus, comme un dessin qui force le trait. */
const PRISES = {
  tete: { tour: [0.16, 0.62, 0] }, cou: { tour: [0.42, 0.25, 0] }, epaules: { tour: [0.2, 0.5, 0] }, dos: { tour: [0.06, Math.PI * 0.86, 0] }, torse: { tour: [0.08, 0.42, 0] },
  mains: { tour: [0.3, 0.35, 0.95] }, taille: { tour: [0.38, 0.35, 0] }, jambes: { tour: [0.05, 0.42, 0] }, pieds: { tour: [0.3, 0.85, 0] },
  epee: { tour: [0, 0.45, -0.78], enfle: 0.004 }, arc: { tour: [0, 1.4, -0.7], enfle: 0.0075 }, baton: { tour: [0, 0.35, -0.7], garde: 0.46, enfle: 0.005 }, bouclier: { tour: [0.08, 0.5, 0] },
};

/**
 * Les pièces sont cousues sur un corps bras en croix : trop larges pour une petite image. On rabat les manches le long du corps, et on rapproche les deux épaulières.
 * (La géométrie n'appartient qu'à cette pièce : on peut la plier.)
 */
export function arrange(piece, enfle = 0) {
  const G = piece.mesh.geometry, P = G.attributes.position, S = G.attributes.aSmooth, axes = [P, G.attributes.normal, S], large = piece.boite.max.x;
  if (enfle) for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + S.getX(i) * enfle, P.getY(i) + S.getY(i) * enfle, P.getZ(i) + S.getZ(i) * enfle);
  if (piece.emplacement === 'epaules') { let vide = 9; for (let i = 0; i < P.count; i++) vide = Math.min(vide, Math.abs(P.getX(i))); if (vide > 0.03) for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) - Math.sign(P.getX(i)) * (vide - 0.012)); }
  if (piece.emplacement !== 'torse' || large < 0.4) return;
  let y0 = 0, n = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) > large * 0.75) { y0 += P.getY(i); n++; } y0 /= n;
  for (let i = 0; i < P.count; i++) {
    const s = Math.sign(P.getX(i)), d = Math.abs(P.getX(i)) - EPAULE, t = Math.min(1, Math.max(0, d / 0.1)), a = -s * RABAT * t * t * (3 - 2 * t), co = Math.cos(a), si = Math.sin(a); if (d <= 0 || P.getY(i) < y0 - 0.22 - Math.max(0, d - 0.12)) continue;   // plus bas : la jupe d'une robe
    const x = P.getX(i) - s * EPAULE, y = P.getY(i) - y0; P.setXY(i, s * EPAULE + x * co - y * si, y0 + x * si + y * co);
    for (let k = 1; k < 3; k++) { const u = axes[k].getX(i), w = axes[k].getY(i); axes[k].setXY(i, u * co - w * si, u * si + w * co); }
  }
}
const EPAULE = 0.185, RABAT = 1.12;       // mètres depuis le milieu du corps ; radians

/** Un moment de calme : après le dessin de l'image en cours, ou au plus tard dans 120 ms. */
const calme = () => new Promise((r) => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 120 }) : setTimeout(r, 12)));

/** @param {object} stage ce que rend createStage() */
export function createVignettes(stage) {
  const { renderer } = stage, images = new Map(), file = [];
  const scene = new THREE.Scene(), droite = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20), portraitiste = new THREE.PerspectiveCamera(10, 1, 0.5, 12), lumiere = creeLumiere(), lune = new THREE.Vector3(0.7, 0.35, -0.6).normalize();
  const cle = lampes(scene, { ombre: 512, champ: 1.3, force: 3.4, douce: 1.7 }), octets = new Uint8Array(COTE * COTE * 4), clair = new THREE.Color(), v = new THREE.Vector3(), boite = new THREE.Box2(), p2 = new THREE.Vector2();
  droite.position.z = 8; lumiere.uEclat3.value.setRGB(0.12, 0.12, 0.14);      // un bord clair : les pièces sombres se lisent sur le cuir du sac
  const prets = new Set();       // les sortes d'images dont les matières sont déjà préparées
  let cible = null, toile = null, encre = null, enCours = false, dernier = null, age = 0;

  function outils() {
    if (cible) return;
    cible = new THREE.WebGLRenderTarget(COTE, COTE, { samples: 4 });
    // three.js (r170) réserve les couleurs d'écran et la courbe de lumière à ces cibles-là : l'image est la même que sur la toile, sans recalcul
    cible.isXRRenderTarget = true; cible.texture.colorSpace = THREE.SRGBColorSpace; cible.texture.internalFormat = 'RGBA8'; cible.texture.generateMipmaps = false;
    toile = document.createElement('canvas'); toile.width = toile.height = COTE; encre = toile.getContext('2d', { willReadFrequently: true });
  }

  /** La première fois, la carte graphique prépare les matières de son côté : le jeu ne s'arrête pas pour l'attendre. */
  async function prepare(sorte, group, camera) {
    if (prets.has(sorte)) return; prets.add(sorte);
    const ombres = renderer.shadowMap.enabled; scene.add(group); renderer.shadowMap.enabled = true; renderer.compile(scene, camera); renderer.shadowMap.enabled = ombres; scene.remove(group); if (!await programmesPrets(renderer)) prets.delete(sorte);
  }
  /** Dessine le groupe dans la cible, sans toucher à la toile du jeu, puis lit les pixels sans attendre la carte graphique. */
  async function photo(group, camera, feu) {
    outils(); scene.add(group); camera.updateMatrixWorld(); vise(lumiere, camera, feu[0], feu[1], feu[2], feu[3], lune, 0.8);
    const avant = renderer.getRenderTarget(), ombres = renderer.shadowMap.enabled, expo = renderer.toneMappingExposure, alpha = renderer.getClearAlpha(), nettoie = renderer.autoClear; renderer.getClearColor(clair); p2.set(shared.uTime.value, 0);
    renderer.shadowMap.enabled = true; renderer.toneMappingExposure = 1.06; renderer.setClearColor(0x000000, 0); renderer.autoClear = true; shared.uTime.value = 0.4;
    shared.uEye.value.copy(camera.position); renderer.setRenderTarget(cible); renderer.render(scene, camera);
    const lu = renderer.readRenderTargetPixelsAsync(cible, 0, 0, COTE, COTE, octets);
    renderer.setRenderTarget(avant); renderer.shadowMap.enabled = ombres; renderer.toneMappingExposure = expo; renderer.setClearColor(clair, alpha); renderer.autoClear = nettoie; shared.uTime.value = p2.x; scene.remove(group);
    await lu;
    // l'image est à l'envers, et ses bords sont mêlés au vide : on leur rend leur couleur
    const im = encre.createImageData(COTE, COTE), D = im.data;
    for (let y = 0, i = 0; y < COTE; y++) for (let x = 0, j = (COTE - 1 - y) * COTE * 4; x < COTE; x++, i += 4, j += 4) { const a = octets[j + 3]; if (!a) continue; const k = 255 / a; D[i] = octets[j] * k; D[i + 1] = octets[j + 1] * k; D[i + 2] = octets[j + 2] * k; D[i + 3] = a; }
    encre.putImageData(im, 0, 0);
    return toile.toDataURL('image/webp', 0.9);
  }
  /** Garde le dernier modèle dessiné jusqu'au suivant : tant qu'il vit, sa matière n'est pas à recompiler. */
  function remplace(x) { dernier?.dispose(); dernier = x; }

  async function faitObjet({ base }) {
    const piece = pieceDe({ base }); if (!piece) return null;
    const P = PRISES[OBJETS[base].famille || piece.emplacement], { group, mesh } = piece, pos = mesh.geometry.attributes.position;
    arrange(piece, P.enfle); eclaire(group, lumiere); group.rotation.set(...P.tour, 'ZXY'); group.position.set(0, 0, 0); group.updateMatrixWorld(true);
    // le cadre se règle sur les points eux-mêmes : l'objet remplit l'image
    const haut = piece.boite.max.y - piece.boite.min.y, seuil = P.garde ? piece.boite.max.y - haut * P.garde : -99; boite.makeEmpty();
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) >= seuil) { v.fromBufferAttribute(pos, i).applyMatrix4(group.matrixWorld); boite.expandByPoint(p2.set(v.x, v.y)); }
    const r = Math.max(boite.max.x - boite.min.x, boite.max.y - boite.min.y) * 0.5 * MARGE; boite.getCenter(p2);
    group.position.set(-p2.x, -p2.y, 0); group.updateMatrixWorld(true);
    droite.left = droite.bottom = -r; droite.right = droite.top = r; droite.updateProjectionMatrix();
    piece.contour.material.userData.width.value = r * 0.016;      // un trait d'épaisseur égale pour tous (l'œil est à 8 m : le facteur de distance vaut 1)
    cle.target.position.set(0, 0, 0); cle.position.set(2.6, 4.4, 5); cadreOmbre(Math.max(0.5, haut * 0.6));
    await prepare('objet', group, droite); await calme();
    const url = await photo(group, droite, [-1.6 * r, 0.7 * r, -1.2 * r, 0.9]); remplace(piece); return url;
  }
  async function faitPortrait(perso, equipement) {
    const corps = createHumain({ perso, equipement }), y = corps.M.yeux - 0.035; pose(corps, 'repos'); eclaire(corps.group, lumiere);
    corps.exprime('content', 0.35); corps.regarde(-0.16, 0.0); corps.group.rotation.y = 0.36; corps.group.position.set(0, 0, 0); corps.group.updateMatrixWorld(true);
    portraitiste.position.set(0, y + 0.02, 2.75); portraitiste.lookAt(0, y, 0); corps.contour.material.userData.width.value = 0.0042;
    cle.target.position.set(0, 1.4, 0); cle.position.set(2.6, 5.6, 4.6); cadreOmbre(1.2);
    await prepare('portrait', corps.group, portraitiste); await calme();
    const url = await photo(corps.group, portraitiste, [-0.9, 1.6, -0.9, 2.6]); remplace(corps); return url;
  }
  function cadreOmbre(c) { const O = cle.shadow.camera; if (O.right === c) return; O.left = O.bottom = -c; O.right = O.top = c; O.updateProjectionMatrix(); }

  /** Pendant qu'une région se prépare, les images attendent leur tour : elles prendraient la carte graphique à ce que le joueur attend. */
  const placeLibre = async () => { while (stage.occupe && performance.now() - stage.occupe < 6000) await new Promise((r) => setTimeout(r, 40)); };
  async function travaille() {
    if (enCours) return; enCours = true;
    while (file.length) { const { fait, rend, rate } = file.shift(); await placeLibre(); await calme(); try { rend(await fait()); } catch (e) { rate(e); } }
    enCours = false;
  }
  function demande(cleImage, fait) {
    let p = images.get(cleImage);
    if (!p) { p = new Promise((rend, rate) => file.push({ fait, rend, rate })); images.set(cleImage, p); const n = age; p.catch(() => { if (n === age) images.delete(cleImage); }); travaille(); }   // ratée : on pourra redemander
    return p;
  }

  return {
    objet(o) { const base = typeof o === 'string' ? o : o.base; return demande(`o ${base}`, () => faitObjet({ base })); },
    portrait(perso, equipement = null) {
      const porte = Object.entries(equipement || {}).map(([e, o]) => (o ? `${e}:${o.base}:${o.rarete}` : '')).sort().join(), id = `p ${JSON.stringify(perso)} ${porte}`, p = demande(id, () => faitPortrait(perso, equipement));
      let n = 0; for (const c of images.keys()) if (c[0] === 'p') n++; if (n > PORTRAITS) for (const c of images.keys()) if (c[0] === 'p' && c !== id) { images.delete(c); break; }
      return p;
    },
    vide() { age++; images.clear(); prets.clear(); if (!enCours) { remplace(null); cible?.dispose(); cible = null; } },
  };
}
