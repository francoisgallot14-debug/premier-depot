// « Est-ce que c'est vrai, maintenant ? » Un petit langage pour les données : qui est là, ce qui est construit, ce qui est ouvert.
//   'f3'        la quête f3 est rendue            'f3+'        elle est prise, ou rendue
//   'g1:2'      son but numéro 2 est atteint      'g1@pieu_4'  ce lieu-là vient d'être touché pour elle      (ou elle est rendue)
//   'grade:3'   le grade 3 est atteint            'veilleuse:foret'  cette Veilleuse brûle
//   'poste:odon'  cette recrue garde un relais    'mur:pierre'  de quoi sont faits les remparts
//   'contrat'   un contrat du Guet est en cours, ou l'on en a déjà rendu un
//   '!f3'       le contraire
//   ['a', 'b']  tout ça à la fois                 { un: ['a', 'b'] }  au moins un
// Ce fichier n'a besoin d'aucun autre : tous peuvent s'en servir.

/** Toutes les quêtes, par identifiant. La table est remplie par quetes.js. */
export const QUETES = {};

export function vrai(state, c) {
  if (c === undefined || c === null) return true;
  if (Array.isArray(c)) return c.every((x) => vrai(state, x));
  if (typeof c === 'object') return c.un.some((x) => vrai(state, x));
  if (c[0] === '!') return !vrai(state, c.slice(1));
  const faites = state.quetes?.faites || [], encours = state.quetes?.encours || {};
  if (c.endsWith('+')) { const id = c.slice(0, -1); return faites.includes(id) || !!encours[id]; }
  const lieu = c.indexOf('@');
  if (lieu > 0) { const id = c.slice(0, lieu); return faites.includes(id) || !!encours[id]?.vus?.includes(c.slice(lieu + 1)); }
  if (c === 'contrat') return (state.camp?.contrats || 0) > 0 || Object.keys(encours).some((id) => QUETES[id].contrat);
  const p = c.indexOf(':');
  if (p < 0) return faites.includes(c);
  const a = c.slice(0, p), b = c.slice(p + 1);
  if (a === 'grade') return (state.camp?.grade || 0) >= +b;
  if (a === 'mur') return state.camp?.rempart === b;
  if (a === 'veilleuse') return !!state.veilleuses?.includes(b);
  if (a === 'poste') return Object.values(state.camp?.relais || {}).includes(b);
  return faites.includes(a) || (encours[a]?.compte[+b] || 0) >= (QUETES[a].buts[+b].n || 1);
}
