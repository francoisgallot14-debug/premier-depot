#!/usr/bin/env bash
# Installe et télécharge de quoi fabriquer (et essayer) l'application, sur Ubuntu 24.04 ou plus récent. Voir docs/ANDROID.md
#   android/outils.sh <dossier>            de quoi fabriquer
#   android/outils.sh <dossier> essais     et de quoi essayer (600 Mo)
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
mkdir -p "${1:?un dossier hors du dépôt}"; dossier=$(cd "$1" && pwd)
MIROIR=https://maven-central.storage-download.googleapis.com/maven2/org/robolectric
for outil in aapt apksigner zipalign dalvik-exchange dexdump; do
  command -v $outil > /dev/null || { apt-get update -qq; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends aapt apksigner zipalign dalvik-exchange dexdump; break; }
done
# prend <fichier> <adresse> <empreinte sha256>
prend() { echo "$3  $1" | sha256sum -c --status 2> /dev/null || { curl -fsSL --retry 3 -o "$1" "$2"; echo "$3  $1" | sha256sum -c -; }; }
# Android 13, rangé comme aapt sait le lire (depuis Android 14, non) ; tout ce qu'on utilise y est
prend "$dossier/android.jar" $MIROIR/android-all/13-robolectric-9030017/android-all-13-robolectric-9030017.jar 6e67dca81d30295e31ee6a28cfb601b6b66aaeaee51a92386ed099a64cea5996
[ "${2:-}" = essais ] || exit 0
mkdir -p "$dossier/systemes"
while read -r v empreinte; do prend "$dossier/systemes/android-all-instrumented-$v.jar" "$MIROIR/android-all-instrumented/$v/android-all-instrumented-$v.jar" "$empreinte" & done <<F
8.0.0_r4-robolectric-r1-i7 712196356bf61fbcb186f41135c33e6d3416be31543d7be120a33bc898cc1208
11-robolectric-6757853-i7 7f4accae465a47e75e7591877b98e71fb982a908cffc4ba4b3ca0319cb6a0a10
15-robolectric-12650502-i7 33c2d7cc4186d4605269d5d411fa1818972c5b30a9f70bfbbd3d430b076af52f
F
wait
mvn -q -B -s "$ici/essais/reglages.xml" -f "$ici/essais/pom.xml" org.apache.maven.plugins:maven-dependency-plugin:3.8.1:build-classpath -Dmdep.outputFile="$dossier/essais.txt"
