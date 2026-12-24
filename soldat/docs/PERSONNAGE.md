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
          arme: { famille, base: [x,y,z], pointe: [x,y,z], modele },   // dans le repère de l'os sword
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
