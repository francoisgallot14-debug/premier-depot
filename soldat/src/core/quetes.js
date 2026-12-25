// Les quêtes : ce qu'on demande, ce qu'on dit, ce qu'on gagne ; puis les règles qui les font avancer.
// Tout est dans des tables : on peut changer un texte, un nombre ou une récompense sans toucher au reste.
import { ZONES } from './zones.js';
import { PNJS, PAGES, LECTURES, FIN_CHAPITRE, typo, dit } from './dialogues.js';
import { xpQuete, gagneXp } from './niveaux.js';
import { tireObjet, donneObjet } from './objets.js';
import { BESTIAIRE } from './bestiaire.js';
import { emit } from './outils.js';

/** Les objets de quête : [au singulier, au pluriel]. Ils ne vont pas dans le sac, la quête les compte. */
export const OBJETS_QUETE = typo({
  buche: ['Bûche', 'Bûches'], page: ['Page du carnet', 'Pages du carnet'], lanterne_adele: ['Lanterne d’Adèle', 'Lanterne d’Adèle'],
  saucisse: ['Saucisse de Perrine', 'Saucisses de Perrine'], bourse: ['Bourse du Guet', 'Bourse du Guet'], suif: ['Pain de suif', 'Pains de suif'],
  insigne_tordu: ['Insigne tordu', 'Insigne tordu'], jarre: ['Jarre d’huile', 'Jarres d’huile'],
  corde: ['Bout d’amarre', 'Bouts d’amarre'], clochette: ['Clochette pâle', 'Clochettes pâles'], ruban: ['Ruban de Josse', 'Ruban de Josse'],
  lueur: ['Lueur', 'Lueurs'], braises_marais: ['Braises de Tristelande', 'Braises de Tristelande'],
  grelot: ['Grelot de Cerise', 'Grelots de Cerise'], insigne: ['Insigne du Guet', 'Insignes du Guet'], toison: ['Toison de givre', 'Toisons de givre'],
  meule: ['Meule de tomme', 'Meules de tomme'], braise_nid: ['Braises de Givrelune', 'Braises de Givrelune'],
  croc: ['Croc bleui', 'Crocs bleuis'], ramure: ['Ramure pâle', 'Ramures pâles'], chapeau: ['Chapeau de vesse', 'Chapeaux de vesse'],
  goutte: ['Goutte noire', 'Gouttes noires'], corne: ['Corne givrée', 'Cornes givrées'],
});

