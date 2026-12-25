// Les trois classes, leurs sorts et leurs spécialisations. Aucun calcul ici : seulement des chiffres et des textes.
// Tous les dégâts sont ceux du niveau 1 (voir data.js, « Les sorts », pour le sens de chaque mot).
import { SOLDAT, SORTS, EQUIPEMENT_DEPART } from './data.js';
import { fr } from './outils.js';

/** Les sorts du rôdeur. */
export const SORTS_RODEUR = {
  tir_appuye: {
    nom: 'Tir appuyé', type: 'tir', niveau: 1,
    texte: 'Vise 1,1 s, puis décoche une flèche lourde. Tu peux marcher en visant.',
    recharge: 6,
    incantation: 1.1,
    portee: 20,
    vitesseVol: 34,
    degats: [36, 44],
    impact: 0,              // la flèche part à la fin de la visée
    dureeGeste: 0.35,
  },
  fleche_plombee: {
    nom: 'Flèche plombée', type: 'tir', niveau: 1,
    texte: 'Une flèche lestée : la cible court deux fois moins vite pendant 5 s.',
    recharge: 9,
    portee: 18,
    vitesseVol: 28,
    degats: [10, 13],
    impact: 0.2,
    dureeGeste: 0.45,
    effets: { ralenti: { k: 0.5, duree: 5 } },
  },
  derobade: {
    nom: 'Dérobade', type: 'bond', niveau: 2, sansFace: true, sens: 'arriere',
    texte: 'Un bond de 8 m en arrière. En l’air, rien ne te touche.',
    recharge: 10,
    distance: 8,
    vol: 0.42,              // durée du bond
  },
  piege: {
    nom: 'Piège', type: 'piege', niveau: 3, sansFace: true,
    texte: 'Pose un piège à tes pieds. Le premier monstre qui marche dessus est immobilisé 3,5 s.',
    recharge: 14,
    rayon: 1.5,             // il se referme sur ce qui passe à moins de 1,5 m
    arme: 0.6,              // temps avant d'être prêt
    duree: 40,              // il attend 40 s
    max: 1,                 // un seul à la fois : en poser un autre enlève le premier
    degats: [24, 30],
    impact: 0.2,
    dureeGeste: 0.45,
    effets: { racine: { duree: 3.5 } },
  },
  pluie_fleches: {
    nom: 'Pluie de flèches', type: 'zone_sol', niveau: 4, sansFace: true,
    texte: 'Pendant 3 s, les flèches tombent sur la cible et tout ce qui l’entoure, et les ralentissent.',
    recharge: 14,
    portee: 18,
    rayon: 3.8,
    delai: 0.55,
    duree: 3,
    intervalle: 0.5,        // 6 volées
    degats: [9, 12],
    impact: 0.22,
    dureeGeste: 0.5,
    effets: { ralenti: { k: 0.6, duree: 1.2 } },
  },
  perce_coeur: {
    nom: 'Perce-cœur', type: 'tir', niveau: 10, spe: 'traqueur',
    texte: 'Vise 1,6 s. Un tir énorme, qui marque la cible : elle reçoit 15 % de dégâts en plus pendant 8 s.',
    recharge: 20,
    incantation: 1.6,
    portee: 22,
    vitesseVol: 40,
    degats: [72, 86],
    impact: 0,
    dureeGeste: 0.45,
    effets: { marque: { k: 1.15, duree: 8 } },
  },
  nasse: {
    nom: 'Nasse', type: 'tir', niveau: 10, spe: 'trappeur',
    texte: 'Un filet : la cible et tout ce qui l’entoure sont immobilisés 3 s et empoisonnés 8 s.',
    recharge: 22,
    portee: 16,
    vitesseVol: 20,
    rayon: 4.5,
    degats: [14, 18],
    impact: 0.25,
    dureeGeste: 0.55,
    effets: { racine: { duree: 3 }, poison: { parSeconde: 9, duree: 8 } },
  },
};

