// Le personnage humain (style « Aventure »), assemblé à partir des pièces déjà sculptées (pieces.js, fabriqué par atelier.mjs).
import { lire, depuisTexte, creerPersonnage, porter, doux } from '../../src/render/sculpt.js';
import { squeletteDe } from './corps.js';
import { appliquer, exprimer } from './poses.js';
import { PEAUX, CHEVEUX, YEUX, traduire } from './couleurs.js';
import { habillerMatiere } from './matiere.js';
import PIECES from './pieces.js';

export { PEAUX, CHEVEUX, YEUX };
export const CHOIX = {
  genre: ['homme', 'femme'], peau: Object.keys(PEAUX), visage: ['franc', 'anguleux', 'doux', 'carre'], cheveux: ['courte', 'attachee', 'libre', 'tresses', 'crepue', 'rasee'], couleurCheveux: Object.keys(CHEVEUX),
  barbe: [null, 'courte', 'longue'], yeux: ['calmes', 'grands', 'plisses', 'fatigues'], couleurYeux: Object.keys(YEUX), tenue: ['linge', 'depart', 'cuir', 'plaques'],
};
/** Emplacements d'équipement → préfixe des pièces. */
export const PLACES = { tete: 'coiffe', cou: 'cou', epaules: 'epaules', dos: 'dos', torse: 'torse', mains: 'mains', taille: 'taille', jambes: 'jambes', pieds: 'pieds', arme: 'arme', bouclier: 'bouclier' };

const lues = new Map();
export function piece(id) {
  if (!PIECES[id]) return null;
  if (!lues.has(id)) lues.set(id, lire(depuisTexte(PIECES[id])));
  return lues.get(id);
}
/**
 * tenue : l'ensemble porté. equipement : change un emplacement à la fois, { tete: 'plaques', dos: null, … }.
 * coiffe : 'tete' (portée) ou 'bras' (casque tenu sous le bras gauche).
 */
export function createPerso({ genre = 'homme', peau = 'clair', visage = 'franc', cheveux = 'courte', couleurCheveux = 'brun', barbe = null, yeux = 'calmes', couleurYeux = 'brun', tenue = 'linge', equipement = {}, coiffe = 'tete', outline = 0.0068 } = {}) {
  const s = squeletteDe(genre), porte = {};
  for (const p in PLACES) { const v = equipement[p] !== undefined ? equipement[p] : tenue; if (v && PIECES[`${genre}/${PLACES[p]}/${v}`]) porte[p] = v; }
  for (const p of ['torse', 'jambes']) if (!porte[p]) porte[p] = 'linge';   // jamais nu
  const ids = Object.entries(porte).map(([p, v]) => `${p}/${v}`), l = [];
  const ajoute = (id, caches = ids) => { const p = piece(`${genre}/${id}`); if (!p) return null; const q = porter(p, caches); if (q.tri.length) l.push(q); return q; };
  ajoute('bras'); if (!porte.pieds) ajoute('jambes');   // toutes les chaussures montent plus haut que le bas des pantalons
  const tete = ajoute(`tete/${visage}`, barbe && genre === 'homme' ? [...ids, `barbe/${barbe}`] : ids);
  if (barbe && genre === 'homme') {   // la barbe a son propre trait : celui de la mâchoire, dessous, la percerait
    const lis = Float32Array.from(tete.lis);
    for (let i = 0; i < lis.length; i += 3) { const y = tete.pos[i + 1] - s.M.yeux, z = tete.pos[i + 2] - s.M.zTete; if (y < 0.012 && y > -0.17 && z > -0.03) for (let q = 0; q < 3; q++) lis[i + q] *= 0.1; }
    l[l.length - 1] = { ...tete, lis };
  }
  for (const q of ['yeux', 'cils', 'sourcils']) ajoute(`${q}/${visage}`);
  const casque = porte.tete === 'plaques' && coiffe === 'tete';
  const tif = ajoute(`cheveux/${cheveux}`, casque ? ['casque'] : []);
  if (casque && tif && l.at(-1) === tif) {   // sous le casque, les cheveux longs sont serrés contre la nuque, puis reprennent leur volume
    const pos = Float32Array.from(tif.pos), k = s.M.tete, z0 = s.M.zTete - 0.012 * k;
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i], z = pos[i + 2] - z0, r = Math.hypot(x, z) / k, f = doux((pos[i + 1] - s.M.yeux) / k, -0.23, -0.1), but = r > 0.11 ? 0.11 + (r - 0.11) * 0.2 : r, q = (r + (but - r) * f) / (r || 1);
      pos[i] = x * q; pos[i + 2] = z0 + z * q;
    }
    l[l.length - 1] = { ...tif, pos };
  }
  if (barbe && genre === 'homme') ajoute(`barbe/${barbe}/${visage}`);
  for (const p in porte) {
    const q = ajoute(`${PLACES[p]}/${porte[p]}`);
    if (p === 'torse' && (porte.dos === 'cuir' || porte.dos === 'plaques')) {   // sous une cape, le dos de l'habit se tasse un peu : il ne perce pas le tissu
      const pos = Float32Array.from(q.pos), h = s.M.neck[1];
      for (let i = 0; i < pos.length; i += 3) pos[i + 2] += 0.018 * doux(pos[i + 2], -0.045, -0.085) * doux(pos[i + 1], h - 0.03, h - 0.06) * doux(pos[i + 1], h - 0.36, h - 0.26);
      l[l.length - 1] = { ...q, pos };
    }
    if (p === 'tete' && coiffe === 'bras' && porte.tete === 'plaques') { const pos = Float32Array.from(q.pos); for (let i = 0; i < pos.length; i += 3) { pos[i + 1] += s.M.epaule[1] - s.M.yeux - 0.03; pos[i + 2] += 0.01; } l[l.length - 1] = { ...q, pos, os: ['helmet'] }; }
  }
  const teintes = { peau: PEAUX[peau], cheveux: CHEVEUX[couleurCheveux], yeux: YEUX[couleurYeux] };
  const rig = creerPersonnage(s.os, l.map((p) => traduire(p, teintes)), { outline, material: { rim: 0.16 } });
  // le visage et le cou ignorent l'ombre de ce qui le touche : mèches, casque, nez
  const debuts = []; let n = 0; for (const p of l) { debuts.push([n, p.nom]); n += p.pos.length / 3; }
  const VIS = new Set(['tete', 'yeux', 'cils', 'sourcils', 'barbe']);
  let k = 0;
  habillerMatiere(rig, { recul: (i) => {
    while (k + 1 < debuts.length && i >= debuts[k + 1][0]) k++;
    if (!VIS.has(debuts[k][1])) return 0;
    return 0.35;
  } });
  const perso = { group: rig.group, rig, genre, porte, triangles: rig.piece.tri.length / 3, expression: null,
    poser(nom) { appliquer(rig, s.M, nom); exprimer(rig, perso.expression, yeux); return perso; },
    exprimer(nom) { perso.expression = nom; exprimer(rig, nom, yeux); return perso; } };
  return perso;
}
