# Petit Soldat — document de conception

> Nom provisoire. Le jeu évolue au fil de nos discussions.

## L'idée
Un petit soldat contrôlé à la 3e personne, avec une épée et un bouclier, dans une forêt où vivent des loups.
Jouable au téléphone : deux joysticks (se déplacer, regarder), une barre de 5 sorts en bas de l'écran.
Style dessin animé, en 3D fluide. Hors ligne. Aucune pub, aucun achat.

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
- Au corps à corps, la caméra monte un peu pour qu'on voie le loup par-dessus le soldat, **sauf si tu as réglé la hauteur toi-même** : alors elle n'y touche plus, même en plein combat. Troncs et feuilles s'effacent devant eux.
- Le jeu baisse seul sa qualité si le téléphone peine, et ne la remonte qu'avec prudence. On peut la fixer dans le menu.

## Choix faits en attendant ton avis
- Si un loup te mord et que tu n'as pas de cible, il devient ta cible. Quand ta cible meurt, tu passes au loup suivant qui t'attaque.
- Les PV remontent hors combat. À 0 PV, on se relève dans la clairière de départ.
- Les loups réapparaissent après un moment, loin de toi.

## Plus tard
XP, niveaux, équipement, quêtes, autres zones, son.
