// La page qu'on lit une seule fois en rouvrant une partie d'avant le camp : le camp a changé pendant qu'on n'était pas là.
// state.monde.rattrape (posé par initCamp, jamais gardé) : { grade, ajoutees: [quêtes comptées comme faites], debut: true si la palissade reste à faire,
// donne: [{ id, xp, objet }], ce qu'une quête sautée, mais qui existait déjà, a donné quand même }.

import { vrai } from '../core/conditions.js';
import { GRADES } from '../core/grades.js';
import { nomObjet } from '../core/objets.js';
import { QUETES } from '../core/quetes.js';
import { fr } from '../core/outils.js';

/** Trois lignes au plus, et rien qui ne soit vrai dans cette partie-ci. Rend { sur, titre, lignes, allumee } pour ui.story, ou null. */
export function reprise(state) { const p = page(state); return p && { ...p, lignes: p.lignes.map(fr) }; }
function page(state) {
  const r = state.monde.rattrape, fait = (id) => state.quetes.faites.includes(id);
  if (!r) return null;
  const allumee = state.veilleuses.includes('foret');
  const part = (r.donne || []).map(({ id, xp, objet }) => `« ${QUETES[id].titre} » s’est faite sans toi. Ta part quand même : ${nomObjet(objet)}${xp ? `, et ${xp} points d’expérience` : ''}.`);
  if (r.debut) return {
    sur: 'Cette nuit', titre: 'Le camp est à rebâtir', allumee,
    lignes: [
      `Les bêtes ont mis la palissade à terre. ${vrai(state, 'contrat') ? 'Le tableau a tenu bon.' : 'Le tableau a brûlé avec.'}`,       // un contrat en cours : le tableau est debout, on nous y envoie
      ...(fait('f3') ? [] : [fait('f2') ? 'Perrine a sa roue cassée, sur la route du sud.' : 'Perrine est quelque part sur la route du sud.']),
      ...part,
      'Aide les gens du camp : tout va se relever, et mieux qu’avant.',
    ],
  };
  const bati = [fait('g2') && 'une forge', fait('g4') && 'une tour de guet', fait('g5') && 'des remparts'].filter(Boolean), et = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0]);
  const gens = ['Colin le bûcheron', fait('g2') && 'Mahaut la forgeronne', fait('g3') && 'trois recrues'].filter(Boolean);
  return {
    sur: 'Pendant ton absence', titre: 'Le camp a grandi', allumee,
    lignes: [
      ...(bati.length ? [`À la Clairière du Guet, il y a maintenant ${et(bati)}.`] : []),
      // pas plus de trois lignes : ce qu'on a reçu passe avant qui est venu, qu'on verra en arrivant
      ...(part.length && bati.length ? part : [`${et(gens)} ${gens.length > 1 ? 'ont' : 'a'} rejoint le camp.`, ...part]),
      ...(r.grade > 0 ? [`Ton nouveau grade : ${GRADES[r.grade].nom} du Guet. Ce qu’il t’apporte est dans le Journal, page « Le Guet ».`] : []),
    ],
  };
}
