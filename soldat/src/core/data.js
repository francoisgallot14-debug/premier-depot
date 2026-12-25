// TOUS les chiffres du jeu sont ici. On peut les changer sans toucher au reste.
// Distances en mètres, durées en secondes, vitesses en mètres par seconde.

/** Le soldat. */
export const SOLDAT = {
  pv: 188,
  vitesse: 5.4,
  vitesseRecul: 0.6,        // il recule moins vite qu'il n'avance (part de `vitesse`)
  vitesseCote: 0.9,         // et le pas de côté est presque aussi rapide que la course
  rotation: 3,              // joystick droit à fond sur le côté : 3 radians par seconde, un demi-tour en une seconde
  rayon: 0.45,              // place qu'il occupe (collisions)
  portee: 2.6,              // distance max pour frapper à l'épée
  face: 1.22,               // il frappe ce qui est devant lui, jusqu'à 70° (1,22 radian) de chaque côté
  rappelFace: 2,            // « Tu ne lui fais pas face » : au plus toutes les 2 s
  oubliCible: 4,            // après 4 s sans l'utiliser, il repart du loup le plus proche
  porteeCible: 25,          // le bouton « cible suivante » cherche les loups jusqu'à cette distance
  attaqueCherche: 12,       // le bouton Attaque, sans cible : il prend l'ennemi le plus proche devant nous, jusqu'à cette distance
  oublieLoin: 40,           // une cible (ou un ami) plus loin que ça n'est plus choisie
  contact: 1.5,             // il ne s'approche pas plus de sa cible, même joystick poussé vers elle
  cadence: 1.4,             // une attaque automatique toutes les 1,4 s
  degats: [12, 17],         // dégâts d'une attaque automatique (min, max)
  impact: 0.2,              // délai entre le début du geste et le coup qui touche
  dureeGeste: 0.5,
  finDeCombat: 5,           // secondes sans coup avant de sortir du combat
};

/**
 * Les sorts du soldat. Ceux du rôdeur et du mage, écrits pareil, sont dans classes.js, qui les ajoute à cette liste.
 * Les dégâts sont ceux du niveau 1 : le niveau, la puissance de l'équipement et les talents les multiplient ensuite.
 * type : frappe (à l'épée) · tir (un projectile) · zone_soi (autour de soi) · zone_sol (au sol, sur la cible) · canal ·
 *        garde (protection) · charge · bond · piege.      niveau : quand on l'apprend.
 * sansFace : on peut le lancer sans faire face à la cible.   impact : délai entre le geste et l'effet.
 * effets : ce qu'il pose sur la cible (voir EFFETS). `k` = part de la vitesse qui reste.
 */
