// L'équipement : le catalogue des objets, le sac, ce que le personnage porte, le butin des monstres.
// Un objet tient en quatre mots : { uid (son numéro, unique), base (sa ligne du catalogue), score, rarete }.
// Aucune 3D ici : l'affichage lit state.equipement, state.sac et state.butins.
//
// Pas de feuille de statistiques : les scores portés font la vie et les dégâts, l'arme surtout les dégâts, le reste surtout la vie
// (voir PROGRESSION dans data.js et forcesDe() dans niveaux.js). La « puissance » qu'on montre est la moyenne des deux. C'est tout.
import { BUTIN, SAC, SCORE, RARETES, RANGS, UTILE, RAISONS, PROGRESSION } from './data.js';
import { CLASSES } from './classes.js';
import { collide } from './map.js';
import { recalcule, scoreNormal } from './niveaux.js';
import { emit, fr } from './outils.js';

// ───────────────────────── Catalogue ─────────────────────────

/** Les 11 emplacements, dans l'ordre d'affichage. */
export const EMPLACEMENTS = ['tete', 'cou', 'epaules', 'dos', 'torse', 'mains', 'taille', 'jambes', 'pieds', 'arme', 'bouclier'];
export const NOMS_EMPLACEMENTS = {
  tete: 'Tête', cou: 'Cou', epaules: 'Épaules', dos: 'Dos', torse: 'Torse', mains: 'Mains',
  taille: 'Taille', jambes: 'Jambes', pieds: 'Pieds', arme: 'Arme', bouclier: 'Bouclier',
};

/** Les ensembles visuels : des pièces dessinées pour aller ensemble. Chaque classe en a trois, un par grande étape du voyage. */
export const ENSEMBLES = {
  depart: 'Départ', cuir: 'Cuir', mailles: 'Mailles', plaques: 'Plaques', affut: 'Affût', nuit: 'Nuit',
  laine: 'Laine', encre: 'Encre', givrelune: 'Givrelune', legende: 'Légende',
};
/** Les niveaux des monstres qui laissent chaque ensemble. Ils se chevauchent : on passe de l'un à l'autre pièce par pièce. */
const NIVEAUX = {
  depart: [0, 0], cuir: [1, 5], laine: [1, 5], mailles: [4, 10], affut: [4, 10], encre: [4, 10],
  plaques: [9, 15], nuit: [9, 15], givrelune: [9, 15], legende: [4, 15],
};

