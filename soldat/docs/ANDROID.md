# L'application Android

Le jeu entier dans un fichier `.apk` d'environ 3 Mo, à installer soi-même : hors ligne, plein écran, aucune permission. Le jeu reste une page web (`dist/petit-soldat.html`) ; l'application n'est qu'un cadre autour (`android/`, deux classes Java).

## Ce que fait le cadre
- **`Principale.java`** montre la page rangée dans l'application (`file:///android_asset/petit-soldat.html`). Rien d'autre ne s'ouvre dedans, et sans la permission `INTERNET` Android lui refuse le réseau.
- **`Coffre.java`** est ce que la page voit sous le nom `window.Appli` : garder une partie, copier, coller. `src/appli.js` le branche ; dans un navigateur il n'y a pas d'`Appli`, et le jeu garde ses parties comme avant.
- **Bouton retour** : l'application demande au jeu (`window.__retourAppli`). S'il n'a rien à fermer, elle passe derrière.
- **Écran éteint, autre application devant** : la page l'apprend, se met en pause et garde la partie. Si Android ferme la page faute de mémoire, l'application la rouvre sur l'écran-titre.
- **Clavier** : le cadre se resserre au-dessus.
- **Rotation** : elle suit le réglage du téléphone. Le bouton « Plein écran » de la pause disparaît, il ne servirait à rien.

Les parties de l'application et celles de la page en ligne sont séparées : on passe de l'une à l'autre avec « Copier ma partie » et « Coller une partie ».

## La fabriquer
```
android/outils.sh /un/dossier essais          # une fois : outils d'Ubuntu et bibliothèques Android (hors du dépôt)
node scripts/build.mjs                        # la page du jeu
ANDROID_JAR=/un/dossier/android.jar CLE=…/petit-soldat.p12 CLE_PASSE=…/passe.txt android/fabrique.sh petit-soldat.apk
android/essaie.sh /un/dossier petit-soldat.apk
```
Les outils de Google (SDK, Gradle Android) ne sont pas nécessaires. Le code reste donc en Java 8 sans lambda (`dx`), et les ressources se compilent contre Android 13 (`aapt`). Le bouton retour passe par `onBackPressed` : Android l'abandonne peu à peu (`enableOnBackInvokedCallback` à `false` dans le manifeste le garde), il faudra un jour prendre l'autre façon.

L'icône vient des dessins du jeu : `node android/icone.mjs`.

## La clé de signature
Android n'accepte une mise à jour que signée avec **la même clé**. Elle n'est **jamais dans ce dépôt**, qui est public. Empreinte SHA-256 du certificat :
`ba59ab5cd4453569ccc49abe3923c9e239d011d78cfc0071f9ee57114e7b6777`

Clé perdue : copier sa partie, désinstaller, installer la nouvelle application, coller sa partie.

## Installer hors du Play Store (au 31 décembre 2026)
La vérification des développeurs voulue par Google s'applique au Brésil, en Indonésie, à Singapour et en Thaïlande ; elle doit s'étendre au reste du monde en 2027 (https://developer.android.com/developer-verification). Ensuite, il faudra soit un compte gratuit de distribution limitée (50 appareils), soit le réglage avancé du téléphone.