/*
 * Une quête : donneur (qui la propose), rend (à qui on la rapporte), requiert (les quêtes à avoir rendues avant).
 * part : l'expérience, en part du niveau où on la fait (0,3 = 30 % de ce qu'il faut pour monter).
 * histoire: true pour le fil principal.  ordre: true si les buts se font dans l'ordre.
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
        'La Veilleuse s’est éteinte cette nuit. Toute la patrouille dort, et ce n’est pas un vrai sommeil. Personne d’autre n’a rouvert les yeux.',
        'La Blême descend déjà entre les arbres. Il nous faut un feu, même petit. Tu veux bien ramasser du bois ?',
      ],
      encours: 'Un feu, ça commence par une bûche. Regarde au bord de la clairière.',
      rendu: ['Voilà. Un petit feu ne remplace pas la grande, mais il ne demande rien à personne.', 'Va voir la sergente Brune, près des tentes. Elle crie, mais c’est sa jambe.'],
    },
    recompense: { choix: ['tete', 'mains', 'epaules'], rarete: 'commun' },
  },
  {
    id: 'f2', zone: 'foret', histoire: true, titre: 'Des loups, forcément', niveau: 1, requiert: ['f1'], donneur: 'brune', rend: 'brune', part: 0.45,
    buts: [{ type: 'tuer', espece: 'loup', n: 5, texte: 'Vaincre des loups blêmis' }],
    textes: {
      propose: [
        'Toi. Debout, avec toutes tes jambes. Félicitations, c’est une promotion.',
        'Les loups viennent jusqu’aux tentes. La nuit où ils arrivent, la Veilleuse s’éteint. Je ne crois pas aux coïncidences.',
        'Cinq loups de moins, et on respire. Regarde-les bien dans les yeux. Enfin, après.',
      ],
      encours: 'Cinq loups. Je compterais bien moi-même, mais on m’a interdit de me lever.',
      rendu: ['Des yeux creux, qui luisent bleu ? Les loups de Chênebrume ont les yeux jaunes.', 'La Blême les a vidés. Ils ne chassent pas. Ils ne savent plus qu’ils sont des loups.', 'Ne le dis pas à Perrine. Elle ferait des provisions.'],
    },
    recompense: { choix: ['arme', 'torse', 'jambes'], rarete: 'commun' },
  },
  {
    id: 'f3', zone: 'foret', titre: 'Quarante-deux saucisses', niveau: 1, requiert: ['f1'], donneur: 'perrine', rend: 'perrine', part: 0.35,
    buts: [{ type: 'butin', objet: 'saucisse', espece: 'renard', n: 6, chance: 0.8, texte: 'Reprendre les saucisses aux renards' }],
    textes: {
      propose: ['Les renards ont emporté mon chapelet de saucisses. Quarante-deux saucisses ! On n’abandonne pas quarante-deux saucisses.', 'Rapporte-m’en six. Même mordillées. Surtout, ne me dis pas lesquelles.'],
      encours: 'Tu reviens sans saucisses ? Alors tu ne reviens pas vraiment.',
      rendu: ['Celle-ci a connu des jours meilleurs, mais elle est de la famille.', 'C’est drôle : ils ne les ont même pas mangées. Un renard qui vole sans manger, moi, ça me coupe l’appétit. Et rien ne me coupe l’appétit.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'f4', zone: 'foret', histoire: true, titre: 'Des traces de bottes', niveau: 2, requiert: ['f2'], donneur: 'brune', rend: 'brune', part: 0.35,
    buts: [
      { type: 'activer', lieu: 'tonneaux_vides', nom: 'Tonneaux', n: 1, texte: 'Examiner la réserve d’huile' },
      { type: 'tuer', espece: ['brigand', 'brigand_archer'], n: 6, texte: 'Chasser les brigands' },
    ],
    textes: {
      propose: ['Une Veilleuse, ça boit de l’huile. La nôtre n’a pas été livrée depuis trois jours.', 'Va voir la réserve, au nord-est. Examine les tonneaux.', 'Et si quelqu’un traîne là-bas, demande-lui ce qu’il fait. Poliment, mais l’arme à la main.'],
      encours: 'La réserve est au nord-est, au bout du sentier. Des tonneaux, ça ne part pas tout seul.',
      rendu: ['Ouverts à la hache, et des traces de bottes ? Les loups ne portent pas de bottes. … Je leur dois des excuses.', 'Quelqu’un a voulu que le feu ait soif. Et quelqu’un a montré la réserve à ces brigands. Seul le Guet savait où elle était.'],
    },
    recompense: { choix: ['bouclier', 'mains', 'pieds'], rarete: 'soigne' },
  },
  {
    id: 'f6', zone: 'foret', titre: 'Trois bornes', niveau: 2, requiert: ['f1'], donneur: 'tancrede', rend: 'tancrede', part: 0.35,
    buts: [{ type: 'activer', lieux: ['borne_nord', 'borne_est', 'borne_ouest'], nom: 'Bornes', n: 3, texte: 'Lire les trois bornes à voix haute' }],
    textes: {
      propose: ['Je perds des noms, {nom}. Tu vois, le tien, je l’ai encore. Mais il en manque, et je ne sais pas lesquels.', 'Quand j’étais jeune, j’ai gravé les plus importants sur trois bornes, au bord des sentiers.', 'Va les lire. À voix haute, s’il te plaît. Les noms aiment bien ça.'],
      encours: 'Une au nord, une à l’est, une à l’ouest. À voix haute, hein ?',
      rendu: ['Adèle. … Adèle ! Elle ramait comme personne, et elle chantait comme une porte.', 'Cinquante ans, {nom}. Comment peut-on égarer cinquante ans ?', 'Assieds-toi un peu. Je vais te parler d’elle, pendant que je l’ai.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'f7', zone: 'foret', titre: 'Des chandelles pour ce soir', niveau: 3, requiert: ['f3'], donneur: 'perrine', rend: 'perrine', part: 0.3,
    buts: [{ type: 'butin', objet: 'suif', espece: 'cerf', n: 6, chance: 0.9, texte: 'Récolter le suif des cerfs blêmis' }],
    textes: {
      propose: ['On n’y voit plus rien dès que le soir tombe. Il me faut des chandelles, donc du suif, donc un cerf. Plusieurs cerfs.', 'Attention : ceux-là ne broutent plus. Ils baissent la tête et ils foncent. Fais un pas de côté, et laisse-leur l’arbre.'],
      encours: 'Six pains de suif. Pas un de moins, je compte mieux que les brigands.',
      rendu: ['Regarde-moi ça. Elles brûlent bleu une seconde, et puis jaune. Comme si le suif se souvenait.', 'Tiens, une pour toi. Ça ne fait pas fuir la Blême, mais ça fait du bien.'],
    },
    recompense: { choix: ['cou', 'dos', 'taille'], rarete: 'soigne' },
  },
  {
    id: 'f5', zone: 'foret', histoire: true, titre: 'Six-Doigts', niveau: 4, requiert: ['f4'], donneur: 'brune', rend: 'brune', part: 0.3,
    buts: [
      { type: 'tuer', espece: 'chef_brigand', n: 1, texte: 'Vaincre Renart Six-Doigts' },
      { type: 'butin', objet: 'bourse', espece: 'chef_brigand', n: 1, chance: 1, texte: 'Trouver qui l’a payé' },
    ],
    textes: {
      propose: ['Les brigands obéissent à Renart Six-Doigts. Il en a cinq, comme tout le monde, mais il compte mal.', 'Son camp est tout à l’est, dans un creux. Il appellera à l’aide, il n’est pas fier. Je veux savoir qui l’a payé.'],
      encours: 'À l’est, dans le creux. Éclaircis ses hommes d’abord, un par un.',
      rendu: ['Cette bourse… C’est Perrine qui les coud. Pour le Guet. Rien que pour le Guet.', 'Et qu’a-t-il dit, avant de tomber ? “Il n’a pas marchandé. Il pleurait.” … Je n’aime pas ça du tout.'],
    },
    recompense: { choix: ['arme', 'torse', 'tete'], rarete: 'soigne' },
  },
  {
    id: 'f8', zone: 'foret', histoire: true, titre: 'Le plus vieux loup', niveau: 5, requiert: ['f5'], donneur: 'brune', rend: 'brune', part: 0.3,
    buts: [
      { type: 'tuer', espece: 'croc_gris', n: 1, texte: 'Vaincre Croc-Gris dans sa tanière' },
      { type: 'butin', objet: 'insigne_tordu', espece: 'croc_gris', n: 1, chance: 1, texte: 'Voir ce qu’il gardait' },
    ],
    textes: {
      propose: ['Il reste un témoin. Croc-Gris, le plus vieux loup de la forêt. Il dormait au pied de la tour depuis quinze ans, et personne n’osait le déranger.', 'S’il a vu quelque chose, c’est dans sa tanière qu’on le saura. Au nord-ouest. Prends ton temps, et ce que tu as de mieux sur le dos.'],
      encours: 'Quand il hurle, sa meute arrive. Quand il bondit, sois ailleurs.',
      rendu: ['Un insigne du Guet. Tordu par des crocs. Il a mordu celui qui éteignait le feu. Ce vieux loup gardait la tour mieux que nous.', 'Retourne-le. “A. V.” … Aubin. Aubin Vaur. Notre capitaine.', 'Des crocs n’éteignent pas un feu. Des mains, si.'],
    },
    recompense: { choix: ['arme', 'epaules', 'jambes'], rarete: 'rare' },
  },
  {
    id: 'f9', zone: 'foret', histoire: true, titre: 'La lanterne d’Adèle', niveau: 5, requiert: ['f8'], donneur: 'tancrede', rend: 'tancrede', part: 0.35,
    buts: [
      { type: 'butin', objet: 'jarre', espece: ['brigand', 'brigand_archer', 'chef_brigand'], n: 6, chance: 0.9, texte: 'Reprendre l’huile aux brigands' },
      { type: 'ramasser', objet: 'lanterne_adele', n: 1, texte: 'Trouver la lanterne dans la cabane de Tancrède' },
      { type: 'activer', lieu: 'veilleuse', nom: 'Veilleuse', n: 1, enfin: true, texte: 'Rallumer la Veilleuse de Chênebrume' },
    ],
    textes: {
      propose: ['Un insigne, une bourse, de l’huile volée… Je ne comprends pas tout. Mais je sais rallumer un feu.', 'Il faut six jarres d’huile. Les brigands en ont gardé. Et il faut une braise : toutes celles de la tour ont disparu. Toutes, sauf une.', 'Adèle laissait toujours sa lanterne allumée dans notre cabane, à l’ouest. Elle disait : “Au cas où.” Je n’ai jamais demandé au cas où quoi.'],
      encours: 'De l’huile, la lanterne, et la tour, au nord. Je t’attends ici. Mes genoux n’aiment pas les marches.',
      rendu: ['Elle brûle. Tu sens ? L’air a de nouveau un goût.', 'Merci, {nom}. Tu vois, ton nom, je le tiens bien. C’est drôle… c’est le mien que je cherche, à présent.', 'Ne fais pas cette tête. Il finira par revenir. Il fait chaud, et quelqu’un m’apporte toujours de la soupe.'],
    },
    recompense: { choix: ['torse', 'bouclier', 'dos'], rarete: 'rare' },
  },

  // ═════════════════════════ Marais de Tristelande ═════════════════════════
  {
    id: 'm1', zone: 'marais', histoire: true, titre: 'La marmite qui luisait', niveau: 5, requiert: ['f9'], donneur: 'brune', rend: 'isaure', part: 0.12,
    buts: [{ type: 'parler', pnj: 'isaure', n: 1, texte: 'Trouver Isaure, la passeuse, dans le marais', repliques: ['Une pièce par tête. … Toi, tu cherches quelqu’un. Ça se voit à tes pieds.'] }],
    textes: {
      propose: ['Les autres se réveillent. L’un d’eux a vu Aubin partir vers le sud, la nuit où tout s’est éteint. Il portait une marmite de fer, et elle luisait.', 'Nos braises. Il va vers Tristelande. Personne ne traverse ce marais sans Isaure, la passeuse. Trouve-la.', 'Et… ramène-le, {nom}. Entier, si possible. C’est mon ami.'],
      encours: 'La porte du marais est tout au sud, après la mare. La Blême s’est écartée, on peut passer.',
      rendu: ['Un homme avec une marmite ? Il m’a payée trois fois le prix pour que je ne dise rien.', 'Alors je ne dis rien.'],
    },
    recompense: null,
  },
  {
    id: 'm2', zone: 'marais', histoire: true, titre: 'Le prix du silence', niveau: 5, requiert: ['m1'], donneur: 'isaure', rend: 'isaure', part: 0.28,
    buts: [{ type: 'butin', objet: 'corde', espece: 'grenouille', n: 8, chance: 0.8, texte: 'Reprendre les amarres aux goules-rainettes' }],
    textes: {
      propose: ['Se taire, c’est mon métier. Mais on peut échanger.', 'Des goules-rainettes ont avalé les amarres de mon bac. Rapporte-moi huit bouts de corde, et la mémoire me reviendra peut-être.'],
      encours: 'Elles sautent. Le rond par terre, c’est là qu’elles tombent. N’y sois pas.',
      rendu: ['Bien. Un nœud à chaque bout, et mon bac tient.', 'Il avait les mains brûlées jusqu’aux poignets. Il parlait à la marmite. Il disait : “Pas elle.” Toute la traversée.', 'Et il a perdu des feuilles. Un carnet. Le vent les a prises. Je n’ai pas couru. Je ne sais pas lire, et je ne voulais pas que ça se sache.'],
    },
    recompense: { choix: ['pieds', 'taille', 'mains'], rarete: 'soigne' },
  },
  {
    id: 'm4', zone: 'marais', titre: 'Ce qui ne tue pas', niveau: 6, requiert: ['m1'], donneur: 'firmin', rend: 'firmin', part: 0.28,
    buts: [
      { type: 'ramasser', objet: 'clochette', n: 6, texte: 'Cueillir des clochettes pâles au bord de l’eau' },
      { type: 'tuer', espece: 'chauve_souris', n: 8, texte: 'Éloigner les Ailes-de-suie' },
    ],
    textes: {
      propose: ['Ne touche à rien ! … Trop tard, tu as touché la table. Tu sens tes doigts ? Parfait, c’est donc la bonne table.', 'Je prépare un remède contre la Blême. Il me faut six clochettes pâles, celles qui poussent les pieds dans l’eau.', 'Les Ailes-de-suie tournent autour, alors éclaircis-les un peu. Elles mordent, mais c’est très instructif.'],
      encours: 'Au bord de l’eau, les clochettes. Si tu en vois deux, prends celle de gauche.',
      rendu: ['Magnifiques ! Je goûte. … Note l’heure.', '… Rien. Ah, si : je sens mes oreilles. Ça ne soigne pas la Blême, mais ça réchauffe. C’est déjà énorme, par ici.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'm3', zone: 'marais', histoire: true, titre: 'Feuilles volantes', niveau: 6, requiert: ['m2'], donneur: 'isaure', rend: 'hermance', part: 0.3,
    buts: [{ type: 'ramasser', objet: 'page', n: 5, texte: 'Retrouver les pages du carnet' }],
    textes: {
      propose: ['Cinq feuilles. Le bac, le carrefour, le cimetière, l’arbre, l’abbaye. J’ai regardé où elles tombaient. C’est tout ce que j’ai fait.', 'Porte-les à Hermance, au refuge. Elle sait lire. Elle lit même ce qu’on ne lui montre pas.'],
      encours: 'Le bac, à l’est. Le carrefour, au milieu. Le cimetière et l’arbre, à l’ouest. L’abbaye, plus bas.',
      rendu: ['Donne. … Oui. … Oui, c’est bien ça. Il a fini par comprendre, le petit Aubin.', 'Les Veilleuses ne vivent pas de bois, {nom}. Elles mangent la mémoire de celui qui les garde. Un souvenir par-ci, un nom par-là.', 'Tancrède, moi, les autres. Et quand il ne reste rien, on nous remplace.', 'À Chênebrume, la suivante devait être Lise. Sa fille.'],
    },
    recompense: { choix: ['arme', 'cou', 'dos'], rarete: 'soigne' },
  },
  {
    id: 'm5', zone: 'marais', histoire: true, titre: 'La cloche des Partis', niveau: 8, requiert: ['m3'], donneur: 'hermance', rend: 'hermance', part: 0.3,
    buts: [
      { type: 'tuer', espece: 'noye', n: 8, texte: 'Recoucher les noyés' },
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
    id: 'm6', zone: 'marais', titre: 'Un ruban rouge', niveau: 8, requiert: ['m3'], donneur: 'isaure', rend: 'isaure', part: 0.26,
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
    id: 'm7', zone: 'marais', titre: 'Des voix en bouteille', niveau: 9, requiert: ['m4', 'm5'], donneur: 'firmin', rend: 'firmin', part: 0.26,
    buts: [{ type: 'butin', objet: 'lueur', espece: 'spectre', n: 8, chance: 0.85, texte: 'Recueillir les lueurs des feux follets noirs' }],
    textes: {
      propose: ['J’ai fait une découverte. Les feux follets noirs, ce sont des souvenirs ! Des morceaux que la Blême n’a pas digérés.', 'Rapporte-moi huit lueurs, je les mettrai en bouteille. J’ai déjà les bouchons.'],
      encours: 'Eux passent à travers les murs, leurs tirs non. Une colonne, c’est très bien, une colonne.',
      rendu: ['Écoute celle-ci ! Une recette de tarte aux prunes. Et celle-là : un enfant qui compte des canards.', 'Et la dernière… C’est la voix d’Hermance. Toute jeune. Elle appelle quelqu’un. “Gaspard !”', 'Je vais lui porter la bouteille. … Dis, tu crois que je dois frapper avant d’entrer ?'],
    },
    recompense: { objets: 1, rarete: 'rare' },
  },
  {
    id: 'm8', zone: 'marais', histoire: true, titre: 'Le Roi Vesse', niveau: 10, requiert: ['m5'], donneur: 'hermance', rend: 'hermance', part: 0.31,
    buts: [
      { type: 'tuer', espece: 'champignon', n: 8, texte: 'Dégager le chemin des vesses' },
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
    id: 'm9', zone: 'marais', histoire: true, titre: 'La part d’Hermance', niveau: 10, requiert: ['m8'], donneur: 'hermance', rend: 'hermance', part: 0.22,
    buts: [{ type: 'activer', lieu: 'veilleuse', nom: 'Veilleuse', n: 1, texte: 'Rallumer la Veilleuse de Tristelande' }],
    textes: {
      propose: ['Tu as les braises. Il ne manque que ce qu’elles mangent.', 'Ne discute pas, {nom}. J’ai quatre-vingt-un ans de souvenirs, dont une bonne moitié de pluie. Qu’elles se servent.', 'Mais c’est moi qui choisis. Personne ne m’avait jamais dit qu’on pouvait choisir. Va, allume.'],
      encours: 'La tour est au milieu du lac, au bout des pontons. J’ai déjà fait mon tri.',
      rendu: ['Oh, la belle flambée !', { si: 'm7', t: 'J’ai donné tous les lundis. Et les rages de dents. Et un cousin que je n’aimais pas. J’ai gardé Gaspard.', sinon: 'J’ai donné tous les lundis. Et les rages de dents. Et un cousin que je n’aimais pas. J’ai gardé le meilleur.' }, 'Aubin, lui, n’a rien demandé à personne. Il a tout pris sur son dos : la peur, et les braises. Il est monté vers Givrelune. Là-haut, c’est la plus vieille des Veilleuses.'],
    },
    recompense: { choix: ['torse', 'epaules', 'jambes'], rarete: 'rare' },
  },

  // ═════════════════════════ Cols de Givrelune ═════════════════════════
  {
    id: 'c1', zone: 'cols', histoire: true, titre: 'Celle qui monte seule', niveau: 10, requiert: ['m9'], donneur: 'isaure', rend: 'lise', part: 0.24, ordre: true,
    buts: [
      { type: 'parler', pnj: 'barnabe', n: 1, texte: 'Interroger Barnabé, au Relais du Grelot', repliques: ['Une demoiselle avec une grande épée ? Elle a mangé deux soupes, elle en a payé trois, et elle est partie vers le nord.', 'Je lui ai dit : “Attendez donc le jour.” Elle m’a dit : “Quel jour ?” C’est vrai qu’on n’en voit plus beaucoup.'] },
      { type: 'activer', lieu: 'feu_froid_1', nom: 'Feu éteint', n: 1, texte: 'Suivre ses traces vers le nord' },
      { type: 'activer', lieu: 'feu_froid_2', nom: 'Feu tiède', n: 1, texte: 'Continuer plus haut' },
      { type: 'parler', pnj: 'lise', n: 1, texte: 'La rejoindre', repliques: ['Encore quelqu’un qui vient me sauver ? Prends un caillou, assieds-toi.'] },
    ],
    textes: {
      propose: ['J’ai encore quelque chose. J’ai fait passer une fille. Vingt ans, une épée trop grande, et les yeux du capitaine.', 'Elle ne m’a pas payée pour me taire. Elle a dit : “Si quelqu’un vient, dites-lui de se dépêcher.”', 'Les cols, c’est à l’est. Au relais, demande Barnabé. Il parle pour dix.'],
      encours: 'La porte des cols est à l’est. Mets quelque chose de chaud.',
      rendu: ['Lise Vaur. Oui, la fille. Oui, la prochaine gardienne. On a choisi pour moi le jour de mes huit ans.', 'Et mon père a choisi contre tout le monde. Trois feux éteints, pour que je n’en garde aucun. Personne ne m’a posé la question. Ni eux, ni lui.', 'Je vais le ramener. Après, c’est moi qui déciderai. Viens, on redescend au relais. J’ai froid, et je refuse de l’admettre.'],
    },
    recompense: { choix: ['pieds', 'mains', 'dos'], rarete: 'soigne' },
  },
  {
    id: 'c2', zone: 'cols', titre: 'Cerise', niveau: 10, requiert: ['m9'], donneur: 'barnabe', rend: 'barnabe', part: 0.23,
    buts: [
      { type: 'butin', objet: 'grelot', espece: 'loup_blanc', n: 7, chance: 0.8, texte: 'Reprendre les grelots aux loups des neiges' },
      { type: 'activer', lieu: 'grotte_cerise', nom: 'Abri', n: 1, texte: 'Appeler Cerise à l’abri sous la roche' },
    ],
    textes: {
      propose: ['Cerise est partie ! Ma mule ! Onze ans de montagne ensemble, et jamais un mot plus haut que l’autre. Surtout de sa part.', 'Les loups blancs lui ont arraché ses grelots. Retrouvez-les, et allez l’appeler à l’abri sous la roche, au sud. D’habitude, c’est là qu’elle boude.'],
      encours: 'Sept grelots. Sans eux elle se sent toute nue, la pauvre.',
      rendu: ['Elle est rentrée toute seule pendant que vous la cherchiez ! Elle a mangé ma botte. C’est bon signe.', 'Elle vous remercie. … Non, là, c’était un coup de pied. Il faut la connaître.'],
    },
    recompense: { objets: 1, rarete: 'soigne' },
  },
  {
    id: 'c4', zone: 'cols', titre: 'Des couvertures', niveau: 11, requiert: ['c1'], donneur: 'eloi', rend: 'eloi', part: 0.23,
    buts: [{ type: 'butin', objet: 'toison', espece: 'cerf_givre', n: 7, chance: 0.85, texte: 'Rapporter des toisons de givre' }],
    textes: {
      propose: ['Pardon. Éloi. Garde Éloi. Ceux de la patrouille qu’on trouve dans la neige, certains respirent encore. J’en ai redescendu deux cette nuit.', 'Sans couvertures, ils ne passeront pas la prochaine. Les cerfs de givre ont une laine épaisse. Rapporte-moi sept toisons, et je couds. Je couds mieux que je ne me bats.'],
      encours: 'Quand ils chargent, ils laissent de la glace derrière eux. J’ai glissé deux fois. Trois.',
      rendu: ['Voilà. C’est un peu de travers, mais c’est chaud.', 'Colin a ouvert un œil. Il m’a demandé si c’était l’heure de sa garde. J’ai dit non. J’ai dit : dors.'],
    },
    recompense: { choix: ['torse', 'jambes', 'taille'], rarete: 'soigne' },
  },
  {
    id: 'c5', zone: 'cols', titre: 'Six meules de tomme', niveau: 12, requiert: ['c2'], donneur: 'barnabe', rend: 'barnabe', part: 0.23,
    buts: [
      { type: 'ramasser', objet: 'meule', n: 4, texte: 'Récupérer les meules autour du Lac dormant' },
      { type: 'tuer', espece: 'yeti', n: 6, texte: 'Mettre les yétis au régime' },
    ],
    textes: {
      propose: ['Les yétis ont vidé ma cave. Six meules de tomme, affinées deux ans ! Ils croquent ça comme des biscuits.', 'Il doit en rester au sud, autour du Lac dormant. Et si un yéti lève les bras, vous, levez les pieds.'],
      encours: 'Quatre meules, ça m’ira. Les deux autres, j’en ai fait mon deuil.',
      rendu: ['Celle-ci porte des traces de dents. De grandes dents. Ça lui donne du caractère.', 'On en mange ce soir. J’ai demandé à Cerise, elle est d’accord.'],
    },
    recompense: { objets: 1, rarete: 'rare' },
  },
  {
    id: 'c3', zone: 'cols', histoire: true, titre: 'Les noms du Guet', niveau: 12, requiert: ['c1'], donneur: 'eloi', rend: 'eloi', part: 0.26,
    buts: [{ type: 'butin', objet: 'insigne', espece: ['garde_dechu', 'tireur_dechu'], n: 6, chance: 0.8, texte: 'Rapporter les insignes des gardes déchus' }],
    textes: {
      propose: ['On était neuf à suivre le capitaine. Quand la Blême est tombée, moi, j’ai couru.', 'Six des nôtres sont encore là-haut, sur la vieille route. Ils montent la garde. Ils ne savent plus pourquoi.', 'Rapporte-moi leurs insignes. S’il te plaît. Que quelqu’un dise leurs noms.'],
      encours: 'Ils parent bien. Martin surtout. C’est lui qui m’a appris.',
      rendu: ['Martin. Odile. Le grand Paul. Le petit Paul. Suzon. Et… Anselme.', 'Je l’ai dit à voix haute. Tu crois que ça compte ?', 'Je vais garder la porte, maintenant. Et cette fois, je reste.'],
    },
    recompense: { choix: ['arme', 'cou', 'epaules'], rarete: 'rare' },
  },
  {
    id: 'c6', zone: 'cols', histoire: true, titre: 'Les lanternes du col', niveau: 13, requiert: ['c3'], donneur: 'lise', rend: 'lise', part: 0.26,
    buts: [
      { type: 'activer', lieux: ['lanterne_1', 'lanterne_2', 'lanterne_3', 'lanterne_4'], nom: 'Lanternes', n: 4, texte: 'Rallumer les lanternes de la vieille route' },
      { type: 'tuer', espece: 'squelette_guerrier', n: 7, texte: 'Coucher les Anciens du col' },
    ],
    textes: {
      propose: ['La vieille route avait quatre lanternes, pour que personne ne se perde. Mon père me portait sur ses épaules pour les allumer.', 'On va les rallumer. Toutes les quatre. S’il regarde vers le bas, il saura que j’arrive.', 'Et les Anciens se sont relevés près des tombes. Ils ne laissent plus passer personne. Il faut en recoucher sept.'],
      encours: 'Quatre lanternes, du relais jusqu’au fort. D’ici, je les vois s’allumer.',
      rendu: ['Quatre. Je les ai comptées tout haut, comme quand j’étais petite.', 'Là-haut, quelque chose a bougé. Il a vu.'],
    },
    recompense: { choix: ['bouclier', 'tete', 'mains'], rarete: 'rare' },
  },
  {
    id: 'c7', zone: 'cols', histoire: true, titre: 'Elle avait froid', niveau: 14, requiert: ['c6'], donneur: 'lise', rend: 'lise', part: 0.28,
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
    id: 'c8', zone: 'cols', histoire: true, titre: 'Aubin Vaur', niveau: 15, requiert: ['c7'], donneur: 'lise', rend: 'lise', part: 0.31,
    buts: [{ type: 'tuer', espece: 'capitaine', n: 1, texte: 'Arrêter le capitaine, dans la cour du fort' }],
    textes: {
      propose: ['Il est juste en dessous, dans la cour du fort. Il marche en rond. Il relève la garde, et il n’y a plus de garde.', 'Je l’ai appelé. Il a tourné la tête, et ses yeux étaient bleus. Mon père a les yeux verts.', 'Je ne peux pas y aller, {nom}. Si j’y vais, j’hésite. Ramène-le.'],
      encours: 'Le fort, juste en dessous. Ne le laisse pas trop longtemps tout seul avec lui-même.',
      rendu: ['Il respire. Tu l’as… Il respire.', 'Je l’ai assis près du feu. Enfin, près de là où sera le feu. Il veut te parler.'],
    },
    recompense: { choix: ['arme', 'torse', 'tete'], rarete: 'rare' },
  },
  {
    id: 'c9', zone: 'cols', histoire: true, titre: 'Ce qu’on garde', niveau: 15, requiert: ['c8'], donneur: 'lise', rend: 'lise', part: 0.45, ordre: true, chapitre: true,
    buts: [
      { type: 'parler', pnj: 'vaur', n: 1, texte: 'Écouter Aubin Vaur', repliques: [
        'C’est toi, la recrue de deux jours ? Ta tente, la toute dernière du camp… c’était exprès. Pour qu’on t’oublie un peu. Pour que tu ne risques rien.',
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
      propose: ['Il sait où il est. Pour l’instant. Va l’écouter. Moi, j’ai déjà crié.'],
      encours: 'Je reste là. Je ne bouge plus d’ici.',
      rendu: ['Il m’a demandé mon nom. J’ai dit : Lise. Il a dit : c’est joli.', 'Le feu prend les souvenirs. Personne n’a jamais dit qu’on ne pouvait pas en refaire. Alors on recommence. Un par soir.', 'Regarde au sud, {nom}. Il reste deux Veilleuses. … Celle de gauche vient de vaciller.'],
    },
    recompense: { choix: ['arme', 'torse', 'dos'], rarete: 'legendaire' },
  },
];

/** Les contrats du tableau : toujours deux à l'affiche, repris dans l'ordre. Un contrat rendu laisse la place au suivant. Rien ne presse. */
const contrat = (id, zone, titre, niveau, but, propose, rendu) => ({
  id, zone, titre, niveau, contrat: true, requiert: [], donneur: `tableau_${zone}`, rend: `tableau_${zone}`, part: 0.2,
  buts: [but], textes: { propose: [propose], encours: 'Le papier est toujours là. Personne n’est pressé.', rendu: [rendu] }, recompense: { objets: 1, rarete: 'commun' },
});
const CONTRATS = [
  contrat('kf1', 'foret', 'Nuits trop courtes', 1, { type: 'tuer', espece: 'loup', n: 8, texte: 'Vaincre des loups blêmis' }, '“Les loups hurlent toute la nuit. Moi, je hurle toute la journée.” — la sergente', '“Bien dormi. Merci.”'),
  contrat('kf2', 'foret', 'Mains baladeuses', 2, { type: 'tuer', espece: ['brigand', 'brigand_archer'], n: 8, texte: 'Chasser les brigands' }, '“On m’a volé une louche. C’est la guerre.” — Perrine', '“La louche était dans la marmite. La guerre continue quand même.”'),
  contrat('kf3', 'foret', 'Des crocs pour Firmin', 2, { type: 'butin', objet: 'croc', espece: 'loup', n: 8, chance: 0.8, texte: 'Récolter des crocs bleuis' }, '“Achète crocs de loup. Pour les sciences. Ne posez pas de question.” — un herboriste du Sud', '“Parfaits. L’un d’eux mord encore, c’est passionnant.”'),
  contrat('kf4', 'foret', 'Le sentier du haut', 3, { type: 'tuer', espece: 'cerf', n: 6, texte: 'Écarter les cerfs blêmis' }, '“Un cerf m’a poursuivi jusque dans l’arbre. Je suis toujours dans l’arbre.” — un bûcheron', '“Je suis descendu.”'),
  contrat('kf5', 'foret', 'Ramures', 4, { type: 'butin', objet: 'ramure', espece: 'cerf', n: 6, chance: 0.75, texte: 'Rapporter des ramures' }, '“Il nous faut des portemanteaux.” — le Guet, très officiellement', '“Sept gardes, sept manteaux, six ramures. On tirera au sort.”'),
  contrat('km1', 'marais', 'Trop de bonds', 5, { type: 'tuer', espece: 'grenouille', n: 9, texte: 'Vaincre des goules-rainettes' }, '“Elles ont sauté sur ma lessive.” — la hutte du fond', '“Lessive refaite. Merci.”'),
  contrat('km2', 'marais', 'Chapeaux bas', 6, { type: 'butin', objet: 'chapeau', espece: 'champignon', n: 8, chance: 0.8, texte: 'Rapporter des chapeaux de vesse' }, '“Je collectionne.” — F. Mauve', '“Je ne collectionne plus, je n’ai plus de place. Dans deux jours, je recommence.”'),
  contrat('km3', 'marais', 'Ailes dans les cheveux', 6, { type: 'tuer', espece: 'chauve_souris', n: 9, texte: 'Vaincre des Ailes-de-suie' }, '“Elles visent les chignons.” — Hermance', '“Chignon intact. Mérite salaire.”'),
  contrat('km4', 'marais', 'Encore debout', 7, { type: 'tuer', espece: 'noye', n: 8, texte: 'Recoucher les noyés' }, '“Mon beau-père est revenu. Je l’avais pourtant bien enterré.” — anonyme', '“Il est reparti. On a mis des fleurs, au cas où.”'),
  contrat('km5', 'marais', 'Encre noire', 8, { type: 'butin', objet: 'goutte', espece: 'spectre', n: 8, chance: 0.8, texte: 'Recueillir des gouttes noires' }, '“Bonne encre, ne sèche jamais. Paie bien.” — le scribe', '“J’ai écrit une lettre. Elle s’est effacée toute seule. J’en ai fait une autre.”'),
  contrat('kc1', 'cols', 'La meute blanche', 10, { type: 'tuer', espece: 'loup_blanc', n: 10, texte: 'Vaincre des loups des neiges' }, '“Ils ont mangé mon enseigne. En bois. Peinte !” — B. Grelot', '“J’ai repeint l’enseigne. Avec du piment.”'),
  contrat('kc2', 'cols', 'Cornes givrées', 11, { type: 'butin', objet: 'corne', espece: 'cerf_givre', n: 8, chance: 0.75, texte: 'Rapporter des cornes givrées' }, '“Une corne dans un seau, et l’eau reste fraîche tout l’été. Encore faudrait-il un été.” — B. Grelot', '“Seau gelé. Main gelée. Très satisfait.”'),
  contrat('kc3', 'cols', 'Ronflements', 12, { type: 'tuer', espece: 'yeti', n: 6, texte: 'Vaincre des yétis' }, '“Ils ronflent. Ça fait des avalanches.” — un voyageur', '“Nuit calme. J’ai entendu tomber un flocon.”'),
  contrat('kc4', 'cols', 'La relève', 13, { type: 'tuer', espece: ['garde_dechu', 'tireur_dechu'], n: 8, texte: 'Relever les gardes déchus' }, '“D’autres patrouilles sont montées avant la nôtre. Il faut les relever, elles aussi.” — garde Éloi', '“Repos.”'),
  contrat('kc5', 'cols', 'Os qui marchent', 13, { type: 'tuer', espece: ['squelette_guerrier', 'crane_errant'], n: 9, texte: 'Coucher les Anciens et les crânes errants' }, '“Le vieux Guet ne veut pas dormir. Dites-leur que la relève est là.” — garde Éloi', '“Je leur ai dit aussi. On ne le dira jamais assez.”'),
];