export const SORTS = {
  tourbillon: {
    nom: 'Tourbillon', type: 'canal', niveau: 4,
    texte: 'Tournoie 3 s et frappe tout autour. Tu peux bouger.',
    recharge: 10,
    duree: 3,
    premierCoup: 0.15,      // premier coup presque tout de suite
    intervalle: 0.5,        // puis un coup toutes les 0,5 s (6 coups)
    rayon: 3.2,
    degats: [10, 14],       // à CHAQUE monstre dans le rayon, à chaque coup
  },
  bouclier: {
    nom: 'Bouclier', type: 'garde', niveau: 2,
    texte: 'Encaisse les coups à ta place pendant 8 s.',
    recharge: 18,
    duree: 8,
    absorption: 70,
  },
  charge: {
    nom: 'Charge', type: 'charge', niveau: 3,
    texte: 'Fonce sur la cible. Il faut être à plus de 6 m.',
    recharge: 9,
    porteeMin: 6,
    porteeMax: 20,
    vitesse: 21,
    arret: 1.7,             // distance à laquelle il s'arrête devant la cible
    dureeMax: 1.8,          // sécurité si quelque chose bloque le passage
  },
  entaille: {
    nom: 'Entaille', type: 'frappe', niveau: 1,
    texte: 'Un coup, puis la cible saigne pendant 8 s.',
    recharge: 6,
    degats: [14, 18],       // le coup, tout de suite
    impact: 0.16,
    dureeGeste: 0.5,
    saignement: 5,          // dégâts par seconde ensuite
    dureeSaignement: 8,
    intervalle: 1,
  },
  // pour fuir ou prendre ses distances ; pas besoin de faire face à la cible
  bolas: {
    nom: 'Bolas', type: 'tir', niveau: 1, sansFace: true,
    texte: 'Entrave les jambes : la cible court 60 % moins vite pendant 6 s.',
    recharge: 10,
    portee: 16,
    vitesseVol: 26,
    vitesseCible: 0.4,      // part de sa vitesse qui reste à la cible
    duree: 6,
    degats: [3, 5],
    impact: 0.17,           // délai avant que les bolas quittent la main
    dureeGeste: 0.42,
  },
  // les deux signatures : une par spécialisation, au niveau 10
  mur_acier: {
    nom: 'Mur d’acier', type: 'garde', niveau: 10, spe: 'rempart',
    texte: 'Pendant 5 s, tu reçois 60 % de dégâts en moins et tu en renvoies la moitié.',
    recharge: 28,
    duree: 5,
    reduit: 0.6,
    renvoie: 0.5,           // part du coup reçu que l'attaquant prend en retour
  },
  coup_de_grace: {
    nom: 'Coup de grâce', type: 'frappe', niveau: 10, spe: 'lame',
    texte: 'Une frappe lourde. Deux fois plus forte sous 35 % de vie, et prête à nouveau si la cible meurt.',
    recharge: 12,
    degats: [40, 50],
    impact: 0.3,
    dureeGeste: 0.65,
    seuil: 0.35,
    force: 2,
  },
};
/** L'ordre de la barre du soldat. Celui des autres classes est dans classes.js (`barre`). */
export const ORDRE_SORTS = ['tourbillon', 'bouclier', 'charge', 'bolas', 'entaille'];

/** Ce qui peut être posé sur quelqu'un. `hit` : le nom de la source dans l'événement « hit » pour ce qui blesse avec le temps. */
export const EFFETS = {
  ralenti: { nom: 'Ralenti' },          // {k, duree} : il lui reste k de sa vitesse
  racine: { nom: 'Immobilisé' },        // ne peut plus se déplacer, mais peut frapper
  etourdi: { nom: 'Étourdi' },          // ne fait plus rien
  saigne: { nom: 'Saigne', hit: 'saignement' },
  brule: { nom: 'Brûle', hit: 'brulure' },
  poison: { nom: 'Empoisonné', hit: 'poison' },
  marque: { nom: 'Marqué' },            // {k, duree} : reçoit k fois les dégâts
};

/** Les loups. Les autres espèces, écrites pareil, sont dans bestiaire.js. */
export const LOUP = {
  pv: [125, 155],
  rayon: 0.5,
  vitesseMarche: 1.3,
  vitesseSprint: 6.3,       // il fonce sur sa proie, plus vite que le soldat…
  souffle: 2,               // …mais seulement les 2 premières secondes de la poursuite : ensuite il est essoufflé
  vitesseCourse: 4.3,       // vitesse essoufflé : le soldat (5,4) le sème en courant ; en reculant (3,2), non
  vitesseRetour: 7,
  vision: 7.5,              // il attaque si le soldat approche à moins de 7,5 m
  alerte: 0.55,             // il grogne un instant avant de foncer
  aideMeute: 14,            // les loups du même groupe à moins de 14 m viennent aider
  portee: 1.8,              // plus court que l'épée (2,6) : en gardant ses distances, on frappe sans être mordu
  elan: [1, 3],             // vitesse à laquelle il se jette en avant pendant la morsure (au hasard)
  arretElan: 1.5,           // sans aller plus près que ça
  margeMorsure: 0.45,       // si on s'écarte au-delà pendant le geste, il mord dans le vide
  cadence: [1.7, 2.3],      // une morsure toutes les 1,7 à 2,3 s
  degats: [6, 9],
  impact: 0.36,
  dureeGeste: 0.7,
  laisse: 28,               // il abandonne s'il s'éloigne trop de chez lui
  semeA: 9,                 // il perd aussi la trace du soldat à plus de 9 m…
  semeEn: 2.5,              // …pendant 2,5 s sans aucun coup (pas tant que les bolas l'entravent : on peut kiter)
  regenRetour: 0.3,
  cadavre: 7,               // temps avant que le corps disparaisse
  reapparition: 35,
  distanceReapparition: 16, // jamais juste à côté du soldat
  butin: { chance: 0.45 },  // 45 % des loups laissent un objet ; le reste (raretés) vient de RANGS, plus bas
};

