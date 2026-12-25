// Les 54 talents : pour chaque classe, 4 dans le tronc commun et 7 dans l'arbre de chaque spécialisation.
// 1 point par niveau à partir du niveau 2. On peut tout reprendre, gratuitement, dès qu'on n'est pas en combat.
//
// Une ligne : étage, colonne, identifiant, nom, effets, texte, talent requis.
//   effets : { clé: [valeur au rang 1, au rang 2…] }. Autant de valeurs que de rangs. La clé est lue par les règles
//            (cherche `mods.clé` dans heros.js, sorts.js, effets.js, mobs.js).
//   texte  : une phrase fabriquée avec ces mêmes valeurs. On ne peut donc pas changer un chiffre et oublier le texte.
// L'identifiant est écrit dans les sauvegardes : on peut changer un nom ou un chiffre, jamais un identifiant.
import { PROGRESSION, RAISONS } from './data.js';
import { CLASSES, SPECIALISATIONS } from './classes.js';
import { emit, fr } from './outils.js';
import { recalcule } from './niveaux.js';

/** Points à dépenser dans l'arbre avant d'ouvrir chaque étage. */
export const ETAGES = { tronc: [0, 2], arbre: [0, 3, 6, 9] };

const pc = (v) => `${Math.round(v * 100)} %`;
const n = (v) => String(v).replace('.', ',');

