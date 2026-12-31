#!/usr/bin/env bash
# Fait tourner le code de l'application sur Android 8, 11 et 15, sans téléphone.
#   android/essaie.sh <dossier de outils.sh> <application.apk>
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd) dossier=$(cd "${1:?le dossier rempli par outils.sh}" && pwd) apk=$(realpath "${2:?le fichier .apk}")
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
mkdir -p "$t/gen" "$t/classes/com/android/tools" "$t/assets"
unzip -q "$apk" 'assets/*' -d "$t"
sed 's#<uses-feature#<uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35" /><uses-feature#' "$ici/AndroidManifest.xml" > "$t/AndroidManifest.xml"
aapt package -f -m --min-sdk-version 26 -M "$ici/AndroidManifest.xml" -S "$ici/res" -I "$dossier/android.jar" -J "$t/gen"
cp=$(cat "$dossier/essais.txt"):$dossier/android.jar
javac --release 21 -proc:none -nowarn -Xlint:-options -encoding UTF-8 -cp "$cp" -d "$t/classes" $(find "$ici/java" "$ici/essais/java" "$t/gen" -name '*.java') 2>&1 | grep -v '^Note' || true
printf 'android_merged_manifest=%s\nandroid_resource_apk=%s\nandroid_merged_assets=%s\nandroid_custom_package=jeu.petitsoldat\n' "$t/AndroidManifest.xml" "$apk" "$t/assets" > "$t/classes/com/android/tools/test_config.properties"
java -Drobolectric.offline=true -Drobolectric.dependency.dir="$dossier/systemes" -cp "$t/classes:$cp" org.junit.runner.JUnitCore jeu.petitsoldat.ApplicationTest
