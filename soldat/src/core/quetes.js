// Les quêtes : ce qu'on demande, ce qu'on dit, ce qu'on gagne ; puis les règles qui les font avancer.
// Tout est dans des tables : on peut changer un texte, un nombre ou une récompense sans toucher au reste.
import { ZONES } from './zones.js';
import { PNJS, PAGES, LECTURES, FIN_CHAPITRE, typo, dit } from './dialogues.js';
import { xpQuete, gagneXp } from './niveaux.js';
import { baseDe, tireObjet, donneObjet } from './objets.js';
import { BESTIAIRE } from './bestiaire.js';
import { QUETES, vrai } from './conditions.js';
import { existe, posteDe, promotionPrete, surRenduCamp } from './camp.js';
import { emit } from './outils.js';

export { QUETES };

/** Les objets de quête : [au singulier, au pluriel]. Ils ne vont pas dans le sac, la quête les compte. */
export const OBJETS_QUETE = typo({
  buche: ['Bûche', 'Bûches'], peau: ['Peau de loup', 'Peaux de loup'], pieu: ['Pieu de chêne', 'Pieux de chêne'], madrier: ['Madrier', 'Madriers'], ferrure: ['Ferrure', 'Ferrures'], page: ['Page du carnet', 'Pages du carnet'], lanterne_adele: ['Lanterne d’Adèle', 'Lanterne d’Adèle'],
  saucisse: ['Saucisse de Perrine', 'Saucisses de Perrine'], bourse: ['Bourse du Guet', 'Bourse du Guet'], suif: ['Pain de suif', 'Pains de suif'],
  insigne_tordu: ['Insigne tordu', 'Insigne tordu'], jarre: ['Jarre d’huile', 'Jarres d’huile'],
  corde: ['Bout d’amarre', 'Bouts d’amarre'], clochette: ['Clochette pâle', 'Clochettes pâles'], ruban: ['Ruban de Josse', 'Ruban de Josse'],
  lueur: ['Lueur', 'Lueurs'], braises_marais: ['Braises de Tristelande', 'Braises de Tristelande'],
  grelot: ['Grelot de Cerise', 'Grelots de Cerise'], insigne: ['Insigne du Guet', 'Insignes du Guet'], toison: ['Toison de givre', 'Toisons de givre'],
  meule: ['Meule de tomme', 'Meules de tomme'], braise_nid: ['Braises de Givrelune', 'Braises de Givrelune'],
  croc: ['Croc bleui', 'Crocs bleuis'], ramure: ['Ramure pâle', 'Ramures pâles'], chapeau: ['Chapeau de vesse', 'Chapeaux de vesse'],
  goutte: ['Goutte noire', 'Gouttes noires'], corne: ['Corne givrée', 'Cornes givrées'],
  herbe_ours: ['Brin d’ail des ours', 'Brins d’ail des ours'], lettre_renart: ['Bourse et lettre de Renart', 'Bourse et lettre de Renart'],
  cloche_bac: ['Cloche du bac', 'Cloche du bac'], jarre_josse: ['Jarre de Josse', 'Jarre de Josse'],
  fleur_givre: ['Fleur de givre', 'Fleurs de givre'], lettre_lise: ['Lettre des huit ans', 'Lettre des huit ans'],
  lettre_garde: ['Lettre d’un garde', 'Lettres des gardes'], parchemin_regle: ['Feuille de la règle', 'Feuilles de la règle'],
});

/*
 * Une quête : donneur (qui la propose), rend (à qui on la rapporte), requiert (les quêtes à avoir rendues avant), si (une condition en plus, voir conditions.js).
 * niveau : le niveau conseillé. On peut la prendre avant ; un niveau de moins, c'est dur, deux de moins, c'est courageux.
 * part : l'expérience, en part du niveau où on la fait (0,3 = 30 % de ce qu'il faut pour monter).
 * histoire: true pour le fil principal.  camp: true : elle fait grandir le camp (plus de renommée, voir grades.js).  ordre: true si les buts se font dans l'ordre.
 * Un but : tuer | butin (tombe sur les monstres, `chance` sur 1) | ramasser (au sol) | parler | atteindre | activer.
 *   n : combien.  texte : la ligne affichée dans le suivi.  enfin: true : possible seulement quand tout ce qui précède est fait.
 *   zone : quand ce but se fait dans une autre zone que celle de la quête (`zone` de la quête : là où on la rend).
 *   unique : le nom d'une bête précise (« La Borgne ») ; les autres de son espèce ne comptent pas.
 *   indice : { x, z, r, nom } : le repère ne montre qu'un grand rond. L'endroit exact, on le trouve d'après la phrase ou le dessin.
 * recompense : choix (le joueur en prend un parmi ces emplacements) ou objets (combien, au hasard, pour sa classe) ; rarete.
 */
