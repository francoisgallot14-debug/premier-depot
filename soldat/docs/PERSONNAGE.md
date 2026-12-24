# Personnage, équipement et butin — contrat technique

Style retenu par le joueur : **B « Aventure »** (5,6 têtes, dessin animé net, trait de couleur foncée). Référence visuelle : `test-output/atelier/humain/planche.png`, `dos.png`, `visages.png`, `jeu.png`.
Le joueur a prévenu : **« après on travaillera sur des races et des classes, donc les armures et les armes vont évoluer »**. Aujourd'hui : une race (humain), un seul métier implicite (épée + bouclier).
Rien ne doit être écrit en dur pour « l'humain à l'épée » là où une fiche de données suffit.

## Les quatre fiches qui grandiront
| Fiche | Où | Ajouter une ligne = |
|---|---|---|
| Race | `src/core/perso.js` (`RACES`) + un dossier `atelier/<race>/` et `src/render/races/<race>.js` | un nouveau corps, ses visages, ses coiffures |
| Classe | plus tard, `src/core/classes.js` : sorts, types d'armure et familles d'arme permis | rien à faire maintenant, mais ne pas l'empêcher |
| Objet | `src/core/objets.js` (`OBJETS`) : `ensemble`, emplacement, et pour l'arme une `famille` (`epee`…) | une ligne + un modèle 3D |
| Modèle 3D | une pièce `<race>/<genre>/<emplacement>/<modele>` dans la banque de la race | une pièce sculptée |

- Un modèle absent pour un corps ne casse rien : on montre la pièce la plus proche du même emplacement, sinon rien, et un avertissement en console.
- Les animations sont rangées par **famille d'arme** (`epee` + bouclier aujourd'hui) : poses et gestes dans une table, le moteur (jambes, cape, regard, chocs) est commun à toutes.
- Les longueurs du corps viennent toujours des mesures du squelette (`M`), jamais d'un nombre recopié : une race plus petite ou plus large doit marcher et courir juste.

## Ajustement : l'armure s'adapte au corps, le corps s'adapte à l'arme
Exigence du joueur : « s'assurer que chaque arme et armure s'adapte à la morphologie de chaque corps, ou que chaque corps s'adapte pour tenir les armes de manière logique ».

**Armures et habits.** Une pièce est décrite une seule fois, par rapport au corps (épaisseur, région, ourlet), puis **recalculée pour chaque corps** (race, genre) : jamais une pièce d'homme étirée sur une femme.
La carrure (fine, moyenne, large) déforme d'un même mouvement le corps, tout ce qu'il porte et les points d'attache : rien ne se décolle, rien ne traverse. Une cape, une jupe ou une épaulière garde sa place par rapport aux épaules et aux hanches de ce corps-là.

**Armes et boucliers.** Un objet tenu garde sa vraie taille, la même pour tous (une race très petite ou très grande pourra avoir un facteur dans sa fiche). C'est le corps qui s'arrange :
- chaque arme a une fiche de **prise** : `{ famille, mains: 1|2, prise: [x,y,z], axe, epaisseur, longueur, pointe, base }` ; chaque bouclier : poignée, sangle d'avant-bras, rayon ;
- les doigts se ferment sur l'épaisseur réelle de la poignée, le poignet et le coude suivent (cinématique inverse) ; le bouclier tient à la main **et** à l'avant-bras ;
- les poses sont écrites en longueurs de bras et de jambe, jamais en mètres : la garde, les coups et la course restent justes pour un bras plus court ;
- la lame ne traverse ni le sol, ni la jambe, ni la cape au repos et en marche, quelle que soit la taille du corps.

**Contrôle automatique** (`tests/ajustement.test.mjs`) : tous les corps (race × genre × carrure) × toutes les pièces, dans les poses clés (repos, course, garde, coup, tourbillon, charge, mort) : le corps ne perce pas l'habit de plus de quelques millimètres, l'habit du dessous ne perce pas celui du dessus,
la paume reste sur la poignée (≤ 1 cm), la lame reste hors du sol. Une nouvelle race, une nouvelle armure ou une nouvelle arme passe par ce contrôle sans une ligne de plus.

## Dossiers
- `atelier/` : sculpture, dans Node seulement. **Rien de l'atelier n'entre dans la page.** `atelier/humain/atelier.mjs` fabrique les pièces et range la banque. Les pièces déjà calculées sont dans `test-output/atelier/humain/reserve/`.
- `src/render/races/` : ce que la page utilise (squelette, lecture de la banque, assemblage, couleurs, matière).
- `src/render/sculpt.js` : outil commun ; la page n'en garde que la lecture et l'assemblage.