const LISTE = {
  // ═════════════ SOLDAT ═════════════
  soldat: [
    [1, 0, 'cuir_tanne', 'Cuir tanné', { pv: [0.05, 0.1] }, (a) => `Tu as ${pc(a)} de vie en plus.`],
    [1, 1, 'main_ferme', 'Main ferme', { auto: [0.08, 0.16] }, (a) => `Tes attaques automatiques font ${pc(a)} de dégâts en plus.`],
    [2, 0, 'deuxieme_corde', 'Deuxième corde', { bolasDouble: [6] }, (a) => `Les Bolas entravent aussi le monstre le plus proche de ta cible, à moins de ${n(a)} m d’elle.`],
    [2, 1, 'epaule_en_avant', 'Épaule en avant', { chargeEtourdit: [1.2] }, (a) => `À l’arrivée, la Charge étourdit la cible ${n(a)} s. De quoi couper court à une grosse attaque.`],
  ],
  rempart: [
    [1, 0, 'bois_double', 'Bois doublé', { garde: [0.12, 0.24, 0.36] }, (a) => `Ton Bouclier encaisse ${pc(a)} de plus.`],
    [1, 1, 'pied_ferme', 'Pied ferme', { campe: [0.08, 0.16] }, (a) => `Immobile depuis une demi-seconde, tu reçois ${pc(a)} de dégâts en moins.`],
    [2, 0, 'eclats', 'Éclats', { eclats: [0.6] }, (a) => `Quand ton Bouclier se brise ou s’éteint, il éclate : ${pc(a)} de ce qu’il a encaissé, à tous les monstres à moins de 4 m.`, 'bois_double'],
    [2, 1, 'riposte', 'Riposte', { riposte: [0.6, 1.2] }, (a) => `Après un coup encaissé par ton Bouclier, ta prochaine attaque automatique fait ${pc(a)} de dégâts en plus.`],
    [3, 0, 'tourbillon_de_fer', 'Tourbillon de fer', { tourbillonGarde: [0.2, 0.4] }, (a) => `Pendant le Tourbillon, tu reçois ${pc(a)} de dégâts en moins, et tout ce que tu touches est ralenti.`],
    [3, 1, 'second_souffle', 'Second souffle', { sursaut: [0.25] }, (a) => `Quand ta vie passe sous 30 %, tu en retrouves ${pc(a)} d’un coup. Une fois par minute.`],
    [4, 0, 'forteresse', 'Forteresse', { murDuree: [2], murSoin: [0.02] }, (a, b) => `Ton Mur d’acier dure ${n(a)} s de plus et te rend ${pc(b)} de ta vie par seconde.`, 'tourbillon_de_fer'],
  ],
  lame: [
    [1, 0, 'fil_aiguise', 'Fil aiguisé', { decisif: [0.04, 0.08, 0.12] }, (a) => `${pc(a)} de coups décisifs en plus.`],
    [1, 1, 'plaie_ouverte', 'Plaie ouverte', { saigneDuree: [2, 4] }, (a) => `Le saignement de l’Entaille dure ${n(a)} s de plus.`],
    [2, 0, 'entaille_large', 'Entaille large', { entailleLarge: [1] }, () => 'L’Entaille touche et fait saigner tous les monstres devant toi, pas seulement ta cible.'],
    [2, 1, 'sang_chaud', 'Sang chaud', { hateSaigne: [0.1, 0.2] }, (a) => `Tes attaques automatiques sont ${pc(a)} plus rapides contre une cible qui saigne.`, 'plaie_ouverte'],
    [3, 0, 'elan_rouge', 'Élan rouge', { elanTue: [0.25] }, (a) => `Tuer un monstre rend ta Charge aussitôt prête, et tu cours ${pc(a)} plus vite pendant 3 s.`],
    [3, 1, 'soif_de_fer', 'Soif de fer', { soif: [0.015, 0.03] }, (a) => `Chaque coup décisif te rend ${n(a * 100)} % de ta vie en plus.`],
    [4, 0, 'danse_des_lames', 'Danse des lames', { tourbillonSaigne: [1], tourbillonDuree: [1] }, (a, b) => `Le Tourbillon dure ${n(b)} s de plus et fait saigner tout ce qu’il touche.`, 'elan_rouge'],
  ],
  // ═════════════ RÔDEUR ═════════════
  rodeur: [
    [1, 0, 'oeil_vif', 'Œil vif', { portee: [1.5, 3] }, (a) => `Tes flèches et tes sorts portent ${n(a)} m plus loin.`],
    [1, 1, 'jambes_legeres', 'Jambes légères', { vitesse: [0.03, 0.06] }, (a) => `Tu te déplaces ${pc(a)} plus vite.`],
    [2, 0, 'tir_en_marchant', 'Tir en marchant', { viseLibre: [0.25] }, () => 'Viser ne te ralentit presque plus : tu gardes 95 % de ta vitesse.'],
    [2, 1, 'plume_au_vent', 'Plume au vent', { bondLibre: [4] }, (a) => `La Dérobade te libère de ce qui te ralentit ou te retient. Dans les ${n(a)} s, ton Tir appuyé part sans viser.`],
  ],
  traqueur: [
    [1, 0, 'pointe_lourde', 'Pointe lourde', { tirAppuye: [0.08, 0.16, 0.24] }, (a) => `Ton Tir appuyé et ton Perce-cœur font ${pc(a)} de dégâts en plus.`],
    [1, 1, 'patience', 'Patience', { patience: [0.08, 0.16] }, (a) => `Immobile depuis une demi-seconde, tes flèches font ${pc(a)} de dégâts en plus.`],
    [2, 0, 'fleche_traversante', 'Flèche traversante', { traverse: [6] }, (a) => `Le Tir appuyé traverse sa cible et touche tout ce qui se trouve derrière, sur ${n(a)} m.`, 'pointe_lourde'],
    [2, 1, 'au_defaut', 'Au défaut de l’armure', { decisif: [0.07, 0.14] }, (a) => `${pc(a)} de tes coups sont décisifs (dégâts × 1,8).`],
    [3, 0, 'proie_marquee', 'Proie marquée', { plombeeMarque: [1.15] }, (a) => `La Flèche plombée marque aussi sa cible : elle reçoit ${pc(a - 1)} de dégâts en plus tant qu’elle est ralentie.`],
    [3, 1, 'dernier_souffle', 'Dernier souffle', { acheve: [0.12, 0.24] }, (a) => `Tu fais ${pc(a)} de dégâts en plus aux monstres sous 35 % de vie.`],
    [4, 0, 'fleche_suivante', 'Flèche suivante', { tireRelance: [1] }, () => 'Si un Tir appuyé ou un Perce-cœur tue sa cible, il est aussitôt prêt à repartir.', 'proie_marquee'],
  ],
  trappeur: [
    [1, 0, 'machoires', 'Mâchoires', { piege: [0.25, 0.5, 0.75] }, (a) => `Tes Pièges font ${pc(a)} de dégâts en plus.`],
    [1, 1, 'fioles', 'Fioles', { poisonDuree: [2, 4] }, (a) => `Tes poisons durent ${n(a)} s de plus.`],
    [2, 0, 'deux_pieges', 'Deux mâchoires valent mieux', { deuxPieges: [1], piegeRecharge: [5] }, (a, b) => `Tu peux avoir deux Pièges posés à la fois, et ils sont prêts ${n(b)} s plus tôt.`, 'machoires'],
    [2, 1, 'venin_lent', 'Venin lent', { venin: [0.12, 0.24] }, (a) => `Ce que tu empoisonnes se déplace ${pc(a)} moins vite.`],
    [3, 0, 'cadeau_de_depart', 'Cadeau de départ', { bondPiege: [1] }, () => 'La Dérobade laisse un Piège là où tu te trouvais.'],
    [3, 1, 'pluie_epaisse', 'Pluie épaisse', { pluieDuree: [1, 2] }, (a) => `Ta Pluie de flèches dure ${n(a)} s de plus.`],
    [4, 0, 'contagion', 'Contagion', { contagion: [6] }, (a) => `Quand un monstre empoisonné meurt, son poison passe à tous ceux qui sont à moins de ${n(a)} m.`, 'cadeau_de_depart'],
  ],
  // ═════════════ MAGE ═════════════
  mage: [
    [1, 0, 'esprit_clair', 'Esprit clair', { sorts: [0.05, 0.1] }, (a) => `Tes sorts font ${pc(a)} de dégâts en plus.`],
    [1, 1, 'voile_epais', 'Voile épais', { garde: [0.15, 0.3] }, (a) => `Ton Voile encaisse ${pc(a)} de plus.`],
    [2, 0, 'etincelle_joueuse', 'Étincelle joueuse', { rebond: [0.5] }, (a) => `Tes étincelles rebondissent sur un deuxième monstre, à moins de 7 m, avec ${pc(a)} de leur force.`],
    [2, 1, 'pas_de_brume', 'Pas de brume', { brumeTrace: [0.4] }, (a) => `Le Saut de brume laisse derrière toi un nuage qui ne laisse aux monstres que ${pc(a)} de leur vitesse.`],
  ],
  braise: [
    [1, 0, 'braises_vives', 'Braises vives', { brule: [0.15, 0.3, 0.45] }, (a) => `Tes brûlures font ${pc(a)} de dégâts en plus.`],
    [1, 1, 'mots_presses', 'Mots pressés', { incanteVite: [0.15, 0.3] }, (a) => `La Boule de braise s’incante ${n(a)} s plus vite.`],
    [2, 0, 'cendres_volantes', 'Cendres volantes', { braiseEclate: [0.5] }, (a) => `La Boule de braise éclate : ${pc(a)} de ses dégâts, et sa brûlure, à tout ce qui est à moins de 3,5 m de la cible.`, 'braises_vives'],
    [2, 1, 'coeur_de_forge', 'Cœur de forge', { decisif: [0.06, 0.12] }, (a) => `${pc(a)} de tes coups sont décisifs (dégâts × 1,8).`],
    [3, 0, 'flammeche', 'Flammèche', { flammeche: [4] }, (a) => `Toutes les ${n(a)} étincelles, ta Boule de braise est aussitôt prête, et part sans incanter.`],
    [3, 1, 'sol_brulant', 'Sol brûlant', { solBrulant: [3, 6] }, (a) => `Ta Colonne de feu laisse des flammes au sol pendant ${n(a)} s.`],
    [4, 0, 'brasier', 'Brasier', { brasier: [1] }, () => 'Un monstre qui meurt en brûlant explose, aussi fort qu’une Boule de braise, à 4 m autour de lui.', 'flammeche'],
  ],
  givre: [
    [1, 0, 'froid_mordant', 'Froid mordant', { eclat: [0.2, 0.4, 0.6] }, (a) => `Ton Éclat de givre et ton Onde froide font ${pc(a)} de dégâts en plus.`],
    [1, 1, 'gel_tenace', 'Gel tenace', { ondeDuree: [0.5, 1] }, (a) => `L’Onde froide gèle ${n(a)} s de plus.`],
    [2, 0, 'eclats_de_givre', 'Une pluie d’éclats', { eclatMultiple: [2] }, (a) => `L’Éclat de givre part aussi vers ${n(a)} autres monstres à moins de 7 m de ta cible.`, 'froid_mordant'],
    [2, 1, 'cuirasse_de_glace', 'Cuirasse de glace', { cuirasse: [0.25, 0.5] }, (a) => `Ce qui te frappe au contact se déplace ${pc(a)} moins vite pendant 2,5 s.`],
    [3, 0, 'briser', 'Briser', { briser: [0.6] }, (a) => `Une Boule de braise sur un monstre gelé fait ${pc(a)} de dégâts en plus, et brise la glace.`],
    [3, 1, 'main_froide', 'Main froide', { eclatRecharge: [1.5, 3] }, (a) => `L’Éclat de givre est prêt ${n(a)} s plus tôt.`],
    [4, 0, 'grand_hiver', 'Grand hiver', { sautOnde: [1] }, () => 'Là où tu réapparais après un Saut de brume, une Onde froide part toute seule.', 'briser'],
  ],
};

