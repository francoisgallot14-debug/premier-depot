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

| Sort | Effet | Recharge |
|---|---|---|
| **Tourbillon** | Canalisé 3 s, on peut bouger. Frappe tous les loups autour, toutes les 0,5 s | 10 s |
| **Bouclier** | Encaisse 70 dégâts à la place des PV, pendant 8 s | 18 s |
| **Charge** | Fonce sur la cible. Il faut être entre 6 et 20 m | 9 s |
| **Entaille** | Un coup d'épée, puis la cible saigne : 5 dégâts par seconde pendant 8 s | 6 s |

Tous les chiffres sont dans `src/core/data.js`.

## Choix faits en attendant ton avis
- Si un loup te mord et que tu n'as pas de cible, il devient ta cible. Quand ta cible meurt, tu passes au loup suivant qui t'attaque.
- Les PV remontent hors combat. À 0 PV, on se relève dans la clairière de départ.
- Les loups réapparaissent après un moment, loin de toi.

## Plus tard
XP, niveaux, équipement, quêtes, autres zones, son.
