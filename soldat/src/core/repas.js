// Les repas : la vie ne remonte jamais toute seule. Hors combat, on s'arrête et on mange ; bouger, frapper ou prendre un coup coupe le repas.
// On en trouve sur les monstres (REPAS.laisse), et ceux qui achètent nos affaires en vendent (argent.js).
import { RAISONS, REPAS } from './data.js';
import { emit } from './outils.js';

const refus = (code) => ({ ok: false, code, reason: RAISONS[code] });

/** Un nombre de repas venu d'une sauvegarde. Une partie d'avant les repas en reçoit autant qu'un nouveau personnage. */
export const rangeRepas = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(REPAS.max, Math.floor(v))) : REPAS.depart);

/** Peut-on manger maintenant ? null si oui, sinon le code du refus (voir RAISONS). */
export function empecheRepas(state) {
  const h = state.hero;
  if (!h.alive) return 'mort';
  if (h.inCombat) return 'en_combat';
  if (h.charge || h.bond || h.whirl || h.incante) return 'occupe';
  if (h.hp >= h.maxHp) return 'pleine_vie';
  if (!(state.repas > 0)) return 'sans_repas';
  return h.speed > 1 && !h.immobile ? 'en_marche' : null;      // le joystick est encore poussé : le repas serait coupé aussitôt
}

/** Commence un repas. Pendant qu'il mange, appuyer encore ne fait rien de plus. Renvoie { ok } ou { ok: false, code, reason }. */
export function mange(state) {
  const h = state.hero;
  if (h.repas) return { ok: true, deja: true };
  const code = empecheRepas(state);
  if (code) return refus(code);
  state.repas--;
  h.repas = { t: 0 };
  emit(state, 'repas', { reste: state.repas });
  return { ok: true };
}

/** Le repas s'arrête : fini (ou plus rien à soigner), ou coupé. Ce qui est déjà regagné reste. */
export function finRepas(state, fini = false) {
  const h = state.hero;
  if (!h.repas) return;
  h.repas = null;
  emit(state, 'repas_fin', { fini });
}

/** Une image de repas. `input` : bouger le coupe, tourner sur place non. */
export function stepRepas(state, input, dt) {
  const h = state.hero, r = h.repas;
  if (!r) return;
  if (h.inCombat || h.charge || h.bond || h.whirl || h.incante || h.blow || Math.hypot(input?.avance || 0, input?.cote || 0) > REPAS.bouge) {
    if (!r.t) state.repas++;                                     // pas une bouchée : rien n'est perdu
    finRepas(state);
    return;
  }
  const pris = Math.min(dt, REPAS.duree - r.t);
  r.t += dt;
  h.hp = Math.min(h.maxHp, h.hp + (h.maxHp * REPAS.part * pris) / REPAS.duree);
  if (r.t >= REPAS.duree - 1e-9 || h.hp >= h.maxHp) finRepas(state, true);
}

/** Un monstre vient de tomber : il avait peut-être de quoi manger. On le prend tout de suite. */
export function laisseRepas(state, mob) {
  // un tirage à part : la nourriture ne change ni les combats, ni le reste du butin
  if (!(state.rngRepas.next() < (REPAS.laisse[mob.espece] || 0)) || state.repas >= REPAS.max) return;
  state.repas++;
  emit(state, 'repas_trouve', { n: 1, total: state.repas, x: mob.x, z: mob.z });
}
