// La progression : expérience, niveaux, puissance de l'équipement. Une seule fonction, recalcule(), en tire la force du personnage.
import { PROGRESSION, SCORE, SORTS, RANGS } from './data.js';
import { CLASSES, SPECIALISATIONS } from './classes.js';
import { cumule, pointsDepenses } from './talents.js';
import { baseDe, equipementDepart, puissanceDe, scoresDe } from './objets.js';
import { emit } from './outils.js';

const { niveauMax, parNiveau, parPuissance, puissanceDepart, ecart, niveauSignature } = PROGRESSION;

/** Expérience à gagner DANS chaque niveau pour passer au suivant : XP_NIVEAUX[1] mène du niveau 1 au niveau 2. */
export const XP_NIVEAUX = [0, 240, 620, 1100, 1750, 2050, 2400, 2800, 3250, 3750, 4500, 5200, 6000, 6800, 7600, 0];

/** Ce que donne un monstre normal de chaque niveau (un élite 5 fois plus, un chef 16 fois : voir RANGS). */
export const XP_MONSTRE = [0, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52];

/** Un monstre plus faible que toi rapporte moins : 1 niveau d'écart, 2, 3, 4… et plus rien à partir de 5. */
export const XP_ECART = [1, 0.9, 0.7, 0.45, 0.2, 0];
/** Un monstre plus fort rapporte un peu plus : +5 % par niveau, jusqu'à 4. */
const XP_AUDACE = 0.05;

/** Repère pour écrire une quête : 30 % du niveau pour l'histoire, 10 à 14 % pour un à-côté (son vrai salaire, c'est l'objet et ce qu'on y apprend). */
export const xpQuete = (niveau, part = 0.3) => Math.round((XP_NIVEAUX[Math.min(niveau, niveauMax - 1)] * part) / 5) * 5;

/**
 * Force des monstres à chaque niveau, par rapport au niveau 1. Réglé avec « npm run balance » pour un personnage de ce niveau
 * qui porte un équipement normal : il lui faut toujours 7 à 12 s pour en tuer un.
 */
export const MONSTRES = {
  //        niv. 1     2     3     4     5     6     7     8     9    10    11    12    13    14    15
  pv:     [0, 1.00, 1.25, 1.65, 2.30, 2.95, 3.25, 3.55, 3.95, 4.70, 5.90, 6.65, 7.40, 8.20, 9.10, 10.0],
  degats: [0, 1.00, 1.13, 1.28, 1.45, 1.63, 1.82, 2.01, 2.21, 2.40, 2.59, 2.78, 2.96, 3.14, 3.33, 3.52],
};

const borne = (n) => Math.max(1, Math.min(niveauMax, Math.round(n) || 1));
/** Le score d'un objet courant laissé par un monstre de ce niveau. */
export const scoreNormal = (niveau) => SCORE.niveau1 + SCORE.parNiveau * (borne(niveau) - 1);

/**
 * Le score qu'on attend d'un personnage de ce niveau : ce que portent vraiment les robots qui font l'histoire et la moitié des à-côtés
 * (tests/histoire.mjs). Les premiers niveaux, on s'habille pièce par pièce ; ensuite, à force de belles pièces, on prend de l'avance sur les objets courants.
 */
const ATTENDU_DEBUT = [0, 3, 8.5, 15, 22];
export const scoreAttendu = (niveau) => ATTENDU_DEBUT[borne(niveau)] || scoreNormal(niveau) + 3 + 0.2 * (borne(niveau) - 5);
/** Les points qui comptent dans la force normale d'un niveau : c'est sur elle que les monstres sont réglés, ne pas y toucher sans refaire « npm run balance ». */
const REPERE_DEBUT = [0, 3, 8, 14], repere = (n) => REPERE_DEBUT[n] || scoreNormal(n) + 1;

/** Ce que valent `d` points d'avance (ou de retard) sur le score attendu : 1.2 = 20 % de mieux. Doux aux deux bouts. */
const penche = (d, { plus, large, moins, loin }) => (d > 0 ? 1 + plus * Math.tanh(d / large) : 1 - moins * Math.tanh(-d / loin));

/**
 * La force d'une classe, d'un niveau et d'une tenue, sans les talents : { degats, vie }, par rapport au niveau 1 en tenue de départ.
 * Monter d'un niveau sans changer de tenue ne rend jamais plus faible (tests/objets.test.mjs).
 */
export function forcesDe(classe, niveau, equipement) {
  const n = borne(niveau), a = scoreAttendu(n), porte = scoresDe(equipement), normal = n > 1 ? { degats: a, vie: a } : scoresDe(equipementDepart(classe));
  const base = (1 + parNiveau * (n - 1)) * (1 + parPuissance * Math.max(0, repere(n) - puissanceDepart));
  return { degats: base * penche(porte.degats - normal.degats, ecart.degats), vie: base * penche(porte.vie - normal.vie, ecart.vie) * (1 + (CLASSES[classe].elan?.[n - 1] || 0)) };
}