// Une ligne = un objet : ensemble, identifiant, nom, article (un, une, « un+ » et « une+ » au pluriel), phrase d'ambiance.
// L'identifiant est écrit dans les sauvegardes : on peut changer un nom ou une phrase, jamais un identifiant.
// `arc` et `baton` sont des armes, comme `arme` (les épées) : elles vont dans la même main.
const LISTE = {
  tete: [
    ['cuir', 'casque_cuir', 'Casque de cuir', 'un', 'Il sent encore le feu de bois et la pluie.'],
    ['mailles', 'coiffe_mailles', 'Coiffe de mailles', 'une', 'Elle tinte à peine quand on tourne la tête.'],
    ['plaques', 'heaume_acier', 'Heaume d’acier', 'un', 'Le monde y paraît plus étroit, et plus calme.'],
    ['affut', 'capuche_affut', 'Capuche d’affût', 'une', 'Elle laisse passer le vent, et garde les secrets.'],
    ['nuit', 'capuchon_nuit', 'Capuchon de nuit', 'un', 'Dessous, on ne voit que deux yeux, et encore.'],
    ['laine', 'bonnet_laine', 'Bonnet de laine', 'un', 'Trop chaud près du feu, parfait partout ailleurs.'],
    ['encre', 'chaperon_encre', 'Chaperon d’encre', 'un', 'Une tache sur le bord a la forme d’un oiseau.'],
    ['givrelune', 'couronne_givre', 'Bandeau de givre', 'un', 'Le froid y tient tout seul, sans jamais fondre.'],
  ],
  cou: [
    ['cuir', 'col_cuir', 'Col de cuir', 'un', 'Un peu raide au début, puis on l’oublie.'],
    ['mailles', 'gorgerin_mailles', 'Gorgerin de mailles', 'un', 'Froid le matin, tiède après une heure de marche.'],
    ['plaques', 'hausse_col_acier', 'Hausse-col d’acier', 'un', 'On se tient plus droit dès qu’on le ferme.'],
    ['affut', 'foulard_affut', 'Foulard d’affût', 'un', 'Remonté sur le nez, il cache la buée du souffle.'],
    ['nuit', 'col_nuit', 'Col de nuit', 'un', 'Doublé de plumes noires, une seule manque.'],
    ['laine', 'echarpe_laine', 'Écharpe de laine', 'une', 'Assez longue pour deux, si on se tient près.'],
    ['encre', 'medaillon_encre', 'Médaillon d’encre', 'un', 'Le verre contient une goutte qui ne sèche pas.'],
    ['givrelune', 'pendentif_givre', 'Pendentif de Givrelune', 'un', 'Il pèse un peu plus lourd les nuits claires.'],
  ],
  epaules: [
    ['cuir', 'epaulieres_cuir', 'Épaulières de cuir', 'une+', 'Les branches basses y ont laissé leurs griffures.'],
    ['mailles', 'epaulieres_mailles', 'Épaulières de mailles', 'une+', 'Chaque anneau a été refermé à la main, un soir d’hiver.'],
    ['plaques', 'epaulieres_acier', 'Épaulières d’acier', 'une+', 'La pluie y joue une petite musique.'],
    ['affut', 'epaulieres_affut', 'Mantelet d’affût', 'un', 'Cousu de feuilles mortes, il se tait en marchant.'],
    ['nuit', 'epaulieres_nuit', 'Épaulières de nuit', 'une+', 'La lune glisse dessus sans s’arrêter.'],
    ['laine', 'etole_laine', 'Étole de laine', 'une', 'Quelqu’un a brodé un prénom à l’intérieur.'],
    ['encre', 'epaulieres_encre', 'Collerette d’encre', 'une', 'Des mots minuscules courent le long de la couture.'],
    ['givrelune', 'epaulieres_givre', 'Épaulières de givre', 'une+', 'On dirait deux congères qui attendent le printemps.'],
  ],
  dos: [
    ['cuir', 'cape_laine', 'Cape de laine', 'une', 'Couverture la nuit, abri sous l’averse.'],
    ['mailles', 'cape_guet', 'Cape du guet', 'une', 'Elle a connu plus de nuits blanches que de batailles.'],
    ['plaques', 'cape_apparat', 'Cape d’apparat', 'une', 'Trop belle pour la boue, et pourtant la voilà.'],
    ['affut', 'cape_affut', 'Cape d’affût', 'une', 'Posée dans l’herbe, il faut la chercher longtemps.'],
    ['nuit', 'cape_nuit', 'Cape de nuit', 'une', 'Elle se confond avec l’heure la plus sombre.'],
    ['laine', 'cape_berger', 'Cape de berger', 'une', 'Elle a gardé une odeur d’agneau et de thym.'],
    ['encre', 'cape_encre', 'Cape d’encre', 'une', 'Les jours de pluie, elle déteint un peu sur les bottes.'],
    ['givrelune', 'cape_givre', 'Cape de Givrelune', 'une', 'Le vent la soulève, même quand il n’y en a pas.'],
  ],
  torse: [
    ['depart', 'tunique_toile', 'Tunique de toile', 'une', 'Reprisée aux coudes par quelqu’un qui t’aimait bien.'],
    ['cuir', 'plastron_cuir', 'Plastron de cuir', 'un', 'Il craque doucement quand on respire fort.'],
    ['mailles', 'cotte_mailles', 'Cotte de mailles', 'une', 'Lourde sur la chaise, plus légère une fois ceinturée.'],
    ['plaques', 'cuirasse_acier', 'Cuirasse d’acier', 'une', 'Le forgeron y a laissé son poinçon, tout petit, à l’intérieur.'],
    ['affut', 'veste_affut', 'Veste d’affût', 'une', 'Douze poches, et on oublie toujours la treizième.'],
    ['nuit', 'veste_nuit', 'Veste de nuit', 'une', 'Teinte trois fois, pour que le noir tienne.'],
    ['laine', 'robe_laine', 'Robe de laine', 'une', 'Les manches traînent un peu dans la soupe.'],
    ['encre', 'robe_encre', 'Robe d’encre', 'une', 'Ses marges sont pleines de notes, comme un vieux livre.'],
    ['givrelune', 'robe_givre', 'Robe de Givrelune', 'une', 'Tissée au sommet, là où l’hiver ne finit pas.'],
  ],
  mains: [
    ['cuir', 'gants_cuir', 'Gants de cuir', 'un+', 'Usés là où d’autres mains ont tenu l’épée.'],
    ['mailles', 'gants_mailles', 'Gants de mailles', 'un+', 'Avec eux, on ne cueille plus de fraises des bois.'],
    ['plaques', 'gantelets_acier', 'Gantelets d’acier', 'un+', 'Chaque doigt plie, même le plus petit.'],
    ['affut', 'gants_affut', 'Gants d’affût', 'un+', 'Deux doigts sont coupés, ceux qui tiennent la corde.'],
    ['nuit', 'gants_nuit', 'Gants de nuit', 'un+', 'Ils ne laissent aucune trace, sauf sur le pain.'],
    ['laine', 'mitaines_laine', 'Mitaines de laine', 'une+', 'Tricotées serré, avec une maille sautée au pouce.'],
    ['encre', 'gants_encre', 'Gants d’encre', 'un+', 'Le bout des doigts reste bleu longtemps après.'],
    ['givrelune', 'gants_givre', 'Gants de givre', 'un+', 'On y sent le froid du dehors, jamais celui du dedans.'],
  ],
  taille: [
    ['depart', 'ceinture_corde', 'Ceinture de corde', 'une', 'Un bon nœud vaut bien une boucle.'],
    ['cuir', 'ceinturon_cuir', 'Ceinturon de cuir', 'un', 'Un trou de plus a été percé pour les jours maigres.'],
    ['mailles', 'ceinture_mailles', 'Ceinture de mailles', 'une', 'Elle garde tout en place, même quand on court.'],
    ['plaques', 'ceinturon_acier', 'Ceinturon d’acier', 'un', 'Sa boucle se ferme d’un claquement net.'],
    ['affut', 'ceinture_affut', 'Ceinture d’affût', 'une', 'Elle porte de la ficelle, du sel et un vieux sifflet.'],
    ['nuit', 'ceinture_nuit', 'Ceinture de nuit', 'une', 'Sa boucle est noircie au feu pour ne pas briller.'],
    ['laine', 'cordon_laine', 'Cordon de laine', 'un', 'Trois brins tressés, un par saison passée dehors.'],
    ['encre', 'ceinture_encre', 'Ceinture d’encre', 'une', 'Une plume et un petit flacon y tiennent bien.'],
    ['givrelune', 'ceinture_givre', 'Ceinture de givre', 'une', 'Le nœud se refait tout seul quand on a froid aux doigts.'],
  ],
  jambes: [
    ['depart', 'braies_toile', 'Braies de toile', 'une+', 'Confortables, et déjà tachées d’herbe.'],
    ['cuir', 'jambieres_cuir', 'Jambières de cuir', 'une+', 'Les ronces y renoncent en premier.'],
    ['mailles', 'chausses_mailles', 'Chausses de mailles', 'une+', 'Il faut s’asseoir pour les enfiler, et un ami pour les nouer.'],
    ['plaques', 'jambieres_acier', 'Jambières d’acier', 'une+', 'On t’entend venir, et c’est parfois une politesse.'],
    ['affut', 'jambieres_affut', 'Jambières d’affût', 'une+', 'Renforcées aux genoux, là où l’on attend.'],
    ['nuit', 'jambieres_nuit', 'Jambières de nuit', 'une+', 'Souples et muettes, même dans les feuilles sèches.'],
    ['laine', 'braies_laine', 'Braies de laine', 'une+', 'Elles grattent le premier jour, puis on fait la paix.'],
    ['encre', 'jambieres_encre', 'Bas d’encre', 'un+', 'Un poème y descend jusqu’à la cheville.'],
    ['givrelune', 'jambieres_givre', 'Bas de givre', 'un+', 'La neige y tombe sans mouiller.'],
  ],
  pieds: [
    ['depart', 'bottes_usees', 'Bottes usées', 'une+', 'Elles connaissent mieux le chemin que toi.'],
    ['cuir', 'bottes_cuir', 'Bottes de cuir', 'une+', 'Graissées avec soin, elles passent les ruisseaux.'],
    ['mailles', 'bottes_mailles', 'Bottes de mailles', 'une+', 'Elles laissent dans la mousse une trace d’anneaux.'],
    ['plaques', 'solerets_acier', 'Solerets d’acier', 'un+', 'Faits pour tenir bon plutôt que pour danser.'],
    ['affut', 'bottes_affut', 'Bottes d’affût', 'une+', 'La semelle est de feutre, le pas est de brume.'],
    ['nuit', 'bottes_nuit', 'Bottes de nuit', 'une+', 'Elles savent où se poser avant toi.'],
    ['laine', 'chaussons_laine', 'Chaussons fourrés', 'un+', 'Faits pour une cabane, ils ont suivi quand même.'],
    ['encre', 'bottines_encre', 'Bottines d’encre', 'une+', 'Leurs talons ont usé bien des bibliothèques.'],
    ['givrelune', 'bottes_givre', 'Bottes de Givrelune', 'une+', 'Elles laissent des pas que la neige ne referme pas.'],
  ],
  arme: [
    ['depart', 'epee_emoussee', 'Épée émoussée', 'une', 'Elle a surtout coupé du pain, mais elle a du cœur.'],
    ['cuir', 'epee_chasse', 'Épée de chasse', 'une', 'Courte et franche, faite pour les sous-bois.'],
    ['mailles', 'epee_guet', 'Épée du guet', 'une', 'Des générations de veilleurs ont poli sa poignée.'],
    ['plaques', 'epee_chevalier', 'Épée de chevalier', 'une', 'On ne la tire pas sans une bonne raison.'],
  ],
  bouclier: [
    ['depart', 'bouclier_bois', 'Bouclier de bois', 'un', 'Taillé dans une porte qui ne servait plus.'],
    ['cuir', 'rondache_cuir', 'Rondache de cuir', 'une', 'Des couches de cuir collées, séchées tout un été.'],
    ['mailles', 'bouclier_ferre', 'Bouclier ferré', 'un', 'Son cercle de fer a déjà été redressé deux fois.'],
    ['plaques', 'ecu_acier', 'Écu d’acier', 'un', 'Posé debout, il fait un bon dossier au bivouac.'],
  ],
  arc: [
    ['depart', 'arc_noueux', 'Arc noueux', 'un', 'Une branche têtue, et une corde qui l’a convaincue.'],
    ['cuir', 'arc_frene', 'Arc de frêne', 'un', 'Il chante un peu quand on relâche la corde.'],
    ['affut', 'arc_affut', 'Arc d’affût', 'un', 'Long, patient, il ne craint que l’humidité.'],
    ['nuit', 'arc_nuit', 'Arc de nuit', 'un', 'On entend la flèche arriver, jamais partir.'],
  ],
  baton: [
    ['depart', 'baton_marche', 'Bâton de marche', 'un', 'Il sert à marcher. Pour le reste, il apprend.'],
    ['laine', 'baton_coudrier', 'Bâton de coudrier', 'un', 'Cueilli vert, il a gardé un bourgeon au bout.'],
    ['encre', 'baton_encre', 'Bâton du copiste', 'un', 'On y a gravé un alphabet que personne ne finit.'],
    ['givrelune', 'baton_givre', 'Bâton de Givrelune', 'un', 'Sa pierre garde un morceau de nuit d’hiver.'],
  ],
};

