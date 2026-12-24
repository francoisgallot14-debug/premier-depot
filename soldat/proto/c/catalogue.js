// Toutes les recettes de pièces. Chaque fichier déclare les siennes.
import { fabriquer, plan } from '../../src/render/sculpt.js';
import { recette, prendre } from './banque.js';
import { corps } from './corps.js';
import { squelette, MESURES } from './mesures.js';
import { VISAGES, pieceTete, pieceYeux } from './tete.js';

import { CALOTTES, brancheCalottes, pieceBarbe } from './cheveux.js';
import { PIECES } from './tenues.js';
import './tenue-cuir.js';
import './tenue-plaques.js';
import { ARMES } from './armes.js';

for (const c in CALOTTES) recette(`calotte/${c}`, CALOTTES[c]);
brancheCalottes((c) => prendre(`calotte/${c}`));
for (const g of ['homme', 'femme']) {
  recette(`${g}/ref`, () => fabriquer({
    nom: 'ref', champ: corps(g).entier, maille: 0.01, triangles: 7000, symetrie: true, ao: false,
    poids: { os: squelette(g), regions: [{ volume: plan([0, -1, 0], -(MESURES[g].yTete + 0.01)), os: 'head', fondu: 0.05 }] },
  }));
  for (const v in VISAGES) {
    recette(`${g}/tete/${v}`, () => pieceTete(g, v, prendre(`${g}/ref`)));
    recette(`${g}/yeux/${v}`, () => pieceYeux(g, v));
    if (g === 'homme') for (const b of ['courte', 'longue']) recette(`${g}/barbe/${v}/${b}`, () => pieceBarbe(g, v, b));
  }
  for (const k in ARMES) recette(`${g}/${k}`, () => ARMES[k](g), true);
  for (const k in PIECES) recette(`${g}/${k}`, () => PIECES[k](g, prendre(`${g}/ref`)));
}