/** Les sorts du mage. */
export const SORTS_MAGE = {
  boule_braise: {
    nom: 'Boule de braise', type: 'tir', niveau: 1,
    texte: 'Incante 1,2 s. Une boule de feu, puis la cible brûle pendant 6 s.',
    recharge: 4,
    incantation: 1.2,
    portee: 17,
    vitesseVol: 20,
    degats: [28, 34],
    impact: 0,
    dureeGeste: 0.4,
    effets: { brule: { parSeconde: 3, duree: 6 } },
  },
  eclat_givre: {
    nom: 'Éclat de givre', type: 'tir', niveau: 1,
    texte: 'Part tout de suite. La cible court deux fois moins vite pendant 5 s.',
    recharge: 8,
    portee: 17,
    vitesseVol: 26,
    degats: [17, 21],
    impact: 0.18,
    dureeGeste: 0.42,
    effets: { ralenti: { k: 0.5, duree: 5 } },
  },
  voile: {
    nom: 'Voile', type: 'garde', niveau: 2,
    texte: 'Un voile de brume encaisse les coups à ta place pendant 8 s.',
    recharge: 20,
    duree: 8,
    absorption: 62,
  },
  onde_froide: {
    nom: 'Onde froide', type: 'zone_soi', niveau: 3, sansFace: true,
    texte: 'Gèle sur place, pendant 2,5 s, tout ce qui est à moins de 5 m de toi.',
    recharge: 16,
    rayon: 5,
    degats: [14, 18],
    impact: 0.16,
    dureeGeste: 0.45,
    effets: { racine: { duree: 2.5 } },
  },
  saut_brume: {
    nom: 'Saut de brume', type: 'bond', niveau: 4, sansFace: true, sens: 'marche',
    texte: 'Tu réapparais 9 m plus loin, dans la direction où tu marches.',
    recharge: 14,
    distance: 9,
    vol: 0.12,
  },
  colonne_feu: {
    nom: 'Colonne de feu', type: 'zone_sol', niveau: 10, spe: 'braise', sansFace: true,
    texte: 'Une seconde plus tard, le feu jaillit sous la cible et tout ce qui l’entoure brûle.',
    recharge: 16,
    portee: 17,
    rayon: 3.4,
    delai: 1,
    duree: 0,               // un seul coup
    intervalle: 0.5,
    degats: [64, 76],
    impact: 0.25,
    dureeGeste: 0.55,
    effets: { brule: { parSeconde: 5, duree: 6 } },
  },
  tombeau_glace: {
    nom: 'Tombeau de glace', type: 'tir', niveau: 10, spe: 'givre',
    texte: 'Enferme la cible dans la glace pendant 4 s. Ton coup suivant la brise, et fait très mal.',
    recharge: 20,
    portee: 16,
    vitesseVol: 30,
    degats: [10, 14],
    impact: 0.2,
    dureeGeste: 0.5,
    brise: [98, 112],       // dégâts en plus quand la glace se brise
    effets: { etourdi: { duree: 4 } },
  },
};

// Un seul dictionnaire pour tout le jeu : SORTS.boule_braise, SORTS.entaille…
Object.assign(SORTS, SORTS_RODEUR, SORTS_MAGE);
for (const id in SORTS) { SORTS[id].id = id; SORTS[id].texte = fr(SORTS[id].texte); }

/**
 * Les classes.
 * arme : la famille d'arme qu'elle sait tenir. armures : ses ensembles, du plus simple au plus beau.
 * portee, cadence, degats, impact, dureeGeste : l'attaque automatique. vol : vitesse du projectile (null : à l'épée).
 * elan : part de vie en plus aux premiers niveaux (le premier chiffre est pour le niveau 1).
 * sorts : dans l'ordre où on les apprend. barre : dans l'ordre de l'écran ; la signature vient après.
 */
export const CLASSES = {
  soldat: {
    id: 'soldat', nom: 'Soldat', arme: 'epee', bouclier: true, armures: ['cuir', 'mailles', 'plaques'],
    idee: 'Au contact, solide.',
    texte: 'Il va au-devant des coups, l’épée dans une main, le bouclier dans l’autre. Il encaisse, il tient, et il finit ce qu’il commence.',
    pv: SOLDAT.pv, elan: [0.15, 0.15, 0.12, 0.08, 0.04],      // un peu de vie en plus aux niveaux 1 à 5 : au contact dès le début, il prend tous les coups
    portee: SOLDAT.portee, cadence: SOLDAT.cadence, degats: SOLDAT.degats, impact: SOLDAT.impact, dureeGeste: SOLDAT.dureeGeste,
    projectile: null, vol: null,
    sorts: ['entaille', 'bolas', 'bouclier', 'charge', 'tourbillon'],
    barre: ['tourbillon', 'bouclier', 'charge', 'bolas', 'entaille'],
    specialisations: ['rempart', 'lame'],
    depart: EQUIPEMENT_DEPART.pieces,
  },
  rodeur: {
    id: 'rodeur', nom: 'Rôdeur', arme: 'arc', bouclier: false, armures: ['cuir', 'affut', 'nuit'],
    idee: 'À distance, toujours en mouvement.',
    texte: 'Il choisit d’où part la première flèche et ne reste jamais deux fois au même endroit. Ce qui l’approche marche souvent sur un piège.',
    pv: 140, portee: 17, cadence: 1.7, degats: [14, 18], impact: 0.28, dureeGeste: 0.55,
    recul: 0.75,            // il tire en reculant mieux que personne (les autres : SOLDAT.vitesseRecul)
    projectile: 'fleche', vol: 30,
    sorts: ['tir_appuye', 'fleche_plombee', 'derobade', 'piege', 'pluie_fleches'],
    barre: ['pluie_fleches', 'piege', 'derobade', 'fleche_plombee', 'tir_appuye'],
    specialisations: ['traqueur', 'trappeur'],
    depart: ['tunique_toile', 'ceinture_corde', 'braies_toile', 'bottes_usees', 'arc_noueux'],
  },
  mage: {
    id: 'mage', nom: 'Mage', arme: 'baton', bouclier: false, armures: ['laine', 'encre', 'givrelune'],
    idee: 'Fragile, puissant.',
    texte: 'Il porte un peu de braise et un peu d’hiver au bout de son bâton. Un seul coup le fait vaciller : à lui de ne pas être là quand il tombe.',
    pv: 125, portee: 15, cadence: 1.8, degats: [12, 15], impact: 0.24, dureeGeste: 0.5,
    projectile: 'etincelle', vol: 22,
    sorts: ['boule_braise', 'eclat_givre', 'voile', 'onde_froide', 'saut_brume'],
    barre: ['saut_brume', 'onde_froide', 'voile', 'eclat_givre', 'boule_braise'],
    specialisations: ['braise', 'givre'],
    depart: ['tunique_toile', 'ceinture_corde', 'braies_toile', 'bottes_usees', 'baton_marche'],
  },
};
for (const c of Object.values(CLASSES)) for (const id of c.sorts) SORTS[id].classe = c.id;

