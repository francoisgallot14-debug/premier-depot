// La boîte à outils commune : les couches de dessin, et les petites recettes (poussière, étincelles, feuilles, éclats…)
// dont tous les effets se servent. Une recette = quelques particules bien placées ; « eco » en pose moins.
import { createParticles, PUFF, SPARK, STAR, RING, SOL, DROP, LEAF, MOTE, FLAMME, POINTE, CRISTAL, FLOCON, ROT, VROT, ASP, ORB, SOLY } from './particules.js';
import { createMarques, ONDE, BRULE } from './marques.js';
import { createObjets } from './objets.js';
import { createColonnes } from './colonnes.js';
import { createChiffres } from './chiffres.js';
import { C, creeHasard, rgb } from './commun.js';

/** Les feuilles soulevées, selon la zone : vertes et rousses, ternes, ou des flocons. */
const FEUILLAGES = {
  foret: [rgb(0x86b23f), rgb(0xc9b44a), rgb(0xe08a35), rgb(0x9fc25a)],
  marais: [rgb(0x7d8a4a), rgb(0xa08a55), rgb(0x5f7a4c), rgb(0x9a7050)],
  cols: [rgb(0xf4fbff), rgb(0xdcecf8), rgb(0xf4fbff), rgb(0xc9dcec)],
};
/** La poussière, selon la zone. */
const POUSSIERES = { foret: C.terre, marais: rgb(0xa8a284), cols: C.neige };

