// Tout ce qui vole : flèches, boules de feu, éclats de givre, et ce que lancent les monstres.
// La position vient du jeu (state.tirs) ; ici on choisit d'où ça part à l'image, la forme, la traînée et l'impact.
import { TRAIT, COMETE, POINTE, FLAMME, PUFF, MOTE, FLOCON, CRANE, ECLAT, ROT, VROT, ASP } from './particules.js';
import { C, rgb, corpsDe, largeurDe, borne, sin, cos, hypot, atan2, min, max, PI } from './commun.js';

/**
 * objet : un modèle d'objets.js (taille) · comete, pointe, crane : une forme (rayon en m) · col : sa couleur
 * trait : [largeur, longueur, couleur, opacité], la traînée · arc : hauteur de la cloche, en part de la distance · tourne : tours sur lui-même (rad/s)
 * seme : ce qu'il laisse derrière lui · impact : voir IMPACTS
 * Ce qui te vise a toujours une traînée rouge : d'un coup d'œil, on sait ce qu'il faut éviter.
 */
const TIRS = {
  // le rôdeur
  fleche: { objet: 'fleche', taille: 1.15, trait: [0.05, 2.2, C.creme, 0.85], arc: 0.012, impact: 'fleche' },
  tir_appuye: { objet: 'fleche_lourde', taille: 1.15, trait: [0.07, 3.2, C.or, 0.95], arc: 0, impact: 'lourde' },
  fleche_plombee: { objet: 'fleche_plombee', taille: 1.2, trait: [0.055, 1.6, C.acier, 0.7], arc: 0.03, impact: 'plomb' },
  perce_coeur: { objet: 'fleche_coeur', taille: 1.3, trait: [0.13, 5, C.rouge, 1], trait2: [0.05, 6, C.or, 1], arc: 0, impact: 'coeur' },
  nasse: { objet: 'ballot', taille: 1.15, trait: [0.06, 1.3, C.corde, 0.6], arc: 0.12, tourne: 13, impact: null },
  // le mage
  etincelle: { comete: 0.115, asp: 2.3, col: C.feuVif, trait: [0.05, 1.5, C.ambre, 0.8], arc: 0.02, impact: 'etincelle' },
  boule_braise: { comete: 0.34, asp: 1.75, col: C.feu, trait: [0.16, 2.2, C.braise, 0.55], arc: 0.03, seme: 'feu', impact: 'braise' },
  eclat_givre: { pointe: 0.30, col: C.givreVif, trait: [0.08, 2, C.givre, 0.75], arc: 0.015, seme: 'givre', impact: 'givre' },
  tombeau_glace: { pointe: 0.42, col: C.givre, trait: [0.15, 2.8, C.glace, 0.8], arc: 0.02, seme: 'givre', impact: 'givre' },
};
const TIRS_ENNEMIS = {
  fleche: { objet: 'fleche_ennemie', taille: 1.25, trait: [0.05, 1.9, C.danger, 0.75], impact: 'fleche' },
  fleche_lourde: { objet: 'fleche_ennemie', taille: 1.7, trait: [0.12, 3.6, C.danger, 0.95], impact: 'lourde' },
  couteau: { objet: 'couteau', taille: 1.5, tourne: 22, trait: [0.07, 1.6, C.danger, 0.8], impact: 'fleche' },
  ame: { comete: 0.34, asp: 1.7, col: rgb(0x8ea2ff), trait: [0.17, 2, C.danger, 0.8], seme: 'ame', impact: 'ame' },
  graine: { objet: 'graine', taille: 1.25, tourne: 7, trait: [0.12, 1.5, C.danger, 0.6], seme: 'spores', impact: 'spores' },
  crane: { crane: 0.34, col: C.creme, trait: [0.18, 2, C.danger, 0.75], seme: 'ame', impact: 'ame' },
  lame_brume: { objet: 'lame_brume', taille: 1.05, trait: [0.18, 1.8, C.danger, 0.5], impact: 'brume' },
};

