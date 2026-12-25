// Comment chaque bête bouge et se présente. Rien d'autre à changer pour régler une allure : tout est dans ces tables.
//
// rayon, hauteur   : place qu'elle prend à l'écran, pour une taille de 1 (toucher du doigt, anneau de cible).
// poids            : 0 = un coup la secoue beaucoup, 1 = elle ne bronche pas.
// pente            : part de la pente du sol que suit son corps (quatre pattes : 1 ; debout : un peu).
// cou, tete, buste : les os qui suivent ton regard, qui encaissent les coups.
// pas              : { animation: [vitesse en m/s à laquelle elle est juste, ampleur] }. L'animation accélère avec la bête.
// trot             : entre ces deux vitesses, elle passe de la marche à la course.
//
// vol              : elle ne marche pas ; battement : vitesse des ailes ; plane : 0 = ne penche pas en volant ; flotte : mètres au-dessus de l'herbe.
// saute            : elle avance par bonds (part de la hauteur du jeu ; l'animation fait le reste).
// clair            : lumière gardée dans l'ombre (1 : normal) ; plus haut pour les bêtes sombres des zones sombres.
// voute, tangue, dandine, lourd : voûtée, titubante, dandinante, pas pesant.   alterne : deux coups ordinaires différents.
//
// GESTES : { clip, arme, coup, course, canal, … }
//   clip   : l'animation jouée. Elle a deux repères : le bras (ou la tête) levé, et le coup. Ils tombent pile sur les temps du jeu.
//   repere : pour changer ces deux instants (parts de l'animation, de 0 à 1).
//   arme   : la pose ajoutée pendant qu'elle se prépare (ce que le joueur doit reconnaître) ; coup : au moment du coup ;
//            course : pendant qu'elle fonce ; canal : pendant qu'elle tournoie.
//   Une pose : { corps: [avance, monte, bascule en avant, penche, s'aplatit, tourne], Os: [baisse, tourne, penche] } (mètres, radians).
//   garde : la tête reste dans la pose de l'animation pendant la course.   balaie : le corps balaie de gauche à droite pendant le coup.
//   tremble : elle vibre en se préparant.   yeux : éclat des yeux à ce moment-là.   tient : secondes avant de relâcher la pose du coup.

const MORD = { clip: 'attaque', yeux: 1.7 };

