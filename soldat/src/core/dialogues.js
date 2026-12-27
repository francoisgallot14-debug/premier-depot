// Les gens du monde : qui ils sont, à quoi ils ressemblent, ce qu'ils disent quand ils n'ont rien à demander.
// Les textes des quêtes sont dans quetes.js. Une réplique = une à trois phrases courtes.
// {nom} devient le nom du personnage, {grade} son grade au camp. Les espaces insécables (avant : ; ! ?) sont ajoutées toutes seules.
import { OBJETS, EMPLACEMENTS } from './objets.js';
import { vrai } from './conditions.js';
import { nomGrade } from './grades.js';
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
 * `bavarde` : ce qu'ils disent. On prend le dernier groupe dont la condition est vraie (`apres` : une condition, le plus souvent une quête rendue ; voir conditions.js), puis ses phrases à tour de rôle.
 * `enRoute` : ce qu'il dit quand il s'apprête à nous rejoindre au camp.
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
      { apres: 'g1', t: ['Tiens, un mur. Il était là, ce matin ? … Alors on avance bien, {nom}.', 'J’ai compté les tentes. Puis j’ai oublié combien. J’ai recompté, c’était agréable.', 'Tu entends ? Non ? Moi non plus. Avant, la nuit, on entendait le feu.'] },
      { apres: 'f6', t: ['Adèle disait que je ronflais comme un bac qui racle. J’ai retrouvé ça ce matin.', 'Assieds-toi, {nom}. Je te parlais d’Adèle ? Je recommence, alors.'] },
      { apres: 'f9', t: ['Bonjour ! Belle flamme, hein ? Je ne sais plus qui l’a allumée, mais c’est du beau travail.', 'Tu es {nom}. Tu vois ? Et moi, je suis celui qui te dit bonjour. Ça me va très bien.', 'Perrine m’appelle Tancrède. C’est joli. Je crois que je vais le garder.'] },
      { apres: 'm9', t: ['On m’a montré un deuxième feu, au sud. Je lui ai dit bonjour aussi. Il y a sûrement quelqu’un dessous.', 'Tu es {nom}. Tu vois ? Et moi, je suis celui qui te dit bonjour. Ça me va très bien.'] },
      { apres: 'f15', t: ['« Au cas où la nuit viendrait… » Tiens, je la connais en entier, maintenant. Je me la chante pour faire venir le soir.', 'Tu es {nom}. Tu vois ? Et moi, je suis celui qui chante mal. Il paraît que ça se transmet.', 'Perrine m’appelle Tancrède. C’est joli. Je crois que je vais le garder.'] },
      { apres: 'c9', t: ['La jeune Lise m’a écrit. Elle me raconte mes propres histoires. Elle les raconte mieux que moi.', 'Perrine m’appelle Tancrède. C’est joli. Je crois que je vais le garder.'] },
    ],
  },
  brune: {
    nom: 'Sergente Brune', article: 'la sergente Brune', role: 'Commande le Guet, une jambe dans le plâtre', zone: 'foret',
    // des ordres, des phrases courtes, et un cœur qu'elle cache mal
    perso: tete('femme', 'large', 'hale', 'carre', 'amande', 'noisette', 'droits', 'droit', 'fine', 'tresse', 'brun_fonce', 'aucune', 'cicatrice_joue'),
    ensemble: 'mailles', sans: ['tete', 'bouclier'],
    bavarde: [
      { t: ['Je suis assise. Je déteste être assise.', 'Tu veux un conseil ? Regarde ce que tu frappes. Tu n’imagines pas le nombre de gens qui oublient.', 'Sept dorment encore sous les tentes. J’ai vérifié qu’ils respirent. Deux fois. Bon, neuf fois.'] },
      { apres: 'f2', t: ['Ces peaux sentent le loup mouillé. C’est la plus belle décoration que j’aie jamais eue.', 'Sept dorment encore sous les tentes. J’ai vérifié qu’ils respirent. Deux fois. Bon, neuf fois.'] },
      { apres: 'g1', t: ['J’ai dormi cette nuit. Quatre heures d’affilée. Je ne savais plus que ça existait.', 'Un conseil : regarde ce que tu frappes. Tu n’imagines pas le nombre de gens qui oublient.'] },
      { apres: 'g3', t: ['Odon m’a demandé le mot de passe. Je n’en avais pas donné. Il l’avait oublié quand même.', 'On fait du bruit, maintenant. Un camp qui fait du bruit, c’est un camp qui va bien.'] },
      { apres: 'g5', t: ['Je m’ennuie d’avoir à me plaindre. Trouve-moi un problème, {grade}.', 'Il me faudrait une canne pour faire le tour de mon propre camp. Je n’ai jamais été aussi fière d’avoir mal.'] },
      { apres: 'f8', t: ['Aubin m’a appris à tenir une épée. Je n’arrive pas à le détester. J’essaie.', 'Un capitaine qui éteint son propre feu. Il y a forcément une raison. Il a intérêt.'] },
      { apres: 'f9', t: ['Les autres se réveillent. Ils ont faim, ils râlent, ils cherchent leurs bottes. Je n’ai jamais rien entendu d’aussi beau.', 'Le médecin dit trois semaines. J’ai dit une. On négocie.'] },
      { apres: 'm9', t: ['De la tour, on voit un deuxième feu, au sud. Odon lui crie « halte » tous les soirs.', 'Tristelande brûle de nouveau. J’ai ouvert la bonne bouteille. Enfin, la seule.'] },
      { apres: 'c9', t: [{ si: 'c19', t: 'Aubin est vivant. Le reste, on verra. … J’ai quelque chose dans l’œil, circule.', sinon: 'Trois feux. Alors tu l’as retrouvé. … Non, ne me dis rien debout. Assieds-toi d’abord.' }, 'On voit loin, la nuit, avec trois feux. Ça me donne des idées. Méfie-toi.'] },
    ],
  },
  perrine: {
    nom: 'Perrine Taloche', role: 'Cuisinière du Guet', zone: 'foret',
    // tout se mesure en repas
    perso: tete('femme', 'large', 'peche', 'rond', 'plisses', 'vert', 'arques', 'petit', 'large', 'chignon', 'roux', 'aucune', 'taches'),
    ensemble: 'depart', plus: ['gants_cuir'], sans: ['arme', 'bouclier'],
    achete: ['Pose ça là. Le cuir, je l’échange. Le fer, j’en fais des casseroles.', 'Marché conclu. Et mange quelque chose.'],
    nourrit: ['Le pain est d’hier, la soupe d’avant-hier. Personne n’en est mort, je les ai comptés.', 'Mange assis. Debout, ça ne compte pas.'],
    enRoute: 'Pars devant ! Je remets ma roue, je compte mes louches, et j’arrive.',
    bavarde: [
      { t: ['Tu es maigre. Ce n’est pas un reproche, c’est un projet.', 'La soupe est prête. Elle est prête depuis hier. Elle n’en est que plus prête.', 'On ne sauve rien le ventre vide. J’ai essayé une fois, je me suis évanouie dans les navets.'] },
      { apres: 'f3', t: ['Trente-neuf saucisses toujours dans la nature. Je ne dors pas bien.', 'Un feu, une marmite, des gens maigres. J’ai tout ce qu’il me faut.', 'Tu es maigre. Ce n’est pas un reproche, c’est un projet.'] },
      { apres: 'g3', t: ['Le petit Luc a mangé pour quatre. J’étais tellement contente que je l’ai resservi pour cinq.', 'Trente-neuf saucisses toujours dans la nature. Je ne dors pas bien.'] },
      { apres: 'f10', t: ['À quatre heures, je regarde vers le sentier. Par habitude.', 'Rangées par taille ! Même moi, je ne les range pas par taille.'] },
      { apres: 'f9', t: ['Sept réveillés d’un coup, et pas un qui ait dit merci pour la soupe. Tout est redevenu normal !', 'Je porte son bol à Tancrède tous les soirs. Tous les soirs il me demande mon nom. Tous les soirs j’en invente un nouveau, ça le fait rire.'] },
      { apres: 'm9', t: ['Tristelande m’a envoyé du poisson fumé. C’est gentil. C’est tout ce que j’ai à en dire.', { si: 'm14', t: 'J’ai refait la tarte de ma mère. Deux œufs. Et on n’a rien dit à mon père.', sinon: 'Je porte son bol à Tancrède tous les soirs. Tous les soirs il me demande mon nom. Tous les soirs j’en invente un nouveau, ça le fait rire.' }] },
      { apres: 'c9', t: ['Tu reviens de la montagne, et tu es toujours maigre. Le projet continue.', 'Le poisson fumé, j’ai fini par le mettre dans la soupe. C’est bon. Ne le dis pas à ceux du marais.'] },
    ],
  },
  colin: {
    nom: 'Colin Racine', role: 'Bûcheron, prudent', zone: 'foret',
    // a peur de tout ce qui bouge, donc il aime les arbres
    perso: tete('homme', 'large', 'hale', 'carre', 'ronds', 'brun', 'epais', 'large', 'large', 'ebouriffes', 'brun', 'longue'),
    ensemble: 'cuir', sans: ['tete', 'epaules', 'arme', 'bouclier'],
    enRoute: 'Vas-y, vas-y. Je te suis. De loin. C’est une technique.',
    bavarde: [
      { t: ['Chut ! Il est encore là. Je le sens. Il sent le cerf.', 'Je ne suis pas coincé. Je suis prudent, à un endroit précis.'] },
      { apres: 'g1:1', t: ['Un pieu, ça se plante droit. Ou presque. On dira que c’est le style.', 'Je surveille le camp de l’intérieur. C’est là qu’on surveille le mieux.'] },
      { apres: 'g1', t: ['Cette palissade tiendra cent ans. Ou jusqu’au prochain coup de vent. Ça dépend du vent.', 'J’ai compté mes doigts ce matin. Dix. Je compte tous les matins, c’est le métier.', 'Un arbre, ça ne court pas après les gens. On ne le dit pas assez.'] },
      { apres: 'g4', t: ['Ma tour ! Tu as vu ma tour ? Non, je ne suis pas monté dessus. J’ai le vertige.', 'J’ai compté mes doigts ce matin. Dix. Je compte tous les matins, c’est le métier.'] },
      { apres: 'g5', t: [{ si: 'mur:pierre', t: 'De la pierre… C’est très bien, la pierre. C’est froid, mais c’est très bien. J’ai fait les portes. En chêne.', sinon: 'Un rempart avec mes arbres ! Enfin, ils n’étaient pas à moi. On s’entendait bien, c’est tout.' }, 'Ma tour se voit depuis la cabane. J’ai demandé à quelqu’un d’aller vérifier.'] },
      { apres: 'm9', t: ['Ceux de Tristelande veulent un ponton neuf. J’ai demandé s’il y avait des bêtes. Ils ont ri. Je n’aime pas quand on rit.', 'De ma tour, on voit deux feux. On me l’a raconté. J’ai toujours le vertige.'] },
      { apres: 'c9', t: ['Les trois lanternes du rempart, c’est moi qui les ai accrochées. Sur une échelle, {nom}. Avec du vide dessous.', 'J’ai compté mes doigts ce matin. Dix. Je compte tous les matins, c’est le métier.'] },
    ],
  },
  mahaut: {
    nom: 'Mahaut Clavel', role: 'Forgeronne', zone: 'foret',
    // en colère contre le travail mal fait, surtout le sien
    perso: tete('femme', 'large', 'ambre', 'carre', 'amande', 'noir', 'droits', 'large', 'pleine', 'courts', 'noir', 'aucune', 'cicatrice_joue'),
    ensemble: 'depart', plus: ['gants_cuir', 'bottes_cuir'], sans: ['tete', 'arme', 'bouclier'],
    enRoute: 'Je récupère mon enclume et j’arrive. Non, ne m’aide pas. Tu la porterais mal.',
    bavarde: [
      { t: ['Recule. Non, approche. Non : ouvre cette cage, et ensuite, recule.', 'La clé ? Il n’y a pas de clé. Je l’ai fait sans clé. J’étais fâchée.'] },
      { apres: 'g2:2', t: ['Mon enclume, un feu, et personne pour me presser. Voilà.', 'Va dire à la sergente que je suis là. Si elle ne m’a pas déjà entendue.'] },
      { apres: 'g2', t: ['Un cadenas, ça se respecte. Un brigand, moins.', 'Touche cette enclume et je te forge un nez neuf. Bonjour, sinon.', 'Ici, on me demande de forger des louches. Des louches ! C’est merveilleux.'] },
      { apres: 'g4', t: ['Cent clous donnés, sept rendus tordus. J’ai ri toute la soirée.', 'Un cadenas, ça se respecte. Un brigand, moins.'] },
      { apres: 'g5', t: ['Écoute les portes. Tu n’entends rien ? Voilà. Le silence, c’est moi.', 'Brune commande. J’ai vérifié. Elle a raison plus souvent que moi, c’est agaçant.'] },
      { apres: 'm9', t: ['Tristelande me commande des hameçons. Des hameçons ! Je n’ai jamais rien forgé d’aussi petit. J’en ai déjà perdu douze.', 'Écoute les portes. Tu n’entends rien ? Voilà. Le silence, c’est moi.'] },
      { apres: 'c9', t: ['Les trois lanternes du rempart, j’en ai vérifié chaque clou. Elles seront encore là quand on ne le sera plus.', 'Brune commande. J’ai vérifié. Elle a raison plus souvent que moi, c’est agaçant.'] },
    ],
  },
  odon: {
    nom: 'Odon', role: 'Recrue, sursaute', zone: 'foret',
    perso: tete('homme', 'fine', 'peche', 'long', 'ronds', 'bleu', 'arques', 'droit', 'fine', 'mi_longs', 'chatain', 'aucune', 'taches'),
    ensemble: 'mailles', sans: ['tete', 'dos', 'bouclier'],
    enRoute: 'J’y vais ! J’y vais. Je reprends juste mon souffle. D’avance.',
    bavarde: [
      { t: ['Halte ! … Ah. C’est toi.'] },
      { apres: 'g3', t: ['Halte ! … Ah. C’est toi. Je m’entraîne.', 'Il fait moins noir, ici. Il fait noir quand même, mais entre nous.', 'Ysolde a plié ma tente. J’étais dedans.'] },
      { apres: 'f9', t: ['On voit la Veilleuse d’ici. Du coup, je n’ai plus peur du noir. J’ai peur du reste.', 'Le capitaine n’est pas là, alors c’est toi que je salue. Ça va, comme ça, le bras ?'] },
      { apres: 'm9', t: ['Deux feux, maintenant. J’ai crié « halte » au deuxième. Il n’a pas répondu, mais il n’a pas avancé.', 'J’ai un salut, maintenant. Un vrai. Regarde. … Attends, c’est l’autre bras.'] },
      { apres: 'c9', t: ['Trois feux ! Je les connais tous les trois. Je ne leur crie plus « halte ». Enfin, moins.', 'Je n’ai plus peur du noir. Il n’y en a presque plus.'] },
      { apres: 'poste:odon', t: ['Rien à signaler. Enfin, si : il fait noir. Mais on m’a dit que c’était normal.', 'J’ai dit « halte » à un loup. Il s’est arrêté ! Lui aussi, ça l’a surpris.'] },
      { apres: ['poste:odon', 'm9'], t: ['De mon relais, on voit les feux au loin. Je leur dis « halte » et bonne nuit.', 'J’ai dit « halte » à un loup. Il s’est arrêté ! Lui aussi, ça l’a surpris.'] },
    ],
  },
  ysolde: {
    nom: 'Ysolde', role: 'Recrue, range tout', zone: 'foret',
    perso: tete('femme', 'fine', 'dore', 'ovale', 'amande', 'noisette', 'fins', 'petit', 'fine', 'macarons', 'noir'),
    ensemble: 'cuir', sans: ['tete', 'bouclier'],
    enRoute: 'Je finis ce coin et j’arrive. On ne laisse pas un coin à moitié.',
    bavarde: [
      { t: ['Essuie tes pieds.'] },
      { apres: 'g3', t: ['Les tentes sont alignées. Sauf une. C’est la tienne. Je n’ai pas osé.', 'J’ai trouvé onze chaussettes. Aucune paire. Je n’accuse personne.', 'Odon crie « halte » en dormant. Je l’ai rangé plus loin.'] },
      { apres: 'f9', t: ['La lumière est revenue. On voit la poussière, maintenant. Enfin.', 'Un des réveillés a mis ses bottes sur son lit. Je lui ai expliqué. Longtemps.'] },
      { apres: 'm9', t: ['J’ai rangé le poisson fumé par taille. Perrine l’a remélangé. C’est la guerre. Une guerre propre.', 'Un des réveillés a mis ses bottes sur son lit. Je lui ai expliqué. Longtemps.'] },
      { apres: 'c9', t: ['Les trois lanternes du rempart sont à la même hauteur. J’ai vérifié avec une ficelle.', 'J’ai retrouvé la paire d’une chaussette. Je me suis assise un moment.'] },
      { apres: 'poste:ysolde', t: ['Ce sentier était plein de feuilles. Il ne l’est plus.', 'J’ai demandé à un loup de s’essuyer les pattes. Il est parti vexé.'] },
      { apres: ['poste:ysolde', 'm9'], t: ['Des gens repassent par ce sentier. Ils s’essuient les pieds. J’ai mis un écriteau.', 'J’ai demandé à un loup de s’essuyer les pattes. Il est parti vexé.'] },
    ],
  },
  petit_luc: {
    nom: 'Le petit Luc', article: 'le petit Luc', role: 'Recrue, pas petite', zone: 'foret',
    // une armoire de dix-huit ans, avec une tête de dix
    perso: tete('homme', 'large', 'brun', 'rond', 'ronds', 'brun', 'fins', 'petit', 'souriante', 'boucles', 'noir'),
    ensemble: 'laine', plus: ['bottes_cuir'], sans: ['tete', 'dos', 'arme', 'bouclier'],
    enRoute: 'Je viens. J’explique d’abord à la grenouille.',
    bavarde: [
      { t: ['Chut. Je compte.'] },
      { apres: 'g3', t: ['Mon frère s’appelle le grand Luc. Il m’arrive là.', 'Perrine m’a dit de finir la marmite. J’ai demandé laquelle.', 'J’ai porté l’enclume de Mahaut. Elle ne m’a pas crié dessus. On m’a dit que c’était rare.'] },
      { apres: 'f9', t: ['La grenouille de la mare chante mieux depuis que c’est allumé. Je suis allé lui dire.', 'Les réveillés sont maigres. Perrine m’a montré du doigt et elle leur a dit : voilà, c’est ça, le but.'] },
      { apres: 'm9', t: ['J’ai goûté le poisson fumé. Toute la caisse. Perrine avait l’air soulagée.', 'La grenouille de la mare chante mieux depuis que c’est allumé. Je suis allé lui dire.'] },
      { apres: 'c9', t: ['J’ai tenu l’échelle de Colin, pour les lanternes. Il dit que je la tenais trop bien. Elle ne touchait plus par terre.', 'Mon frère est venu. Le grand Luc. Il a dit que j’avais grandi. On a bien ri.'] },
      { apres: 'poste:petit_luc', t: ['Il est passé un loup. On s’est regardés. Il a préféré rentrer.', 'Je m’assois, je regarde, je me relève. C’est bien, comme travail.'] },
      { apres: ['poste:petit_luc', 'm9'], t: ['Des gens de Tristelande sont passés. Ils ont cru que le relais, c’était moi.', 'Je m’assois, je regarde, je me relève. C’est bien, comme travail.'] },
    ],
  },
  berthe: {
    nom: 'Berthe', role: 'Garde, vient de se réveiller', zone: 'foret',
    perso: tete('femme', 'moyenne', 'clair', 'rond', 'plisses', 'gris', 'epais', 'large', 'large', 'courts', 'gris', 'aucune', 'rides'),
    ensemble: 'mailles', sans: ['tete', 'pieds', 'bouclier'],
    bavarde: [
      { t: ['Je ferme l’œil avec trois tentes et un feu. Je le rouvre avec un rempart. J’ai dormi combien de temps ?', 'Tu n’aurais pas vu mes bottes ? Ysolde dit qu’elle les a « rangées ». Ça m’inquiète.', 'C’est toi, {nom} ? On m’a raconté. J’ai cru qu’on me racontait trois personnes.'] },
      { apres: 'm9', t: ['Toujours pas de bottes. Ysolde m’a proposé des chaussettes. Elle en a onze, et aucune paire.', 'Des gens de Tristelande sont venus nous saluer. Pieds nus, eux aussi. Enfin quelqu’un qui me comprend.'] },
      { apres: 'c9', t: ['J’ai dormi pendant ton premier feu. Les deux autres, je les ai vus s’allumer. Pieds nus, mais debout.', 'Les nouveaux m’appellent « l’ancienne ». J’ai dormi, c’est tout. J’ai dormi très longtemps.'] },
    ],
  },
  anselme: {
    nom: 'Gontran', role: 'Garde, encore un peu endormi', zone: 'foret',
    perso: tete('homme', 'moyenne', 'ebene', 'ovale', 'tombants', 'brun', 'droits', 'droit', 'pleine', 'boucles', 'noir', 'courte'),
    ensemble: 'mailles', sans: ['tete', 'epaules', 'bouclier'],
    bavarde: [
      { t: ['Je rêvais que quelqu’un construisait un mur. Toute la nuit, toc, toc, toc. C’était toi ?', 'Cinq minutes. Encore cinq minutes, et je monte la garde.', 'Le petit Luc m’a porté jusqu’au feu. Je crois qu’il ne s’en est pas rendu compte.'] },
      { apres: 'm9', t: ['J’ai monté la garde. Une nuit entière, debout. Bon, appuyé contre la tour. Mais debout.', 'Je rêve de poisson, maintenant. C’est la caisse. On la sent jusque sous ma tente.'] },
      { apres: 'c9', t: ['J’ai vu la montagne s’allumer. Je ne dormais pas. Berthe peut le jurer. Moi aussi, mais c’est moins sûr.', 'Cette nuit, j’ai fait la ronde. En entier. J’ai croisé Odon. On s’est dit « halte » en même temps.'] },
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
      { apres: 'm5', t: ['Un type est venu sur le ponton. Il voulait traverser. Comme ça, sans raison. Ça ne s’était pas vu depuis longtemps.', 'J’ai parlé hier. J’ai parlé aujourd’hui. Ça suffit pour le mois.'] },
      { apres: 'm6', t: ['Il y a du vent. Le ruban doit bouger. … C’est tout.', 'Tu peux t’asseoir. Je ne dirai rien, mais tu peux t’asseoir.'] },
      { apres: 'm11', t: ['Quatre cent douze. J’ai recompté. Deux fois.', 'Tu peux t’asseoir. Je ne dirai rien, mais tu peux t’asseoir.'] },
      { apres: 'm9', t: ['On voit le feu depuis l’eau. Je rame plus droit.', 'Les gens paient de nouveau. Ils parlent, aussi. Je préférais quand ils payaient.'] },
      { apres: 'c9', t: ['Trois feux dans l’eau, la nuit. Je passe entre. C’est joli. Ne le répète pas.', 'La fille à l’épée n’est pas repassée. Elle a trouvé mieux que mon bac. … Bien.'] },
    ],
  },
  firmin: {
    nom: 'Firmin Mauve', role: 'Herboriste, section poisons', zone: 'marais',
    // enthousiaste, surtout pour ce qui pourrait le tuer
    perso: tete('homme', 'fine', 'porcelaine', 'long', 'ronds', 'vert', 'arques', 'busque', 'souriante', 'ebouriffes', 'auburn', 'bouc', 'taches'),
    ensemble: 'laine', plus: ['gants_cuir', 'bottes_cuir'], sans: ['tete', 'dos', 'arme', 'bouclier'],
    bavarde: [
      { t: ['Ce champignon-là est mortel. Celui-là aussi. Celui-là, c’est mon déjeuner. Attends… non, c’est l’inverse.', 'Je tiens un registre de tout ce que j’ai goûté. Il y a des pages où l’écriture penche un peu.', 'Les gens disent que le marais sent mauvais. Les gens n’ont aucun vocabulaire.'] },
      { apres: 'm8', t: ['Tu as vaincu le Roi Vesse. Je comprends, je comprends. … Il était splendide, non ?', 'Deux voisins ont rouvert leurs volets. Ils me disent bonjour de loin. De très loin.'] },
      { apres: 'm7', t: ['J’ai étiqueté les bouteilles. « Tarte aux prunes. » « Canards. » « Première neige. » Je n’ose plus rien boire ici.', 'Hermance m’a embrassé sur le front. Je vais bien. J’ai seulement oublié de respirer.', { si: 'm8', t: 'Tu as vaincu le Roi Vesse. Je comprends, je comprends. … Il était splendide, non ?', sinon: 'Au sud, il pousse un champignon grand comme une maison. Je l’appelle le Roi Vesse. Je pense souvent à lui.' }] },
      { apres: 'm14', t: ['Il reste une part de tarte. Je l’ai étiquetée. « Ne pas étudier. »', 'J’écoute les bouteilles, le soir. Il y en a une où quelqu’un cherche ses lunettes. Je cherche avec lui.'] },
      { apres: 'm9', t: ['J’ai proposé mon remède à Basile. Il m’a demandé si je l’avais goûté. J’ai dit : justement. Il est reparti.', { si: 'm14', t: 'Il reste une part de tarte. Je l’ai étiquetée. « Ne pas étudier. »', sinon: 'Tu as vaincu le Roi Vesse. Je comprends, je comprends. … Il était splendide, non ?' }, { si: 'm7', t: 'Hermance m’a embrassé sur le front. Je vais bien. J’ai seulement oublié de respirer.', sinon: 'Les gens disent que le marais sent mauvais. Les gens n’ont aucun vocabulaire.' }] },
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
      { apres: 'm5', t: ['On m’a dit bonjour par une fenêtre. Je ne savais plus que cette fenêtre s’ouvrait.', 'Adèle, tu dis ? La barque échouée, au sud-est, c’est la sienne. Elle m’a appris à ramer, avant qu’un garde de Chênebrume ne nous la vole.'] },
      { apres: 'm12', t: ['Oriane. Voilà quelqu’un qui savait dire non. J’aurais aimé boire un verre avec elle.', { si: 'm5', t: 'On m’a dit bonjour par une fenêtre. Je ne savais plus que cette fenêtre s’ouvrait.', sinon: 'Adèle, tu dis ? La barque échouée, au sud-est, c’est la sienne. Elle m’a appris à ramer, avant qu’un garde de Chênebrume ne nous la vole.' }] },
      { apres: 'm7', t: ['Gaspard. Il s’appelait Gaspard. On me l’a rapporté dans une bouteille d’apéritif. Il aurait adoré.', 'On m’a dit bonjour par une fenêtre. Je ne savais plus que cette fenêtre s’ouvrait.'] },
      { apres: 'm9', t: ['Les gens montent s’asseoir près du feu, et chacun lui raconte une bêtise. Il a l’air d’aimer ça. Je mange un peu moins, moi. Je veux dire : lui.', 'J’ai donné mes lundis. Tu n’imagines pas comme la semaine est agréable.'] },
      { apres: 'c9', t: ['Trois feux. Le soir, on se fait signe, d’une tour à l’autre. Un feu, ça ne voit rien. Je fais signe quand même.', 'J’ai donné mes lundis. Tu n’imagines pas comme la semaine est agréable.'] },
    ],
  },
  basile: {
    nom: 'Basile Vanneau', role: 'Pêcheur, râle', zone: 'marais',
    // on l'entendait derrière ses volets avant de le voir ; il râle parce qu'il va mieux
    perso: tete('homme', 'fine', 'hale', 'long', 'plisses', 'gris', 'epais', 'busque', 'fine', 'courts', 'blanc', 'moustache', 'rides'),
    ensemble: 'laine', plus: ['bottes_cuir'], sans: ['tete', 'epaules', 'dos', 'arme', 'bouclier'],
    bavarde: [
      { t: ['J’avais fermé mes volets, en attendant que ça passe. C’est passé. Je ne sais plus quoi faire de ma colère.', 'C’est toi qui as sonné la cloche, l’autre nuit ? J’ai râlé. Et puis j’ai dormi. Ça ne m’était pas arrivé depuis l’hiver.', 'Il fume, ce feu. L’ancien fumait moins. … C’est le même ? Ah.'] },
      { apres: 'c9', t: ['Trois feux, maintenant. On n’y voit que trop. J’ai vu ma cuisine.', 'J’ai repris la pêche. Ça ne mord pas. Ça ne mordait pas avant non plus. Tout va bien.'] },
    ],
  },
  nanon: {
    nom: 'Nanon Bourriche', role: 'Vannière, tousse', zone: 'marais',
    // elle rit de tout, surtout de Basile
    perso: tete('femme', 'moyenne', 'peche', 'rond', 'amande', 'noisette', 'arques', 'petit', 'souriante', 'tresse', 'roux', 'aucune', 'taches'),
    ensemble: 'depart', plus: ['gants_cuir'], sans: ['tete', 'arme', 'bouclier'],
    bavarde: [
      { t: ['Bonjour, {grade} ! Voilà. J’avais envie de le dire à voix haute : il y a quelqu’un à qui dire bonjour.', 'C’est moi qui tousse. C’est l’humidité. Et c’est Basile qui râle. C’est l’humidité aussi.', 'Vingt ans qu’on habite porte à porte, Basile et moi. On vient de se dire nos noms.'] },
      { apres: 'c9', t: ['Je ne tousse plus. Basile s’est inquiété. Il a râlé, mais je l’ai vu s’inquiéter.', 'Je tresse des paniers pour ton camp. Un grand, pour le poisson. Et onze petits, pour des chaussettes. On ne m’a pas expliqué.'] },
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
      { apres: 'c3', t: ['Six insignes devant chez moi. Je leur dis bonjour chaque matin, un par un. C’est la moindre des choses.', 'Le Guet envoie quelqu’un, et c’est chez moi qu’on mange ! Je vais refaire l’enseigne. Enfin, faire l’enseigne.'] },
      { apres: 'c6', t: ['Quatre lanternes, et hier, un voyageur ! Un vrai ! Il a mangé, il a payé, il s’est plaint du froid. J’en aurais pleuré.', 'Le bon côté, avec quatre lanternes, c’est que ça se compte vite. Je recompte quand même.'] },
      { apres: 'c12', t: ['La botte est clouée au-dessus de la porte. Enfin, là où il y aurait une porte. Cerise la surveille. Je surveille Cerise.', 'Quand le brouillard tombe, j’accroche une lanterne dehors. Ce n’est pas une botte, mais ça montre le chemin.'] },
      { apres: 'c9', t: [{ si: 'c2', t: 'Toute la montagne est dorée le soir. Cerise s’assied pour regarder. Une mule assise ! On vient de loin.', sinon: 'Toute la montagne est dorée le soir. Je m’assieds dehors pour regarder. J’ai mis deux chaises. On ne sait jamais.' }, 'J’ai racheté des bols. Douze. On était trois. Je vois grand, ces temps-ci.'] },
    ],
  },
  eloi: {
    nom: 'Éloi', role: 'Dernier garde du col', zone: 'cols',
    // s'excuse d'être vivant, de moins en moins
    perso: tete('homme', 'fine', 'clair', 'ovale', 'tombants', 'noisette', 'fins', 'petit', 'fine', 'raie', 'blond', 'naissante'),
    ensemble: 'mailles', sans: ['tete', 'epaules'],
    bavarde: [
      { t: ['Pardon. Je suis dans le passage ? Pardon.', 'La nuit, je les entends faire leur ronde. Ils marchent au pas. Ils étaient nuls pour marcher au pas.'] },
      { apres: 'c3', t: ['J’ai cloué les insignes sur une planche, à l’entrée. Barnabé leur dit bonjour chaque matin.', 'Je monte la garde. Personne ne me l’a demandé. C’est mieux comme ça.'] },
      { apres: 'c6', t: ['Les lanternes éclairent la route jusqu’au fort. Je n’entends presque plus les pas, la nuit. Presque.', 'Je monte la garde. Personne ne me l’a demandé. C’est mieux comme ça.'] },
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
      { apres: 'c6', t: ['Il a vu les lanternes. Il sait que je suis là. Il peut commencer à préparer ses excuses.', { si: 'c14', t: 'J’ai relu ma lettre. À huit ans, je n’avais pas prévu qu’une pirate a froid aux pieds.', sinon: 'Mon père range ses chaussettes par couleur. Elles sont toutes grises. Voilà l’homme qui a éteint trois feux.' }] },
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
  terrier: 'Trente-neuf saucisses, rangées par taille. À côté, un sifflet du Guet, une mitaine d’enfant, la moitié d’une carte. Rien n’est mordu.',
  empreintes: 'Une louve, seule. Elle est venue de la tour, elle a fait le tour des pierres dix fois, vingt fois. La mousse est usée jusqu’à la terre.',
  cages: 'Vide, et pas de serrure. Au fond, une couverture pliée et la moitié d’un pain. Quelqu’un était traité à peu près correctement, ici.',
  cage_forge: 'Le cadenas est neuf, et solide. Celle qui est dedans t’explique où taper : c’est elle qui l’a forgé.',
  chantier_tour: 'Quatre madriers, cent clous, une échelle. De là-haut, on voit tout le camp, et la Blême tout autour. Et à l’est, dans un creux, une fumée. Ce n’est pas un feu du Guet.',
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
  texte: [                                         // trois paragraphes, cinq lignes : téléphone couché, un de plus et le bouton sort de l'écran
    'Trois feux brûlent de nouveau. Une passeuse regarde un ruban bouger. Une fille raconte à son père qui il était.',
    'À Chênebrume, trois lanternes brûlent au rempart. Une recrue reçoit une arme, une gamelle, et la dernière tente. Un vieil homme lui parle de toi.',        // les mots de l'INTRO : cette recrue, c'était nous
    'Au sud, deux Veilleuses veillent encore. L’une d’elles vient de vaciller.',
  ],
});

/** Remplace {nom} et {grade}, et choisit les phrases qui dépendent de l'histoire : { si: 'm7', t: '…', sinon: '…' }. */
export function dit(state, texte) {
  if (Array.isArray(texte)) return texte.map((t) => dit(state, t)).filter(Boolean);
  const t = texte && typeof texte === 'object' ? (vrai(state, texte.si) ? texte.t : texte.sinon) : texte;
  return t ? t.replaceAll('{nom}', state.perso?.nom || 'recrue').replaceAll('{grade}', nomGrade(state).toLowerCase()) : '';
}

/** Ce qu'un personnage dit quand il n'a rien à demander. `tour` change de phrase à chaque fois. */
export function bavardage(state, pnj, tour = 0) {
  const groupes = PNJS[pnj]?.bavarde || [];
  let g = groupes[0];
  for (const x of groupes) if (vrai(state, x.apres)) g = x;
  return g ? dit(state, g.t[tour % g.t.length]) : '';
}
