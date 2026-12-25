# Le monde — contrat technique et créatif

Ce que le joueur a demandé : « la map, les niveaux, la progression, les talents, les classes et leur spé, les différentes zones avec des biomes différents, des monstres différents, des quêtes qui donnent de l'xp. Parfois il faut tuer des monstres, parfois looter un objet. N'hésite pas à proposer une histoire à travers les quêtes. Des coffres rares à looter dans la map. »
Et depuis le début : le plaisir est dans **la progression lente qui fait grandir petit à petit** ; un jeu de passionné pour des passionnés, à jouer confortablement des heures (4 h de train) ; **aucune mécanique addictive** (pas de compte à rebours, pas de connexion quotidienne, pas de « presque gagné »), aucune pub, aucun achat ; hors ligne.
Univers, noms, icônes, textes **originaux** : ne rien reprendre d'un jeu existant.

## Histoire : « Les Veilleuses »
Cinq grands feux, **les Veilleuses**, tiennent à distance **la Blême** : une brume blanche et froide qui vide ce qu'elle touche. Les bêtes et les gens **blêmis** ont les **yeux creux qui luent d'un bleu pâle** et ne reconnaissent plus rien.
Une nuit, la Veilleuse de Chênebrume s'éteint. Le joueur, engagé au **Guet** depuis deux jours, est le seul de sa patrouille à se réveiller. Le capitaine **Aubin Vaur** a disparu, et les braises aussi.
- **Forêt de Chênebrume (niveaux 1 à 5)** — On accuse les loups. Le vieux gardien Tancrède perd la mémoire des noms. Des brigands ont été payés pour voler l'huile. Dans la tanière de Croc-Gris : un insigne du Guet. La Veilleuse a été éteinte **à la main**. On la rallume.
- **Marais de Tristelande (5 à 10)** — Les noyés se relèvent. La passeuse Isaure a fait traverser le capitaine une nuit, sans un mot. Des pages de carnet retrouvées une à une : les Veilleuses ne brûlent pas du bois, mais **la mémoire de leur gardien**. La prochaine gardienne devait être Lise, la fille du capitaine. Le Roi Vesse a poussé sur les braises tombées.
- **Cols de Givrelune (10 à 15)** — Des gardes ont suivi le capitaine et sont tombés dans la Blême. Lise est là, vivante, et refuse qu'on choisisse pour elle. La vouivre, puis Vaur, à moitié blêmi. Vaincu, il donne sa propre mémoire pour rallumer le feu. Fin du premier chapitre : au sud, deux Veilleuses brûlent encore… et l'une vient de vaciller.
Ton : sobre, chaleureux, un peu d'humour chez les gens du refuge, jamais de discours. Une réplique = 1 à 3 phrases courtes. Personne n'est méchant sans raison.