/** Le catalogue : TALENTS.brasier → { id, nom, arbre, classe, spe, etage, colonne, rangs, requiert, effets, texte(rang) }. */
export const TALENTS = {};
for (const [arbre, lignes] of Object.entries(LISTE)) {
  const spe = Object.hasOwn(SPECIALISATIONS, arbre) ? arbre : null, classe = spe ? SPECIALISATIONS[spe].classe : arbre;
  for (const [etage, colonne, id, nom, effets, dit, requiert = null] of lignes) {
    const valeurs = Object.values(effets), rangs = valeurs[0].length;
    TALENTS[id] = {
      id, nom, arbre, classe, spe, etage, colonne, rangs, requiert, effets,
      texte: (rang = 1) => fr(dit(...valeurs.map((v) => v[Math.max(1, Math.min(rangs, rang)) - 1]))),
    };
  }
}

/** Tous les effets possibles, à zéro : mods.clé existe toujours. */
const RIEN = {
  // présents aussi dans les avantages des spécialisations (classes.js)
  recu: 0, garde: 0, decisif: 0, saigne: 0, acharne: 0, empoisonne: 0, brule: 0, surBrulant: 0, surGele: 0, curee: 0,
};
for (const t of Object.values(TALENTS)) for (const cle in t.effets) RIEN[cle] = 0;