/** Les impacts. (x, y, z) : le point touché ; (dx, dz) : le sens du tir. */
const IMPACTS = {
  fleche(K, x, y, z, dx, dz) { K.eclat(x, y, z, 0.40, C.creme, 0.2); K.sparks(x, y, z, 4, 3.6, 0.045, C.or, -dx * 0.6, -dz * 0.6); },
  lourde(K, x, y, z, dx, dz) { K.eclat(x, y, z, 0.78, C.ambre, 0.28); K.anneau(x, y, z, 0.62, C.creme, 0.3); K.sparks(x, y, z, 9, 6, 0.065, C.or, dx * 0.5, dz * 0.5); K.dust(x, K.sol(x, z), z, 5, 2.4, 0.3); },
  plomb(K, x, y, z) { K.eclat(x, y, z, 0.52, C.acier, 0.24); K.rond(x, z, 1.2, C.acier, 0.4); K.dust(x, K.sol(x, z), z, 7, 2.2, 0.34); },
  coeur(K, x, y, z, dx, dz) {
    K.eclat(x, y, z, 1.15, C.rouge, 0.34); K.anneau(x, y, z, 1.15, C.or, 0.42); K.sparks(x, y, z, 13, 9, 0.08, C.or, dx * 0.7, dz * 0.7);
    K.onde(x, z, 3, C.or, 0.45, 0.8); K.dust(x, K.sol(x, z), z, 8, 3.4, 0.42); K.leaves(x, z, 5, 1.2, 2.6);
  },
  etincelle(K, x, y, z) { K.eclat(x, y, z, 0.42, C.feuVif, 0.22); K.sparks(x, y, z, 5, 4, 0.05, C.feuVif); },
  braise(K, x, y, z) {
    K.eclat(x, y, z, 0.95, C.feu, 0.3); K.anneau(x, y, z, 0.8, C.feuVif, 0.34); K.flammes(x, y - 0.1, z, 7, 3.4, 0.34); K.volute(x, y + 0.15, z, 4, 0.35, 0.5, C.cendre, 0.6, 1.5);
    K.sparks(x, y, z, 8, 6.5, 0.06, C.feuVif); K.brulure(x, z, 1.15, 1.8);
  },
  givre(K, x, y, z, dx, dz) { K.eclat(x, y, z, 0.72, C.glace, 0.28); K.glacons(x, y, z, 7, 3.8, 0.17, dx * 0.4, dz * 0.4); K.flocons(x, y, z, 6, 0.8); K.volute(x, y - 0.2, z, 3, 0.3, 0.4, C.neige, 0.6, 0.4); },
  ame(K, x, y, z) { K.eclat(x, y, z, 0.6, C.ame, 0.3); K.volute(x, y, z, 4, 0.3, 0.38, C.suie, 0.7); K.motes(x, y - 0.4, z, 5, C.blafard, 0.4); },
  spores(K, x, y, z) { K.volute(x, y - 0.2, z, 5, 0.35, 0.42, C.spores, 0.8); K.motes(x, y - 0.5, z, 4, C.sporesClair, 0.5); },
  brume(K, x, y, z) { K.eclat(x, y, z, 0.55, C.blafard, 0.26); K.volute(x, y - 0.2, z, 5, 0.35, 0.42, C.brume, 0.8); },
};

