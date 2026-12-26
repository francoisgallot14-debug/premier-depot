// La partie : la créer, la faire avancer, se relever. Aucune 3D ici.
// L'affichage lit `state` et réagit aux événements renvoyés par update().
//   heros.js : le personnage    sorts.js : ses sorts, ce qui vole et reste au sol    effets.js : ralenti, brûlure…
//   mobs.js : les monstres      techniques.js : leurs attaques annoncées             niveaux.js, talents.js : la progression
//   monde.js : personnages, coffres, quêtes, passages
import { SOLDAT, PROGRESSION } from './data.js';
import { classeValide, speValide } from './classes.js';
import { ZONES } from './zones.js';
import { createRng } from './rng.js';
import { createMap, collide } from './map.js';
import { rangeEquipement, stepButins } from './objets.js';
import { valide } from './perso.js';
import { rangeTalents } from './talents.js';
import { recalcule, XP_NIVEAUX } from './niveaux.js';
import { emit } from './outils.js';
import { createHero, stepHero } from './heros.js';
import { stepTirs, stepZones } from './sorts.js';
import { goHome, retirePartis, separateMobs, stepMob } from './mobs.js';
import { stepAnnonces } from './techniques.js';
import { rangeGestes } from './gestes.js';
import { rangePieces } from './argent.js';
import { rangeRepas } from './repas.js';
import { initMonde, stepMonde, surEvenementMonde } from './monde.js';
import { ouRevenir } from './camp.js';

export { angleDiff } from './outils.js';
export { basculeAttaque, commandes, cycleTarget, faitFace, getAmi, getTarget, porteeAuto, selectTarget, soigne, targetDistance } from './heros.js';
export { castSpell, detailsSort, porteeSort, spellStatus } from './sorts.js';
export { creeMobs, getWolf, poseMob } from './mobs.js';

const PAS_MAX = 1 / 60;
const entier = (v, a, b, defaut) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.floor(v))) : defaut);

/**
 * Crée une partie. Angles : yaw = 0 regarde vers +z ; avant = (sin yaw, cos yaw).
 * Reprendre une sauvegarde : createGame({ seed, ...charge(texte) }). Sans rien : un soldat de niveau 1 dans la forêt.
 * @param {{seed?: number, map?: object, zone?: string, classe?: string, spe?: string, niveau?: number, xp?: number, talents?: object,
 *   perso?: object, equipement?: object, sac?: object[], pieces?: number, repas?: number, vie?: number (0 à 1), prochainUid?: number, graineButin?: number,
 *   quetes?: object, gestes?: object, coffres?: string[], decouvertes?: string[], veilleuses?: string[], camp?: object, ouvert?: boolean (la Blême ne ferme rien : essais)}} [opts]
 */
