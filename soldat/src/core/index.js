// Point d'entrée des règles du jeu.
export * from './data.js';
export { createRng } from './rng.js';
export { createMap, groundHeight, collide, steer } from './map.js';
export {
  createGame, update, selectTarget, castSpell, spellStatus, revive,
  getWolf, getTarget, targetDistance, faitFace, cycleTarget, commandes, angleDiff,
} from './game.js';
