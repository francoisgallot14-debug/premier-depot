// Ce que tous les effets partagent : couleurs, mélange des pixels, petits calculs.
import * as THREE from 'three';
import { gabarit } from '../betes/especes.js';

// Couleurs directement en couleurs d'écran (les effets ne passent pas par la lumière).
export const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** La palette. Une idée = une couleur, partout : rouge = « sors de là », or = toi, bleu pâle = givre ou Blême, vert = poison (des bulles) ou soin (des croix). */
export const C = {
  creme: rgb(0xfff4d8), or: rgb(0xffc53d), ambre: rgb(0xff9f1c), sang: rgb(0xd3122f), rose: rgb(0xff6a6a),
  glace: rgb(0x9fdcff), bleu: rgb(0x4fb0f5), terre: rgb(0xd9c49a), terreSombre: rgb(0x9a7a52), fumee: rgb(0xe6e2d3),
  acier: rgb(0xdfeaf2), rouge: rgb(0xff4a36),
  feu: rgb(0xff7a1c), feuVif: rgb(0xffb52e), braise: rgb(0xe8431a), cendre: rgb(0x5b4a48),
  givre: rgb(0xbfeaff), givreVif: rgb(0x6fc6f7), neige: rgb(0xf1f8ff),
  brume: rgb(0xcfd4f2), lilas: rgb(0xa9b2f0),
  feuille: rgb(0xb7d968), soin: rgb(0x7fe36a), croute: rgb(0xe2a04c), poison: rgb(0x8fd23a), poisonSombre: rgb(0x4f8f2c), corde: rgb(0xd8b06a),
  danger: rgb(0xff4326), blafard: rgb(0xbfe9ff), suie: rgb(0x3a3350), ame: rgb(0x5a6fd8), spores: rgb(0xb98ad6), sporesClair: rgb(0xe3c46a),
};

/** Mélange commun : couleur déjà multipliée par l'opacité (opaque et lumineux dans le même appel). */
export const blendOpts = {
  transparent: true, depthWrite: false, fog: false, toneMapped: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

export const { sin, cos, min, max, abs, PI, hypot, atan2, exp, floor } = Math;
export const TOUR = PI * 2;
export const borne = (v, a, b) => max(a, min(b, v));
export const smooth = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Un hasard à soi : toujours le même d'une partie à l'autre, et il ne touche pas aux dés du combat. */
export function creeHasard(seed = 1234567) {
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return { rand, rr: (a, b) => a + (b - a) * rand() };
}
/** Un chiffre fixe entre 0 et 1 pour deux entiers : sert à placer des éclats toujours au même endroit. */
export const hache = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };

/** Hauteurs d'un monstre au-dessus du sol (m) : le milieu du corps, le haut de la tête. */
export const corpsDe = (w) => (w.haut || 0) + 0.66 * gabarit(w.espece).hauteur * (w.size || 1);
export const sommetDe = (w) => (w.haut || 0) + gabarit(w.espece).hauteur * (w.size || 1);
/** Sa largeur : 1 pour un loup. */
export const largeurDe = (w) => max(w.size || 1, (w.rayon || 0.5) * 1.8);

/** Deux fonctions utiles à tous les dessins calculés : bord net (px : taille d'un pixel) et hasard. */
export const GLSL = /* glsl */`
  float bord(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
  float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }`;

/** Un attribut par exemplaire, changé à chaque image : `pas` nombres, découpés en groupes de 4 (ou moins). */
export function lotInstances(geo, places, noms) {
  const pas = noms.length * 4, arr = new Float32Array(places * pas);
  const buf = new THREE.InstancedInterleavedBuffer(arr, pas, 1).setUsage(THREE.DynamicDrawUsage), plage = { start: 0, count: 0 };
  noms.forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
  geo.instanceCount = 0;
  return { arr, pas, envoie(n) { geo.instanceCount = n; if (n) { plage.count = n * pas; buf.updateRanges[0] = plage; buf.needsUpdate = true; } } };
}
