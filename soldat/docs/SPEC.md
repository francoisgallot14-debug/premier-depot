# Petit Soldat — contrat technique

Jeu de rôle et d'action en 3e personne pour téléphone (Android d'abord), three.js r170, un seul fichier HTML hors ligne.
Ce document : le socle (règles du combat, caméra, interface, assemblage). Le monde, les classes et les quêtes : `docs/MONDE.md`. Les personnages et l'équipement : `docs/PERSONNAGE.md`.
**Le cœur (`src/core/`) est écrit et testé : on ne le modifie pas sans raison prouvée.** Lire `src/core/data.js` et
`src/core/game.js` avant de commencer : l'affichage lit `state` et réagit aux événements.

## Repère
Mètres. Sol = plan x/z, y vers le haut, `map.height(x,z)` donne la hauteur du sol. `yaw` : 0 regarde vers +z,
avant = `(sin yaw, cos yaw)`, donc `object.rotation.y = yaw` pour un modèle qui regarde vers **+z**.
La gauche du personnage est du côté **+x** (yaw = 0). Épée main droite (−x), bouclier bras gauche (+x).

## Cœur (`src/core/index.js`)
- `createGame({seed, classe, perso, zone, niveau, …})` → `state` ; `update(state, {avance, cote, tourne}, dt)` (−1 à 1 ; cote et tourne > 0 = à droite) → tableau d'événements (gère les sous-pas ; appeler une fois par image).
- `selectTarget(state, id|null)` : choisit, ne frappe jamais. `id` : le numéro d'un monstre, ou le nom de code d'une personne. `getTarget(state)` rend le monstre choisi, `getAmi(state)` la personne.
- `basculeAttaque(state, on?)` → `{ok, code?, reason?}` : allume ou éteint l'attaque (`hero.attaque`). Sans cible, elle prend l'ennemi le plus proche devant. Événements `attaque {on}` et `target {id, auto, ami?}`.
- `castSpell(state, sort)` → `{ok, queued?, code?, reason?}`, `spellStatus(state, sort)`,
  `revive(state)`, `targetDistance(state)`, `faitFace(state, marge)`,
  `cycleTarget(state, regard)` (cible suivante), `commandes(gauche, droite, out)` (les deux joysticks `{x, y}` → `{avance, cote, tourne, incline}` ; `incline` va à la caméra).
- `state.hero` : `x z yaw vx vz speed hp maxHp alive deadT targetId amiId attaque inCombat swingCd blow whirl charge shield cds`.
- `state.mobs[]` (alias `state.wolves[]`, voir `docs/MONDE.md`) : `id x z yaw speed size coat hp maxHp mode('idle'|'wander'|'alert'|'chase'|'return'|'dead') bite{t,hitAt,dur} bleed{t} hurtT deadT`.
- `state.map` : voir `createMap` (trees, rocks, stumps, glades, trails, height, trailDistance, gladeDistance).

### Règles à ne pas casser
- Rien ne tourne le soldat à la place du joueur, sauf la Charge. Coup automatique, Entaille et Charge demandent de faire face
  (`SOLDAT.face`, 70° de chaque côté) ; **Bolas non** : on s'en sert pour fuir. Sinon événement `pas_en_face`, au plus toutes les 2 s.
- Le joystick gauche ne tourne jamais le soldat. Vitesses : devant 1, côté `vitesseCote`, derrière `vitesseRecul`, mélangées en douceur dans les diagonales.
- `moveHero` arrête le soldat au contact de la cible (`SOLDAT.contact`) s'il avance vers elle, sauf en Tourbillon.
- Un loup avance pendant l'élan de sa morsure, à une vitesse tirée dans `LOUP.elan`, jusqu'à `LOUP.arretElan`. Vitesse fixe interdite :
  elle ferait un seuil net (toujours touché, ou jamais).
