// TOUS les chiffres du jeu sont ici. On peut les changer sans toucher au reste.
// Distances en mètres, durées en secondes, vitesses en mètres par seconde.

/** Le soldat. */
export const SOLDAT = {
  pv: 160,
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
  contact: 1.5,             // il ne s'approche pas plus de sa cible, même joystick poussé vers elle
  cadence: 1.4,             // une attaque automatique toutes les 1,4 s
  degats: [12, 17],         // dégâts d'une attaque automatique (min, max)
  impact: 0.2,              // délai entre le début du geste et le coup qui touche
  dureeGeste: 0.5,
  finDeCombat: 5,           // secondes sans coup avant de sortir du combat
  regen: 0.07,              // part des PV regagnée par seconde hors combat
};

/** Les sorts, dans l'ordre de la barre (voir ORDRE_SORTS). */
export const SORTS = {
  tourbillon: {
    nom: 'Tourbillon',
    texte: 'Tournoie 3 s et frappe tout autour. Tu peux bouger.',
    recharge: 10,
    duree: 3,
    premierCoup: 0.15,      // premier coup presque tout de suite
    intervalle: 0.5,        // puis un coup toutes les 0,5 s (6 coups)
    rayon: 3.2,
    degats: [10, 14],       // à CHAQUE loup dans le rayon, à chaque coup
  },
  bouclier: {
    nom: 'Bouclier',
    texte: 'Encaisse 70 dégâts à ta place pendant 8 s.',
    recharge: 18,
    duree: 8,
    absorption: 70,
  },
  charge: {
    nom: 'Charge',
    texte: 'Fonce sur la cible. Il faut être à plus de 6 m.',
    recharge: 9,
    porteeMin: 6,
    porteeMax: 20,
    vitesse: 21,
    arret: 1.7,             // distance à laquelle il s'arrête devant la cible
    dureeMax: 1.8,          // sécurité si quelque chose bloque le passage
  },
  entaille: {
    nom: 'Entaille',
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
    nom: 'Bolas',
    texte: 'Entrave les pattes : la cible court 60 % moins vite pendant 6 s.',
    recharge: 10,
    portee: 16,
    vitesseVol: 26,
    vitesseCible: 0.4,      // part de sa vitesse qui reste au loup
    duree: 6,
    degats: [3, 5],
    impact: 0.17,           // délai avant que les bolas quittent la main
    dureeGeste: 0.42,
  },
};
export const ORDRE_SORTS = ['tourbillon', 'bouclier', 'charge', 'bolas', 'entaille'];

/** Les loups. */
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
  // Ce qu'il peut laisser en mourant. Chaque nouvelle espèce aura sa propre table, écrite pareil.
  butin: {
    chance: 0.45,           // 45 % des loups laissent un objet
    score: [4, 12],         // score de l'objet (min, max), le plus souvent vers le milieu
    niveau: 1,              // niveau de l'espèce : ne sert pas encore, attend l'arrivée des niveaux
    ensembles: { cuir: 3, mailles: 1 },   // 3 fois sur 4 du cuir, sinon des mailles. « plaques » viendra avec les niveaux
  },
};

/** Le butin au sol. Rien ne presse : il attend longtemps, et n'est jamais ramassé tout seul. */
export const BUTIN = {
  portee: 3,                // il faut être à moins de 3 m pour ramasser
  duree: 600,               // il reste 10 minutes
  ecart: 1.1,               // distance entre le corps et l'objet posé
  marge: 0.4,               // place libre autour de l'objet : jamais dans un arbre ni un rocher
};

/** Le sac. */
export const SAC = { places: 30 };

/** Ce que porte un nouveau personnage. Les autres emplacements sont vides : les premiers butins se verront. */
export const EQUIPEMENT_DEPART = {
  score: 5,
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
  sans_cible: 'Touche un loup d’abord',
  trop_pres: 'Trop près',
  trop_loin: 'Trop loin',
  pas_en_face: 'Tu ne lui fais pas face',
  canalise: 'Tourbillon en cours',
  charge: 'Charge en cours',
  mort: 'Tu es à terre',
  butin_parti: 'Il n’y a plus rien ici',
  sac_plein: 'Ton sac est plein',
  objet_absent: 'Cet objet n’est plus dans ton sac',
  emplacement_vide: 'Tu ne portes rien ici',
};
