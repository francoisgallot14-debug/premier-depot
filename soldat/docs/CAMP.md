# Petit Soldat — le camp qui grandit, la forêt qui s'ouvre

Complète `MONDE.md`. Ce que la personne a demandé, dans ses mots : moins de monstres au début ; être plus guidé ; peu de quêtes et peu d'endroits d'abord,
puis « le vaste monde qui s'ouvre » ; le monde évolue avec soi (on rapporte des peaux de loup, « ensuite on voit les peaux en tas à côté ») ; recruter des membres,
construire les remparts, le camp grandit, les remparts s'agrandissent ; « je veux que mon avancement se voie » ; un grade de réputation qui donne des postes,
des responsabilités **et** des avantages ; puis être envoyé vers une nouvelle ville.

Rien d'autre n'a été demandé : pas de boutique, pas de ressources à gérer, pas de vie rendue gratuitement, pas de récompense quotidienne, rien d'addictif.

## 1. Comment ça marche (règles dans `src/core/`, déjà écrites)

| Fichier | Ce qu'il fait |
| --- | --- |
| `conditions.js` | `vrai(state, c)` : la petite langue des conditions (`'f3'`, `'f3+'`, `'g1:2'`, `'g1@pieu_4'`, `'grade:3'`, `'veilleuse:foret'`, `'poste:odon'`, `'mur:pierre'`, `'contrat'` (un contrat est en cours, ou déjà rendu), `'!…'`, tableau = toutes, `{un:[…]}` = une) |
| `grades.js` | les six grades : Recrue, Garde, Vigie, Chef de ronde, Bras droit, Émissaire. `{ id, nom, renom, si?, charge, avantage, dit, rang }` |
| `camp.js` | renommée, promotions, avantages, relais, `majCamp` (ce qui se construit, ce qui s'ouvre), sauvegarde et rattrapage |
| `brume.js` | la Blême qui ferme la forêt : une grille de distances (négative : on marche ; positive : brume) |
| `chemin.js` | `cap(state)` (vers quoi aller) et `guide(state)` (les braises au sol ; `null` s'il n'y a rien à montrer, et pendant quelques images quand le but vient de changer) |
| `zones.js` | les données : `territoires` (`par` : le coin qu'il faut avoir ouvert pour y arriver, ouvert avec lui), `evolutions`, `relais`, `clairiere`, `feuxMorts`, `tableau.si`, `pnj.des / jusqua / traine`, `meutes.des / jusqua / revient` |
| `map.js` | `vivante(base)` : la carte de la partie = la carte fixe (`map.base`) + `map.constructions` + `map.brume` |

**L'histoire de la forêt** : f1 bois → f2 trois peaux → f3 Perrine sur la route → **g1 la palissade** (Colin) → f4 la réserve → **g2 la forge** (Mahaut) → **g3 trois recrues** →
**g4 la tour** → f5 Six-Doigts → **g5 les grands remparts** → f8 → f9 la Veilleuse → départ pour Tristelande (m1, il faut être Émissaire).
**Après la forêt**, le camp et les refuges continuent de changer : au camp, du poisson fumé venu de Tristelande après m9, trois lanternes sur le rempart après c9 (une par Veilleuse), et les gens qui en parlent ; aux Pilotis, le bac (m2), les bougies (m5), deux huttes rouvertes (m8), puis deux voisins près du feu et toutes les lanternes (m9) ; au Relais du Grelot, les insignes (c3), les lanternes du col (c6), les bannières (c9).
La promotion arrive avec : g1 (Garde), g2 (Vigie), g3 (Chef de ronde), g4 (Bras droit), f9 (Émissaire). Brune donne les grades.

**Les bêtes du début.** La personne trouvait qu'il y en avait encore trop : f1, aucune ; f2, trois loups, un par peau ; f3, trois renards ; g1, un cerf ; f4 et g2, trois ou quatre à chaque fois. Une meute a trois mots : `des` (elle arrive), `jusqua` (elle s'en va), et
`revient` : battue, elle ne reparaît pas tant que ce n'est pas vrai. Le chemin du sud n'est donc défendu qu'une fois par quête : les loups partent avec f2, les renards de f3 ne reviennent pas avant qu'elle soit rendue, ni les brigands de la réserve avant f4, ni les gardiens de la cage avant g2.
Mesuré (robot maladroit, trois classes, trois graines) : 8 à 13 combats de f1 à la forge rendue, aucun loup pendant f3, personne ne tombe. Et personne à qui l'on doit parler n'est à moins de 3 m de ce que voit une bête, à aucune étape, dans aucune région.

**Le tableau** (dès Garde ; plus tôt s'il reste un contrat pris avant le camp : il le reprend, sans en proposer d'autre) : au plus deux contrats, et seulement ceux qui se font **maintenant** (`faisable`, quetes.js) : assez de bêtes dehors pour les remplir sans attendre qu'une même meute revienne, trois au moins pour les plus longs.
Juste après la palissade, un seul coin de forêt est ouvert : le tableau n'a que « Nuits trop courtes » (un loup, un renard : ceux qui sont déjà là, pas une bête de plus). Les brigands s'y ajoutent dès qu'on part pour la réserve, le reste quand la forêt s'ouvre.

**Ce que la carte de la partie sait** (`state.map`) :
- `constructions` : `[{ type, x, z, rot, s, evolution }]`, ce que l'histoire a bâti, en plus de `base.props`. Un nouveau tableau à chaque changement. `type` : voir `ACCESSOIRES` (zones.js) ; en pierre, un `rempart` devient `rempart_pierre`.
  La cage de Mahaut est une construction comme une autre : `cage` tant qu'elle y est, `cage_ouverte` (même place) dès que le cadenas saute (`g2:1`). On n'entre ni dans l'une ni dans l'autre.
  Un côté de rempart a assez de pans pour que le suivant soit à moins de 3,5 m : l'image les élargit d'un rien pour qu'ils se touchent. Les battants des portes sont rabattus presque à plat contre le mur (angle 1,42) et arrêtent comme lui ;
  plus en travers, ils coinçaient un monstre sur deux qui tournait autour de la porte avec nous. L'angle est écrit deux fois : `ACCESSOIRES.porte_rempart` (zones.js) et `ouvrages.js`. Aucun arbre à moins de 22,5 m (`clairiere`), pour la même raison.
- **Le plan du camp** : les cinq sentiers restent libres (rien à moins de sa largeur + 1 m de leur axe, sauf les portes et leurs bannières), rien ne traverse un pan de palissade ou de rempart, sauf les trois feux de la fin, plantés dedans exprès.
  Le tableau et la forge sont à quelques pas de Brune : on les voit en lui parlant, ou en se retournant. Devant quelqu'un (1,9 m), personne d'autre n'est plus près : « Parler » est toujours pour lui. Déplacer quelque chose : relancer tests/camp.test.mjs, qui vérifie aussi qu'aucune poche ne se ferme et que les braises passent partout.
- Les gens du camp se tiennent là où on les voit depuis le milieu ; les recrues et Mahaut, aussi depuis le feu (tests/camp.test.mjs le vérifie à chaque étape : une tente ou un pan ajouté ne doit cacher personne).
- `evolutions` : les identifiants en place ; `feuxAllumes` : `[[x, z]…]`, les feux que l'histoire a rallumés (`zone.feuxMorts` : ceux qui sont froids au départ).
- `brume` : `null` (tout est ouvert) ou `{ cle, grille: Float32Array, cote: 111, maille: 2, demi: 110, dist(x, z) }`. **Un nouvel objet** à chaque ouverture.
- Les îlots : quel que soit l'ordre où les coins s'ouvrent, il ne reste jamais de Blême au milieu de la forêt ouverte (de petites formes, dans `territoires`, bouchent les trous). `refusBrume` dit la phrase du coin vers lequel on pousse, pas celle du plus proche.
- `version` : change à chaque construction et à chaque ouverture ; `refuge.r` grandit (12,5 → 18,6).

**`state.camp`** : `{ grade, contrats, ouverts, relais: { <id>: 'lanterne' | 'odon' | 'ysolde' | 'petit_luc' }, rempart: 'chene' | 'pierre', couleur, rattrapees, tout }`. `couleur` : un `id` de `COULEURS` (il y a son `hex`).

**Les relais** : de vieux poteaux au bord des sentiers. On bute dedans une fois Vigie. Une lanterne plantée : rien n'attaque à 6 m, et l'on se relève au pied du poteau s'il est plus près que le camp (jeu fermé sur l'écran de mort : on reprend au même endroit). Quelqu'un posté : les bêtes ordinaires à moins de 24 m s'en vont ;
jamais celles qui ont un nom ou un rang, ni celles qu'une quête attend (`jusqua`). Cela ne dépend de rien d'autre : poster quelqu'un ne peut donc pas ramener une bête. Chaque relais a de quoi servir, et de chaque espèce réclamée il reste une meute loin de tous (la carte le garantit, un essai le vérifie).
Trois lanternes déjà plantées : le bouton dit « Regarder », et la feuille explique.