## `src/render/races/index.js`
```
await chargeRace('humain')                    // décompresse la banque ; une fois, au démarrage
createCorps({ perso, equipement }) → corps    // synchrone ensuite
corps = { group, rig, M, race, genre, porte, triangles,
          rig: { bones, rest, mesh, material, outline, setFlash(k), setDissolve(k) },
          arme: { famille, mains, prise, axe, epaisseur, longueur, base, pointe, modele },   // fiche de prise, dans le repère de l'os sword ; null si la main est vide
          bouclier: { poignee, sangle, rayon, modele },                  // dans le repère de l'os shield ; null sinon
          habille({ perso, equipement }),     // refait le maillage sur place ; même group et mêmes os tant que race et genre ne changent pas ; false s'il faut recréer
          exprime(nom, force = 1),            // visage : calme, sourire, effort, colere, douleur, surprise, ferme
          dispose() }
pieceDe(objet|base, { race, genre }) → pièce prête à dessiner seule (vignettes, butin)
```
`perso` = objet plat de `src/core/perso.js` (`race genre carrure peau visage yeux couleurYeux sourcils nez bouche cheveux couleurCheveux barbe detail nom`). `equipement` = `state.equipement` (`{ emplacement: {uid, base, score} | null }`).
Emplacement vide : le linge de toile (jamais nu). Tous les choix proposés par `RACES` doivent être visibles et différents à l'image.

## `src/render/hero.js`
`createHero({ perso, equipement })` → même forme qu'avant `{ group, rig, update(dt, state), onEvent(e, state), step, swordTip(out), swordBase(out), dispose() }`, plus
`habille({ perso, equipement })` (recrée ce qu'il faut sans que `group` change), `vitrine(dt, { pose })` (vivant sans partie en cours : respire, cligne des yeux, regarde), `tete(out)` (milieu du visage dans le monde).

## `src/render/studio.js`, `vignettes.js`, `butin.js`
- `createStudio(stage)` → `{ ouvre({ perso, equipement, decor }), change({ perso, equipement }), cadre('corps'|'buste'|'visage'|'dos'), tourne(dxPx), zoom(f), zone({x,y,w,h}), update(dt), rend(), ferme() }` : le personnage seul, bien éclairé, dans le rectangle laissé libre par l'interface. Même toile et même moteur de rendu que le jeu.
- `createVignettes(stage)` → `{ objet(base, {race, genre}) → Promise<url>, portrait(perso, equipement) → Promise<url>, vide() }` : images fabriquées à partir des vraies pièces 3D, gardées en mémoire. Aucune icône d'objet dessinée à la main : un nouvel objet aura la sienne sans travail.
- `createButins(scene, map)` → `{ update(dt, state), dispose() }` : le butin posé au sol, visible sans être criard.

## Écrans (`src/ui/`)
- `createCreation(root, { perso, surChange(perso), surCadre(vue), surTourne(dx), surZoom(f), surFini(perso), surAnnule })` → `{ ouvre({ perso, premier }), ferme(), zone() }`
- `createFiche(root, { lis() → { perso, equipement, sac, score }, image(base) → Promise<url>, surEquipe(uid), surRetire(emplacement), surJette(uid), surTourne(dx), surFerme, surApparence })` → `{ ouvre(), rafraichis(), ferme(), zone() }`
- Dans le jeu : bouton **Sac** (avec le nombre de nouveaux objets), bouton **Ramasser** quand un butin est à portée, petit mot quand on ramasse.
- La partie est en pause pendant la fiche et la création.

## Déroulé
Premier lancement : titre → « Jouer » → création → jeu. Ensuite : titre avec son personnage → « Jouer ». Menu Pause : « Personnage » et « Changer d'apparence ».
« Recommencer » remet les loups, jamais le personnage ni son équipement. Sauvegarde sur le téléphone (`petit-soldat.partie.v1`, sous try/catch) à la création, à chaque changement d'équipement ou de sac, et quand la page se cache.
Le score ne change rien au combat.

## Budgets
Personnage habillé ≤ 16 000 triangles, 2 appels de dessin + ombre. Changer d'équipement ≤ 60 ms sur un téléphone moyen (≤ 12 ms dans Node). Page entière ≤ 3 Mo. Pas d'allocation par image.
