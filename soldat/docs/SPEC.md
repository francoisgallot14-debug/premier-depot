# Petit Soldat — contrat technique

Jeu d'action 3e personne pour téléphone (Android d'abord), three.js r170, un seul fichier HTML hors ligne.
**Le cœur (`src/core/`) est écrit et testé : on ne le modifie pas sans raison prouvée.** Lire `src/core/data.js` et
`src/core/game.js` avant de commencer : l'affichage lit `state` et réagit aux événements.

## Repère
Mètres. Sol = plan x/z, y vers le haut, `map.height(x,z)` donne la hauteur du sol. `yaw` : 0 regarde vers +z,
avant = `(sin yaw, cos yaw)`, donc `object.rotation.y = yaw` pour un modèle qui regarde vers **+z**.
La gauche du personnage est du côté **+x** (yaw = 0). Épée main droite (−x), bouclier bras gauche (+x).

## Cœur (`src/core/index.js`)
- `createGame({seed})` → `state` ; `update(state, {avance, cote, tourne}, dt)` (−1 à 1 ; cote et tourne > 0 = à droite) → tableau d'événements (gère les sous-pas ; appeler une fois par image).
- `selectTarget(state, id|null)`, `castSpell(state, sort)` → `{ok, queued?, code?, reason?}`, `spellStatus(state, sort)`,
  `revive(state)`, `getTarget(state)`, `targetDistance(state)`, `faitFace(state, marge)`,
  `cycleTarget(state, regard)` (cible suivante), `commandes(gauche, droite, out)` (les deux joysticks `{x, y}` → `{avance, cote, tourne, incline}` ; `incline` va à la caméra).
- `state.hero` : `x z yaw vx vz speed hp maxHp alive deadT targetId inCombat swingCd blow whirl charge shield cds`.
- `state.wolves[]` : `id x z yaw speed size coat hp maxHp mode('idle'|'wander'|'alert'|'chase'|'return'|'dead') bite{t,hitAt,dur} bleed{t} hurtT deadT`.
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
`hero_death{x,z}` `hero_revive{x,z}`

## Direction artistique
Dessin animé soigné, conte d'aventure : **forêt profonde bleu-vert, trouées de lumière dorée**, brume douce. Le soldat ressort :
tunique et courte cape **rouge brique**, casque et mailles d'acier, cuir, bouclier rond rouge et crème cerclé de métal avec une feuille de chêne.
Proportions trapues et expressives (environ 3 têtes de haut, taille 1,75 m), grandes mains, grosses bottes.
Loups gris ardoise au ventre clair, yeux ambrés, silhouette nerveuse (garrot ~0,95 m, longueur ~1,7 m).
Univers et dessins **originaux** : ne reprendre ni l'interface, ni les icônes, ni les noms, ni les personnages d'un jeu existant.
Matières partagées dans `src/render/materials.js` (ombre en paliers, contour sombre des personnages, décor qui s'efface devant la caméra).
Le décor s'efface entre l'œil et le soldat (`uHero`), et entre l'œil et le loup combattu à moins de 9 m (`uCible`, qui rejoint le soldat hors combat).
Le contour s'amincit de 12 à 22 m de l'œil, puis n'est plus dessiné. Pelage : peu de mèches, larges, éclairées comme le corps ; seules celles
de la silhouette ont un trait. Garde : lame relevée et en arrière, jamais devant la tête du loup. Effets de la Charge : bas et sur les côtés.

## Modules d'affichage
Chaque module est indépendant, sans état global, et vient avec une démo `demo/<nom>.js` + captures via `scripts/shot.mjs`.

| Fichier | Contenu |
|---|---|
| `src/render/materials.js`, `rig.js` | **faits** (personnage en un seul maillage à os rigides, contour, éclair, dissolution) |
| `src/render/hero.js` | `createHero()` → `{ group, rig, update(dt, state), onEvent(e, state), swordTip(outVec3), swordBase(outVec3), dispose() }` |
| `src/render/wolf.js` | `createWolf({coat,size})` → `{ group, rig, update(dt, wolf, state), onEvent(e), headPosition(outVec3), dispose() }` |
| `src/render/scene.js` | `createStage(canvas, {quality})` → `{ renderer, scene, camera, sun, quality, setQuality(q), resize(), follow(x,y,z), render(), setPixelRatioScale(k), dispose() }` |
| `src/render/forest.js` | `createForest(map, {quality})` → `{ group, update(dt, heroX, heroZ), setQuality(q), dispose() }` |
| `src/render/camera.js` | `createCameraRig(camera, map)` → `{ yaw, pitch, dist, drag(dxPx,dyPx), release(), incline(v, dt), zoom(facteur), update(dt, state), snap(state), shake(force), orbit(on) }` |
| `src/render/fx.js` | `createFx(scene, {map, quality, overlay})` → `{ onEvent(e, state, refs), update(dt, state, refs, camera), dispose() }` ; `refs = { hero, wolf(id) }` |
| `src/render/picking.js` | `pickWolf(state, camera, xPx, yPx, wPx, hPx)` → id ou `null` (tolérance large pour le doigt ; dernier paramètre : la cible actuelle, qui cède à un autre loup placé sous le doigt) |
| `src/ui/*` | `createUi(root, handlers)`, `createTouch(el, handlers)`, `style.css`, `icons.js` |
| `src/main.js` | assemblage, boucle, qualité automatique |

Caméra : `yaw = dos + regard`. Le joystick droit tourne le soldat (règles), la caméra suit ; sa part haut/bas passe par `incline`.
`CAMERA.paysage.monte` décale toute l'image vers le haut (`camera.view`) pour que la barre de sorts, au milieu, ne cache pas le soldat. `dos` suit la direction du soldat ; `regard` vient du doigt, ne revient à zéro que doigt levé et soldat en mouvement (à l'arrêt, jamais plus vite que `retourMax` × la rotation demandée : l'image ne part pas à l'envers du pouce). 
**La hauteur du regard appartient au joueur** (« je veux toujours contrôler ma caméra comme je veux ») : dès qu'il l'a réglée (plus de `aMoi` degrés), rien ne la change à sa place, ni au combat ni après, jusqu'à « Se relever » ou une nouvelle partie. Avant, la caméra monte seule au corps à corps pour montrer le loup. Sous `angleSol`, elle ne descend plus : elle lève le nez vers le ciel.
Elle ne se tourne jamais vers la cible. `loupEnFace(state)` décide seulement de la hauteur au corps à corps. À la mort, elle vise le milieu du corps couché.

