// Les grands et petits moments : niveau gagné, quête rendue, coffre, objet ramassé, Veilleuse rallumée ;
// et l'entrée en scène des monstres : appel, renforts, changement de phase, brume.
import { MOTE, SPARK, FLAMME, ECLAT, ROT, VROT, ASP } from './particules.js';
import { FISSURE } from './marques.js';
import { FEU, LUMIERE, VAGUE } from './colonnes.js';
import { VIE } from './kit.js';
import { cote } from './coups.js';
import { C, corpsDe, sommetDe, largeurDe, sin, cos, TOUR, rgb } from './commun.js';
import { TOUR as VEILLEUSE } from '../decor/veilleuse.js';

const RARE = rgb(0x7fb8ff);
/** Le film de la Veilleuse rallumée, seconde par seconde : [quand, quoi]. */
const FILM = [[0, 'monte'], [0.85, 'prend'], [0.95, 'rayon'], [1.0, 'vague'], [1.75, 'vague'], [2.7, 'vague']], DUREE_FILM = 5.6;

export function creeMoments(K) {
  const { parts, colonnes, rr, rand } = K, { P, add, vel, sprite } = parts;
  const film = { t: -1, x: 0, z: 0, i: 0, seme: 0 };

  /** Des lueurs qui partent d'un point et filent dans la poitrine du personnage. */
  function verslui(state, x, y, z, n, col) {
    const h = state.hero, hy = K.pied(h.x, h.z) + 1.05;
    for (let i = 0; i < K.combien(n); i++) {
      const vie = rr(0.32, 0.62), a = rr(0, TOUR), d = rr(0.1, 0.5), x0 = x + sin(a) * d, y0 = y + rr(0, 0.5), z0 = z + cos(a) * d;
      const o = add(MOTE, x0, y0, z0, rr(0.06, 0.10), 0.05, vie, col), g = 7;
      vel(o, (h.x - x0) / vie, (hy - y0) / vie + g * vie / 2, (h.z - z0) / vie, g);           // une cloche qui retombe pile sur lui
    }
  }
  /** Une gerbe de pièces de lumière : jaillit droit, retombe. */
  function gerbe(x, y, z, n, col, force) {
    for (let i = 0; i < K.combien(n); i++) { const a = rr(0, TOUR), v = rr(0.5, 1.6), o = add(SPARK, x, y, z, rr(0.05, 0.085), 0.04, rr(0.6, 1.05), i % 3 ? col : C.creme); vel(o, sin(a) * v, force * rr(0.65, 1.1), cos(a) * v, 10, 0.4); P[o + VROT] = 0.45; P[o + ASP] = 1.3; }
  }
  const lumiere = (x, y, z, r, haut, vie, col, a = 1) => colonnes.pose(LUMIERE, x, y - 0.05, z, { ay: haut, r0: r, r1: r * 0.9, e0: r * 1.25, e1: r * 1.05, vie, a }, col);

  function scene(quoi) {
    const { x, z } = film, y = K.pied(x, z), f = y + VEILLEUSE.flamme;
    if (quoi === 'monte') { K.motes(x, y, z, 14, C.or, 2.6, 5); K.onde(x, z, 7, C.or, 0.8); }
    else if (quoi === 'prend') {
      colonnes.pose(FEU, x, f - 1.2, z, { ay: 8.5, r0: 1.7, r1: 1.0, e0: 2.4, e1: 1.6, vie: 1.5 }, C.feu); colonnes.pose(FEU, x, f - 1.2, z, { ay: 5, r0: 1.4, r1: 2, e0: 2.6, e1: 3, vie: 1.0 }, C.feuVif);
      K.eclat(x, f + 1, z, 5.2, C.feuVif, 0.42); K.anneau(x, f + 1, z, 7.5, C.or, 0.9); gerbe(x, f + 1, z, 16, C.feuVif, 11);
      for (let i = K.combien(18); i > 0; i--) { const a = rr(0, TOUR), v = rr(4, 11), o = add(SPARK, x, f + 0.6, z, rr(0.12, 0.22), 0.08, rr(0.9, 1.7), C.feuVif); vel(o, sin(a) * v, rr(3, 9), cos(a) * v, 7, 0.5); P[o + VROT] = 0.5; P[o + ASP] = 1.6; }
    } else if (quoi === 'rayon') { lumiere(x, f - 1, z, 2.1, 30, 4.2, C.or); lumiere(x, y, z, 4.6, 15, 3.2, C.or, 0.75); }
    else { K.onde(x, z, 34, C.or, 2.5, 0.95); K.onde(x, z, 14, C.creme, 1.1, 0.7); }
  }

  return {
    film,
    onEvent(e, state) {
      const h = state.hero, sol = K.sol(h.x, h.z), y = K.pied(h.x, h.z);
      switch (e.type) {
        case 'niveau':                             // la colonne d'or : elle jaillit, tient une demi-seconde, s'efface
          lumiere(h.x, y, h.z, 0.95, 6.5, 1.25, C.or); lumiere(h.x, y, h.z, 0.45, 9, 0.95, C.creme, 0.9);
          K.onde(h.x, h.z, 5.5, C.or, 0.75); K.onde(h.x, h.z, 3, C.creme, 0.5); K.anneau(h.x, y + 1, h.z, 1.7, C.or, 0.5); K.motes(h.x, y, h.z, 18, C.or, 1.1, 4.2); gerbe(h.x, y + 0.4, h.z, 14, C.or, 6.5);
          break;
        case 'quete_rendue': lumiere(h.x, y, h.z, 0.7, 4, 0.9, C.or, 0.8); K.onde(h.x, h.z, 3, C.or, 0.55); K.motes(h.x, y, h.z, 11, C.or, 0.8, 3); gerbe(h.x, y + 0.6, h.z, 8, C.or, 5); break;
        case 'quete_prise': K.rond(h.x, h.z, 1.5, C.or, 0.45); K.motes(h.x, y, h.z, 6, C.or, 0.6, 2.4); break;
        case 'xp': if (e.amount > 0) K.nombre('xp', `+${Math.round(e.amount)} XP`, h.x, y + 2, h.z, cote(0, 1, -1)); break;
        case 'soin': if (e.amount >= 1) { K.nombre('soin', `+${Math.round(e.amount)}`, h.x, y + 1.5, h.z, cote(-40, 1, -1)); K.motes(h.x, y, h.z, 5, C.feuille, 0.5, 2); } break;
        case 'coffre_ouvert': {
          const s = K.sol(e.x, e.z), c = e.rare ? RARE : C.or;
          lumiere(e.x, s, e.z, e.rare ? 0.75 : 0.55, e.rare ? 7 : 3.2, e.rare ? 1.8 : 1, C.or); if (e.rare) lumiere(e.x, s, e.z, 1.15, 5, 1.5, RARE, 0.9);
          K.eclat(e.x, s + 0.7, e.z, e.rare ? 1.3 : 0.8, C.or, 0.32); K.onde(e.x, e.z, e.rare ? 5 : 2.6, c, 0.6); gerbe(e.x, s + 0.6, e.z, e.rare ? 20 : 11, C.or, e.rare ? 7.5 : 5.6); K.motes(e.x, s + 0.3, e.z, e.rare ? 14 : 7, c, 0.8, 3);
          verslui(state, e.x, s + 0.6, e.z, 6, c);
          break;
        }
        case 'ramasse': case 'loot_take': { const s = K.sol(e.x, e.z); K.rond(e.x, e.z, 0.9, C.or, 0.32); sprite(ECLAT, e.x, s + 0.4, e.z, 0.6, C.creme, 1, 0.5, 0); verslui(state, e.x, s + 0.3, e.z, 8, C.or); break; }
        case 'repas_trouve': K.plusTard(0.45, 'repas', e.x, e.z); break;      // après le dernier coup et son chiffre
        case 'butin_quete': K.motes(h.x, y, h.z, 6, C.or, 0.5, 2.6); break;
        case 'active': {
          const s = K.sol(e.x, e.z);
          if (e.lieu === 'veilleuse') break;       // la grande scène arrive avec l'événement « veilleuse »
          if (/lanterne|feu|cloche/.test(e.lieu)) K.flammes(e.x, s + 1, e.z, 6, 1.4, 0.24, C.feuVif, 2);
          K.eclat(e.x, s + 1, e.z, 0.7, C.or, 0.3); K.onde(e.x, e.z, 3, C.or, 0.6); K.motes(e.x, s + 0.4, e.z, 9, C.or, 0.7, 2.4);
          break;
        }
        case 'veilleuse': film.t = 0; film.i = 0; film.x = e.x; film.z = e.z; film.seme = 0; break;
        // ── les monstres ──
        case 'appel': {                            // trois ronds de son au-dessus de lui : des renforts vont venir
          const w = K.monstre(state, e.id), k = w ? sommetDe(w) - 0.1 : 1.4;
          for (let i = 0; i < 3; i++) K.plusTard(0.05 + i * e.delai / 3.2, 'echo', e.x, e.z, k);
          K.onde(e.x, e.z, 6, C.danger, e.delai * 0.9, 0.7);
          break;
        }
        case 'mob_apparait': { const s = K.sol(e.x, e.z); K.dust(e.x, s, e.z, 10, 2.6, 0.55, C.fumee); K.leaves(e.x, e.z, 6, 0.8, 2.6); K.rond(e.x, e.z, 1.7, C.danger, 0.5); break; }
        case 'mob_part': K.volute(e.x, K.sol(e.x, e.z) + 0.1, e.z, 7, 0.5, 0.5, C.brume, 0.8); break;
        case 'mob_releve': { const s = K.sol(e.x, e.z); colonnes.pose(VAGUE, e.x, s - 0.1, e.z, { ay: 1.7, r0: 1.4, e0: 0.4, vie: 0.6 }, C.blafard); K.motes(e.x, s, e.z, 11, C.blafard, 0.7, 3.4); K.rond(e.x, e.z, 1.7, C.blafard, 0.5); break; }
        case 'dissipe': K.volute(e.x0, K.sol(e.x0, e.z0) + 0.5, e.z0, 7, 0.45, 0.46, C.suie, 0.75); K.volute(e.x, K.sol(e.x, e.z) + 0.5, e.z, 6, 0.45, 0.42, C.brume, 0.8); K.motes(e.x, K.sol(e.x, e.z), e.z, 5, C.blafard, 0.6); break;
        case 'phase': {                            // il change de visage : une onde pâle, la terre se fend, le Blême sort de lui
          const w = K.monstre(state, e.id); if (!w) break;
          const s = K.sol(w.x, w.z), r = 2.4 + 1.6 * largeurDe(w);
          K.marques.pose(FISSURE, w.x, w.z, r * 0.8, C.blafard, VIE(2.2, 1, 1, 0.2, rand())); K.onde(w.x, w.z, r * 1.7, C.blafard, 0.8); colonnes.pose(VAGUE, w.x, s - 0.1, w.z, { ay: 2.6, r0: 0.6, e0: r, vie: 0.75 }, C.blafard);
          lumiere(w.x, s, w.z, 0.9 * largeurDe(w), 7, 1.2, C.blafard, 0.9); K.anneau(w.x, s + corpsDe(w), w.z, 2.4, C.neige, 0.5); K.dust(w.x, s, w.z, 12, 4.6, 0.7); K.motes(w.x, s, w.z, 16, C.blafard, r * 0.5, 4);
          break;
        }
        case 'garde': { const w = K.monstre(state, e.id); if (w) { K.vers(state, w); const x = w.x + K.ux * 0.5, z = w.z + K.uz * 0.5, q = K.pied(w.x, w.z) + corpsDe(w); K.anneau(x, q, z, 0.62, C.acier, 0.35); add(ECLAT, x, q + 0.2, z, 0.5, 0.6, 0.35, C.neige); } break; }
        case 'esquive': { const w = K.monstre(state, e.id); if (w) K.nombre('alerte', 'Hors d’atteinte', e.x, K.pied(e.x, e.z) + sommetDe(w) + 0.3, e.z, cote(0, 0.46, e.id)); break; }
        case 'desequilibre': { const w = K.monstre(state, e.id); if (w) { K.nombre('alerte', 'Déséquilibré !', e.x, K.pied(e.x, e.z) + sommetDe(w) + 0.5, e.z, cote(0, 0.56, e.id)); K.dust(e.x, K.sol(e.x, e.z), e.z, 6, 1.8, 0.36); } break; }
        case 'effet':                              // on ne l'écrit que pour la cible, et la première fois
          if (e.refreshed || e.target === 'hero' || e.target !== h.targetId || !MOTS[e.type]) break;
          { const w = K.monstre(state, e.target); if (w) K.nombre('alerte', w.effets[e.type]?.glace ? 'Gelé' : MOTS[e.type], w.x, K.pied(w.x, w.z) + sommetDe(w) + 0.5, w.z, cote(0, 0.56, e.target)); }
          break;
        case 'hero_revive': K.rond(e.x, e.z, 2, C.or, 0.7, 1); K.motes(e.x, sol, e.z, 16, C.or); K.dust(e.x, sol, e.z, 7, 2, 0.4, C.fumee); lumiere(e.x, y, e.z, 0.75, 4, 1.1, C.or, 0.7); break;
        default:
      }
    },
    update(dt, state) {
      if (film.t < 0) return;
      film.t += dt;
      while (film.i < FILM.length && film.t >= FILM[film.i][0]) scene(FILM[film.i++][1]);
      const { x, z } = film, y = K.pied(x, z), h = state.hero;
      film.seme += dt;
      const pas = K.eco ? 0.07 : 0.035;
      while (film.seme > pas) {
        film.seme -= pas;
        if (film.t < 0.9) {                        // l'huile prend : la flamme grimpe en spirale le long de la tour
          const q = film.t / 0.9, a = q * 14, r = 2.5, o = add(FLAMME, x + sin(a) * r, y + 1 + q * (VEILLEUSE.flamme - 1), z + cos(a) * r, 0.5, 0.15, 0.6, C.feu); vel(o, 0, 1, 0, 0, 1); P[o + ROT] = 0; P[o + ASP] = 1.5;
        } else if (film.t > 1.6 && film.t < DUREE_FILM - 1) {   // puis une pluie douce de braises, autour du joueur
          const a = rr(0, TOUR), d = rr(0.8, 7), qx = h.x + sin(a) * d, qz = h.z + cos(a) * d, o = add(MOTE, qx, K.sol(qx, qz) + rr(3.5, 6), qz, rr(0.05, 0.09), 0.03, rr(1.3, 2.2), rand() < 0.6 ? C.or : C.feuVif); vel(o, rr(-0.5, 0.5), -1.6, rr(-0.5, 0.5), 0.3, 0);
        }
      }
      if (film.t > DUREE_FILM) film.t = -1;
    },
    clear() { film.t = -1; },
  };
}
const MOTS = { racine: 'Immobilisé', etourdi: 'Étourdi', marque: 'Marqué' };