/**
 * Les pièces légendaires : elles ont un nom à elles et une histoire. Chefs, coffre rare et, très rarement, les plus forts des monstres.
 * emplacement (ou famille d'arme), classes (null : toutes), identifiant, nom, article, phrase, et la pièce à qui elle ressemble.
 */
const LEGENDES = [
  ['arme', ['soldat'], 'derniere_veille', 'Dernière Veille', 'une', 'Elle a tenu la porte une nuit entière. Au matin, elle était tiède.', 'epee_chevalier'],
  ['bouclier', ['soldat'], 'porte_matin', 'Porte-Matin', 'un', 'Chaque entaille dans le bois est un jour de plus.', 'ecu_acier'],
  ['torse', ['soldat'], 'cuirasse_premier_guet', 'Cuirasse du premier Guet', 'une', 'Cinq noms sont gravés dedans. Le tien aurait la place.', 'cuirasse_acier'],
  ['arc', ['rodeur'], 'murmure', 'Murmure', 'un', 'Il ne siffle pas. Il dit quelque chose, tout bas.', 'arc_nuit'],
  ['tete', ['rodeur'], 'capuche_sans_lune', 'Capuche sans lune', 'une', 'Sous elle, même l’ombre baisse les yeux.', 'capuchon_nuit'],
  ['pieds', ['rodeur'], 'pas_du_renard', 'Pas du renard', 'un+', 'Personne n’a jamais su dire d’où venaient ces bottes.', 'bottes_nuit'],
  ['baton', ['mage'], 'braise_mere', 'Braise-Mère', 'une', 'Un éclat de Veilleuse y dort encore. Il fait bon la tenir.', 'baton_givre'],
  ['torse', ['mage'], 'robe_cinq_feux', 'Robe des cinq feux', 'une', 'Cinq flammes brodées. Deux ont l’air de bouger.', 'robe_givre'],
  ['mains', ['mage'], 'gants_gardienne', 'Gants de la gardienne', 'un+', 'Ils se souviennent de gestes que tu n’as pas appris.', 'gants_givre'],
  ['dos', null, 'manteau_des_passeurs', 'Manteau des passeurs', 'un', 'Il a traversé l’eau plus souvent que la barque.', 'cape_guet'],
  ['cou', null, 'larme_de_suie', 'Larme de suie', 'une', 'Ce qui reste d’un feu, quand quelqu’un l’a aimé.', 'medaillon_encre'],
  ['taille', null, 'ceinture_isaure', 'Ceinture d’Isaure', 'une', 'Un nœud de marin, et trois sous cousus dans la doublure.', 'ceinture_affut'],
];

