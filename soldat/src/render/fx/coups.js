// Les coups : étoile d'impact, étincelles et chiffre, selon ce qui a frappé. Et les gestes du soldat (Entaille, Charge, Tourbillon, Bouclier…).
import { BITE, LINE, PUFF, SLASH, STAR, ROT, VROT, ASP, ORB } from './particules.js';
import { FISSURE } from './marques.js';

import { DOME } from './dome.js';
import { VIE } from './kit.js';
import { C, corpsDe, sommetDe, largeurDe, sin, cos, hypot, rgb } from './commun.js';
import { BESTIAIRE } from '../../core/bestiaire.js';
import { SORTS, LOUP } from '../../core/data.js';

/**
 * Ce qu'on voit quand un monstre est touché, selon la source du coup.
 * chiffre : le style du nombre (chiffres.js) · eclat : taille de l'étoile (0 : l'impact est déjà dessiné par le projectile) · col, etinc : couleurs
 * n : nombre d'étincelles · gros : taille du chiffre · cote : décalage du chiffre en pixels (les dégâts qui durent, sur le côté)
 */
const COUPS = {
  auto: { chiffre: 'auto', eclat: 0.62, col: C.ambre, etinc: C.or, n: 6 },
  tourbillon: { chiffre: 'tourbillon', eclat: 0.52, col: C.or, etinc: C.or, n: 4 },
  bolas: { chiffre: 'auto', eclat: 0.45, col: C.creme, etinc: C.creme, n: 3 },
  renvoi: { chiffre: 'absorbe', eclat: 0.5, col: C.acier, etinc: C.acier, n: 5 },
  eclats: { chiffre: 'givre', eclat: 0.45, col: C.glace, etinc: C.glace, n: 4 },
  coup_de_grace: { chiffre: 'sort', eclat: 0, col: C.or, etinc: C.or, n: 0, gros: 1.3 },
  tir_appuye: { chiffre: 'sort', eclat: 0, gros: 1.1 }, perce_coeur: { chiffre: 'sort', eclat: 0, gros: 1.35 }, fleche_plombee: { chiffre: 'auto', eclat: 0 },
  piege: { chiffre: 'sort', eclat: 0 }, pluie_fleches: { chiffre: 'tourbillon', eclat: 0.36, col: C.creme, etinc: C.creme, n: 2 }, nasse: { chiffre: 'auto', eclat: 0.36, col: C.feuille, etinc: C.feuille, n: 2 },
  boule_braise: { chiffre: 'feu', eclat: 0, gros: 1.1 }, colonne_feu: { chiffre: 'feu', eclat: 0.6, col: C.feu, etinc: C.feuVif, n: 4, gros: 1.25 },
  eclat_givre: { chiffre: 'givre', eclat: 0 }, onde_froide: { chiffre: 'givre', eclat: 0.5, col: C.glace, etinc: C.neige, n: 4 }, tombeau_glace: { chiffre: 'givre', eclat: 0 },
  cendres: { chiffre: 'feu', eclat: 0.4, col: C.feu, etinc: C.feuVif, n: 3, gros: 0.85 }, brasier: { chiffre: 'feu', eclat: 0.5, col: C.feu, etinc: C.feuVif, n: 4 }, flammes: { chiffre: 'feu', eclat: 0, gros: 0.72, cote: -46 },
  brulure: { chiffre: 'feu', eclat: 0, gros: 0.76, cote: 50 }, poison: { chiffre: 'poison', eclat: 0, cote: -50 },
};
/** Ce qui te blesse peu à peu : pas d'étoile rouge à chaque fois, juste le chiffre. */
const LENTS = new Set(['zone', 'poison', 'brulure', 'saignement']);
const OS = rgb(0xe9dfc4);