/** Les talents d'un arbre (un id de classe ou de spécialisation), étage par étage. */
export const talentsDe = (arbre) => Object.values(TALENTS).filter((t) => t.arbre === arbre);

/** Additionne la spécialisation et tous les talents pris. */
export function cumule(hero) {
  const m = { ...RIEN };
  if (hero.spe) for (const [cle, v] of Object.entries(SPECIALISATIONS[hero.spe].passif.effets)) m[cle] += v;
  for (const [id, rang] of Object.entries(hero.talents)) {
    for (const [cle, v] of Object.entries(TALENTS[id].effets)) m[cle] += v[rang - 1];
  }
  return m;
}

export function pointsDepenses(hero, arbre = null) {
  let s = 0;
  for (const id in hero.talents) if (!arbre || TALENTS[id].arbre === arbre) s += hero.talents[id];
  return s;
}

/** Points à dépenser dans son arbre avant de pouvoir prendre ce talent. */
export const pointsRequis = (t) => (t.spe ? ETAGES.arbre : ETAGES.tronc)[t.etage - 1];

/** Pourquoi on ne peut pas (encore) mettre un point là, ou null. */
function obstacle(hero, id) {
  if (!Object.hasOwn(TALENTS, id) || TALENTS[id].classe !== hero.classe) return 'talent_inconnu';
  const t = TALENTS[id];
  if (t.spe && t.spe !== hero.spe) return 'autre_spe';
  if ((hero.talents[id] || 0) >= t.rangs) return 'talent_plein';
  if (pointsDepenses(hero, t.arbre) < pointsRequis(t)) return 'talent_verrouille';
  if (t.requiert && !hero.talents[t.requiert]) return 'talent_requis';
  if (hero.niveau - 1 - pointsDepenses(hero) <= 0) return 'sans_point';
  return null;
}

