// Les trois zones du monde, dessinées à la main. Aucune règle ici : que des lieux, des nombres et des positions.
// Repère vu du dessus : x va vers la droite, z vers le bas. Le nord est donc vers les z négatifs. Tout est en mètres.
// Angles : yaw 0 regarde vers +z (le sud), π/2 vers +x (l'est). `map.js` transforme une zone en carte jouable.

const N = Math.PI, E = Math.PI / 2, S = 0, O = -Math.PI / 2;   // regarder vers le nord, l'est, le sud, l'ouest

/** Un accessoire : son genre, sa place, vers où il regarde, sa taille. */
const pose = (type, x, z, rot = 0, s = 1) => ({ type, x, z, rot, s });
/** Des accessoires en arc de cercle, tournés vers l'extérieur (palissades, pierres levées, murs…). `de` et `a` en radians. */
const arc = (type, cx, cz, r, de, a, n, s = 1) => Array.from({ length: n }, (_, i) => {
  const t = n > 1 ? de + (a - de) * i / (n - 1) : (de + a) / 2;
  return pose(type, cx + Math.sin(t) * r, cz + Math.cos(t) * r, t, s);
});
/** Des accessoires alignés d'un point à un autre (un ponton, un mur, une rangée de tombes). */
const ligne = (type, x0, z0, x1, z1, n, rot, s = 1) => Array.from({ length: n }, (_, i) => {
  const t = n > 1 ? i / (n - 1) : 0.5;
  return pose(type, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, rot, s);
});

/**
 * Place occupée par un accessoire de taille 1. L'image s'appuie dessus pour dessiner à la bonne dimension.
 * `l` : largeur (de gauche à droite), `p` : profondeur, `h` : hauteur. `ronds` : ce qui arrête le joueur, [dx, dz, rayon].
 * Une palissade ou un mur s'étend de gauche à droite. Un pont s'étend vers l'avant : on marche dessus.
 */
export const ACCESSOIRES = {
  tente: { l: 2.6, p: 3, h: 2, ronds: [[0, -0.7, 1.1], [0, 0.5, 1.1]] },
  feu_camp: { l: 1.2, p: 1.2, h: 0.6, ronds: [[0, 0, 0.6]] },
  palissade: { l: 2.6, p: 0.4, h: 2.1, ronds: [[-0.95, 0, 0.35], [-0.3, 0, 0.35], [0.3, 0, 0.35], [0.95, 0, 0.35]] },
  tonneau: { l: 0.8, p: 0.8, h: 1, ronds: [[0, 0, 0.42]] },
  caisse: { l: 0.9, p: 0.9, h: 0.8, ronds: [[0, 0, 0.5]] },
  charrette: { l: 1.6, p: 2.8, h: 1.3, ronds: [[0, -0.7, 0.8], [0, 0.6, 0.8]] },
  banniere: { l: 0.9, p: 0.2, h: 3.2, ronds: [[0, 0, 0.14]] },
  pierre_levee: { l: 1.1, p: 0.6, h: 2.6, ronds: [[0, 0, 0.55]] },
  colonne: { l: 1, p: 1, h: 4, ronds: [[0, 0, 0.5]] },
  colonne_brisee: { l: 1, p: 1, h: 1.7, ronds: [[0, 0, 0.5]] },
  mur_ruine: { l: 3.4, p: 0.7, h: 2.4, ronds: [[-1.35, 0, 0.42], [-0.68, 0, 0.42], [0, 0, 0.42], [0.68, 0, 0.42], [1.35, 0, 0.42]] },
  arche: { l: 4.8, p: 0.9, h: 4.4, ronds: [[-2, 0, 0.5], [2, 0, 0.5]] },
  pont_bois: { l: 2.4, p: 4, h: 0.25, ronds: [] },
  barque: { l: 1.2, p: 3, h: 0.7, ronds: [[0, -0.8, 0.6], [0, 0, 0.65], [0, 0.8, 0.6]] },
  hutte: { l: 4, p: 4, h: 3.6, ronds: [[-0.9, -0.9, 1.1], [0.9, -0.9, 1.1], [-0.9, 0.9, 1.1], [0.9, 0.9, 1.1]] },
  veilleuse: { l: 5, p: 5, h: 13, ronds: [[-1, -1, 1.25], [1, -1, 1.25], [-1, 1, 1.25], [1, 1, 1.25]] },
  panneau: { l: 1.5, p: 0.2, h: 1.8, ronds: [[0, 0, 0.3]] },
  tombe: { l: 0.7, p: 0.3, h: 0.95, ronds: [[0, 0, 0.36]] },
  statue: { l: 1.1, p: 1.1, h: 3, ronds: [[0, 0, 0.6]] },
  cristal: { l: 1.1, p: 1.1, h: 1.8, ronds: [[0, 0, 0.5]] },
  champignon_geant: { l: 2.2, p: 2.2, h: 2.6, ronds: [[0, 0, 0.42]] },
  tronc_mort: { l: 3.4, p: 0.8, h: 0.7, ronds: [[-1.35, 0, 0.36], [-0.68, 0, 0.36], [0, 0, 0.36], [0.68, 0, 0.36], [1.35, 0, 0.36]] },
  os: { l: 1, p: 1, h: 0.4, ronds: [] },
  cage: { l: 1.2, p: 1.2, h: 1.7, ronds: [[0, 0, 0.62]] },
  cage_ouverte: { l: 1.2, p: 1.2, h: 1.7, ronds: [[0, 0, 0.62]] },                             // la même, porte ouverte : on n'y entre pas, donc on n'y reste pas coincé (la porte rabattue n'arrête rien : elle coinçait au moins un loup sur dix)
  puits: { l: 1.8, p: 1.8, h: 2.2, ronds: [[0, 0, 0.95]] },
  etal: { l: 2.4, p: 1.1, h: 2.2, ronds: [[-0.75, 0, 0.55], [0, 0, 0.55], [0.75, 0, 0.55]] },
  lanterne: { l: 0.4, p: 0.4, h: 2.3, ronds: [[0, 0, 0.16]] },
  // ce que le camp gagne en grandissant (voir `evolutions`)
  tas_buches: { l: 1.6, p: 0.9, h: 0.75, ronds: [[-0.4, 0, 0.45], [0.4, 0, 0.45]] },
  tas_peaux: { l: 1.3, p: 1, h: 0.5, ronds: [[0, 0, 0.55]] },
  sechoir: { l: 2.2, p: 0.5, h: 1.8, ronds: [[-0.95, 0, 0.22], [0, 0, 0.22], [0.95, 0, 0.22]] },
  marmite: { l: 1.3, p: 1.3, h: 1.6, ronds: [] },                                             // posée au-dessus d'un feu de camp
  chevalet: { l: 1.8, p: 0.8, h: 1, ronds: [[-0.55, 0, 0.42], [0.55, 0, 0.42]] },
  tas_rondins: { l: 3, p: 1.5, h: 1.2, ronds: [[-0.95, 0, 0.72], [0, 0, 0.75], [0.95, 0, 0.72]] },
  forge: { l: 2.8, p: 2.2, h: 2.6, ronds: [[-0.8, -0.35, 0.8], [0.6, -0.35, 0.8]] },            // le foyer au fond, l'enclume devant
  mannequin: { l: 1, p: 0.4, h: 1.8, ronds: [[0, 0, 0.32]] },
  ratelier: { l: 1.8, p: 0.5, h: 1.4, ronds: [[-0.6, 0, 0.3], [0, 0, 0.3], [0.6, 0, 0.3]] },
  tour_guet: { l: 2.8, p: 2.8, h: 8, ronds: [[-1.05, -1.05, 0.32], [1.05, -1.05, 0.32], [-1.05, 1.05, 0.32], [1.05, 1.05, 0.32], [0, 0, 0.6]] },
  rempart: { l: 3.3, p: 0.9, h: 3.3, ronds: [[-1.3, 0, 0.5], [-0.65, 0, 0.5], [0, 0, 0.5], [0.65, 0, 0.5], [1.3, 0, 0.5]] },                    // en chêne
  rempart_pierre: { l: 3.3, p: 0.9, h: 3.3, ronds: [[-1.3, 0, 0.5], [-0.65, 0, 0.5], [0, 0, 0.5], [0.65, 0, 0.5], [1.3, 0, 0.5]] },             // en pierre
  // on passe entre les montants (3,3 m). Les battants sont rabattus presque à plat contre le mur (render/decor/ouvrages.js, même angle) : plus en travers, ils coinçaient les monstres qui tournent autour de la porte avec nous
  porte_rempart: { l: 5, p: 1, h: 4.4, ronds: [[-2.15, 0, 0.5], [2.15, 0, 0.5], ...[1, -1].flatMap((g) => [0.5, 1, 1.4].map((t) => [g * (1.86 + Math.sin(1.42) * t), 0.42 + Math.cos(1.42) * t, 0.12]))] },
  piquet: { l: 1.6, p: 0.3, h: 0.7, ronds: [] },                                               // deux piquets et une corde : « ici, on va bâtir »
  chandelles: { l: 0.7, p: 0.7, h: 0.75, ronds: [[0, 0, 0.35]] },
  chapelet: { l: 1.2, p: 0.3, h: 1.9, ronds: [[-0.5, 0, 0.12], [0.5, 0, 0.12]] },              // des saucisses qui sèchent
  gamelle: { l: 0.4, p: 0.4, h: 0.15, ronds: [] },
  billot: { l: 0.55, p: 0.55, h: 0.45, ronds: [] },                                             // le siège de quelqu'un d'assis : il est posé là où sont ses pieds
  insignes: { l: 1.5, p: 0.7, h: 1.7, ronds: [[-0.4, 0, 0.25], [0.4, 0, 0.25]] },              // une planche sur deux pieds, et six insignes cloués dessus
  bouteilles: { l: 1.4, p: 0.5, h: 1.6, ronds: [[-0.4, 0, 0.3], [0.4, 0, 0.3]] },              // une étagère de bouteilles qui luisent
  relais: { l: 0.5, p: 0.5, h: 1.3, ronds: [[0, 0, 0.2]] },                                    // un vieux poteau de relais, sans lanterne
  cloche: { l: 1.2, p: 0.6, h: 1.8, ronds: [[-0.45, 0, 0.16], [0.45, 0, 0.16]] },
  coffre: { l: 1, p: 0.65, h: 0.7, ronds: [[0, 0, 0.5]] },
  coffre_rare: { l: 1.2, p: 0.8, h: 0.85, ronds: [] },
};

/**
 * Une zone. En plus de ce que dit docs/MONDE.md :
 *  - `coulees` : passages étroits entre les arbres, qu'aucun sentier ne montre (les raccourcis des curieux) ;
 *  - `points` : ce qu'on peut toucher pour une quête (une borne, une cloche…) ; `accueil` dit s'ils servent toujours ;
 *  - `iles` : terre ferme au milieu des eaux ; `relief` : bosses, plateaux ; `falaises` : barrières de rochers ;
 *  - `pnj` : `des` et `jusqua` (des conditions, le plus souvent une quête rendue) disent quand le personnage est là ;
 *  - `groupe` dans les meutes : plusieurs espèces qui vivent ensemble et s'entraident ; `des`, `jusqua` : comme pour les personnages ;
 *    `revient` : avant ça, une bête vaincue le reste (sauf si une quête en manque) : au début, on ne se bat pas deux fois au même endroit.
 *
 * Ce qui change avec l'histoire (les règles sont dans camp.js, les conditions dans conditions.js) :
 *  - `clairiere` : rayon sans arbres autour du refuge, pour qu'il ait de la place où grandir ;
 *  - `territoires` : ce que la Blême laisse ouvert. `si` : quand ; `formes` : [x, z, r] un rond, [x0, z0, x1, z1, r] une bande ;
 *    `refus` : ce qui s'affiche quand on bute contre la brume de ce côté-là. Sans territoires, toute la zone est ouverte ;
 *  - `toutOuvert` : à partir de là, il n'y a plus de Blême du tout ;
 *  - `evolutions` : ce qui apparaît (`si`) et disparaît (`jusqua`) : `props`, des accessoires ; `allume`, des feux [x, z] ; `rayon`, la nouvelle
 *    taille du refuge ; `texte`, la phrase qui l'annonce ;
 *  - `relais` : les endroits où l'on peut planter une lanterne, puis poster quelqu'un ;
 *  - `traine` (personnages et évolutions) : quand ça doit partir, on ne le voit pas disparaître : ça attend qu'on soit loin.
 */
