// Comment chaque arme et chaque bouclier se tient. Un objet tenu a la même vraie taille pour tout le monde :
// c'est la main qui se ferme sur l'épaisseur de sa poignée, et le bras qui suit.
// Une nouvelle arme = une ligne ici (tests/races.test.mjs vérifie les chiffres sur la pièce sculptée).
//
// Mètres. Repère de l'arme (os « sword ») : poignée à l'origine, lame vers +z, tranchants vers ±x.
// Repère du bouclier (os « shield ») : poignée à l'origine, debout le long de y, face vers +z ; l'avant-bras gauche part vers +x.

import * as THREE from 'three';

/** famille : quelles animations ; mains : 1 ou 2 ; prise : milieu de la poignée ; epaisseur : diamètre de la poignée ; base et pointe : la lame. */
export const ARMES = {
  depart: { famille: 'epee', mains: 1, prise: [0, 0, 0], axe: [0, 0, 1], epaisseur: 0.033, longueur: 0.777, base: [0, 0, 0.07], pointe: [0, 0, 0.677] },
  cuir: { famille: 'epee', mains: 1, prise: [0, 0, 0], axe: [0, 0, 1], epaisseur: 0.033, longueur: 0.85, base: [0, 0, 0.07], pointe: [0, 0, 0.747] },
  plaques: { famille: 'epee', mains: 1, prise: [0, 0, 0], axe: [0, 0, 1], epaisseur: 0.033, longueur: 0.972, base: [0, 0, 0.08], pointe: [0, 0, 0.847] },
};
/** poignee : ce que la main serre ; sangle : l'anneau de l'avant-bras (centre, direction du bras, rayon) ; rayon : du centre au bord le plus loin. */
const SANGLE = { centre: [0.15, 0, -0.01], axe: [0.97, 0, -0.242], rayon: 0.055 };
export const BOUCLIERS = {
  depart: { poignee: { centre: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.024, longueur: 0.12 }, sangle: SANGLE, rayon: 0.275 },
  cuir: { poignee: { centre: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.024, longueur: 0.12 }, sangle: SANGLE, rayon: 0.297 },
  plaques: { poignee: { centre: [0, 0, 0], axe: [0, 1, 0], epaisseur: 0.024, longueur: 0.12 }, sangle: SANGLE, rayon: 0.38 },
};

/**
 * Comment l'objet se place dans une main droite (quaternion de l'os « sword » ou « shield », au repos).
 * Épée : la lame sort du côté du pouce. Bouclier : le plateau contre le dos du poing, l'avant-bras le long du plateau, dans la sangle.
 * Pour viser une direction, on oriente le bouclier puis la main : main = bouclier × TENUE.shield inversé.
 */
const PENTE = 0.244, cp = Math.cos(PENTE), sp = Math.sin(PENTE);   // 14° : le coude s'écarte du plateau, qui est creux
export const TENUE = { sword: new THREE.Quaternion(), shield: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(sp, cp, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(cp, -sp, 0))) };

// ───────── La main ─────────
// Mesures dans le repère de la main (−y : doigts, ∓x : paume), pour une main de taille 1 ; à multiplier par M.main.
const PAUME = 0.0138, RACINE = [0, -0.09], PLI = [-0.004, -0.126], BOUT = [-0.006, -0.172], DOIGT = 0.0112, HAUTEUR = -0.085;
const { hypot, atan2, asin, sin, cos, min, max } = Math;

/** Où se place le milieu de la poignée dans la main : collée à la paume, à la racine des doigts. Écrit dans out (Vector3). */
export function placePoignee(M, cote, epaisseur, out) {
  return out.set((cote === 'L' ? -1 : 1) * (PAUME * M.main + epaisseur / 2), HAUTEUR * M.main, 0);
}
/** Direction (angle depuis « doigts tendus ») d'une phalange qui part de p et touche un rond de rayon r centré en c. */
function touche(px, py, cx, cy, r) {
  const x = cx - px, y = cy - py, l = hypot(x, y);
  return atan2(-x, -y) - (l > r ? asin(r / l) : Math.PI / 2);
}
/**
 * Ferme la main sur une poignée de cette épaisseur : chaque phalange vient toucher le cuir, ni dedans ni au-dessus.
 * cote : 'R' ou 'L'. À appeler après avoir posé la main (ne change que les doigts et le pouce). N'alloue rien.
 */
export function fermeMain(rig, cote, epaisseur) {
  const k = rig.M.main, r = epaisseur / 2, R = r + DOIGT * k, cx = -(PAUME * k + r), cy = HAUTEUR * k;
  const l1 = hypot(PLI[0] - RACINE[0], PLI[1] - RACINE[1]) * k, a0 = atan2(-(PLI[0] - RACINE[0]), -(PLI[1] - RACINE[1])), b0 = atan2(-(BOUT[0] - PLI[0]), -(BOUT[1] - PLI[1]));
  const a = max(0.1, touche(RACINE[0] * k, RACINE[1] * k, cx, cy, R)), b = max(a, touche(RACINE[0] * k - sin(a) * l1, RACINE[1] * k - cos(a) * l1, cx, cy, R));
  plie(rig, cote, a - a0, min(1.75, b - a - b0 + a0), min(1, max(0.35, 1.12 - 9 * r)));
}
/** Main vide : serre de 0 (doigts tendus) à 1 (poing). */
export const plieDoigts = (rig, cote, serre) => plie(rig, cote, 0.1 + 1.25 * serre, 0.1 + 1.5 * serre, serre);

// le pouce tourne de sa direction de repos vers l'index replié : axe et angle calculés une fois
const POUCE = (() => { const n = (v) => { const l = hypot(...v); return v.map((c) => c / l); }, a = n([-0.018, -0.062, 0.027]), b = n([-0.046, -0.044, 0.004]); return { axe: n([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]), angle: Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) }; })();
function plie(rig, cote, a, b, pouce) {
  const k = cote === 'L' ? 1 : -1, O = rig.bones, s = sin(POUCE.angle * pouce / 2), x = POUCE.axe;
  O[`fing${cote}`].quaternion.set(0, 0, sin(-k * a / 2), cos(a / 2));
  O[`fing2${cote}`].quaternion.set(0, 0, sin(-k * b / 2), cos(b / 2));
  O[`thumb${cote}`].quaternion.set(x[0] * s, k * x[1] * s, k * x[2] * s, cos(POUCE.angle * pouce / 2));   // main droite : image dans un miroir
}