/** La famille d'une arme (ou d'un bouclier) et les classes qui savent la tenir. */
const LISTE_ARMES = ['arme', 'arc', 'baton'];
const FAMILLES = { arme: 'epee', arc: 'arc', baton: 'baton', bouclier: 'bouclier' };
const quiPorte = (ensemble, famille) => {
  if (!famille) return ensemble === 'depart' ? null : Object.keys(CLASSES).filter((c) => CLASSES[c].armures.includes(ensemble));
  return Object.keys(CLASSES).filter((c) => (famille === 'bouclier' ? CLASSES[c].bouclier : CLASSES[c].arme === famille));
};

/**
 * Le catalogue : OBJETS.casque_cuir → { id, nom, emplacement, ensemble, famille ('epee', 'arc', 'baton', 'bouclier' ou null),
 * classes (null : toutes), niveaux [min, max], comme (la pièce à qui une légendaire ressemble), article, genre ('m' ou 'f'), pluriel, texte }.
 */
export const OBJETS = {};
function inscrit(cle, ensemble, id, nom, a, texte, classes, comme = null) {
  const pluriel = a.endsWith('+'), genre = a.startsWith('une') ? 'f' : 'm', famille = FAMILLES[cle] || null;
  OBJETS[id] = {
    id, nom, emplacement: LISTE_ARMES.includes(cle) ? 'arme' : cle, ensemble, famille, classes: classes ?? (ensemble === 'legende' ? null : quiPorte(ensemble, famille)),
    niveaux: NIVEAUX[ensemble], comme, article: pluriel ? 'des' : a, genre, pluriel, texte: fr(texte),
  };
}
for (const cle of [...EMPLACEMENTS, 'arc', 'baton']) for (const [ensemble, id, nom, a, texte] of LISTE[cle]) inscrit(cle, ensemble, id, nom, a, texte);
for (const [cle, classes, id, nom, a, texte, comme] of LEGENDES) inscrit(cle, 'legende', id, nom, a, texte, classes, comme);

