// Les gens du monde : qui ils sont, à quoi ils ressemblent, ce qu'ils disent quand ils n'ont rien à demander.
// Les textes des quêtes sont dans quetes.js. Une réplique = une à trois phrases courtes.
// {nom} devient le nom du personnage. Les espaces insécables (avant : ; ! ?) sont ajoutées toutes seules.
import { OBJETS, EMPLACEMENTS } from './objets.js';
import { fr } from './outils.js';

/** Soigne la typographie d'un texte, d'une liste ou d'une table entière : espaces insécables et apostrophes. */
export function typo(t) {
  if (typeof t === 'string') return fr(t).replace(/'/g, '’');
  if (Array.isArray(t)) return t.map(typo);
  if (t && typeof t === 'object') return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, typo(v)]));
  return t;
}

/** Une apparence, au format de perso.js, écrite dans l'ordre des rubriques. */
const tete = (genre, carrure, peau, visage, yeux, couleurYeux, sourcils, nez, bouche, cheveux, couleurCheveux, barbe = 'aucune', detail = 'aucun') => ({
  race: 'humain', genre, carrure, peau, visage, yeux, couleurYeux, sourcils, nez, bouche, cheveux, couleurCheveux, barbe, detail,
});

/**
 * Les personnages. `article` : comment on le nomme au milieu d'une phrase, si ce n'est pas son nom tel quel (voir vaVoir). `ensemble` : la tenue portée (voir ENSEMBLES dans objets.js), `sans` : les emplacements laissés vides, `plus` : des pièces d'un autre ensemble.
 * `nourrit` : la même personne vend à manger : ce qu'elle dit en montrant ce qu'elle a, puis une fois payée.
 * `achete` : cette personne rachète les objets du sac (une par refuge) : ce qu'elle dit en les regardant, puis une fois la vente faite.
 * `bavarde` : ce qu'ils disent. On prend le dernier groupe dont la condition est vraie (`apres` : une quête rendue), puis ses phrases à tour de rôle.
 */