## Règles de progression (`src/core/niveaux.js`)
Niveau max 15. L'XP vient surtout des quêtes (environ 60 %), puis des monstres (moins s'ils sont trop faibles : rien à partir de 5 niveaux d'écart), un peu des découvertes. Niveau 2 après 4 à 5 minutes, niveau 5 vers 35 à 40 minutes, niveau 10 entre 1 h 30 et 1 h 50, niveau 15 à la toute fin de l'histoire : 2 h 40 à 2 h 55 avec la moitié des à-côtés et une demi-douzaine de contrats, 3 h à 3 h 20 avec tous (temps estimé d'après un robot qui joue tout, lecture comprise).
Il y a moins de monstres et les quêtes en demandent moins : chacun donne donc plus d'expérience (`XP_MONSTRE`), et le quart de l'XP vient toujours des combats.
Chaque niveau : plus de PV et de dégâts, même sans changer de tenue.
**L'équipement compte vraiment**, avec une seule règle (`forcesDe` dans `niveaux.js`, chiffres dans `PROGRESSION`, pas de feuille de statistiques) : à chaque niveau on attend un score (`scoreAttendu`, mesuré sur ce que portent les robots qui font l'histoire et la moitié des à-côtés : 2 à 5 points de mieux qu'un objet courant du niveau à partir du niveau 4, car on finit par porter une bonne moitié de pièces rares). Le porter donne la force normale, celle sur laquelle les monstres sont réglés (`repere`) ; chaque point d'écart change la force d'environ 1,5 %, de moins en moins vite loin du score attendu.
| Tenue au niveau 10 | Dégâts | Vie |
|---|---|---|
| tout l'équipement de départ | −44 % | −28 % |
| tout en objets courants | −6 % | −4 % |
| le score attendu | normal | normal |
| tout en rare / tout en légendaire | +14 % / +24 % | +14 % / +24 % |
| une arme de 10 points de mieux | +7,5 % | +1,5 % |

L'arme fait la moitié des dégâts et un dixième de la vie ; les autres pièces se partagent le reste à parts égales. La **puissance** montrée est la moyenne des deux. Bonus de score : soigné +5, rare +14, légendaire +22. La fiche et le choix des récompenses disent ce qu'un objet change (`effetObjet` : « Dégâts +8 %, Vie +30 »), avec les vrais chiffres.
Le soldat a un petit élan de vie aux niveaux 1 à 5 (+15 % puis de moins en moins, `elan` dans `classes.js`).
Mourir ne coûte rien : on se relève au refuge.

**« Tu connais ses gestes »** (`src/core/gestes.js`, chiffres dans `GESTES`, `data.js`) : tomber pendant qu'un chef ou un élite nous poursuit donne un cran contre lui seul, 6 au plus.
Chaque cran : 6 % de dégâts en plus contre lui, 6 % de dégâts reçus de lui en moins. Le battre remet à zéro. Rangé dans `state.gestes` (`{ capitaine: 2, 'Vieux-Blanc': 1 }`) et dans la sauvegarde ;
événement `gestes {id, espece, nom, crans}`, juste après `hero_death`. À l'écran : une pastille à côté du nom du chef, une phrase sur l'écran de mort. Un joueur maladroit, mal habillé et un niveau trop tôt finit toujours par passer.

## Choisir, attaquer, emmener un monstre (`heros.js`, `mobs.js`, chiffres dans `POURSUITE`, `data.js`)
**Choisir ne frappe pas.** `selectTarget(state, id)` choisit un monstre (`hero.targetId`, un numéro) ou une personne (`hero.amiId`, son nom de code), jamais les deux. `basculeAttaque(state, on?)` est le bouton Attaque : allumé (`hero.attaque`), le héros frappe dès que sa cible est à portée et devant lui ; rappuyer l'éteint et retient le coup qui partait. Passer à un monstre qui ne nous a rien fait éteint l'attaque ; une cible morte est remplacée par un attaquant, sinon l'attaque s'éteint. Les sorts ne l'allument jamais. Un essai ou un robot qui veut se battre doit l'allumer.
**Emmener un monstre** (le kite) :
- Tant qu'on le frappe, il suit, aussi loin qu'on veut ; sa meute entière avec lui. Ce qui saigne, brûle ou empoisonne ne compte pas pour un coup.
- Sans le frapper, on le sème en courant : 5 à 10 s pour un monstre normal, jusqu'à 14 s pour un tireur, un élite ou un chef. S'il est seul à toucher, il se lasse au bout de 15 s.
- Promené 9 s sans pouvoir toucher, un monstre normal retrouve son souffle et sprinte (événement `sprint`) : c'est le moment de le ralentir ou de s'écarter. Un élite ou un chef le fait au bout de 6 s, ne s'essouffle plus, court et frappe de plus en plus vite (jusqu'à +35 %), et ses grosses attaques visent là où l'on va. Le toucher une fois lui suffit : tout repart de zéro.
- Lâché, il rentre par le chemin qu'il a pris et guérit peu à peu (plus vite si on s'est mis à l'abri au refuge) ; il ne retrouve plus toute sa vie d'un coup. Un coup le fait revenir. Guéri, un chef reprend au début ; ses renforts s'en vont. Aucun monstre n'entre au refuge.
- Tiré depuis un endroit où il ne peut pas venir (derrière une falaise), il renonce au bout de 5 s et rentre ; rien ne le touche pendant 6 s (`esquive`).

## Classes (`src/core/classes.js`)
| Classe | Arme (famille) | Idée | Spécialisations (choisies au niveau 5, changeables gratuitement au refuge) |
|---|---|---|---|
| **Soldat** `soldat` | épée + bouclier (`epee`) | au contact, solide | **Rempart** `rempart` : tenir et protéger · **Lame** `lame` : saignement et coups décisifs |
| **Rôdeur** `rodeur` | arc (`arc`) | à distance, mobile | **Traqueur** `traqueur` : une proie à la fois, tirs lourds · **Trappeur** `trappeur` : pièges, poison, contrôle |
| **Mage** `mage` | bâton (`baton`) | fragile, puissant | **Braise** `braise` : feu, brûlures · **Givre** `givre` : ralentir, geler, briser |