/** Cette classe sait-elle porter cet objet (ou cette ligne du catalogue) ? */
export function peutPorter(classe, objet) {
  const b = objet?.emplacement ? objet : baseDe(objet);
  return !!b && (!b.classes || b.classes.includes(classe));
}

// Un objet rare a appartenu à quelqu'un : son nom complet le dit. Toujours le même pour un même objet.
const MEMOIRES = ['du vieux gardien', 'de la passeuse', 'du dernier feu', 'des nuits blanches', 'du grand chêne', 'de l’autre rive', 'des hauts cols', 'du veilleur', 'de la route froide', 'du premier givre'];
/** Le nom à montrer : « Bottes de cuir », ou « Bottes de cuir de la passeuse » si l'objet est rare. */
export function nomObjet(objet) {
  const b = baseDe(objet);
  if (!b) return '';
  return objet.rarete === 'rare' ? `${b.nom} ${MEMOIRES[((objet.uid || 0) * 7 + (objet.score || 0)) % MEMOIRES.length]}` : b.nom;
}

/** La ligne du catalogue d'un objet (ou d'un identifiant), null si elle n'existe pas. */
export function baseDe(objet) {
  const id = typeof objet === 'string' ? objet : objet?.base;
  return typeof id === 'string' && Object.hasOwn(OBJETS, id) ? OBJETS[id] : null;
}

/** Le nom dans une phrase : « une cape de laine », ou « la cape de laine » avec defini = true. */
export function avecArticle(objet, defini = false) {
  const b = baseDe(objet);
  if (!b) return '';
  const nom = b.nom[0].toLowerCase() + b.nom.slice(1);
  if (!defini) return `${b.article} ${nom}`;
  if (b.pluriel) return `les ${nom}`;
  // l’épée, l’écu ; mais le heaume, le hausse-col : leur h empêche l'élision
  return /^[aeiouyéèê]/.test(nom) ? `l’${nom}` : `${b.genre === 'f' ? 'la' : 'le'} ${nom}`;
}

// ───────────────────────── Équipement et sac ─────────────────────────

const refus = (code) => ({ ok: false, code, reason: RAISONS[code] });
const equipementVide = () => Object.fromEntries(EMPLACEMENTS.map((e) => [e, null]));
/** Fabrique un objet avec un numéro neuf. */
export const nouvelObjet = (state, base, score, rarete = 'commun') => ({ uid: state.prochainUid++, base, score, rarete });