/** Le butin au sol. Rien ne presse : il attend longtemps, et n'est jamais ramassé tout seul. */
export const BUTIN = {
  portee: 3,                // il faut être à moins de 3 m pour ramasser
  duree: 600,               // il reste 10 minutes
  ecart: 1.1,               // distance entre le corps et l'objet posé
  marge: 0.4,               // place libre autour de l'objet : jamais dans un arbre ni un rocher
  gens: 1.6,                // jamais plus près que ça de quelqu'un : on doit pouvoir marcher dessus sans que le bouton dise « Parler »
  gardes: 20,               // combien la sauvegarde en retient, par zone
};

/**
 * La progression. Le détail des niveaux (expérience, force des monstres, score attendu) est dans niveaux.js.
 * UNE SEULE règle pour l'équipement : à chaque niveau, on attend un certain score. Le porter donne la force normale de ce niveau ;
 * mieux équipé, chaque point ajoute presque 2 % ; moins bien, il en enlève autant. Très loin en dessous, on ne perd presque plus rien : jamais un mur.
 */
export const PROGRESSION = {
  niveauMax: 15,
  parNiveau: 0.12,          // la force normale : +12 % de vie et de dégâts par niveau…
  parPuissance: 0.01,       // …et +1 % par point de score courant à ce niveau (repere, dans niveaux.js)
  puissanceDepart: 4,
  // part de l'arme dans chaque force ; le reste vient des autres pièces, à parts égales
  arme: { degats: 0.5, vie: 0.1 },
  // plus, large : au mieux +45 %, et la montée ralentit vers 28 points d'avance. moins, loin : la même chose pour le retard.
  ecart: {
    degats: { plus: 0.45, large: 30, moins: 0.5, loin: 33 },
    vie: { plus: 0.45, large: 30, moins: 0.3, loin: 27 },
  },
  niveauSpe: 5,             // on choisit sa spécialisation
  niveauSignature: 10,      // et on reçoit son sort signature
};

/** Le score d'un objet : celui des monstres de ce niveau, plus la rareté, plus ou moins un peu de chance. */
export const SCORE = { depart: 5, niveau1: 8, parNiveau: 4, hasard: 4 };

/** Les raretés, de la plus courante à la plus précieuse. `bonus` : points de score en plus. */
export const RARETES = {
  commun: { nom: 'Commun', bonus: 0, couleur: '#d8cfbd' },
  soigne: { nom: 'Soigné', bonus: 5, couleur: '#7cc47f' },
  rare: { nom: 'Rare', bonus: 14, couleur: '#6db3e8' },
  legendaire: { nom: 'Légendaire', bonus: 22, couleur: '#f0a83c' },
};

/**
 * La poursuite : tant qu'on le frappe (ou que lui nous touche), un monstre ne lâche pas, aussi loin qu'on l'emmène : on peut le kiter.
 * Sans aucun coup d'un côté ni de l'autre pendant `tient` secondes, il redevient comme les autres : il abandonne si on le sème, ou trop loin de chez lui.
 * Et s'il est seul à toucher, il finit par se lasser aussi (`vain` secondes) : qui court sans frapper s'en sort toujours. Ceux de son groupe restent avec lui. Ce qui saigne, brûle ou empoisonne ne compte pas pour un coup : on peut toujours s'enfuir.
 * Mais il ne se laisse pas promener pour rien : frappé de loin sans avoir pu toucher personne pendant `reprend` secondes, il retrouve son souffle et sprinte de nouveau.
 * C'est le moment de le ralentir ou de s'écarter. Un élite ou un chef, lui, ne s'essouffle plus tant qu'il n'a touché personne, et court de plus en plus vite
 * (`parSeconde`, jusqu'à `gros` en plus), et ses grosses attaques visent là où l'on va (`devine` : 1 = exactement, 0 = là où l'on est).
 * Tiré depuis un endroit où il ne peut pas venir, il renonce au bout de `bute` secondes : il rentre, et rien ne le touche pendant `renonce` secondes.
 * On ne bouge plus et plus personne ne touche personne (un décor nous sépare, tout près) : son groupe se lasse au bout de `lasse` secondes, et ne revient pas tant qu'on ne bouge pas.
 * Contre lui, courir toujours tout droit ne suffit donc plus : il faut lire le sol, changer de côté, garder un ralenti ou un bond en réserve.
 */