6 emplacements de sorts. Les 5 sorts de classe s'apprennent aux niveaux 1, 1, 2, 3 et 4 ; la spécialisation donne tout de suite un avantage permanent, et au niveau 10 son **sort signature** (6e bouton).
| | Sorts de classe, dans l'ordre d'apprentissage | Signatures |
|---|---|---|
| Soldat | `entaille` `bolas` `bouclier` `charge` `tourbillon` (déjà faits) | Rempart : `mur_acier` (5 s : −60 % de dégâts reçus et renvoie une part) · Lame : `coup_de_grace` (frappe lourde, double sous 35 % de PV, prêt à nouveau si la cible meurt) |
| Rôdeur | `tir_appuye` (visée 1,1 s, gros dégâts) `fleche_plombee` (ralentit) `derobade` (bond en arrière de 8 m) `piege` (au sol, immobilise) `pluie_fleches` (zone 3 s) | Traqueur : `perce_coeur` (visée 1,6 s, énorme, marque la cible) · Trappeur : `nasse` (filet : immobilise tout autour de la cible, poison) |
| Mage | `boule_braise` (incantation 1,2 s, brûle) `eclat_givre` (ralentit) `voile` (bouclier) `onde_froide` (gèle autour de soi) `saut_brume` (téléportation de 9 m vers où l'on va) | Braise : `colonne_feu` (zone après 1 s) · Givre : `tombeau_glace` (enferme la cible 4 s, le coup suivant la brise) |

Attaque automatique : épée au contact, flèche (17 m), étincelle (15 m). Il faut faire face. On peut tirer en marchant ; **incanter ralentit, ne s'interrompt pas en bougeant** (c'est un jeu de pouces).
**Talents** (`src/core/talents.js`) : 1 point par niveau à partir du 2. Tronc commun de la classe (niveaux 2 à 5, 4 talents), puis l'arbre de la spécialisation (7 talents sur 4 étages : 0, 3, 6, 9 points). Au moins un talent sur deux **change une façon de jouer** (pas seulement +5 %). Forme : `{ id, nom, texte(rang), rangs, etage, colonne, requiert?, effets }`.

## Sorts : forme commune (`SORTS` dans `data.js` et `classes.js`)
`{ nom, texte, type, niveau, recharge, portee?, porteeMin?, incantation?, impact, dureeGeste, degats?, rayon?, duree?, intervalle?, vitesseVol?, effets? }`
`type` : `frappe` · `tir` · `zone_soi` · `zone_sol` · `canal` · `garde` · `charge` · `bond` · `piege`.
Effets posés sur une cible : `ralenti {k, duree}` `racine {duree}` `etourdi {duree}` `saigne|brule|poison {parSeconde, duree}` `marque {k, duree}`.

