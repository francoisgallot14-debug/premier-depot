// Le bestiaire : une fiche par espèce. Les monstres n'ont pas de code à eux, tout ce qui les distingue est écrit ici.
//
// Vie et dégâts sont écrits POUR LE NIVEAU 1 et pour un monstre normal : le niveau (niveaux.js) et le rang (RANGS, data.js)
// les multiplient. On peut donc comparer deux espèces d'un coup d'œil.
// Ce qui n'est pas écrit dans une fiche prend la valeur de COMMUN. Le loup garde les chiffres de data.js (LOUP).
import { LOUP } from './data.js';
import { fr } from './outils.js';

/**
 * allure : comment il se déplace en combat.
 *   poursuit : il fonce et encercle          tourne : il rôde autour, fonce mordre, s'écarte
 *   tire     : il garde ses distances        volette : vol nerveux, fait un écart quand on le touche
 *   sautille : il avance par bonds
 * tir : son attaque de loin. {genre, vitesse, anticipe (part des tirs qui visent où tu vas), cherche (le projectile te suit)}
 * hauteur : il vole à cette hauteur. traverse : les arbres ne l'arrêtent pas (ses tirs, si).
 */
const COMMUN = {
  rang: 'normal', genre: 'bete', blemi: true,
  taille: [0.95, 1.08], rayon: 0.5, hauteur: 0, traverse: false,
  pv: [125, 155], degats: [8, 11], cadence: [1.9, 2.5], portee: 1.8, margeMorsure: 0.45, impact: 0.4, dureeGeste: 0.75,
  allure: 'poursuit', elan: [1, 2.6], arretElan: 1.5,
  vitesseMarche: 1.3, vitesseSprint: 5.8, souffle: 1.6, vitesseCourse: 4.2, vitesseRetour: 7,
  vision: 8, alerte: 0.6, aideMeute: 12, laisse: 34, semeA: 10, semeEn: 2.5, regenRetour: 0.3,
  cadavre: 7, reapparition: 60, distanceReapparition: 18,
  techniques: {}, repos: [2, 3.5],
};

/**
 * Les TECHNIQUES sont les grosses attaques annoncées au sol. On a `delai` secondes pour sortir de la forme ; rester dedans fait mal.
 * forme : cercle {rayon} · cone {rayon, angle} · ligne {longueur, largeur}.      ou : 'soi', 'joueur' (là où il se trouve à l'annonce).
 * depuis : à quelle distance du joueur il la lance.      recharge : temps entre deux.      premiere : temps avant la première.
 * epuise : s'il te manque, il reste planté ce temps-là, déséquilibré : il reçoit plus de dégâts (DESEQUILIBRE). C'est le moment.
 * bondit : il saute au milieu du cercle.      fonce : il court le long de la ligne (vitesse).
 * tire : à la fin de l'annonce, un projectile part dans chaque ligne {genre, vitesse}.
 * n, ecart : plusieurs lignes en éventail (écart en radians), ou plusieurs cercles autour du joueur (écart en mètres).
 * fois, pause : la même annonce plusieurs fois de suite.
 * sol : ce qui reste au sol ensuite {genre, duree, degats par coup, intervalle, effets}.   suit : le cercle suit le monstre et frappe pendant `sol.duree`.
 * appelle : {espece, n} des renforts (moins solides, sans expérience ni butin).
 * effets : posés sur le joueur touché.
 */
export const DESEQUILIBRE = 1.25;

const SPORES = { genre: 'spores', duree: 5, intervalle: 0.5, degats: [3, 4], effets: { ralenti: { k: 0.8, duree: 0.8 } } };

