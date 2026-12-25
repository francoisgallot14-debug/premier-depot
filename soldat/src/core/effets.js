// Les effets posés sur quelqu'un (un monstre ou le personnage) : ralenti, racine, étourdi, saignement, brûlure, poison, marque.
// Chacun est rangé dans `cible.effets` : { ralenti: null, racine: null, … }. null : il n'a rien.
import { EFFETS, RANGS } from './data.js';
import { emit } from './outils.js';
import { hurtMob } from './mobs.js';
import { hurtHero } from './heros.js';

const TYPES = Object.keys(EFFETS);
const CONTROLES = ['ralenti', 'racine', 'etourdi'];

/** Les effets d'un nouveau venu : aucun. */
export const sansEffet = () => ({ ralenti: null, racine: null, etourdi: null, saigne: null, brule: null, poison: null, marque: null });

const nomDe = (state, cible) => (cible === state.hero ? 'hero' : cible.id);

/**
 * Pose un effet, ou relance celui qui y est déjà (on garde le plus long et le plus fort).
 * @param {{duree:number, k?:number, parSeconde?:number, intervalle?:number, sort?:string}} e parSeconde : dégâts déjà calculés, niveau compris
 */
export function poseEffet(state, cible, type, e) {
  const mob = cible !== state.hero, avant = cible.effets[type];
  let t = e.duree;
  if (mob && CONTROLES.includes(type)) t *= RANGS[cible.rang].tenace;     // élites et chefs résistent
  cible.effets[type] = {
    t: avant ? Math.max(avant.t, t) : t,
    k: e.k == null ? 1 : avant && type === 'ralenti' ? Math.min(avant.k, e.k) : e.k,
    parSeconde: Math.max(avant?.parSeconde || 0, e.parSeconde || 0),
    intervalle: e.intervalle || 1, nextTick: avant ? Math.min(avant.nextTick, e.intervalle || 1) : e.intervalle || 1,
    sort: e.sort || null, glace: e.glace || null,
  };
  const target = nomDe(state, cible);
  if (mob && type === 'saigne') emit(state, 'bleed_start', { targetId: cible.id, refreshed: !!avant });
  if (mob && type === 'ralenti') emit(state, 'slow_start', { targetId: cible.id, refreshed: !!avant, x: cible.x, z: cible.z });
  emit(state, 'effet', { target, type, duree: t, refreshed: !!avant });
  return t;
}

export function enleveEffet(state, cible, type) {
  if (!cible.effets[type]) return;
  cible.effets[type] = null;
  if (cible !== state.hero) {
    if (type === 'saigne') emit(state, 'bleed_end', { targetId: cible.id });
    if (type === 'ralenti') emit(state, 'slow_end', { targetId: cible.id });
  }
  emit(state, 'effet_fin', { target: nomDe(state, cible), type });
}

export function enleveEffets(state, cible) {
  for (const type of TYPES) enleveEffet(state, cible, type);
}

/** Le temps passe : ce qui blesse blesse, ce qui est fini s'en va. Renvoie false si la cible en est morte. */
export function stepEffets(state, cible, dt) {
  const mob = cible !== state.hero;
  for (const type of TYPES) {
    const e = cible.effets[type];
    if (!e) continue;
    e.t -= dt;
    const source = EFFETS[type].hit;
    if (source) {
      e.nextTick -= dt;
      if (e.nextTick <= 1e-6) {
        e.nextTick += e.intervalle;
        const degats = Math.max(1, Math.round(e.parSeconde * e.intervalle));
        if (mob) hurtMob(state, cible, degats, source); else hurtHero(state, degats, null, source);
        if (mob ? cible.mode === 'dead' : !cible.alive) return false;
      }
    }
    if (e.t <= 1e-6) enleveEffet(state, cible, type);
  }
  return true;
}

/** Part de sa vitesse qui lui reste : 0 s'il est immobilisé ou étourdi. */
export function vitesseDe(cible) {
  const e = cible.effets;
  return e.racine || e.etourdi ? 0 : e.ralenti ? e.ralenti.k : 1;
}
/** Ralenti, gelé, immobilisé ou étourdi. */
export const estGele = (cible) => !!(cible.effets.ralenti || cible.effets.racine || cible.effets.etourdi);
