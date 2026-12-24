// Du choix du joueur (src/core/perso.js) aux pièces de la tête, et aux petites retouches qui font un visage : nez, bouche, sourcils, détail.
// Premier contenu, simple : chaque choix montre déjà quelque chose, à remplacer par de vraies formes au fur et à mesure.
import { MESURES } from './squelette.js';

/** Choix pas encore sculpté sous son propre nom → pièce qui s'en approche. Une pièce sculptée au nom du choix passe toujours devant. */
const VISAGES = { ovale: 'franc', rond: 'doux', carre: 'carre', long: 'anguleux', anguleux: 'anguleux', coeur: 'doux' };
const CHEVEUX = { rase: null, courts: 'courte', ebouriffes: 'courte', raie: 'courte', boucles: 'crepue', mi_longs: 'libre', longs: 'libre', queue: 'attachee', tresse: 'tresses', chignon: 'attachee' };
const BARBES = { aucune: null, naissante: null, moustache: 'courte', bouc: 'courte', courte: 'courte', longue: 'longue' };

/** Pièces de la tête : { visage, tete, yeux, cils, sourcils, cheveux, barbe } (identifiants de la banque, ou null). */
export function piecesDeTete(existe, p) {
  const g = p.genre, un = (place, choix, table, suite = '') => { const l = [choix, table[choix]]; for (const m of l) if (m && existe(`${g}/${place}/${m}${suite}`)) return m; return null; };
  const visage = un('tete', p.visage, VISAGES) || 'franc', cheveux = un('cheveux', p.cheveux, CHEVEUX), barbe = un('barbe', p.barbe, BARBES, `/${visage}`), id = (q) => (existe(`${g}/${q}/${visage}`) ? `${g}/${q}/${visage}` : null);
  return { visage, tete: id('tete'), yeux: id('yeux'), cils: id('cils'), sourcils: id('sourcils'), cheveux: cheveux && `${g}/cheveux/${cheveux}`, barbe: barbe && `${g}/barbe/${barbe}/${visage}`, nomBarbe: barbe };
}

const doux = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, cloche = (d) => Math.exp(-d * d);
// Repère de la tête : origine entre les yeux, en mètres pour une tête de taille 1. s : { x, y, z } à changer sur place.
const NEZ = {
  petit: (s, n) => { s.x *= 1 - 0.16 * n; s.z -= 0.0042 * n * doux(s.z, 0.1, 0.12); s.y += 0.0022 * n; },
  droit: null,
  large: (s, n) => { s.x *= 1 + 0.36 * n * doux(s.y, -0.012, -0.034); },
  busque: (s, n) => { s.z += 0.0052 * cloche((s.y + 0.014) / 0.012) * cloche(s.x / 0.009); s.y -= 0.0028 * n * doux(s.z, 0.1, 0.12); },
};
const BOUCHE = {
  fine: (s, m) => { s.y += (-0.0735 - s.y) * 0.34 * m; s.z -= 0.0016 * m; },
  pleine: (s, m) => { s.y -= (-0.0735 - s.y) * 0.3 * m; s.z += 0.0022 * m; },
  large: (s, m) => { s.x *= 1 + 0.2 * m; },
  souriante: (s, m) => { s.y += 0.0034 * doux(Math.abs(s.x), 0.008, 0.028) * m; s.x *= 1 + 0.06 * m; },
};
const SOURCILS = {
  fins: (s) => { s.y = 0.036 + (s.y - 0.036) * 0.86 + 0.001; s.z -= 0.0008; },
  droits: (s) => { const a = Math.abs(s.x); s.y -= 0.0042 * cloche((a - 0.052) / 0.02); },
  arques: (s) => { const a = Math.abs(s.x); s.y += 0.0052 * cloche((a - 0.052) / 0.018) - 0.0012 * doux(a, 0.03, 0.012); },
  epais: (s) => { const a = Math.abs(s.x), m = 0.0335 + 0.004 * cloche((a - 0.052) / 0.02); s.y = m + (s.y - m) * 1.5; s.z += 0.0014; },
};

/**
 * Retouches d'une pièce de la tête selon les choix : { cle, fait(p, pos, col) } ou null. cle change quand le résultat change.
 * p : la pièce de la banque ; pos : positions à changer sur place ; col : couleurs (déjà traduites) à changer sur place.
 */
export function retouche(quoi, perso) {
  const M = MESURES[perso.genre];
  const partout = (pos, f) => { const s = { x: 0, y: 0, z: 0 }; for (let i = 0; i < pos.length; i += 3) { s.x = pos[i] / M.tete; s.y = (pos[i + 1] - M.yeux) / M.tete; s.z = (pos[i + 2] - M.zTete) / M.tete; if (f(s)) { pos[i] = s.x * M.tete; pos[i + 1] = s.y * M.tete + M.yeux; pos[i + 2] = s.z * M.tete + M.zTete; } } };
  if (quoi === 'sourcils') { const f = SOURCILS[perso.sourcils]; return f && { cle: perso.sourcils, fait: (p, pos) => partout(pos, (s) => { f(s); return true; }) }; }
  if (quoi === 'tete') {
    const nez = NEZ[perso.nez], bouche = BOUCHE[perso.bouche];
    return (nez || bouche) && { cle: `${perso.nez} ${perso.bouche}`, fait: (p, pos) => partout(pos, (s) => {
      if (s.z < 0.06) return false;
      const n = cloche(s.x / 0.021) * doux(s.y, -0.062, -0.046) * doux(s.y, 0.02, -0.01) * doux(s.z, 0.085, 0.104), m = cloche(s.x / 0.036) * cloche((s.y + 0.0745) / 0.0135);
      if (nez && n > 0.01) nez(s, n); if (bouche && m > 0.01) bouche(s, m);
      return n > 0.01 || m > 0.01;
    }) };
  }
  return null;   // détail (taches de rousseur, cicatrices, peinture, rides) : à venir ici, par la couleur
}