/**
 * Ce que valent les scores portés : { degats, vie }, deux moyennes où l'arme n'a pas la même part (PROGRESSION.arme). Un emplacement vide compte 0.
 * Un arc et un bâton se tiennent à deux mains : la main du bouclier ne compte pas, et les autres pièces pèsent un peu plus.
 */
export function scoresDe(equipement) {
  const arme = equipement?.arme, a = arme?.score || 0;
  let reste = 0;
  for (const e of EMPLACEMENTS) if (e !== 'arme') reste += equipement?.[e]?.score || 0;
  reste /= EMPLACEMENTS.length - (arme && !equipement.bouclier && ['arc', 'baton'].includes(baseDe(arme)?.famille) ? 2 : 1);
  const part = PROGRESSION.arme;
  return { degats: part.degats * a + (1 - part.degats) * reste, vie: part.vie * a + (1 - part.vie) * reste };
}
/** La puissance : la moyenne de ce que les scores valent pour les dégâts et pour la vie. */
export function puissanceDe(equipement) {
  const s = scoresDe(equipement);
  return (s.degats + s.vie) / 2;
}
/** La puissance arrondie, telle qu'on la montre. */
export const scoreGlobal = (equipement) => Math.round(puissanceDe(equipement));

/** Ce que porte un nouveau personnage (voir `depart` dans classes.js). */
export function equipementDepart(classe) {
  const equipement = equipementVide();
  for (const base of CLASSES[classe].depart) equipement[OBJETS[base].emplacement] = { base, score: SCORE.depart, rarete: 'commun' };
  return equipement;
}

/**
 * Remet de l'ordre dans un équipement et un sac venus d'ailleurs (sauvegarde, démo) : objets inconnus retirés,
 * numéros en double refaits, pièce au mauvais emplacement ou d'une autre classe remise dans le sac. Renvoie toujours des copies.
 * Sans équipement du tout, on reçoit celui du départ.
 */
export function rangeEquipement({ equipement, sac, prochainUid, classe = 'soldat' } = {}) {
  const estObjet = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const numero = (n) => Number.isInteger(n) && n > 0 && n < 1e9;
  const vus = new Set();
  let suivant = numero(prochainUid) ? prochainUid : 1;
  const lit = (brut) => {
    if (!estObjet(brut) || !baseDe(brut)) return null;
    const uid = numero(brut.uid) && !vus.has(brut.uid) ? brut.uid : 0;   // 0 : à numéroter plus bas
    if (uid) { vus.add(uid); suivant = Math.max(suivant, uid + 1); }
    // score illisible : mieux vaut un objet faible qu'un objet perdu
    const score = Number.isFinite(brut.score) ? Math.max(1, Math.min(9999, Math.round(brut.score))) : 1;
    const rarete = typeof brut.rarete === 'string' && Object.hasOwn(RARETES, brut.rarete) ? brut.rarete : 'commun';
    return { uid, base: brut.base, score, rarete };
  };
  const porte = equipementVide(), range = [];
  const source = estObjet(equipement) ? equipement : equipementDepart(classe);
  for (const e of EMPLACEMENTS) {
    const o = lit(source[e]);
    if (o && baseDe(o).emplacement === e && peutPorter(classe, o)) porte[e] = o;
    else if (o) range.push(o);
  }
  if (Array.isArray(sac)) range.push(...sac.map(lit).filter(Boolean));
  range.length = Math.min(range.length, SAC.places);
  for (const o of [...Object.values(porte), ...range]) if (o && !o.uid) o.uid = suivant++;
  return { equipement: porte, sac: range, prochainUid: suivant };
}

/** Un changement d'équipement n'est possible ni à terre, ni pendant la Charge ou le Tourbillon. En combat, oui. */
function empeche(state) {
  const h = state.hero;
  return !h.alive ? 'mort' : h.charge ? 'charge' : h.whirl ? 'canalise' : null;
}

/** À appeler après tout changement : sa force est refaite, et l'affichage le rhabille. */
function change(state, emplacement) {
  recalcule(state);
  emit(state, 'equip_change', { emplacement });
}

/** Porte un objet du sac. La pièce déjà portée prend sa place dans le sac (donc possible même sac plein). */
export function equiper(state, uid) {
  const code = empeche(state);
  if (code) return refus(code);
  const i = state.sac.findIndex((o) => o.uid === uid);
  if (i < 0) return refus('objet_absent');
  if (!peutPorter(state.hero.classe, state.sac[i])) return refus('pas_ta_classe');
  const objet = state.sac[i], { emplacement } = baseDe(objet), avant = state.equipement[emplacement];
  if (avant) state.sac[i] = avant; else state.sac.splice(i, 1);
  state.equipement[emplacement] = objet;
  change(state, emplacement);
  return { ok: true, objet, avant };
}

