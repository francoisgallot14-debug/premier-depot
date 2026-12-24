# Petit Soldat — document de conception

> Nom provisoire. Le jeu évolue au fil de nos discussions.

## L'idée
Un petit soldat contrôlé à la 3e personne, avec une épée et un bouclier, dans une forêt où vivent des loups.
Jouable au téléphone : un joystick pour se déplacer, une barre de 4 sorts en bas de l'écran.
Style dessin animé, en 3D fluide. Hors ligne. Aucune pub, aucun achat.

## Le combat
- On **touche un loup** : il devient la cible et le soldat se met en **position de combat**.
- **Trop loin**, il ne se passe rien. **À portée**, il attaque tout seul.
- Les loups attaquent si on s'approche. Ceux d'une même meute viennent s'aider.
- Un loup **bondit pendant qu'il mord** : reculer tout droit évite quelques morsures, pas toutes. S'enfuir en courant marche toujours.
- Le soldat **ne traverse pas** un loup : joystick tenu vers lui, il s'arrête au contact et continue de frapper.
- Un loup qui abandonne et rentre chez lui se soigne et **arrête de saigner**.

| Sort | Effet | Recharge |
|---|---|---|
| **Tourbillon** | Canalisé 3 s, on peut bouger. Frappe tous les loups autour, toutes les 0,5 s | 10 s |
| **Bouclier** | Encaisse 70 dégâts à la place des PV, pendant 8 s | 18 s |
| **Charge** | Fonce sur la cible. Il faut être entre 6 et 20 m | 9 s |
| **Entaille** | Un coup d'épée, puis la cible saigne : 5 dégâts par seconde pendant 8 s | 6 s |

Un sort touché pendant la Charge part dès l'arrivée sur le loup.
Tous les chiffres sont dans `src/core/data.js`.

## À l'écran
- Toucher un loup marche même si la caméra tourne : ce qui compte, c'est le loup qui était sous le doigt quand il s'est posé.
- La caméra se décale un peu pour que le soldat ne cache pas le loup qu'il attaque. Troncs et feuilles s'effacent devant eux.
- Le jeu baisse seul sa qualité si le téléphone peine, et ne la remonte qu'avec prudence. On peut la fixer dans le menu.

## Choix faits en attendant ton avis
- Si un loup te mord et que tu n'as pas de cible, il devient ta cible. Quand ta cible meurt, tu passes au loup suivant qui t'attaque.
- Les PV remontent hors combat. À 0 PV, on se relève dans la clairière de départ.
- Les loups réapparaissent après un moment, loin de toi.

## Plus tard
XP, niveaux, équipement, quêtes, autres zones, son.
