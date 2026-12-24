// La sauvegarde : le personnage, ce qu'il porte et son sac, dans un texte. La forêt et les loups n'y sont pas.
// Ici on ne fait que le texte ; c'est l'affichage qui le range dans le téléphone (localStorage).
import { valide } from './perso.js';
import { rangeEquipement } from './objets.js';

/** À augmenter seulement si la forme du texte change. */
export const VERSION_SAUVEGARDE = 1;

/** Partie → texte à garder. */
export function sauve(state) {
  const { perso, equipement, sac, prochainUid } = state;
  return JSON.stringify({ jeu: 'petit-soldat', version: VERSION_SAUVEGARDE, perso, equipement, sac, prochainUid });
}

/**
 * Texte → { perso, equipement, sac, prochainUid }, à donner tel quel à createGame. null s'il n'y a rien à en tirer.
 * Un texte abîmé est réparé autant que possible. Une version plus récente que ce jeu est lue de la même façon :
 * on garde tout ce qu'on comprend, plutôt que d'effacer le personnage du joueur.
 */
export function charge(texte) {
  let lu;
  try { lu = JSON.parse(texte); } catch { return null; }
  const estObjet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  if (!estObjet(lu) || !(estObjet(lu.perso) || estObjet(lu.equipement) || Array.isArray(lu.sac))) return null;
  return { perso: valide(lu.perso), ...rangeEquipement(lu) };
}