export const PNJS = typo({
  // ───────────── Forêt de Chênebrume ─────────────
  tancrede: {
    nom: 'Tancrède', role: 'Gardien de la Veilleuse', zone: 'foret',
    // il perd les noms, jamais la gentillesse
    perso: tete('homme', 'fine', 'clair', 'long', 'tombants', 'bleu_clair', 'epais', 'busque', 'fine', 'longs', 'blanc', 'longue', 'rides'),
    ensemble: 'laine', sans: ['arme', 'bouclier'],
    bavarde: [
      { t: ['Quarante ans que je monte ces marches. Ou cinquante. Demande à… voyons, elle s’appelle… demande-lui.', 'Tu entends ? Non ? Moi non plus. Avant, la nuit, on entendait le feu.', 'J’avais un chien. Il répondait à tous les noms. C’était pratique.'] },
      { apres: 'f6', t: ['Adèle disait que je ronflais comme un bac qui racle. J’ai retrouvé ça ce matin.', 'Assieds-toi, {nom}. Je te parlais d’Adèle ? Je recommence, alors.'] },
      { apres: 'f9', t: ['Bonjour ! Belle flamme, hein ? Je ne sais plus qui l’a allumée, mais c’est du beau travail.', 'Tu es {nom}. Tu vois ? Et moi, je suis celui qui te dit bonjour. Ça me va très bien.', 'Perrine m’appelle Tancrède. C’est joli. Je crois que je vais le garder.'] },
      { apres: 'f15', t: ['« Au cas où la nuit viendrait… » Tiens, je la connais en entier, maintenant. Je me la chante pour faire venir le soir.', 'Tu es {nom}. Tu vois ? Et moi, je suis celui qui chante mal. Il paraît que ça se transmet.', 'Perrine m’appelle Tancrède. C’est joli. Je crois que je vais le garder.'] },
      { apres: 'c9', t: ['La jeune Lise m’a écrit. Elle me raconte mes propres histoires. Elle les raconte mieux que moi.'] },
    ],
  },
  brune: {
    nom: 'Sergente Brune', article: 'la sergente Brune', role: 'Commande le Guet, une jambe dans le plâtre', zone: 'foret',
    // des ordres, des phrases courtes, et un cœur qu'elle cache mal
    perso: tete('femme', 'large', 'hale', 'carre', 'amande', 'noisette', 'droits', 'droit', 'fine', 'tresse', 'brun_fonce', 'aucune', 'cicatrice_joue'),
    ensemble: 'mailles', sans: ['tete', 'bouclier'],
    bavarde: [
      { t: ['Je suis assise. Je déteste être assise.', 'Tu veux un conseil ? Regarde ce que tu frappes. Tu n’imagines pas le nombre de gens qui oublient.', 'Sept dorment encore sous les tentes. J’ai vérifié qu’ils respirent. Deux fois. Bon, neuf fois.'] },
      { apres: 'f8', t: ['Aubin m’a appris à tenir une épée. Je n’arrive pas à le détester. J’essaie.', 'Un capitaine qui éteint son propre feu. Il y a forcément une raison. Il a intérêt.'] },
      { apres: 'f9', t: ['Les autres se réveillent. Ils ont faim, ils râlent, ils cherchent leurs bottes. Je n’ai jamais rien entendu d’aussi beau.', 'Le médecin dit trois semaines. J’ai dit une. On négocie.'] },
      { apres: 'c9', t: ['Aubin est vivant. Le reste, on verra. … J’ai quelque chose dans l’œil, circule.'] },
    ],
  },
  perrine: {
    nom: 'Perrine Taloche', role: 'Cuisinière du Guet', zone: 'foret',
    // tout se mesure en repas
    perso: tete('femme', 'large', 'peche', 'rond', 'plisses', 'vert', 'arques', 'petit', 'large', 'chignon', 'roux', 'aucune', 'taches'),
    ensemble: 'depart', plus: ['gants_cuir'], sans: ['arme', 'bouclier'],
    achete: ['Pose ça là. Le cuir, je l’échange. Le fer, j’en fais des casseroles.', 'Marché conclu. Et mange quelque chose.'],
    nourrit: ['Le pain est d’hier, la soupe d’avant-hier. Personne n’en est mort, je les ai comptés.', 'Mange assis. Debout, ça ne compte pas.'],
    bavarde: [
      { t: ['Tu es maigre. Ce n’est pas un reproche, c’est un projet.', 'La soupe est prête. Elle est prête depuis hier. Elle n’en est que plus prête.', 'On ne sauve rien le ventre vide. J’ai essayé une fois, je me suis évanouie dans les navets.'] },
      { apres: 'f3', t: ['Trente-huit saucisses toujours dans la nature. Je ne dors pas bien.'] },
      { apres: 'f10', t: ['À quatre heures, je regarde vers le sentier. Par habitude.', 'Rangées par taille ! Même moi, je ne les range pas par taille.'] },
      { apres: 'f9', t: ['Sept réveillés d’un coup, et pas un qui ait dit merci pour la soupe. Tout est redevenu normal !', 'Je porte son bol à Tancrède tous les soirs. Tous les soirs il me demande mon nom. Tous les soirs j’en invente un nouveau, ça le fait rire.'] },
    ],
  },
  tableau_foret: { nom: 'Tableau du Guet', article: 'le tableau du Guet', role: 'Petits travaux, payés à la tâche', zone: 'foret', tableau: true, bavarde: [{ t: ['Des bouts de papier, quelques clous, et une recette de soupe que personne n’a demandée.'] }] },

  // ───────────── Marais de Tristelande ─────────────
  isaure: {
    nom: 'Isaure', role: 'Passeuse', zone: 'marais',
    // parle peu, compte tout, ment très mal quand il s'agit d'elle
    perso: tete('femme', 'fine', 'brun', 'anguleux', 'amande', 'gris', 'fins', 'droit', 'fine', 'mi_longs', 'noir'),
    ensemble: 'affut', sans: ['tete', 'arme', 'bouclier'],
    achete: ['Je passe les gens. Je passe aussi les affaires. Montre.', 'Le compte y est. J’ai recompté.'],
    nourrit: ['Poisson fumé. Je l’ai pêché, je l’ai fumé, je n’en mange plus.', 'Emballé. Ne le laisse pas près d’un feu follet.'],
    bavarde: [
      { t: ['L’eau est basse.', 'Une pièce par tête. Les chèvres paient demi-tarif.', 'Je ne m’ennuie pas. Je regarde l’eau. Ce n’est pas pareil.'] },
      { apres: 'm2', t: ['J’ai parlé hier. J’ai parlé aujourd’hui. Ça suffit pour le mois.', '« Pas elle. » Il disait ça à une marmite. J’aurais dû demander.'] },
      { apres: 'm6', t: ['Il y a du vent. Le ruban doit bouger. … C’est tout.', 'Tu peux t’asseoir. Je ne dirai rien, mais tu peux t’asseoir.'] },
      { apres: 'm11', t: ['Quatre cent douze. J’ai recompté. Deux fois.', 'Tu peux t’asseoir. Je ne dirai rien, mais tu peux t’asseoir.'] },
      { apres: 'm9', t: ['On voit le feu depuis l’eau. Je rame plus droit.'] },
    ],
  },
  firmin: {
    nom: 'Firmin Mauve', role: 'Herboriste, section poisons', zone: 'marais',
    // enthousiaste, surtout pour ce qui pourrait le tuer
    perso: tete('homme', 'fine', 'porcelaine', 'long', 'ronds', 'vert', 'arques', 'busque', 'souriante', 'ebouriffes', 'auburn', 'bouc', 'taches'),
    ensemble: 'laine', plus: ['gants_cuir', 'bottes_cuir'], sans: ['tete', 'dos', 'arme', 'bouclier'],
    bavarde: [
      { t: ['Ce champignon-là est mortel. Celui-là aussi. Celui-là, c’est mon déjeuner. Attends… non, c’est l’inverse.', 'Je tiens un registre de tout ce que j’ai goûté. Il y a des pages où l’écriture penche un peu.', 'Les gens disent que le marais sent mauvais. Les gens n’ont aucun vocabulaire.'] },
      { apres: 'm7', t: ['J’ai étiqueté les bouteilles. « Tarte aux prunes. » « Canards. » « Première neige. » Je n’ose plus rien boire ici.', 'Hermance m’a embrassé sur le front. Je vais bien. J’ai seulement oublié de respirer.'] },
      { apres: 'm14', t: ['Il reste une part de tarte. Je l’ai étiquetée. « Ne pas étudier. »', 'J’écoute les bouteilles, le soir. Il y en a une où quelqu’un cherche ses lunettes. Je cherche avec lui.'] },
      { apres: 'm8', t: ['Tu as vaincu le Roi Vesse. Je comprends, je comprends. … Il était splendide, non ?'] },
      { apres: 'c11', t: ['Alors, ma tisane ? On a vu des canards ? … J’avais dit trois minutes !', 'Mon registre a deux colonnes, maintenant : ce qui tue, et ce qui fait du bien. La deuxième est plus courte. Pour l’instant.'] },
    ],
  },
  hermance: {
    nom: 'Hermance', role: 'Gardienne de Tristelande', zone: 'marais',
    // vieille, vive, n'a peur de rien et surtout pas de la vérité
    perso: tete('femme', 'moyenne', 'clair', 'rond', 'plisses', 'bleu', 'fins', 'petit', 'pleine', 'chignon', 'blanc', 'aucune', 'rides'),
    ensemble: 'laine', plus: ['cape_guet'], sans: ['tete', 'epaules', 'arme', 'bouclier'],
    bavarde: [
      { t: ['Tu as les pieds mouillés. Tout le monde a les pieds mouillés. Assieds-toi quand même.', 'Un gardien, ça ne s’ennuie jamais. Ça oublie de s’ennuyer.', 'Une seule règle, ici : on ne court pas sur les pontons. Et on ne mange pas chez Firmin.'] },
      { apres: 'm3', t: ['Tu me regardes avec des yeux de veau depuis que tu sais. Arrête, je ne suis pas encore dans la soupe.', 'Adèle, tu dis ? La barque échouée, au sud-est, c’est la sienne. Elle m’a appris à ramer, avant qu’un garde de Chênebrume ne nous la vole.'] },
      { apres: 'm12', t: ['Oriane. Voilà quelqu’un qui savait dire non. J’aurais aimé boire un verre avec elle.', 'Adèle, tu dis ? La barque échouée, au sud-est, c’est la sienne. Elle m’a appris à ramer, avant qu’un garde de Chênebrume ne nous la vole.'] },
      { apres: 'm7', t: ['Gaspard. Il s’appelait Gaspard. On me l’a rapporté dans une bouteille d’apéritif. Il aurait adoré.'] },
      { apres: 'm9', t: ['Les gens montent s’asseoir près du feu, et chacun lui raconte une bêtise. Il a l’air d’aimer ça. Je mange un peu moins, moi. Je veux dire : lui.', 'J’ai donné mes lundis. Tu n’imagines pas comme la semaine est agréable.'] },
    ],
  },
  tableau_marais: { nom: 'Tableau des Pilotis', article: 'le tableau des Pilotis', role: 'Petits travaux, payés à la tâche', zone: 'marais', tableau: true, bavarde: [{ t: ['Le papier est humide. L’encre a coulé. Quelqu’un a écrit « au secours » et quelqu’un d’autre a corrigé l’orthographe.'] }] },

  // ───────────── Cols de Givrelune ─────────────
  barnabe: {
    nom: 'Barnabé Grelot', role: 'Aubergiste et muletier', zone: 'cols',
    // parle pour deux : lui, et sa mule
    perso: tete('homme', 'large', 'hale', 'rond', 'plisses', 'brun', 'epais', 'large', 'large', 'courts', 'gris', 'longue'),
    ensemble: 'cuir', sans: ['tete', 'arme', 'bouclier'],
    achete: ['Montrez, montrez ! Cerise porte, moi je paie. Elle trouve que c’est mal réparti.', 'Adjugé ! Cerise a soupiré. Chez elle, c’est un oui.'],
    nourrit: ['Fromage, pain, lard ! Cerise surveille le pain. Surtout le pain.', 'Et voilà ! Cerise vous regarde manger. C’est normal, ignorez-la.'],
    bavarde: [
      { t: ['Fermez la porte ! Ah, il n’y a pas de porte. Fermez votre manteau, alors.', 'Le col se passe en trois jours. Quatre si on parle à la mule. Je mets toujours cinq.', 'Ici, la neige a onze noms. Le plus poli, c’est « encore ».'] },
      { apres: 'c2', t: ['Cerise vous aime bien. Elle a regardé votre assiette sans rien voler, c’est presque une déclaration.', 'Elle a mangé l’autre botte. J’ai une paire, maintenant. Une paire de rien.'] },
      { apres: 'c12', t: ['La botte est clouée au-dessus de la porte. Enfin, là où il y aurait une porte. Cerise la surveille. Je surveille Cerise.', 'Quand le brouillard tombe, j’accroche une lanterne dehors. Ce n’est pas une botte, mais ça montre le chemin.'] },
      { apres: 'c9', t: ['Toute la montagne est dorée le soir. Cerise s’assied pour regarder. Une mule assise ! On vient de loin.'] },
    ],
  },
  eloi: {
    nom: 'Éloi', role: 'Dernier garde du col', zone: 'cols',
    // s'excuse d'être vivant, de moins en moins
    perso: tete('homme', 'fine', 'clair', 'ovale', 'tombants', 'noisette', 'fins', 'petit', 'fine', 'raie', 'blond', 'naissante'),
    ensemble: 'mailles', sans: ['tete', 'epaules'],
    bavarde: [
      { t: ['Pardon. Je suis dans le passage ? Pardon.', 'La nuit, je les entends faire leur ronde. Ils marchent au pas. Ils étaient nuls pour marcher au pas.'] },
      { apres: 'c3', t: ['J’ai cloué les insignes au-dessus de la porte. Barnabé leur dit bonjour chaque matin.', 'Je monte la garde. Personne ne me l’a demandé. C’est mieux comme ça.'] },
      { apres: 'c13', t: ['J’ai dormi neuf heures. C’était un ordre.', 'Je monte la garde. Personne ne me l’a demandé. C’est mieux comme ça.'] },
      { apres: 'c9', t: ['Quand le feu est reparti, là-haut, les pas se sont arrêtés. Ils dorment. Pour de vrai.', { si: 'c13', t: 'La sergente m’a répondu. Trois mots : « Bien reçu. Dors. » J’ai relu quatre fois.', sinon: 'La sergente m’a écrit. Elle dit que courir, parfois, c’est ce qui permet de prévenir les autres. J’ai relu quatre fois.' }] },
    ],
  },
  lise: {
    nom: 'Lise Vaur', role: 'Fille du capitaine', zone: 'cols',
    // droite, moqueuse, en colère contre ceux qu'elle aime
    perso: tete('femme', 'moyenne', 'clair', 'coeur', 'amande', 'vert', 'arques', 'petit', 'pleine', 'queue', 'chatain_clair', 'aucune', 'taches'),
    ensemble: 'cuir', sans: ['tete', 'bouclier'],
    bavarde: [
      { t: ['Je ne pleure pas. Il fait moins douze, ça coule tout seul.'] },
      { apres: 'c1', t: ['À sept ans, je voulais être gardienne. À huit, on m’a dit que je le serais. Ça change tout.', 'Tu as rencontré Isaure ? On a traversé sans un mot. C’était reposant.', 'Mon père range ses chaussettes par couleur. Elles sont toutes grises. Voilà l’homme qui a éteint trois feux.'] },
      { apres: 'c14', t: ['J’ai relu ma lettre. À huit ans, je n’avais pas prévu qu’une pirate a froid aux pieds.', 'Tu as rencontré Isaure ? On a traversé sans un mot. C’était reposant.', 'Mon père range ses chaussettes par couleur. Elles sont toutes grises. Voilà l’homme qui a éteint trois feux.'] },
      { apres: 'c7', t: ['On voit tout, d’ici. Le marais, la forêt. Je n’avais jamais vu d’où venait le noir.'] },
      { apres: 'c9', t: ['Ce soir, je lui raconte le jour où il a perdu son pantalon devant le conseil. Il va adorer cet homme.', 'Je garde le feu avec lui. Pas parce qu’on me l’a dit. Demain, je changerai peut-être d’avis. C’est tout l’intérêt.'] },
    ],
  },
  vaur: {
    nom: 'Aubin Vaur', role: 'Capitaine du Guet', zone: 'cols',
    perso: tete('homme', 'large', 'clair', 'carre', 'amande', 'vert', 'epais', 'droit', 'fine', 'courts', 'gris', 'courte', 'cicatrice_oeil'),
    ensemble: 'plaques', sans: ['tete', 'arme', 'bouclier'],
    bavarde: [
      { t: ['Je suis fatigué, recrue. Va, allume. Avant que j’aie peur.'] },
      { apres: 'c9', t: ['Bonjour. On m’a dit que je vous dois beaucoup. Je m’en souviendrai. … Pardon, c’est une plaisanterie qu’on m’a apprise.', 'La demoiselle raconte bien. Hier, c’était une histoire de chaussettes.'] },
    ],
  },
  tableau_cols: { nom: 'Tableau du Relais', article: 'le tableau du Relais', role: 'Petits travaux, payés à la tâche', zone: 'cols', tableau: true, bavarde: [{ t: ['« Perdu : mule, brune, mauvais caractère. » En dessous, une trace de dents.'] }] },
});

