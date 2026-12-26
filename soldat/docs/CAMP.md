# Petit Soldat — le camp qui grandit, la forêt qui s'ouvre

Complète `MONDE.md`. Ce que la personne a demandé, dans ses mots : moins de monstres au début ; être plus guidé ; peu de quêtes et peu d'endroits d'abord,
puis « le vaste monde qui s'ouvre » ; le monde évolue avec soi (on rapporte des peaux de loup, « ensuite on voit les peaux en tas à côté ») ; recruter des membres,
construire les remparts, le camp grandit, les remparts s'agrandissent ; « je veux que mon avancement se voie » ; un grade de réputation qui donne des postes,
des responsabilités **et** des avantages ; puis être envoyé vers une nouvelle ville.

Rien d'autre n'a été demandé : pas de boutique, pas de ressources à gérer, pas de vie rendue gratuitement, pas de récompense quotidienne, rien d'addictif.

## 1. Comment ça marche (règles dans `src/core/`, déjà écrites)

| Fichier | Ce qu'il fait |
| --- | --- |
| `conditions.js` | `vrai(state, c)` : la petite langue des conditions (`'f3'`, `'f3+'`, `'g1:2'`, `'g1@pieu_4'`, `'grade:3'`, `'veilleuse:foret'`, `'poste:odon'`, `'mur:pierre'`, `'!…'`, tableau = toutes, `{un:[…]}` = une) |
| `grades.js` | les six grades : Recrue, Garde, Vigie, Chef de ronde, Bras droit, Émissaire. `{ id, nom, renom, si?, charge, avantage, dit, rang }` |
| `camp.js` | renommée, promotions, avantages, relais, `majCamp` (ce qui se construit, ce qui s'ouvre), sauvegarde et rattrapage |
| `brume.js` | la Blême qui ferme la forêt : une grille de distances (négative : on marche ; positive : brume) |
| `chemin.js` | `cap(state)` (vers quoi aller) et `guide(state)` (les braises au sol ; `null` s'il n'y a rien à montrer, et pendant quelques images quand le but vient de changer) |
| `zones.js` | les données : `territoires` (`par` : le coin qu'il faut avoir ouvert pour y arriver, ouvert avec lui), `evolutions`, `relais`, `clairiere`, `feuxMorts`, `tableau.si`, `pnj.des / jusqua / traine` |
| `map.js` | `vivante(base)` : la carte de la partie = la carte fixe (`map.base`) + `map.constructions` + `map.brume` |

**L'histoire de la forêt** : f1 bois → f2 trois peaux → f3 Perrine sur la route → **g1 la palissade** (Colin) → f4 la réserve → **g2 la forge** (Mahaut) → **g3 trois recrues** →
**g4 la tour** → f5 Six-Doigts → **g5 les grands remparts** → f8 → f9 la Veilleuse → départ pour Tristelande (m1, il faut être Émissaire).
La promotion arrive avec : g1 (Garde), g2 (Vigie), g3 (Chef de ronde), g4 (Bras droit), f9 (Émissaire). Brune donne les grades.

**Le tableau** (dès Garde) : au plus deux contrats, et seulement ceux qui se font **maintenant** (`faisable`, quetes.js) : assez de bêtes dehors pour les remplir sans attendre qu'une même meute revienne, trois au moins pour les plus longs.
Juste après la palissade, un seul coin de forêt est ouvert : le tableau n'a que « Nuits trop courtes » (un loup, un renard : ceux qui sont déjà là, pas une bête de plus). Les brigands s'y ajoutent dès qu'on part pour la réserve, le reste quand la forêt s'ouvre.

**Ce que la carte de la partie sait** (`state.map`) :
- `constructions` : `[{ type, x, z, rot, s, evolution }]`, ce que l'histoire a bâti, en plus de `base.props`. Un nouveau tableau à chaque changement. `type` : voir `ACCESSOIRES` (zones.js) ; en pierre, un `rempart` devient `rempart_pierre`.
  La cage de Mahaut est une construction comme une autre : `cage` tant qu'elle y est, `cage_ouverte` (même place) dès que le cadenas saute (`g2:1`). On n'entre ni dans l'une ni dans l'autre.
  Un côté de rempart a assez de pans pour que le suivant soit à moins de 3,5 m : l'image les élargit d'un rien pour qu'ils se touchent. Les battants des portes n'arrêtent personne : même fins, ils coinçaient un monstre sur deux qui tournait autour de la porte avec nous.
- Les gens du camp se tiennent là où on les voit depuis le milieu ; les recrues et Mahaut, aussi depuis le feu (tests/camp.test.mjs le vérifie à chaque étape : une tente ou un pan ajouté ne doit cacher personne).
- `evolutions` : les identifiants en place ; `feuxAllumes` : `[[x, z]…]`, les feux que l'histoire a rallumés (`zone.feuxMorts` : ceux qui sont froids au départ).
- `brume` : `null` (tout est ouvert) ou `{ cle, grille: Float32Array, cote: 111, maille: 2, demi: 110, dist(x, z) }`. **Un nouvel objet** à chaque ouverture.
- `version` : change à chaque construction et à chaque ouverture ; `refuge.r` grandit (12,5 → 18,6).

**`state.camp`** : `{ grade, contrats, ouverts, relais: { <id>: 'lanterne' | 'odon' | 'ysolde' | 'petit_luc' }, rempart: 'chene' | 'pierre', couleur, tout }`. `couleur` : un `id` de `COULEURS` (il y a son `hex`).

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

**Vieilles parties** : celles d'avant le camp sont rattrapées (quêtes préalables comptées comme faites, grades mérités sans cérémonie, endroits connus ouverts).
**Essais** : `createGame({ seed, ouvert: true })` rend une forêt sans Blême et peuplée partout, comme avant.

## 2. L'image

Pose → `ouvre(state)` (jeu/zone.js) construit tout d'un coup, sans animation. Ensuite `camp_change`, `territoire`, `relais`, `camp_choix` arrivent en jouant : le changement se voit, il ne coupe pas l'image.

- **Constructions** — `src/render/decor/camp.js`, appelé par `decor.setCamp(state, anime)`. Sortent de terre en ~0,8 s, l'une après l'autre, avec un peu de poussière. Retirer : elles s'enfoncent.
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