export const POURSUITE = { tient: 7, vain: 15, reprend: { normal: 9, elite: 6, chef: 6 }, parSeconde: 0.05, gros: 0.35, devine: 0.9, retour: 0.4, bute: 5, renonce: 6, lasse: 12 };   // retour : part de regenRetour quand il rentre et qu'on est resté dehors

/** Un élite ou un chef ne lâche pas pour quelques pas en arrière : il perd ta trace bien plus loin qu'un monstre normal. */
export const GROS = { laisse: 46, semeA: 22, semeEn: 5 };

/**
 * Les rangs des monstres. Les chiffres du bestiaire sont écrits pour un monstre normal : le rang les multiplie.
 * degats : ses coups ordinaires. technique : ses attaques annoncées. Un chef use lentement, mais punit ceux qui restent dans ses cercles.
 * tenace : part de la durée des ralentis, racines et étourdissements qu'il subit.
 * butin : chance de laisser quelque chose, combien d'objets, et le poids de chaque rareté.
 */
export const RANGS = {
  normal: { pv: 1, degats: 1, technique: 1, xp: 1, tenace: 1, butin: { chance: 0.4, n: 1, raretes: { commun: 78, soigne: 19, rare: 3 } } },
  elite: { pv: 3.3, degats: 0.9, technique: 1.1, xp: 5, tenace: 0.6, butin: { chance: 1, n: 1, raretes: { soigne: 60, rare: 38, legendaire: 2 } } },
  chef: { pv: 7.3, degats: 0.44, technique: 0.62, xp: 16, tenace: 0.5, butin: { chance: 1, n: 2, raretes: { rare: 84, legendaire: 16 } } },
};

/** « Tu connais ses gestes » : à chaque défaite contre un chef ou un élite, un cran de plus contre lui seul (voir gestes.js). */
export const GESTES = { max: 6, degats: 0.06, recus: 0.06 };

/** Le butin convient à ta classe 3 fois sur 4. */
export const UTILE = 0.75;

/** Le sac. */
export const SAC = { places: 30 };

/** L'argent. Un objet se vend son score × `parScore`, selon sa rareté ; `repas` : le prix d'un repas dans chaque zone ; `portee` : jusqu'où on peut conclure avec celui à qui l'on parle (m). */
export const ARGENT = { parScore: { commun: 1, soigne: 2, rare: 5, legendaire: 12 }, repas: { foret: 15, marais: 90, cols: 200 }, max: 9999999, portee: 6 };

/** Les repas : le moyen ordinaire de regagner sa vie entre deux combats (voir repas.js). */
export const REPAS = {
  depart: 5, max: 20,       // ce qu'on a en commençant, ce qu'on peut porter
  duree: 8, part: 0.6,      // un repas rend 60 % de la vie en 8 s
  bouge: 0.15,              // joystick gauche poussé de plus que ça : on ne mange plus
  // la chance qu'un monstre ait de quoi manger : du gibier, des champignons, ou la besace d'un brigand ; rien sur un mort
  laisse: {
    loup: 0.05, renard: 0.05, cerf: 0.25, brigand: 0.2, brigand_archer: 0.2, chef_brigand: 1, croc_gris: 1,
    grenouille: 0.1, chauve_souris: 0.03, champignon: 0.12, roi_vesse: 1,
    loup_blanc: 0.05, cerf_givre: 0.15, yeti: 0.2, garde_dechu: 0.1, tireur_dechu: 0.1,
  },
};

