# Petit Soldat — document de conception

> Nom provisoire. Le jeu évolue au fil de nos discussions.

## L'idée
Un petit soldat contrôlé à la 3e personne, avec une épée et un bouclier, dans une forêt où vivent des loups.
Jouable au téléphone : un joystick pour se déplacer, une barre de 5 sorts en bas de l'écran.
Style dessin animé, en 3D fluide. Hors ligne. Aucune pub, aucun achat.

## Se déplacer
- **Joystick** : en haut il avance, en bas il recule (moins vite), à gauche et à droite il **tourne**. En diagonale, les deux.
- La **caméra est toujours dans le dos** du personnage : quand il tourne, elle tourne avec lui.
- **Un doigt qui glisse** permet de regarder où on veut, même derrière, tant qu'il reste posé. Joystick vers l'avant, on avance toujours
  vers l'avant du personnage. Doigt levé, la caméra revient dans le dos dès qu'on bouge.

## Le combat
- **C'est le joueur qui s'oriente.** Cibler un loup ne tourne ni le soldat ni la caméra. Mal orienté (plus de 70° d'écart), il ne tape pas,
  et le jeu dit « **Tu ne lui fais pas face** ».
- Un **bouton à droite** passe d'une cible à l'autre.
- Personne n'est obligé de se battre : on peut ralentir sa cible et **fuir**.
- On **touche un loup** : il devient la cible et le soldat se met en **position de combat**.
- **Trop loin**, il ne se passe rien. **À portée**, il attaque tout seul.
- Les loups attaquent si on s'approche. Ceux d'une même meute viennent s'aider.
- Un loup **bondit pendant qu'il mord** : reculer évite quelques morsures, pas toutes.
- Le soldat **ne traverse pas** un loup : s'il avance vers lui, il s'arrête au contact et continue de frapper.
- Un loup qui abandonne et rentre chez lui se soigne et **arrête de saigner**.

| Sort | Effet | Recharge |
|---|---|---|
| **Tourbillon** | Canalisé 3 s, on peut bouger. Frappe tous les loups autour, toutes les 0,5 s | 10 s |
| **Bouclier** | Encaisse 70 dégâts à la place des PV, pendant 8 s | 18 s |
| **Charge** | Fonce sur la cible. Il faut être entre 6 et 20 m | 9 s |
| **Bolas** | Ralentit la cible (40 % de sa vitesse) pendant 6 s, jusqu'à 16 m. Pas besoin de lui faire face | 10 s |
| **Entaille** | Un coup d'épée, puis la cible saigne : 5 dégâts par seconde pendant 8 s | 6 s |

Un sort touché pendant la Charge part dès l'arrivée sur le loup.
Tous les chiffres sont dans `src/core/data.js`.

## À l'écran
- Toucher un loup marche même si la caméra tourne : ce qui compte, c'est le loup qui était sous le doigt quand il s'est posé.
- Au corps à corps, la caméra monte un peu pour qu'on voie le loup par-dessus le soldat. Troncs et feuilles s'effacent devant eux.
- Le jeu baisse seul sa qualité si le téléphone peine, et ne la remonte qu'avec prudence. On peut la fixer dans le menu.

## Choix faits en attendant ton avis
- Si un loup te mord et que tu n'as pas de cible, il devient ta cible. Quand ta cible meurt, tu passes au loup suivant qui t'attaque.
- Les PV remontent hors combat. À 0 PV, on se relève dans la clairière de départ.
- Les loups réapparaissent après un moment, loin de toi.

## Plus tard
XP, niveaux, équipement, quêtes, autres zones, son.