export const ESPECES = {
  // ───────── Chênebrume ─────────
  renard: {
    clair: 2.4, rayon: 0.6, hauteur: 0.86, poids: 0, pente: 1, cou: ['Neck1', 'Neck2', 'Neck3'], tete: 'Head', buste: 'Torso2', trait: 0.010,
    pas: { marche: [0.87, 1], course: [2.9, 1] }, trot: [1.5, 3],
    gestes: {
      morsure: { ...MORD, arme: { corps: [-0.12, -0.05, 0.1, 0, 0.05, 0] }, coup: { corps: [0.32, 0.02, -0.04, 0, 0, 0] } },
    },
  },
  cerf: {
    clair: 2, rayon: 0.95, hauteur: 1.75, poids: 0.35, pente: 1, cou: ['Neck1', 'Neck2', 'Neck3'], tete: 'Head', buste: 'Torso2', trait: 0.014,
    pas: { marche: [1.19, 1], course: [5.28, 1] }, trot: [1.9, 3.8],
    gestes: {
      morsure: { ...MORD, coup: { corps: [0.35, 0, 0.05, 0, 0, 0] } },
      // la tête au ras du sol, le poids sur l'arrière-train : il va charger
      ruade: { clip: 'attaque', repere: [0.3, 0.34], garde: true, arme: { corps: [-0.34, -0.05, 0.05, 0, 0, 0] }, course: { corps: [0.1, -0.05, 0.06, 0, 0, 0] }, tremble: 0.012, yeux: 2.4 },
    },
  },
  // ───────── Tristelande ─────────
  grenouille: {
    clair: 5.5, rayon: 0.95, hauteur: 0.8, poids: 0.15, pente: 1, cou: ['Neck'], tete: 'Head', buste: 'Shoulders', trait: 0.012, saute: 0.7,
    gestes: {
      morsure: { ...MORD, coup: { corps: [0.22, 0, 0, 0, 0, 0] } },
      // elle se tasse et gonfle, puis se détend
      saut: { clip: 'bond', arme: { corps: [-0.12, -0.04, -0.12, 0, 0.26, 0], Head: [-0.25, 0, 0] }, coup: { corps: [0, 0, 0.05, 0, 0.3, 0] }, tremble: 0.014, yeux: 2.2, tient: 0.3 },
    },
  },
  chauve_souris: {
    clair: 5.5, rayon: 0.75, hauteur: 0.95, poids: 0, pente: 0, vol: true, cou: ['Neck'], tete: 'Head', buste: 'Body', trait: 0.010, battement: 1.35,
    gestes: {
      morsure: { ...MORD, arme: { corps: [-0.25, 0.22, -0.35, 0, 0, 0] }, coup: { corps: [0.4, -0.25, 0.35, 0, 0, 0] } },
      // elle se cabre, ailes ouvertes, puis crache
      cri: { arme: { corps: [-0.2, 0.3, -0.75, 0, 0, 0], Head: [-0.3, 0, 0], ShoulderL: [0, -0.35, 0.35], ShoulderR: [0, 0.35, -0.35] }, coup: { corps: [0.25, -0.05, 0.35, 0, 0, 0], Head: [-0.35, 0, 0], ShoulderL: [0, 0.4, 0], ShoulderR: [0, -0.4, 0] }, tremble: 0.03, yeux: 2.6, tient: 0.45 },
    },
  },
  champignon: {
    clair: 4, rayon: 0.75, hauteur: 1.2, poids: 0.3, pente: 0.4, cou: [], tete: 'Head2', buste: 'Head', trait: 0.012, dandine: 0.13,
    pas: { marche: [1.5, 1] },
    gestes: {
      morsure: { ...MORD, arme: { corps: [-0.12, 0, -0.18, 0, 0.1, 0] }, coup: { corps: [0.28, 0, 0.22, 0, 0, 0] } },
      // elle s'aplatit, enfle, puis se vide d'un coup vers le haut
      spores: { arme: { corps: [0, 0, 0, 0, 0.34, 0] }, coup: { corps: [0, 0.12, 0, 0, -0.3, 0] }, tremble: 0.022, yeux: 2.2, tient: 0.35 },
    },
  },
  noye: {
    clair: 2, rayon: 0.6, hauteur: 1.7, poids: 0.25, pente: 0.25, cou: ['Neck'], tete: 'Head', buste: 'Torso', trait: 0.012, voute: 0.24, tangue: 0.09,
    pas: { marche: [1.75, 0.62] },
    gestes: {
      morsure: { ...MORD },
      // les deux bras grands ouverts, le buste en arrière, puis il se referme sur toi
      etreinte: { clip: 'attaque', arme: { corps: [-0.12, 0, -0.16, 0, 0, 0], Torso: [-0.2, 0, 0], LUpperLeg001: [0.25, 0, 0.95], RUpperLeg001: [0.25, 0, -0.95], Head: [-0.25, 0, 0] }, coup: { corps: [0.45, 0, 0.1, 0, 0, 0] }, tremble: 0.012, yeux: 2.4, tient: 0.5 },
    },
  },
  spectre: {
    clair: 1.5, rayon: 0.75, hauteur: 1.9, poids: 0.1, pente: 0, vol: true, cou: ['Neck'], tete: 'Head', buste: 'Torso', trait: 0.008, rim: 0.75, rimColor: 0x5f9cd0,
    gestes: {
      tir: { clip: 'attaque', yeux: 1.9, arme: { corps: [-0.1, 0.05, -0.12, 0, 0, 0] }, coup: { corps: [0.15, 0, 0.12, 0, 0, 0] } },
      // il se gonfle et se renverse en arrière, puis souffle tout droit
      souffle_noir: { clip: 'sort', arme: { corps: [-0.35, 0.28, -0.42, 0, -0.16, 0], UpperArmL: [-0.5, 0, 0.8], UpperArmR: [-0.5, 0, -0.8] }, coup: { corps: [0.3, -0.12, 0.42, 0, 0.1, 0], UpperArmL: [0.5, 0, 0.5], UpperArmR: [0.5, 0, -0.5] }, tremble: 0.02, yeux: 2.8, tient: 0.5 },
    },
  },
  roi_vesse: {
    clair: 3, rayon: 1.7, hauteur: 3.3, poids: 0.85, pente: 0.12, cou: ['Neck'], tete: 'Head', buste: 'Torso', trait: 0.018, dandine: 0.05, lourd: true,
    pas: { marche: [1.9, 1], course: [5.41, 1] }, trot: [3.6, 6],
    gestes: {
      morsure: { ...MORD, coup: { corps: [0.3, 0, 0.05, 0, 0, 0] } },
      // les bras au ciel : le marais répond
      champ: { clip: 'appel', arme: { corps: [0, 0.05, -0.12, 0, -0.05, 0], UpperArmL: [-1.7, 0, 0.35], UpperArmR: [-1.7, 0, -0.35], Head: [-0.2, 0, 0] }, coup: { corps: [0.1, 0, 0.14, 0, 0.07, 0], UpperArmL: [-0.3, 0, 0.2], UpperArmR: [-0.3, 0, -0.2] }, tremble: 0.012, yeux: 2.2, tient: 0.5 },
      // il se dresse, massue levée à deux mains, puis tout s'abat autour de lui
      ecrasement: { clip: 'sort', repere: [0, 0.16], arme: { corps: [0, 0.18, -0.2, 0, -0.1, 0], UpperArmL: [-2.3, 0, -0.25], UpperArmR: [-2.3, 0, 0.25], LowerArmL: [-0.3, 0, 0], LowerArmR: [-0.3, 0, 0] }, coup: { corps: [0.25, 0, 0.24, 0, 0.12, 0], UpperArmL: [-0.35, 0, 0.2], UpperArmR: [-0.35, 0, -0.2] }, tremble: 0.02, yeux: 2.6, tient: 0.7 },
      // il rentre la tête, le chapeau se tend, puis crache ses graines
      graines: { clip: 'attaque2', arme: { corps: [-0.3, -0.06, -0.26, 0, 0.06, 0], Head: [-0.25, 0, 0] }, coup: { corps: [0.35, 0, 0.3, 0, 0, 0], Head: [0.2, 0, 0] }, tremble: 0.016, yeux: 2.2, tient: 0.4 },
      eclosion: { clip: 'appel', arme: { corps: [0, -0.05, 0.12, 0, 0.12, 0], UpperArmL: [-0.8, 0, 0.9], UpperArmR: [-0.8, 0, -0.9] }, coup: { corps: [0, 0.1, -0.2, 0, -0.08, 0], UpperArmL: [-2.4, 0, 0.5], UpperArmR: [-2.4, 0, -0.5], Head: [-0.35, 0, 0] }, tremble: 0.03, yeux: 3, tient: 0.8 },
      grand_champ: { comme: 'champ' },
    },
  },
  // ───────── Givrelune ─────────
  yeti: {
    rayon: 1.25, hauteur: 2.45, poids: 0.6, pente: 0.2, cou: ['Neck'], tete: 'Head', buste: 'Torso', trait: 0.016, lourd: true, alterne: true,
    pas: { marche: [2.13, 1], course: [6.06, 0.9] }, trot: [2.3, 3.8],
    gestes: {
      morsure: { ...MORD, coup: { corps: [0.25, 0, 0.05, 0, 0, 0] } },
      // les deux poings au-dessus de la tête, puis au sol
      frappe_sol: { clip: 'sort', repere: [0, 0.15], arme: { corps: [-0.1, 0.12, -0.24, 0, -0.07, 0], UpperArmL: [-2.35, 0, -0.3], UpperArmR: [-2.35, 0, 0.3], LowerArmL: [-0.35, 0, -0.25], LowerArmR: [-0.35, 0, 0.25], Head: [-0.3, 0, 0] }, coup: { corps: [0.25, -0.05, 0.42, 0, 0.1, 0], UpperArmL: [-0.55, 0, -0.35], UpperArmR: [-0.55, 0, 0.35], Head: [-0.3, 0, 0] }, tremble: 0.02, yeux: 2.6, tient: 0.8 },
      boule_neige: { clip: 'attaque', arme: { corps: [-0.2, 0, -0.2, 0, 0, 0.35] }, coup: { corps: [0.25, 0, 0.18, 0, 0, -0.2] }, tremble: 0.01, yeux: 2, tient: 0.35 },
    },
  },
  squelette_guerrier: {
    rayon: 0.75, hauteur: 1.95, poids: 0.3, pente: 0.2, cou: ['Neck'], tete: 'Head', buste: 'Torso', trait: 0.012,
    pas: { marche: [2.05, 1], course: [4.9, 0.68] }, trot: [1.8, 3.4],
    gestes: {
      morsure: { ...MORD, coup: { corps: [0.18, 0, 0.05, 0, 0, 0] } },
      // la grande épée au-dessus de la tête, le corps enroulé ; puis il tournoie bras tendu
      moulinet: { clip: 'attaque', arme: { corps: [0, -0.06, 0.08, 0, 0.05, -0.85], UpperArmL: [-0.7, 0, 0.5] }, canal: { corps: [0, -0.08, 0.14, 0, 0.03, 0], UpperArmL: [0, 0, 1.1], LowerArmL: [0, 2.4, -0.95], UpperArmR: [0, 0, -0.9] }, tremble: 0.01, yeux: 2.6 },
    },
  },
  crane_errant: {
    clair: 1.6, rayon: 0.7, hauteur: 1.5, poids: 0, pente: 0, vol: true, cou: ['Neck'], tete: 'Head', buste: 'Torso', trait: 0.010, rim: 0.45, rimColor: 0x9fd4ee,
    gestes: {
      tir: { clip: 'attaque', yeux: 1.9, arme: { corps: [-0.12, 0.05, -0.2, 0, 0, 0] }, coup: { corps: [0.2, 0, 0.2, 0, 0, 0] } },
      // il se renverse, ses trois feux s'emballent, puis partent
      trois_cranes: { clip: 'sort', arme: { corps: [-0.3, 0.2, -0.45, 0, 0, 0], UpperArmL: [-0.6, 0, 0.7], UpperArmR: [-0.6, 0, -0.7] }, coup: { corps: [0.35, -0.05, 0.35, 0, 0, 0] }, tremble: 0.02, yeux: 2.8, tient: 0.45 },
    },
  },
  vouivre: {
    rayon: 1.9, hauteur: 3.5, poids: 0.8, pente: 0, vol: true, plane: 0.28, flotte: 0.35, cou: ['Neck', 'Head'], tete: 'Face', buste: 'Body', trait: 0.018, lourd: true, battement: 0.95,
    gestes: {
      morsure: { ...MORD, arme: { corps: [-0.35, 0.1, -0.1, 0, 0, 0] }, coup: { corps: [0.7, -0.1, 0.12, 0, 0, 0], Nose: [0.25, 0, 0] } },
      // elle se cabre, ramène le cou en arrière, la gorge s'éclaire ; puis la gueule s'ouvre
      souffle: { arme: { corps: [-0.7, 0.45, -0.34, 0, 0, 0], Neck: [-0.35, 0, 0], Head: [-0.3, 0, 0], Face: [0.75, 0, 0], ShoulderL: [0, -0.25, 0.4], ShoulderR: [0, 0.25, -0.4] }, coup: { corps: [0.5, -0.1, 0.06, 0, 0, 0], Neck: [0.42, 0, 0], Head: [0.12, 0, 0], Face: [-0.42, 0, 0], Nose: [0.7, 0, 0], ShoulderL: [0, 0.2, -0.1], ShoulderR: [0, -0.2, 0.1] }, tremble: 0.015, yeux: 3.2, tient: 0.8 },
      grand_souffle: { comme: 'souffle', balaie: 0.45, tient: 0.45 },
      // tout le corps s'enroule d'un côté, la queue suit, puis fouette
      queue: { arme: { corps: [0.2, 0.15, 0.12, 0.12, 0, 0.75], Tail1: [-0.15, 0.3, 0], Tail2: [0, 0.35, 0], Tail3: [0, 0.35, 0], Tail4: [0, 0.3, 0], Neck: [0, 0.35, 0] }, coup: { corps: [0, 0, 0, -0.15, 0, -1.05], Tail1: [0.1, -0.4, 0], Tail2: [0.05, -0.45, 0], Tail3: [0, -0.45, 0], Tail4: [0, -0.35, 0], Neck: [0, -0.4, 0] }, tremble: 0, yeux: 2.2, tient: 0.35 },
      // elle se ramasse et monte hors de portée, puis tombe ailes repliées
      plongeon: { arme: { corps: [0, -0.3, 0.12, 0, 0, 0], ShoulderL: [0, 0, 0.45], ShoulderR: [0, 0, -0.45], Neck: [0.2, 0, 0] }, coup: { corps: [0, -0.15, 0.1, 0, 0, 0], ShoulderL: [0, 0.35, 0.3], ShoulderR: [0, -0.35, -0.3], Neck: [0.25, 0, 0] }, tremble: 0.02, yeux: 2.8, tient: 0.5 },
    },
  },
};

// le cerf de givre a le corps et les gestes du cerf
ESPECES.cerf_givre = { ...ESPECES.cerf, clair: 1, trait: 0.013 };

/** Les loups sont dessinés par src/render/wolf.js. pelage : voir PELAGES là-bas (null : celui que porte le monstre). */
export const LOUPS = {
  loup: { pelage: null, rayon: 0.8, hauteur: 1.05 },
  loup_blanc: { pelage: 3, rayon: 0.8, hauteur: 1.05 },
  croc_gris: { pelage: 4, rayon: 0.85, hauteur: 1.2 },
};

/** Les humains sont dessinés ailleurs ; ici, seulement de quoi les toucher du doigt. */
const HUMAIN = { rayon: 0.5, hauteur: 1.8 };

/** Place d'un monstre à l'écran, pour une taille de 1. Marche aussi pour les humains et pour une espèce inconnue. */
export const gabarit = (espece) => ESPECES[espece] || LOUPS[espece] || (espece ? HUMAIN : LOUPS.loup);

/** Sorts et talents qui gèlent : la bête prise se couvre de givre. */
export const GIVRE = new Set(['eclat_givre', 'onde_froide', 'tombeau_glace', 'cuirasse_de_glace']);