// ───────── Les nommer dans une phrase ─────────
/** « la sergente Brune », « Tancrède », « le tableau du Guet ». */
export const quiCest = (pnj) => PNJS[pnj]?.article || PNJS[pnj]?.nom || '';
/** « à la sergente Brune », « à Tancrède », « au tableau du Guet ». */
export const aQui = (pnj) => `à ${quiCest(pnj)}`.replace(/^à le /, 'au ');
/** Où envoyer le joueur : vaVoir('brune') → « Va voir la sergente Brune » ; vaVoir('tableau_foret', 'Retourne') → « Retourne au tableau du Guet ». */
export const vaVoir = (pnj, verbe = 'Va') => `${verbe} ${PNJS[pnj]?.tableau ? aQui(pnj) : `voir ${quiCest(pnj)}`}`;

/** Ce que porte un personnage : la même forme que l'équipement du joueur, prête pour createHumain ou createFigurant. */
export function tenueDe(pnj) {
  const p = PNJS[pnj], tenue = Object.fromEntries(EMPLACEMENTS.map((e) => [e, null]));
  if (!p || p.tableau) return tenue;
  const score = 10, met = (base) => { const o = OBJETS[base]; if (o) tenue[o.emplacement] = { base, score, rarete: 'commun' }; };
  for (const o of Object.values(OBJETS)) {
    if (o.ensemble === p.ensemble && !tenue[o.emplacement] && (!o.famille || o.famille === 'epee' || o.famille === 'bouclier')) met(o.id);
  }
  for (const base of p.plus || []) met(base);
  for (const e of p.sans || []) tenue[e] = null;
  return tenue;
}

