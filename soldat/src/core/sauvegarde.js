// La sauvegarde : le personnage, sa progression, ce qu'il porte, ses quêtes, dans un texte. Les monstres et les arbres n'y sont pas.
// Ici on ne fait que le texte ; c'est l'affichage qui le range dans le téléphone (localStorage).
import { PROGRESSION, REPAS, SOLDAT } from './data.js';
import { classeValide, speValide } from './classes.js';
import { valide } from './perso.js';
import { rangeEquipement } from './objets.js';
import { rangeTalents } from './talents.js';
import { rangeGestes } from './gestes.js';
import { rangePieces } from './argent.js';
import { rangeRepas } from './repas.js';
import { XP_NIVEAUX } from './niveaux.js';
import { ZONES } from './zones.js';
import { exporteMonde, lieuSur } from './monde.js';
import { refaitSuivi, vaOu } from './quetes.js';
import { ouRevenir } from './camp.js';
import { collide, degage } from './map.js';
import { createGame } from './game.js';

/** À augmenter seulement si la forme du texte change. Version 1 : un soldat sans niveau, dans la forêt. */
export const VERSION_SAUVEGARDE = 2;

/** La part de vie à garder. Le repas en cours est payé : ce qu'il doit encore rendre compte aussi. */
const partDeVie = (h) => (h.alive && h.maxHp ? Math.round(Math.min(1, h.hp / h.maxHp + (h.repas ? REPAS.part * (1 - h.repas.t / REPAS.duree) : 0)) * 1000) / 1000 : 1);

/** Partie → texte à garder. */
export function sauve(state) {
  const { perso, equipement, sac, pieces, repas, prochainUid, zone, hero, gestes } = state, { classe, spe, niveau, xp, talents } = hero;
  // exporteMonde : quetes, coffres, caches, decouvertes, veilleuses, butins, camp (voir monde.js)
  return JSON.stringify({ jeu: 'petit-soldat', version: VERSION_SAUVEGARDE, perso, classe, spe, niveau, xp, talents, zone, equipement, sac, pieces, repas, vie: partDeVie(hero), prochainUid, gestes, ...exporteMonde(state) });
}

const estObjet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

/**
 * Texte → de quoi reprendre la partie, à donner tel quel à createGame. null s'il n'y a rien à en tirer.
 * Un texte abîmé est réparé autant que possible. Une sauvegarde de version 1 devient un soldat de niveau 1, avec tout ce qu'il portait.
 * Une version plus récente que ce jeu est lue de la même façon : on garde tout ce qu'on comprend, plutôt que d'effacer le personnage du joueur.
 */
export function charge(texte) {
  let lu;
  try { lu = JSON.parse(texte); } catch { return null; }
  if (!estObjet(lu) || !(estObjet(lu.perso) || estObjet(lu.equipement) || Array.isArray(lu.sac))) return null;
  const v1 = lu.version === 1, classe = v1 ? 'soldat' : classeValide(lu.classe);
  const niveau = !v1 && Number.isFinite(lu.niveau) ? Math.max(1, Math.min(PROGRESSION.niveauMax, Math.floor(lu.niveau))) : 1;
  const spe = niveau >= PROGRESSION.niveauSpe ? speValide(lu.spe, classe) : null;
  const { quetes, coffres, caches, decouvertes, veilleuses, butins, camp } = v1 ? {} : lu;   // vérifiés par initMonde, qui sait ce qui existe
  return {
    perso: valide(lu.perso), classe, spe, niveau,
    xp: !v1 && Number.isFinite(lu.xp) ? Math.max(0, Math.min(Math.max(0, XP_NIVEAUX[niveau] - 1), Math.floor(lu.xp))) : 0,
    talents: v1 ? {} : rangeTalents(lu.talents, classe, spe, niveau),
    zone: !v1 && typeof lu.zone === 'string' && Object.hasOwn(ZONES, lu.zone) ? lu.zone : 'foret',
    ...rangeEquipement({ ...lu, classe }),
    pieces: rangePieces(lu.pieces),
    repas: rangeRepas(lu.repas),
    vie: Number.isFinite(lu.vie) && lu.vie > 0 ? Math.min(1, lu.vie) : 1,       // la part de vie qui lui restait : elle ne remonte pas en rouvrant le jeu
    gestes: rangeGestes(lu.gestes),
    quetes, coffres, caches, decouvertes, veilleuses, butins, camp,
  };
}

// ───────────────────────── Reprendre où l'on était ─────────────────────────
const CALME = 16;                 // un monstre plus près que ça (m) : l'endroit n'est pas sûr, on reprend au refuge (ou à une lanterne, si elle est plus proche)

/** Comme sauve(), avec l'endroit où il se tient (tombé : celui où il va se relever) et la date (millisecondes). */
export function sauvePartie(state, date = 0) {
  const h = state.hero, r = (v) => Math.round(v * 100) / 100, p = h.alive ? h : ouRevenir(state);
  return JSON.stringify({ ...JSON.parse(sauve(state)), lieu: { x: r(p.x), z: r(p.z), yaw: r(h.yaw) }, date });
}

/** Texte → la partie, prête à jouer : sur place si l'endroit est sûr, sinon là où l'on se relève. null si le texte ne dit rien. */
export function reprend(texte, opts = {}) {
  const lu = charge(texte);
  if (!lu) return null;
  const state = createGame({ seed: 7, ...opts, ...lu }), { lieu } = JSON.parse(texte), { depart } = ZONES[state.zone], { refuge } = state.map, h = state.hero;
  const dit = estObjet(lieu) && Number.isFinite(lieu.x) && Number.isFinite(lieu.z), bon = dit && state.map.ouvert(lieu.x, lieu.z)
    && (lieuSur(state, lieu.x, lieu.z) || state.mobs.every((m) => Math.hypot(m.x - lieu.x, m.z - lieu.z) > CALME));
  const p = degage(state.map, collide(state.map, bon ? { x: lieu.x, z: lieu.z } : ouRevenir(state, dit ? lieu : refuge), SOLDAT.rayon), SOLDAT.rayon);     // on a pu bâtir ici depuis
  h.x = p.x; h.z = p.z; h.yaw = bon && Number.isFinite(lieu.yaw) ? lieu.yaw : depart.yaw;
  state.monde.sur.x = h.x; state.monde.sur.z = h.z;
  vaOu(state, state.monde.suivi = refaitSuivi(state));                       // les repères ont été choisis avant qu'il soit à sa place
  return state;
}
