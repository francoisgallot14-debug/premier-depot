// Des parties toutes prêtes, fabriquées avec les vraies règles : le texte que le téléphone garderait.
import { createGame, sauvePartie, OBJETS, ORDRE_QUETES, QUETES } from '../../src/core/index.js';

const TENUES = {
  soldat: ['coiffe_mailles', 'epaulieres_mailles', 'cape_guet', 'cotte_mailles', 'gants_mailles', 'ceinture_mailles', 'chausses_mailles', 'bottes_mailles', 'epee_guet', 'bouclier_ferre'],
  rodeur: ['capuche_affut', 'epaulieres_affut', 'cape_affut', 'veste_affut', 'gants_affut', 'ceinture_affut', 'jambieres_affut', 'bottes_affut', 'arc_affut'],
  mage: ['chaperon_encre', 'epaulieres_encre', 'cape_encre', 'robe_encre', 'gants_encre', 'ceinture_encre', 'jambieres_encre', 'bottines_encre', 'baton_encre'],
};
const SPE = { soldat: 'rempart', rodeur: 'traqueur', mage: 'braise' };

/** Les quêtes d'une région, dans l'ordre ; sauf : celles qu'on laisse. */
export const quetesDe = (zone, sauf = []) => ORDRE_QUETES.filter((id) => QUETES[id].zone === zone && !sauf.includes(id));

export function partie({ classe = 'soldat', niveau = 1, zone = 'foret', nom = 'Aubert', genre = 'homme', faites = [], encours = {}, veilleuses = [], habille = niveau > 4, sac = [], pieces = 0, repas, vie, date = Date.now() }) {
  const equipement = {};
  let uid = 1;
  if (habille) for (const b of TENUES[classe]) equipement[OBJETS[b].emplacement] = { uid: uid++, base: b, score: niveau * 10 + 5, rarete: 'inhabituel' };
  return sauvePartie(createGame({
    classe, niveau, zone, perso: { nom, genre }, spe: niveau >= 5 ? SPE[classe] : null, quetes: { faites, encours }, veilleuses, sac, pieces, repas, vie,
    ...(habille ? { equipement, prochainUid: uid } : {}),
  }), date);
}
