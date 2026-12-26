// Les grades du Guet. Aucune règle ici : des mots et des nombres (les règles sont dans camp.js).
// `renom` : la renommée qu'il faut. `si` : ce qui doit être fait en plus (voir conditions.js).
// Les noms valent pour tout le monde, homme ou femme.
// Avec la seule histoire principale, chaque grade tombe juste : Garde après g1, Vigie après g2, Chef de ronde après g3, Bras droit après g4, Émissaire après f9.
import { fr } from './outils.js';

/** Ce que rapporte une quête rendue, en renommée. `camp` : celles qui font grandir le camp. */
export const RENOM = { histoire: 10, annexe: 6, camp: 15, contrat: 3 };

export const GRADES = [
  {
    id: 'recrue', nom: 'Recrue', renom: 0,
    charge: 'Apporter au camp ce qui lui manque.',
    avantage: 'Une place près du feu.',
  },
  {
    id: 'garde', nom: 'Garde', renom: 40,
    charge: 'Le tableau du Guet : les petits travaux du camp passent par toi.',
    avantage: 'Perrine te nourrit à moitié prix.',
    dit: [
      'Approche. Plus près. Moi, je ne peux pas me lever.',
      'Un feu, des peaux, une soupe, une palissade. J’ai connu des gardes qui en faisaient moins en dix ans. J’en ai même épousé un.',
      'Tu n’es plus une recrue. Tu fais partie du Guet. Le tableau est à toi : ce que les gens demandent, c’est toi qui t’en charges.',
    ],
  },
  {
    id: 'vigie', nom: 'Vigie', renom: 70,
    charge: 'Trois lanternes à planter où tu veux, aux relais des sentiers.',
    avantage: 'Rien n’attaque près d’une lanterne, et tu te relèves à la plus proche.',
    dit: [
      'Avant, les gens disaient : « Va demander à Brune. » Maintenant ils disent : « Va demander à {nom}. » Je ne suis pas vexée. Un peu.',
      'Prends ces trois lanternes. Il y a de vieux relais au bord des sentiers. Choisis les tiens.',
      'Là où ça brûle, la Blême n’entre pas. C’est petit, une lanterne. Mais c’est têtu.',
    ],
  },
  {
    id: 'ronde', nom: 'Chef de ronde', renom: 85, si: 'g3',
    charge: 'Poster les trois recrues aux relais que tu as allumés.',
    avantage: 'Là où quelqu’un veille, les bêtes s’en vont. Et Perrine t’offre un repas pour chaque quête rendue au camp.',
    dit: [
      'Odon a peur du noir. Ysolde a peur de la poussière. Le petit Luc n’a peur de rien, et c’est lui qui m’inquiète.',
      'Ils ont deux jambes chacun, et personne pour leur dire où les mettre. Toi, ils t’écoutent.',
      'Place-les aux relais. Si ça ne va pas, change-les de place. C’est ça, commander : c’est toi qui vois.',
    ],
  },
  {
    id: 'bras_droit', nom: 'Bras droit', renom: 100, si: 'g4',
    charge: 'Choisir les couleurs du camp, et de quoi seront faits ses remparts.',
    avantage: 'Une solde à chaque quête rendue.',
    dit: [
      'Je n’ai plus qu’une jambe. Il me manquait un bras droit.',
      '… J’attends de la placer depuis le premier jour. Laisse-moi en profiter.',
      'Les couleurs, les remparts, c’est toi qui décides. Et tu toucheras une solde. Elle est ridicule. C’est la même que la mienne.',
    ],
  },
  {
    id: 'emissaire', nom: 'Émissaire', renom: 145, si: 'f9',
    charge: 'Parler au nom du Guet, bien plus loin que la forêt.',
    avantage: 'Tous les refuges te nourrissent à moitié prix, et paient mieux ce que tu leur vends.',
    dit: [
      'Regarde autour de toi. Non, vraiment, regarde. Il y avait trois tentes.',
      'Un camp pareil, ça se raconte. Au sud, il y a Tristelande : un village sur l’eau, des gens, des ennuis. De notre tour, on ne voit plus leur feu. C’est là que je t’envoie.',
      'Émissaire du Guet. Tu parleras pour nous. Essaie de ne pas leur dire qu’on mange de la soupe d’avant-hier.',
    ],
  },
].map((g, rang) => ({ ...g, rang, charge: fr(g.charge), avantage: fr(g.avantage), dit: (g.dit || []).map(fr) }));

/** Le nom de son grade. */
export const nomGrade = (state) => GRADES[state.camp?.grade || 0].nom;