/** Ce que porte un nouveau soldat (les autres classes : voir `depart` dans classes.js). Les autres emplacements sont vides : les premiers butins se verront. */
export const EQUIPEMENT_DEPART = {
  score: SCORE.depart,
  pieces: ['tunique_toile', 'ceinture_corde', 'braies_toile', 'bottes_usees', 'epee_emoussee', 'bouclier_bois'],
};

/** La forêt. `meutes` : où vivent les loups et combien ils sont. */
export const FORET = {
  rayon: 56,                // limite où l'on peut marcher
  rayonDecor: 72,           // les arbres continuent au-delà
  arbres: 400,
  arbresBordure: 230,
  ecartArbres: 2.9,
  rochers: 55,
  souches: 14,
  depart: { x: 0, z: 0, yaw: 0, r: 8.5 },
  meutes: [
    { x: 4, z: 21, n: 1, r: 6 },
    { x: -23, z: 10, n: 1, r: 6 },
    { x: -14, z: -23, n: 1, r: 6 },
    { x: 25, z: 5, n: 2, r: 6.5 },
    { x: 18, z: -26, n: 2, r: 6.5 },
    { x: -40, z: -8, n: 2, r: 6.5 },
    { x: 15, z: 43, n: 3, r: 7.5 },
    { x: -29, z: 37, n: 3, r: 7.5 },
  ],
  // les sentiers relient la clairière de départ aux petites clairières des loups
  sentiers: [
    [[0, 0], [1, 9], [4, 21], [11, 32], [15, 43]],
    [[0, 0], [-11, 4], [-23, 10], [-32, 23], [-29, 37]],
    [[0, 0], [12, -1], [25, 5]],
    [[0, 0], [-5, -12], [-14, -23], [-28, -19], [-40, -8]],
    [[0, 0], [9, -12], [18, -26]],
  ],
  largeurSentier: 1.5,
};

/** Phrases courtes affichées quand un sort ne part pas, ou quand un objet ne peut pas être pris ou porté. */
export const RAISONS = {
  recharge: 'Pas encore prêt',
  pas_appris: 'Tu ne connais pas encore ce sort',
  sans_cible: 'Touche un ennemi d’abord',
  ami: 'C’est un ami',
  trop_pres: 'Trop près',
  trop_loin: 'Trop loin',
  pas_en_face: 'Tu ne lui fais pas face',
  canalise: 'Tourbillon en cours',
  charge: 'Charge en cours',
  bond: 'En plein bond',
  incante: 'Tu prépares déjà un sort',
  etourdi: 'Tu es étourdi',
  racine: 'Tes jambes sont prises',
  mort: 'Tu es à terre',
  butin_parti: 'Il n’y a plus rien ici',
  sac_plein: 'Ton sac est plein',
  objet_absent: 'Cet objet n’est plus dans ton sac',
  pas_marchand: 'Cette personne n’achète rien',
  pas_assez: 'Tu n’as pas assez de pièces',
  trop_de_repas: 'Tu ne peux pas en porter plus',
  sans_repas: 'Plus rien à manger : on en vend au refuge',
  en_marche: 'Arrête-toi pour manger',
  pleine_vie: 'Tu n’as pas faim',
  occupe: 'Pas maintenant',
  emplacement_vide: 'Tu ne portes rien ici',
  pas_ta_classe: 'Ce n’est pas fait pour ta classe',
  // talents et spécialisation
  talent_inconnu: 'Ce talent n’existe pas',
  sans_point: 'Tu n’as plus de point de talent',
  talent_plein: 'Ce talent est déjà au plus haut',
  talent_verrouille: 'Il faut d’abord plus de points dans cet arbre',
  talent_requis: 'Il faut d’abord le talent du dessus',
  autre_spe: 'Ce talent est pour l’autre spécialisation',
  niveau_trop_bas: 'Ton niveau est trop bas',
  en_combat: 'Pas en plein combat',
  hors_refuge: 'Il faut être au refuge',
};