export function createGame(opts = {}) {
  const seed = opts.seed ?? 7;
  const zone = typeof opts.zone === 'string' && Object.hasOwn(ZONES, opts.zone) ? opts.zone : 'foret';
  const classe = classeValide(opts.classe), niveau = entier(opts.niveau, 1, PROGRESSION.niveauMax, 1);
  const spe = niveau >= PROGRESSION.niveauSpe ? speValide(opts.spe, classe) : null;
  const xp = entier(opts.xp, 0, Math.max(0, XP_NIVEAUX[niveau] - 1), 0);
  const state = {
    time: 0,
    seed,
    zone,
    map: opts.map || createMap(zone, seed),
    rng: createRng(seed * 7919 + 13),
    hero: createHero({ classe, spe, niveau, xp, talents: rangeTalents(opts.talents, classe, spe, niveau) }, ZONES[zone].depart),
    mobs: [],
    get wolves() { return this.mobs; }, set wolves(l) { this.mobs = l; },   // l'ancien nom
    tirs: [],                 // ce qui vole (voir sorts.js)
    zonesSol: [],             // ce qui reste au sol : pluie de flèches, spores, pièges…
    annonces: [], duel: false,             // les attaques annoncées en ce moment (voir techniques.js)
    prochainMob: 1, prochainUidTir: 1,
    perso: valide(opts.perso),   // l'apparence choisie par le joueur (voir perso.js)
    ...rangeEquipement({ ...opts, classe }),    // equipement {tete, cou…}, sac [objets], prochainUid (voir objets.js)
    pieces: rangePieces(opts.pieces),           // l'argent (voir argent.js)
    repas: rangeRepas(opts.repas),              // de quoi manger (voir repas.js)
    rngRepas: createRng((opts.graineButin ?? seed * 7349) + 211),
    butins: [],               // au sol : {id, x, z, objets, t (temps écoulé)}
    prochainButin: 1,
    // Tirages du butin, à part : ils ne changent pas les combats. Le jeu donne une graineButin neuve à chaque ouverture,
    // sinon les premiers monstres laisseraient toujours les mêmes objets.
    rngButin: createRng(opts.graineButin ?? seed * 104729 + 71),
    kills: 0,
    gestes: rangeGestes(opts.gestes),   // ce qu’on sait des chefs qui nous ont battus : { nom: crans } (voir gestes.js)
    events: [],
  };
  recalcule(state);
  if (opts.vie > 0 && opts.vie < 1) state.hero.hp = Math.max(1, state.hero.maxHp * opts.vie);
  initMonde(state, opts);            // le monde, et ceux qui y vivent
  return state;
}

/** Se relève au refuge, ou à la lanterne la plus proche (voir camp.js), en pleine forme. Mourir ne coûte rien. */
export function revive(state) {
  const h = state.hero;
  if (h.alive) return false;
  const { classe, spe, niveau, xp, talents } = h, z = ZONES[state.zone];
  // on remplace tout, sauf ce qui fait la progression
  Object.assign(h, createHero({ classe, spe, niveau, xp, talents }, { ...z.depart, ...collide(state.map, ouRevenir(state), SOLDAT.rayon) }));
  recalcule(state);
  for (const w of state.mobs) if (w.mode !== 'dead') goHome(state, w);
  emit(state, 'hero_revive', { x: h.x, z: h.z });
  return true;
}

/**
 * Avance le jeu de dt secondes.
 * @param {object} state
 * @param {{avance?: number, cote?: number, tourne?: number}} input de −1 à 1. avance : 1 devant, −1 derrière ;
 *   cote : pas de côté, 1 à droite ; tourne : il pivote, 1 à droite
 * @param {number} dt
 * @returns {Array<object>} événements survenus (voir docs/SPEC.md et docs/MONDE.md)
 */
export function update(state, input, dt) {
  const n = Math.max(1, Math.ceil(dt / PAS_MAX - 1e-6));
  for (let i = 0; i < n; i++) step(state, input, dt / n);
  // les quêtes écoutent tout ce qui se passe, et peuvent ajouter leurs propres événements à la suite
  for (let i = 0; i < state.events.length; i++) surEvenementMonde(state, state.events[i]);
  const out = state.events;
  state.events = [];
  return out;
}

function step(state, input, dt) {
  state.time += dt;
  stepHero(state, input, dt);
  stepTirs(state, dt);
  for (let i = 0; i < state.mobs.length; i++) stepMob(state, state.mobs[i], dt);
  stepAnnonces(state, dt);
  stepZones(state, dt);
  stepButins(state, dt);
  stepMonde(state, dt);
  separateMobs(state);
  retirePartis(state);
  const h = state.hero;
  let chased = false;
  state.duel = false;                                                  // un chef se bat : les monstres voisins n'approchent pas
  for (const w of state.mobs) if (w.mode === 'chase' || w.mode === 'alert') { chased = true; if (w.rang === 'chef') state.duel = true; }
  const on = h.alive && (chased || state.time - h.lastFight < SOLDAT.finDeCombat);
  if (on !== h.inCombat) { h.inCombat = on; emit(state, 'combat', { on }); }
}