export function creeCoups(K, dome) {
  const { parts, rr } = K, { P, add, vel } = parts;
  let hitSlot = 0;
  const later = Array.from({ length: 10 }, () => ({ t: -1, kind: '', x: 0, z: 0, k: 1 }));      // petits retards : un corps qui touche le sol, l'écho d'un appel
  K.plusTard = (t, kind, x, z, k = 1) => { let s = later[0]; for (const l of later) if (l.t < 0) { s = l; break; } s.t = t; s.kind = kind; s.x = x; s.z = z; s.k = k; };

  /** Direction du monstre vers le personnage : K.ux, K.uz ; renvoie la distance. */
  const vers = (K.vers = (state, w) => { const h = state.hero, dx = h.x - w.x, dz = h.z - w.z, d = hypot(dx, dz) || 1; K.ux = dx / d; K.uz = dz / d; return d; });
  K.ux = 0; K.uz = 1;

  function surHeros(e, state) {
    const h = state.hero, w = e.fromId != null ? K.monstre(state, e.fromId) : null, y = K.pied(h.x, h.z);
    if (!LENTS.has(e.source)) {
      let dx = 0, dz = 1;
      if (w) { vers(state, w); dx = -K.ux; dz = -K.uz; }
      const x = h.x + dx * 0.38, z = h.z + dz * 0.38, fort = e.source === 'technique', genre = w ? BESTIAIRE[w.espece]?.genre : 'bete';
      add(STAR, x, y + 0.9, z, fort ? 0.8 : 0.52, fort ? 0.9 : 0.56, 0.32, C.rouge);
      if (e.source === 'morsure' && genre === 'bete') { const o = add(BITE, x, y + 0.9, z, 0.36, 0.31, 0.36, C.creme); P[o + ROT] = rr(-0.25, 0.25); }
      else if (e.source === 'morsure' && genre !== 'esprit') { const o = add(SLASH, x, y + 0.95, z, 0.5, 0.56, 0.3, C.rouge); P[o + ROT] = rr(-0.9, 0.9); P[o + ASP] = 0.4; }
      K.sparks(x, y + 0.95, z, fort ? 8 : 4, fort ? 5.5 : 3.5, 0.06, C.rouge);
      if (fort) K.anneau(x, y + 0.9, z, 0.95, C.rose, 0.32);
      K.nombre('morsure', `−${Math.round(e.amount)}`, h.x, y + 1.35, h.z, cote(K.chiffres.coteLibre(K.ux, K.uz), fort ? 1.2 : 1, -1));
    } else K.nombre('morsure', `−${Math.round(e.amount)}`, h.x, y + 1.35, h.z, cote(-46, 0.72, -1));
  }

  function onHit(e, state) {
    if (e.target === 'hero') { surHeros(e, state); return; }
    const w = K.monstre(state, e.target), h = state.hero, y = K.pied(e.x, e.z), L = w ? largeurDe(w) : 1;
    const d = w ? vers(state, w) : 1, k = Math.min(0.6 * L, d * 0.5), texte = String(Math.round(e.amount));
    const cy = y + (w ? corpsDe(w) + 0.06 : 0.72), top = y + (w ? sommetDe(w) + 0.37 : 1.42), cx = e.x + K.ux * k, cz = e.z + K.uz * k;
    if (e.source === 'saignement') {
      K.drops(e.x + K.ux * 0.25, cy, e.z + K.uz * 0.25, 5, 1.2);
      K.nombre('saignement', texte, e.x, top - 0.2, e.z, cote(50, 1, e.target));
    } else if (e.source === 'entaille') {
      const o = add(SLASH, e.x + K.ux * k * 0.6, cy + 0.05, e.z + K.uz * k * 0.6, 0.84, 0.94, 0.42, C.sang);
      P[o + ROT] = -0.62 + rr(-0.12, 0.12); P[o + ASP] = 0.34;
      add(STAR, cx, cy, cz, 0.5, 0.55, 0.26, C.rose);
      K.sparks(cx, cy, cz, 5, 5, 0.06, C.rose, -K.ux * 0.5, -K.uz * 0.5);
      K.drops(cx, cy, cz, 7, 2.2);
      K.nombre(e.decisif ? 'critique' : 'entaille', texte, e.x, top, e.z, cote(0, 1, e.target));
    } else {
      const c = COUPS[e.source] || COUPS.auto, deLoin = e.source === 'auto' && h.classe && h.classe !== 'soldat';
      if (e.source === 'coup_de_grace') {           // la frappe lourde : un croissant d'or bordé de sang, le sol se fend
        const x = e.x + K.ux * k * 0.6, z = e.z + K.uz * k * 0.6;
        let o = add(SLASH, x, cy + 0.15, z, 1.5, 1.7, 0.46, C.sang); P[o + ROT] = -1.15; P[o + ASP] = 0.42;
        o = add(SLASH, x, cy + 0.15, z, 1.2, 1.35, 0.38, C.or); P[o + ROT] = -1.15; P[o + ASP] = 0.30;
        K.eclat(cx, cy, cz, 1.1, C.ambre, 0.32); K.sparks(cx, cy, cz, 12, 8, 0.075, C.or, -K.ux * 0.6, -K.uz * 0.6); K.drops(cx, cy, cz, 6, 2.6);
        K.marques.pose(FISSURE, e.x, e.z, 2.3, C.terre, VIE(1.6, 0.8, 1, 0.2, K.rand())); K.onde(e.x, e.z, 2.7, C.or, 0.36, 0.8); K.dust(e.x, y, e.z, 9, 3.4, 0.46);
      } else if (c.eclat && !deLoin) {
        const s = e.kill ? 0.95 : c.eclat;
        add(STAR, cx, cy, cz, s, s * 1.08, e.kill ? 0.38 : 0.26, c.col);
        K.sparks(cx, cy, cz, c.n, e.kill ? 7 : 5, 0.06, c.etinc, -K.ux * 0.5, -K.uz * 0.5);
      }
      K.nombre(e.decisif ? 'critique' : c.chiffre, texte, e.x, top, e.z, cote(c.cote || 0, (c.gros || 1) * (e.kill ? 1.16 : 1), e.target));
    }
    if (e.decisif) { K.eclat(cx, cy, cz, 0.95, C.or, 0.3); K.anneau(cx, cy, cz, 0.8, C.creme, 0.3); K.sparks(cx, cy, cz, 6, 7, 0.07, C.or); }
    if (e.kill) {
      K.anneau(e.x, cy + 0.1, e.z, 1.1 * Math.max(1, L * 0.8), C.creme, 0.4);
      K.sparks(e.x, cy, e.z, 8, 7.5, 0.075, C.creme);
    }
  }

  const RETARDS = {
    chute(x, y, z, k) { K.dust(x, y, z, 8, 2.2 * k, 0.42 * k, C.fumee); },
    fin(x, y, z) { K.dust(x, y + 0.2, z, 7, 1.2, 0.5, C.fumee); K.motes(x, y, z, 7, C.creme); },
    bleme(x, y, z, k) { K.motes(x, y + 0.2, z, 7 * k, C.blafard, 0.55 * k, 2.6); K.volute(x, y + 0.2, z, 3, 0.4 * k, 0.4, C.brume, 0.55, 1.1); },   // le Blême quitte la bête
    echo(x, y, z, k) { K.anneau(x, y + k, z, 1.5, C.creme, 0.5); },
    repas(x, y, z) { K.nombre('repas', '+1', x, y + 0.95, z, cote(0, 1, 0)); K.motes(x, y + 0.2, z, 4, C.croute, 0.35, 1.8); },                        // il avait de quoi manger
    os(x, y, z) { K.volute(x, y + 0.2, z, 4, 0.5, 0.42, C.brume, 0.7); },
  };

  return {
    onEvent(e, state) {
      const h = state.hero;
      switch (e.type) {
        case 'hit': onHit(e, state); break;
        case 'absorb': {
          const w = e.fromId != null ? K.monstre(state, e.fromId) : null, y = K.pied(h.x, h.z), voile = h.shield?.sort === 'voile';
          if (w) vers(state, w); else { K.ux = 0; K.uz = -1; }
          dome.u.uHits.value[hitSlot = (hitSlot + 1) % 3].set(-K.ux * 0.9988, 0.05, -K.uz * 0.9988, 0);
          const r = DOME.rayon * 0.98, x = h.x - K.ux * r, z = h.z - K.uz * r;
          add(STAR, x, y + 0.95, z, 0.42, 0.5, 0.26, voile ? C.lilas : C.bleu);
          K.sparks(x, y + 0.95, z, 6, 4, 0.055, voile ? C.brume : C.glace, -K.ux * 0.7, -K.uz * 0.7);
          K.nombre('absorbe', String(Math.round(e.amount)), h.x, y + 1.35, h.z, cote(K.chiffres.coteLibre(K.ux, K.uz), 1, -1));
          break;
        }
        case 'slow_start': {
          const w = K.monstre(state, e.targetId), y = K.sol(e.x, e.z);
          if (w?.effets?.ralenti && !['bolas', 'fleche_plombee'].includes(w.effets.ralenti.sort)) break;     // le givre et le venin ont leur propre image
          K.rond(e.x, e.z, 1.1, C.creme, 0.36, 0.8); K.dust(e.x, y, e.z, 6, 2, 0.32); K.sparks(e.x, y + 0.35, e.z, 5, 3.5, 0.05, C.creme);
          if (w && !e.refreshed) K.nombre('alerte', 'Ralenti', e.x, K.pied(e.x, e.z) + sommetDe(w) + 0.55, e.z, cote(0, 0.62, e.targetId));
          break;
        }
        case 'whirl_start': K.dust(h.x, K.sol(h.x, h.z), h.z, 9, 4.2, 0.4); K.leaves(h.x, h.z, 8, 2.2, 3, K.sens * 3.2); break;
        case 'whirl_tick': {
          const R0 = SORTS.tourbillon.rayon;
          for (let i = 0; i < K.combien(5); i++) {
            const a = rr(0, 6.283), x = h.x + sin(a) * R0 * 0.93, z = h.z + cos(a) * R0 * 0.93;
            const o = add(PUFF, x, K.sol(x, z) + 0.1, z, 0.12, rr(0.26, 0.4), rr(0.4, 0.6), C.terre, 0.85);
            vel(o, sin(a) * 1.4, 0.7, cos(a) * 1.4, 0, 3); P[o + ORB] = K.sens * 1.6;
          }
          K.leaves(h.x, h.z, 3, 2.8, 2.6, K.sens * 2.8);
          break;
        }
        case 'whirl_end': K.dust(h.x, K.sol(h.x, h.z), h.z, 7, 3.4, 0.34); break;
        case 'charge_start': {
          const y = K.sol(e.x, e.z), w = K.monstre(state, e.targetId);
          if (w) vers(state, w);
          K.dust(e.x, y, e.z, 9, 2.6, 0.52);
          for (let i = 0; i < K.combien(6); i++) {          // la terre part vers l'arrière
            const o = add(PUFF, e.x, y + 0.15, e.z, 0.14, rr(0.3, 0.5), rr(0.4, 0.65), C.terre, 0.95);
            vel(o, K.ux * rr(3, 7) + rr(-1.6, 1.6), rr(0.6, 2), K.uz * rr(3, 7) + rr(-1.6, 1.6), 1, 4.5);
          }
          K.rond(e.x, e.z, 1.5, C.creme, 0.38, 0.85);
          break;
        }
        case 'charge_end': {
          const fx = sin(h.yaw), fz = cos(h.yaw), x = e.x + fx * 0.8, z = e.z + fz * 0.8, y = K.sol(x, z);
          K.rond(x, z, 2.3, C.creme, 0.5, 1); K.dust(x, y, z, 11, 4.6, 0.5);
          if (e.reached) { K.eclat(x, y + 0.8, z, 0.85, C.ambre, 0.3); K.sparks(x, y + 0.7, z, 9, 7, 0.07, C.creme, fx * 0.5, fz * 0.5); }
          K.leaves(x, z, 6, 1.3, 2.8);
          break;
        }
        case 'wolf_death': {
          const w = K.monstre(state, e.id), f = w ? BESTIAIRE[w.espece] : null, L = w ? largeurDe(w) : 1;
          K.plusTard(0.42, 'chute', e.x, e.z, Math.min(2.2, L)); K.plusTard((f?.cadavre || LOUP.cadavre) - 0.5, 'fin', e.x, e.z);
          if (!f || f.blemi) K.plusTard(0.7, 'bleme', e.x, e.z, Math.min(2.6, L));
          break;
        }
        case 'wolf_respawn': { const w = K.monstre(state, e.id); if (w && hypot(w.x - h.x, w.z - h.z) < 40) { K.dust(w.x, K.sol(w.x, w.z), w.z, 9, 2, 0.5, C.fumee); K.leaves(w.x, w.z, 6, 0.8, 2.6); } break; }
        case 'hero_death': K.plusTard(0.55, 'chute', e.x, e.z); break;
        case 'mob_tombe': K.plusTard(0.35, 'chute', e.x, e.z); K.sparks(e.x, K.sol(e.x, e.z) + 0.6, e.z, 8, 3.6, 0.07, OS); break;
        case 'pare': { const w = K.monstre(state, e.id); if (!w) break; vers(state, w); const x = e.x + K.ux * 0.55, z = e.z + K.uz * 0.55, y = K.pied(e.x, e.z) + corpsDe(w); K.eclat(x, y, z, 0.5, C.acier, 0.22); K.sparks(x, y, z, 7, 5, 0.055, C.acier, K.ux * 0.6, K.uz * 0.6); K.nombre('alerte', 'Paré', e.x, K.pied(e.x, e.z) + sommetDe(w) + 0.4, e.z, cote(46, 0.5, e.id)); break; }
        default:
      }
    },
    update(dt) {
      for (let i = 0; i < later.length; i++) {
        const l = later[i];
        if (l.t < 0 || (l.t -= dt) > 0) continue;
        l.t = -1;
        RETARDS[l.kind](l.x, K.sol(l.x, l.z), l.z, l.k);
      }
    },
    /** Le vent de la Charge : il file de chaque côté, au ras du sol, jamais devant le visage ni sur le monstre. */
    ventCharge(h, c) {
      const y = K.sol(h.x, h.z), V = SORTS.charge.vitesse, side = (K.rand() < 0.5 ? -1 : 1) * rr(0.7, 1.3), hgt = rr(0.1, 0.9), back = rr(0, 0.5);
      const o = add(LINE, h.x - c.dx * back + c.dz * side, y + hgt, h.z - c.dz * back - c.dx * side, 0.03, 0.016, rr(0.18, 0.28), C.creme, 0.5);
      vel(o, c.dx * V * 0.25, 0, c.dz * V * 0.25); P[o + VROT] = rr(5, 8); P[o + ASP] = 7;
      for (let i = 0; i < (K.rand() < 0.24 ? 2 : 1); i++) {
        const p = add(PUFF, h.x - c.dx * 0.3 + rr(-0.25, 0.25), y + 0.12, h.z - c.dz * 0.3 + rr(-0.25, 0.25), 0.12, rr(0.28, 0.46), rr(0.35, 0.6), C.terre, 0.92);
        vel(p, -c.dx * 1.5 + rr(-1, 1), rr(0.4, 1.4), -c.dz * 1.5 + rr(-1, 1), 0, 3.5);
      }
    },
    clear() { for (const l of later) l.t = -1; },
  };
}
const _cote = { side: 0, big: 1, follow: 0 };
/** Réglages d'un chiffre : décalage (px), taille, qui il suit. Toujours le même objet : rien à ramasser ensuite. */
export function cote(side, big, follow) { _cote.side = side; _cote.big = big; _cote.follow = follow; return _cote; }
