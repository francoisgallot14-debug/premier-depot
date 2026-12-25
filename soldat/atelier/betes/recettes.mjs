// Toutes les bêtes de la banque. Pour en ajouter une : une recette dans recettes/, une ligne ici, une ligne dans src/render/betes/especes.js.
import { renard, cerf, cerf_givre } from './recettes/foret.mjs';
import { grenouille, chauve_souris, champignon, noye, spectre, roi_vesse } from './recettes/marais.mjs';
import { yeti, squelette_guerrier, crane_errant, vouivre } from './recettes/cols.mjs';

export const RECETTES = { renard, cerf, cerf_givre, grenouille, chauve_souris, champignon, noye, spectre, roi_vesse, yeti, squelette_guerrier, crane_errant, vouivre };
