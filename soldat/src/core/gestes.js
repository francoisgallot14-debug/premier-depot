// « Tu connais ses gestes » : à chaque fois qu'on tombe face à un chef ou un élite, on apprend un peu à le lire, lui et personne d'autre.
// Un cran par défaite, 6 au plus : on frappe un peu plus fort, on encaisse un peu mieux. Le battre remet tout à zéro.
// Les crans sont dans state.gestes, { nom du monstre: crans }, et dans la sauvegarde. Rien ne se calcule à chaque image : seulement quand un coup porte.
import { GESTES } from './data.js';
import { BESTIAIRE } from './bestiaire.js';
import { ZONES } from './zones.js';
import { emit } from './outils.js';

const cle = (espece, nom) => nom || espece;
/** Tous ceux qu'on peut apprendre à lire : les chefs et les élites du monde. */
const CONNUS = new Set(Object.values(ZONES).flatMap((z) => z.meutes)
  .filter((m) => (m.rang || BESTIAIRE[m.espece].rang) !== 'normal').map((m) => cle(m.espece, m.nom)));

/** Combien de crans a-t-on contre ce monstre ? Toujours 0 contre un monstre ordinaire ou un renfort. */
export const gestesConnus = (state, mob) => (mob.rang === 'normal' || mob.renfort ? 0 : state.gestes?.[cle(mob.espece, mob.meute.nom)] || 0);
/** Par quoi sont multipliés les coups qu'on lui donne, et ceux qu'on reçoit de lui. */
export const gestesDonnes = (state, mob) => 1 + GESTES.degats * gestesConnus(state, mob);
export const gestesRecus = (state, mob) => 1 - GESTES.recus * gestesConnus(state, mob);

/** On vient de tomber pendant un duel contre lui. */
export function apprendGestes(state, mob) {
  const k = cle(mob.espece, mob.meute.nom), n = gestesConnus(state, mob);
  if (mob.rang === 'normal' || mob.renfort || n >= GESTES.max) return;
  state.gestes[k] = n + 1;
  emit(state, 'gestes', { id: mob.id, espece: mob.espece, nom: mob.nom, crans: n + 1 });
}
/** On l'a battu : on repart de zéro, il peut revenir la tête haute. */
export function oublieGestes(state, mob) { if (gestesConnus(state, mob)) delete state.gestes[cle(mob.espece, mob.meute.nom)]; }

/** Remet en ordre ce qu'on lit dans une sauvegarde : une ancienne partie n'a rien, un nom inconnu ou un nombre abîmé est laissé de côté. */
export function rangeGestes(lu) {
  const out = {};
  if (lu && typeof lu === 'object') for (const k of Object.keys(lu)) if (CONNUS.has(k) && lu[k] >= 1) out[k] = Math.min(GESTES.max, Math.floor(lu[k]));
  return out;
}