const NB = 24;
export function creeTirs(K) {
  const { parts, objets, rr } = K, { P, add, vel, sprite } = parts;
  // d'où chaque tir est parti à l'image, et où il était à l'image précédente
  const vols = Array.from({ length: NB }, () => ({ uid: 0, vu: false, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, dx: 0, dz: 1, age: 0, seme: 0, ennemi: false }));
  const p = { x: 0, y: 0, z: 0, set(x, y, z) { p.x = x; p.y = y; p.z = z; return p; }, applyMatrix4(m) { const e = m.elements, { x, y, z } = p; return p.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } };

  /** D'où partent les tirs du personnage : le foyer du bâton, la pointe de la flèche, ou à défaut devant lui. */
  K.foyer = (state) => {
    const h = state.hero, H = K.refs?.hero;
    if (H?.foyer) { H.foyer(p); if (Number.isFinite(p.x) && hypot(p.x - h.x, p.z - h.z) < 3) return p; }
    return p.set(h.x + sin(h.yaw) * 0.6, K.pied(h.x, h.z) + 1.3, h.z + cos(h.yaw) * 0.6);
  };
  const trouve = (uid) => { for (let i = 0; i < NB; i++) if (vols[i].uid === uid) return vols[i]; return null; };
  function ouvre(state, t) {
    let v = vols[0];
    for (let i = 0; i < NB; i++) { if (!vols[i].uid) { v = vols[i]; break; } if (vols[i].age > v.age) v = vols[i]; }
    v.uid = t.uid; v.age = 0; v.seme = 0; v.vu = true; v.ennemi = t.de !== 'hero';
    const du = t.de === 'hero' && hypot(t.x - state.hero.x, t.z - state.hero.z) < 1.5;
    if (du) { const f = K.foyer(state); v.x = f.x; v.y = f.y; v.z = f.z; }
    else { const w = t.de === 'hero' ? null : K.monstre(state, t.de); v.x = t.x; v.z = t.z; v.y = K.pied(t.x, t.z) + (w ? max(0.9, corpsDe(w)) : 0.9); }
    v.px = v.x; v.py = v.y; v.pz = v.z;
    return v;
  }

  function semer(genre, v) {
    const pas = K.eco ? 0.045 : 0.026;
    while (v.seme > pas) {
      v.seme -= pas;
      if (genre === 'feu') { const o = add(FLAMME, v.px + rr(-0.12, 0.12), v.py + rr(-0.1, 0.12), v.pz + rr(-0.12, 0.12), rr(0.14, 0.24), 0.06, rr(0.22, 0.4), C.feu); vel(o, v.dx * 2, rr(0.4, 1.2), v.dz * 2, 0, 2); P[o + ROT] = rr(-0.6, 0.6); P[o + ASP] = 1.4; }
      else if (genre === 'givre') { const o = add(FLOCON, v.px + rr(-0.14, 0.14), v.py + rr(-0.12, 0.12), v.pz + rr(-0.14, 0.14), rr(0.05, 0.10), 0.03, rr(0.3, 0.6), C.neige); vel(o, v.dx * 1.5, rr(-0.2, 0.5), v.dz * 1.5, 1.2, 2); P[o + VROT] = rr(-4, 4); }
      else if (genre === 'ame') { const o = add(PUFF, v.px, v.py, v.pz, 0.10, rr(0.14, 0.22), rr(0.25, 0.45), C.suie, 0.6); vel(o, v.dx, 0.4, v.dz, 0, 2); }
      else { const o = add(MOTE, v.px, v.py, v.pz, rr(0.04, 0.07), 0.03, rr(0.4, 0.8), K.rand() < 0.5 ? C.spores : C.sporesClair); vel(o, rr(-0.4, 0.4), rr(-0.2, 0.5), rr(-0.4, 0.4), 0.6, 1); }
    }
  }

  return {
    vols,
    onEvent(e, state) {
      if (e.type === 'tir') {
        const t = state.tirs.find((o) => o.uid === e.uid);
        if (t && t.genre !== 'bolas') {
          const v = trouve(e.uid) || ouvre(state, t);
          if (e.de === 'hero') {                         // le départ : un claquement de lumière à l'arc, une bouffée au bâton
            const c = TIRS[e.genre];
            if (c?.comete || c?.pointe) K.eclat(v.x, v.y, v.z, e.genre === 'etincelle' ? 0.24 : 0.5, c.col, 0.18);
            else if (e.genre === 'tir_appuye' || e.genre === 'perce_coeur') { K.anneau(v.x, v.y, v.z, e.genre === 'perce_coeur' ? 0.75 : 0.5, e.genre === 'perce_coeur' ? C.rouge : C.or, 0.28); K.sparks(v.x, v.y, v.z, 6, 4.5, 0.05, C.or, sin(state.hero.yaw), cos(state.hero.yaw)); }
          }
        }
      } else if (e.type === 'tir_touche' && e.genre !== 'bolas') {
        const v = trouve(e.uid), ennemi = v ? v.ennemi : e.target === 'hero', def = (ennemi ? TIRS_ENNEMIS : TIRS)[e.genre], w = typeof e.target === 'number' ? K.monstre(state, e.target) : null;
        const dx = v ? v.dx : 0, dz = v ? v.dz : 1, r = w ? 0.34 * largeurDe(w) : 0.25;
        const x = e.x - dx * r, z = e.z - dz * r, y = w ? K.pied(w.x, w.z) + corpsDe(w) : e.target === 'hero' ? K.pied(e.x, e.z) + 1.05 : v ? v.py : K.sol(e.x, e.z) + 0.9;
        if (def?.impact) IMPACTS[def.impact](K, x, y, z, dx, dz);
        if (v) v.uid = 0;
      }
    },
    update(dt, state) {
      for (let i = 0; i < NB; i++) vols[i].vu = false;
      for (let i = 0; i < state.tirs.length; i++) {
        const t = state.tirs[i], ennemi = t.de !== 'hero', def = (ennemi ? TIRS_ENNEMIS : TIRS)[t.genre];
        if (!def) continue;
        const v = trouve(t.uid) || ouvre(state, t), w = ennemi ? null : K.monstre(state, t.targetId);
        v.vu = true; v.ennemi = ennemi; v.age += dt; v.seme += dt;
        // l'image part de la main, le jeu du milieu du corps : on recolle les deux pendant la première moitié du vol
        const u = borne(t.t / t.dur, 0, 1), recolle = (1 - min(1, u * 2)), y1 = w ? K.pied(w.x, w.z) + corpsDe(w) : K.pied(t.px, t.pz) + 1.05;
        let x, y, z;
        if (w) { x = v.x + (w.x - v.x) * u; z = v.z + (w.z - v.z) * u; y = v.y + (y1 - v.y) * u + sin(u * PI) * (def.arc || 0) * hypot(w.x - v.x, w.z - v.z); }
        else { x = t.px + (v.x - t.x) * recolle; z = t.pz + (v.z - t.z) * recolle; y = v.y + (y1 - v.y) * min(1, v.age * 2.2); }
        let dx = x - v.px, dy = y - v.py, dz = z - v.pz, L = hypot(dx, dy, dz);
        if (L < 1e-4) { const yaw = t.yaw ?? (w ? atan2(w.x - v.x, w.z - v.z) : 0); dx = sin(yaw); dy = 0; dz = cos(yaw); L = 1; }
        dx /= L; dy /= L; dz /= L; v.dx = dx; v.dz = dz; v.px = x; v.py = y; v.pz = z;
        const yaw = atan2(dx, dz), tang = -Math.asin(borne(dy, -1, 1)), fait = hypot(x - v.x, y - v.y, z - v.z);
        for (let k = 0; k < 2; k++) {
          const q = k ? def.trait2 : def.trait;
          if (!q) continue;
          const l = min(q[1], fait) * 0.5;
          if (l > 0.05) sprite(TRAIT, x - dx * l, y - dy * l, z - dz * l, q[0], q[2], q[3], 0, 0, 1, 0, dx * l, dy * l, dz * l);
        }
        if (def.objet) {
          const tour = (def.tourne || 0) * v.age, plat = t.genre === 'lame_brume';
          objets.pose(def.objet, x, y, z, yaw, t.genre === 'couteau' || t.genre === 'nasse' || t.genre === 'graine' ? tang + tour : tang, plat ? 0 : t.genre === 'ballot' ? tour : v.age * 9, def.taille);
        } else if (def.comete) sprite(COMETE, x - dx * def.comete * 0.5, y - dy * def.comete * 0.5, z - dz * def.comete * 0.5, def.comete, def.col, 1, v.age % 1, def.asp, 1.15, (t.uid % 7) / 7, dx, dy, dz);
        else if (def.pointe) { sprite(POINTE, x, y, z, def.pointe * 0.62, def.col, 1, 0, 2.1, 1.1, 0.3, dx, dy, dz); sprite(ECLAT, x, y, z, 0.32, C.neige, 0.9, 0.5 + 0.35 * sin(v.age * 40), v.age * 3); }
        else if (def.crane) sprite(CRANE, x, y + 0.05 * sin(v.age * 9), z, def.crane, def.col, 1, 0, 0.18 * sin(v.age * 7));
        if (def.seme) semer(def.seme, v);
      }
      for (let i = 0; i < NB; i++) if (vols[i].uid && !vols[i].vu && (vols[i].age += dt) > 3) vols[i].uid = 0;
    },
    clear() { for (const v of vols) v.uid = 0; },
  };
}