/** Toutes les quêtes et tous les contrats, par identifiant. `xp` : ce qu'elle rapporte (un contrat : voir xpDe). */
export const QUETES = {};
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

/** Les deux contrats à l'affiche dans une zone : les premiers de la file qui conviennent au niveau du personnage. */
function affiche(state, zone) {
  const file = CONTRATS_ZONE[zone], n = file.length, depuis = state.quetes.tableau[zone] || 0, out = [];
  const pris = file.filter((id) => state.quetes.encours[id]);
  for (const large of [1, 99]) {
    for (let k = 0; k < n && pris.length + out.length < A_LAFFICHE; k++) {
      const id = file[(depuis + k) % n];
      if (!pris.includes(id) && !out.includes(id) && QUETES[id].niveau <= state.hero.niveau + large) out.push(id);
    }
  }
  return out;
}

/** Cette quête peut-elle être prise maintenant ? */
export function disponible(state, id) {
  const q = QUETES[id], Q = state.quetes;
  if (!q || Q.encours[id]) return false;
  if (q.contrat) return affiche(state, q.zone).includes(id);
  return !Q.faites.includes(id) && q.requiert.every((r) => Q.faites.includes(r));
}

/** Les quêtes d'un personnage ou d'un tableau : { proposees, encours, pretes }, des listes d'identifiants. */
export function quetesDuPnj(state, pnj) {
  const out = { proposees: [], encours: [], pretes: [] }, { encours } = state.quetes;
  for (const id in encours) {
    if (QUETES[id].rend === pnj && estPrete(state, id)) out.pretes.push(id);
    else if (QUETES[id].donneur === pnj || QUETES[id].rend === pnj) out.encours.push(id);
  }
  if (PNJS[pnj]?.tableau) out.proposees = affiche(state, PNJS[pnj].zone);
  else for (const id of ORDRE_QUETES) if (QUETES[id].donneur === pnj && disponible(state, id)) out.proposees.push(id);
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
  if (pretes.length || attendParole(state, pnj)) return 'prete';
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

/** Accepte une quête. */
export function prendQuete(state, id) {
  if (!disponible(state, id)) return refus('indisponible');
  const q = QUETES[id], r = q.recompense, e = { compte: q.buts.map(() => 0) };
  const niveau = q.contrat ? borne(state.hero.niveau, q.niveau, ZONES[q.zone].niveaux[1]) : Math.max(q.niveau, Math.min(state.hero.niveau, q.niveau + 1));
  // un mage n'a que faire d'un bouclier : dans ce cas, une autre pièce, au hasard
  const tire = (emplacement) => tireObjet(state, { niveau, rarete: r.rarete, emplacement, classe: state.hero.classe }) || (emplacement && tire(null));
  if (r?.choix) e.choix = r.choix.map(tire).filter(Boolean);
  else if (r) e.objets = Array.from({ length: r.objets }, () => tire(null)).filter(Boolean);
  if (q.buts.some((b) => b.type === 'ramasser')) e.pris = [];
  state.quetes.encours[id] = e;
  q.buts.forEach((b, i) => { if (b.objet === 'page') e.compte[i] = pagesDe(state, q.zone).length; });     // les pages déjà trouvées comptent
  change(state);
  emit(state, 'quete_prise', { id });
  if (estPrete(state, id)) emit(state, 'quete_prete', { id });
  return { ok: true };
}

/** Rend une quête finie. choix : le numéro de l'objet choisi (0, 1, 2), s'il y en a. */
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
  for (const o of objets) donneObjet(state, o);
  if (q.chapitre) emit(state, 'chapitre', { n: FIN_CHAPITRE.n });
  return { ok: true, xp, objets };
}