**Les fonctions pour l'écran** : `etatCamp(state)` → `{ grade, suivant, renom, de, a, prete, manque }` ; `GRADES` ; `promeut(state)` ; `choisitCamp(state, 'rempart' | 'couleur', id)` (à partir de Bras droit) ;
`REMPARTS`, `COULEURS` ; `lanternes(state)` ; `choixRelais(state, id)` → `{ id, nom, qui, reste, choix: [{ code, texte, detail }] }` ; `agitRelais(state, id, code)` ; `CAMP`, `RECRUES`.
Les prix dépendent de la partie : `prixDe(objet, state)`, `prixRepas(zone, state)`, `marchandDe(zone, state)`.
`dialogue(state, 'brune').promotion` → `{ rang, nom, charge, avantage, dit: [répliques] }` ou `null`. On montre la cérémonie **avant** tout le reste, puis on appelle `promeut(state)`, puis on relit `dialogue(state, 'brune')`.

**Les événements** (dans `state.events`) :

| Événement | Quand | Contenu |
| --- | --- | --- |
| `camp_change` | une construction arrive ou part | `{ ajoute: [ids], retire: [ids] }` (à cet instant `map.constructions` est déjà à jour) |
| `construit` | une par évolution qui arrive | `{ id, texte, x, z }` ; `texte` peut être vide : alors rien à annoncer |
| `territoire` | la Blême recule d'un coin | `{ id, nom, texte }` |
| `brume_levee` | plus de Blême du tout dans la zone | `{ zone }` |
| `brume` | on bute contre la Blême (au plus toutes les 7 s) | `{ texte, x, z }` |
| `promotion` | un grade est donné | `{ rang, nom }` |
| `renom` | une quête est rendue | `{ n, total }` |
| `repas_offert`, `solde` | avantages de grade, à chaque quête rendue | `{ n, total }`, `{ pieces, total }` |
| `relais_ouvre` | on touche un relais (bouton d'action) | `{ id }` : ouvrir le petit choix |
| `relais` | une lanterne est plantée, reprise, quelqu'un est posté, rappelé | `{ id, nom, action, qui, x, z }` |
| `camp_choix` | couleurs ou remparts choisis | `{ quoi, id }` |
| `pnj_change`, `mob_apparait`, `mob_part` | des gens ou des monstres arrivent, partent | comme avant |

**Le suivi** : `suivi(state)[k].ou.but` est le numéro du but où mène le repère (le plus proche de ceux qu'on peut faire), ou `null` (tout est prêt, ou nulle part où aller) : l'écran montre ce but-là, pas le premier de la liste.
**Laisser une quête** : ses objets sont gardés (`state.quetes.lots`) et redonnés si on la reprend au même niveau. Recommencer ne retire donc pas la récompense au sort.
**Vieilles parties** : celles d'avant le camp sont rattrapées (quêtes préalables comptées comme faites, grades mérités sans cérémonie, endroits connus ouverts).
`state.monde.rattrape = { grade, ajoutees, debut, donne }` (jamais sauvegardé, `null` sinon ; `debut` : g1 reste à faire ; `donne` : `[{ id, xp, objet }]`, voir f2 et f3 plus bas) : `ui/reprise.js` en fait une page, une seule fois. `state.camp.rattrapees` (sauvegardé) : le journal écrit « Faite sans toi ».
f2 et f3 existaient avant le camp et pouvaient avoir été sautées : comptées comme faites, elles donnent quand même, une fois, leur expérience et l'objet qui nous sert le plus, et la page de reprise le dit.
**Essais** : `createGame({ seed, ouvert: true })` rend une forêt sans Blême et peuplée partout, comme avant.

## 2. L'image

Pose → `ouvre(state)` (jeu/zone.js) construit tout d'un coup, sans animation. Ensuite `camp_change`, `territoire`, `relais`, `camp_choix` arrivent en jouant : le changement se voit, il ne coupe pas l'image.

- **La régie** — `src/jeu/regie.js`. Les règles n'attendent pas : murs, chemins et sauvegarde suivent `state.map` tout de suite. L'image, elle, montre `regie.carte`, un peu en retard : ce qui se bâtit, et la Blême qui recule, attendent d'être **vus**. Jamais la caméra ne tourne pour ça : on regarde, ou on s'approche.
  Les pièces voisines (moins de 7 m) se bâtissent ensemble, quand la moitié est sous les yeux depuis 0,3 s, ou quand on est à moins de 3 m ; à moins de 9 m, tout de suite si l'on marche droit dessus, sinon au bout de quelques secondes (le temps de se retourner). Pas pendant une page, une conversation ou un combat (sauf si l'on va buter dessus). Si l'on reste au camp (moins de 25 m) sans rien en voir : au bout de 2,5 s une seule pièce à l'image suffit ; au bout de 6 s la carte prévient et dit de quel côté (« Au camp, derrière toi »), et le chantier commence dès qu'on se tourne, ou 5 s plus tard. Debout, il ne commence pas sous la carte. Ce qui ne fait que partir n'attend personne ; la cage qu'on ouvre non plus.
  `construit`, `territoire` et `brume_levee` sont gardés par la régie (`note` rend vrai), puis envoyés à l'écran **à cet instant-là**, avec le même contenu (et `cote`, s'il faut se tourner) : une seule ligne par chose, deux au plus en 12 s. Changer de zone met tout en place d'un coup, sans rien raconter. Réglages : `REGIE`, essais : tests/regie.test.mjs.