/** Le carnet d'Aubin Vaur : neuf pages perdues sur la route. Celles du marais (3 à 7) font avancer l'histoire, les autres sont pour les curieux. */
export const PAGES = typo([
  null,
  { titre: 'Carnet, page 1', texte: 'Troisième nuit sans dormir. Tancrède m’a appelé par le nom de mon père, puis par celui de son chien. Il souriait. Je n’ai pas réussi à sourire.' },
  { titre: 'Carnet, page 2', texte: 'Trente écus pour de l’huile répandue. L’homme aux cinq doigts n’a pas posé de question. J’aurais bien aimé qu’il en pose une.' },
  { titre: 'Carnet, page 3', texte: 'On m’a toujours dit : le feu veut du bois et de l’huile. J’ai pesé le bois. J’ai mesuré l’huile. Il brûle trois fois trop longtemps pour ce qu’on lui donne.' },
  { titre: 'Carnet, page 4', texte: 'Relu le registre des gardiens. Vingt-deux noms. À côté de chacun, la même ligne : « A fini par ne plus répondre. » Personne n’a jamais trouvé ça étrange.' },
  { titre: 'Carnet, page 5', texte: 'C’est la mémoire. Voilà ce qu’il brûle. Un nom, un visage, une chanson. Il commence par les petites choses, et on croit qu’on vieillit.' },
  { titre: 'Carnet, page 6', texte: 'Le conseil a écrit le nom de la prochaine gardienne. J’ai lu trois fois. Ils n’ont même pas fait de faute à « Vaur ».' },
  { titre: 'Carnet, page 7', texte: 'Si je porte toutes les braises à la première tour, là-haut, elles se suffiront peut-être. Un seul feu, et plus personne dessous. Lise aura sa vie. Il faut que ce soit vrai.' },
  { titre: 'Carnet, page 8', texte: 'Ils m’ont suivi. Je leur avais ordonné de rester. Martin a dit : « On a mal entendu, mon capitaine. »' },
  { titre: 'Carnet, dernière page', texte: 'Les braises sont grises. J’ai froid. J’écris son nom sur ce qui me reste de papier, pour ne pas le perdre. Lise. Lise. Lise.' },
]);