/** Enlève une pièce et la met dans le sac. */
export function retirer(state, emplacement) {
  const code = empeche(state);
  if (code) return refus(code);
  const objet = EMPLACEMENTS.includes(emplacement) ? state.equipement[emplacement] : null;
  if (!objet) return refus('emplacement_vide');
  if (state.sac.length >= SAC.places) return refus('sac_plein');
  state.equipement[emplacement] = null;
  state.sac.push(objet);
  change(state, emplacement);
  return { ok: true, objet };
}

/** Jette un objet du sac, pour de bon (c'est à l'affichage de demander confirmation). Une pièce portée ne se jette pas. */
export function jeter(state, uid) {
  const i = state.sac.findIndex((o) => o.uid === uid);
  if (i < 0) return refus('objet_absent');
  return { ok: true, objet: state.sac.splice(i, 1)[0] };
}

/** Écart de score avec la pièce portée : +3 = meilleur de 3. Marche aussi pour un objet encore au sol. null : objet inconnu. */
export function comparer(state, uid) {
  const la = (o) => o?.uid === uid;
  const objet = state.sac.find(la) || Object.values(state.equipement).find(la) || state.butins.flatMap((b) => b.objets).find(la);
  return objet ? objet.score - (state.equipement[baseDe(objet).emplacement]?.score || 0) : null;
}

// ───────────────────────── Butin ─────────────────────────

const parmi = (rng, table) => {
  const lignes = Object.entries(table);
  let part = rng.next() * lignes.reduce((s, [, poids]) => s + poids, 0);
  return (lignes.find(([, poids]) => (part -= poids) < 0) || lignes[0])[0];
};

/**
 * Tire un objet au hasard.
 * @param {{niveau: number, rarete?: string, emplacement?: string, classe?: string}} o avec `classe`, il est toujours portable par elle ;
 *   sans, il peut être pour n'importe qui
 */
export function tireObjet(state, { niveau = 1, rarete = 'commun', emplacement = null, classe = null } = {}) {
  const rng = state.rngButin, n = Math.max(1, Math.min(15, niveau));
  const qui = classe || rng.pick(Object.keys(CLASSES));
  const va = (o, legende) => (!emplacement || o.emplacement === emplacement) && peutPorter(qui, o)
    && (legende ? o.ensemble === 'legende' : o.ensemble !== 'legende' && o.niveaux[0] <= n && n <= o.niveaux[1]);
  let choix = Object.values(OBJETS).filter((o) => va(o, rarete === 'legendaire'));
  if (!choix.length) choix = Object.values(OBJETS).filter((o) => va(o, false));
  if (!choix.length) return null;                   // un bouclier pour un mage, par exemple
  // d'abord l'emplacement, puis la pièce : chaque emplacement a la même chance, l'arme deux fois plus si elle se tient à deux mains
  const places = [...new Set(choix.map((o) => o.emplacement))];
  if (!CLASSES[qui].bouclier && places.includes('arme')) places.push('arme');
  const place = rng.pick(places), base = rng.pick(choix.filter((o) => o.emplacement === place)).id;
  // comme deux dés qu'on additionne : le milieu sort souvent, les extrêmes rarement
  const score = scoreNormal(n) + RARETES[rarete].bonus + rng.int(0, SCORE.hasard) + rng.int(0, SCORE.hasard) - SCORE.hasard;
  return nouvelObjet(state, base, Math.max(1, score), rarete);
}

/** Donne un objet (quête, coffre). Si le sac est plein, il est posé aux pieds du personnage : rien ne se perd. */
export function donneObjet(state, objet) {
  if (!objet) return { ok: false };
  if (state.sac.length < SAC.places) { state.sac.push(objet); return { ok: true, objet, auSol: false }; }
  pose(state, state.hero, [objet], null).garde = true;               // celui-là attend le temps qu'il faut
  return { ok: true, objet, auSol: true };
}

/** Une place libre à côté du corps : ni dans un arbre, ni dans un rocher, ni dans la Blême, ni sur un autre butin, ni aux pieds de quelqu'un. */
function placeLibre(state, corps) {
  const { map, butins } = state, r = BUTIN.marge, tour = state.rngButin.range(0, Math.PI * 2);
  const libre = (x, z) => {
    let ok = Math.hypot(x, z) <= map.radius - r && !(map.brume?.dist(x, z) > -r) && butins.every((b) => Math.hypot(b.x - x, b.z - z) > 2 * r) && !state.pnj?.some((p) => Math.hypot(p.x - x, p.z - z) < BUTIN.gens);
    map.forNear(x, z, r + 1.5, (o) => { if (Math.hypot(o.x - x, o.z - z) < o.r + r) ok = false; });
    return ok;
  };
  for (let d = BUTIN.ecart; d < BUTIN.ecart + 3; d += 0.4) {
    for (let i = 0; i < 12; i++) {
      const a = tour + i * Math.PI / 6, x = corps.x + Math.sin(a) * d, z = corps.z + Math.cos(a) * d;
      if (libre(x, z)) return { x, z };
    }
  }
  return collide(map, { x: corps.x, z: corps.z }, r);
}

