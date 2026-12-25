// La sauvegarde : le personnage, sa progression, ce qu'il porte, ses quêtes, dans un texte. Les monstres et les arbres n'y sont pas.
// Ici on ne fait que le texte ; c'est l'affichage qui le range dans le téléphone (localStorage).
import { PROGRESSION } from './data.js';
import { classeValide, speValide } from './classes.js';
import { valide } from './perso.js';
import { rangeEquipement } from './objets.js';
import { rangeTalents } from './talents.js';
import { XP_NIVEAUX } from './niveaux.js';
import { ZONES } from './zones.js';
import { exporteMonde } from './monde.js';

/** À augmenter seulement si la forme du texte change. Version 1 : un soldat sans niveau, dans la forêt. */
export const VERSION_SAUVEGARDE = 2;

/** Partie → texte à garder. */
export function sauve(state) {
  const { perso, equipement, sac, prochainUid, zone, hero } = state, { classe, spe, niveau, xp, talents } = hero;
  // exporteMonde : quetes, coffres, caches, decouvertes, veilleuses (voir monde.js)
  return JSON.stringify({ jeu: 'petit-soldat', version: VERSION_SAUVEGARDE, perso, classe, spe, niveau, xp, talents, zone, equipement, sac, prochainUid, ...exporteMonde(state) });
}

const estObjet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

/**
 * Texte → de quoi reprendre la partie, à donner tel quel à createGame. null s'il n'y a rien à en tirer.
 * Un texte abîmé est réparé autant que possible. Une sauvegarde de version 1 devient un soldat de niveau 1, avec tout ce qu'il portait.
 * Une version plus récente que ce jeu est lue de la même façon : on garde tout ce qu'on comprend, plutôt que d'effacer le personnage du joueur.
 */
export function charge(texte) {
  let lu;
  try { lu = JSON.parse(texte); } catch { return null; }
  if (!estObjet(lu) || !(estObjet(lu.perso) || estObjet(lu.equipement) || Array.isArray(lu.sac))) return null;
  const v1 = lu.version === 1, classe = v1 ? 'soldat' : classeValide(lu.classe);
  const niveau = !v1 && Number.isFinite(lu.niveau) ? Math.max(1, Math.min(PROGRESSION.niveauMax, Math.floor(lu.niveau))) : 1;
  const spe = niveau >= PROGRESSION.niveauSpe ? speValide(lu.spe, classe) : null;
  const { quetes, coffres, caches, decouvertes, veilleuses } = v1 ? {} : lu;   // vérifiés par initMonde, qui sait ce qui existe
  return {
    perso: valide(lu.perso), classe, spe, niveau,
    xp: !v1 && Number.isFinite(lu.xp) ? Math.max(0, Math.min(Math.max(0, XP_NIVEAUX[niveau] - 1), Math.floor(lu.xp))) : 0,
    talents: v1 ? {} : rangeTalents(lu.talents, classe, spe, niveau),
    zone: !v1 && typeof lu.zone === 'string' && Object.hasOwn(ZONES, lu.zone) ? lu.zone : 'foret',
    ...rangeEquipement({ ...lu, classe }),
    quetes, coffres, caches, decouvertes, veilleuses,
  };
}