export function creeKit(scene, map0, overlay, monstre) {
  const { rand, rr } = creeHasard();
  let map = map0;
  /** Le sol visible : l'eau est opaque, tout ce qui est posé par terre se pose donc dessus. */
  const relief = { height: (x, z) => map.height(x, z) + Math.max(0, map.profondeur ? map.profondeur(x, z) : 0) };
  const K = {
    rand, rr, relief, t: 0, dt: 0, recul: 9, eco: false, refs: null, zone: 'foret',
    parts: createParticles(scene, relief, rand), marques: createMarques(scene, relief), objets: createObjets(scene), colonnes: createColonnes(scene),
    chiffres: createChiffres(overlay, relief, monstre), monstre,
    get map() { return map; },
    setMap(m) { map = m; K.zone = FEUILLAGES[m.zone?.id] ? m.zone.id : 'foret'; },
    /** Hauteur où un personnage pose les pieds (au fond de l'eau, sur les pontons). */
    pied: (x, z) => map.height(x, z),
    sol: relief.height,
  };
  K.setMap(map0);
  const { P, add, vel } = K.parts, sin = Math.sin, cos = Math.cos;
  const count = (K.combien = (n) => (K.eco ? Math.max(1, Math.round(n * 0.6)) : n));

  Object.assign(K, {
    /** Des bouffées qui s'écartent au ras du sol. */
    dust(x, y, z, n, force, size, col = POUSSIERES[K.zone], alpha = 0.9) {
      for (let i = 0; i < count(n); i++) {
        const a = (i / n) * 6.283 + rr(-0.4, 0.4), v = force * rr(0.6, 1.1);
        const o = add(PUFF, x + sin(a) * 0.2, y + rr(0.05, 0.25), z + cos(a) * 0.2, size * rr(0.35, 0.5), size * rr(0.8, 1.15), rr(0.45, 0.75), col, alpha);
        vel(o, sin(a) * v, rr(0.3, 1) * force * 0.25, cos(a) * v, -0.3, 4.5);
        P[o + VROT] = rr(-0.8, 0.8);
      }
    },
    sparks(x, y, z, n, force, size, col, dx = 0, dz = 0) {
      for (let i = 0; i < count(n); i++) {
        const a = rr(0, 6.283), up = rr(-0.3, 1), h = Math.sqrt(Math.max(0, 1 - up * up * 0.8)), v = force * rr(0.55, 1.1);
        const o = add(SPARK, x, y, z, size * rr(0.7, 1.1), size * 0.5, rr(0.22, 0.4), col);
        vel(o, (sin(a) * h + dx) * v, (up * 0.8 + 0.25) * v, (cos(a) * h + dz) * v, 9, 3);
        P[o + VROT] = 0.8; P[o + ASP] = 2.2;                 // allongement selon la vitesse, longueur minimale
      }
    },
    leaves(x, z, n, r, up, orb = 0) {
      const L = FEUILLAGES[K.zone];
      for (let i = 0; i < count(n); i++) {
        const a = rr(0, 6.283), d = r * Math.sqrt(rr(0.15, 1)), px = x + sin(a) * d, pz = z + cos(a) * d, neige = K.zone === 'cols';
        const o = add(neige ? FLOCON : LEAF, px, relief.height(px, pz) + 0.1, pz, neige ? rr(0.06, 0.1) : rr(0.09, 0.15), neige ? 0.06 : rr(0.09, 0.14), rr(0.9, 1.5), L[(rand() * 4) | 0]);
        vel(o, sin(a) * 0.5, up * rr(0.6, 1.2), cos(a) * 0.5, 1.6, 0.7);
        P[o + VROT] = rr(-5, 5); P[o + ORB] = orb * rr(0.6, 1.1);
      }
    },
    drops(x, y, z, n, v = 1.5, col = C.sang) {
      for (let i = 0; i < count(n); i++) {
        const a = rr(0, 6.283), h = rr(0.3, 1) * v;
        const o = add(DROP, x + sin(a) * 0.22, y + rr(-0.1, 0.12), z + cos(a) * 0.22, rr(0.055, 0.085), 0.06, 0.9, col);
        vel(o, sin(a) * h, rr(0.6, 1.7) * v * 0.7, cos(a) * h, 9.5, 0.3);
        P[o + VROT] = 0.35; P[o + ASP] = 1.35; P[o + SOLY] = relief.height(x, z) + 0.03;
      }
    },
    /** De petites lueurs qui montent. */
    motes(x, y, z, n, col, r = 0.7, haut = 1.9) {
      for (let i = 0; i < count(n); i++) {
        const a = rr(0, 6.283), d = rr(0.1, 1) * r;
        const o = add(MOTE, x + sin(a) * d, y + rr(0.1, 0.8), z + cos(a) * d, rr(0.035, 0.06), 0.03, rr(0.7, 1.3), col);
        vel(o, 0, rr(0.42, 1) * haut, 0, 0, 0.8);
      }
    },
    /** Des langues de feu qui jaillissent d'un point. */
    flammes(x, y, z, n, force, taille, col = C.feu, up = 1.6) {
      for (let i = 0; i < count(n); i++) {
        const a = (i / n) * 6.283 + rr(-0.5, 0.5), v = force * rr(0.5, 1);
        const o = add(FLAMME, x + sin(a) * 0.1, y, z + cos(a) * 0.1, taille * rr(0.7, 1.1), taille * 0.4, rr(0.3, 0.55), col);
        vel(o, sin(a) * v, up * rr(0.6, 1.2), cos(a) * v, -1.5, 3.4); P[o + ROT] = rr(-0.4, 0.4); P[o + ASP] = 1.5;
      }
    },
    /** Des éclats de glace projetés. */
    glacons(x, y, z, n, force, taille, dx = 0, dz = 0) {
      for (let i = 0; i < count(n); i++) {
        const a = (i / n) * 6.283 + rr(-0.5, 0.5), v = force * rr(0.55, 1.1), t = taille * rr(0.6, 1.15);
        const o = add(i % 2 ? CRISTAL : POINTE, x + sin(a) * 0.12, y + rr(-0.15, 0.2), z + cos(a) * 0.12, t, t * 0.8, rr(0.45, 0.8), i % 3 ? C.givreVif : C.givre);
        vel(o, (sin(a) + dx) * v, rr(0.35, 1.1) * force * 0.62, (cos(a) + dz) * v, 9.5, 0.9);
        P[o + VROT] = i % 2 ? rr(-9, 9) : 0; P[o + ASP] = 1.35; P[o + SOLY] = relief.height(x, z) + 0.02;
        if (!(i % 2)) P[o + ROT] = 1.35;
      }
    },
    flocons(x, y, z, n, r, col = C.neige) {
      for (let i = 0; i < count(n); i++) {
        const a = rr(0, 6.283), d = rr(0.2, 1) * r, o = add(FLOCON, x + sin(a) * d * 0.4, y + rr(-0.2, 0.4), z + cos(a) * d * 0.4, rr(0.07, 0.13), 0.06, rr(0.6, 1.1), col);
        vel(o, sin(a) * d * 1.6, rr(0.2, 1), cos(a) * d * 1.6, 1.1, 2); P[o + VROT] = rr(-3, 3);
      }
    },
    /** Une fumée ou une brume qui gonfle sur place et monte un peu. */
    volute(x, y, z, n, r, taille, col, alpha = 0.85, up = 0.7) {
      for (let i = 0; i < count(n); i++) {
        const a = (i / n) * 6.283 + rr(-0.4, 0.4), d = r * rr(0.2, 1);
        const o = add(PUFF, x + sin(a) * d, y + rr(0, 0.7) * r, z + cos(a) * d, taille * rr(0.45, 0.65), taille * rr(0.85, 1.2), rr(0.5, 0.95), col, alpha);
        vel(o, sin(a) * 0.5, up * rr(0.5, 1.3), cos(a) * 0.5, -0.2, 1.6); P[o + VROT] = rr(-0.7, 0.7);
      }
    },
    /** Étoile d'impact face à l'œil. */
    eclat(x, y, z, taille, col, vie = 0.26) { return add(STAR, x, y, z, taille, taille * 1.08, vie, col); },
    anneau(x, y, z, taille, col, vie = 0.4) { return add(RING, x, y, z, taille, taille * 1.24, vie, col, Math.min(0.95, Math.max(0.4, 1.1 / taille))); },   // grand, il laisse voir ce qu'il entoure
    /** Petite onde au sol, en une particule (le grand modèle : onde). */
    rond(x, z, taille, col, vie = 0.45, alpha = 0.9) { return add(SOL, x, relief.height(x, z) + 0.06, z, taille, taille * 1.2, vie, col, alpha); },
    /** Onde de lumière qui court sur le relief jusqu'à r mètres. */
    onde(x, z, r, col, vie = 0.6, a = 1) { return K.marques.pose(ONDE, x, z, r, col, VIE(vie, 0.12, a)); },
    brulure(x, z, r, vie = 2.4) { return K.marques.pose(BRULE, x, z, r, C.braise, VIE(vie, vie * 0.55, 0.95, 0.12, rand())); },
    nombre: K.chiffres.nombre,
    clear() { for (const c of COUCHES) c.clear(); },
    dispose() { for (const c of COUCHES) c.dispose(); },
  });
  const COUCHES = [K.parts, K.marques, K.objets, K.colonnes, K.chiffres];
  return K;
}
// toujours le même objet, pour ne rien allouer pendant un combat
const _vie = { uid: 0, yaw: 0, p2: 0, vie: 0, pousse: 0.2, fondu: 0.3, a: 1, hostile: 0, priorite: 0, graine: 0.37 };
/** Réglages d'une marque qui dure `vie` secondes, s'étale en `pousse` et s'efface en `fondu`. */
export function VIE(vie, fondu = 0.3, a = 1, pousse = 0.2, graine = 0.37, uid = 0, hostile = 0, priorite = 0, yaw = 0, p2 = 0) {
  _vie.vie = vie; _vie.fondu = fondu; _vie.a = a; _vie.pousse = pousse; _vie.graine = graine; _vie.uid = uid; _vie.hostile = hostile; _vie.priorite = priorite; _vie.yaw = yaw; _vie.p2 = p2;
  return _vie;
}