/** Laisse tomber une quête : on pourra la reprendre du début. */
export function abandonneQuete(state, id) {
  if (!state.quetes.encours[id]) return refus('indisponible');
  delete state.quetes.encours[id];
  change(state);
  emit(state, 'quete_abandonnee', { id });
  return { ok: true };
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
/** Un lieu vient d'être touché, atteint, ou un personnage vient d'être écouté. Renvoie les quêtes qui ont avancé. */
export function avanceLieu(state, type, lieu) {
  let n = 0;
  pourChaque(state, type, (id, i, b) => {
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
/** Ramasse un objet de quête posé au sol. `cle` : lequel (voir objetsVoulus). */
export function avanceObjet(state, objet, cle) {
  let n = 0;
  pourChaque(state, 'ramasser', (id, i, b) => {
    if (b.objet !== objet) return;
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
  avanceObjet(state, 'page', `page_${n}`);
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
  if (PNJS[pnj].tableau) return { zone, x: Z.tableau.x, z: Z.tableau.z };
  const p = Z.pnj.find((o) => o.id === pnj && present(state, o));
  return p ? { zone, x: p.x, z: p.z } : null;
}
/** Ce personnage est-il là ? (`des` et `jusqua` : des quêtes rendues) */
export const present = (state, p) => (!p.des || state.quetes.faites.includes(p.des)) && (!p.jusqua || !state.quetes.faites.includes(p.jusqua));

const TROP_FORT = 30, DEJA_VIDE = 200;      // combien de mètres de détour valent un niveau de trop, ou un campement vide
/** Ce but vise-t-il ce monstre (ou cette meute) ? Une bête qui a un nom ne sert de repère qu'à la quête qui la nomme. */
const concerne = (b, espece, nom) => liste(b.espece).includes(espece) && (!b.unique || b.unique === nom);
function vide(state, zone, meute) {
  if (zone !== state.zone) return false;
  for (const w of state.mobs) if (w.meute === meute && w.mode !== 'dead') return false;
  return true;
}
/** Range dans `out` l'endroit où aller pour ce but : { zone, x, z, r, nom, ici }. Hors de la zone : la porte qui y mène. */
function vise(state, id, but, out) {
  const q = QUETES[id], b = q.buts[but], h = state.hero, e = state.quetes.encours[id];
  let zone = b?.zone || q.zone, x = 0, z = 0, r = 3, nom = '', best = Infinity;
  const prend = (p, rr, n, detour = 0) => { const d = Math.sqrt(d2(h, p)) + detour; if (d < best) { best = d; x = p.x; z = p.z; r = rr; nom = n; } };
  if (!b || b.type === 'parler') {                                                    // parler, ou rendre la quête
    const pnj = b ? b.pnj : q.rend, p = placePnj(state, pnj);
    if (!p) return null;
    zone = p.zone; x = p.x; z = p.z; nom = PNJS[pnj].nom;
  } else if (b.indice) { ({ x, z, r, nom } = b.indice); } else {
    const Z = ZONES[zone];
    if (b.type === 'tuer' || b.type === 'butin') {
      // plutôt un groupe à sa portée que le plus proche, et jamais un endroit qu'on vient de vider si on peut aller ailleurs
      for (const m of Z.meutes) if (concerne(b, m.espece, m.nom) && !m.nom === !b.unique) prend(m, m.r, m.nom || BESTIAIRE[m.espece]?.nom || '', TROP_FORT * Math.max(0, m.niveaux[1] - h.niveau) + (vide(state, zone, m) ? DEJA_VIDE : 0));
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
  const rang = (id) => (epingles.includes(id) ? 0 : estPrete(state, id) ? 1 : QUETES[id].histoire ? 2 : QUETES[id].zone === state.zone ? 3 : 4);
  const ids = Object.keys(encours).sort((a, b) => rang(a) - rang(b)).slice(0, MONTRE);
  return ids.map((id) => ({ id, titre: QUETES[id].titre, histoire: !!QUETES[id].histoire, contrat: !!QUETES[id].contrat, prete: estPrete(state, id), rend: PNJS[QUETES[id].rend].nom, buts: butsDe(state, id), ou: vise(state, id, -1, {}) && {} }));
}
/** Remet à jour les repères du suivi : le but ouvert le plus proche. Ne crée rien. */
export function vaOu(state, suivi) {
  for (const s of suivi) {
    const q = QUETES[s.id], e = state.quetes.encours[s.id];
    if (!e || !s.ou) continue;
    if (s.prete) { vise(state, s.id, -1, s.ou); continue; }
    let best = Infinity, but = -1;
    for (let i = 0; i < q.buts.length; i++) {
      if (!ouvert(e, q, i) || !vise(state, s.id, i, s.ou)) continue;
      const d = d2(state.hero, s.ou) + (s.ou.ici ? 0 : 1e6);          // d'abord ce qui se fait ici, puis la porte
      if (d < best) { best = d; but = i; }
    }
    if (but >= 0) vise(state, s.id, but, s.ou);
  }
}

/** Les quêtes à montrer pendant le jeu (3 au plus) : [{ id, titre, histoire, contrat, prete, rend, buts, ou: { zone, x, z, r, nom, ici } }]. Toujours la même liste tant que rien ne change. */
export const suivi = (state) => state.monde.suivi;

/** Garde une quête en haut du suivi, ou la relâche. */
export function epingle(state, id) {
  const l = state.quetes.epingles, i = l.indexOf(id);
  if (i >= 0) l.splice(i, 1); else if (state.quetes.encours[id]) l.unshift(id);
  l.length = Math.min(l.length, MONTRE);
  change(state);
}

/** Rien en cours ? La prochaine personne à aller voir pour l'histoire : { pnj, nom, titre, zone, x, z, ici }, ou null si tout est fini. */
export function prochainPas(state) {
  const id = ORDRE_QUETES.find((k) => QUETES[k].histoire && disponible(state, k)) || ORDRE_QUETES.find((k) => disponible(state, k));
  if (!id) return null;
  const p = placePnj(state, QUETES[id].donneur);
  if (!p) return null;
  const ici = p.zone === state.zone, porte = ici ? p : ZONES[state.zone].passages.find((o) => o.vers === VERS[state.zone][p.zone]);
  return { pnj: QUETES[id].donneur, nom: PNJS[QUETES[id].donneur].nom, titre: QUETES[id].titre, zone: p.zone, x: porte.x, z: porte.z, ici };
}

/** Remet d'aplomb les quêtes venues d'une sauvegarde : ce qui n'existe plus est retiré, le reste est gardé. */
export function rangeQuetes(brut) {
  const o = brut && typeof brut === 'object' ? brut : {}, tab = (t) => (Array.isArray(t) ? t : []);
  const faites = [...new Set(tab(o.faites).filter((id) => QUETES[id] && !QUETES[id].contrat))], encours = {};
  for (const [id, e] of Object.entries(o.encours && typeof o.encours === 'object' ? o.encours : {})) {
    const q = QUETES[id];
    if (!q || faites.includes(id) || !e || typeof e !== 'object') continue;
    const objets = (t) => tab(t).filter((x) => x && typeof x === 'object' && typeof x.base === 'string' && Number.isFinite(x.score));
    encours[id] = { compte: q.buts.map((b, i) => borne(Math.round(Number(tab(e.compte)[i])) || 0, 0, quantite(b))) };
    if (e.choix) encours[id].choix = objets(e.choix);
    if (e.objets) encours[id].objets = objets(e.objets);
    if (e.pris) encours[id].pris = tab(e.pris).filter((s) => typeof s === 'string');
    if (e.vus) encours[id].vus = tab(e.vus).filter((s) => typeof s === 'string');
  }
  const tableau = {};
  for (const z in CONTRATS_ZONE) tableau[z] = borne(Math.round(Number(o.tableau?.[z])) || 0, 0, CONTRATS_ZONE[z].length - 1);
  return {
    encours, faites, tableau,
    pages: [...new Set(tab(o.pages).filter((n) => Number.isInteger(n) && PAGES[n]))],
    epingles: tab(o.epingles).filter((id) => encours[id]).slice(0, MONTRE),
  };
}