/** Ce qu'on lit en touchant un lieu pour une quête, et ce qui s'affiche quand une Veilleuse se rallume. */
export const LECTURES = typo({
  tonneaux_vides: 'Fendus à la hache, un par un. L’huile a coulé dans la mousse. Tout autour, des empreintes de bottes. Beaucoup de bottes.',
  borne_nord: '« Ici, Tancrède a promis de veiller. » Et dessous, plus petit : « Ici, Adèle a bien ri. »',
  borne_est: '« Adèle, qui rame mieux qu’elle ne chante. »',
  borne_ouest: '« Si j’oublie tout, que ce soit elle en dernier. » Un ruban fané est noué autour de la pierre.',
  cloche: 'La cloche est fêlée. Elle sonne quand même, loin, par-dessus l’eau. Entre les tombes, quelque chose se recouche.',
  branche_rouge: 'Le ruban est redevenu rouge une fois sec. Il bat au vent avec tous les autres.',
  feu_froid_1: 'Les cendres sont froides. À côté, un trognon de pomme, et des pas légers qui montent.',
  feu_froid_2: 'Encore tiède. Quelqu’un a dessiné une tour dans la neige, puis l’a rayée.',
  grotte_cerise: 'Personne. De la paille, une carotte à moitié mangée, et des traces de sabots qui repartent sans se presser vers le relais.',
  terrier: 'Trente-huit saucisses, rangées par taille. À côté, un sifflet du Guet, une mitaine d’enfant, la moitié d’une carte. Rien n’est mordu.',
  empreintes: 'Une louve, seule. Elle est venue de la tour, elle a fait le tour des pierres dix fois, vingt fois. La mousse est usée jusqu’à la terre.',
  cages: 'Vide, et pas de serrure. Au fond, une couverture pliée et la moitié d’un pain. Quelqu’un était traité à peu près correctement, ici.',
  porte_tour: 'Des griffures sur la porte. Des dizaines, à hauteur de poignée. Il voulait entrer. Quelqu’un la tenait fermée, de l’intérieur.',
  tombe_chien: '« Ici dort Au-Pied. Il répondait à tous les noms, sauf au sien. » Devant, une gamelle, bien propre.',
  registre: 'Vingt et une fois la même ligne : « A fini par ne plus répondre. » Tout en haut, presque effacé, un premier nom. Il faut se pencher : « Oriane. A donné ce qu’elle a voulu. Enterrée à Givrelune, face au matin. »',
  coque_adele: 'L’oreille contre le bois. L’eau, le vent, et dessous, une voix qui fredonne, un peu fausse. Elle s’arrête au même endroit que lui.',
  terre_cuite: 'La boue a cuit en rond, dure comme une assiette. Autour, des traces de mains. Il a ramassé les braises sans gants, une par une. Il n’a pas tout retrouvé.',
  tour_de_garde: 'Le tour de garde, à la craie. Neuf noms, barrés l’un après l’autre. En dessous, un seul nom pour toutes les nuits à venir : « Vaur. »',
  tombe_premiere: '« Oriane, première gardienne. Un souvenir par soir, et c’est moi qui choisissais. Quand j’en ai eu assez, j’ai passé la lampe à qui la voulait. »',
  gite_combe: 'Quarante-trois bottes. Aucune ne va avec une autre, mais elles sont rangées par deux quand même, et cirées. Dans la plus vieille, un nom : « B. Grelot. »',
  pierre_1: 'Sous la neige, une grosse écriture : « Bonjour. C’est par là. »',
  pierre_2: '« C’est toujours par là. Avez-vous pensé au fromage ? »',
  pierre_3: '« Ici, j’ai demandé Jeanne en mariage. Elle a dit : on en reparle en bas. »',
  pierre_4: '« En bas, elle a dit oui. »',
  pierre_5: '« Voilà. Maintenant, retournez-vous, et regardez. »',
  lanterne_1: 'La mèche grésille, puis tient. On voit déjà un bout de route.',
  lanterne_2: 'La lumière passe sous l’Arche. Le vent a l’air de baisser la voix.',
  lanterne_3: 'Trois. Plus haut, dans la brume, un pas s’est arrêté.',
  lanterne_4: 'Quatre. Du relais jusqu’au fort, la vieille route est redevenue une route.',
  veilleuse_foret: 'La flamme de la lanterne saute dans la vasque et grandit d’un coup. Une à une, au loin, des lueurs bleues s’éteignent entre les arbres. Sous les tentes, quelqu’un tousse, et demande l’heure.',
  veilleuse_marais: 'Le feu prend doucement, comme on écoute. L’eau noire devient dorée. Sur tous les pontons de Tristelande, des portes s’ouvrent.',
  veilleuse_cols: 'Aubin pose ses deux mains au bord de la vasque. Il ne dit rien. La flamme monte, monte encore, et toute la montagne se retourne. Au loin, trois feux se répondent.',
});

