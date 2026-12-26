// L'argent : des pièces, gagnées en vendant ce qu'on ne porte pas à la personne qui achète, une par refuge (`achete` dans dialogues.js).
// Elle vend aussi de quoi manger (repas.js).
// Règles pures : rien ici ne dessine ni ne sauvegarde.
import { ARGENT, RAISONS, REPAS } from './data.js';
import { PNJS } from './dialogues.js';
import { baseDe } from './objets.js';
import { ZONES } from './zones.js';
import { vrai } from './conditions.js';
import { primeVente, rabaisRepas } from './camp.js';
import { emit } from './outils.js';

const refus = (code) => ({ ok: false, code, reason: RAISONS[code] });

/** Un nombre de pièces venu d'une sauvegarde : entier, jamais négatif. */
export const rangePieces = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(ARGENT.max, Math.floor(v))) : 0);

/** Ce qu'un objet rapporte : son score, multiplié selon sa rareté. 0 pour ce qui n'existe pas. `state` : la partie, si son grade compte (voir grades.js). */
export function prixDe(objet, state = null) {
  if (!baseDe(objet)) return 0;
  return Math.max(1, Math.round((Number(objet.score) || 0) * (ARGENT.parScore[objet.rarete] || ARGENT.parScore.commun) * primeVente(state)));
}

/** Qui achète dans cette zone : son nom de code, ou null. `state` : seulement si cette personne est déjà là. */
export const marchandDe = (zone, state = null) => ZONES[zone]?.pnj.find((p) => PNJS[p.id]?.achete && (!state || vrai(state, p.des)))?.id || null;

/** Peut-on faire affaire avec cette personne ? null si oui, sinon le code du refus. */
function empeche(state, pnj) {
  const h = state.hero;
  if (!h.alive) return 'mort';
  const p = PNJS[pnj]?.achete && state.pnj.find((x) => x.id === pnj);
  if (!p) return 'pas_marchand';
  return Math.hypot(p.x - h.x, p.z - h.z) > ARGENT.portee ? 'trop_loin' : null;
}

/** Le prix d'un repas dans cette zone. `state` : la partie, si son grade compte. */
export const prixRepas = (zone, state = null) => Math.ceil((ARGENT.repas[zone] || 0) * rabaisRepas(state, zone));

/** Achète `n` repas. Tout ou rien. Renvoie { ok: true, n, pieces (dépensées) } ou { ok: false, code, reason }. */
export function acheteRepas(state, pnj, n = 1) {
  const non = empeche(state, pnj);
  if (non) return refus(non);
  if (!Number.isInteger(n) || n < 1 || state.repas + n > REPAS.max) return refus('trop_de_repas');
  const pieces = prixRepas(state.zone, state) * n;
  if (state.pieces < pieces) return refus('pas_assez');
  state.pieces -= pieces;
  state.repas += n;
  emit(state, 'achat', { pnj, repas: n, pieces, total: state.pieces });
  return { ok: true, n, pieces };
}

/**
 * Vend des objets du sac (leurs numéros). Tout ou rien : si l'un d'eux n'y est plus, rien ne part. Ce qu'on porte ne se vend pas.
 * Renvoie { ok: true, objets, pieces (gagnées) } ou { ok: false, code, reason }.
 */
export function vendre(state, pnj, uids) {
  const non = empeche(state, pnj);
  if (non) return refus(non);
  const veut = new Set(uids), objets = state.sac.filter((o) => veut.has(o.uid));
  if (!veut.size || objets.length !== veut.size) return refus('objet_absent');
  const pieces = objets.reduce((s, o) => s + prixDe(o, state), 0);
  state.sac = state.sac.filter((o) => !veut.has(o.uid));
  state.pieces = rangePieces(state.pieces + pieces);
  emit(state, 'vente', { pnj, objets, pieces, total: state.pieces });
  return { ok: true, objets, pieces };
}