/** Qui porte cet équipement ? (pour les écrans qui ne connaissent que la tenue) */
const porteurs = new WeakMap();
/**
 * Ce que change un objet si on le porte à la place de l'autre : { degats: 0.12 (+12 %), vie: 30 (points de vie) }.
 * qui : { classe, niveau, equipement }, comme state.hero et state.equipement. objet null : ce que coûterait d'enlever la pièce de cet `emplacement`.
 */
export function effetObjet({ classe, niveau, equipement }, objet, emplacement = baseDe(objet)?.emplacement) {
  const h = porteurs.get(equipement), pv = CLASSES[classe].pv * (1 + (h?.mods.pv || 0));
  const avant = forcesDe(classe, niveau, equipement), apres = forcesDe(classe, niveau, { ...equipement, [emplacement]: objet });
  return { degats: apres.degats / avant.degats - 1, vie: Math.round(pv * apres.vie) - Math.round(pv * avant.vie) };
}

/** L'écart avec un monstre, pour la couleur de son niveau : 'gris' (rien à gagner), 'vert', 'jaune', 'orange', 'rouge'. */
export function couleurNiveau(state, mob) {
  const d = mob.niveau - state.hero.niveau;
  return d <= -5 ? 'gris' : d <= -2 ? 'vert' : d <= 1 ? 'jaune' : d === 2 ? 'orange' : 'rouge';
}

/** L'expérience que rapporte ce monstre à un personnage de ce niveau. */
export function xpMonstre(mob, niveau) {
  if (mob.renfort) return 0;
  const d = mob.niveau - niveau;
  const k = d >= 0 ? 1 + XP_AUDACE * Math.min(4, d) : XP_ECART[Math.min(5, -d)];
  return Math.round(XP_MONSTRE[borne(mob.niveau)] * RANGS[mob.rang].xp * k);
}

/** Les sorts connus à ce niveau : ceux de la classe, puis la signature de la spécialisation. */
export function sortsConnus(classe, spe, niveau) {
  const s = CLASSES[classe].sorts.filter((id) => SORTS[id].niveau <= niveau);
  if (spe && niveau >= niveauSignature) s.push(SPECIALISATIONS[spe].signature);
  return s;
}

/**
 * Les 6 places de la barre de sorts, dans l'ordre de l'écran : [{ id, niveau (où on l'apprend), appris }].
 * La dernière est la signature ; son id est null tant qu'aucune spécialisation n'est choisie.
 */
export function barreSorts(state) {
  const h = state.hero, places = CLASSES[h.classe].barre.map((id) => ({ id, niveau: SORTS[id].niveau, appris: h.sorts.includes(id) }));
  const id = h.spe ? SPECIALISATIONS[h.spe].signature : null;
  places.push({ id, niveau: niveauSignature, appris: !!id && h.sorts.includes(id) });
  return places;
}

/**
 * Refait la force du personnage. À appeler après tout ce qui la change : niveau, talents, spécialisation, équipement.
 *  hero.mods      : tous les effets des talents et de la spécialisation, additionnés (voir talents.js)
 *  hero.puissance : ce que valent les scores portés (voir puissanceDe)
 *  hero.force     : par quoi sont multipliés ses dégâts
 *  hero.vigueur   : par quoi sont multipliés sa vie et ce que ses protections encaissent
 *  hero.maxHp     : sa vie (la part qui lui reste ne change pas)
 */
export function recalcule(state) {
  const h = state.hero, c = CLASSES[h.classe];
  h.mods = cumule(h);
  h.puissance = puissanceDe(state.equipement);
  const f = forcesDe(h.classe, h.niveau, state.equipement);
  h.force = f.degats; h.vigueur = f.vie;
  porteurs.set(state.equipement, h);
  const max = Math.round(c.pv * h.vigueur * (1 + h.mods.pv));
  const part = h.maxHp ? h.hp / h.maxHp : 1;
  h.hp = part >= 1 ? max : h.hp > 0 ? Math.max(1, Math.round(max * part)) : 0;
  h.maxHp = max;
  h.sorts = sortsConnus(h.classe, h.spe, h.niveau);
  h.xpMax = XP_NIVEAUX[h.niveau] || 0;
  h.points = Math.max(0, h.niveau - 1 - pointsDepenses(h));
}

/** Donne de l'expérience (monstre, quête, découverte…). Fait monter autant de niveaux qu'il faut. */
export function gagneXp(state, montant, source = 'monstre') {
  const h = state.hero;
  const amount = Math.round(montant);
  if (!(amount > 0) || h.niveau >= niveauMax) return 0;
  h.xp += amount;
  emit(state, 'xp', { amount, source });
  while (h.niveau < niveauMax && h.xp >= XP_NIVEAUX[h.niveau]) {
    h.xp -= XP_NIVEAUX[h.niveau];
    monte(state, h.niveau + 1);
  }
  if (h.niveau >= niveauMax) h.xp = 0;
  return amount;
}

/** Passe au niveau suivant : plus fort, et de nouveau en pleine forme. */
function monte(state, n) {
  const h = state.hero, avant = h.sorts;
  h.niveau = n;
  recalcule(state);
  if (h.alive) h.hp = h.maxHp;
  emit(state, 'niveau', { n, sorts: h.sorts.filter((s) => !avant.includes(s)), points: h.points, spe: n >= PROGRESSION.niveauSpe && !h.spe });
}