- **Constructions** — `src/render/decor/camp.js`, appelé par `decor.setCamp(state, anime)`. Sortent de terre en ~0,8 s, l'une après l'autre, avec un peu de poussière. Retirer : elles s'enfoncent.
  Les petites choses (caisses, bougies, insignes) se dessinent jusqu'à 40 m, à toutes les qualités ; celles du décor fixe, jusqu'à 12 ou 24 m.
  Les bannières du refuge de la forêt portent la couleur du camp. Lanternes de relais : un poteau (`relais`) toujours là quand on est Vigie ; planté, il porte une lanterne allumée.
- **Blême** — `src/render/bleme.js` : `createBleme(scene, map, { quality, theme })` → `{ maj(map, anime), update(dt, state, camera), setQuality(q), dispose() }`. Un mur de brume pâle qu'on ne franchit pas des yeux non plus : au-delà du bord, le monde se fond dans la brume ; au bord, des nappes qui bougent. Quand un coin s'ouvre, elle recule en ~3 s.
- **Braises** — `src/render/braises.js` : `createBraises(scene)` → `{ update(dt, state, actif), dispose() }`. Des petites braises au sol le long de `guide(state)`, qui courent vers le but. Discrètes, jamais en combat, coupées par l'option.
- **Les gens** — `HABITUDES` (figurant.js) pour colin, mahaut, odon, ysolde, petit_luc, berthe, anselme. Quelqu'un qui change de place à moins de ~10 m y va en marchant.

Budgets inchangés : ≤ 120 appels de dessin et ≤ 220 000 triangles au départ, ≤ 255 000 au pire en paysage, changement de zone ≤ 3 s ; une construction en jeu ne bloque pas l'image plus de ~30 ms.

## 3. Les écrans

- **Le Guet**, dans le Journal : grade, renommée (une barre), charge et avantage de chaque grade, le prochain, ce qui manque ; à partir de Bras droit, les couleurs et les remparts.
- **La promotion** : chez Brune, ses répliques, puis le nouveau grade avec sa charge et son avantage. Sobre : une page, un bouton.
- **Relais** : une petite feuille avec 1 à 5 choix.
- **La carte** : la Blême y voile ce qui est fermé ; les lanternes plantées et qui y veille ; le refuge à sa taille du moment.
- **Annonces** : un coin s'ouvre, le camp gagne quelque chose, la solde, le repas offert, la Blême qui arrête. Jamais deux annonces pour la même chose.
- **Pause** : « Chemin de braises » oui / non (oui au départ), gardé avec les options du téléphone.
