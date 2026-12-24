// Point d'entrée des règles du jeu.
export * from './data.js';
export { createRng } from './rng.js';
export { createMap, groundHeight, collide, steer } from './map.js';
export {
  createGame, update, selectTarget, castSpell, spellStatus, revive,
  getWolf, getTarget, targetDistance, faitFace, cycleTarget, commandes, angleDiff,
} from './game.js';
export {
  EMPLACEMENTS, NOMS_EMPLACEMENTS, ENSEMBLES, OBJETS, baseDe, avecArticle, scoreGlobal, rangeEquipement,
  equiper, retirer, jeter, comparer, butinProche, ramasser,
} from './objets.js';
export { RACES, RUBRIQUES, personnageParDefaut, hasard, valide, nettoieNom, trouveChoix } from './perso.js';
export { VERSION_SAUVEGARDE, sauve, charge } from './sauvegarde.js';