## État et événements en plus (tout l'existant de `docs/SPEC.md` reste vrai)
`state.mobs[]` remplace `state.wolves[]` (même tableau, l'ancien nom reste comme alias). Un mob = l'ancien loup + `espece` (id du bestiaire), `niveau`, `rang` (`normal|elite|chef`), `nom`, `effets {type:{t,…}}`, `technique` (attaque annoncée en cours) ; `mode` inchangé (`idle wander alert chase return dead`).
`state.hero` en plus : `classe`, `spe`, `niveau`, `xp`, `xpMax`, `talents {id:rang}`, `points`, `incante {id,t,dur}|null`, `effets`.
`state.zone` (id), `state.tirs[]` `{uid, genre, de, targetId, x, z, t, dur}`, `state.zonesSol[]` `{uid, genre, de, x, z, rayon, t, duree, delai}`, `state.quetes {encours:{id:{compte:[…]}}, faites:[…]}`, `state.coffres[]`, `state.pnj[]`, `state.objetsSol[]`, `state.decouvertes[]`, `state.veilleuses[]` (allumées).
Événements nouveaux :
`sort{id,targetId,x,z}` `incante{id,dur}` `incante_fin{id,ok}` `tir{uid,genre,de,x,z,targetId,dur}` `tir_touche{uid,genre,x,z,target}` `zone_sol{uid,genre,de,x,z,rayon,delai,duree}` `zone_tick{uid,genre,x,z,rayon,hits}` `zone_fin{uid}`
`effet{target,type,duree}` `effet_fin{target,type}` `soin{target,amount}` `bond{x0,z0,x,z,genre}`
`technique{id,uid,forme:'cercle'|'cone'|'ligne',x,z,yaw,rayon,angle,longueur,largeur,delai,genre}` (attaque annoncée au sol : le joueur doit en sortir) `technique_touche{uid,x,z,touche}` `technique_fin{uid}`
`mob_mort{id,espece,x,z}` (en plus de `wolf_death`) `phase{id,n}` (chef qui change de comportement)
`xp{amount,source}` `niveau{n,sorts:[…],points}` `quete_prise{id}` `quete_avance{id,but,compte,n}` `quete_prete{id}` `quete_rendue{id,xp}` `coffre_ouvert{id,rare,x,z,objets}` `ramasse{objet,x,z}` `decouverte{lieu,nom}` `zone_entree{zone}` `veilleuse{zone}` `rare{espece,x,z}`
`attaque{on}` (bouton Attaque allumé ou éteint) `target{id,auto,ami?}` (`id` : numéro d'un monstre, nom de code d'un ami, ou null) `sprint{id,x,z}` (un monstre promené retrouve son souffle)

## Bestiaire (`src/core/bestiaire.js`) — ids fixes
Modèles : `/tmp/claude-0/s/523100771807/scratchpad/modeles/netforge/package/library/lowpoly/*.glb` (Quaternius et Kenney, CC0, compressés meshopt, animés). Notre loup reste `src/render/wolf.js`.
| Zone | id | nom | modèle | niveaux | ce qui le rend différent |
|---|---|---|---|---|---|
| foret | `loup` | Loup blêmi | le nôtre | 1–4 | meute, bondit |
| | `renard` | Renard blêmi | fox | 1–2 | rapide, fragile, tourne autour |
| | `cerf` | Cerf blêmi | stag | 3–5 | charge en ligne annoncée |
| | `brigand` | Brigand | humain (épée) | 2–4 | coup large annoncé |
| | `brigand_archer` | Guetteur brigand | humain (arc) | 3–4 | tire de loin, recule |
| | `chef_brigand` | Renart Six-Doigts | humain, élite | 4 | appelle à l'aide |
| | `croc_gris` | Croc-Gris | notre loup, énorme, chef | 5 | bonds annoncés, hurle et appelle la meute |
| marais | `grenouille` | Goule-rainette | frog | 5–7 | saute sur le joueur (cercle annoncé) |
| | `chauve_souris` | Aile-de-suie | bat | 5–7 | vol nerveux, esquive |
| | `champignon` | Vesse | mushroom_imp | 6–8 | nuage de spores au sol à sa mort |
| | `noye` | Noyé | skeleton | 7–9 | lent, ralentit, se relève une fois |
| | `spectre` | Feu follet noir | ghost | 8–9 | traverse, projectile qui draine |
| | `roi_vesse` | Le Roi Vesse | mushroom_king, chef | 10 | champs de spores, appelle des vesses |
| cols | `loup_blanc` | Loup des neiges | le nôtre, pelage blanc | 10–12 | par deux |
| | `cerf_givre` | Cerf de givre | stag blanc | 10–12 | charge, laisse une traînée glacée |
| | `yeti` | Yéti | yeti | 11–13 | frappe le sol (grand cercle) |
| | `garde_dechu` | Garde déchu | humain (épée, bouclier) | 12–14 | pare, coup large |
| | `tireur_dechu` | Tireur déchu | humain (arc) | 12–14 | rafale en ligne |
| | `squelette_guerrier` | Ancien du col | skeleton_crew | 12–14 | tourbillon annoncé |
| | `crane_errant` | Crâne errant | ghost_skull | 13–14 | trois projectiles |
| | `vouivre` | La Vouivre | wyvern, chef | 14 | souffle en cône, s'envole et plonge |
| | `capitaine` | Aubin Vaur | humain, chef final | 15 | trois phases : épée, Blême, désespoir |
Yeux : tout ce qui est blêmi a les yeux **creux et lumineux** (bleu pâle #bfe9ff). Cela remplace les gros yeux ronds comiques des modèles. Aucune bête ne doit prêter à rire.

## Zones (`src/core/zones.js`)
```
ZONES[id] = { id, nom, sousTitre, theme, niveaux:[a,b], rayon, rayonDecor, arbres, arbresBordure, ecartArbres, rochers, souches,
  depart:{x,z,yaw,r}, refuge:{nom,x,z,r}, pnj:[{id,x,z,yaw}], meutes:[{x,z,r,n,espece,niveaux:[a,b],rang?}],
  sentiers:[[[x,z],…]], largeurSentier, eaux:[{x,z,r}], lieux:[{id,nom,x,z,r,genre}], passages:[{vers,x,z,yaw,r,niveau}],
  veilleuse:{x,z}, coffres:[{id,x,z}], caches:[{id,x,z}], objets:[{objet,x,z}], accessoires:[{type,x,z,rot,s}] }
```
- Rayon 80 à 90 m. Chaque zone a un refuge sûr (aucun monstre n'y entre), 3 personnages (6 aux cols), 16 à 20 groupes de un ou deux monstres (24 à 27 en tout), 5 à 7 lieux à découvrir avec un décor à eux, un repaire de chef, la tour de la Veilleuse visible de loin, 7 petits coffres, 8 caches dont **une seule** contient le **coffre rare** (tirée au sort, gardée ou bien cachée, jamais signalée sur la carte ; une lueur discrète à moins de 15 m).
- **De la place pour bouger** : un groupe n'est jamais à moins de 19 m d'un autre, sauf ceux qui vivent ensemble (`groupe`) ; ils sont à côté des sentiers, pas dessus. On peut donc se battre en reculant sans réveiller les voisins (qui, pendant un combat, nous remarquent aussi de moins loin). La clairière suit le groupe : le déplacer déplace sa clairière et le repère de la carte.
- `createMap(zoneId, seed)` ajoute les accessoires et leurs collisions dans `map.props[]` `{type,x,z,rot,s,r}` : **les règles placent, l'image dessine**.
- Types d'accessoires : `tente feu_camp palissade tonneau caisse charrette banniere pierre_levee colonne colonne_brisee mur_ruine arche pont_bois barque hutte veilleuse panneau tombe statue cristal champignon_geant tronc_mort os cage puits etal lanterne coffre coffre_rare`.
- Changer de zone : `changeZone(state, id)` ; l'affichage met un rideau avec le nom de la zone.

## Quêtes (`src/core/quetes.js`)
`{ id, zone, histoire?, titre, niveau, requiert:[…], donneur, rend, textes:{propose, encours, rendu}, buts:[…], xp, recompense:{objets?:n, choix?:[…], rarete} }`
Buts : `{type:'tuer',espece,n}` `{type:'butin',objet,nom,espece,n,chance}` (tombe sur les monstres) `{type:'ramasser',objet,nom,n}` (au sol) `{type:'parler',pnj}` `{type:'atteindre',lieu}` `{type:'activer',lieu,nom}`.
50 quêtes : 16 en forêt, 15 au marais, 19 aux cols (6 par zone pour l'histoire, le reste en à-côtés, avec des suites et quelques quêtes qui font passer d'une zone à l'autre), plus un **tableau d'affichage** au refuge : 2 contrats renouvelables (tuer ou rapporter), qui permettent de jouer sans jamais être bloqué. Une quête demande 3 à 6 monstres, un contrat 4 à 6 : jamais plus que ce qui vit dans la zone, à une réapparition près.
API : `quetesDuPnj(state,pnj)` → `{proposees,encours,pretes}` · `prendQuete(state,id)` · `rendQuete(state,id,choix)` → `{ok, xp, objets, auSol}` (`auSol` : sac plein, l'objet attend aux pieds du héros ; l'écran le dit en voyant `loot_drop` sans `fromId`) · `suivi(state)` (les 3 à montrer, avec le lieu où aller) · `marqueur(state,pnj)` → `'nouvelle'|'prete'|'encours'|null` (dessiné comme une **petite flamme** : dorée = nouvelle, bleue claire = à rendre) · `interactionProche(state)` → `{type:'pnj'|'coffre'|'objet'|'passage'|'veilleuse'|'butin',id,action,nom}|null` · `interagit(state)`.

## Sauvegarde
Version 2 : perso, classe, spe, niveau, xp, talents, zone, quetes, coffres ouverts, decouvertes, veilleuses, butins (ce qui est posé au sol, par zone ; ce qu'on nous a donné quand le sac était plein, `garde: true`, ne disparaît jamais), equipement, sac, gestes (ce qu'on sait des chefs qui nous ont battus). Une sauvegarde de version 1 est reprise en soldat niveau 1. 4 emplacements. `localStorage` sous try/catch, à chaque étape importante et toutes les 20 s. Menu : « Copier ma partie » / « Coller une partie » (un texte), au cas où le téléphone efface.

## Budgets d'image
≤ 120 appels de dessin, ≤ 220 000 triangles, 60 images/s sur un téléphone moyen, au plus 10 monstres dessinés en détail. Changer de zone ≤ 3 s. Page ≤ 9 Mo.
