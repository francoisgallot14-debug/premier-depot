# Personnages, équipement et butin — contrat technique

Le joueur a trouvé mes personnages sculptés trop faibles et a choisi des **modèles libres de Quaternius (CC0)**. Il aime le côté proche des jeux de rôle en ligne.
Essai déjà fait et validé à l'œil : `test-output/libre/perso-libre.js` (chargement, tête du corps de base greffée sur la tenue, poses par os, armes en main), images `test-output/libre/portraits.png`, `s1/face.png`, `s1/dos.png`.
Exigences du joueur : « les armures et les armes vont évoluer » (races, classes) ; « s'assurer que chaque arme et armure s'adapte à la morphologie de chaque corps, ou que chaque corps s'adapte pour tenir les armes de manière logique ».

## Sources (hors dépôt, dossier éphémère : `/tmp/claude-0/s/523100771807/scratchpad/modeles/`)
- `extrait/base/*/` : `Base Characters/Godot - UE/Superhero_{Male,Female}_FullBody.gltf`, coiffures `Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/`, textures.
- `extrait/tenues/*/` : paysan et rôdeur, homme et femme, 3 teintes. Version **Legacy** (`Legacy/Exports/glTF (Godot-Unreal)/`) = celle qui va aux corps gratuits (mains nues comprises). La nouvelle version va moins bien (peau qui perce au coude) mais porte la déformation « Size ».
- Même squelette de 65 os partout (`root pelvis spine_01..03 neck_01 Head clavicle/upperarm/lowerarm/hand_l/r`, 5 doigts, `thigh/calf/foot/ball_l/r`), bras en croix, `_l` = +x, regarde vers +z.
- Ce que le jeu garde est copié **allégé** dans `atelier/quaternius/` (géométrie simplifiée, textures ≤ 1024, licence CC0 et lien de l'auteur). Un script Node le transforme en banque compacte dans `src/render/humains/`.

## `src/render/humains/index.js`
```
await chargeHumains()                          // décompresse la banque ; une fois, au démarrage
createHumain({ perso, equipement, niveauDetail: 'heros'|'figurant' }) → corps
corps = { group, os (65 os par nom), M (mesures), genre, triangles, mesh, contour,
          arme: { famille:'epee'|'arc'|'baton', mains, … fiche de prise } | null, bouclier | null,
          habille({ perso, equipement }), exprime(nom, force), setFlash(k), setDissolve(k), dispose() }
pieceDe(objet) → pièce prête à dessiner seule (vignettes, butin)
```
- `equipement` = `{ emplacement: { base, score, rarete } | null }` ; `OBJETS[base]` (dans `src/core/objets.js`) dit quel modèle et quelle teinte montrer. Emplacement vide : tenue de toile (jamais nu).
- `figurant` (personnages du refuge, brigands, gardes déchus) : ≤ 5 000 triangles, mêmes tenues, mêmes animations.
- Une teinte de tenue = la même texture recolorée au chargement : ajouter un ensemble d'armure ne doit coûter qu'une ligne de données.
- Armes : épée et bouclier existants (`src/render/humains/prises.js`, `pieceDe` de `src/render/humains/`), plus des **arcs** et des **bâtons**, plusieurs modèles de chaque par niveau de rareté. Un objet garde sa vraie taille : ce sont les doigts, le poignet et le coude qui s'arrangent.

**Étoffes longues** (`src/render/humains/tissus.js`) : la jupe des robes, les capes et le tabard sont poussés hors des jambes par la carte graphique. Chaque jambe est vue comme six boules posées sur ses os, à l'épaisseur de ce qui est porté (`mesureJambes`, après chaque habillage) ; une nouvelle étoffe n'a qu'à être rangée dans `TISSU`. Dans la banque, la jupe ne suit que le bassin et les cuisses : ne pas lui redonner de poids sur les mollets. `cape.js` donne en plus au bas des robes son retard et sa torsion (`uElan`).

## `src/render/hero.js`
`createHero({ perso, equipement })` → `{ group, update(dt, state), onEvent(e, state), step, swordTip(out), swordBase(out), dispose() }` comme avant, plus
`habille({ perso, equipement })`, `vitrine(dt, { pose })` (vivant sans partie en cours : respire, cligne des yeux, regarde), `tete(out)`.
Toute la machine d'animation existante (jambes, pieds plantés, coups, tourbillon, charge, bolas, mort, relevé) est gardée et transposée sur le squelette de 65 os ; les animations sont rangées par **famille d'arme**.
`createFigurant({ perso, equipement, comportement })` : un humain qui n'est pas le joueur (personnage du refuge ou ennemi), piloté par un état de mob (`docs/MONDE.md`) ou au repos.

## Studio, vignettes, butin
- `src/render/studio.js` `createStudio(stage)` → `{ ouvre({perso, equipement}), change({perso, equipement}), cadre('corps'|'buste'|'visage'|'dos'), tourne(dxPx), zoom(f), zone({x,y,w,h}), update(dt), rend(), ferme() }`.
- `src/render/vignettes.js` `createVignettes(stage)` → `{ objet(objet) → Promise<url>, portrait(perso, equipement) → Promise<url>, vide() }`.
- `src/render/butin.js` `createButins(scene, map)` → `{ update(dt, state), dispose() }` : butin au sol, visible sans être criard, couleur de la rareté.

## Écrans
- `src/ui/creation.js` : classe (3, avec leur description et leur arme), genre, carrure, visage, cheveux, couleurs, barbe, détail, nom.
- `src/ui/fiche.js` : le personnage habillé, 11 emplacements, sac, comparaison des scores, niveau et puissance.
- Plusieurs personnages : jusqu'à 4 parties sur le téléphone, choisies à l'écran titre.

## Budgets
Héros habillé ≤ 16 000 triangles, figurant ≤ 5 000, 2 appels de dessin + ombre par humain. Changer d'équipement ≤ 80 ms sur un téléphone moyen. Page entière (tout le jeu) ≤ 9 Mo. Aucune allocation par image.

## Contrôle automatique
`tests/ajustement.test.mjs` : genre × carrure × tenues × familles d'arme, dans les poses clés : paume sur la poignée (≤ 1,5 cm), lame hors du sol et du corps, tête bien posée sur le col, aucun trou visible entre pièces.