export const ZONES = {
  // ═════════════════════════ La forêt, niveaux 1 à 5 ═════════════════════════
  foret: {
    id: 'foret',
    nom: 'Forêt de Chênebrume',
    sousTitre: 'Là où la première lumière s’est éteinte',
    theme: 'foret',
    niveaux: [1, 5],
    rayon: 85, rayonDecor: 100,
    arbres: 740, arbresBordure: 270, ecartArbres: 2.9, rochers: 105, souches: 26,
    ondes: 1,                                 // force des petites bosses du sol
    depart: { x: 0, z: 0, yaw: S, r: 9 },
    refuge: { nom: 'La Clairière du Guet', x: 0, z: 0, r: 12.5 },
    clairiere: 22.5,                          // un peu plus que le rempart (19,4 m) : un arbre collé à une porte y coince les bêtes
    tableau: { id: 'tableau_foret', x: 0.8, z: -6, yaw: S, si: { un: ['grade:1', 'contrat'] } },     // un contrat d'avant le camp se rend ici, grade ou pas
    feuxMorts: [[-5, 4.6]],                   // le feu du camp : froid, tant qu'on n'a pas ramassé de bois
    pnj: [
      { id: 'tancrede', x: -2.6, z: 6.4, yaw: N - 0.4 },
      { id: 'brune', x: -6.6, z: -3.6, yaw: E - 0.3 },
      // ceux qui rejoignent le camp : d'abord là où on les trouve, puis chez nous
      { id: 'perrine', x: 17.4, z: 44.4, yaw: O - 0.3, des: { un: ['f2', 'f3+'] }, jusqua: 'f3', traine: true },
      { id: 'perrine', x: 6, z: 2.6, yaw: O - 0.2, des: 'f3' },
      { id: 'colin', x: 32.2, z: 0.4, yaw: O + 0.4, des: 'g1+', jusqua: 'g1:1', traine: true },
      { id: 'colin', x: 5.8, z: 7.5, yaw: N + 0.6, des: 'g1:1' },
      { id: 'mahaut', x: 59.2, z: 34.8, yaw: O - 0.4, des: 'g2+', jusqua: 'g2:1' },                       // dans sa cage…
      { id: 'mahaut', x: 57, z: 32.4, yaw: O - 0.4, des: 'g2:1', jusqua: 'g2:2', traine: true },          // …devant…
      { id: 'mahaut', x: -8.3, z: -0.5, yaw: O - 0.1, des: 'g2:2' },                                       // …et à sa forge, devant l'enclume
      { id: 'odon', x: -4.4, z: -45.6, yaw: S + 0.2, des: 'g3+', jusqua: 'g3:0', traine: true },
      { id: 'ysolde', x: -68.4, z: 24.4, yaw: E + 0.3, des: 'g3+', jusqua: 'g3:1', traine: true },
      { id: 'petit_luc', x: -20.5, z: 60.2, yaw: S + 0.3, des: 'g3+', jusqua: 'g3:2', traine: true },
      // (du bon côté de la palissade : derrière elle, ou derrière une tente, on ne les verrait pas du feu)
      { id: 'odon', x: -2, z: 9.9, yaw: N - 0.2, des: 'g3:0', jusqua: 'poste:odon' },
      { id: 'ysolde', x: -7.7, z: 8.2, yaw: E + 0.6, des: 'g3:1', jusqua: 'poste:ysolde' },
      { id: 'petit_luc', x: 2.4, z: 5.4, yaw: O - 0.1, des: 'g3:2', jusqua: 'poste:petit_luc' },
      // ceux qui dormaient, réveillés par la Veilleuse
      { id: 'berthe', x: 2.9, z: -7.6, yaw: S + 0.1, des: 'f9' },
      { id: 'anselme', x: -9.8, z: -9.9, yaw: E - 0.4, des: 'f9' },
    ],
    // La forêt s'ouvre morceau par morceau : chaque quête du camp repousse un peu la Blême. `par` : le coin d'où l'on y va (il s'ouvre avec : jamais d'île au milieu de la brume).
    // Les dernières formes de chacun, plus petites, bouchent les trous entre lui et ses voisins : jamais non plus de poche de brume au milieu de ce qui est ouvert.
    toutOuvert: 'f9',
    territoires: [
      { id: 'clairiere', nom: 'La Clairière du Guet', formes: [[0, 0, 24]] },
      {
        id: 'sous_bois', nom: 'Le sous-bois', par: 'clairiere', si: 'f2+', texte: 'La Blême recule au sud : le sous-bois est ouvert.',
        refus: 'La Blême noie le sentier du sud. Le camp a d’abord besoin de toi.',
        formes: [[2, 10, 4, 21, 10], [4, 21, 11, 32, 14], [5, 24, -3, 36, 11], [11, 32, 15, 45, 13], [4, 21, -15, 25, 10], [15, 43, 3, 50, 9], [14, 34, 29, 33, 9]],
      },
      {
        id: 'coupes', nom: 'Les Coupes', par: 'clairiere', si: { un: ['g1+', 'f4+', 'f6+'] }, texte: 'La Blême recule à l’est : on peut aller aux Coupes.',
        refus: 'La Blême noie le sentier de l’est. Personne n’y va pour l’instant.',
        formes: [[10, -1, 25, 5, 10], [25, 3, 34, -2, 13], [25, 5, 43, 12, 11]],
      },
      {
        id: 'reserve', nom: 'Le sentier de la réserve', par: 'clairiere', si: 'f4+', texte: 'La Blême recule au nord-est : le sentier de la réserve est ouvert.',
        refus: 'Au nord-est, la Blême est encore trop épaisse.',
        formes: [[8, -11, 18, -26, 11], [18, -26, 27, -38, 13], [27, -38, 38, -48, 14]],
      },
      {
        id: 'bivouac', nom: 'Le chemin du bivouac', par: 'coupes', si: { un: ['g2+', 'f5+'] }, texte: 'La Blême recule à l’est, au-delà des Coupes.',
        refus: 'Après les Coupes, la Blême est encore trop épaisse.',
        formes: [[42, 11, 51, 21, 10], [51, 21, 62, 29, 13]],
      },
      {
        id: 'butte', nom: 'La butte de la Veilleuse', par: 'clairiere', si: { un: ['f6+', 'g3+', 'f14+'] }, texte: 'La Blême recule au nord : on voit la tour.',
        refus: 'Au nord, la Blême coule encore de la tour.',
        formes: [[-5, -11, -14, -23, 11], [-14, -23, -11, -36, 13], [-11, -36, -8, -48, 13], [-8, -54, 16], [-8, -46, 18, -46, 9], [18, -46, 23, -61, 9], [-14, -23, -26, -32, 10], [-26, -32, -36, -46, 9], [5, -36, 1, -24, 5]],
      },
      {
        id: 'ouest', nom: 'Les bois de l’ouest', par: 'clairiere', si: { un: ['f6+', 'f7+', 'g3+'] }, texte: 'La Blême recule à l’ouest : les vieux sentiers réapparaissent.',
        refus: 'À l’ouest, la Blême est encore trop épaisse.',
        formes: [[-10, 4, -23, 10, 10], [-23, 10, -32, 23, 12], [-32, 23, -29, 37, 12], [-29, 37, -46, 36, 11], [-14, -23, -28, -19, 9], [-28, -19, -40, -8, 11], [-42, -2, -42, 10, 12], [-40, -8, -56, 4, 11], [-28, -1, -22, -10, 4]],
      },
      {
        id: 'cabane', nom: 'Le chemin de la cabane', par: 'ouest', si: { un: ['g3+', 'f11+', 'f14+', 'f16+', 'f9+'] }, texte: 'On peut aller jusqu’à la cabane de Tancrède.',
        refus: 'Vers la cabane, la Blême est encore trop épaisse.',
        formes: [[-56, 3, -65, 19, 11], [-70, 22, 14], [-65, 19, -62, 40, 12], [-62, 40, -48, 54, 14], [-48, 54, -38, 50, 11], [-38, 50, -29, 37, 11], [-51, 22, -45, 23, 6]],
      },
      {
        id: 'mare', nom: 'Le chemin de la mare', par: 'sous_bois', si: { un: ['g3+', 'f14+', 'f13+', 'f7+'] }, texte: 'La Blême recule loin au sud : le chemin de la mare est ouvert.',
        refus: 'Plus au sud, la Blême est encore trop épaisse.',
        formes: [[15, 43, 12, 57, 11], [12, 57, 5, 69, 12], [-13, 67, 18], [4, 69, 3, 82, 9], [5, 69, -5, 52, 10], [-5, 52, -29, 40, 10], [-15, 36, 4]],
      },
      {
        id: 'terrier', nom: 'Le coin de Quatre-Heures', par: 'sous_bois', si: { un: ['f10+', 'f11+'] }, texte: 'La Blême recule au sud-est : des traces de pattes y mènent.',
        refus: 'Au sud-est, la Blême est encore trop épaisse.',
        formes: [[29, 32, 41, 36, 13], [34, 24, 9], [25, 6, 33, 24, 8], [21, 18, 6]],
      },
      {
        id: 'six_doigts', nom: 'Le creux des brigands', par: 'reserve', si: 'f5+', texte: 'La Blême recule tout à l’est : on voit la fumée des brigands.',
        refus: 'Tout à l’est, la Blême est encore trop épaisse.',
        formes: [[27, -38, 42, -30, 11], [42, -30, 48, -12, 11], [48, -12, 51, 21, 11], [42, -30, 66, -22, 12], [68, -21, 17], [62, -1, 12], [72, -14, 76, 6, 9], [76, 6, 72, 24, 8], [63, 12, 66, 15, 4.5], [32, -20, 22, -11, 5]],
      },
      {
        id: 'taniere', nom: 'La tanière', par: 'ouest', si: 'f8+', texte: 'La Blême recule au nord-ouest, jusqu’à la tanière.',
        refus: 'Au nord-ouest, la Blême est encore trop épaisse.',
        formes: [[-40, -8, -53, -22, 11], [-53, -22, -65, -37, 12], [-67, -40, 17], [-70, -8, 13], [-60, -20, 11], [-66, -44, -50, -58, 8], [-50, -58, -30, -62, 9], [-30, -62, -12, -57, 8], [-27, -51, -23, -44, 4.5], [-48, -47, -46, -38, 6], [-46, -38, -38, -27, 6]],
      },
      {
        id: 'pierres', nom: 'Les Pierres sourdes', par: 'bivouac', si: 'f12+', texte: 'La Blême recule au sud-est, jusqu’aux Pierres sourdes.',
        refus: 'Vers les Pierres sourdes, la Blême est encore trop épaisse.',
        formes: [[51, 21, 53, 36, 10], [53, 36, 43, 46, 11], [50, 55, 14], [43, 46, 30, 61, 11], [30, 61, 5, 69, 10], [41, 36, 43, 46, 10], [9, 57, 4], [29, 44, 5], [20, 18, 37, 24, 6.5]],
      },
    ],
    meutes: [
      // Des bêtes seules ou par deux, à une dizaine de mètres des sentiers, chacune avec de la place autour d'elle : on peut les emmener.
      // Tout près : trois loups, un par peau. La quête rendue, ils sont partis, et le sentier du sud n'a plus que trois renards, qu'on ne croise qu'une fois (`revient`).
      // Une fois la palissade debout, il reste là-bas un loup et un renard : le premier contrat du Garde.
      { x: 19, z: 27, r: 5, n: 1, espece: 'loup', niveaux: [1, 1], jusqua: 'f2' },
      { x: -4, z: 35, r: 5, n: 1, espece: 'loup', niveaux: [1, 1], jusqua: 'f2' },
      { x: 24, z: 42.5, r: 5, n: 1, espece: 'loup', niveaux: [1, 1], des: [{ un: ['!f2', 'g1'] }, { un: ['!f3+', 'f3'] }] },          // absent tant que Perrine attend au bord de la route, à sept mètres de là
      { x: -16, z: 25, r: 5, n: 1, espece: 'renard', niveaux: [1, 1], des: { un: ['f2', 'f3+'] }, jusqua: 'f3', revient: 'f3' },
      { x: 2, z: 50.5, r: 5, n: 1, espece: 'renard', niveaux: [1, 1], des: { un: ['f2', 'f3+'] }, revient: 'g1' },
      { x: 31, z: 32.5, r: 4.6, n: 1, espece: 'renard', niveaux: [1, 2], des: { un: ['f2', 'f3+'] }, jusqua: 'f3', revient: 'f3' },
      { x: 37, z: -4.4, r: 5, n: 1, espece: 'cerf', niveaux: [2, 2], des: 'g1+', jusqua: 'g1:0' },          // celui qui tient Colin dans son arbre…
      { x: 37, z: -4.4, r: 5, n: 1, espece: 'cerf', niveaux: [3, 3], des: { un: ['f7+', 'g3'] } },          // …et un autre, plus tard, au même arbre (Colin en a fait une affiche)
      // à mi-chemin
      { x: 6, z: -31, r: 5, n: 1, espece: 'loup', niveaux: [2, 2] },
      { x: 32.5, z: -31, r: 4.6, n: 1, espece: 'brigand', niveaux: [2, 2], revient: 'f4' },
      { x: 36, z: -50, r: 5, n: 1, espece: 'brigand', niveaux: [2, 2], groupe: 'reserve', revient: 'f4' },
      { x: 42, z: -45, r: 4, n: 1, espece: 'brigand_archer', niveaux: [3, 3], groupe: 'reserve', revient: 'f4' },
      { x: 62, z: 28, r: 5, n: 1, espece: 'brigand', niveaux: [2, 3], groupe: 'bivouac', revient: 'g2' },          // les deux gardiens de la cage : une fois battus, ils laissent Mahaut parler
      { x: 55, z: 24, r: 4, n: 1, espece: 'brigand', niveaux: [2, 2], groupe: 'bivouac', jusqua: 'g2', revient: 'g2' },
      { x: -27, z: -32, r: 5, n: 1, espece: 'loup', niveaux: [2, 2] },
      { x: -42, z: 8, r: 6, n: 1, espece: 'loup', niveaux: [3, 3] },
      { x: -16, z: 38.5, r: 5, n: 1, espece: 'loup', niveaux: [2, 3] },
      { x: -45, z: 36, r: 5.5, n: 1, espece: 'cerf', niveaux: [3, 3] },
      // au bout des sentiers
      { x: -4, z: 60, r: 5, n: 1, espece: 'cerf', niveaux: [4, 4] },
      { x: -47, z: 61, r: 6, n: 1, espece: 'cerf', niveaux: [4, 5] },
      { x: 62, z: -1, r: 5, n: 1, espece: 'brigand', niveaux: [3, 3] },
      { x: 69, z: -21, r: 5, n: 1, espece: 'chef_brigand', niveaux: [4, 4], rang: 'elite' },
      { x: 50, z: 55, r: 6.5, n: 1, espece: 'loup', niveaux: [5, 5], rang: 'elite', nom: 'La Borgne' },
      { x: -71, z: -5, r: 6, n: 1, espece: 'loup', niveaux: [4, 4] },
      { x: -66, z: -39, r: 7, n: 1, espece: 'croc_gris', niveaux: [5, 5], rang: 'chef' },
      // la première bête qui porte un nom, à mi-chemin de rien
      { x: 40, z: 35, r: 5.5, n: 1, espece: 'renard', niveaux: [3, 3], rang: 'elite', nom: 'Quatre-Heures' },
    ],
    largeurSentier: 1.5,
    sentiers: [
      // le cœur de la forêt : le refuge et ses cinq départs
      [[0, 0], [1, 9], [4, 21], [11, 32], [15, 43], [12, 57], [5, 69], [3, 81]],
      [[0, 0], [-11, 4], [-23, 10], [-32, 23], [-29, 37], [-38, 50]],
      [[0, 0], [12, -1], [25, 5], [42, 11], [51, 21]],
      [[0, 0], [-5, -12], [-14, -23], [-28, -19], [-40, -8], [-53, -22], [-65, -37]],
      [[0, 0], [9, -12], [18, -26], [27, -38], [36, -46]],
      // le grand tour
      [[-14, -23], [-11, -36], [-8, -46]],
      [[-8, -46], [6, -50], [18, -46], [27, -38], [42, -30], [48, -12], [51, 4], [51, 21]],      // elle passe à l'écart du camp…
        [[42, -30], [54, -25], [66, -22]],                                                       // …où mène ce bout de chemin
      [[51, 21], [53, 36], [43, 46], [30, 61], [5, 69], [-5, 52], [-20, 48], [-29, 37]],
      [[-40, -8], [-56, 3], [-65, 19], [-62, 40], [-53, 49], [-38, 50]],
    ],
    coulees: [
      [[-66, -44], [-52, -58], [-30, -62], [-12, -57]],      // de la tanière à la tour, par le nord
      [[30, 12], [30, 28], [20, 40]],                        // des renards aux loups, sans faire le tour
      [[-66, 24], [-74, 8], [-72, -12], [-58, -24]],         // derrière la cabane
      [[72, -14], [77, 6], [72, 24]],
    ],
    eaux: [{ x: -17, z: 71, r: 7 }, { x: -24, z: 66, r: 4.5 }, { x: -9.5, z: 74, r: 4 }],
    iles: [],
    relief: {
      bosses: [
        { x: -8, z: -54, r: 21, h: 4.2 },                    // la butte de la Veilleuse, qu'on voit de partout
        { x: -74, z: -47, r: 17, h: 3.6 },                   // la tanière s'ouvre au pied d'une hauteur
        { x: 68, z: -22, r: 17, h: -1.6 },                   // les brigands se cachent dans un creux
        { x: 50, z: 56, r: 13, h: 1.5 },
        { x: 38, z: 34, r: 12, h: 1.3 },
        { x: -78, z: 22, r: 14, h: 1.8 },
      ],
    },
    lieux: [
      { id: 'tour_chenebrume', nom: 'La Veilleuse de Chênebrume', x: -8, z: -50, r: 11, genre: 'veilleuse' },
      { id: 'coupes', nom: 'Les Coupes', x: 32, z: -1, r: 8, genre: 'bois' },
      { id: 'reserve', nom: 'La réserve d’huile', x: 37, z: -48, r: 9, genre: 'ruine' },
      { id: 'bivouac', nom: 'Le bivouac de l’est', x: 62, z: 28, r: 8, genre: 'camp' },
      { id: 'camp_six_doigts', nom: 'Le camp de Six-Doigts', x: 67, z: -21, r: 11, genre: 'camp' },
      { id: 'taniere', nom: 'La tanière de Croc-Gris', x: -67, z: -40, r: 10, genre: 'taniere' },
      { id: 'cabane', nom: 'La cabane de Tancrède', x: -68, z: 22, r: 9, genre: 'cabane' },
      { id: 'pierres_sourdes', nom: 'Les Pierres sourdes', x: 50, z: 55, r: 9, genre: 'cercle' },
      { id: 'mare', nom: 'La Mare aux Lunes', x: -14, z: 65, r: 10, genre: 'eau' },
    ],
    passages: [
      { vers: 'marais', x: 3, z: 81, yaw: S, r: 3.5, niveau: 5, nom: 'Marais de Tristelande', veilleuse: 'foret' },
    ],
    veilleuse: { x: -8, z: -53, nom: 'La Veilleuse de Chênebrume' },
    points: [
      { id: 'tonneaux_vides', nom: 'Tonneaux éventrés', action: 'Examiner', x: 39.4, z: -49.6 },
      { id: 'borne_nord', nom: 'Borne moussue', action: 'Lire à voix haute', x: -13.8, z: -37.5 },
      { id: 'borne_est', nom: 'Borne fendue', action: 'Lire à voix haute', x: 43, z: 13.8 },
      { id: 'borne_ouest', nom: 'Borne au ruban', action: 'Lire à voix haute', x: -55.6, z: 5.6 },
      { id: 'terrier', nom: 'Un tronc creux', action: 'Examiner', x: 42.4, z: 38.6 },
      { id: 'empreintes', nom: 'Des empreintes', action: 'Examiner', x: 36.4, z: 60.6 },
      { id: 'registre', nom: 'Le registre des gardiens', action: 'Lire', x: -12.6, z: -50 },
      { id: 'cages', nom: 'Une cage ouverte', action: 'Examiner', x: 63.4, z: -25.8 },
      { id: 'porte_tour', nom: 'La porte de la tour', action: 'Examiner', x: -8, z: -49.3 },
      { id: 'tombe_chien', nom: 'Une toute petite tombe', action: 'Lire', x: -59.2, z: 33.2 },
      { id: 'cage_forge', nom: 'Une cage fermée', action: 'Ouvrir', x: 58.4, z: 33.6 },
      // la palissade, un côté après l'autre
      { id: 'pieu_1', nom: 'La palissade, au sud-est', action: 'Planter', x: 9.7, z: 7.9 },
      { id: 'pieu_2', nom: 'La palissade, au sud-ouest', action: 'Planter', x: -6.8, z: 10.5 },
      { id: 'pieu_3', nom: 'La palissade, à l’ouest', action: 'Planter', x: -11.5, z: -5.1 },
      { id: 'pieu_4', nom: 'La palissade, au nord', action: 'Planter', x: 0.4, z: -12.5 },
      { id: 'pieu_5', nom: 'La palissade, à l’est', action: 'Planter', x: 11, z: -6 },
      { id: 'chantier_tour', nom: 'La tour de guet', action: 'Bâtir', x: 1.6, z: -13.6 },
      // les remparts, plus loin
      { id: 'mur_1', nom: 'Le rempart du sud-est', action: 'Bâtir', x: 13, z: 11.6 },
      { id: 'mur_2', nom: 'Le rempart du sud-ouest', action: 'Bâtir', x: -1.4, z: 17.4 },
      { id: 'mur_3', nom: 'Le rempart de l’ouest', action: 'Bâtir', x: -16.6, z: -5.4 },
      { id: 'mur_4', nom: 'Le rempart du nord', action: 'Bâtir', x: 6, z: -16.4 },
      { id: 'mur_5', nom: 'Le rempart de l’est', action: 'Bâtir', x: 15.9, z: -7.2 },
    ],
    // De vieux poteaux au bord des sentiers : on y plante une lanterne, puis on y poste quelqu'un.
    // Chacun a des bêtes à faire fuir (CAMP.ronde), et de chaque espèce qu'on nous demande il en reste une meute loin de tous : voir `chassee`, dans camp.js.
    relais: [
      { id: 'relais_sud', nom: 'Le relais du sous-bois', x: 8.6, z: 33.6, yaw: E },
      { id: 'relais_coupes', nom: 'Le relais des Coupes', x: 25.4, z: 8.4, yaw: N },
      { id: 'relais_reserve', nom: 'Le relais de la réserve', x: 20.4, z: -25.5, yaw: O - 0.64 },
      { id: 'relais_nord', nom: 'Le relais de la butte', x: -14.4, z: -30.4, yaw: E },
      { id: 'relais_ouest', nom: 'Le relais de l’ouest', x: -34.4, z: 21, yaw: E },
      { id: 'relais_cabane', nom: 'Le relais de la cabane', x: -58, z: 14, yaw: O - 0.5 },
      { id: 'relais_mare', nom: 'Le relais de la mare', x: 8.4, z: 66.6, yaw: O },
      { id: 'relais_bivouac', nom: 'Le relais du bivouac', x: 48.4, z: 23, yaw: E },
    ],
    // Les objets de quête à ramasser. Ils ne sont là que pendant la quête (sauf les pages, voir PAGES dans dialogues.js).
    objets: [
      { objet: 'buche', x: -8.6, z: 8.4 }, { objet: 'buche', x: 10.6, z: 5.4 }, { objet: 'buche', x: 10.4, z: -6.4 },
      { objet: 'buche', x: -3.6, z: -10.6 }, { objet: 'buche', x: -12.8, z: 1.4 }, { objet: 'buche', x: 2.6, z: 13.4 },
      { objet: 'pieu', x: 27.4, z: -5 }, { objet: 'pieu', x: 34.6, z: 4.4 }, { objet: 'pieu', x: 38.4, z: 1.8 }, { objet: 'pieu', x: 28.6, z: 9.8 }, { objet: 'pieu', x: 31.6, z: -9.4 }, { objet: 'pieu', x: 22.6, z: -0.6 },
      { objet: 'madrier', x: -16.4, z: -47.6 }, { objet: 'madrier', x: -2.4, z: -59.4 }, { objet: 'madrier', x: 0.6, z: -50.4 }, { objet: 'madrier', x: -15.6, z: -58.4 }, { objet: 'madrier', x: 6.6, z: -47 },
      { objet: 'ferrure', x: 63.6, z: -14.6 }, { objet: 'ferrure', x: 74.6, z: -21.6 }, { objet: 'ferrure', x: 68.4, z: -33 }, { objet: 'ferrure', x: 60.2, z: -23.4 }, { objet: 'ferrure', x: 76.4, z: -15.6 },
      { objet: 'lanterne_adele', x: -70.6, z: 19.4 },
      { objet: 'page_1', x: -3.4, z: -48.2 }, { objet: 'page_2', x: 71.6, z: -23.6 },
      // l'ail des ours pousse au pied des vieux chênes (voir arbresPoses)
      { objet: 'herbe_ours', x: -18.2, z: -12.6 }, { objet: 'herbe_ours', x: 33, z: 24 }, { objet: 'herbe_ours', x: -55.6, z: 30.2 }, { objet: 'herbe_ours', x: 22.2, z: -60 }, { objet: 'herbe_ours', x: -34.4, z: -47.2 },
      { objet: 'lettre_renart', x: -2.1, z: 73.5 },          // dans le dos de la statue
    ],
    coffres: [
      { id: 'foret_1', x: 9.4, z: -36.6 }, { id: 'foret_2', x: -38.6, z: 24.6 }, { id: 'foret_3', x: 71.8, z: 3.6 },
      { id: 'foret_4', x: 35.4, z: 48.6 }, { id: 'foret_5', x: -47, z: -34 },
      { id: 'foret_6', x: -44, z: -62.5 }, { id: 'foret_7', x: 46, z: -64 },          // loin de tout sentier
    ],
    caches: [
      { id: 'foret_derriere_tour', x: -9.5, z: -64 },        // dans le dos de la Veilleuse
      { id: 'foret_tentes', x: 76, z: -27 },                 // derrière la tente de Six-Doigts
      { id: 'foret_os', x: -73.6, z: -36.4 },                // au fond de la tanière
      { id: 'foret_potager', x: -76.4, z: 19.6 },            // derrière la cabane
      { id: 'foret_pierres', x: 57.6, z: 58.6 },             // là où les pierres regardent
      { id: 'foret_roseaux', x: -26, z: 73.6 },              // de l'autre côté de la mare
      { id: 'foret_fourre', x: 27, z: -70 },                 // un fourré où personne ne va
      { id: 'foret_coulee', x: 79.6, z: 10.4 },              // au bord d'une coulée
    ],
    accessoires: [
      // ───── La Clairière du Guet : trois tentes, un feu éteint, un puits. Le reste vient avec toi (voir `evolutions`).
      // (rien dans le passage : chaque chose est à plus de sa largeur, et un mètre, du milieu d'un sentier)
      pose('feu_camp', -5, 4.6, 0, 1.1), pose('tronc_mort', -5, 7.1, 0.1, 0.6), pose('tronc_mort', -2.7, 4.6, 1.6, 0.6),
      pose('tente', -5.1, 9.6, N, 0.95), pose('tente', -8.9, -6.3, E - 0.5), pose('tente', 1.3, -9.9, S + 0.1, 0.95),
      pose('caisse', -11, -3.7, 0.4), pose('puits', 8.8, -5), pose('lanterne', 3.2, 11.4),
      // ───── Les Coupes
      pose('tas_rondins', 36.6, 0.8, 1.2), pose('tas_rondins', 28.4, -8.4, 0.3, 0.9), pose('tronc_mort', 29.4, 3.6, 0.7), pose('tronc_mort', 33.6, -7.6, -0.5, 0.9), pose('chevalet', 27.4, 0.4, 0.8),
      // ───── La Veilleuse et sa butte
      pose('veilleuse', -8, -53), pose('mur_ruine', -14.4, -55, 1.2, 0.9), pose('mur_ruine', -1.4, -56.6, -0.9, 0.9),
      pose('tonneau', -11.6, -49.2), pose('lanterne', -10.6, -45.4), pose('lanterne', -5.2, -45.4),
      pose('pierre_levee', -13.8, -38.6, 0.2, 0.55),
      // ───── La réserve d'huile, éventrée
      ...ligne('mur_ruine', 33.6, -53.4, 41.2, -53.4, 3, S), pose('mur_ruine', 43.4, -51.2, E), pose('mur_ruine', 31.4, -51.4, O),
      pose('tonneau', 38.6, -50.8, 0.3), pose('tonneau', 40.4, -50.9, 1.2), pose('tonneau', 35, -51.6), pose('tonneau', 33.4, -50.2, 0.5),
      pose('caisse', 41.8, -48.4, 0.7), pose('charrette', 32, -45, -0.6), pose('os', 38, -44.6),
      // ───── Le bivouac de l'est
      pose('tente', 65, 28, O - 0.2), pose('tente', 62.6, 31.6, N + 0.4), pose('feu_camp', 61.4, 27.2), pose('caisse', 57.4, 30.4, 0.6),
      pose('tonneau', 66, 24.4), pose('pierre_levee', 43.6, 14.8, 0.3, 0.55),
      // ───── Le camp de Six-Doigts
      pose('tente', 73.4, -25, O - 0.3, 1.25), pose('tente', 73.8, -18, O + 0.2), pose('tente', 66.6, -36, S - 0.3),
      pose('feu_camp', 69.4, -20.8, 0, 1.2), pose('cage', 63.4, -27.6, 0.4), pose('cage', 61.8, -26.2, 0.9), pose('charrette', 71.4, -30.8, 1),
      pose('tonneau', 72, -13.6), pose('tonneau', 72.9, -14.2), pose('tonneau', 71.4, -12.8, 0, 0.9), pose('banniere', 64.4, -16.4, O),
      ...arc('palissade', 67, -21, 14.6, 1.1, 2.5, 8), ...arc('palissade', 67, -21, 14.6, -1.5, -0.95, 3), ...arc('palissade', 67, -21, 14.6, -2.95, -2.3, 4),
      // ───── Les Pierres sourdes
      ...arc('pierre_levee', 50, 55, 7.6, 0.3, 2.3, 5, 1.1), ...arc('pierre_levee', 50, 55, 7.6, 3.6, 5.2, 4, 1),
      pose('pierre_levee', 50.6, 56.4, 0.7, 0.45), pose('os', 47, 57), pose('os', 53, 53.4, 1), pose('os', 37.4, 61.8, 0.4, 0.8),
      // ───── Le terrier de Quatre-Heures, et le registre au pied de la tour
      pose('tronc_mort', 43.4, 40, -0.6, 0.9), pose('os', 38.4, 38.6, 1.2, 0.7), pose('caisse', -13.6, -51.2, 0.5, 0.9),
      // ───── La tanière
      pose('os', -64, -36.4), pose('os', -69.6, -41, 1.2, 1.3), pose('os', -66.4, -43.6, 2.1), pose('os', -62.2, -41.8, 0.6),
      pose('cage', -70.6, -35.8, 0.8, 0.9), pose('tronc_mort', -59.8, -44.6, 0.9),
      // ───── La cabane de Tancrède
      pose('hutte', -73.2, 24.4, E), pose('puits', -67.4, 27.6), pose('tronc_mort', -71.4, 16.4, 0.3, 0.8), pose('etal', -69.8, 29.6, N, 0.8),
      pose('lanterne', -65.6, 21.2), pose('caisse', -72, 20.2, 0.2), pose('pierre_levee', -55, 6.8, -0.4, 0.55),
      pose('tombe', -59.4, 34.4, N, 0.6),                    // le chien, à l'ombre du vieux chêne
      // ───── La Mare aux Lunes
      pose('barque', -20.4, 63.6, 1.2), pose('tronc_mort', -7.6, 68.8, 0.7), ...ligne('pont_bois', -14, 65.4, -14, 65.4, 1, S, 1),
      pose('statue', -3.4, 74.8, -0.8, 0.8),
      // ───── La porte du marais
      pose('arche', 3, 78.6, S), pose('panneau', 7.6, 76.6, N - 0.4), pose('lanterne', -0.8, 75.2), pose('tombe', 9, 80, 0.4),
    ],
    // Ce qui change sous nos yeux. Chaque quête laisse une trace.
    evolutions: [
      { id: 'feu', si: 'f1', allume: [[-5, 4.6]], props: [pose('tas_buches', -9.2, 6.6, -0.9)], texte: 'Le feu du camp a pris.' },
      { id: 'banniere', si: 'f1', props: [pose('banniere', -4.6, -1.6, E)] },
      { id: 'peaux', si: 'f2', props: [pose('tas_peaux', -5, -5.2, 0.4), pose('sechoir', -6.1, -6.8, 0.5)], texte: 'Les peaux de loup sèchent à côté de Brune.' },
      // Perrine : sa charrette au bord de la route, puis sa cuisine au camp
      { id: 'route', si: { un: ['f2', 'f3+'] }, jusqua: 'f3', traine: true, props: [pose('charrette', 19.6, 46.4, 0.9), pose('tonneau', 17.8, 47.4), pose('caisse', 21.6, 44.8, 0.6)] },
      {
        id: 'cuisine', si: 'f3', texte: 'Perrine Taloche rejoint le camp, avec sa cuisine.',
        props: [pose('marmite', -5, 4.6, 0.4), pose('etal', 8.2, 2.8, O), pose('tonneau', 8.3, 4.7), pose('tonneau', 8.9, 5.4, 1, 0.9), pose('caisse', 8.5, 1.05, 0.3), pose('charrette', 11, 3.6, 2.83)],
      },
      // le tableau : quand on nous le confie
      { id: 'tableau', si: { un: ['grade:1', 'contrat'] }, props: [pose('panneau', 0.8, -6, S)], texte: 'Le tableau du Guet est installé au milieu du camp.' },
      // la palissade : les piquets montrent où planter, puis chaque côté se dresse ; il s'en va quand le rempart d'en face est debout (sinon on se coince entre les deux)
      ...[[9.7, 7.9, 0.89], [-6.8, 10.5, -0.57], [-11.5, -5.1, -1.99], [0.4, -12.5, 3.1], [11, -6, 2.07]].map(([x, z, r], k) => ({ id: `piquet_${k + 1}`, si: 'g1:2', jusqua: `g1@pieu_${k + 1}`, props: [pose('piquet', x, z, r)] })),
      { id: 'palissade_1', si: 'g1@pieu_1', jusqua: 'g5@mur_1', props: arc('palissade', 0, 0, 13.4, 0.42, 1.36, 5) },
      { id: 'palissade_2', si: 'g1@pieu_2', jusqua: 'g5@mur_2', props: arc('palissade', 0, 0, 13.4, -0.98, -0.18, 5) },
      { id: 'palissade_3', si: 'g1@pieu_3', jusqua: 'g5@mur_3', props: arc('palissade', 0, 0, 13.4, -2.48, -1.5, 5) },
      { id: 'palissade_4', si: 'g1@pieu_4', jusqua: 'g5@mur_4', props: arc('palissade', 0, 0, 13.4, 2.76, 3.24, 3) },
      { id: 'palissade_5', si: 'g1@pieu_5', jusqua: 'g5@mur_5', props: arc('palissade', 0, 0, 13.4, 1.93, 2.22, 2) },
      { id: 'bucheron', si: 'g1:1', props: [pose('chevalet', 7.4, 8.6, 0.75), pose('tas_rondins', 4.9, 10, 0.45, 0.8)], texte: 'Colin le bûcheron rejoint le camp.' },
      { id: 'cage_mahaut', si: 'g2+', jusqua: 'g2:1', props: [pose('cage', 59.2, 34.8, 0.5, 1.35)] },
      { id: 'cage_ouverte', si: 'g2:1', props: [pose('cage_ouverte', 59.2, 34.8, 0.5, 1.35)] },
      { id: 'forge', si: 'g2:2', props: [pose('forge', -9.8, -0.6, E), pose('tonneau', -10.2, 1.6, 0.4, 0.9)], texte: 'Mahaut installe sa forge à côté de Brune.' },
      {
        id: 'recrues', si: 'g3', texte: 'Trois recrues plantent leurs tentes contre la palissade.',
        props: [pose('tente', -6.2, 15.6, N - 0.36), pose('tente', -9.6, 13.7, N - 0.62), pose('tente', -12.6, 11, N - 0.86), pose('mannequin', 8.4, 14.8, N + 0.5), pose('mannequin', 10.6, 13.9, N + 0.64), pose('ratelier', 14.4, 8, N + 1.07)],
      },
      { id: 'piquet_tour', si: 'g3', jusqua: 'g4@chantier_tour', props: [pose('piquet', 1.6, -14.6, 0), pose('piquet', 1.6, -17, 0)] },
      { id: 'tour_guet', si: 'g4@chantier_tour', props: [pose('tour_guet', 1.6, -15.8, 0)], texte: 'La tour de guet est debout.' },
      { id: 'huile', si: 'f5', props: [pose('tonneau', 3.6, -11.3, 0.3), pose('tonneau', 4.4, -10.8, 1.1), pose('caisse', 4.1, -9.8, 0.5)], texte: 'Les vivres volés reviennent au camp. Perrine les a tous reconnus.' },
      ...[[13, 11.6, 0.84], [-1.4, 17.4, -0.08], [-16.6, -5.4, -1.89], [6, -16.4, 2.79], [15.9, -7.2, 1.99]].map(([x, z, r], k) => ({ id: `cordeau_${k + 1}`, si: 'g5:0', jusqua: `g5@mur_${k + 1}`, props: [pose('piquet', x, z, r)] })),
      { id: 'rempart_1', si: 'g5@mur_1', props: arc('rempart', 0, 0, 19.4, 0.405, 1.245, 6) },
      { id: 'rempart_2', si: 'g5@mur_2', props: arc('rempart', 0, 0, 19.4, -0.94, -0.05, 6) },
      { id: 'rempart_3', si: 'g5@mur_3', props: arc('rempart', 0, 0, 19.4, -2.48, -1.4, 7) },
      { id: 'rempart_4', si: 'g5@mur_4', props: arc('rempart', 0, 0, 19.4, 2.74, 3.36, 5) },
      { id: 'rempart_5', si: 'g5@mur_5', props: arc('rempart', 0, 0, 19.4, 1.7, 2.28, 5) },
      {
        id: 'grand_camp', si: 'g5', rayon: 18.6, texte: 'Le camp a doublé de taille.',
        props: [[0.18], [1.47], [2.51], [-2.7], [-1.17]].map(([t]) => pose('porte_rempart', Math.sin(t) * 19.4, Math.cos(t) * 19.4, t)),
      },
      {
        id: 'bannieres', si: 'g5',
        props: [[0.18], [1.47], [2.51], [-2.7], [-1.17]].flatMap(([t]) => [pose('banniere', Math.sin(t + 0.19) * 18.2, Math.cos(t + 0.19) * 18.2, t)]),
      },
      // la Veilleuse brûle : ceux qui dormaient se lèvent, et le camp s'éclaire
      {
        id: 'reveil', si: 'f9', texte: 'Les gardes se réveillent. Le camp n’a jamais été aussi grand.',
        props: [pose('hutte', -12.9, -10, E + 0.3, 0.8), pose('tente', 14.4, -4.8, O - 0.3), pose('lanterne', -3, 16.6), pose('lanterne', 16.9, -1.2), pose('lanterne', -9.4, -13.4), pose('lanterne', 8, -14.4), pose('lanterne', -15.4, 8.6)],
      },
      // plus loin dans l'histoire, le camp bouge encore : ce que les autres pays lui doivent
      { id: 'poisson', si: 'm9', props: [pose('charrette', 14.8, 5, 1.9), pose('caisse', 13, 7.4, 0.5), pose('tonneau', 14, 7.2, 0.9, 0.9)], texte: 'Des gens de Tristelande ont apporté du poisson fumé. Perrine le regarde de travers.' },
      // plantées dans le rempart, assez grandes pour dépasser : on les voit en rentrant du sud, et depuis le feu
      { id: 'trois_feux', si: 'c9', props: [0.5, 0.75, 1].map((t) => pose('lanterne', Math.sin(t) * 19.4, Math.cos(t) * 19.4, t, 1.9)), texte: 'Trois lanternes brûlent sur le rempart : une par Veilleuse.' },
      // de petites choses, une par quête
      { id: 'borne', si: 'f6', props: [pose('pierre_levee', -1.4, 7.4, 0.5, 0.36)], texte: 'Tancrède a gravé une quatrième borne, à côté de lui.' },
      { id: 'chandelles', si: 'f7', props: [pose('chandelles', -7.2, 5.8, 0.3), pose('chandelles', 4.4, 1.5, 1)], texte: 'Des chandelles brûlent autour du feu.' },
      { id: 'saucisses', si: 'f10', props: [pose('chapelet', 7, 5.3, S - 0.3)], texte: 'Les saucisses de Perrine sèchent au vent. Sous surveillance.' },
      { id: 'gamelle', si: 'f16', props: [pose('gamelle', -1.7, 5.4, 0)], texte: 'Tancrède a posé une gamelle à ses pieds. Au cas où.' },
      { id: 'louve', si: 'f12', props: [pose('pierre_levee', -11.6, 1.8, 1.4, 0.4)], texte: 'Brune a fait dresser une petite pierre. Elle ne dit pas pour qui.' },
    ],
    // Quelques arbres placés à la main : de vieux chênes qu'on reconnaît de loin.
    arbresPoses: [
      { x: 34.2, z: -2, type: 'chene', s: 1.5 },             // l'arbre de Colin
      { x: -20, z: -12, type: 'chene', s: 1.75 }, { x: 33, z: 22, type: 'chene', s: 1.8 }, { x: -56, z: 32, type: 'chene', s: 1.7 },
      { x: 22, z: -62, type: 'chene', s: 1.8 }, { x: -36, z: -48, type: 'chene', s: 1.7 }, { x: 40, z: 68, type: 'chene', s: 1.7 },
    ],
  },

  // ═════════════════════════ Le marais, niveaux 5 à 10 ═════════════════════════
  marais: {
    id: 'marais',
    nom: 'Marais de Tristelande',
    sousTitre: 'Ce que l’eau prend, elle finit par le rendre',
    theme: 'marais',
    niveaux: [5, 10],
    rayon: 85, rayonDecor: 100,
    arbres: 330, arbresBordure: 190, ecartArbres: 3.3, rochers: 46, souches: 40,
    ondes: 0.32,
    depart: { x: 0.6, z: -75, yaw: S, r: 6 },
    refuge: { nom: 'Les Pilotis', x: -4, z: -52, r: 13 },
    tableau: { id: 'tableau_marais', x: -8.8, z: -45.2, yaw: N + 0.5 },
    pnj: [
      { id: 'isaure', x: 5.4, z: -49.4, yaw: O - 0.5 },
      { id: 'firmin', x: -12.8, z: -52.4, yaw: E },
      { id: 'hermance', x: -5.4, z: -60, yaw: S + 0.25 },
      // derrière leurs volets jusqu'à ce que la Veilleuse brûle ; assis, chacun sur son billot (voir l'évolution « voisins »)
      { id: 'basile', x: -5.2, z: -55.8, yaw: -0.83, des: 'm9' },
      { id: 'nanon', x: -8.1, z: -56.6, yaw: 0.25, des: 'm9' },
    ],
    meutes: [
      { x: 19, z: -60, r: 5, n: 2, espece: 'grenouille', niveaux: [5, 5] },
      { x: -31, z: -58, r: 5, n: 2, espece: 'grenouille', niveaux: [5, 6] },
      { x: 13.5, z: -19, r: 5, n: 2, espece: 'chauve_souris', niveaux: [5, 6] },
      { x: 32, z: 8, r: 5.5, n: 2, espece: 'grenouille', niveaux: [6, 7] },
      { x: 69, z: -37, r: 5.5, n: 2, espece: 'chauve_souris', niveaux: [6, 7] },
      { x: -29, z: 12, r: 5.5, n: 1, espece: 'champignon', niveaux: [6, 7] },
      { x: -63, z: -28, r: 6, n: 2, espece: 'noye', niveaux: [7, 8] },
      { x: 37, z: 27, r: 5.5, n: 1, espece: 'champignon', niveaux: [7, 8] },
      { x: 57, z: 47, r: 6, n: 1, espece: 'noye', niveaux: [8, 9] },
      { x: -61, z: 42, r: 6, n: 2, espece: 'spectre', niveaux: [8, 9] },
      { x: 0, z: 31, r: 4, n: 2, espece: 'spectre', niveaux: [8, 9] },
      { x: -27, z: 53, r: 5.5, n: 1, espece: 'noye', niveaux: [8, 9] },
      { x: 30, z: 50, r: 5, n: 2, espece: 'champignon', niveaux: [8, 8] },
      { x: 74, z: -10, r: 5, n: 1, espece: 'noye', niveaux: [9, 9], rang: 'elite', nom: 'Le Sonneur' },
      { x: 3, z: 69, r: 7, n: 1, espece: 'roi_vesse', niveaux: [10, 10], rang: 'chef' },
      { x: -71, z: 5, r: 5, n: 1, espece: 'grenouille', niveaux: [7, 7], rang: 'elite', nom: 'Grande-Gueule' },      // derrière l'Arbre aux rubans, là où aucun sentier ne va
    ],
    largeurSentier: 1.4,
    sentiers: [
      [[0, -81], [1, -68], [-3, -54], [0, -40], [3, -26], [1, -12], [0, 0], [0, 14], [0, 20.5]],               // la Chaussée
      [[1, -12], [-18, -6], [-38, 1], [-51, -8], [-50, -26], [-46, -42], [-28, -46], [-14, -50], [-3, -54]],  // la boucle de l'ouest
      [[-3, -54], [10, -50], [22, -46], [38, -48], [56, -34], [62, -14], [50, 2], [28, -3], [1, -12]],        // la boucle de l'est
      [[50, 2], [66, 10], [81, 16]],
      [[-38, 1], [-47, 20], [-48, 40], [-42, 58], [-22, 66], [3, 68]],
      [[50, 2], [48, 20], [45, 44], [42, 58], [24, 63], [3, 68]],
      [[-50, -26], [-60, -27]], [[-48, 40], [-58, 41]], [[45, 44], [54, 46]],                               // trois bouts de chemin : le cimetière, l'abbaye, l'épave
      [[0, 20.5], [5, 25], [2, 44], [3, 68]],
    ],
    coulees: [
      [[-61, -26], [-72, -10], [-68, 8], [-47, 20]],
      [[62, -14], [74, -10]],
      [[26, -46], [30, -62], [22, -72], [2, -75]],
      [[0, 20.5], [-6, 24.5], [-14, 24], [-30, 16], [-38, 2]],         // à gué, de l'îlot à l'Arbre aux rubans
    ],
    // L'eau est partout au même niveau (0). On patauge : plus lent, jamais bloqué.
    niveauEau: 0,
    eaux: [
      { x: -20, z: -27, r: 12.5 }, { x: -36, z: -22, r: 11 }, { x: -42, z: -30, r: 7 },
      { x: 23, z: -26, r: 13 }, { x: 40, z: -22, r: 13 }, { x: 36, z: -34, r: 7 },
      // le lac de la Veilleuse
      { x: -13, z: 12, r: 11 }, { x: 14, z: 13, r: 11.5 }, { x: -17, z: 29, r: 13 }, { x: 18, z: 30, r: 13 }, { x: 0, z: 9, r: 7 }, { x: 1, z: 42, r: 8 },
      { x: -30, z: 38, r: 9 }, { x: 31, z: 40, r: 9 }, { x: -13, z: 50, r: 8 }, { x: 16, z: 50, r: 7 },
      { x: -66, z: 14, r: 9 }, { x: -78, z: 28, r: 9 }, { x: -74, z: -46, r: 10 }, { x: -50, z: -62, r: 13 }, { x: -28, z: -70, r: 10 },
      { x: 46, z: -64, r: 11 }, { x: 64, z: -52, r: 11 }, { x: 78, z: -28, r: 8 }, { x: 70, z: 34, r: 11 }, { x: 62, z: 26, r: 7 },
      { x: 66, z: 58, r: 9 }, { x: 40, z: 74, r: 8 }, { x: -48, z: 72, r: 10 }, { x: -72, z: 54, r: 8 }, { x: -10, z: 80, r: 8 }, { x: 16, z: 80, r: 8 },
      { x: 62, z: -2, r: 5 }, { x: -20, z: 80, r: 7 }, { x: 14, z: -62, r: 4.5 }, { x: -56, z: 4, r: 4 },
    ],
    iles: [{ x: 0, z: 27, r: 9.5 }, { x: -26, z: 27, r: 4 }, { x: 30, z: -26, r: 3.6 }, { x: -20, z: -25, r: 3 }, { x: 72, z: 36, r: 3.4 }],
    bord: 'eau',
    relief: {
      socle: 0.55,                                          // la terre dépasse à peine de l'eau
      bosses: [
        { x: -4, z: -53, r: 20, h: 0.5 }, { x: 0, z: 26, r: 12, h: 1.3 }, { x: -62, z: -28, r: 15, h: 1.3 },
        { x: -60, z: 42, r: 16, h: 0.9 }, { x: 3, z: 70, r: 14, h: -0.35 }, { x: 78, z: 16, r: 14, h: 1.6 }, { x: 0, z: -80, r: 15, h: 1.2 },
      ],
    },
    lieux: [
      { id: 'bac', nom: 'Le Bac d’Isaure', x: 38, z: -51, r: 9, genre: 'ponton' },
      { id: 'cimetiere', nom: 'Le cimetière des Cloches', x: -62, z: -29, r: 10, genre: 'cimetiere' },
      { id: 'arbre_rubans', nom: 'L’Arbre aux rubans', x: -41, z: 0, r: 8.5, genre: 'arbre' },
      { id: 'abbaye', nom: 'L’Abbaye basse', x: -60, z: 42, r: 11, genre: 'ruine' },
      { id: 'epave', nom: 'L’épave de L’Adèle', x: 56, z: 48, r: 9.5, genre: 'epave' },
      { id: 'tour_tristelande', nom: 'La Veilleuse de Tristelande', x: 0, z: 26, r: 9.5, genre: 'veilleuse' },
      { id: 'rond_vesses', nom: 'Le Rond des Vesses', x: 3, z: 69, r: 11, genre: 'champignons' },
    ],
    passages: [
      { vers: 'foret', x: 0, z: -81, yaw: S, r: 3.5, niveau: 1, nom: 'Forêt de Chênebrume' },
      { vers: 'cols', x: 80.5, z: 16, yaw: O, r: 3.5, niveau: 10, nom: 'Cols de Givrelune', veilleuse: 'marais' },
    ],
    veilleuse: { x: 0, z: 25, nom: 'La Veilleuse de Tristelande' },
    points: [
      { id: 'cloche', nom: 'La cloche des Partis', action: 'Sonner', x: -66.4, z: -33 },
      { id: 'branche_rouge', nom: 'La branche basse', action: 'Nouer le ruban', x: -43.4, z: -3 },
      { id: 'coque_adele', nom: 'La coque de L’Adèle', action: 'Écouter', x: 57.2, z: 52.6 },
      { id: 'terre_cuite', nom: 'De la boue cuite', action: 'Examiner', x: 28, z: 65 },
    ],
    objets: [
      { objet: 'page_3', x: 40.6, z: -53.4 }, { objet: 'page_4', x: 6.6, z: -14.6 }, { objet: 'page_5', x: -56.4, z: -33.4 },
      { objet: 'page_6', x: -46.6, z: 2.8 }, { objet: 'page_7', x: -64.4, z: 38.4 },
      { objet: 'clochette', x: 12.4, z: -40.6 }, { objet: 'clochette', x: -10.6, z: -36 }, { objet: 'clochette', x: 31, z: -40 },
      { objet: 'clochette', x: 9.6, z: -15.4 }, { objet: 'clochette', x: 30.4, z: -26 }, { objet: 'clochette', x: -14.4, z: -13.4 },
      { objet: 'clochette', x: 46, z: -39.4 }, { objet: 'clochette', x: -32.4, z: -36.6 }, { objet: 'clochette', x: 20.6, z: -9.4 },
      { objet: 'jarre_josse', x: -24, z: 28.9 },             // le seul îlot qui a un saule
      { objet: 'parchemin_regle', x: -68.2, z: 40.6 }, { objet: 'parchemin_regle', x: -57.4, z: 46.6 }, { objet: 'parchemin_regle', x: -62.6, z: 50.4 }, { objet: 'parchemin_regle', x: -52.6, z: 40.4 },
    ],
    coffres: [
      { id: 'marais_1', x: 32.4, z: -60 }, { id: 'marais_2', x: -26.6, z: 27.6 }, { id: 'marais_3', x: -70.6, z: 1 },
      { id: 'marais_4', x: 63.6, z: 41 }, { id: 'marais_5', x: -38, z: 62.4 },
      { id: 'marais_6', x: 74, z: -41 }, { id: 'marais_7', x: -57, z: -49 },          // entre deux mares, à l'écart
    ],
    caches: [
      { id: 'marais_ilot_nord', x: -20.4, z: -25.6 },        // un îlot au milieu de l'eau
      { id: 'marais_saule', x: 31, z: -27.4 },               // un autre, sous un arbre mort
      { id: 'marais_fosse', x: -70, z: -23.4 },              // derrière les dernières tombes
      { id: 'marais_choeur', x: -68.4, z: 47.4 },            // dans le chœur de l'abbaye
      { id: 'marais_cale', x: 62, z: 52.4 },                 // sous la coque de l'épave
      { id: 'marais_couronne', x: 9.4, z: 77 },              // dans le dos du Roi
      { id: 'marais_joncs', x: 73, z: 37.4 },                // un îlot de joncs
      { id: 'marais_crue', x: 20.4, z: -72 },                // au bout d'une coulée, tout près de l'entrée
    ],
    accessoires: [
      // ───── Les Pilotis
      pose('hutte', -15.6, -56.4, E + 0.3), pose('hutte', -10.6, -62.6, 0.5), pose('hutte', 5, -58.8, O + 0.4, 0.95), pose('hutte', -14.4, -46, 2.2, 0.9),
      pose('feu_camp', -7.4, -53.8, 0, 1.1), pose('tronc_mort', -9.6, -55.2, 1, 0.7), pose('etal', -13.8, -50.2, E + 0.2, 0.9),
      pose('barque', 9.4, -53.8, 0.5), pose('barque', 9.6, -46.6, 1.9), pose('lanterne', 2.4, -50.6), pose('lanterne', -5.4, -44.2),
      pose('tonneau', -11.4, -48.2), pose('tonneau', 2.4, -61.4), pose('caisse', 7.6, -50.8, 0.4), pose('panneau', -8.8, -45.2, N + 0.5),
      ...arc('palissade', -4, -52, 14.4, -1.15, -0.55, 4), ...arc('palissade', -4, -52, 14.4, 2.1, 2.7, 4), ...arc('palissade', -4, -52, 14.4, 3.5, 4.3, 5),
      // ───── La porte de la forêt
      pose('arche', 0.2, -78.4, S), pose('panneau', 4.4, -74.4, N - 0.5), pose('lanterne', -3, -73),
      // ───── La Chaussée et ses pontons
      ...ligne('pont_bois', 0, 3.6, 0, 15.6, 4, S), ...ligne('pont_bois', 1.5, 37.4, 2.3, 49.2, 4, 0.06),
      pose('lanterne', 2.4, 1), pose('lanterne', 2.2, 17.4), pose('tronc_mort', -6, -20, 1.1),
      // ───── La Veilleuse sur son îlot
      pose('veilleuse', 0, 25), pose('colonne_brisee', -6.4, 24, 0.4), pose('colonne_brisee', 6.2, 28.6, 1.1), pose('statue', -5, 30.4, 2.4, 0.9),
      // ───── Le bac d'Isaure
      ...ligne('pont_bois', 38.4, -52.6, 41.2, -58.6, 2, 2.7), pose('barque', 43.8, -56.6, 2.6), pose('barque', 35, -57.4, 0.6),
      pose('caisse', 34.6, -51.6, 0.5), pose('tonneau', 42.4, -50.6), pose('lanterne', 36.2, -53.8), pose('panneau', 33.4, -45.4, S - 0.4),
      // ───── Le cimetière des Cloches
      ...ligne('tombe', -66, -23, -57, -21.4, 5, 0.15), ...ligne('tombe', -69, -28.4, -64.6, -27.4, 3, 0.2), ...ligne('tombe', -58, -36.4, -53.6, -34.6, 3, 0.4),
      ...ligne('tombe', -65.4, -37.6, -61.4, -38, 3, -0.1), pose('arche', -67.6, -33.6, 0.9, 0.62), pose('statue', -70.4, -36, 0.8),
      pose('lanterne', -58.6, -26), pose('banniere', -64, -34.6, 0.6), ...arc('palissade', -62, -30, 13.6, 4, 4.9, 5),
      // ───── L'Arbre aux rubans
      pose('banniere', -45.2, -1.4, 0.4, 0.8), pose('banniere', -41.2, -5.8, 1.4, 0.8), pose('banniere', -47, -5.4, 2.4, 0.8),
      pose('champignon_geant', -36.6, 8.4, 0, 0.9), pose('champignon_geant', -42.4, 9, 1, 1.15), pose('champignon_geant', -32.8, 6, 2, 0.7), pose('tombe', -48, 0.4, 1.2, 0.8),
      // ───── L'Abbaye basse
      ...ligne('colonne', -66, 36, -54.8, 34.4, 4, 0), ...ligne('colonne_brisee', -65, 48.6, -55, 48.4, 4, 0.4),
      ...ligne('mur_ruine', -70.4, 38.4, -70, 45.8, 3, E), pose('mur_ruine', -63.6, 52.4, 0.1), pose('mur_ruine', -57, 52.6, -0.1), pose('statue', -67.4, 42.4, E, 1.15),
      pose('arche', -61.4, 32.6, 0.15), pose('os', -60, 45), pose('tombe', -53.4, 38, 0.8),
      // ───── L'épave de L'Adèle
      pose('barque', 58.6, 50.4, 1, 2), pose('caisse', 53.4, 51.8, 0.5), pose('caisse', 52.4, 50.8, 1.1, 0.8), pose('tonneau', 60.6, 45), pose('tonneau', 50.6, 43.6), pose('os', 57, 44.6, 0.4),
      pose('lanterne', 51.4, 48.8), pose('tronc_mort', 62.4, 46.6, 0.7),
      // ───── Le Rond des Vesses
      ...arc('champignon_geant', 3, 70, 10.4, 0.4, 2.2, 5, 1.2), ...arc('champignon_geant', 3, 70, 10.4, 3.9, 5.9, 5, 1.1), pose('champignon_geant', 12, 73.6, 0, 0.7),
      pose('os', 5, 73.4), pose('os', -1.6, 71.6, 1.4), pose('tronc_mort', 28.4, 66.6, 0.3), pose('champignon_geant', 20, 66, 0, 0.9), pose('champignon_geant', 27.4, 59.4, 0, 0.8),
      pose('champignon_geant', 43.6, 24.6, 0, 1), pose('champignon_geant', 50.6, 16.6, 1, 0.8), pose('tronc_mort', 52, 26, 1.2),
      // ───── La clairière du Sonneur, la porte des cols
      pose('pierre_levee', 78, -13, 0.6, 0.9), pose('pierre_levee', 78.6, -7, 1.4, 0.8), pose('tombe', 76.6, -5, 1.2), pose('os', 73, -13.4),
      pose('arche', 77.8, 15.4, E), pose('lanterne', 73.4, 10.6), pose('panneau', 72.6, 17.4, O + 0.4), pose('charrette', 68, 4.4, 0.5),
      pose('barque', -26, -18.6, 0.6), pose('barque', 24.6, 24, 2.2), pose('tronc_mort', 12.4, -6, 0.4), pose('tronc_mort', -47, -16, 0.8),
    ],
    // Les Pilotis s'éveillent peu à peu : le bac, des bougies, deux volets ; puis deux voisins près du feu.
    evolutions: [
      { id: 'bac', si: 'm2', props: [pose('barque', 11, -59.6, 0.5, 1.3), pose('lanterne', 9.2, -58.2)], texte: 'Le bac d’Isaure est de nouveau amarré. Les nœuds tiennent.' },
      { id: 'bougies', si: 'm5', props: [pose('chandelles', -7.7, -61.2, 0.6), pose('chandelles', -8.3, -59.7, 1.8)], texte: 'Des bougies brûlent, tournées vers le cimetière. Personne ne dit qui les a mises.' },
      { id: 'volets', si: 'm8', props: [pose('lanterne', 1.4, -57.2), pose('lanterne', -11.6, -59.6)], texte: 'Deux huttes ont rouvert leurs volets. Quelqu’un tousse. Quelqu’un râle.' },
      { id: 'voisins', si: 'm9', props: [pose('billot', -5.2, -55.8, -0.83), pose('billot', -8.1, -56.6, 0.25)], texte: 'Basile et Nanon sont sortis s’asseoir près du feu. Lui râle, elle tousse.' },
      { id: 'remede', si: 'm4', props: [pose('marmite', -7.4, -53.8, 0.6)], texte: 'Firmin fait bouillir son remède sur le feu. Personne ne demande ce que c’est.' },
      { id: 'bouteilles', si: 'm7', props: [pose('bouteilles', -11.2, -57.6, E - 0.4)], texte: 'Une étagère de bouteilles luit près de Firmin.' },
      { id: 'cloche_bac', si: 'm10', props: [pose('cloche', 3.4, -47, O + 0.3)], texte: 'La cloche du bac a retrouvé sa place, à côté d’Isaure.' },
      { id: 'pilotis_allumes', si: 'm9', props: [pose('lanterne', -4, -58.4), pose('lanterne', 1.2, -42.6), pose('lanterne', -16.6, -52.6), pose('lanterne', 2.2, -63.4), pose('banniere', -3.4, -63.6, S)], texte: 'Une à une, les lanternes des Pilotis se rallument.' },
    ],
    arbresPoses: [
      { x: -45.6, z: -3.4, type: 'saule', s: 1.9 },          // l'Arbre aux rubans
      { x: 32.4, z: -24.6, type: 'mort', s: 1.4 }, { x: -18.6, z: -23.6, type: 'mort', s: 1.2 }, { x: 74.4, z: 34.4, type: 'mort', s: 1.2 },
      { x: -28, z: 25, type: 'saule', s: 1.2 }, { x: 66, z: 49, type: 'mort', s: 1.5 },
    ],
  },

  // ═════════════════════════ Les cols, niveaux 10 à 15 ═════════════════════════
  cols: {
    id: 'cols',
    nom: 'Cols de Givrelune',
    sousTitre: 'La neige garde les traces de ceux qui montent',
    theme: 'cols',
    niveaux: [10, 15],
    rayon: 85, rayonDecor: 100,
    arbres: 190, arbresBordure: 90, ecartArbres: 3.4, rochers: 95, souches: 8,
    ondes: 0.75,
    depart: { x: -75, z: 12, yaw: E, r: 6 },
    refuge: { nom: 'Le Relais du Grelot', x: -56, z: 14, r: 13 },
    tableau: { id: 'tableau_cols', x: -49.4, z: 8.8, yaw: O - 0.2 },
    pnj: [
      { id: 'barnabe', x: -58.6, z: 20, yaw: N + 0.3 },
      { id: 'eloi', x: -63, z: 9.4, yaw: E - 0.2 },
      { id: 'lise', x: -27.6, z: -40.4, yaw: O - 0.3, jusqua: 'c1' },        // on la retrouve avant les tombes…
      { id: 'lise', x: -52, z: 19.4, yaw: O - 0.4, des: 'c1', jusqua: 'c7' }, // …elle descend au relais…
      { id: 'lise', x: 60.4, z: 6.8, yaw: O + 0.3, des: 'c7' },            // …puis elle monte à la Veilleuse
      { id: 'vaur', x: 67.8, z: 6.6, yaw: O - 0.3, des: 'c8' },
    ],
    meutes: [
      { x: -41, z: -19, r: 5.5, n: 2, espece: 'loup_blanc', niveaux: [10, 10] },
      { x: -28, z: -3, r: 5, n: 1, espece: 'cerf_givre', niveaux: [10, 11] },
      { x: -33, z: 34, r: 5, n: 2, espece: 'loup_blanc', niveaux: [10, 11] },
      { x: -19, z: -26.5, r: 5.5, n: 2, espece: 'cerf_givre', niveaux: [11, 11] },
      { x: -4, z: 37, r: 5.5, n: 1, espece: 'cerf_givre', niveaux: [11, 12] },
      { x: -8, z: 13, r: 5.5, n: 2, espece: 'loup_blanc', niveaux: [11, 12] },
      // les yétis vivent seuls, chacun son coin de lac : deux à la fois, c'est trop
      { x: -29, z: 62, r: 5, n: 1, espece: 'yeti', niveaux: [11, 12] },
      { x: -8, z: 70, r: 5, n: 1, espece: 'yeti', niveaux: [12, 12] },
      { x: 12, z: 70, r: 5, n: 1, espece: 'yeti', niveaux: [12, 13] },
      { x: -16.4, z: -53.4, r: 5.5, n: 2, espece: 'squelette_guerrier', niveaux: [12, 13] },
      { x: 16, z: 3, r: 5, n: 1, espece: 'garde_dechu', niveaux: [12, 13], groupe: 'route' },
      { x: 21, z: -1, r: 4, n: 1, espece: 'tireur_dechu', niveaux: [12, 13], groupe: 'route' },
      { x: 8, z: -58, r: 5, n: 1, espece: 'garde_dechu', niveaux: [12, 13], groupe: 'veille' },
      { x: 14, z: -60, r: 4, n: 1, espece: 'tireur_dechu', niveaux: [13, 13], groupe: 'veille' },
      { x: 35, z: -58, r: 5, n: 2, espece: 'crane_errant', niveaux: [13, 14] },
      { x: 26.5, z: 53, r: 5.5, n: 2, espece: 'squelette_guerrier', niveaux: [13, 14] },
      { x: -34, z: -69, r: 6, n: 1, espece: 'yeti', niveaux: [13, 13], rang: 'elite', nom: 'Vieux-Blanc' },
      { x: 55, z: 43, r: 8, n: 1, espece: 'vouivre', niveaux: [14, 14], rang: 'chef' },
      { x: 49, z: -29, r: 7, n: 1, espece: 'capitaine', niveaux: [15, 15], rang: 'chef', des: 'c8+', jusqua: 'c8' },      // pas avant que Lise nous envoie l'arrêter : on pouvait le battre par hasard, trop tôt pour l'histoire
      { x: 6, z: -77, r: 4.5, n: 1, espece: 'crane_errant', niveaux: [14, 14], rang: 'elite', nom: 'Le Crieur' },        // tout au fond, derrière le campement du nord
    ],
    largeurSentier: 1.6,
    sentiers: [
      [[-81, 12], [-68, 13], [-56, 14], [-44, 11], [-30, 8], [-10, 1], [10, -7], [24, -16], [36, -24], [48, -28]],  // la vieille route
      [[-56, 14], [-55, -2], [-53, -15], [-44, -34], [-30, -38], [-14, -39], [8, -46], [28, -46], [44, -40], [48, -28]],         // la vallée du nord
      [[-56, 14], [-52, 28], [-42, 40], [-20, 56], [4, 60], [30, 62], [46, 54], [55, 42]],                          // la vallée du sud
      [[48, -28], [57, -14], [59.2, -1], [58.6, 9], [62, 22], [55, 42]],                                                          // la crête
    ],
    coulees: [
      [[-44, -34], [-48, -50], [-34, -68]],                  // la Combe oubliée
      [[-14, 58], [-8, 40], [-6, 24], [-9, 4]],              // le Pas du Chamois : du lac gelé à la vieille route
      [[-6, -48], [0, -32], [6, -20], [10, -8]],             // la Faille
    ],
    eaux: [{ x: -26, z: 64, r: 7.5 }, { x: -17, z: 67, r: 6.5 }],
    gel: true,                                               // l'eau est prise : on marche dessus, sans ralentir
    iles: [],
    bord: 'falaise',
    relief: {
      // hauteur du sol le long des vallées ; entre deux, la pente est douce
      niveaux: [
        [-81, 12, 0], [-68, 13, 0], [-56, 14, 0.4], [-44, 11, 1], [-30, 8, 2.2], [-10, 1, 4], [10, -7, 6], [24, -16, 8], [36, -24, 10], [48, -28, 11.5],
        [-55, -2, 0.8], [-53, -15, 1.4], [-44, -34, 2.4], [-18, -48, 4], [8, -56, 6], [32, -52, 8.4], [44, -40, 10.4], [-48, -50, 2], [-34, -68, 1.4],
        [-52, 28, 0.8], [-42, 40, 1.6], [-20, 58, 3], [4, 60, 4.6], [30, 62, 7.4], [46, 54, 10.4], [55, 42, 12.5], [62, 22, 13.6], [64, 4, 14.4], [58, -14, 13],
        [-8, 40, 3.6], [-6, 24, 4], [0, -32, 5],
      ],
      bosses: [
        { x: 64, z: -1, r: 9, h: 0.8 },
        { x: 32, z: 20, r: 20, h: 11 },                                                      // le Mont Grelot
        { x: -80, z: -30, r: 24, h: 8 }, { x: -68, z: 56, r: 24, h: 8 }, { x: 58, z: 76, r: 26, h: 9 }, { x: 86, z: -10, r: 20, h: 7 }, { x: 52, z: -74, r: 28, h: 9 }, { x: 76, z: -46, r: 20, h: 8 },
      ],
    },
    falaises: [
      [[-45, -4], [-34, -12], [-22, -16], [-10, -22], [-4, -26]],                           // entre la vallée du nord et la vieille route…
      [[5, -31], [16, -35], [27, -38], [34, -38]],                                          // …ouverte par la Faille
      [[-42, 24], [-32, 25], [-22, 23], [-12, 25]],                                         // entre la vieille route et la vallée du sud…
      [[0, 24], [12, 20], [24, 12], [33, 0], [45, -9]],                                      // …ouverte par le Pas du Chamois
      [[0, 24], [14, 38], [29, 43], [39, 33], [48, 18], [50, 3], [45, -9]],                  // le Mont Grelot, au milieu : on en fait le tour
      [[-30, -52], [-22, -60], [-14, -72], [-10, -84]],                                     // la Combe oubliée, bien cachée
      [[-87, -1], [-76, -2], [-68, 0], [-65, -14], [-62, -30], [-60, -46], [-55, -58], [-60, -66]],
      [[-83, 28], [-68, 26], [-62, 36], [-54, 48], [-42, 56], [-37, 66], [-41, 78]],
      [[17, 86], [20, 74], [42, 70], [57, 62], [68, 51], [74, 39], [76, 28], [75, 18], [75, 2], [73, -14], [69, -27], [68, -39], [58, -54], [41, -64], [22, -65], [19, -76], [21, -86]],
    ],
    lieux: [
      { id: 'arche_vent', nom: 'L’Arche du vent', x: -9, z: 1.4, r: 8, genre: 'arche' },
      { id: 'tombes_guet', nom: 'Les tombes du premier Guet', x: -14, z: -52, r: 10, genre: 'cimetiere' },
      { id: 'lac_gele', nom: 'Le Lac dormant', x: -21, z: 62, r: 10, genre: 'eau' },
      { id: 'combe', nom: 'La Combe oubliée', x: -35, z: -69, r: 9, genre: 'cache' },
      { id: 'nid', nom: 'Le nid de la Vouivre', x: 56, z: 43, r: 10, genre: 'nid' },
      { id: 'fort', nom: 'Le fort du Guet', x: 49, z: -30, r: 15, genre: 'fort' },
      { id: 'tour_givrelune', nom: 'La Veilleuse de Givrelune', x: 64, z: 1, r: 9, genre: 'veilleuse' },
    ],
    passages: [
      { vers: 'marais', x: -80.5, z: 12, yaw: E, r: 3.5, niveau: 5, nom: 'Marais de Tristelande' },
    ],
    veilleuse: { x: 64.5, z: -0.5, nom: 'La Veilleuse de Givrelune' },
    points: [
      { id: 'feu_froid_1', nom: 'Un feu éteint', action: 'Examiner', x: -57.4, z: -21 },
      { id: 'feu_froid_2', nom: 'Un feu encore tiède', action: 'Examiner', x: -36.4, z: -46.2 },
      { id: 'grotte_cerise', nom: 'L’abri sous la roche', action: 'Appeler Cerise', x: -50.6, z: 45 },
      { id: 'lanterne_1', nom: 'La lanterne du Relais', action: 'Allumer', x: -33.4, z: 11.6 },
      { id: 'lanterne_2', nom: 'La lanterne de l’Arche', action: 'Allumer', x: -4.6, z: -3.4 },
      { id: 'lanterne_3', nom: 'La lanterne du Tournant', action: 'Allumer', x: 14.6, z: -2.8 },
      { id: 'lanterne_4', nom: 'La lanterne du Fort', action: 'Allumer', x: 27.4, z: -22 },
      { id: 'tombe_premiere', nom: 'Une tombe à l’écart', action: 'Lire', x: -6.6, z: -58.2 },
      { id: 'gite_combe', nom: 'Une caisse pleine de bottes', action: 'Examiner', x: -32.6, z: -70.8 },
      { id: 'tour_de_garde', nom: 'Le tableau de garde', action: 'Lire', x: 33, z: -19.6 },
      // les pierres du vieux Grelot, de la plus basse à la plus haute
      { id: 'pierre_1', nom: 'Première pierre', action: 'Saluer', x: -51.7, z: 30.8 },
      { id: 'pierre_2', nom: 'Deuxième pierre', action: 'Saluer', x: -37, z: 45.8 },
      { id: 'pierre_3', nom: 'Troisième pierre', action: 'Saluer', x: -7.7, z: 56.2 },
      { id: 'pierre_4', nom: 'Quatrième pierre', action: 'Saluer', x: 18.1, z: 59.3 },
      { id: 'pierre_5', nom: 'Dernière pierre', action: 'Saluer', x: 42.8, z: 57.6 },
    ],
    objets: [
      { objet: 'meule', x: -25.4, z: 53 }, { objet: 'meule', x: -14, z: 61.4 }, { objet: 'meule', x: 1, z: 66 }, { objet: 'meule', x: 9.4, z: 56.4 }, { objet: 'meule', x: -28.4, z: 57.6 },
      { objet: 'braise_nid', x: 60.6, z: 46.4 },
      { objet: 'page_8', x: -11, z: -56 }, { objet: 'page_9', x: 53.4, z: -35.4 },
      // la fleur de givre pousse au pied des cristaux
      { objet: 'fleur_givre', x: -15.2, z: -5.6 }, { objet: 'fleur_givre', x: -23, z: -52.4 }, { objet: 'fleur_givre', x: -49.2, z: 46.2 }, { objet: 'fleur_givre', x: -30.4, z: 62.8 }, { objet: 'fleur_givre', x: -12, z: 67.6 }, { objet: 'fleur_givre', x: 33.4, z: -56.4 },
      { objet: 'lettre_lise', x: -6.6, z: 28.4 },            // entre les deux pierres du Pas du Chamois
      // là où la patrouille a campé, et une chez le yéti
      { objet: 'lettre_garde', x: 3.4, z: -12.6 }, { objet: 'lettre_garde', x: 8.6, z: -63.4 }, { objet: 'lettre_garde', x: 27.6, z: -52.4 }, { objet: 'lettre_garde', x: 31.4, z: -29.6 }, { objet: 'lettre_garde', x: 24.2, z: 64.4 }, { objet: 'lettre_garde', x: 8.6, z: 67.4 },
    ],
    coffres: [
      { id: 'cols_1', x: -36.4, z: 17.6 }, { id: 'cols_2', x: -19.4, z: -28 }, { id: 'cols_3', x: 3.4, z: 78.6 },
      { id: 'cols_4', x: 9, z: -76 }, { id: 'cols_5', x: 66.4, z: 15.4 },
      { id: 'cols_6', x: -50.5, z: -52 }, { id: 'cols_7', x: -11, z: 44 },            // sur les coulées
    ],
    caches: [
      { id: 'cols_combe', x: -39.6, z: -72 },                // au fond de la Combe oubliée
      { id: 'cols_glace', x: -30.6, z: 67.6 },               // de l'autre côté du lac dormant
      { id: 'cols_chamois', x: -3.6, z: 34 },                // dans le Pas du Chamois
      { id: 'cols_faille', x: 1.6, z: -25.4 },               // dans la Faille
      { id: 'cols_caserne', x: 59.5, z: -40.5 },                 // la caserne effondrée du fort
      { id: 'cols_oeufs', x: 63.4, z: 40 },                  // derrière le nid
      { id: 'cols_tombe', x: -22.4, z: -56.4 },              // la tombe sans nom
      { id: 'cols_veilleuse', x: 69.4, z: -5.4 },            // au pied de la dernière tour
    ],
    accessoires: [
      // ───── Le Relais du Grelot
      pose('hutte', -61.6, 24, N + 0.2, 1.1), pose('hutte', -66.4, 19, E - 0.3, 0.95), pose('tente', -50.6, 23.6, N - 0.6), pose('tente', -62.4, 4.8, S + 0.3),
      pose('feu_camp', -55.6, 17.8, 0, 1.2), pose('tronc_mort', -57.8, 16.8, 1.2, 0.7), pose('charrette', -51, 14.6, 0.6), pose('etal', -56.8, 23.8, N, 0.9),
      pose('tonneau', -64.4, 20.4), pose('tonneau', -63.6, 21.2, 0, 0.9), pose('caisse', -49.6, 17.4, 0.5), pose('banniere', -64.4, 7, E), pose('lanterne', -58.8, 9.6), pose('lanterne', -47, 13.8),
      pose('panneau', -49.4, 8.8, O - 0.2), pose('puits', -51.8, 5.6, 0, 0.9),
      ...arc('palissade', -56, 14, 14.4, 2.05, 2.85, 5), ...arc('palissade', -56, 14, 14.4, -2.75, -1.95, 5), ...arc('palissade', -56, 14, 14.4, 0.75, 1.45, 4),
      pose('arche', -77.6, 12, E), pose('panneau', -73.4, 15.4, O - 0.3), pose('lanterne', -72.6, 9.6),
      // ───── La vieille route : quatre lanternes éteintes
      pose('lanterne', -33.4, 12.6), pose('lanterne', -4.6, -4.4), pose('lanterne', 14.6, -1.8), pose('lanterne', 27.4, -23),
      pose('arche', -10.4, 1.2, E + 0.35, 1.5), pose('pierre_levee', -14.4, 6.6, 0.4, 0.9), pose('pierre_levee', -5.6, -7, 1, 0.8), pose('cristal', -16.6, -4.4, 0, 0.9),
      pose('charrette', 5.6, -10.4, 0.8), pose('caisse', 7.6, -12, 0.3), pose('banniere', 18.6, -8.4, O), pose('os', 13, -10),
      // ───── Les tombes du premier Guet
      ...ligne('tombe', -20.4, -53.4, -8.8, -56.4, 6, 0.25), ...ligne('tombe', -21, -57.4, -14.6, -59.4, 3, 0.25), pose('statue', -14.8, -56.2, 0.2, 1.2),
      pose('banniere', -19, -51.4, 0.4), pose('banniere', -10.4, -52.4, 0.2), pose('cristal', -24.6, -53.4), pose('feu_camp', -57.4, -22.2, 0, 0.8), pose('feu_camp', -36.4, -47.4, 0, 0.8), pose('tente', -39.6, -48.6, 0.8, 0.8), pose('feu_camp', -26, -38.4, 0, 0.8),
      pose('tombe', -6, -59.6, E, 0.9),                                                     // les autres regardent la vallée ; celle-ci, le soleil levant
      // ───── La veille morte, au nord
      pose('tente', 6, -62.4, 0.2), pose('tente', 12, -61.6, -0.3), pose('feu_camp', 9.4, -59), pose('banniere', 2.6, -59.6, 0.5), pose('caisse', 16.6, -59.4, 0.6),
      pose('cristal', 34.6, -57.4, 0, 1.1), pose('cristal', 29, -57, 0.6, 0.8), pose('colonne_brisee', 38.4, -50.6), pose('colonne_brisee', 26.6, -49.4, 0.7),
      // ───── La Combe oubliée
      pose('os', -33, -66), pose('os', -37, -65.4, 1, 1.2), pose('cristal', -41.6, -66.8, 0, 1.3), pose('cristal', -30.4, -73.4, 0.4), pose('tronc_mort', -43, -60, 1.2), pose('caisse', -31.4, -71.8, 0.5), pose('caisse', -33.8, -72.4, 1.3, 0.8),
      // ───── Le Lac dormant et ses yétis
      pose('barque', -29.4, 60.2, 2.6), pose('cristal', -13, 69, 0.4, 1.1), pose('cristal', -31.4, 64.4, 1, 0.9), pose('tronc_mort', -14, 53.6, 0.3), pose('os', -18, 57), pose('os', 3, 63.4, 0.7), pose('cage', 8.6, 65, 0.4),
      pose('cristal', -50.4, 47.4, 0.3, 0.8), pose('tombe', -9.4, 34.6, 0.5, 0.8), pose('pierre_levee', -9.6, 29.4, 0.5, 0.8), pose('pierre_levee', -3.4, 27.4, 1.3, 0.75),
      // ───── Les cinq pierres du vieux Grelot, le long de la route du sud
      pose('pierre_levee', -52.7, 31.6, 2.2, 0.5), pose('pierre_levee', -37.7, 46.7, 2.5, 0.5), pose('pierre_levee', -7.5, 55.1, 0, 0.5), pose('pierre_levee', 18.2, 58.2, 0.1, 0.5), pose('pierre_levee', 43.3, 58.6, -2.7, 0.55),
      // ───── La montée du sud et le nid
      pose('colonne', 26.6, 67, 0), pose('colonne_brisee', 33.4, 67, 0.5), pose('statue', 24, 60, 0.6), pose('os', 50.6, 47, 0.5, 1.5), pose('os', 59, 38.6, 1.4, 1.4), pose('os', 60.4, 48.6, 2.4, 1.3),
      pose('tronc_mort', 66, 46, 0.9, 1.1), pose('tronc_mort', 60.5, 53.6, -0.4, 1.1), pose('tronc_mort', 52, 55, 0.6, 1), pose('cristal', 66.8, 41, 0, 1.2), pose('cristal', 44.2, 39, 0.6, 0.9),
      // ───── Le fort du Guet : une grande cour vide, tout est rangé contre les murs (il faut de la place pour s'écarter du capitaine)
      pose('arche', 35.2, -23.5, -0.98, 1.1), pose('arche', 41, -43, 0.785, 1), pose('arche', 55.8, -15.8, 0.57, 1),
      ...arc('mur_ruine', 49, -30, 16.5, 0.8, 2.95, 7), ...arc('mur_ruine', 49, -30, 16.5, -2.25, -1.45, 5), ...arc('mur_ruine', 49, -30, 16.5, -0.8, 0.12, 5),
      pose('banniere', 38.9, -21.6, O), pose('banniere', 34.9, -27.6, O + 0.3), pose('tente', 60.5, -34.5, O - 0.4), pose('feu_camp', 59.4, -31), pose('tonneau', 61.8, -30.5, 0.5), pose('tonneau', 62.4, -29.2), pose('caisse', 45.5, -42.5, 0.5),
      pose('colonne_brisee', 38, -35), pose('colonne', 58.4, -20.4), pose('panneau', 33.6, -18.5, -2.55),
      // ───── La dernière Veilleuse
      pose('veilleuse', 64.5, -0.5, 0, 1.1), pose('statue', 58.6, 1.4, 1.2), pose('banniere', 60.6, -6.4, 0.4), pose('lanterne', 60.8, 11), pose('lanterne', 67.6, 11.4), pose('mur_ruine', 70.4, 0.6, E),
    ],
    evolutions: [
      { id: 'gamelle_cerise', si: 'c2', props: [pose('gamelle', -53.2, 17, 0, 1.4)], texte: 'Cerise a sa gamelle, au milieu du passage. C’est elle qui a choisi.' },
      { id: 'insignes', si: 'c3', props: [pose('insignes', -65, 11.6, E)], texte: 'Éloi a cloué les insignes sur une planche. Tout le monde peut les lire.' },
      { id: 'lanternes_du_col', si: 'c6', props: [pose('lanterne', -61.2, 19.6)], texte: 'Les lanternes du col brûlent. Barnabé les compte tous les soirs.' },
      { id: 'couvertures', si: 'c4', props: [pose('tas_peaux', -59.8, 6.8, 0.5)], texte: 'Des couvertures s’empilent devant la tente d’Éloi.' },
      { id: 'meules', si: 'c5', props: [pose('tonneau', -59.4, 21.9, 0.4, 0.8), pose('caisse', -58.3, 22.3, 0.7)], texte: 'Les meules de tomme sont rentrées. Barnabé les compte à voix haute.' },
      { id: 'botte', si: 'c12', props: [pose('lanterne', -62.8, 17.2)], texte: 'Barnabé a accroché une lanterne, pour ceux qui cherchent le chemin.' },
      { id: 'fete', si: 'c9', props: [pose('banniere', -53.4, 9.6, O), pose('banniere', -60.6, 11.8, E), pose('chandelles', -52.8, 19.4, 0.4), pose('lanterne', -52.6, 1.8)], texte: 'La montagne est dorée. Le relais a sorti ses bannières.' },
    ],
    arbresPoses: [
      { x: -47.6, z: 24, type: 'sapin', s: 1.5 }, { x: -66, z: 20.8, type: 'sapin', s: 1.4 }, { x: 0.8, z: 5.6, type: 'sapin', s: 1.4 }, { x: 58, z: 12.4, type: 'mort', s: 1.2 },
    ],
  },
};

/** L'ordre de l'histoire. */
export const ORDRE_ZONES = ['foret', 'marais', 'cols'];