/** Le début et la fin du chapitre. */
export const INTRO = typo([
  'Cinq grands feux, les Veilleuses, tiennent la Blême à distance : une brume froide qui vide ce qu’elle touche.',
  'Tu as rejoint le Guet il y a deux jours. On t’a donné une arme, une gamelle, et la dernière tente.',
  'Cette nuit, la Veilleuse de Chênebrume s’est éteinte.',
]);
export const FIN_CHAPITRE = typo({
  n: 1, titre: 'Fin du premier chapitre', sousTitre: 'Les Veilleuses',
  texte: [
    'Trois feux brûlent de nouveau : Chênebrume, Tristelande, Givrelune.',
    'Un vieil homme cherche son nom et n’en est pas malheureux. Une passeuse regarde un ruban bouger. Une fille raconte à son père qui il était.',
    'Au sud, deux Veilleuses veillent encore. L’une d’elles vient de vaciller.',
  ],
});

/** Remplace {nom} et choisit les phrases qui dépendent de l'histoire : { si: 'm7', t: '…', sinon: '…' }. */
export function dit(state, texte) {
  if (Array.isArray(texte)) return texte.map((t) => dit(state, t)).filter(Boolean);
  const t = texte && typeof texte === 'object' ? (state.quetes?.faites.includes(texte.si) ? texte.t : texte.sinon) : texte;
  return t ? t.replaceAll('{nom}', state.perso?.nom || 'recrue') : '';
}

/** Ce qu'un personnage dit quand il n'a rien à demander. `tour` change de phrase à chaque fois. */
export function bavardage(state, pnj, tour = 0) {
  const groupes = PNJS[pnj]?.bavarde || [];
  let g = groupes[0];
  for (const x of groupes) if (!x.apres || state.quetes?.faites.includes(x.apres)) g = x;
  return g ? dit(state, g.t[tour % g.t.length]) : '';
}