const LISTE = [
  // ═════════════════════════ Forêt de Chênebrume ═════════════════════════
  {
    id: 'f1', zone: 'foret', histoire: true, titre: 'Un petit feu', niveau: 1, requiert: [], donneur: 'tancrede', rend: 'tancrede', part: 0.4,
    buts: [{ type: 'ramasser', objet: 'buche', n: 4, texte: 'Ramasser des bûches autour de la clairière' }],
    textes: {
      propose: [
        'Ah, tu ouvres les yeux ! Doucement, Bertrand. … Tu n’es pas Bertrand ? Ce n’est pas grave, c’était un bon nom.',
        'La Veilleuse s’est éteinte cette nuit. Toute la patrouille dort, et ce n’est pas un vrai sommeil. Il n’y a que Brune et toi qui avez rouvert les yeux.',
        'La Blême descend déjà entre les arbres. Il nous faut un feu, même petit. Tu veux bien ramasser du bois ?',
      ],
      encours: 'Un feu, ça commence par une bûche. Regarde au bord de la clairière.',
      rendu: ['Voilà. Un petit feu ne remplace pas la grande, mais il ne demande rien à personne.', 'Va voir la sergente Brune, près des tentes. Elle crie, mais c’est sa jambe.'],
    },
    recompense: { choix: ['tete', 'mains', 'epaules'], rarete: 'commun' },
  },
  {
    id: 'f2', zone: 'foret', histoire: true, titre: 'Des loups, forcément', niveau: 1, requiert: ['f1'], donneur: 'brune', rend: 'brune', part: 0.4,
    buts: [{ type: 'butin', objet: 'peau', espece: 'loup', n: 3, chance: 1, texte: 'Rapporter des peaux de loup, au sud' }],
    textes: {
      propose: [
        'Toi. Debout, avec toutes tes jambes. C’est déjà plus que moi.',
        'Les loups viennent jusqu’aux tentes. La nuit où ils arrivent, la Veilleuse s’éteint. Je ne crois pas aux coïncidences.',
        'Il y en a trois, sur le sentier du sud. Trois peaux, et mes dormeurs auront chaud. Regarde-les bien dans les yeux. Enfin, après.',
      ],
      encours: 'Trois loups, sur le sentier du sud. Je compterais bien moi-même, mais on m’a interdit de me lever.',
      rendu: ['Des yeux creux, qui luisent bleu ? Les loups de Chênebrume ont les yeux jaunes.', 'La Blême les a vidés. Ils ne chassent pas. Ils ne savent plus qu’ils sont des loups.', 'Pose les peaux là, à côté de moi. … Attends. Tu sens ? De la soupe. Au sud. Dans cette forêt, une seule personne fait de la soupe.'],
    },
    recompense: { choix: ['arme', 'torse', 'jambes'], rarete: 'commun' },
  },
  {
    id: 'f3', zone: 'foret', histoire: true, titre: 'Quarante-deux saucisses', niveau: 1, requiert: ['f2'], donneur: 'perrine', rend: 'perrine', part: 0.4,
    buts: [{ type: 'butin', objet: 'saucisse', espece: 'renard', n: 3, chance: 1, texte: 'Reprendre les saucisses aux renards' }],
    textes: {
      propose: ['Quelqu’un ! Ne bouge pas. Tu es en vie ? Moi, oui. Ma roue, non.', 'Perrine Taloche, cuisinière du Guet. J’allais vous rejoindre, et des renards ont emporté mon chapelet de saucisses. Quarante-deux saucisses ! On n’abandonne pas quarante-deux saucisses.', 'Rapporte-m’en trois. Même mordillées. Surtout, ne me dis pas lesquelles.'],
      encours: 'Tu reviens sans saucisses ? Alors tu ne reviens pas vraiment.',
      rendu: ['Celle-ci a connu des jours meilleurs, mais elle est de la famille.', 'C’est drôle : ils ne les ont même pas mangées. Un renard qui vole sans manger, moi, ça me coupe l’appétit. Et rien ne me coupe l’appétit.', 'Votre camp, il a un feu ? Alors il a une cuisine. Pars devant, je remets ma roue et j’arrive.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'g1', zone: 'foret', histoire: true, camp: true, titre: 'Une palissade', niveau: 2, requiert: ['f3'], donneur: 'brune', rend: 'brune', part: 0.36, ordre: true,
    buts: [
      { type: 'tuer', espece: 'cerf', n: 1, texte: 'Chasser le cerf qui guette Colin, aux Coupes' },
      { type: 'parler', pnj: 'colin', n: 1, texte: 'Parler à Colin, le bûcheron', repliques: [
        'Il est parti ? Vraiment parti ? … J’inspectais ce chêne. Depuis hier. De très près.',
        'Brune veut des pieux ? J’en avais taillé plein, et puis la bête est arrivée. J’ai couru en les semant.',
        'Ramasse-les, moi, je prends ma hache. On se retrouve au camp. Pars devant. C’est important que tu partes devant.',
      ] },
      { type: 'ramasser', objet: 'pieu', n: 5, texte: 'Ramasser les pieux de Colin' },
      { type: 'activer', lieux: ['pieu_1', 'pieu_2', 'pieu_3', 'pieu_4', 'pieu_5'], nom: 'Palissade', n: 5, texte: 'Planter la palissade autour du camp' },
    ],
    textes: {
      propose: [
        'Un feu, des peaux, une cuisine. Il manque un mur. Là, n’importe qui peut entrer. La preuve, tu es là.',
        'Colin, le bûcheron, taille des pieux aux Coupes, à l’est. On ne l’a pas vu depuis hier. On l’a entendu, par contre.',
        'Va le chercher, prends ses pieux, et plante-les autour du camp. Moi, je dirige. Je suis très bonne à ça, assise.',
      ],
      encours: 'Cinq côtés, cinq pieux. Les piquets montrent où planter. Ne me déçois pas.',
      rendu: ['C’est penché. … C’est parfait. Un mur qui penche, c’est un mur qui a vécu.', 'Colin reste avec nous. Il dit que c’est pour les pieux. Moi, je dis que c’est pour la soupe.'],
    },
    recompense: { choix: ['epaules', 'pieds', 'taille'], rarete: 'soigne' },
  },
  {
    id: 'f4', zone: 'foret', histoire: true, titre: 'Des traces de bottes', niveau: 2, requiert: ['g1'], donneur: 'brune', rend: 'brune', part: 0.32,
    buts: [
      { type: 'activer', lieu: 'tonneaux_vides', nom: 'Tonneaux', n: 1, texte: 'Examiner la réserve d’huile' },
      { type: 'tuer', espece: ['brigand', 'brigand_archer'], n: 3, texte: 'Chasser les brigands' },
    ],
    textes: {
      propose: ['Une Veilleuse, ça boit de l’huile. La nôtre n’a pas été livrée depuis trois jours.', 'Va voir la réserve, au nord-est. Examine les tonneaux.', 'Et si quelqu’un traîne là-bas, demande-lui ce qu’il fait. Poliment, mais l’arme à la main.'],
      encours: 'La réserve est au nord-est, au bout du sentier. Des tonneaux, ça ne part pas tout seul.',
      rendu: ['Ouverts à la hache, et des traces de bottes ? Les loups ne portent pas de bottes. … Je leur dois des excuses.', 'Quelqu’un a voulu que le feu ait soif. Et quelqu’un a montré la réserve à ces brigands. Seul le Guet savait où elle était.'],
    },
    recompense: { choix: ['bouclier', 'mains', 'pieds'], rarete: 'soigne' },
  },
  {
    id: 'g2', zone: 'foret', histoire: true, camp: true, titre: 'La forgeronne', niveau: 3, requiert: ['f4'], donneur: 'brune', rend: 'brune', part: 0.3, ordre: true,
    buts: [
      { type: 'atteindre', lieu: 'bivouac', n: 1, texte: 'Trouver le bivouac des brigands, à l’est' },
      { type: 'activer', lieu: 'cage_forge', nom: 'Cage', n: 1, texte: 'Ouvrir la cage' },
      { type: 'parler', pnj: 'mahaut', n: 1, texte: 'Parler à Mahaut, la forgeronne', repliques: [
        'Trois jours. Trois jours là-dedans, à forger leurs cadenas.',
        'Celui de ma cage était très bien fait. C’est ça, le pire. Je n’arrive même pas à lui en vouloir.',
        'Un camp du Guet, avec un feu ? J’ai mon enclume, j’ai mon marteau. Pars devant, j’ai deux mots à dire à cette cage.',
      ] },
    ],
    textes: {
      propose: [
        'Des haches neuves, des cadenas. Ces brigands sont trop bien équipés. Quelqu’un leur forge tout ça, et je n’en connais qu’une : Mahaut.',
        'Elle ne travaillerait jamais pour eux. Pas de son plein gré.',
        'Ils ont un bivouac à l’est, après les Coupes. Si tu trouves une dame très en colère dans une cage, ouvre la cage. Et recule.',
      ],
      encours: 'À l’est, au bout du sentier des Coupes. Cherche une cage. Ou des gros mots.',
      rendu: ['Mahaut est arrivée ? Je l’ai entendue. On l’a tous entendue.', 'Elle a posé son enclume à côté de moi et elle a demandé qui commandait. J’ai dit : moi. Elle a dit : on verra. Je l’aime beaucoup.'],
    },
    recompense: { choix: ['arme', 'torse', 'mains'], rarete: 'soigne' },
  },
  {
    id: 'g3', zone: 'foret', histoire: true, camp: true, titre: 'Trois volontaires', niveau: 3, requiert: ['g2'], donneur: 'brune', rend: 'brune', part: 0.34,
    buts: [
      { type: 'parler', pnj: 'odon', n: 1, texte: 'Trouver Odon, à la tour, au nord', repliques: [
        'Halte ! Qui va là ? … Le Guet ? Oh, bon sang. J’ai dit « halte » à un arbre toute la nuit.',
        'Je me suis dit : une tour, c’est éclairé. Elle n’est pas éclairée.',
        'Il y a un camp, avec un feu ? J’y vais. En courant. Ce n’est pas de la peur, c’est de l’entraînement.',
      ] },
      { type: 'parler', pnj: 'ysolde', n: 1, texte: 'Trouver Ysolde, à la cabane, à l’ouest', repliques: [
        'Ne marche pas là, je viens de balayer.',
        'Je cherchais le Guet. J’ai trouvé une cabane, avec des années de poussière dedans. Je ne pouvais pas partir comme ça.',
        'Un camp ? Combien de tentes ? Et personne ne les aère ? … J’arrive.',
      ] },
      { type: 'parler', pnj: 'petit_luc', n: 1, texte: 'Trouver le petit Luc, à la Mare aux Lunes, au sud', repliques: [
        'Bonjour. C’est moi, le petit Luc. Oui, on me le dit souvent.',
        'Je compte les grenouilles. Il y en a une qui me regarde depuis ce matin. J’ai cru que c’était mon chef.',
        'C’est toi, mon chef ? Ah. D’accord. Je dis au revoir à la grenouille, et je viens.',
      ] },
    ],
    textes: {
      propose: [
        'On a un mur, une forge, une cuisine. Et pour tenir tout ça, on a toi, et une jambe. La mienne.',
        'Trois recrues devaient arriver la nuit où le feu s’est éteint. Elles se sont perdues. C’est leur premier jour, elles ont le droit.',
        'On a vu quelqu’un à la tour, quelqu’un à la cabane de Tancrède, quelqu’un à la Mare aux Lunes. Ramène-les-moi entiers. J’en ai besoin entiers.',
      ],
      encours: 'La tour au nord, la cabane à l’ouest, la mare au sud. Ça te fera visiter.',
      rendu: ['Odon a salué la marmite. Ysolde a refait mon lit pendant que j’étais dedans. Et le petit Luc… qui a décidé qu’il était petit ?', 'Un camp, ce n’est pas un mur. C’est des gens qui se plaignent au même endroit. On y est.'],
    },
    recompense: { choix: ['bouclier', 'jambes', 'tete'], rarete: 'soigne' },
  },
  {
    id: 'g4', zone: 'foret', histoire: true, camp: true, titre: 'Voir plus loin', niveau: 4, requiert: ['g3'], donneur: 'colin', rend: 'brune', part: 0.28,
    buts: [
      { type: 'ramasser', objet: 'madrier', n: 4, texte: 'Récupérer des madriers, au pied de la Veilleuse' },
      { type: 'parler', pnj: 'mahaut', n: 1, texte: 'Demander des clous à Mahaut', repliques: [
        'Des clous ? Combien ? « Assez », ce n’est pas un nombre.',
        'Voilà cent clous. Rapporte-moi les tordus. Ça me fait rire, les clous tordus.',
      ] },
      { type: 'activer', lieux: ['chantier_tour'], nom: 'Tour de guet', n: 1, enfin: true, texte: 'Monter la tour de guet, au nord du camp' },
    ],
    textes: {
      propose: [
        'J’ai passé une journée entière dans un arbre. On y voit très bien. Et j’ai pensé : si on faisait un arbre exprès ?',
        'Une tour de guet ! Il me faut quatre madriers. Il en reste au pied de la Veilleuse, d’un vieil échafaudage. C’est du chêne, ça s’est bonifié.',
        'Et des clous. Demande à Mahaut. Moi, je n’ose pas.',
      ],
      encours: 'Quatre madriers, des clous, et on monte. Enfin, toi, tu montes. Moi, j’ai déjà donné.',
      rendu: ['De la fumée, tout à l’est, dans un creux ? … Alors c’est là qu’ils se cachent.', 'Dis à Colin que sa tour est très bien. Dis-lui de loin, sinon il va vouloir en faire une deuxième.'],
    },
    recompense: { choix: ['dos', 'cou', 'pieds'], rarete: 'soigne' },
  },
  {
    id: 'f6', zone: 'foret', titre: 'Trois bornes', niveau: 3, requiert: ['g1'], donneur: 'tancrede', rend: 'tancrede', part: 0.16,
    buts: [{ type: 'activer', lieux: ['borne_nord', 'borne_est', 'borne_ouest'], nom: 'Bornes', n: 3, texte: 'Lire les trois bornes à voix haute' }],
    textes: {
      propose: ['Je perds des noms, {nom}. Tu vois, le tien, je l’ai encore. Mais il en manque, et je ne sais pas lesquels.', 'Quand j’étais jeune, j’ai gravé les plus importants sur trois bornes, au bord des sentiers.', 'Va les lire. À voix haute, s’il te plaît. Les noms aiment bien ça.'],
      encours: 'Une au nord, une à l’est, une à l’ouest. À voix haute, hein ?',
      rendu: ['Adèle. … Adèle ! Elle ramait comme personne, et elle chantait comme une porte.', 'Cinquante ans, {nom}. Comment peut-on égarer cinquante ans ?', 'Assieds-toi un peu. Je vais te parler d’elle, pendant que je l’ai.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'f11', zone: 'foret', titre: 'Un goût d’ail des ours', niveau: 4, requiert: ['f6', 'g3'], donneur: 'perrine', rend: 'perrine', part: 0.1,
    buts: [
      { type: 'ramasser', objet: 'herbe_ours', n: 4, texte: 'Cueillir l’ail des ours, au pied des vieux chênes' },
      { type: 'parler', pnj: 'tancrede', n: 1, enfin: true, texte: 'Porter la soupe à Tancrède', repliques: [
        'Ça sent… Attends. Ne dis rien.',
        { si: 'f9', t: 'Elle la faisait trop salée. Je ne sais plus qui. Mais toujours trop salée, et je disais toujours que c’était parfait.', sinon: 'Elle la faisait trop salée. Toujours. Et je disais toujours que c’était parfait.' },
        '… C’est parfait, {nom}.',
      ] },
    ],
    textes: {
      propose: ['Tancrède m’a parlé d’Adèle. Elle mettait de l’ail des ours dans la soupe. Cinquante ans qu’il n’en a pas mangé, et ça lui est revenu d’un coup.', 'Il en pousse au pied des vieux chênes, les énormes, ceux qu’on voit de loin. Cueille-m’en quatre brins.', 'La soupe est déjà chaude. Tu effeuilles l’ail dans son bol, tu touilles trois fois, et tu me racontes la tête qu’il a faite.'],
      encours: 'Les vieux chênes, les gros. Si ça sent la soupe au milieu de la forêt, c’est que tu y es.',
      rendu: ['Il a tout fini ? Et il a pleuré dedans ? Alors elle était assez salée.', 'Les noms, il les perd. Les goûts, non. Je vais cuisiner plus souvent ce qu’elle cuisinait.'],
    },
    recompense: { choix: ['mains', 'taille', 'cou'], rarete: 'soigne' },
  },
  {
    id: 'f7', zone: 'foret', titre: 'Des chandelles pour ce soir', niveau: 3, requiert: ['g2'], donneur: 'perrine', rend: 'perrine', part: 0.12,
    buts: [{ type: 'butin', objet: 'suif', espece: 'cerf', n: 3, chance: 0.9, texte: 'Récolter le suif des cerfs blêmis' }],
    textes: {
      propose: ['On n’y voit plus rien dès que le soir tombe. Il me faut des chandelles, donc du suif, donc un cerf. Plusieurs cerfs.', 'Attention : ceux-là ne broutent plus. Ils baissent la tête et ils foncent. Fais un pas de côté, et laisse-leur l’arbre.'],
      encours: 'Trois pains de suif. Pas un de moins, je compte mieux que les brigands.',
      rendu: ['Regarde-moi ça. Elles brûlent bleu une seconde, et puis jaune. Comme si le suif se souvenait.', 'Tiens, une pour toi. Ça ne fait pas fuir la Blême, mais ça fait du bien.'],
    },
    recompense: { choix: ['cou', 'dos', 'taille'], rarete: 'soigne' },
  },
  {
    id: 'f10', zone: 'foret', titre: 'Quatre-Heures', niveau: 3, requiert: ['g2'], donneur: 'perrine', rend: 'perrine', part: 0.12,
    buts: [
      { type: 'tuer', espece: 'renard', unique: 'Quatre-Heures', n: 1, indice: { x: 38, z: 31, r: 15, nom: 'Le coin de Quatre-Heures' }, texte: 'Débusquer Quatre-Heures, au sud-est' },
      { type: 'activer', lieu: 'terrier', nom: 'Tronc creux', n: 1, enfin: true, texte: 'Fouiller son tronc creux' },
    ],
    textes: {
      propose: ['Trois saucisses sur quarante-deux. Il m’en manque trente-neuf, et je sais qui les a.', 'Un renard gros comme un mouton. Il suivait ma roulotte depuis l’automne. Tous les jours, à quatre heures, il me chipait une croûte, tout content. Alors je l’appelle Quatre-Heures.', 'La nuit où tout s’est éteint, il a tout pris. Sans même me regarder.', 'Il vit au sud-est, avant les Pierres sourdes. Loin des sentiers. Cherche un tronc creux.'],
      encours: 'Au sud-est, avant les Pierres sourdes. Un tronc creux, et une odeur de saucisse. On ne peut pas se tromper.',
      rendu: ['Rangées par taille ? … Il ne savait plus à quoi ça sert. Mais il savait encore que c’était précieux.', 'J’ai retrouvé trente-neuf saucisses et je n’ai pas envie de rire. C’est malin.', 'J’en ai posé une au bord du sentier. Il est bientôt quatre heures. On ne sait jamais.'],
    },
    recompense: { choix: ['tete', 'epaules', 'torse'], rarete: 'soigne' },
  },
  {
    id: 'f16', zone: 'foret', titre: 'Un chien sans nom', niveau: 4, requiert: ['f11'], donneur: 'tancrede', rend: 'tancrede', part: 0.08,
    buts: [{ type: 'activer', lieu: 'tombe_chien', nom: 'Tombe', n: 1, indice: { x: -63, z: 27, r: 12, nom: 'Pas loin de la cabane' }, texte: 'Retrouver la tombe du chien de Tancrède' }],
    textes: {
      propose: ['J’avais un chien. Je l’ai enterré, ça, je m’en souviens : j’en ai encore mal au dos. Mais son nom…', 'C’était du côté de la cabane, à l’ouest. Sous un chêne énorme. Je voulais qu’il ait de l’ombre, et vue sur sa gamelle.', 'J’ai sûrement gravé quelque chose. Je grave toujours quelque chose.'],
      encours: 'Un gros chêne, pas loin de la cabane. Et une toute petite tombe. C’était un tout petit chien.',
      rendu: ['Au-Pied ! … Ah, mais voilà. Je criais : « Au-Pied, viens ici ! » Il ne savait plus quoi faire, le pauvre.', 'Douze ans, il m’a regardé comme si j’étais fou. Et il restait quand même.', 'Si je perds tout le reste, {nom}, garde-moi celui-là. Il me fait rire.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'f5', zone: 'foret', histoire: true, titre: 'Six-Doigts', niveau: 4, requiert: ['g4'], donneur: 'brune', rend: 'brune', part: 0.32,
    buts: [
      { type: 'activer', lieu: 'cages', nom: 'Cages', n: 1, texte: 'Regarder dans les cages du camp' },
      { type: 'tuer', espece: 'chef_brigand', n: 1, texte: 'Vaincre Renart Six-Doigts' },
      { type: 'butin', objet: 'bourse', espece: 'chef_brigand', n: 1, chance: 1, texte: 'Trouver qui l’a payé' },
    ],
    textes: {
      propose: ['Les brigands obéissent à Renart Six-Doigts. Il en a cinq, comme tout le monde, mais il compte mal.', 'Ta fumée, c’est son camp, tout à l’est, dans un creux. Il a des cages, à ce qu’on dit. Regarde s’il y a quelqu’un dedans. Et trouve qui l’a payé.'],
      encours: 'À l’est, dans le creux. À mi-combat, il sifflera de l’aide. Il n’est pas fier.',
      rendu: ['Cette bourse… C’est Perrine qui les coud. Pour le Guet. Rien que pour le Guet.', 'Et qu’a-t-il dit, avant de tomber ? « Il n’a pas marchandé. Il pleurait. » … Je n’aime pas ça du tout.'],
    },
    recompense: { choix: ['arme', 'torse', 'tete'], rarete: 'soigne' },
  },
  {
    id: 'g5', zone: 'foret', histoire: true, camp: true, titre: 'On déborde', niveau: 5, requiert: ['f5'], donneur: 'brune', rend: 'brune', part: 0.28,
    buts: [
      { type: 'ramasser', objet: 'ferrure', n: 4, texte: 'Prendre des ferrures au camp de Six-Doigts' },
      { type: 'activer', lieux: ['mur_1', 'mur_2', 'mur_3', 'mur_4', 'mur_5'], nom: 'Rempart', n: 5, enfin: true, texte: 'Monter le rempart, côté par côté' },
    ],
    textes: {
      propose: [
        'Compte les tentes. Maintenant, compte la place. Voilà. On déborde.',
        'On pousse les murs. Un vrai rempart, avec des portes. Colin a le bois. Pour les bras, le petit Luc en vaut quatre. Il manque le fer.',
        'Le camp de Six-Doigts est plein de ferrures. Prends-en quatre, il ne s’en servira plus. Ensuite, suis les piquets et monte les cinq côtés.',
      ],
      encours: 'Quatre ferrures, chez Six-Doigts. Puis les cinq côtés. Les piquets montrent où.',
      rendu: [{ si: 'poste:petit_luc', t: 'J’ai fait le tour. J’ai fait revenir le petit Luc de son relais, exprès pour ses épaules. Il est déjà reparti. Ne dis rien.', sinon: 'J’ai fait le tour. Assise sur les épaules du petit Luc. Ne dis rien.' }, 'Trois tentes et un feu froid. Tu t’en souviens ? Moi, oui. Je suis contente qu’on soit deux.'],
    },
    recompense: { choix: ['torse', 'mains', 'dos'], rarete: 'soigne' },
  },
  {
    id: 'f13', zone: 'foret', titre: 'Dans son dos', niveau: 4, requiert: ['f5'], donneur: 'brune', rend: 'brune', part: 0.08,
    buts: [{ type: 'ramasser', objet: 'lettre_renart', n: 1, indice: { x: -11, z: 67, r: 14, nom: 'Autour de la mare' }, texte: 'Trouver la cachette de Renart' }],
    textes: {
      propose: ['Au fond de la bourse, il y avait un bout de papier. L’écriture de Renart. Des bâtons, surtout.', '« Si je ne reviens pas : le veilleur de pierre regarde la mare. Moi, je regarde dans son dos. »', 'Un trésor de brigand, sûrement. Va voir. Ça m’énerve de ne pas savoir.'],
      encours: '« Le veilleur de pierre regarde la mare. Moi, je regarde dans son dos. » La mare, c’est au sud. Le reste, c’est toi.',
      rendu: ['Trente écus. Il n’en a pas dépensé un seul.', 'Et un mot : « On ne dépense pas l’argent d’un homme qui pleure. J’aurais dû lui demander pourquoi. »', 'Un brigand qui a des remords. Il ne manquait plus que ça. … Je garde la lettre. Ne le répète à personne.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'f14', zone: 'foret', titre: 'La ronde', niveau: 4, requiert: ['f5'], donneur: 'brune', rend: 'brune', part: 0.12,
    buts: [
      { type: 'atteindre', lieu: 'tour_chenebrume', n: 1, texte: 'Passer par la tour, au nord' },
      { type: 'atteindre', lieu: 'cabane', n: 1, texte: 'Passer par la cabane, à l’ouest' },
      { type: 'atteindre', lieu: 'mare', n: 1, texte: 'Passer par la Mare aux Lunes, au sud' },
    ],
    textes: {
      propose: ['Tu commandes la ronde, et tu ne l’as jamais faite. Ça me chiffonne. La nuit où tout s’est éteint, personne ne l’a faite non plus.', 'Tour, cabane, mare. Tu connais la route. Cette fois, personne à ramener : tu passes, tu regardes, tu reviens.', { si: 'f8', t: 'C’était la ronde d’Aubin. Tout seul, toutes les nuits. Je n’ai pas encore réussi à la donner à quelqu’un d’autre. Alors, juste une fois, fais-la pour lui.', sinon: 'D’habitude, c’est le capitaine qui s’en charge. Tout seul, toutes les nuits. Il n’est pas sous les tentes. Il a dû partir chercher de l’aide.' }],
      encours: ['La tour, la cabane, la mare. Dans l’ordre que tu veux.', { si: 'f8', t: 'Aubin, lui, finissait toujours par la mare.', sinon: 'Le capitaine, lui, finit toujours par la mare.' }],
      rendu: ['Rien à signaler ? Une forêt sans un bruit, moi, j’appelle ça un signalement.', { si: 'f8', t: 'Vingt ans qu’il faisait cette ronde. Il disait que ça lui vidait la tête. Et moi, je n’ai jamais demandé de quoi elle était pleine.', sinon: 'Et aucune trace du capitaine. … Vingt ans qu’il fait cette ronde. Il dit que ça lui vide la tête. Elle devait être bien pleine, ces temps-ci.' }],
    },
    recompense: { choix: ['pieds', 'jambes', 'dos'], rarete: 'soigne' },
  },
  {
    id: 'f8', zone: 'foret', histoire: true, titre: 'Le plus vieux loup', niveau: 5, requiert: ['g5'], donneur: 'brune', rend: 'brune', part: 0.28,
    buts: [
      { type: 'activer', lieu: 'porte_tour', nom: 'Porte', n: 1, texte: 'Examiner la porte de la tour, au nord' },
      { type: 'tuer', espece: 'croc_gris', n: 1, texte: 'Vaincre Croc-Gris dans sa tanière' },
      { type: 'butin', objet: 'insigne_tordu', espece: 'croc_gris', n: 1, chance: 1, texte: 'Voir ce qu’il gardait' },
    ],
    textes: {
      propose: ['Il reste un témoin. Croc-Gris, le plus vieux loup de la forêt. Il dormait au pied de la tour depuis quinze ans, et personne n’osait le déranger.', 'Passe d’abord à la tour. Regarde la porte, il y a peut-être une trace de lui. Puis sa tanière, au nord-ouest. Prends ton temps, et mets ce que tu as de mieux sur le dos.'],
      encours: 'Quand il hurle, sa meute arrive. Quand il bondit, sois ailleurs.',
      rendu: ['Un insigne du Guet. Tordu par des crocs. Alors c’était ça, les griffures : il a voulu entrer, et il a mordu celui qui éteignait le feu. Ce vieux loup gardait la tour mieux que nous.', 'Retourne-le. « A. V. » … Aubin. Aubin Vaur. Notre capitaine.', 'Des crocs n’éteignent pas un feu. Des mains, si.'],
    },
    recompense: { choix: ['arme', 'epaules', 'jambes'], rarete: 'rare' },
  },
  {
    id: 'f12', zone: 'foret', titre: 'La Borgne', niveau: 5, requiert: ['f8'], donneur: 'brune', rend: 'brune', part: 0.13, ordre: true,
    buts: [
      { type: 'activer', lieu: 'empreintes', nom: 'Empreintes', n: 1, texte: 'Relever des traces de louve, au sud-est' },
      { type: 'tuer', espece: 'loup', unique: 'La Borgne', n: 1, texte: 'Délivrer La Borgne' },
    ],
    textes: {
      propose: ['Croc-Gris avait une louve. La Borgne. L’œil, c’est moi. Le mollet, c’est elle. Depuis, on s’évite très poliment.', 'Cette nuit, on l’a entendue du côté des Pierres sourdes. Elle tourne en rond. Ça ne lui ressemble pas.', 'Relève ses traces, au sud-est. Et si la Blême l’a prise, ne la laisse pas comme ça. J’irais, si j’avais deux jambes.'],
      encours: 'Le sentier du sud-est, presque au bout. Suis les empreintes, et garde ton bouclier. Ou ce qui t’en tient lieu.',
      rendu: ['C’est fait. … Bon.', 'Elle gardait ces pierres comme lui gardait la tour. Chacun sa porte. Personne ne leur a jamais dit merci, à ces deux-là.', 'Si un jour j’ai un chien, il sera borgne.'],
    },
    recompense: { choix: ['arme', 'cou', 'mains'], rarete: 'rare' },
  },
  {
    id: 'f9', zone: 'foret', histoire: true, titre: 'La lanterne d’Adèle', niveau: 5, requiert: ['f8'], donneur: 'tancrede', rend: 'tancrede', part: 0.32,
    buts: [
      { type: 'butin', objet: 'jarre', espece: ['brigand', 'brigand_archer', 'chef_brigand'], n: 4, chance: 0.9, texte: 'Reprendre l’huile aux brigands' },
      { type: 'ramasser', objet: 'lanterne_adele', n: 1, texte: 'Trouver la lanterne dans la cabane de Tancrède' },
      { type: 'activer', lieu: 'veilleuse', nom: 'Veilleuse', n: 1, enfin: true, texte: 'Rallumer la Veilleuse de Chênebrume' },
    ],
    textes: {
      propose: ['Un insigne, une bourse, de l’huile volée… Je ne comprends pas tout. Mais je sais rallumer un feu.', 'Il faut quatre jarres d’huile. Ce qu’on a repris à Six-Doigts suffit pour nos lampes, pas pour elle. Les brigands en ont gardé.', 'Et il faut une braise : toutes celles de la tour ont disparu. Toutes, sauf une.', 'Adèle laissait toujours sa lanterne allumée dans notre cabane, à l’ouest. Elle disait : « Au cas où. » Je n’ai jamais demandé au cas où quoi.'],
      encours: 'De l’huile, la lanterne, et la tour, au nord. Je t’attends ici. Mes genoux n’aiment pas les marches.',
      rendu: ['Elle brûle. Tu sens ? L’air a de nouveau un goût.', 'Merci, {nom}. Tu vois, ton nom, je le tiens bien. C’est drôle… c’est le mien que je cherche, à présent.', 'Ne fais pas cette tête. Il finira par revenir. Il fait chaud, et quelqu’un m’apporte toujours de la soupe.', 'Va voir Brune. Elle regarde vers le sud. Quand elle regarde quelque part, quelqu’un fait ses bagages.'],
    },
    recompense: { choix: ['torse', 'bouclier', 'dos'], rarete: 'rare' },
  },

  // ═════════════════════════ Marais de Tristelande ═════════════════════════
  {
    id: 'm1', zone: 'marais', histoire: true, titre: 'La marmite qui luisait', niveau: 5, requiert: ['f9'], si: 'grade:5', donneur: 'brune', rend: 'isaure', part: 0.08,
    buts: [{ type: 'parler', pnj: 'isaure', n: 1, texte: 'Trouver Isaure, la passeuse', repliques: ['Une pièce par tête. … Émissaire du Guet ? Il y a encore un Guet, là-haut ? Alors demi-tarif. Comme les chèvres.', 'Toi, tu cherches quelqu’un. Ça se voit à tes pieds.'] }],
    textes: {
      propose: ['Ta première mission, {grade}. Un de nos dormeurs a vu Aubin partir vers le sud, la nuit où tout s’est éteint. Il portait une marmite de fer, et elle luisait.', 'Nos braises. Il va vers Tristelande. Là-bas, il y a un village sur pilotis, et personne ne traverse le marais sans Isaure, la passeuse. Commence par elle.', 'Écoute les gens, donne un coup de main. Ici, on tiendra : tu as bien construit. Et… ramène-le, {nom}. Entier, si possible. C’est mon ami.'],
      encours: 'La porte de Tristelande est tout au sud, après la mare. La Blême s’est écartée, on peut passer.',
      rendu: ['Un homme avec une marmite ? Il m’a payée trois fois le prix pour que je ne dise rien.', 'Alors je ne dis rien.'],
    },
    recompense: null,
  },
  {
    id: 'm2', zone: 'marais', histoire: true, titre: 'Le prix du silence', niveau: 5, requiert: ['m1'], donneur: 'isaure', rend: 'isaure', part: 0.28,
    buts: [{ type: 'butin', objet: 'corde', espece: 'grenouille', n: 5, chance: 0.8, texte: 'Reprendre les amarres aux goules-rainettes' }],
    textes: {
      propose: ['Se taire, c’est mon métier. Mais on peut échanger.', 'Des goules-rainettes ont avalé les amarres de mon bac. Rapporte-moi cinq bouts de corde, et la mémoire me reviendra peut-être.'],
      encours: 'Elles sautent. Le rond par terre, c’est là qu’elles tombent. N’y sois pas.',
      rendu: ['Bien. Un nœud à chaque bout, et mon bac tient.', 'Il avait les mains brûlées jusqu’aux poignets. Il parlait à la marmite. Il disait : « Pas elle. » Toute la traversée.', 'Et il a perdu des feuilles. Un carnet. Le vent les a prises. Je n’ai pas couru. Je ne sais pas lire, et je ne voulais pas que ça se sache.'],
    },
    recompense: { choix: ['pieds', 'taille', 'mains'], rarete: 'soigne' },
  },
  {
    id: 'm4', zone: 'marais', titre: 'Ce qui ne tue pas', niveau: 6, requiert: ['m1'], donneur: 'firmin', rend: 'firmin', part: 0.12,
    buts: [
      { type: 'ramasser', objet: 'clochette', n: 6, texte: 'Cueillir des clochettes pâles au bord de l’eau' },
      { type: 'tuer', espece: 'chauve_souris', n: 4, texte: 'Éloigner les Ailes-de-suie' },
    ],
    textes: {
      propose: ['Ne touche à rien ! … Trop tard, tu as touché la table. Tu sens tes doigts ? Parfait, c’est donc la bonne table.', 'Je prépare un remède contre la Blême. Il me faut six clochettes pâles, celles qui poussent les pieds dans l’eau.', 'Les Ailes-de-suie tournent autour, alors éclaircis-les un peu. Elles mordent, mais c’est très instructif.'],
      encours: 'Au bord de l’eau, les clochettes. Si tu en vois deux, prends celle de gauche.',
      rendu: ['Magnifiques ! Je goûte. … Note l’heure.', '… Rien. Ah, si : je sens mes oreilles. Ça ne soigne pas la Blême, mais ça réchauffe. C’est déjà énorme, par ici.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'm3', zone: 'marais', histoire: true, titre: 'Feuilles volantes', niveau: 6, requiert: ['m2'], donneur: 'isaure', rend: 'hermance', part: 0.32,
    buts: [{ type: 'ramasser', objet: 'page', n: 5, texte: 'Retrouver les pages du carnet' }],
    textes: {
      propose: ['Cinq feuilles. Le bac, le carrefour, le cimetière, l’arbre, l’abbaye. J’ai regardé où elles tombaient. C’est tout ce que j’ai fait.', 'Porte-les à Hermance, au refuge. Elle sait lire. Elle lit même ce qu’on ne lui montre pas.'],
      encours: 'Le bac, à l’est. Le carrefour, au milieu. Le cimetière et l’arbre, à l’ouest. L’abbaye, plus bas.',
      rendu: ['Alors c’est toi qu’envoie Brune. Il paraît que chez vous, il y a un rempart, et de la soupe. Ici, on a des pontons, et Firmin.', 'Donne. … Oui. … Oui, c’est bien ça. Il a fini par comprendre, le petit Aubin.', 'Les Veilleuses ne vivent pas de bois, {nom}. Elles mangent la mémoire de celui qui les garde. Un souvenir par-ci, un nom par-là.', 'Tancrède, moi, les autres. Et quand il ne reste rien, on nous remplace.', 'À Chênebrume, la suivante devait être Lise. Sa fille.'],
    },
    recompense: { choix: ['arme', 'cou', 'dos'], rarete: 'soigne' },
  },
  {
    id: 'm10', zone: 'marais', titre: 'Ce qui tinte', niveau: 7, requiert: ['m2'], donneur: 'isaure', rend: 'isaure', part: 0.1,
    buts: [
      { type: 'tuer', espece: 'grenouille', unique: 'Grande-Gueule', n: 1, indice: { x: -65, z: 0, r: 14, nom: 'Derrière l’Arbre aux rubans' }, texte: 'Trouver la rainette qui tinte' },
      { type: 'butin', objet: 'cloche_bac', espece: 'grenouille', unique: 'Grande-Gueule', n: 1, chance: 1, indice: { x: -65, z: 0, r: 14, nom: 'Derrière l’Arbre aux rubans' }, texte: 'Reprendre la cloche du bac' },
    ],
    textes: {
      propose: ['Il me manque la cloche du bac. Une rainette l’a avalée. Pas une petite.', 'On l’entend la nuit. Elle saute, ça tinte. Derrière l’Arbre aux rubans, là où aucun sentier ne va. Va à l’oreille.'],
      encours: 'Écoute bien. Si ça tinte au-dessus de ta tête, ne reste pas dessous.',
      rendu: ['Elle sonne encore. Elle sent la vase.', 'Un coup pour partir, deux pour arriver. Mon frère sonnait toujours trop fort.', '… C’est tout. Merci.'],
    },
    recompense: { choix: ['jambes', 'cou', 'tete'], rarete: 'soigne' },
  },
  {
    id: 'm12', zone: 'marais', titre: 'Vingt-deux noms', niveau: 7, requiert: ['m3'], donneur: 'hermance', rend: 'hermance', part: 0.12,
    buts: [{ type: 'activer', zone: 'foret', lieu: 'registre', nom: 'Registre', n: 1, texte: 'Lire le registre, au pied de la tour' }],
    textes: {
      propose: ['Il existe un registre, à Chênebrume, dans une caisse au pied de la tour. Vingt-deux gardiens, depuis le tout premier feu.', 'Aubin l’a lu, et il n’a plus dormi. Moi, je ne l’ai jamais vu. J’aimerais savoir qui est à côté de moi sur la liste.', 'C’est une longue marche. Mais la forêt a changé, tu verras. Et lis le début. Personne ne lit jamais le début.'],
      encours: 'La forêt, la tour, la caisse. Et commence par le début.',
      rendu: ['« A donné ce qu’elle a voulu. » … Donné. Pas perdu. Donné.', 'Vingt et un gardiens qui croyaient vieillir, et la toute première, qui savait. Aubin n’a pas lu assez haut.', { si: 'm9', t: 'J’ai fait comme elle, sans le savoir. Ça me plaît bien.', sinon: 'Garde ça dans un coin de ta tête, {nom}. On en aura besoin, le jour où il faudra rallumer ma tour.' }],
    },
    recompense: { choix: ['cou', 'dos', 'arme'], rarete: 'soigne' },
  },
  {
    id: 'm5', zone: 'marais', histoire: true, titre: 'La cloche des Partis', niveau: 8, requiert: ['m3'], donneur: 'hermance', rend: 'hermance', part: 0.32,
    buts: [
      { type: 'tuer', espece: 'noye', n: 4, texte: 'Recoucher les noyés' },
      { type: 'activer', lieu: 'cloche', nom: 'Cloche', n: 1, enfin: true, texte: 'Sonner la cloche du cimetière' },
    ],
    textes: {
      propose: ['Depuis que notre feu est mort, les noyés remontent. Ils ne sont pas méchants. Ils rentrent chez eux, et ils ne trouvent plus la porte.', 'Couche-les, doucement si tu peux. Puis sonne la cloche du cimetière. On la sonnait pour dire : tu es arrivé.'],
      encours: 'Ils se relèvent une fois, parfois. On ferait pareil.',
      rendu: ['Je l’ai entendue d’ici. Fêlée, comme avant.', 'J’ai sonné cette cloche pour mon mari. Je sais que c’était un mardi. Son prénom, le feu l’a pris l’hiver dernier.'],
    },
    recompense: { choix: ['torse', 'tete', 'jambes'], rarete: 'soigne' },
  },
  {
    id: 'm6', zone: 'marais', titre: 'Un ruban rouge', niveau: 8, requiert: ['m3'], donneur: 'isaure', rend: 'isaure', part: 0.12,
    buts: [
      { type: 'butin', objet: 'ruban', espece: 'noye', n: 1, chance: 0.3, texte: 'Trouver le ruban de Josse sur un noyé' },
      { type: 'activer', lieu: 'branche_rouge', nom: 'Ruban', n: 1, enfin: true, texte: 'Le nouer à l’Arbre aux rubans' },
    ],
    textes: {
      propose: ['Je peux te demander quelque chose ? … Voilà. C’est la première fois que je demande.', 'Josse, mon frère. Il s’est noyé il y a six ans. Il portait un ruban rouge au poignet. S’il marche avec les autres…', 'Trouve le ruban. Noue-le à l’arbre, avec ceux des gens d’ici.'],
      encours: 'Un ruban rouge. Il est sans doute gris, maintenant.',
      rendu: ['C’est fait ?', '… Il chantait faux. Je voulais que quelqu’un le sache.', 'La traversée est offerte. À vie. Ne le répète pas, les gens en profiteraient.'],
    },
    recompense: { choix: ['cou', 'dos', 'epaules'], rarete: 'rare' },
  },
  {
    id: 'f15', zone: 'foret', titre: 'L’air qui manque', niveau: 8, requiert: ['f9', 'f11'], donneur: 'perrine', rend: 'tancrede', part: 0.14, ordre: true,
    buts: [
      { type: 'activer', zone: 'marais', lieu: 'coque_adele', nom: 'Barque', n: 1, texte: 'Écouter la barque d’Adèle, au fond du marais' },
      { type: 'parler', pnj: 'hermance', n: 1, texte: 'Demander à Hermance si elle connaît la fin', repliques: [
        'Cet air-là ? C’est moi qui le lui ai appris. Non, c’est elle. On ne savait déjà plus.',
        'La fin, la voilà : « Au cas où la nuit viendrait, j’ai laissé du feu chez nous. »',
        'Elle chantait ça comme une porte. Répète. … Plus faux. Voilà, là, tu l’as.',
      ] },
    ],
    textes: {
      propose: ['Depuis que la flamme est revenue, Tancrède fredonne. Toujours le même air, et il s’arrête toujours au même endroit. Ça le réveille la nuit.', 'C’est un air de rameuse. Adèle avait une barque, elle a fini échouée loin d’ici, au fond du marais. Son nom est peint sur la coque.', 'Si quelqu’un connaît la fin, c’est par là-bas. Moi, j’ai essayé d’en inventer une. Il a été très poli.'],
      encours: 'La barque, au fond du marais. Et si tu croises quelqu’un d’assez vieux pour avoir ramé avec Adèle, demande.',
      rendu: ['« Au cas où la nuit viendrait, j’ai laissé du feu chez nous. » … C’est ça. C’est la fin.', 'Je ne sais plus qui la chantait. Je sais qu’elle la chantait très mal, et que je n’aurais laissé ma place à personne.', 'Tu me la rechantes ?'],
    },
    recompense: { choix: ['dos', 'torse', 'arme'], rarete: 'rare' },
  },
  {
    id: 'm15', zone: 'marais', titre: 'Article premier', niveau: 8, requiert: ['m12'], donneur: 'hermance', rend: 'hermance', part: 0.1,
    buts: [{ type: 'ramasser', objet: 'parchemin_regle', n: 3, texte: 'Chercher la règle des gardiens à l’Abbaye basse' }],
    textes: {
      propose: ['Elle me trotte dans la tête, cette Oriane. « A donné ce qu’elle a voulu. » Il y avait donc une règle.', 'Les moines de l’Abbaye basse recopiaient tout. S’il en reste quelque chose, c’est dans leurs ruines, au sud-ouest.', 'Trois feuilles suffiront. Un moine qui a de l’encre, ça ne s’arrête pas.'],
      encours: 'L’Abbaye basse, au sud-ouest. Les feux follets noirs y traînent encore. Eux aussi cherchent quelque chose à lire.',
      rendu: ['« Article premier : on demande. Article deux : on redemande, la nuit porte conseil. » … Il me plaît, ce moine.', '« Qui veille choisit ce qu’il donne. Qui ne veut plus veiller, on le remercie, et on le raccompagne chez lui. »', 'On ne m’a pas demandé. Et on ne m’a pas raccompagnée. … Range bien ces feuilles, {nom}. Elles serviront à quelqu’un de plus jeune.'],
    },
    recompense: { choix: ['tete', 'cou', 'arme'], rarete: 'soigne' },
  },
  {
    id: 'm11', zone: 'marais', titre: 'Le dessin de Josse', niveau: 8, requiert: ['m6'], donneur: 'isaure', rend: 'isaure', part: 0.1,
    buts: [{ type: 'ramasser', objet: 'jarre_josse', n: 1, indice: { x: -20, z: 24, r: 15, nom: 'À l’ouest de la tour' }, texte: 'Trouver l’endroit que Josse a dessiné' }],
    textes: {
      propose: ['Josse cachait des choses. Il m’a laissé un dessin. Un dessin, parce qu’il savait que je ne lis pas.', 'Un arbre qui pleure, tout seul, avec de l’eau tout autour. Et une croix. Des saules, ici, il y en a cent.', 'Mais sur un îlot, il n’y en a qu’un. Dans le lac, à l’ouest de la tour. Je le sais depuis hier. Je n’ose pas y aller.'],
      encours: 'Un arbre qui pleure, de l’eau tout autour, et une croix. J’attends. Je sais attendre.',
      rendu: ['Des pièces. … Quatre cent douze. Il y a un papier ? Lis-le-moi.', '« Une pièce par tête. Je ne t’ai jamais payée. Voilà. »', 'Quel idiot. … Assieds-toi. On va les recompter. Lentement.'],
    },
    recompense: { objets: 1, rarete: 'rare' },
  },
  {
    id: 'm13', zone: 'marais', titre: 'Trois coups', niveau: 9, requiert: ['m5'], donneur: 'hermance', rend: 'hermance', part: 0.12,
    buts: [
      { type: 'tuer', espece: 'noye', unique: 'Le Sonneur', n: 1, texte: 'Recoucher le Sonneur, tout à l’est' },
      { type: 'activer', lieu: 'cloche', nom: 'Cloche', n: 1, enfin: true, texte: 'Sonner la cloche du cimetière pour lui' },
    ],
    textes: {
      propose: ['Depuis que la cloche a sonné, quelqu’un lui répond. La nuit, tout à l’est. Trois coups de pelle sur la pierre.', 'C’est le vieux Sonneur. Il a enterré tout le monde, ici, et il a tiré la corde pour chacun. Quand son tour est venu, il n’y avait plus personne pour la tirer.', 'Couche-le. Puis retourne au cimetière, et sonne. Pour lui, cette fois.'],
      encours: 'Tout à l’est, au bout de la terre ferme. Il frappe fort. Il a creusé toute sa vie.',
      rendu: ['Trois coups. Et après, rien. Tu entends comme c’est bien, rien ?', 'Je ne sais plus son prénom. Tout le monde disait « le Sonneur ». Il ne s’en plaignait pas : il n’entendait plus grand-chose.'],
    },
    recompense: { choix: ['bouclier', 'epaules', 'mains'], rarete: 'rare' },
  },
  {
    id: 'm7', zone: 'marais', titre: 'Des voix en bouteille', niveau: 9, requiert: ['m4', 'm5'], donneur: 'firmin', rend: 'firmin', part: 0.12,
    buts: [{ type: 'butin', objet: 'lueur', espece: 'spectre', n: 4, chance: 0.85, texte: 'Recueillir les lueurs des feux follets noirs' }],
    textes: {
      propose: ['J’ai fait une découverte. Les feux follets noirs, ce sont des souvenirs ! Des morceaux que la Blême n’a pas digérés.', 'Rapporte-moi quatre lueurs, je les mettrai en bouteille. J’ai déjà les bouchons.'],
      encours: 'Eux passent à travers les murs, leurs tirs non. Une colonne, c’est très bien, une colonne.',
      rendu: ['Écoute celle-ci ! Une recette de tarte aux prunes. Et celle-là : un enfant qui compte des canards.', 'Et la dernière… C’est la voix d’Hermance. Toute jeune. Elle appelle quelqu’un. « Gaspard ! »', 'Je vais lui porter la bouteille. … Dis, tu crois que je dois frapper avant d’entrer ?'],
    },
    recompense: { objets: 1, rarete: 'rare' },
  },
  {
    id: 'm14', zone: 'marais', titre: 'La tarte aux prunes', niveau: 9, requiert: ['m7'], donneur: 'firmin', rend: 'firmin', part: 0.1,
    buts: [{ type: 'parler', pnj: 'perrine', n: 1, texte: 'Faire écouter la bouteille à Perrine', repliques: [
      'Une bouteille ? Vide ? … Attends. Remets-la au début.',
      '« Deux œufs, et on ne dit rien à ton père. » C’est ma mère. Je ne savais plus sa voix. Je ne savais même pas que je ne la savais plus.',
      'Assieds-toi, on la fait, cette tarte. Et tu en portes la moitié à celui qui l’a trouvée.',
    ] }],
    textes: {
      propose: ['La recette de tarte, dans la bouteille… Je l’ai écoutée onze fois. La dame roule les r, et à la fin, elle dit : « ma Perrine ».', 'Des Perrine, il y en a beaucoup. Mais une Perrine qui cuisine ? Tu n’en connais pas une, à Chênebrume ?', 'Porte-la-lui. Bien droite. Et surtout, ne la débouche pas en route.'],
      encours: 'La bouteille, bien droite. C’est une recette, mais c’est fragile.',
      rendu: ['De la tarte ? Pour moi ? Elle est toxique ? … Pas du tout ? Même pas un peu ?', 'C’est ce que j’ai goûté de meilleur. Il va me falloir une nouvelle page.', 'J’ai encore trois bouteilles. Il y a forcément quelqu’un, quelque part, pour chacune.'],
    },
    recompense: { choix: ['taille', 'jambes', 'cou'], rarete: 'rare' },
  },
  {
    id: 'm8', zone: 'marais', histoire: true, titre: 'Le Roi Vesse', niveau: 10, requiert: ['m5'], donneur: 'hermance', rend: 'hermance', part: 0.32,
    buts: [
      { type: 'activer', lieu: 'terre_cuite', nom: 'Traces', n: 1, texte: 'Chercher où les braises sont tombées, au sud' },
      { type: 'tuer', espece: 'champignon', n: 4, texte: 'Dégager le chemin des vesses' },
      { type: 'tuer', espece: 'roi_vesse', n: 1, texte: 'Vaincre le Roi Vesse' },
      { type: 'butin', objet: 'braises_marais', espece: 'roi_vesse', n: 1, chance: 1, texte: 'Reprendre les braises' },
    ],
    textes: {
      propose: ['Aubin portait aussi nos braises. Il en est tombé, tout au sud. Des braises de Veilleuse, dans de la boue…', 'Quelque chose a poussé dessus. Firmin l’appelle le Roi. Il en parle avec beaucoup trop d’affection.', 'Dégage le chemin, et reprends-lui ce qui est à nous.'],
      encours: 'Ne reste pas dans les spores. Même Firmin ne reste pas dans les spores.',
      rendu: ['Elles sont encore chaudes. Il les couvait, ce gros champignon. Il devait avoir peur du noir, lui aussi.'],
    },
    recompense: { choix: ['arme', 'bouclier', 'tete'], rarete: 'rare' },
  },
  {
    id: 'm9', zone: 'marais', histoire: true, titre: 'La part d’Hermance', niveau: 10, requiert: ['m8'], donneur: 'hermance', rend: 'hermance', part: 0.2,
    buts: [{ type: 'activer', lieu: 'veilleuse', nom: 'Veilleuse', n: 1, texte: 'Rallumer la Veilleuse de Tristelande' }],
    textes: {
      propose: ['Tu as les braises. Il ne manque que ce qu’elles mangent.', 'Ne discute pas, {nom}. J’ai quatre-vingt-un ans de souvenirs, dont une bonne moitié de pluie. Qu’elles se servent.', { si: 'm12', t: 'Mais c’est moi qui choisis. Comme Oriane. On aurait dû nous le dire il y a longtemps. Va, allume.', sinon: 'Mais c’est moi qui choisis. Personne ne m’avait jamais dit qu’on pouvait choisir. Va, allume.' }],
      encours: 'La tour est au milieu du lac, au bout des pontons. J’ai déjà fait mon tri.',
      rendu: ['Oh, la belle flambée !', { si: 'm7', t: 'J’ai donné tous les lundis. Et les rages de dents. Et un cousin que je n’aimais pas. J’ai gardé Gaspard.', sinon: 'J’ai donné tous les lundis. Et les rages de dents. Et un cousin que je n’aimais pas. J’ai gardé le meilleur.' }, 'Aubin, lui, n’a rien demandé à personne. Il a tout pris sur son dos : la peur, et les braises. Il est monté vers Givrelune. Là-haut, c’est la plus vieille des Veilleuses.'],
    },
    recompense: { choix: ['torse', 'epaules', 'jambes'], rarete: 'rare' },
  },

  // ═════════════════════════ Cols de Givrelune ═════════════════════════
  {
    id: 'c1', zone: 'cols', histoire: true, titre: 'Celle qui monte seule', niveau: 10, requiert: ['m9'], donneur: 'isaure', rend: 'lise', part: 0.3, ordre: true,
    buts: [
      { type: 'parler', pnj: 'barnabe', n: 1, texte: 'Interroger Barnabé, au Relais du Grelot', repliques: ['Une demoiselle avec une grande épée ? Elle a mangé deux soupes, elle en a payé trois, et elle est partie vers le nord.', 'Je lui ai dit : « Attendez donc le jour. » Elle m’a dit : « Quel jour ? » C’est vrai qu’on n’en voit plus beaucoup.'] },
      { type: 'activer', lieu: 'feu_froid_1', nom: 'Feu éteint', n: 1, texte: 'Suivre ses traces vers le nord' },
      { type: 'activer', lieu: 'feu_froid_2', nom: 'Feu tiède', n: 1, texte: 'Continuer plus haut' },
      { type: 'parler', pnj: 'lise', n: 1, texte: 'La rejoindre', repliques: ['Encore quelqu’un qui vient me sauver ? Prends un caillou, assieds-toi.'] },
    ],
    textes: {
      propose: ['J’ai encore quelque chose. J’ai fait passer une fille. Vingt ans, une épée trop grande, et les yeux du capitaine.', 'Elle ne m’a pas payée pour me taire. Elle a dit : « Si quelqu’un vient, dites-lui de se dépêcher. »', 'Les cols, c’est à l’est. Au relais, demande Barnabé. Il parle pour dix.'],
      encours: 'La porte des cols est à l’est. Mets quelque chose de chaud.',
      rendu: ['Lise Vaur. Oui, la fille. Oui, la prochaine gardienne. On a choisi pour moi le jour de mes huit ans.', 'Et mon père a choisi contre tout le monde. Trois feux éteints, pour que je n’en garde aucun. Personne ne m’a posé la question. Ni eux, ni lui.', 'Je vais le ramener. Après, c’est moi qui déciderai. Viens, on redescend au relais. J’ai froid, et je refuse de l’admettre.'],
    },
    recompense: { choix: ['pieds', 'mains', 'dos'], rarete: 'soigne' },
  },
  {
    id: 'c2', zone: 'cols', titre: 'Cerise', niveau: 10, requiert: ['m9'], donneur: 'barnabe', rend: 'barnabe', part: 0.12,
    buts: [
      { type: 'butin', objet: 'grelot', espece: 'loup_blanc', n: 5, chance: 0.8, texte: 'Reprendre les grelots aux loups des neiges' },
      { type: 'activer', lieu: 'grotte_cerise', nom: 'Abri', n: 1, texte: 'Appeler Cerise à l’abri sous la roche' },
    ],
    textes: {
      propose: ['Cerise est partie ! Ma mule ! Onze ans de montagne ensemble, et jamais un mot plus haut que l’autre. Surtout de sa part.', 'Les loups blancs lui ont arraché ses grelots. Retrouvez-les, et allez l’appeler à l’abri sous la roche, au sud. D’habitude, c’est là qu’elle boude.'],
      encours: 'Cinq grelots. Sans eux elle se sent toute nue, la pauvre.',
      rendu: ['Elle est rentrée toute seule pendant que vous la cherchiez ! Elle a mangé ma botte. C’est bon signe.', 'Elle vous remercie. … Non, là, c’était un coup de pied. Il faut la connaître.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'c4', zone: 'cols', titre: 'Des couvertures', niveau: 11, requiert: ['c1'], donneur: 'eloi', rend: 'eloi', part: 0.1,
    buts: [{ type: 'butin', objet: 'toison', espece: 'cerf_givre', n: 4, chance: 0.85, texte: 'Rapporter des toisons de givre' }],
    textes: {
      propose: [{ si: '!c3+', t: 'Pardon. Éloi. Garde Éloi. … Émissaire ? Du Guet ? Alors il reste quelqu’un, en bas.', sinon: '' }, 'Ceux de la patrouille qu’on trouve dans la neige, certains respirent encore. J’en ai redescendu deux cette nuit.', 'Sans couvertures, ils ne passeront pas la prochaine. Les cerfs de givre ont une laine épaisse. Rapporte-moi quatre toisons, et je couds. Je couds mieux que je ne me bats.'],
      encours: 'Quand ils chargent, ils laissent de la glace derrière eux. J’ai glissé deux fois. Trois.',
      rendu: ['Voilà. C’est un peu de travers, mais c’est chaud.', 'Thomas a ouvert un œil. Il m’a demandé si c’était l’heure de sa garde. J’ai dit non. J’ai dit : dors.'],
    },
    recompense: { choix: ['torse', 'jambes', 'taille'], rarete: 'soigne' },
  },
  {
    id: 'c11', zone: 'cols', titre: 'Trois minutes, pas plus', niveau: 11, requiert: ['m7', 'm9'], donneur: 'firmin', rend: 'eloi', part: 0.1,
    buts: [{ type: 'ramasser', objet: 'fleur_givre', n: 5, texte: 'Cueillir des fleurs de givre, au pied des cristaux' }],
    textes: {
      propose: ['Tu montes à Givrelune ? Formidable ! Il y pousse une fleur que je n’ai vue qu’en dessin. La fleur de givre. Elle s’ouvre au pied des grands cristaux bleus.', 'En tisane, elle rend leurs rêves aux gens que la Blême a figés. C’est écrit dans un très vieux livre, juste à côté d’une tache.', 'Cueilles-en cinq, et donne-les à quelqu’un qui soigne, là-haut. Trois minutes d’infusion, pas plus. Après, on voit des canards.'],
      encours: 'Cinq fleurs de givre, au pied des grands cristaux. Doucement, elles cassent.',
      rendu: ['De la part d’un herboriste ? Pour moi ? … Ah, pour eux. Bien sûr. Pardon.', 'Trois minutes, pas plus. J’ai compté tout haut.', 'Thomas a ri en dormant. Il a dit : « Les canards. » Je ne sais pas ce que ça veut dire, mais il avait l’air bien.'],
    },
    recompense: { choix: ['cou', 'tete', 'mains'], rarete: 'soigne' },
  },
  {
    id: 'c14', zone: 'cols', titre: 'La lettre des huit ans', niveau: 11, requiert: ['c1'], donneur: 'lise', rend: 'lise', part: 0.08,
    buts: [{ type: 'ramasser', objet: 'lettre_lise', n: 1, indice: { x: -8, z: 35, r: 12, nom: 'Le Pas du Chamois' }, texte: 'Trouver la cachette de Lise' }],
    textes: {
      propose: ['Le soir de mes huit ans, j’ai écrit une lettre. Je l’ai cachée, et je n’ai jamais eu le courage d’aller la rechercher.', 'Il y a un passage, entre le Lac dormant et la vieille route. Seuls les chamois s’en servent. Et moi, à huit ans.', '« Là où la montagne se pince, entre deux pierres qui se font la tête. » J’aimais bien les énigmes.'],
      encours: '« Entre deux pierres qui se font la tête. » Passe par le lac, et remonte vers la vieille route.',
      rendu: ['« Quand je serai grande, je garderai le feu les jours où j’aurai envie. Les autres jours, je serai pirate. »', 'Tout était déjà là. Avec une faute à « pirate ». … Il suffisait de me demander.', { si: 'c8', t: 'Je la garde. Ce soir, je la lui lis.', sinon: 'Je la garde. Quand je retrouverai mon père, je la lui lirai. S’il ne rit pas, je le laisse là-haut.' }],
    },
    recompense: { choix: ['dos', 'pieds', 'epaules'], rarete: 'soigne' },
  },
  {
    id: 'c5', zone: 'cols', titre: 'Six meules de tomme', niveau: 12, requiert: ['c2'], donneur: 'barnabe', rend: 'barnabe', part: 0.12,
    buts: [
      { type: 'ramasser', objet: 'meule', n: 4, texte: 'Récupérer les meules autour du Lac dormant' },
      { type: 'tuer', espece: 'yeti', n: 3, texte: 'Mettre les yétis au régime' },
    ],
    textes: {
      propose: ['Les yétis ont vidé ma cave. Six meules de tomme, affinées deux ans ! Ils croquent ça comme des biscuits.', 'Il doit en rester au sud, autour du Lac dormant. Et si un yéti lève les bras, vous, levez les pieds.'],
      encours: 'Quatre meules, ça m’ira. Les deux autres, j’en ai fait mon deuil.',
      rendu: ['Celle-ci porte des traces de dents. De grandes dents. Ça lui donne du caractère.', 'On en mange ce soir. J’ai demandé à Cerise, elle est d’accord.'],
    },
    recompense: { objets: 1, rarete: 'rare' },
  },
  {
    id: 'c3', zone: 'cols', histoire: true, titre: 'Les noms du Guet', niveau: 12, requiert: ['c1'], donneur: 'eloi', rend: 'eloi', part: 0.3,
    buts: [{ type: 'butin', objet: 'insigne', espece: ['garde_dechu', 'tireur_dechu'], n: 6, chance: 1, texte: 'Rapporter les insignes des gardes déchus' }],
    textes: {
      propose: [{ si: '!c4+', t: 'Pardon. Éloi. Garde Éloi. … Émissaire ? Du Guet ? Alors il reste quelqu’un, en bas.', sinon: '' }, 'On était neuf à suivre le capitaine. Quand la Blême est tombée, moi, j’ai couru.', 'Six des nôtres sont encore là-haut, sur la vieille route. Ils montent la garde. Ils ne savent plus pourquoi.', 'Rapporte-moi leurs insignes. S’il te plaît. Que quelqu’un dise leurs noms.'],
      encours: 'Ils parent bien. Martin surtout. C’est lui qui m’a appris.',
      rendu: ['Martin. Odile. Le grand Paul. Le petit Paul. Suzon. Et… Anselme.', 'Je l’ai dit à voix haute. Tu crois que ça compte ?', 'Je vais garder la porte, maintenant. Et cette fois, je reste.'],
    },
    recompense: { choix: ['arme', 'cou', 'epaules'], rarete: 'rare' },
  },
  {
    id: 'c10', zone: 'cols', titre: 'La première', niveau: 12, requiert: ['m12', 'c1'], donneur: 'lise', rend: 'lise', part: 0.1,
    buts: [{ type: 'activer', lieu: 'tombe_premiere', nom: 'Tombe', n: 1, indice: { x: -13, z: -54, r: 12, nom: 'Les tombes du premier Guet' }, texte: 'Trouver la tombe d’Oriane' }],
    textes: {
      propose: ['Tu as lu le registre des gardiens ? Moi, on ne m’a montré que la dernière ligne. Mon nom, au crayon.', 'Oriane. « Enterrée à Givrelune, face au matin. » Alors elle est tout près, avec le premier Guet.', 'Là-bas, toutes les tombes regardent la vallée. Cherche celle qui regarde ailleurs. Et rapporte-moi ce qui est écrit, mot pour mot.'],
      encours: 'Les vieilles tombes, au nord. Toutes regardent la vallée. Une seule regarde le matin.',
      rendu: ['« À qui la voulait. » Répète-moi ça.', { si: 'm15', t: 'Et l’article premier, c’était : « on demande ». Moi, on m’a offert un gâteau, et on m’a dit que c’était décidé.', sinon: 'Alors on pouvait choisir. On pouvait même s’arrêter. Ils ont perdu la règle, et ils ont mis des gens à la place.' }, { si: 'c8', t: 'Je le lui raconterai. Un soir où il aura envie d’écouter.', sinon: 'Mon père ne le sait pas. Il croit qu’un feu, ça prend tout ou ça s’éteint. Il faut que je le lui dise avant qu’il fasse une bêtise. Une autre.' }],
    },
    recompense: { choix: ['cou', 'taille', 'arme'], rarete: 'rare' },
  },
  {
    id: 'c16', zone: 'cols', titre: 'Les pierres du vieux Grelot', niveau: 12, requiert: ['c2'], donneur: 'barnabe', rend: 'barnabe', part: 0.1,
    buts: [{ type: 'activer', lieux: ['pierre_1', 'pierre_2', 'pierre_3', 'pierre_4', 'pierre_5'], nom: 'Pierres', n: 5, texte: 'Saluer les cinq pierres de la route du sud' }],
    textes: {
      propose: ['Mon grand-père a planté cinq pierres le long de la route du sud. Par temps blanc, on va de l’une à l’autre, et on finit par rentrer.', 'Depuis la Blême, plus personne ne passe. Une pierre que personne ne salue, la neige la mange. Moi aussi, d’ailleurs.', 'Suivez-les jusqu’en haut. Vous grattez la neige, et vous dites bonjour. C’est la coutume. Il écrivait dessus, le vieux. Il était bavard. C’est de famille.'],
      encours: 'La route du sud, de pierre en pierre. Dites bien bonjour, il était très à cheval là-dessus.',
      rendu: ['Il vous a parlé de Jeanne ? C’est ma grand-mère. Quarante ans qu’elle lui a ressorti l’histoire de cette pierre.', 'Avec les feux et les pierres, les gens reviendront. Je vais racheter des bols.'],
    },
    recompense: { choix: ['jambes', 'dos', 'mains'], rarete: 'soigne' },
  },
  {
    id: 'c15', zone: 'cols', titre: 'Cinq lettres', niveau: 13, requiert: ['c3'], donneur: 'eloi', rend: 'eloi', part: 0.1,
    buts: [{ type: 'ramasser', objet: 'lettre_garde', n: 5, texte: 'Retrouver les lettres de la patrouille' }],
    textes: {
      propose: ['Martin nous faisait écrire une lettre, tous les soirs. Il disait : « Ça occupe les mains. » On devait les donner au premier muletier.', 'On n’a pas croisé de muletier. Elles sont restées là-haut, avec nos affaires. La vieille route, le campement du nord, les abords du fort, la montée du sud.', 'Rapporte-m’en cinq. Je ne les lirai pas. Enfin… j’essaierai de ne pas les lire.'],
      encours: 'Partout où on a campé. Le vent n’a pas pu tout prendre.',
      rendu: ['Le petit Paul demande à sa mère si le chat va mieux.', 'Anselme a écrit à tout le monde. Même à moi. « Éloi, si tu lis ça, arrête de t’excuser. »', 'Pardon. … Zut.'],
    },
    recompense: { choix: ['tete', 'taille', 'pieds'], rarete: 'soigne' },
  },
  {
    id: 'c13', zone: 'cols', titre: 'Le rapport d’Éloi', niveau: 13, requiert: ['c15'], donneur: 'eloi', rend: 'eloi', part: 0.14,
    buts: [{ type: 'parler', pnj: 'brune', n: 1, texte: 'Porter le rapport à la sergente Brune', repliques: [
      'Un rapport, et cinq lettres ? Donne. … Martin. Odile. Les deux Paul. Suzon. Anselme.',
      '« J’ai couru. » Il l’a écrit tout petit. Mais je sais lire.',
      'Dis-lui que courir, parfois, c’est ce qui permet de prévenir les autres. Et dis-lui de dormir. C’est un ordre.',
    ] }],
    textes: {
      propose: ['Les lettres, il faut qu’elles arrivent. Et il y a le rapport. Il est pour la sergente Brune, à Chênebrume. Je n’arrive pas à le porter.', 'J’ai tout écrit. Leurs noms, la neige, et que j’ai couru. « Couru », je l’ai écrit en tout petit.', 'C’est loin, je sais. Mais les feux sont rallumés, en bas, et la route est belle. Tu veux bien ?'],
      encours: 'Elle est à la Clairière, près des tentes. Si elle crie, ce n’est pas contre toi. Je crois.',
      rendu: ['Elle a dit ça ? … Mot pour mot ?', 'Dormir. C’est un ordre. Bon.', 'Je vais m’asseoir, alors. Juste une minute. Tu me réveilles si… Non. Ne me réveille pas.'],
    },
    recompense: { choix: ['torse', 'bouclier', 'jambes'], rarete: 'rare' },
  },
  {
    id: 'c12', zone: 'cols', titre: 'Quarante-trois bottes', niveau: 13, requiert: ['c5'], donneur: 'barnabe', rend: 'barnabe', part: 0.12,
    buts: [
      { type: 'tuer', espece: 'yeti', unique: 'Vieux-Blanc', n: 1, indice: { x: -36, z: -63, r: 13, nom: 'Une combe, quelque part au nord' }, texte: 'Trouver Vieux-Blanc dans sa combe' },
      { type: 'activer', lieu: 'gite_combe', nom: 'Caisse', n: 1, enfin: true, texte: 'Voir ce qu’il gardait au fond' },
    ],
    textes: {
      propose: ['Il faut que je vous parle de Vieux-Blanc. Un yéti, tout vieux. Il y a vingt ans, je me suis perdu dans le brouillard. Il m’a volé une botte, et il est parti avec, pas trop vite.', 'Je lui ai couru après, furieux, un pied dans la neige… jusqu’à ma porte. J’en ai fait une histoire. Tout le monde rit.', 'Mais depuis la Blême, il casse tout. Il vit dans une combe qu’aucun sentier ne montre, au nord, derrière les vieilles tombes. On y entre par l’ouest.'],
      encours: 'Une combe, au nord, cachée par les rochers. On y entre par l’ouest. Et surveillez ses bras.',
      rendu: ['Quarante-trois bottes ! Alors on est quarante-trois à être rentrés chez nous. … Je n’avais jamais compté.', 'Il ne les volait pas. Il nous montrait le chemin. Et moi, vingt ans que je fais rire les gens de lui.', 'Je vais raconter l’histoire autrement. Et cette botte, je la cloue au-dessus de la porte. Non, Cerise. Pas celle-là.'],
    },
    recompense: { choix: ['pieds', 'arme', 'torse'], rarete: 'rare' },
  },
  {
    id: 'c6', zone: 'cols', histoire: true, titre: 'Les lanternes du col', niveau: 13, requiert: ['c3'], donneur: 'lise', rend: 'lise', part: 0.3,
    buts: [
      { type: 'activer', lieux: ['lanterne_1', 'lanterne_2', 'lanterne_3', 'lanterne_4'], nom: 'Lanternes', n: 4, texte: 'Rallumer les lanternes de la vieille route' },
      { type: 'tuer', espece: 'squelette_guerrier', n: 4, texte: 'Coucher les Anciens du col' },
    ],
    textes: {
      propose: ['La vieille route avait quatre lanternes, pour que personne ne se perde. Mon père me portait sur ses épaules pour les allumer.', 'On va les rallumer. Toutes les quatre. S’il regarde vers le bas, il saura que j’arrive.', 'Et les Anciens se sont relevés près des tombes. Ils ne laissent plus passer personne. Il faut en recoucher quatre.'],
      encours: 'Quatre lanternes, du relais jusqu’au fort. D’ici, je les vois s’allumer.',
      rendu: ['Quatre. Je les ai comptées tout haut, comme quand j’étais petite.', 'Là-haut, quelque chose a bougé. Il a vu.'],
    },
    recompense: { choix: ['bouclier', 'tete', 'mains'], rarete: 'rare' },
  },
  {
    id: 'c17', zone: 'cols', titre: 'La voix de mon père', niveau: 14, requiert: ['c6'], donneur: 'lise', rend: 'lise', part: 0.1,
    buts: [{ type: 'tuer', espece: 'crane_errant', unique: 'Le Crieur', n: 1, texte: 'Faire taire le Crieur, tout au nord' }],
    textes: {
      propose: ['La nuit, quelque chose crie des noms, au nord. Des noms de gens d’ici. Ils sortent, ils croient qu’on les appelle.', 'Hier, il a crié le mien. Avec la voix de mon père.', 'Ce n’était pas lui. Je le sais. J’avais quand même mis mes bottes. … Derrière le campement du nord, tout au fond. Fais-le taire.'],
      encours: 'Derrière le campement du nord. S’il t’appelle, ne réponds pas.',
      rendu: ['Silence. C’est bête, maintenant je tends l’oreille.', 'Il ramassait les voix là où la Blême les avait laissées. Donc mon père a dit mon nom, là-haut. Tout seul. Assez fort pour que ça reste.', { si: 'c8', t: 'Je le garde, ce nom-là. C’est lui qui l’avait choisi.', sinon: 'Alors il ne m’a pas oubliée. Pas encore.' }],
    },
    recompense: { choix: ['bouclier', 'cou', 'epaules'], rarete: 'rare' },
  },
  {
    id: 'c7', zone: 'cols', histoire: true, titre: 'Elle avait froid', niveau: 14, requiert: ['c6'], donneur: 'lise', rend: 'lise', part: 0.3,
    buts: [
      { type: 'tuer', espece: 'vouivre', n: 1, texte: 'Vaincre la Vouivre' },
      { type: 'ramasser', objet: 'braise_nid', n: 1, enfin: true, texte: 'Prendre les braises dans son nid' },
    ],
    textes: {
      propose: ['Les braises de Givrelune ne sont pas au fort. J’ai vu leur lueur, tout au sud-est : la Vouivre dort dessus.', 'Elle n’est pas mauvaise. Elle a trouvé le seul endroit chaud de la montagne. Je n’aime pas ce qu’on va faire.'],
      encours: 'Quand elle s’envole, ne regarde pas le ciel. Regarde le sol.',
      rendu: ['Elles sont à peine tièdes.', 'Elle avait froid, c’est tout. Tout le monde, ici, a froid.', 'Le chemin du nid est libre. Je monte à la Veilleuse, rejoins-moi là-haut. Et mange quelque chose avant.'],
    },
    recompense: { choix: ['torse', 'epaules', 'dos'], rarete: 'rare' },
  },
  {
    id: 'c8', zone: 'cols', histoire: true, titre: 'Aubin Vaur', niveau: 15, requiert: ['c7'], donneur: 'lise', rend: 'lise', part: 0.32,
    buts: [
      { type: 'activer', lieu: 'tour_de_garde', nom: 'Tableau', n: 1, texte: 'Lire le tableau de garde, devant le fort' },
      { type: 'tuer', espece: 'capitaine', n: 1, texte: 'Arrêter le capitaine, dans la cour du fort' },
    ],
    textes: {
      propose: ['Il est juste en dessous, dans la cour du fort. Il marche en rond. Il relève la garde, et il n’y a plus de garde.', 'Je l’ai appelé. Il a tourné la tête, et ses yeux étaient bleus. Mon père a les yeux verts.', 'Je ne peux pas y aller, {nom}. Si j’y vais, j’hésite. Ramène-le.'],
      encours: 'Le fort, juste en dessous. Ne le laisse pas trop longtemps tout seul avec lui-même.',
      rendu: ['Il respire. Tu l’as… Il respire.', 'Je l’ai assis près du feu. Enfin, près de là où sera le feu. Il veut te parler.'],
    },
    recompense: { choix: ['arme', 'torse', 'tete'], rarete: 'rare' },
  },
  {
    id: 'c18', zone: 'cols', titre: 'Toutes les pages', niveau: 15, requiert: ['c14'], donneur: 'lise', rend: 'lise', part: 0.14,
    buts: [
      { type: 'ramasser', zone: 'foret', objet: 'page', n: 2, texte: 'Trouver deux pages, à la tour et chez Six-Doigts' },
      { type: 'ramasser', objet: 'page', n: 2, texte: 'Trouver deux pages, près des tombes et au fort' },
    ],
    textes: {
      propose: ['Tu as cinq pages de son carnet. Je les ai lues trois fois. Elles commencent au milieu, et elles s’arrêtent avant la fin.', 'Il en manque quatre. Deux à Chênebrume : à la tour, je pense, et là où il a payé ce brigand.', 'Et deux dans la neige. Près des vieilles tombes, il s’y arrêtait toujours. Et au fort. Prends ton temps. Il n’y a rien là-dedans qui ne puisse pas attendre.'],
      encours: 'À Chênebrume : la tour, et le camp de Six-Doigts. Ici : les vieilles tombes, et le fort.',
      rendu: ['Neuf pages. « Il faut que ce soit vrai. » Il n’en était même pas sûr. Il est parti quand même.', '« Lise. Lise. Lise. » … Il a écrit mon nom comme on s’accroche à une corde.', { si: 'c9', t: 'Je les lui lirai. Pas toutes le même soir. Et il me demandera qui est ce pauvre homme.', sinon: 'Je ne suis plus en colère. Enfin, si. Mais plus toute la journée.' }],
    },
    recompense: { choix: ['cou', 'dos', 'arme'], rarete: 'rare' },
  },
  {
    id: 'c9', zone: 'cols', histoire: true, titre: 'Ce qu’on garde', niveau: 15, requiert: ['c8'], donneur: 'lise', rend: 'lise', part: 0.4, ordre: true, chapitre: true,
    buts: [
      { type: 'parler', pnj: 'vaur', n: 1, texte: 'Écouter Aubin Vaur', repliques: [
        'C’est toi, la recrue de deux jours ? Lise me dit : Émissaire. … Ta tente, la toute dernière du camp, c’était exprès. Pour qu’on t’oublie un peu. Pour que tu ne risques rien.',
        'J’ai cru qu’en réunissant toutes les braises ici, dans la première tour, elles brûleraient sans personne. Elles se sont éteintes dans mes mains. Un feu qui ne coûte rien, ça n’existe pas.',
        'Alors ce sera moi. Pas elle. Pas un vieil homme qu’on n’a pas prévenu. Moi, parce que je le veux bien. Allume.',
      ] },
      { type: 'activer', lieu: 'veilleuse', nom: 'Veilleuse', n: 1, texte: 'Rallumer la Veilleuse de Givrelune' },
      { type: 'parler', pnj: 'vaur', n: 1, texte: 'Retourner voir Aubin', repliques: [
        'Bonjour. Il fait bon, ici. Vous êtes de la région ?',
        'Cette jeune femme me raconte une histoire. Un homme qui porte sa fille sur ses épaules, pour allumer des lanternes.',
        'Je ne connais pas la fin. Elle dit qu’elle non plus.',
      ] },
    ],
    textes: {
      propose: [
        { si: 'c10', t: 'Je lui ai parlé d’Oriane, et d’un souvenir par soir. Il a regardé les braises. Elles sont presque grises. Il dit qu’il leur faudra beaucoup plus que ça.', sinon: '' },
        'Il sait où il est. Pour l’instant. Va l’écouter. Moi, j’ai déjà crié.',
      ],
      encours: 'Je reste là. Je ne bouge plus d’ici.',
      rendu: ['Il m’a demandé mon nom. J’ai dit : Lise. Il a dit : c’est joli.', 'Le feu prend les souvenirs. Personne n’a jamais dit qu’on ne pouvait pas en refaire. Alors on recommence. Un par soir.', 'Regarde au sud, {nom}. Il reste deux Veilleuses. … Celle de gauche vient de vaciller.'],
    },
    recompense: { choix: ['arme', 'torse', 'dos'], rarete: 'legendaire' },
  },
  {
    id: 'c19', zone: 'cols', titre: 'Dire la fin', niveau: 15, requiert: ['c9'], donneur: 'lise', rend: 'lise', part: 0.14,
    buts: [
      { type: 'parler', pnj: 'brune', n: 1, texte: 'Raconter à la sergente Brune', repliques: [
        'Vivant. … Et il ne sait plus qui je suis ? Bon. Ça m’évitera de lui crier dessus.',
        'Vingt ans d’épée ensemble, et le jour où il a eu peur, il ne m’a rien dit. Assieds-toi cinq minutes. Moi, c’est déjà fait.',
      ] },
      { type: 'parler', pnj: 'hermance', n: 1, texte: 'Raconter à Hermance', repliques: [
        'Il l’a donné. De lui-même, tout haut ? … Alors il avait fini par comprendre pour de bon, le petit Aubin.',
        'Une histoire par soir ? Dis à la petite d’en inventer une de temps en temps. Les meilleurs souvenirs sont souvent ceux-là.',
      ] },
      { type: 'parler', pnj: 'tancrede', n: 1, texte: 'Raconter à Tancrède', repliques: [
        'Un père et sa fille, dis-tu ? Et il ne sait plus qu’il est son père ?',
        'Dis à la petite que ça ne revient pas. Mais que ça recommence. Je l’ai encore vérifié ce matin, avec la soupe.',
      ] },
    ],
    textes: {
      propose: ['Le feu tient. Moi aussi, à peu près. Mais en bas, ils attendent, et personne ne leur dit rien.', 'Va leur raconter comment ça finit. La sergente, elle fera semblant que ça ne lui fait rien. Hermance. Et Tancrède, même s’il faut lui expliquer qui on est.', 'Moi, je ne descends pas. Ce soir, on en est aux chaussettes.'],
      encours: 'La sergente, Hermance, Tancrède. Dans l’ordre où tu les trouves.',
      rendu: ['« Ça ne revient pas, mais ça recommence. » Il a dit ça ? … Attends, je l’écris.', 'Hier, il a ri avant la fin de l’histoire. Comme s’il la connaissait. Je n’ai rien dit. Je compte.', 'Merci, {nom}. Va dormir. Cette nuit, c’est nous qui veillons.'],
    },
    recompense: { choix: ['torse', 'cou', 'arme'], rarete: 'rare' },
  },
];

/** Les contrats du tableau : deux à l'affiche, repris dans l'ordre. Un contrat rendu laisse la place au suivant. Rien ne presse. Le premier de la forêt se fait dès qu'on a le tableau : un loup, un renard. */
const contrat = (id, zone, titre, niveau, but, propose, rendu) => ({
  id, zone, titre, niveau, contrat: true, requiert: [], donneur: `tableau_${zone}`, rend: `tableau_${zone}`, part: 0.2,
  buts: [but], textes: { propose: [propose], encours: 'Le papier est toujours là. Personne n’est pressé.', rendu: [rendu] }, recompense: { objets: 1, rarete: 'commun' },
});
const CONTRATS = [
  contrat('kf1', 'foret', 'Nuits trop courtes', 1, { type: 'tuer', espece: ['loup', 'renard'], n: 2, texte: 'Vaincre des loups ou des renards blêmis' }, '« Ça hurle et ça glapit toute la nuit. Moi, je hurle toute la journée. » — la sergente', '« Bien dormi. Merci. »'),
  contrat('kf2', 'foret', 'Mains baladeuses', 2, { type: 'tuer', espece: ['brigand', 'brigand_archer'], n: 3, texte: 'Chasser les brigands' }, '« On m’a volé une louche. C’est la guerre. » — Perrine', '« La louche était dans la marmite. La guerre continue quand même. »'),
  contrat('kf3', 'foret', 'Des crocs pour Firmin', 2, { type: 'butin', objet: 'croc', espece: 'loup', n: 3, chance: 0.8, texte: 'Récolter des crocs bleuis' }, '« Achète crocs de loup. Pour les sciences. Ne posez pas de question. » — un herboriste du Sud', '« Parfaits. L’un d’eux mord encore, c’est passionnant. »'),
  contrat('kf4', 'foret', 'Le sentier du haut', 3, { type: 'tuer', espece: 'cerf', n: 3, texte: 'Écarter les cerfs blêmis' }, '« Un cerf m’a encore poursuivi jusque dans l’arbre. C’est le même arbre. » — un bûcheron', '« Je suis descendu. »'),
  contrat('kf5', 'foret', 'Ramures', 4, { type: 'butin', objet: 'ramure', espece: 'cerf', n: 3, chance: 0.75, texte: 'Rapporter des ramures' }, '« Il nous faut des portemanteaux. » — le Guet, très officiellement', '« Quatre gardes, quatre manteaux, trois ramures. On tirera au sort. »'),
  contrat('km1', 'marais', 'Trop de bonds', 5, { type: 'tuer', espece: 'grenouille', n: 6, texte: 'Vaincre des goules-rainettes' }, '« Elles ont sauté sur ma lessive. » — la hutte du fond', '« Lessive refaite. Merci. »'),
  contrat('km2', 'marais', 'Chapeaux bas', 6, { type: 'butin', objet: 'chapeau', espece: 'champignon', n: 5, chance: 0.8, texte: 'Rapporter des chapeaux de vesse' }, '« Je collectionne. » — F. Mauve', '« Je ne collectionne plus, je n’ai plus de place. Dans deux jours, je recommence. »'),
  contrat('km3', 'marais', 'Ailes dans les cheveux', 6, { type: 'tuer', espece: 'chauve_souris', n: 5, texte: 'Vaincre des Ailes-de-suie' }, '« Elles visent les chignons. » — Hermance', '« Chignon intact. Mérite salaire. »'),
  contrat('km4', 'marais', 'Encore debout', 7, { type: 'tuer', espece: 'noye', n: 5, texte: 'Recoucher les noyés' }, '« Mon beau-père est revenu. Je l’avais pourtant bien enterré. » — anonyme', '« Il est reparti. On a mis des fleurs, au cas où. »'),
  contrat('km5', 'marais', 'Encre noire', 8, { type: 'butin', objet: 'goutte', espece: 'spectre', n: 5, chance: 0.8, texte: 'Recueillir des gouttes noires' }, '« Bonne encre, ne sèche jamais. Paie bien. » — le scribe', '« J’ai écrit une lettre. Elle s’est effacée toute seule. J’en ai fait une autre. »'),
  contrat('kc1', 'cols', 'La meute blanche', 10, { type: 'tuer', espece: 'loup_blanc', n: 6, texte: 'Vaincre des loups des neiges' }, '« Ils ont mangé mon enseigne. En bois. Peinte ! » — B. Grelot', '« J’ai repeint l’enseigne. Avec du piment. »'),
  contrat('kc2', 'cols', 'Cornes givrées', 11, { type: 'butin', objet: 'corne', espece: 'cerf_givre', n: 5, chance: 0.75, texte: 'Rapporter des cornes givrées' }, '« Une corne dans un seau, et l’eau reste fraîche tout l’été. Encore faudrait-il un été. » — B. Grelot', '« Seau gelé. Main gelée. Très satisfait. »'),
  contrat('kc3', 'cols', 'Ronflements', 12, { type: 'tuer', espece: 'yeti', n: 4, texte: 'Vaincre des yétis' }, '« Ils ronflent. Ça fait des avalanches. » — un voyageur', '« Nuit calme. J’ai entendu tomber un flocon. »'),
  contrat('kc4', 'cols', 'La relève', 13, { type: 'tuer', espece: ['garde_dechu', 'tireur_dechu'], n: 5, texte: 'Relever les gardes déchus' }, '« D’autres patrouilles sont montées avant la nôtre. Il faut les relever, elles aussi. » — garde Éloi', '« Repos. »'),
  contrat('kc5', 'cols', 'Os qui marchent', 13, { type: 'tuer', espece: ['squelette_guerrier', 'crane_errant'], n: 6, texte: 'Coucher les Anciens et les crânes errants' }, '« Le vieux Guet ne veut pas dormir. Dites-leur que la relève est là. » — garde Éloi', '« Je leur ai dit aussi. On ne le dira jamais assez. »'),
];

// Toutes les quêtes et tous les contrats, par identifiant. `xp` : ce qu'elle rapporte (un contrat : voir xpDe).
for (const q of [...LISTE, ...CONTRATS]) {
  const { id, ...reste } = q;
  QUETES[id] = { id, ...typo(reste) };
  Object.defineProperty(QUETES[id], 'xp', { enumerable: true, get: () => xpQuete(q.niveau, q.part) });
}
/** L'histoire et les à-côtés, dans l'ordre où on les rencontre. */
export const ORDRE_QUETES = LISTE.map((q) => q.id);
const CONTRATS_ZONE = Object.fromEntries(Object.keys(ZONES).map((z) => [z, CONTRATS.filter((k) => k.zone === z).map((k) => k.id)]));
const A_LAFFICHE = 2;

// ───────────────────────── Lire ─────────────────────────

const liste = (e) => (Array.isArray(e) ? e : [e]);
const quantite = (but) => but.n || 1;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));

/** L'expérience d'une quête pour ce personnage. Un contrat suit son niveau, sans dépasser celui de la zone. */
export function xpDe(state, id) {
  const q = QUETES[id];
  return q.contrat ? xpQuete(borne(state.hero.niveau, q.niveau, ZONES[q.zone].niveaux[1]), q.part) : q.xp;
}

const estFait = (e, q, i) => e.compte[i] >= quantite(q.buts[i]);
/** Ce but peut-il avancer maintenant ? (buts dans l'ordre, ou « enfin ») */
function ouvert(e, q, i) {
  if (estFait(e, q, i)) return false;
  if (q.ordre || q.buts[i].enfin) for (let k = 0; k < i; k++) if (!estFait(e, q, k)) return false;
  return true;
}
/** Tous les buts sont-ils atteints ? */
export function estPrete(state, id) {
  const e = state.quetes.encours[id], q = QUETES[id];
  return !!e && q.buts.every((_, i) => estFait(e, q, i));
}

const A_LA_RONDE = 3;
/** Y a-t-il de quoi remplir ce contrat sans attendre qu'une bête revienne ? Il en faut trois à la ronde (ou autant qu'il en demande). Celles que la Blême cache, et celles qui ont un nom, ne comptent pas. */
function faisable(state, id) {
  const { zone, buts: [b] } = QUETES[id];
  return ZONES[zone].meutes.reduce((n, m) => n + (!m.nom && concerne(b, m.espece) && existe(state, zone, m) ? m.n : 0), 0) >= Math.min(A_LA_RONDE, quantite(b));
}
/** Les contrats à l'affiche dans une zone, deux au plus : les premiers de la file qui conviennent au niveau du personnage. Rien avant d'être Garde ; un seul tant que presque toute la forêt est sous la Blême. */
function affiche(state, zone) {
  if (zone === 'foret' && !vrai(state, 'grade:1')) return [];
  const file = CONTRATS_ZONE[zone], n = file.length, depuis = state.quetes.tableau[zone] || 0, out = [];
  const pris = file.filter((id) => state.quetes.encours[id]);
  for (const large of [1, 99]) {
    for (let k = 0; k < n && pris.length + out.length < A_LAFFICHE; k++) {
      const id = file[(depuis + k) % n];
      if (!pris.includes(id) && !out.includes(id) && QUETES[id].niveau <= state.hero.niveau + large && faisable(state, id)) out.push(id);
    }
  }
  return out;
}

/** Cette quête peut-elle être prise maintenant ? */
export function disponible(state, id) {
  const q = QUETES[id], Q = state.quetes;
  if (!q || Q.encours[id]) return false;
  if (q.contrat) return affiche(state, q.zone).includes(id);
  return !Q.faites.includes(id) && q.requiert.every((r) => Q.faites.includes(r)) && vrai(state, q.si);
}

/** Les quêtes d'un personnage ou d'un tableau : { proposees, encours, pretes }, des listes d'identifiants. */
export function quetesDuPnj(state, pnj) {
  const out = { proposees: [], encours: [], pretes: [] }, { encours } = state.quetes;
  for (const id in encours) {
    if (QUETES[id].rend === pnj && estPrete(state, id)) out.pretes.push(id);
    else if (QUETES[id].donneur === pnj || QUETES[id].rend === pnj) out.encours.push(id);
  }
  if (PNJS[pnj]?.tableau) out.proposees = affiche(state, PNJS[pnj].zone);
  else {
    for (const id of ORDRE_QUETES) if (QUETES[id].donneur === pnj && disponible(state, id)) out.proposees.push(id);
    out.proposees.sort((a, b) => !!QUETES[b].histoire - !!QUETES[a].histoire);      // la suite de l'histoire avant les à-côtés
  }
  return out;
}

/** Ce personnage attend-il qu'on lui parle, pour un but de quête ? Renvoie { id, but } ou null. */
export function attendParole(state, pnj) {
  const { encours } = state.quetes;
  for (const id in encours) {
    const q = QUETES[id];
    for (let i = 0; i < q.buts.length; i++) if (q.buts[i].type === 'parler' && q.buts[i].pnj === pnj && ouvert(encours[id], q, i)) return { id, but: i };
  }
  return null;
}

/** La petite flamme au-dessus d'une tête : 'prete' (à rendre, ou à qui parler), 'nouvelle', 'encours', ou null. */
export function marqueur(state, pnj) {
  const { proposees, encours, pretes } = quetesDuPnj(state, pnj);
  if (pretes.length || attendParole(state, pnj) || (pnj === 'brune' && promotionPrete(state))) return 'prete';
  return proposees.length ? 'nouvelle' : encours.length ? 'encours' : null;
}

/** Les textes d'une quête, prêts à afficher : quand = 'propose' | 'encours' | 'rendu'. Toujours une liste de répliques. */
export const textesDe = (state, id, quand) => dit(state, liste(QUETES[id].textes[quand]));

/** Les buts d'une quête, pour le journal : [{ texte, compte, n, fait, ferme (pas encore possible) }]. */
export function butsDe(state, id) {
  const q = QUETES[id], e = state.quetes.encours[id];
  return q.buts.map((b, i) => ({ texte: b.texte, compte: e ? e.compte[i] : 0, n: quantite(b), fait: !!e && estFait(e, q, i), ferme: !!e && !estFait(e, q, i) && !ouvert(e, q, i) }));
}

/**
 * Ce que rapporte une quête : { xp, choix: [objets, on en prend un], objets: [objets, on a tout] }.
 * Les objets sont tirés quand on prend la quête : avant, `choix` et `objets` sont vides, et `promesse` dit ce qu'il y aura.
 */
export function recompenseDe(state, id) {
  const q = QUETES[id], e = state.quetes.encours[id], r = q.recompense;
  return { xp: xpDe(state, id), choix: e?.choix || [], objets: e?.objets || [], promesse: r ? { n: r.choix ? 1 : r.objets, parmi: r.choix?.length || 0, rarete: r.rarete } : null };
}

// ───────────────────────── Prendre, rendre, abandonner ─────────────────────────

const change = (state) => { state.monde.change = true; };   // monde.js remettra en place objets au sol, personnages et suivi

const RAISONS = { pas_finie: 'Ce n’est pas encore fini', indisponible: 'Ce n’est plus possible' };
const refus = (code) => ({ ok: false, code, reason: RAISONS[code] });

/** Le niveau des objets que donne une quête, prise maintenant. */
const niveauLot = (state, q) => (q.contrat ? borne(state.hero.niveau, q.niveau, ZONES[q.zone].niveaux[1]) : Math.max(q.niveau, Math.min(state.hero.niveau, q.niveau + 1)));
/** Tire les objets que donnera une quête, et les note dans `e`. */
function tireRecompense(state, q, e) {
  const r = q.recompense, niveau = niveauLot(state, q);
  // un mage n'a que faire d'un bouclier : dans ce cas, une autre pièce, au hasard
  const tire = (emplacement) => tireObjet(state, { niveau, rarete: r.rarete, emplacement, classe: state.hero.classe }) || (emplacement && tire(null));
  if (r?.choix) e.choix = r.choix.map(tire).filter(Boolean);
  else if (r) e.objets = Array.from({ length: r.objets }, () => tire(null)).filter(Boolean);
}
/** Après une sauvegarde : une quête en cours dont la récompense n'existe plus (objet retiré du jeu, texte abîmé) en reçoit une neuve. */
export function verifieRecompenses(state) {
  for (const [id, e] of Object.entries(state.quetes.encours)) if (QUETES[id].recompense && !e.choix?.length && !e.objets?.length) tireRecompense(state, QUETES[id], e);
}

/** Accepte une quête. */
export function prendQuete(state, id) {
  if (!disponible(state, id)) return refus('indisponible');
  const q = QUETES[id], e = { compte: q.buts.map(() => 0) }, { lots } = state.quetes, lot = lots[id];
  // déjà prise, puis laissée : les mêmes objets l'attendent. Recommencer ne sert donc à rien (sauf si l'on a grandi depuis : ils sont alors de notre niveau)
  if (lot?.niveau === niveauLot(state, q)) { if (lot.choix) e.choix = lot.choix; if (lot.objets) e.objets = lot.objets; } else tireRecompense(state, q, e);
  delete lots[id];
  if (q.buts.some((b) => b.type === 'ramasser')) e.pris = [];
  state.quetes.encours[id] = e;
  q.buts.forEach((b, i) => { if (b.objet === 'page') e.compte[i] = Math.min(quantite(b), pagesDe(state, b.zone || q.zone).length); });     // les pages déjà trouvées comptent
  change(state);
  emit(state, 'quete_prise', { id });
  if (estPrete(state, id)) emit(state, 'quete_prete', { id });
  return { ok: true };
}

/** Rend une quête finie. choix : le numéro de l'objet choisi (0, 1, 2), s'il y en a. `auSol` : le sac était plein, l'objet attend à ses pieds. */
export function rendQuete(state, id, choix = 0) {
  if (!estPrete(state, id)) return refus('pas_finie');
  const q = QUETES[id], e = state.quetes.encours[id], xp = xpDe(state, id);
  const objets = e.choix?.length ? [e.choix[borne(choix | 0, 0, e.choix.length - 1)]] : e.objets || [];
  delete state.quetes.encours[id];
  if (q.contrat) {
    // la file avance : le contrat rendu passe derrière les autres
    const file = CONTRATS_ZONE[q.zone];
    state.quetes.tableau[q.zone] = (file.indexOf(id) + 1) % file.length;
  } else state.quetes.faites.push(id);
  change(state);
  emit(state, 'quete_rendue', { id, xp, objets });
  gagneXp(state, xp, 'quete');
  surRenduCamp(state, id);
  let auSol = false;
  for (const o of objets) auSol = donneObjet(state, o).auSol || auSol;
  if (q.chapitre) emit(state, 'chapitre', { n: FIN_CHAPITRE.n });
  return { ok: true, xp, objets, auSol };
}

/** Laisse tomber une quête : on pourra la reprendre du début, pour la même récompense. */
export function abandonneQuete(state, id) {
  const e = state.quetes.encours[id];
  if (!e) return refus('indisponible');
  if (e.choix || e.objets) state.quetes.lots[id] = { niveau: niveauLot(state, QUETES[id]), choix: e.choix, objets: e.objets };
  delete state.quetes.encours[id];
  change(state);
  emit(state, 'quete_abandonnee', { id });
  return { ok: true };
}

/** Une partie d'avant le camp a pu sauter f2 ou f3, comptées depuis comme faites (voir initCamp) : ce qu'elles donnaient n'est pas perdu. L'expérience, et l'objet qui nous sert le plus. Rend ce qui a été donné : [{ id, xp, objet }]. */
export function paieSautees(state, ids) {
  return ids.filter((id) => id === 'f2' || id === 'f3').map((id) => {
    const e = {}, mieux = (o) => o.score - (state.equipement[baseDe(o).emplacement]?.score || 0), xp = gagneXp(state, xpDe(state, id), 'quete');
    tireRecompense(state, QUETES[id], e);
    const [objet] = (e.choix || e.objets).sort((a, b) => mieux(b) - mieux(a));
    donneObjet(state, objet);
    return { id, xp, objet };
  });
}

// ───────────────────────── Avancer ─────────────────────────

function avance(state, id, but, de = 1) {
  const q = QUETES[id], e = state.quetes.encours[id], n = quantite(q.buts[but]);
  if (!e || !ouvert(e, q, but)) return false;
  e.compte[but] = Math.min(n, e.compte[but] + de);
  change(state);
  emit(state, 'quete_avance', { id, but, compte: e.compte[but], n, texte: q.buts[but].texte });
  if (estPrete(state, id)) emit(state, 'quete_prete', { id });
  return true;
}

/** Appelle f(id, numéro du but, but) pour chaque but ouvert de ce type. */
function pourChaque(state, type, f) {
  const { encours } = state.quetes;
  for (const id in encours) {
    const q = QUETES[id];
    for (let i = 0; i < q.buts.length; i++) if (q.buts[i].type === type && ouvert(encours[id], q, i)) f(id, i, q.buts[i]);
  }
}

/** Appelle f(w) pour la bête à faire revenir, quand une quête en cherche une ici et qu'il n'en reste pas une seule debout : la plus anciennement tombée. */
export function gibierManquant(state, f) {
  for (const type of ['tuer', 'butin']) pourChaque(state, type, (id, i, b) => {
    if ((b.zone || QUETES[id].zone) !== state.zone) return;
    let vieux = null;
    for (const w of state.mobs) {
      if (w.renfort || !concerne(b, w.espece, w.meute?.nom)) continue;
      if (w.mode !== 'dead') return;
      if (!vieux || w.deadT > vieux.deadT) vieux = w;
    }
    if (vieux) f(vieux);
  });
}
/** Un monstre est mort (`nom` : s'il en a un à lui) : il compte, et laisse peut-être un objet de quête (jamais plus de malchance que le double du normal). */
export function avanceMort(state, espece, nom) {
  pourChaque(state, 'tuer', (id, i, b) => { if (concerne(b, espece, nom)) avance(state, id, i); });
  pourChaque(state, 'butin', (id, i, b) => {
    if (!concerne(b, espece, nom)) return;
    const e = state.quetes.encours[id];
    e.rate = (e.rate || 0) + 1;
    if (e.rate * b.chance < 2 && state.rngButin.next() >= b.chance) return;
    e.rate = 0;
    emit(state, 'butin_quete', { id, objet: b.objet, nom: OBJETS_QUETE[b.objet][0] });
    avance(state, id, i);
  });
}
/** Un lieu vient d'être touché, atteint, ou un personnage vient d'être écouté (`seule` : pour cette quête-là). Renvoie combien de quêtes ont avancé. */
export function avanceLieu(state, type, lieu, seule = null) {
  let n = 0;
  pourChaque(state, type, (id, i, b) => {
    if (seule && id !== seule) return;
    if (type === 'parler' ? b.pnj !== lieu : !(b.lieux || [b.lieu]).includes(lieu)) return;
    const e = state.quetes.encours[id];
    if (b.lieux) {
      if ((e.vus ||= []).includes(lieu)) return;
      e.vus.push(lieu);
    }
    if (avance(state, id, i)) n++;
  });
  return n;
}
/** Peut-on toucher ce lieu maintenant ? 'veilleuse' vaut pour celle de la zone de la quête (ou du but). */
export function lieuUtile(state, lieu, zone) {
  let oui = false;
  pourChaque(state, 'activer', (id, i, b) => { if ((b.lieux || [b.lieu]).includes(lieu) && (b.zone || QUETES[id].zone) === zone && !state.quetes.encours[id].vus?.includes(lieu)) oui = true; });
  return oui;
}
/** Ramasse un objet de quête posé au sol. `cle` : lequel (voir objetVoulu). `zone` : où il était, si une quête n'en veut que d'une zone. */
export function avanceObjet(state, objet, cle, zone) {
  let n = 0;
  pourChaque(state, 'ramasser', (id, i, b) => {
    if (b.objet !== objet || (zone && zone !== (b.zone || QUETES[id].zone))) return;
    (state.quetes.encours[id].pris ||= []).push(cle);
    if (avance(state, id, i)) n++;
  });
  return n;
}
/** Cet objet posé dans la zone est-il attendu par une quête, et pas encore pris ? */
export function objetVoulu(state, objet, cle) {
  let oui = false;
  pourChaque(state, 'ramasser', (id, i, b) => { if (b.objet === objet && !state.quetes.encours[id].pris?.includes(cle)) oui = true; });
  return oui;
}

/** Les pages du carnet trouvées, celles d'une zone ou toutes, dans l'ordre. */
export const pagesDe = (state, zone) => state.quetes.pages.filter((n) => !zone || ZONES[zone].objets.some((o) => o.objet === `page_${n}`)).sort((a, b) => a - b);
/** Le carnet, pour le journal : [{ n, titre, texte }]. */
export const carnet = (state) => pagesDe(state).map((n) => ({ n, ...PAGES[n] }));
/** Une page du carnet vient d'être ramassée. */
export function trouvePage(state, n) {
  if (state.quetes.pages.includes(n)) return;
  state.quetes.pages.push(n);
  avanceObjet(state, 'page', `page_${n}`, Object.keys(ZONES).find((z) => ZONES[z].objets.some((o) => o.objet === `page_${n}`)));
  emit(state, 'lecture', { titre: PAGES[n].titre, texte: PAGES[n].texte, page: n });
}
/** Ce qu'on lit en touchant un lieu. */
export const lecture = (lieu) => LECTURES[lieu] || '';

// ───────────────────────── Où aller ─────────────────────────

const VERS = { foret: { marais: 'marais', cols: 'marais' }, marais: { foret: 'foret', cols: 'cols' }, cols: { foret: 'marais', marais: 'marais' } };
const d2 = (h, p) => (p.x - h.x) ** 2 + (p.z - h.z) ** 2;

/** Où se trouve un personnage en ce moment (zone et place), selon l'avancée de l'histoire. */
export function placePnj(state, pnj) {
  const zone = PNJS[pnj]?.zone, Z = ZONES[zone];
  if (!Z) return null;
  if (PNJS[pnj].tableau) return vrai(state, Z.tableau.si) ? { zone, x: Z.tableau.x, z: Z.tableau.z } : null;
  const p = posteDe(state, pnj) || Z.pnj.find((o) => o.id === pnj && present(state, o));
  return p ? { zone, x: p.x, z: p.z } : null;
}
/** Est-ce là, en ce moment ? Un personnage, une meute… (`des` et `jusqua` : des conditions, voir conditions.js) */
export const present = (state, p) => vrai(state, p.des) && !(p.jusqua && vrai(state, p.jusqua));

const TROP_FORT = 30, DEJA_VIDE = 200;      // combien de mètres de détour valent un niveau de trop, ou un campement vide
const FIDELE = 10;                          // m : on garde le repère qu'on suivait tant qu'un autre n'est pas plus près d'autant (sinon, entre deux, il change à chaque pas)
/** Ce but vise-t-il ce monstre (ou cette meute) ? Une bête qui a un nom ne sert de repère qu'à la quête qui la nomme. */
const concerne = (b, espece, nom) => liste(b.espece).includes(espece) && (!b.unique || b.unique === nom);
function vide(state, zone, meute) {
  if (zone !== state.zone) return false;
  for (const w of state.mobs) if (w.meute === meute && w.mode !== 'dead') return false;
  return true;
}
/** Range dans `out` l'endroit où aller pour ce but : { zone, x, z, r, nom, ici }. Hors de la zone : la porte qui y mène. Rend null, sans toucher à `out`, s'il n'y a nulle part où aller en ce moment. (ax, az) : le repère d'avant. */
function vise(state, id, but, out, ax, az) {
  const q = QUETES[id], b = q.buts[but], h = state.hero, e = state.quetes.encours[id];
  let zone = b?.zone || q.zone, x = 0, z = 0, r = 3, nom = '', best = Infinity;
  const prend = (p, rr, n, detour = 0) => { const d = Math.sqrt(d2(h, p)) + detour - (p.x === ax && p.z === az ? FIDELE : 0); if (d < best) { best = d; x = p.x; z = p.z; r = rr; nom = n; } };
  if (!b || b.type === 'parler') {                                                    // parler, ou rendre la quête
    const pnj = b ? b.pnj : q.rend, p = placePnj(state, pnj);
    if (!p) return null;
    zone = p.zone; x = p.x; z = p.z; nom = PNJS[pnj].nom;
  } else if (b.indice) { ({ x, z, r, nom } = b.indice); } else {
    const Z = ZONES[zone];
    if (b.type === 'tuer' || b.type === 'butin') {
      // plutôt un groupe à sa portée que le plus proche, et jamais un endroit qu'on vient de vider si on peut aller ailleurs
      for (const m of Z.meutes) if (concerne(b, m.espece, m.nom) && !m.nom === !b.unique && existe(state, zone, m)) prend(m, m.r, m.nom || BESTIAIRE[m.espece]?.nom || '', TROP_FORT * Math.max(0, m.niveaux[1] - h.niveau) + (vide(state, zone, m) ? DEJA_VIDE : 0));
    } else if (b.type === 'ramasser') {
      Z.objets.forEach((o, k) => {
        const page = b.objet === 'page' && o.objet.startsWith('page_');
        if (page ? !state.quetes.pages.includes(+o.objet.slice(5)) : o.objet === b.objet && !e?.pris?.includes(`${zone}:${k}`)) prend(o, 2, OBJETS_QUETE[b.objet][0]);
      });
    } else if (b.type === 'activer') {
      for (const lieu of b.lieux || [b.lieu]) {
        if (e?.vus?.includes(lieu)) continue;
        const p = lieu === 'veilleuse' ? Z.veilleuse : Z.points.find((o) => o.id === lieu);
        if (p) prend(p, lieu === 'veilleuse' ? 5 : 2, p.nom);
      }
    } else { const l = Z.lieux.find((o) => o.id === b.lieu); if (l) prend(l, l.r, l.nom); }
    if (best === Infinity) return null;
  }
  out.zone = zone; out.ici = zone === state.zone;
  if (!out.ici) {
    const porte = ZONES[state.zone].passages.find((p) => p.vers === VERS[state.zone][zone]);
    x = porte.x; z = porte.z; r = porte.r; nom = porte.nom;
  }
  out.x = x; out.z = z; out.r = r; out.nom = nom;
  return out;
}

const MONTRE = 3;
/** Refait la liste du suivi. Appelé par monde.js seulement quand une quête a bougé. */
export function refaitSuivi(state) {
  const { encours, epingles } = state.quetes;
  // d'abord ce que le joueur a mis en tête, le dernier choisi devant
  const rang = (id) => (epingles.includes(id) ? epingles.indexOf(id) - MONTRE : estPrete(state, id) ? 1 : QUETES[id].histoire ? 2 : QUETES[id].zone === state.zone ? 3 : 4);
  const ids = Object.keys(encours).sort((a, b) => rang(a) - rang(b)), h = ids.findIndex((id) => QUETES[id].histoire);
  if (h > 1) ids.splice(1, 0, ids.splice(h, 1)[0]);      // l'histoire garde toujours une des deux premières lignes : téléphone couché, on n'en voit que deux
  ids.length = Math.min(ids.length, MONTRE);
  return ids.map((id) => ({ id, titre: QUETES[id].titre, histoire: !!QUETES[id].histoire, contrat: !!QUETES[id].contrat, prete: estPrete(state, id), rend: PNJS[QUETES[id].rend].nom, buts: butsDe(state, id), ou: { but: null } }));
}
/** Remet à jour les repères du suivi : le but ouvert le plus proche, et son numéro dans `ou.but` (null : la quête est prête, ou il n'y a nulle part où aller). Ne crée rien. */
export function vaOu(state, suivi) {
  for (const s of suivi) {
    const q = QUETES[s.id], e = state.quetes.encours[s.id];
    if (!e) continue;
    s.ou.but = null;
    if (s.prete) { vise(state, s.id, -1, s.ou); continue; }
    const ax = s.ou.x, az = s.ou.z;
    let best = Infinity, but = -1;
    for (let i = 0; i < q.buts.length; i++) {
      if (!ouvert(e, q, i) || !vise(state, s.id, i, s.ou, ax, az)) continue;
      const d = Math.sqrt(d2(state.hero, s.ou)) - (s.ou.x === ax && s.ou.z === az ? FIDELE : 0) + (s.ou.ici ? 0 : 1e3);          // d'abord ce qui se fait ici, puis la porte
      if (d < best) { best = d; but = i; }
    }
    if (but >= 0) { vise(state, s.id, but, s.ou, ax, az); s.ou.but = but; }
  }
}

/** Les quêtes à montrer pendant le jeu (3 au plus) : [{ id, titre, histoire, contrat, prete, rend, buts, ou: { zone, x, z, r, nom, ici, but } (sans zone : nulle part où aller en ce moment ; but : le numéro de celui où l'on va, ou null) }]. Toujours la même liste tant que rien ne change. */
export const suivi = (state) => state.monde.suivi;

/** Garde une quête en haut du suivi, ou la relâche. */
export function epingle(state, id) {
  const l = state.quetes.epingles, i = l.indexOf(id);
  if (i >= 0) l.splice(i, 1); else if (state.quetes.encours[id]) l.unshift(id);
  l.length = Math.min(l.length, MONTRE);
  change(state);
}

/** Aller voir quelqu'un : { pnj, nom, titre, zone, x, z, ici }, ou null s'il n'est nulle part. Hors de la zone : la porte qui y mène. */
function voir(state, pnj, titre) {
  const p = placePnj(state, pnj);
  if (!p) return null;
  const ici = p.zone === state.zone, porte = ici ? p : ZONES[state.zone].passages.find((o) => o.vers === VERS[state.zone][p.zone]);
  return { pnj, nom: PNJS[pnj].nom, titre, zone: p.zone, x: porte.x, z: porte.z, ici };
}
/** Rien en cours ? La prochaine personne à aller voir pour l'histoire : { pnj, nom, titre, zone, x, z, ici, id (la quête), histoire }, ou null si tout est fini. Un grade à recevoir passe avant tout (promotion: true). */
export function prochainPas(state) {
  if (promotionPrete(state)) return { ...voir(state, 'brune', 'Un nouveau grade'), promotion: true };
  let autre = null;
  for (const id of ORDRE_QUETES) {
    const { donneur, titre, histoire } = QUETES[id];
    if ((!histoire && autre) || !disponible(state, id)) continue;
    const pas = voir(state, donneur, titre);
    if (!pas) continue;
    if (histoire) return { ...pas, id, histoire: true };
    autre = { ...pas, id, histoire: false };
  }
  return autre;
}
/** L'histoire attend-elle qu'on aille parler à quelqu'un ? Vrai quand aucune de ses quêtes n'est en cours. */
export const histoireAttend = (state) => { for (const id in state.quetes.encours) if (QUETES[id].histoire) return false; return true; };

/**
 * Il doit toujours rester assez à trouver pour finir. Si une mise à jour du jeu a déplacé des objets ou des lieux depuis la sauvegarde,
 * ceux qu'on avait pris se reprennent : on garde ce qui est compté, et on ne cherche jamais quelque chose qui n'est plus là.
 */
function debloque(q, e, pages) {
  q.buts.forEach((b, i) => {
    const zone = b.zone || q.zone, objets = ZONES[zone].objets;
    if (b.objet === 'page') e.compte[i] = Math.max(e.compte[i], Math.min(quantite(b), new Set(pages.filter((n) => objets.some((o) => o.objet === `page_${n}`))).size));
    const manque = quantite(b) - e.compte[i];
    if (manque <= 0 || b.objet === 'page') return;
    const reprend = (cle, tout) => { if (e[cle] && tout.filter((x) => !e[cle].includes(x)).length < manque) e[cle] = e[cle].filter((x) => !tout.includes(x)); };
    if (b.type === 'ramasser') reprend('pris', objets.flatMap((o, k) => (o.objet === b.objet ? [`${zone}:${k}`] : [])));
    if (b.lieux) reprend('vus', b.lieux);
  });
}

/** Remet d'aplomb les quêtes venues d'une sauvegarde : ce qui n'existe plus est retiré, le reste est gardé. */
export function rangeQuetes(brut) {
  const o = brut && typeof brut === 'object' ? brut : {}, tab = (t) => (Array.isArray(t) ? t : []);
  const faites = [...new Set(tab(o.faites).filter((id) => QUETES[id] && !QUETES[id].contrat))], encours = {}, lots = {};
  const objets = (t) => tab(t).filter((x) => x && typeof x === 'object' && baseDe(x) && Number.isFinite(x.score));
  for (const [id, e] of Object.entries(o.encours && typeof o.encours === 'object' ? o.encours : {})) {
    const q = QUETES[id];
    if (!q || faites.includes(id) || !e || typeof e !== 'object') continue;
    encours[id] = { compte: q.buts.map((b, i) => borne(Math.round(Number(tab(e.compte)[i])) || 0, 0, quantite(b))) };
    if (e.choix) encours[id].choix = objets(e.choix);
    if (e.objets) encours[id].objets = objets(e.objets);
    if (e.pris) encours[id].pris = tab(e.pris).filter((s) => typeof s === 'string');
    if (e.vus) encours[id].vus = tab(e.vus).filter((s) => typeof s === 'string');
    if (Number.isFinite(e.rate)) encours[id].rate = borne(Math.round(e.rate), 0, 99);       // la malchance déjà eue compte toujours
    debloque(q, encours[id], tab(o.pages));
  }
  for (const [id, l] of Object.entries(o.lots && typeof o.lots === 'object' ? o.lots : {})) {
    if (!QUETES[id] || faites.includes(id) || encours[id] || !Number.isFinite(l?.niveau)) continue;
    const cle = l.choix ? 'choix' : 'objets', t = objets(l[cle]);
    if (t.length) lots[id] = { niveau: l.niveau, [cle]: t };
  }
  const tableau = {};
  for (const z in CONTRATS_ZONE) tableau[z] = borne(Math.round(Number(o.tableau?.[z])) || 0, 0, CONTRATS_ZONE[z].length - 1);
  return {
    encours, faites, tableau, lots,
    pages: [...new Set(tab(o.pages).filter((n) => Number.isInteger(n) && PAGES[n]))],
    epingles: tab(o.epingles).filter((id) => encours[id]).slice(0, MONTRE),
  };
}
