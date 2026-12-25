# Petit Soldat — document de conception

> Nom provisoire. Le jeu évolue au fil de nos discussions.

## L'idée
Un jeu de rôle et d'action en 3D, à la 3e personne, pour téléphone. Tu crées ton personnage, tu grandis petit à petit, tu suis une histoire
de région en région. Style dessin animé. Hors ligne, dans une seule page. Aucune pub, aucun achat, rien pour te retenir : juste du jeu.

## Ton personnage
- **Trois classes** : le **Soldat** (au contact, solide), le **Rôdeur** (à l'arc, mobile), le **Mage** (fragile, puissant).
  Au niveau 5, chacune choisit entre deux voies : Rempart ou Lame, Traqueur ou Trappeur, Braise ou Givre. On peut changer d'avis au refuge.
- Homme ou femme, carrure, visage, cheveux, couleurs, nom. **Quatre personnages** peuvent vivre sur le téléphone.
- **Niveaux 1 à 15**, un point de talent par niveau, un nouveau sort de temps en temps, un sort de maître au niveau 10.
- **Onze emplacements d'équipement**, chacun avec un score. Ce que tu portes se voit sur ton personnage, et se sent au combat :
  avant de mettre un objet, on lit ce qu'il change en dégâts et en vie. L'arme compte surtout pour les dégâts, l'armure pour la vie. Un sac de 30 places.
- Tout est gardé tout seul. « Copier ma partie » permet de la mettre à l'abri ou de la changer de téléphone.

## Le monde : « Les Veilleuses »
Cinq grands feux tiennent à distance la Blême, une brume froide qui vide ce qu'elle touche. Une nuit, celui de Chênebrume s'éteint.
| Région | Niveaux | On y trouve |
|---|---|---|
| **Forêt de Chênebrume** | 1 à 5 | loups, renards, cerfs, brigands, et Croc-Gris |
| **Marais de Tristelande** | 5 à 10 | noyés, goules-rainettes, vesses, feux follets noirs, et le Roi Vesse |
| **Cols de Givrelune** | 10 à 15 | loups des neiges, yétis, gardes déchus, la Vouivre, et celui qu'on cherche |

- **Les quêtes** racontent l'histoire et donnent le plus d'expérience : combattre, rapporter un objet, chercher un lieu, parler, rallumer un feu.
  Celles qui comptent portent une flamme dorée ; une flamme bleue veut dire « c'est fait, viens me voir ».
- **Un refuge par région** : personne n'y attaque. Un tableau y propose toujours un petit contrat.
- **Un marchand par refuge** (Perrine, Isaure, Barnabé) : il achète ce que tu ne portes pas, contre des pièces, et vend de quoi manger.
- **Des coffres** dans les recoins, et de rares cachettes qui changent de place. **Des chefs** qui annoncent leurs coups au sol : on en sort, ou on encaisse.
- Le **journal**, la **carte** et la boussole disent où aller ; rien ne t'oblige à suivre l'ordre.

## Se déplacer
- **Joystick gauche** : avancer, reculer (moins vite), **pas de côté** à droite et à gauche. Il ne tourne jamais le personnage.
- **Joystick droit** : la **caméra**. Elle est toujours dans le dos du personnage, donc il se tourne avec elle ; en haut et en bas, on lève ou on baisse le regard.
- Les deux ensemble : tourner autour d'un loup en le gardant devant soi, fuir en diagonale…
- **Un doigt qui glisse au-dessus des joysticks** permet de regarder où on veut, même derrière, sans se tourner, tant qu'il reste posé.
  Joystick gauche vers l'avant, on avance toujours vers l'avant du personnage. Doigt levé, la caméra revient dans le dos dès qu'on bouge.

## Le combat
- **C'est le joueur qui s'oriente.** Cibler un loup ne tourne ni le soldat ni la caméra. Mal orienté (plus de 70° d'écart), il ne tape pas,
  et le jeu dit « **Tu ne lui fais pas face** ».
- Un **bouton à droite**, au-dessus du joystick droit, passe d'une cible à l'autre.
- Personne n'est obligé de se battre : on peut **fuir**. Un loup sprinte 2 secondes puis s'essouffle : en courant droit devant, on le sème ; en reculant, non.
- À plus de 9 m pendant 2,5 s sans aucun coup, il perd la trace et rentre. Tant qu'il est entravé ou qu'il saigne, il suit : on peut donc le **kiter**.
- L'épée porte plus loin (2,6 m) que ses crocs (1,8 m) : ralenti par les bolas, on peut le frapper en reculant sans être mordu.
- On **touche un loup** : il devient la cible et le soldat se met en **position de combat**.
- **Trop loin**, il ne se passe rien. **À portée**, il attaque tout seul.
- Les bêtes attaquent si on s'approche. Ceux d'une même meute viennent s'aider.
- Un loup **bondit pendant qu'il mord** : reculer évite quelques morsures, pas toutes.
- Le soldat **ne traverse pas** un loup : s'il avance vers lui, il s'arrête au contact et continue de frapper.
- Un loup qui abandonne et rentre chez lui se soigne et **arrête de saigner**.

Les sorts du Soldat (ceux des autres classes sont dans l'écran « Talents » et dans la pause) :

| Sort | Effet | Recharge |
|---|---|---|
| **Tourbillon** | Canalisé 3 s, on peut bouger. Frappe tous les loups autour, toutes les 0,5 s | 10 s |
| **Bouclier** | Encaisse des dégâts à la place des PV, pendant 8 s | 18 s |
| **Charge** | Fonce sur la cible. Il faut être entre 6 et 20 m | 9 s |
| **Bolas** | Ralentit la cible (40 % de sa vitesse) pendant 6 s, jusqu'à 16 m. Pas besoin de lui faire face | 10 s |
| **Entaille** | Un coup d'épée, puis la cible saigne pendant 8 s | 6 s |

Un sort touché pendant la Charge part dès l'arrivée sur le loup.
Tous les chiffres sont dans `src/core/data.js` et `src/core/classes.js`.

## À l'écran
- Toucher un loup marche même si la caméra tourne : ce qui compte, c'est le loup qui était sous le doigt quand il s'est posé.
- Au corps à corps, la caméra monte un peu pour qu'on voie le loup par-dessus le soldat, **sauf si tu as réglé la hauteur toi-même** : alors elle n'y touche plus, même en plein combat. Troncs et feuilles s'effacent devant eux. Devant un monstre géant, elle recule. Pendant une conversation, elle se met de côté, puis revient exactement où tu l'avais laissée. Ta hauteur et ton zoom (un pour chaque sens du téléphone) restent d'une région à l'autre et d'un jour à l'autre.
- Le jeu baisse seul sa qualité si le téléphone peine, et ne la remonte qu'avec prudence. On peut la fixer dans le menu.

## Choix faits en attendant ton avis
- Si un loup te mord et que tu n'as pas de cible, il devient ta cible. Quand ta cible meurt, tu passes au loup suivant qui t'attaque.
- Les PV ne remontent pas seuls : hors combat, on s'arrête et on mange un repas (60 % de la vie en 8 s), trouvé sur les monstres ou acheté au refuge. À 0 PV, on se relève au refuge, sans rien perdre.
- Les monstres reviennent après un moment, jamais sous tes yeux.
- Rien ne presse : pas de compte à rebours, pas de récompense du jour, rien à acheter avec du vrai argent.

## Plus tard
La suite de l'histoire (deux Veilleuses veillent encore), le son, d'autres peuples et d'autres classes.