const FICHES = {
  // ───────────── Forêt de Chênebrume (1 à 5) ─────────────
  loup: Object.assign(LOUP, {
    nom: 'Loup blêmi', zone: 'foret', niveaux: [1, 4], taille: [0.92, 1.12], techniques: {},
    texte: 'Il ne chasse jamais seul. Il s’essouffle vite : on peut le semer en courant.',
  }),
  renard: {
    nom: 'Renard blêmi', zone: 'foret', niveaux: [1, 2], allure: 'tourne', orbite: 4.6,
    pv: [78, 94], degats: [8, 11], cadence: [2.3, 3.1], taille: [0.92, 1.05], rayon: 0.4, portee: 1.6,
    vitesseSprint: 6.8, souffle: 1.2, vitesseCourse: 5, vision: 6.5, aideMeute: 8,
    texte: 'Il tourne autour de toi, fonce mordre et repart. Attends-le de face.',
  },
  cerf: {
    nom: 'Cerf blêmi', zone: 'foret', niveaux: [3, 5],
    pv: [150, 178], degats: [9, 12], cadence: [2.3, 2.9], rayon: 0.65, portee: 2, taille: [0.95, 1.1], vision: 7, aideMeute: 6,
    techniques: {
      ruade: { nom: 'Ruade', forme: 'ligne', longueur: 13, largeur: 2.2, delai: 1.15, fonce: 17, degats: [28, 34], recharge: [7, 10], premiere: [1, 3], depuis: [0, 13], epuise: 2 },
    },
    texte: 'Il baisse la tête, puis charge tout droit. Un pas de côté, et il s’essouffle.',
  },
  brigand: {
    nom: 'Brigand', zone: 'foret', niveaux: [2, 4], genre: 'humain', blemi: false, equipement: 'epee',
    pv: [135, 160], degats: [8, 11], cadence: [2, 2.6], portee: 1.9, vitesseSprint: 5.6, vitesseCourse: 4.2, vision: 8, aideMeute: 9,
    techniques: {
      taillade: { nom: 'Grande taillade', forme: 'cone', rayon: 3.2, angle: 2.2, delai: 1.2, degats: [24, 30], recharge: [6, 9], premiere: [2, 4], depuis: [0, 3], epuise: 1.4 },
    },
    texte: 'Quand il lève sa lame des deux mains, recule ou passe derrière lui.',
  },
  brigand_archer: {
    nom: 'Guetteur brigand', zone: 'foret', niveaux: [3, 4], genre: 'humain', blemi: false, equipement: 'arc', allure: 'tire', distance: [8, 13],
    pv: [100, 120], degats: [10, 13], cadence: [2.1, 2.7], portee: 15, impact: 0.5, dureeGeste: 0.8, vision: 12, vitesseSprint: 4.6, vitesseCourse: 4, vitesseRecul: 3, semeA: 17, aideMeute: 9,
    tir: { genre: 'fleche', vitesse: 15, anticipe: 0.35 },
    techniques: {
      fleche_lourde: { nom: 'Flèche lourde', forme: 'ligne', longueur: 20, largeur: 1.3, delai: 1.2, tire: { genre: 'fleche_lourde', vitesse: 36 }, degats: [26, 32], recharge: [7, 10], premiere: [2, 4], depuis: [3, 18], epuise: 1 },
    },
    texte: 'Il recule en tirant. Bouge de côté, ou cache-toi derrière un arbre : ses flèches s’y plantent.',
  },
  chef_brigand: {
    nom: 'Renart Six-Doigts', zone: 'foret', niveaux: [4, 4], rang: 'elite', genre: 'humain', blemi: false, equipement: 'epee',
    pv: [118, 118], degats: [9, 12], cadence: [1.9, 2.4], portee: 2, taille: [1.12, 1.12], vitesseSprint: 5.8, vitesseCourse: 4.3, aideMeute: 9, reapparition: 240, repos: [1.6, 2.8],
    techniques: {
      moulin: { nom: 'Grand moulin', forme: 'cone', rayon: 3.8, angle: 2.7, delai: 1.3, degats: [27, 33], recharge: [8, 11], premiere: [3, 5], depuis: [0, 3.4], epuise: 1.6 },
      couteaux: { nom: 'Trois couteaux', forme: 'ligne', longueur: 15, largeur: 0.9, n: 3, ecart: 0.34, delai: 1, tire: { genre: 'couteau', vitesse: 22 }, degats: [16, 20], recharge: [8, 11], premiere: [1, 3], depuis: [3, 15], epuise: 1 },
      sifflet: { nom: 'Coup de sifflet', forme: 'appel', delai: 1, appelle: { espece: 'brigand', n: 2 }, recharge: [999, 999] },
    },
    phases: [
      { techniques: ['moulin', 'couteaux'] },
      { sous: 0.5, entree: 'sifflet', techniques: ['moulin', 'couteaux'] },
    ],
    texte: 'Il lui manque un doigt à chaque récit. À mi-vie, il siffle ses hommes.',
  },
  croc_gris: {
    nom: 'Croc-Gris', zone: 'foret', niveaux: [5, 5], rang: 'chef',
    pv: [122, 122], degats: [9, 12], cadence: [1.9, 2.4], rayon: 0.85, portee: 2.3, arretElan: 1.9, taille: [1.9, 1.9], vision: 11,
    vitesseSprint: 6, souffle: 1.5, vitesseCourse: 4.2, reapparition: 300, repos: [1.4, 2.6],
    techniques: {
      grand_bond: { nom: 'Grand bond', forme: 'cercle', ou: 'joueur', rayon: 2.8, delai: 1.3, bondit: true, degats: [32, 38], recharge: [6, 8], premiere: [2, 3], depuis: [2.5, 18], epuise: 1.6 },
      griffes: { nom: 'Coup de griffes', forme: 'cone', rayon: 3.6, angle: 2.4, delai: 1.3, degats: [24, 30], recharge: [8, 11], premiere: [4, 6], depuis: [0, 3.2], epuise: 1.2 },
      hurlement: { nom: 'Hurlement', forme: 'appel', delai: 1.3, appelle: { espece: 'loup', n: 2 }, recharge: [999, 999] },
      triple_bond: { nom: 'Trois bonds', forme: 'cercle', ou: 'joueur', rayon: 2.5, delai: 1.25, bondit: true, fois: 3, pause: 1.5, degats: [28, 34], recharge: [11, 14], premiere: [1, 2], depuis: [0, 18], epuise: 2.4 },
    },
    phases: [
      { techniques: ['grand_bond', 'griffes'] },
      { sous: 0.65, entree: 'hurlement', techniques: ['grand_bond', 'griffes'] },
      { sous: 0.3, entree: 'triple_bond', techniques: ['triple_bond', 'griffes'] },
    ],
    texte: 'Le plus vieux loup de Chênebrume. Quand il bondit trois fois de suite, garde ton souffle pour la troisième.',
  },

  // ───────────── Marais de Tristelande (5 à 10) ─────────────
  grenouille: {
    nom: 'Goule-rainette', zone: 'marais', niveaux: [5, 7], allure: 'sautille',
    pv: [120, 145], degats: [8, 11], cadence: [2.1, 2.7], rayon: 0.55, portee: 1.9, vitesseSprint: 8, souffle: 99, vitesseCourse: 8, vision: 7,
    techniques: {
      saut: { nom: 'Grand saut', forme: 'cercle', ou: 'joueur', rayon: 2.2, delai: 1.15, bondit: true, degats: [20, 25], recharge: [4, 6], premiere: [0.5, 2], depuis: [2.2, 12], epuise: 1.5 },
    },
    texte: 'Elle saute là où tu es, pas là où tu seras. Après, elle reprend son souffle.',
  },
  chauve_souris: {
    nom: 'Aile-de-suie', zone: 'marais', niveaux: [5, 7], allure: 'volette', hauteur: 1.5, traverse: true,
    pv: [92, 110], degats: [7, 10], cadence: [1.8, 2.5], rayon: 0.45, portee: 1.9, vitesseSprint: 6.4, souffle: 99, vitesseCourse: 5, vision: 8, draine: 1.5, ecarte: 2.6,
    techniques: {
      cri: { nom: 'Cri de suie', forme: 'cone', rayon: 6.5, angle: 1.25, delai: 1.05, degats: [13, 17], effets: { ralenti: { k: 0.6, duree: 2.5 } }, recharge: [8, 11], premiere: [2, 5], depuis: [1.5, 6], epuise: 0.8 },
    },
    texte: 'Elle fait un écart chaque fois qu’on la touche, et boit ce qu’elle mord. Garde un coup pour son retour.',
  },
  champignon: {
    nom: 'Vesse', zone: 'marais', niveaux: [6, 8], genre: 'plante',
    pv: [155, 180], degats: [9, 12], cadence: [2.3, 2.9], rayon: 0.6, portee: 1.9, vitesseSprint: 4, souffle: 1, vitesseCourse: 3.2, vision: 7,
    techniques: {
      spores: { nom: 'Bouffée de spores', forme: 'cercle', ou: 'joueur', rayon: 2.5, delai: 1.25, degats: [9, 12], sol: SPORES, recharge: [9, 12], premiere: [2, 4], depuis: [0, 10], epuise: 0.8 },
    },
    mort: { ...SPORES, rayon: 3.2, delai: 0.8, duree: 6 },
    texte: 'Lente, mais elle éclate en mourant : ne reste pas dans le nuage.',
  },
  noye: {
    nom: 'Noyé', zone: 'marais', niveaux: [7, 9], genre: 'mort',
    pv: [122, 145], degats: [10, 13], cadence: [2.4, 3], rayon: 0.5, portee: 1.9, vitesseSprint: 3.4, souffle: 1, vitesseCourse: 2.7, vision: 7.5,
    touche: { ralenti: { k: 0.65, duree: 2 } },
    releve: { part: 0.4, delai: 2.2 },
    techniques: {
      etreinte: { nom: 'Étreinte', forme: 'cone', rayon: 3.3, angle: 1.5, delai: 1.25, degats: [20, 25], effets: { racine: { duree: 1.4 } }, recharge: [8, 11], premiere: [2, 5], depuis: [0, 3], epuise: 1.4 },
    },
    texte: 'Il se relève une fois. Le feu l’en empêche.',
  },
  spectre: {
    nom: 'Feu follet noir', zone: 'marais', niveaux: [8, 9], genre: 'esprit', allure: 'tire', distance: [6, 10], hauteur: 0.9, traverse: true,
    pv: [105, 125], degats: [9, 12], cadence: [3, 3.7], portee: 14, impact: 0.55, dureeGeste: 0.9, vision: 10, vitesseSprint: 4.4, vitesseCourse: 3.8, vitesseRecul: 2.4, semeA: 16, draine: 1.5,
    tir: { genre: 'ame', vitesse: 6.2, cherche: 3.4 },
    dissipe: { pres: 3, recharge: 7, loin: 8 },
    techniques: {
      souffle_noir: { nom: 'Souffle noir', forme: 'ligne', longueur: 14, largeur: 2.4, delai: 1.15, degats: [22, 28], recharge: [8, 11], premiere: [3, 6], depuis: [2, 13], epuise: 1.2 },
    },
    texte: 'Son feu te suit, mais lentement, et meurt contre un arbre. De près, il se dissipe et reparaît plus loin.',
  },
  roi_vesse: {
    nom: 'Le Roi Vesse', zone: 'marais', niveaux: [10, 10], rang: 'chef', genre: 'plante',
    pv: [130, 130], degats: [10, 13], cadence: [2.3, 2.9], rayon: 1.2, portee: 2.8, arretElan: 2.4, taille: [1, 1], vitesseSprint: 3.4, souffle: 1, vitesseCourse: 2.8, vision: 11, reapparition: 300, repos: [1.6, 2.8],
    techniques: {
      champ: { nom: 'Champ de spores', forme: 'cercle', ou: 'joueur', rayon: 2.3, n: 4, ecart: 4.4, delai: 1.3, degats: [13, 17], sol: { ...SPORES, duree: 6, degats: [2, 3] }, recharge: [11, 14], premiere: [2, 3], depuis: [0, 18] },
      ecrasement: { nom: 'Écrasement', forme: 'cercle', ou: 'soi', rayon: 4.7, delai: 1.6, degats: [34, 40], recharge: [9, 12], premiere: [5, 7], depuis: [0, 5], epuise: 2 },
      graines: { nom: 'Graines', forme: 'ligne', longueur: 16, largeur: 1, n: 5, ecart: 0.3, delai: 1.1, tire: { genre: 'graine', vitesse: 13 }, degats: [15, 19], recharge: [8, 11], premiere: [3, 5], depuis: [5, 18], epuise: 1 },
      eclosion: { nom: 'Éclosion', forme: 'appel', delai: 1.4, appelle: { espece: 'champignon', n: 2 }, recharge: [999, 999] },
      grand_champ: { nom: 'Grande éclosion', forme: 'cercle', ou: 'joueur', rayon: 2.4, n: 7, ecart: 5.4, delai: 1.4, degats: [14, 18], sol: { ...SPORES, duree: 7, degats: [2, 3] }, recharge: [13, 16], premiere: [1, 2], depuis: [0, 18] },
    },
    phases: [
      { techniques: ['champ', 'ecrasement', 'graines'] },
      { sous: 0.7, entree: 'eclosion', techniques: ['champ', 'ecrasement', 'graines'] },
      { sous: 0.35, entree: 'eclosion', techniques: ['grand_champ', 'ecrasement', 'graines'] },
    ],
    texte: 'Il a poussé sur les braises tombées. Il sème : garde toujours une sortie.',
  },

  // ───────────── Cols de Givrelune (10 à 15) ─────────────
  loup_blanc: {
    nom: 'Loup des neiges', zone: 'cols', niveaux: [10, 12],
    pv: [98, 118], degats: [6, 9], cadence: [1.8, 2.4], taille: [0.98, 1.15], impact: 0.36, dureeGeste: 0.7, vitesseSprint: 6.3, souffle: 2, vitesseCourse: 4.3, aideMeute: 16, elan: [1, 3], semeA: 9,
    touche: { ralenti: { k: 0.8, duree: 1.2 } },
    techniques: {
      bond: { nom: 'Bond', forme: 'cercle', ou: 'joueur', rayon: 1.9, delai: 1.05, bondit: true, degats: [17, 21], recharge: [8, 12], premiere: [1, 5], depuis: [3.2, 9], epuise: 1.2 },
    },
    texte: 'Ils sont trois ou quatre et sautent chacun leur tour. Leurs crocs engourdissent.',
  },
  cerf_givre: {
    nom: 'Cerf de givre', zone: 'cols', niveaux: [10, 12],
    pv: [152, 178], degats: [9, 12], cadence: [2.3, 2.9], rayon: 0.65, portee: 2, taille: [1, 1.12], vision: 7, aideMeute: 6,
    techniques: {
      ruade: {
        nom: 'Ruade glacée', forme: 'ligne', longueur: 14, largeur: 2.2, delai: 1.1, fonce: 18, degats: [26, 32], recharge: [7, 10], premiere: [1, 3], depuis: [0, 14], epuise: 2,
        sol: { genre: 'glace', duree: 6, intervalle: 0.5, degats: [2, 3], effets: { ralenti: { k: 0.55, duree: 0.8 } } },
      },
    },
    texte: 'Là où il passe, le sol gèle. Ne le suis pas dans ses traces.',
  },
  yeti: {
    nom: 'Yéti', zone: 'cols', niveaux: [11, 13], blemi: true,
    pv: [172, 200], degats: [12, 15], cadence: [2.6, 3.2], rayon: 0.85, portee: 2.3, arretElan: 1.9, impact: 0.5, dureeGeste: 0.95, vitesseSprint: 4.8, souffle: 1.5, vitesseCourse: 3.8, vision: 8.5,
    techniques: {
      frappe_sol: { nom: 'Frappe du sol', forme: 'cercle', ou: 'soi', rayon: 4.6, delai: 1.6, degats: [33, 40], effets: { etourdi: { duree: 0.7 } }, recharge: [8, 11], premiere: [2, 4], depuis: [0, 4], epuise: 2.2 },
      boule_neige: { nom: 'Boule de neige', forme: 'cercle', ou: 'joueur', rayon: 2.1, delai: 1.15, lance: 'neige', degats: [18, 23], effets: { ralenti: { k: 0.6, duree: 2 } }, recharge: [5, 7], premiere: [0, 2], depuis: [6, 16], epuise: 0.8 },
    },
    texte: 'Quand il lève les deux poings, cours : le cercle est grand, mais il est lent.',
  },
  garde_dechu: {
    nom: 'Garde déchu', zone: 'cols', niveaux: [12, 14], genre: 'humain', equipement: 'epee_bouclier',
    pv: [125, 148], degats: [9, 12], cadence: [2, 2.6], portee: 1.9, vitesseSprint: 5.2, vitesseCourse: 4, vision: 8,
    pare: { angle: 1.15, reduit: 0.8, duree: 2.6, recharge: [7, 10], premiere: [2, 4], tourne: 1.4 },
    techniques: {
      coup_large: { nom: 'Coup large', forme: 'cone', rayon: 3.4, angle: 2.8, delai: 1.3, degats: [27, 33], recharge: [7, 10], premiere: [3, 6], depuis: [0, 3.2], epuise: 1.6 },
    },
    texte: 'Derrière son bouclier, il ne sent presque rien. Passe dans son dos : il tourne lentement.',
  },
  tireur_dechu: {
    nom: 'Tireur déchu', zone: 'cols', niveaux: [12, 14], genre: 'humain', equipement: 'arc', allure: 'tire', distance: [9, 14],
    pv: [105, 125], degats: [9, 12], cadence: [2.1, 2.7], portee: 16, impact: 0.5, dureeGeste: 0.8, vision: 13, vitesseSprint: 4.6, vitesseCourse: 4, vitesseRecul: 3, semeA: 18,
    tir: { genre: 'fleche', vitesse: 17, anticipe: 0.5 },
    techniques: {
      rafale: { nom: 'Rafale', forme: 'ligne', longueur: 20, largeur: 1.2, fois: 3, pause: 0.5, delai: 0.95, tire: { genre: 'fleche_lourde', vitesse: 38 }, degats: [17, 21], recharge: [7, 10], premiere: [1, 4], depuis: [3, 19], epuise: 1.4 },
    },
    texte: 'Trois traits, l’un après l’autre, là où tu te trouves. Ne t’arrête pas.',
  },
  squelette_guerrier: {
    nom: 'Ancien du col', zone: 'cols', niveaux: [12, 14], genre: 'mort',
    pv: [140, 165], degats: [10, 13], cadence: [2.1, 2.7], portee: 1.9, vitesseSprint: 5, vitesseCourse: 3.9, vision: 8,
    techniques: {
      moulinet: { nom: 'Moulinet', forme: 'cercle', ou: 'soi', suit: 3.5, rayon: 2.8, delai: 1.2, degats: [11, 14], sol: { genre: 'lames', duree: 3, intervalle: 0.5, degats: [9, 11] }, recharge: [9, 12], premiere: [2, 4], depuis: [0, 5], epuise: 2.2 },
    },
    texte: 'Il tournoie en te suivant. Prends tes distances, puis reviens quand il vacille.',
  },
  crane_errant: {
    nom: 'Crâne errant', zone: 'cols', niveaux: [13, 14], genre: 'esprit', allure: 'tire', distance: [6, 11], hauteur: 1.3, traverse: true,
    pv: [92, 110], degats: [8, 11], cadence: [2.6, 3.2], portee: 14, impact: 0.5, dureeGeste: 0.85, vision: 11, vitesseSprint: 4.8, vitesseCourse: 4.2, vitesseRecul: 3, semeA: 16,
    tir: { genre: 'crane', vitesse: 10, anticipe: 0.5 },
    techniques: {
      trois_cranes: { nom: 'Trois crânes', forme: 'ligne', longueur: 16, largeur: 1.2, n: 3, ecart: 0.36, delai: 1, tire: { genre: 'crane', vitesse: 11 }, degats: [17, 21], recharge: [5, 7], premiere: [1, 3], depuis: [2, 15], epuise: 1 },
    },
    texte: 'Ses trois crânes s’écartent en volant : passe entre deux.',
  },
  vouivre: {
    nom: 'La Vouivre', zone: 'cols', niveaux: [14, 14], rang: 'chef',
    pv: [128, 128], degats: [11, 14], cadence: [2.2, 2.8], rayon: 1.5, portee: 3.1, arretElan: 2.7, impact: 0.45, dureeGeste: 0.9, taille: [1, 1], vitesseSprint: 5, souffle: 1.5, vitesseCourse: 3.8, vision: 13, reapparition: 300, repos: [1.5, 2.6],
    techniques: {
      souffle: { nom: 'Souffle glacé', forme: 'cone', rayon: 12, angle: 1.05, delai: 1.5, degats: [33, 40], effets: { ralenti: { k: 0.6, duree: 2.5 } }, recharge: [8, 11], premiere: [2, 3], depuis: [0, 14], epuise: 1.8 },
      queue: { nom: 'Coup de queue', forme: 'cone', arriere: true, rayon: 5.2, angle: 2.6, delai: 1.15, degats: [24, 30], recharge: [6, 9], premiere: [1, 2], depuis: [0, 5] },
      plongeon: { nom: 'Plongeon', forme: 'cercle', ou: 'joueur', rayon: 3.4, delai: 1.5, envol: 1.2, bondit: true, fois: 3, pause: 1.8, degats: [27, 33], recharge: [20, 24], premiere: [12, 14], depuis: [0, 30], epuise: 3 },
      grand_souffle: { nom: 'Souffle balayé', forme: 'cone', rayon: 13, angle: 0.95, fois: 3, pause: 0.8, delai: 1.3, degats: [28, 34], effets: { ralenti: { k: 0.6, duree: 2 } }, recharge: [13, 16], premiere: [4, 6], depuis: [0, 16], epuise: 2.2 },
    },
    phases: [
      { techniques: ['queue', 'souffle'] },
      { sous: 0.7, entree: 'plongeon', techniques: ['queue', 'souffle', 'plongeon'] },
      { sous: 0.35, entree: 'plongeon', techniques: ['queue', 'grand_souffle', 'plongeon'] },
    ],
    texte: 'Elle souffle devant, fouette derrière, et ce qui est sous son ombre n’y reste pas longtemps.',
  },
  capitaine: {
    nom: 'Aubin Vaur', zone: 'cols', niveaux: [15, 15], rang: 'chef', genre: 'humain', equipement: 'epee_bouclier',
    pv: [155, 155], degats: [10, 13], cadence: [1.8, 2.3], portee: 2.1, taille: [1.12, 1.12], rayon: 0.55, vitesseSprint: 6, souffle: 1.5, vitesseCourse: 4.3, vision: 12, reapparition: 600, repos: [1.3, 2.4],
    techniques: {
      estoc: { nom: 'Estoc', forme: 'ligne', longueur: 10, largeur: 1.8, delai: 0.95, fonce: 20, degats: [28, 34], recharge: [7, 9], premiere: [1, 3], depuis: [2, 12], epuise: 1.4 },
      revers: { nom: 'Grand revers', forme: 'cone', rayon: 3.8, angle: 2.8, delai: 1.3, degats: [26, 32], recharge: [7, 9], premiere: [3, 5], depuis: [0, 3.6], epuise: 1.2 },
      nappe: { nom: 'Nappes de Blême', forme: 'cercle', ou: 'joueur', rayon: 2.6, n: 4, ecart: 4.4, delai: 1.3, degats: [16, 20], sol: { genre: 'bleme', duree: 8, intervalle: 0.5, degats: [3, 4], effets: { ralenti: { k: 0.7, duree: 0.8 } } }, recharge: [12, 15], premiere: [1, 2], depuis: [0, 20] },
      etoile: { nom: 'Lames de brume', forme: 'ligne', longueur: 15, largeur: 1.3, n: 6, ecart: Math.PI / 3, delai: 1.2, tire: { genre: 'lame_brume', vitesse: 16 }, degats: [20, 25], recharge: [9, 12], premiere: [3, 5], depuis: [0, 14], epuise: 1 },
      cri: { nom: 'Le cri', forme: 'cercle', ou: 'soi', rayon: 6, delai: 1.7, degats: [34, 40], effets: { ralenti: { k: 0.6, duree: 2 } }, recharge: [16, 20], premiere: [10, 12], depuis: [0, 8], epuise: 2.4 },
      enchaine: { nom: 'Trois estocs', forme: 'ligne', longueur: 9, largeur: 1.8, fois: 3, pause: 1.35, delai: 0.9, fonce: 22, degats: [24, 30], recharge: [11, 14], premiere: [2, 4], depuis: [0, 14], epuise: 2.6 },
    },
    phases: [
      { techniques: ['estoc', 'revers'] },
      { sous: 0.66, entree: 'nappe', techniques: ['nappe', 'etoile', 'revers', 'estoc'] },
      { sous: 0.3, entree: 'cri', techniques: ['enchaine', 'etoile', 'cri', 'revers'], hate: 1.2, fragile: 1.15 },
    ],
    texte: 'L’épée d’abord, puis la Blême, puis plus rien que la peine. À la fin, il ne se protège plus.',
  },
};

/** BESTIAIRE.renard → sa fiche complète. */
export const BESTIAIRE = {};
for (const [id, fiche] of Object.entries(FICHES)) {
  // le loup garde son objet LOUP : ses chiffres se changent dans data.js
  const f = BESTIAIRE[id] = fiche === LOUP ? fiche : { ...COMMUN, ...fiche };
  for (const cle in COMMUN) if (!(cle in f)) f[cle] = COMMUN[cle];
  f.id = id;
  f.nom = fr(f.nom); f.texte = fr(f.texte);
  for (const t in f.techniques) f.techniques[t].id = t;
}
/** Les ids par zone, dans l'ordre du bestiaire. */
export const especesDe = (zone) => Object.keys(BESTIAIRE).filter((id) => BESTIAIRE[id].zone === zone);