/** Pour l'écran des talents : { id, rang, rangs, possible, code, reason }. */
export function etatTalent(state, id) {
  const code = obstacle(state.hero, id);
  return { id, rang: state.hero.talents[id] || 0, rangs: TALENTS[id]?.rangs || 0, possible: !code, code, reason: code ? RAISONS[code] : '' };
}

const refus = (code) => ({ ok: false, code, reason: RAISONS[code] });

/** Un monstre nous en veut en ce moment. Juste après un combat gagné, non : on peut relire ses talents tout de suite. */
export const poursuivi = (state) => state.hero.inCombat && state.mobs.some((m) => m.mode === 'chase' || m.mode === 'alert');

/** Met un point dans un talent. */
export function prendTalent(state, id) {
  const h = state.hero, code = poursuivi(state) ? 'en_combat' : obstacle(h, id);
  if (code) return refus(code);
  h.talents[id] = (h.talents[id] || 0) + 1;
  recalcule(state);
  emit(state, 'talent', { id, rang: h.talents[id], points: h.points });
  return { ok: true, rang: h.talents[id] };
}

/** Reprend tous ses points. Gratuit, autant de fois qu'on veut, mais pas avec un monstre aux trousses. */
export function rendTalents(state) {
  const h = state.hero;
  if (poursuivi(state)) return refus('en_combat');
  h.talents = {};
  recalcule(state);
  emit(state, 'talent', { id: null, rang: 0, points: h.points });
  return { ok: true, points: h.points };
}

/** Le personnage est-il au refuge ? */
export const auRefuge = (state) => !state.map.estRefuge || state.map.estRefuge(state.hero.x, state.hero.z);

/**
 * Choisit sa spécialisation (niveau 5). La première fois, n'importe où, sauf avec un monstre aux trousses ; en changer, au refuge, gratuitement :
 * les points mis dans l'ancien arbre sont rendus.
 */
export function choisisSpe(state, spe) {
  const h = state.hero;
  if (!CLASSES[h.classe].specialisations.includes(spe)) return refus('autre_spe');
  if (h.niveau < PROGRESSION.niveauSpe) return refus('niveau_trop_bas');
  if (poursuivi(state)) return refus('en_combat');
  if (h.spe === spe) return { ok: true, spe };
  if (h.spe && !auRefuge(state)) return refus('hors_refuge');
  for (const id in h.talents) if (TALENTS[id].spe) delete h.talents[id];
  h.spe = spe;
  recalcule(state);
  emit(state, 'specialisation', { spe, sorts: h.sorts.slice(), points: h.points });
  return { ok: true, spe };
}

/** Relit des talents venus d'une sauvegarde : tout ce qui n'est pas possible est retiré, les points sont rendus. */
export function rangeTalents(brut, classe, spe, niveau) {
  const h = { classe, spe, niveau, talents: {} };
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return h.talents;
  const voulus = Object.values(TALENTS).filter((t) => t.classe === classe && Number.isInteger(brut[t.id]) && brut[t.id] > 0);
  // on remet les points un à un, comme le joueur l'a fait, jusqu'à ce que plus rien n'entre
  for (let encore = true; encore;) {
    encore = false;
    for (const t of voulus) {
      if ((h.talents[t.id] || 0) < brut[t.id] && !obstacle(h, t.id)) { h.talents[t.id] = (h.talents[t.id] || 0) + 1; encore = true; }
    }
  }
  return h.talents;
}