- Poursuite : `vitesseSprint` pendant `souffle` secondes (compté depuis le début de la poursuite, même s'il se bat), puis `vitesseCourse`, plus lente que le soldat
  qui court et plus rapide que le soldat qui recule. Il rentre au-delà de `laisse`, ou après `semeEn` s à plus de `semeA` m sans coup échangé (compteur `semeT`, figé à 0 sous les bolas).
- `LOUP.portee` + `margeMorsure` doit rester sous `SOLDAT.portee` : c'est la bande où l'on frappe sans être mordu. Mesure : `test-output/verif/fuite.mjs` (non versionné).
- Un sort demandé pendant la Charge est gardé (`hero.queued`) et part dans le sous-pas de l'arrivée, avant le coup automatique.
- `goHome` rend les PV et coupe le saignement (`bleed_end`).

### Événements
`target{id,auto}` `combat{on}` `swing{kind:'auto'|'entaille',variant,targetId}`
`hit{source:'auto'|'entaille'|'tourbillon'|'saignement'|'morsure', target:id|'hero', amount, x,z, kill?, fromId?}`
`absorb{amount,x,z,fromId}` `shield_start` `shield_end{reason:'fini'|'brise'}` `whirl_start` `whirl_tick{x,z,hits}` `whirl_end`
`charge_start{x,z,targetId}` `charge_end{x,z,reached}` `bleed_start{targetId,refreshed}` `bleed_end{targetId}`
`pas_en_face` `bolas_throw{x,z,targetId}` `slow_start{targetId,refreshed,x,z}` `slow_end{targetId}`
`aggro{id,x,z}` `chase{id}` `bite_start{id}` `bite_miss{id}` `wolf_death{id,x,z}` `wolf_return{id}` `wolf_respawn{id}`
`hero_death{x,z}` `gestes{id,espece,nom,crans}` `hero_revive{x,z}`

## Direction artistique
Dessin animé soigné, conte d'aventure, trois régions qui ne se ressemblent pas : forêt profonde bleu-vert trouée de lumière dorée, marais
ocre et sarcelle noyé de brume, cols de neige bleutée. Personnages d'environ 1,8 m, proportions naturelles ; le héros se détache toujours du décor.
Tout ce que la Blême a touché a les yeux creux et bleu pâle.
Univers et dessins **originaux** : ne reprendre ni l'interface, ni les icônes, ni les noms, ni les personnages d'un jeu existant.
Matières partagées dans `src/render/materials.js` (ombre en paliers, contour sombre des personnages, décor qui s'efface devant la caméra).
Le décor s'efface entre l'œil et le soldat (`uHero`), et entre l'œil et le loup combattu à moins de 9 m (`uCible`, qui rejoint le soldat hors combat).
Le contour s'amincit de 12 à 22 m de l'œil, puis n'est plus dessiné. Garde : lame relevée et en arrière, jamais devant la tête de la cible.

## Modules d'affichage
Chaque module est indépendant, sans état global, et vient avec une démo `demo/<nom>.js` + captures via `scripts/shot.mjs`.

| Fichier | Contenu |
|---|---|
| `src/render/scene.js` | `createStage(canvas, {quality})` → `{ renderer, scene, camera, sun, quality, setQuality(q), resize(), follow(x,y,z), render(), setPixelRatioScale(k), dispose() }` |
| `src/render/materials.js` | matières partagées : ombre en paliers, contour, éclair, dissolution, effacement devant l'œil |
| `src/render/hero.js`, `animation/` | `createHero({perso, equipement})` : le joueur (voir `docs/PERSONNAGE.md`) |
| `src/render/figurant.js` | `createHabitant` (gens du refuge) et `createEnnemi(mob)` : un humain ou une bête, selon l'espèce |
| `src/render/betes/`, `wolf.js` | le bestiaire ; `gabarit(espece)` donne hauteur, longueur, rayon |
| `src/render/decor/`, `forest.js` | `createDecor(map, {quality, theme, stage})` → `{ group, update, setQuality, dispose }` : une région entière |
| `src/render/fx.js`, `fx/` | `createFx(scene, {map, quality, overlay})` → `{ onEvent, update, setMap(map), clear(), dispose() }` : créé une seule fois, il change de carte |
| `src/render/camera.js` | `createCameraRig(camera, map)` → `{ yaw, pitch, dist, drag, release, incline, zoom, update, snap, shake, orbit, parle(qui, heros), reglages, reprend(reglages) }` |
| `src/render/marqueurs.js`, `butin.js` | flammes au-dessus des gens et des lieux ; objets au sol |
| `src/render/studio.js`, `vignettes.js` | le personnage seul (création, fiche) ; images des objets et portraits |
| `src/render/picking.js` | qui est sous le doigt, monstre ou personne (tolérance large, celui qu'on a déjà choisi cède à un autre ; un ennemi qui nous attaque passe avant une personne) |
| `src/ui/*` | `createUi(root, handlers)` et ses écrans ; `createTouch(el, handlers)` ; `style.css`, `personnage.css`, `icons.js` |

## L'assemblage (`src/main.js`, `src/jeu/`)
| Fichier | Ce qu'il fait |
|---|---|
| `demarrage.js` | l'écran titre d'abord, la 3D pendant qu'on le regarde ; relie l'interface aux règles ; `window.__jeu` pour les essais |
| `boucle.js` | une image : commandes → règles → événements → tout ce qui se voit. S'arrête sous un écran, un rideau, une page cachée |
| `ecrans.js` | qui passe quand : titre, création, jeu, fiche, dialogues, rideau de voyage, mort, fin du chapitre |
| `parties.js` | les 4 places (`petit-soldat.partie.0` à `.3`), la copie d’avant de chacune (`.avant.0` à `.3`), la dernière effacée (`.effacee`), copier et coller. Relit toujours avant d’écrire : un vieil onglet n’écrase rien |
| `garde.js` | quand on enregistre, et ce que le joueur voit si ça rate ou si un autre onglet a joué la partie |
| `zone.js` | une région à l'écran : décor, bêtes, gens, butin, repères, caméra. `ouvre(state)` et `ferme()` rendent toute la mémoire |
| `vivants.js` | tous ceux qui bougent, et ce qu'on leur accorde selon leur rang (table `VUE`) : du plus proche, dessiné en entier, au plus lointain, animé une image sur trois, sans ombre ni contour. Celui qui passe entre l'œil et le héros devient à moitié transparent |
| `chauffe.js` | prépare les matières d'une région derrière le rideau : aucune saccade à la première bête. En mode Auto, prépare aussi l'autre qualité : derrière, sans la faire attendre, si le téléphone sait fabriquer les programmes en parallèle. Garde les programmes de la carte graphique d'une région à l'autre (environ 135, les deux qualités comprises) : sans ça, un voyage est trois fois plus long |

- **Rideau** (`ecrans.change`) : enregistrer, fermer l'ancienne région, ouvrir la nouvelle, chauffer, placer la caméra, montrer. Le héros, les effets, la scène et les banques de modèles restent.
- **Ce qu'on garde** : une partie est enregistrée à chaque étape (quête, niveau, objet, coffre, région, mort…), toutes les 20 s, et quand la page se cache.
  On reprend sur place si c'est calme, sinon au refuge. Une nouvelle partie ne remplace jamais une autre. Tout est sous try/catch : sans mémoire, on joue quand même.
- **Coups au ralenti** : un coup mortel arrête le temps un instant (`ARRET`), jamais pour les brûlures ou les flèches lointaines.

Caméra : `yaw = dos + regard`. Le joystick droit tourne le soldat (règles), la caméra suit ; sa part haut/bas passe par `incline`.
`CAMERA.paysage.monte` décale toute l'image vers le haut (`camera.view`) pour que la barre de sorts, au milieu, ne cache pas le soldat. `dos` suit la direction du soldat ; `regard` vient du doigt, ne revient à zéro que doigt levé et soldat en mouvement (à l'arrêt, jamais plus vite que `retourMax` × la rotation demandée : l'image ne part pas à l'envers du pouce). 
**La hauteur du regard appartient au joueur** (« je veux toujours contrôler ma caméra comme je veux ») : dès qu'il l'a réglée (plus de `aMoi` degrés), rien ne la change à sa place, ni au combat, ni après « Se relever », ni en passant une porte. Son rapprochement aussi, un pour chaque sens de l'écran. Les deux sont gardés dans les réglages du téléphone (`cam.reglages`, `cam.reprend`) et retrouvés le lendemain. Une exception : lever le nez vers le ciel est un geste, pas un réglage ; à la porte suivante, elle revient à l'horizon. Avant, la caméra monte seule au corps à corps pour montrer le loup. Sous `angleSol`, elle ne descend plus : elle lève le nez vers le ciel.
Quand le héros cache celui qu'il combat, il reste plein et la caméra ne bouge pas : la partie cachée de la cible apparaît à travers lui, en lueur chaude (`src/render/silhouette.js`, couleurs dans `LUEUR`). Le héros est donc dessiné le premier, puis la silhouette, puis le reste.
Un monstre bien plus haut que nous (`CAMERA.grand`) la fait reculer et monter moins, pour voir sa tête. Pendant une conversation (`cam.parle`), elle se met de côté (celui où aucun objet ne gêne) pour montrer les deux, puis revient exactement où le joueur l'avait laissée : ses réglages ne bougent pas.
Troncs et feuillages s'effacent devant le héros et devant celui qu'il combat, jusqu'à 14 m et sur toute la taille du monstre (`uCible`, `uAmple`). Le décor tout près de l'œil s'efface aussi, d'autant plus loin qu'elle est reculée (`src/render/materials.js`). Elle ne passe jamais sous le sol, et si une butte cache le soldat (aux cols), l'œil monte juste assez pour voir son buste par-dessus (`CAMERA.butte`), puis redescend.
Elle ne se tourne jamais vers la cible. `loupEnFace(state)` décide seulement de la hauteur au corps à corps. À la mort, elle vise le milieu du corps couché.

Les `update` des personnages placent le groupe eux-mêmes (`x, map.height(x,z), z, yaw`) et choisissent l'animation à partir de l'état.

## Interface (téléphone tenu à deux pouces, portrait ET paysage)
- **Deux joysticks**, symétriques : bas gauche (déplacement, pas de côté) et bas droite (tourner et regarder, marqué d'un œil). Chacun se recentre là où
  le pouce se pose ; au ras de l'écran, sa course raccourcit du côté du bord. Fantômes discrets au repos.
- **Bouton d'action** (Parler, Ramasser, Ouvrir, Lire, Rallumer, Passer) : il n'apparaît que près de quelque chose, entre les joysticks en portrait, à droite en paysage.
- **Bouton Attaque** : le plus gros, au-dessus du joystick droit, avec l'arme de la classe. Un toucher l'allume, un autre l'éteint ; il répond dès que le doigt se pose, même si l'autre pouce marche.
  Trois états, lisibles sans lire (`data-etat`) : `eteint` (émail brun), `frappe` (rouge, halo, anneau = attente avant le prochain coup), et allumé mais empêché : `loin` (chevrons vers l'avant) ou `tourne` (flèche du côté où tourner).
  Refus (`sans_cible`, `ami`) : courte phrase, comme pour les sorts.
- **Bouton « Cible suivante »**, plus petit, à côté (au-dessus en portrait). Pastille « Pas en face » sous la barre de vie de la cible.
- **Le sac et la carte** : deux boutons ronds près du menu (dessous en portrait ; en paysage, la carte à côté et le sac dessous). Le point rouge d'un objet nouveau est sur le sac.
- **Bouton Manger**, près du pouce gauche : là seulement quand il reste moins de 90 % de la vie, hors combat (ou pendant le repas : un anneau vert dit ce qu'il en reste). Son chiffre : les repas qu'on a ; à 0 il est gris et rouge.
- **La vue** : dans la Pause (ou V, qui passe à la suivante et dit son nom). Les noms viennent de `VUES` (camera.js), le choix est gardé avec les réglages de caméra. Au départ : « Du ciel ».
- **Le marchand** (un par refuge) : « Vendre » ouvre le sac avec le prix de chaque objet (on coche, le bouton dit la somme ; un objet rare ou meilleur demande un second appui), « Acheter à manger » en vend un ou cinq.
- **Barre de 6 sorts en bas de l'écran** (ceux qu'on n'a pas encore montrent leur niveau), au milieu entre les deux joysticks en paysage, sur toute la largeur en portrait. Boutons ≥ 54 px (52 px sur les écrans étroits),
  recharge en balayage circulaire + secondes, bouton grisé quand le sort ne peut pas partir, durée restante pour Tourbillon et Bouclier,
  courte phrase au-dessus de la barre si le sort est refusé (`reason`). Réaction visuelle **au toucher** (pointerdown), pas au relâchement.
- Glisser ailleurs (au-dessus des joysticks) fait regarder autour sans tourner le soldat, pincer au même endroit zoome, **toucher un monstre ou une personne** le choisit, rien de plus : toucher le même, ou le vide, ne change rien (la croix du cadre lâche). Tous les gestes marchent en même temps (multi-touch).
- Il est cherché **quand le doigt se pose** (`onPress`), dans l'image actuelle puis dans celle d'il y a 0,12 s : c'est elle que le joueur a visée.
- Un pouce resté sur un joystick pendant le menu ou la mort le reprend au premier mouvement, chacun le sien.
- Le clic que le navigateur invente après un toucher est filtré : « Jouer » ou « Se relever » ne lance jamais le sort placé dessous.
- Cadre du soldat (PV, bouclier par-dessus les PV, en combat ou non), cadre de la cible (nom, PV, distance / à portée, saignement avec temps restant, ✕ pour lâcher).
- Personne choisie : un cadre vert prend la place de celui de l'ennemi (portrait, nom, métier, distance ou « Parle-lui ») ; le toucher de près ouvre la conversation.
- Anneau au sol : rouge orangé sous un ennemi, discret tant qu'Attaque est éteint, vif quand il est allumé ; vert doux sous une personne.
- Démarrage : le titre, « Commencer » ou la liste des personnages. Des aides courtes, une à la fois, qui disparaissent une fois le geste fait ; un personnage déjà avancé ne revoit pas les cinq premières (marcher, tourner, choisir, approcher, lancer un sort).
- En haut à droite : boussole, carte, menu et sac ; dans le menu : journal, talents, pause (un point rouge quand quelque chose attend). Chaque écran arrête le jeu.
- Mort : écran sobre et bouton « Se relever ». Pause : qualité (Auto / Économie / Belle), vue, plein écran, copier sa partie, écran titre.
- Image perdue (mémoire reprise par le téléphone) : message, puis bouton « Recharger » après 4 s si elle ne revient pas.
- Clavier pour essayer sur ordi : ZQSD/WASD pour bouger, flèches pour regarder, 1-6, espace (Attaque), F (manger), E (action), I (sac), M (carte), Tab, V (vue), souris.
- Textes en français simple, typographie soignée (espaces insécables, apostrophes ’).

## Performance (téléphone moyen, objectif 60 images/s)
≤ 120 appels de dessin et ≤ 220 000 triangles en pleine bataille, au cadrage de départ (12 monstres : 80 à 100 appels, 170 000 à 218 000 triangles ; jusqu'à 255 000 si le joueur, téléphone couché, dézoome à fond et baisse la caméra : la qualité automatique allège si ça rame), une seule lumière à ombres (1024, qui suit le héros),
`InstancedMesh` pour le décor, aucun objet créé par image (le moteur JavaScript range quand même 50 Ko de nombres par image en pleine bataille), pas de post-traitement. Densité de pixels ≤ 2, réduite automatiquement si ça rame.
Au plus une image toutes les 10,5 ms (écrans 120 Hz : 60 images/s). Les deux qualités sont préparées au chargement : en changer ne bloque rien.
Qualité automatique (`src/quality.js`) : après une rechute, l'attente avant de remonter double (triple si elle est rapide), pour ne pas osciller.
L'interface n'écrit dans le DOM que quand une valeur change, et anime avec `transform`/`opacity`.

## Vérifier
- `npm test` : les règles et les modules, sans navigateur.
- `node tests/histoire.mjs` : un robot joue toutes les quêtes. `node tests/balance.mjs` : les combats, classe par classe.
- `npm run build`, puis `npm run smoke` : la vraie page, hors ligne, avec de vrais doigts (`tests/smoke/` ; une partie seule : `node tests/smoke.mjs zones`). Captures dans `test-output/smoke/`.

## Hébergement
Page unique complète (`<!DOCTYPE html>`), tout en ligne, **aucune requête réseau**. Cadre isolé : pas de alert/confirm/prompt, pas de service worker,
`localStorage` et plein écran sous try/catch, marges `env(safe-area-inset-*)`, `html,body{height:100%}` (pas de 100vh).

## Style de code
JS moderne sans TypeScript, commentaires courts en français, pas d'abstraction inutile. Le propriétaire du projet ne code pas mais comprend la logique :
il doit pouvoir lire `data.js` et savoir où changer un chiffre.
