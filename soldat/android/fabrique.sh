#!/usr/bin/env bash
# Fabrique l'application Android à partir de la page du jeu (dist/petit-soldat.html). Mode d'emploi et pourquoi : docs/ANDROID.md
#   ANDROID_JAR=…/android.jar CLE=…/petit-soldat.p12 CLE_PASSE=…/fichier-du-mot-de-passe  android/fabrique.sh sortie.apk
set -euo pipefail
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
ici=$(cd "$(dirname "$0")" && pwd)
: "${ANDROID_JAR:?le système Android 15 (voir docs/ANDROID.md)}" "${CLE:?la clé de signature, jamais dans le dépôt}" "${CLE_PASSE:?le fichier qui contient son mot de passe}"
sortie=$(realpath -m "${1:?où poser le fichier .apk}")
page="$ici/../dist/petit-soldat.html"
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
mkdir -p "$t/assets" "$t/gen" "$t/classes"
cp "$page" "$t/assets/petit-soldat.html"

# le numéro monte tout seul avec la date : Android refuse d'installer une version plus ancienne par-dessus une plus récente
numero=$(date -u +%y%m%d%H) version=$(date -u +%Y.%m.%d)
aapt package -f -m --min-sdk-version 26 --target-sdk-version 35 --version-code "$numero" --version-name "$version" \
  -M "$ici/AndroidManifest.xml" -S "$ici/res" -A "$t/assets" -I "$ANDROID_JAR" -J "$t/gen" -F "$t/brut.apk"
javac --release 8 -nowarn -Xlint:-options -encoding UTF-8 -cp "$ANDROID_JAR" -d "$t/classes" $(find "$ici/java" "$t/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$t/classes.dex" "$t/classes"
(cd "$t" && aapt add brut.apk classes.dex > /dev/null)
zipalign -f -p 4 "$t/brut.apk" "$t/aligne.apk"
apksigner sign --ks "$CLE" --ks-type PKCS12 --ks-pass "file:$CLE_PASSE" --min-sdk-version 26 --out "$sortie" "$t/aligne.apk"
rm -f "$sortie.idsig"
apksigner verify --min-sdk-version 26 "$sortie"
echo "$sortie  version $version ($numero)  $(stat -c %s "$sortie") octets"