function pose(state, lieu, objets, fromId) {
  const b = { id: state.prochainButin++, ...placeLibre(state, lieu), objets, t: 0 };
  state.butins.push(b);
  emit(state, 'loot_drop', { id: b.id, x: b.x, z: b.z, objets: objets.slice(), fromId });
  return b;
}

/** Un monstre vient de mourir : il laisse peut-être quelque chose à côté de lui (voir RANGS dans data.js, et `butin` dans sa fiche). */
export function laisseButin(state, mob, table) {
  // Tirages faits avec state.rngButin, jamais state.rng : le butin ne change pas le déroulement des combats.
  const rng = state.rngButin, t = { ...RANGS[mob.rang].butin, ...table };
  if (rng.next() >= t.chance) return;
  const objets = [];
  for (let i = 0; i < t.n; i++) {
    const rarete = parmi(rng, t.raretes), moi = state.hero.classe, classe = rng.next() < UTILE ? moi : rng.pick(Object.keys(CLASSES).filter((c) => c !== moi));
    const o = tireObjet(state, { niveau: mob.niveau, rarete, classe });
    if (o) objets.push(o);
  }
  if (objets.length) pose(state, mob, objets, mob.id);
}

/** Le temps passe pour les butins au sol. */
export function stepButins(state, dt) {
  for (let i = state.butins.length - 1; i >= 0; i--) {
    if ((state.butins[i].t += dt) >= BUTIN.duree && !state.butins[i].garde) state.butins.splice(i, 1);
  }
}

/** Ce qui est posé au sol, pour la sauvegarde : fermer le jeu ne fait rien perdre. S'il y en a trop, d'abord ce qui attend (`garde`), puis le plus récent. */
export const noteButins = (butins) => butins.filter((b) => b.objets.length).sort((a, b) => !!b.garde - !!a.garde || b.id - a.id).slice(0, BUTIN.gardes).sort((a, b) => a.id - b.id).map(({ x, z, t, garde, objets }) => ({
  x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, t: Math.round(t), garde: !!garde, objets: objets.map(({ base, score, rarete }) => ({ base, score, rarete })),
}));
/** L'inverse : des butins venus d'une sauvegarde, avec des numéros neufs. Ce qui est illisible est laissé de côté. */
export function relitButins(state, brut) {
  const out = [];
  for (const b of Array.isArray(brut) ? brut.slice(0, BUTIN.gardes) : []) {
    if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.z) || !Array.isArray(b.objets)) continue;
    const objets = b.objets.filter((o) => o && baseDe(o) && Number.isFinite(o.score) && Object.hasOwn(RARETES, String(o.rarete)))
      .map((o) => nouvelObjet(state, o.base, Math.max(1, Math.min(9999, Math.round(o.score))), o.rarete));
    if (objets.length) out.push({ id: state.prochainButin++, x: b.x, z: b.z, objets, t: Math.max(0, Number(b.t) || 0), garde: b.garde === true });
  }
  return out;
}

const distance = (state, b) => Math.hypot(b.x - state.hero.x, b.z - state.hero.z);

/** Le butin le plus proche que le soldat peut ramasser d'où il est, ou null. */
export function butinProche(state) {
  let best = null, bd = BUTIN.portee;
  if (!state.hero.alive) return null;
  for (const b of state.butins) {
    const d = distance(state, b);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

/** Met un butin dans le sac. Ce qui ne rentre pas reste au sol. Renvoie { ok: true, objets } ou { ok: false, code, reason }. */
export function ramasser(state, id) {
  if (!state.hero.alive) return refus('mort');
  const i = state.butins.findIndex((b) => b.id === id), b = state.butins[i];
  if (!b) return refus('butin_parti');
  if (distance(state, b) >= BUTIN.portee) return refus('trop_loin');
  const place = SAC.places - state.sac.length;
  if (place <= 0) return refus('sac_plein');
  const objets = b.objets.splice(0, place);
  state.sac.push(...objets);
  if (!b.objets.length) state.butins.splice(i, 1);
  emit(state, 'loot_take', { id, objets, x: b.x, z: b.z });
  return { ok: true, objets };
}