/** En incantant ou en visant, on marche à cette part de sa vitesse. */
export const VITESSE_INCANTE = 0.7;

/**
 * Les spécialisations. `passif` : l'avantage permanent, reçu dès qu'on la choisit (mêmes effets que les talents, voir talents.js).
 * `signature` : le sort reçu au niveau 10.
 */
export const SPECIALISATIONS = {
  rempart: {
    id: 'rempart', classe: 'soldat', nom: 'Rempart', signature: 'mur_acier',
    idee: 'Tenir, protéger, rendre les coups.',
    passif: { nom: 'Bien planté', texte: 'Tu reçois 10 % de dégâts en moins, ton Bouclier encaisse 15 % de plus, et tes attaques automatiques font 15 % de plus.', effets: { recu: 0.1, garde: 0.15, auto: 0.15 } },
  },
  lame: {
    id: 'lame', classe: 'soldat', nom: 'Lame', signature: 'coup_de_grace',
    idee: 'Faire saigner, puis trouver la faille.',
    passif: { nom: 'Œil du duelliste', texte: '10 % de tes coups sont décisifs : dégâts × 1,8, et 1 % de ta vie te revient. Tes saignements font 25 % de plus, et chaque monstre abattu te rend 8 % de ta vie.', effets: { decisif: 0.1, soif: 0.01, saigne: 0.25, curee: 0.08 } },
  },
  traqueur: {
    id: 'traqueur', classe: 'rodeur', nom: 'Traqueur', signature: 'perce_coeur',
    idee: 'Une proie à la fois, des tirs lourds.',
    passif: { nom: 'Même piste', texte: 'Chaque coup d’affilée sur la même cible fait 5 % de plus que le précédent, jusqu’à 25 %.', effets: { acharne: 0.05 } },
  },
  trappeur: {
    id: 'trappeur', classe: 'rodeur', nom: 'Trappeur', signature: 'nasse',
    idee: 'Pièges, poison, et le terrain pour allié.',
    passif: { nom: 'Mauvaises herbes', texte: 'Tes Pièges et ta Flèche plombée empoisonnent : 6 dégâts par seconde pendant 6 s au niveau 1.', effets: { empoisonne: 6 } },
  },
  braise: {
    id: 'braise', classe: 'mage', nom: 'Braise', signature: 'colonne_feu',
    idee: 'Le feu, et ce qu’il laisse derrière lui.',
    passif: { nom: 'Feu nourri', texte: 'Tes brûlures font 30 % de plus, et tes sorts 6 % de plus sur ce qui brûle.', effets: { brule: 0.3, surBrulant: 0.06 } },
  },
  givre: {
    id: 'givre', classe: 'mage', nom: 'Givre', signature: 'tombeau_glace',
    idee: 'Ralentir, geler, briser.',
    passif: { nom: 'Froid qui mord', texte: 'Ce qui est ralenti, gelé ou immobilisé reçoit 25 % de dégâts en plus.', effets: { surGele: 0.25 } },
  },
};

// les espaces insécables, posés une fois pour toutes
for (const c of Object.values(CLASSES)) { c.idee = fr(c.idee); c.texte = fr(c.texte); }
for (const s of Object.values(SPECIALISATIONS)) { s.idee = fr(s.idee); s.passif.texte = fr(s.passif.texte); }

export const classeValide = (id) => (typeof id === 'string' && Object.hasOwn(CLASSES, id) ? id : 'soldat');
export const speValide = (id, classe) => (typeof id === 'string' && Object.hasOwn(SPECIALISATIONS, id) && SPECIALISATIONS[id].classe === classe ? id : null);