Les `update` des personnages placent le groupe eux-mêmes (`x, map.height(x,z), z, yaw`) et choisissent l'animation à partir de l'état.

## Interface (téléphone tenu à deux pouces, portrait ET paysage)
- **Deux joysticks**, symétriques : bas gauche (déplacement, pas de côté) et bas droite (tourner et regarder, marqué d'un œil). Chacun se recentre là où
  le pouce se pose ; au ras de l'écran, sa course raccourcit du côté du bord. Fantômes discrets au repos.
- **Bouton « Cible suivante »** à droite, au-dessus du joystick droit. Pastille « Pas en face » sous la barre de vie de la cible.
- **Barre de 5 sorts en bas de l'écran**, au milieu entre les deux joysticks en paysage, sur toute la largeur en portrait. Boutons ≥ 54 px (52 px sur les écrans étroits),
  recharge en balayage circulaire + secondes, bouton grisé quand le sort ne peut pas partir, durée restante pour Tourbillon et Bouclier,
  courte phrase au-dessus de la barre si le sort est refusé (`reason`). Réaction visuelle **au toucher** (pointerdown), pas au relâchement.
- Glisser ailleurs (au-dessus des joysticks) fait regarder autour sans tourner le soldat, pincer au même endroit zoome, **toucher un loup** le prend pour cible. Tous les gestes marchent en même temps (multi-touch).
- Le loup est cherché **quand le doigt se pose** (`onPress`), dans l'image actuelle puis dans celle d'il y a 0,12 s : c'est elle que le joueur a visée.
- Un pouce resté sur un joystick pendant le menu ou la mort le reprend au premier mouvement, chacun le sien.
- Le clic que le navigateur invente après un toucher est filtré : « Jouer » ou « Se relever » ne lance jamais le sort placé dessous.
- Cadre du soldat (PV, bouclier par-dessus les PV, en combat ou non), cadre de la cible (nom, PV, distance / à portée, saignement avec temps restant, ✕ pour lâcher).
- Démarrage : le soldat dans la forêt, le titre, un bouton « Jouer ». Des aides courtes, une à la fois, qui disparaissent une fois le geste fait
  (d'abord le joystick gauche, puis le droit).
- Mort : écran sobre et bouton « Se relever ». Petit menu : qualité (Auto / Économie / Belle), plein écran, reprendre.
- Image perdue (mémoire reprise par le téléphone) : message, puis bouton « Recharger » après 4 s si elle ne revient pas.
- Clavier pour essayer sur ordi : ZQSD/WASD pour bouger, flèches pour regarder, 1-5, Tab, souris.
- Textes en français simple, typographie soignée (espaces insécables, apostrophes ’).

## Performance (téléphone moyen, objectif 60 images/s)
≤ 120 appels de dessin et ≤ 220 000 triangles à l'écran, une seule lumière à ombres (1024, qui suit le soldat, demi-taille ~16 m),
`InstancedMesh` pour le décor, aucune création d'objet par image, pas de post-traitement. Densité de pixels ≤ 2, réduite automatiquement si ça rame.
Au plus une image toutes les 10,5 ms (écrans 120 Hz : 60 images/s). Les deux qualités sont préparées au chargement : en changer ne bloque rien.
Qualité automatique (`src/quality.js`) : après une rechute, l'attente avant de remonter double (triple si elle est rapide), pour ne pas osciller.
L'interface n'écrit dans le DOM que quand une valeur change, et anime avec `transform`/`opacity`.

## Hébergement
Page unique complète (`<!DOCTYPE html>`), tout en ligne, **aucune requête réseau**. Cadre isolé : pas de alert/confirm/prompt, pas de service worker,
`localStorage` et plein écran sous try/catch, marges `env(safe-area-inset-*)`, `html,body{height:100%}` (pas de 100vh).

## Style de code
JS moderne sans TypeScript, commentaires courts en français, pas d'abstraction inutile. Le propriétaire du projet ne code pas mais comprend la logique :
il doit pouvoir lire `data.js` et savoir où changer un chiffre.
