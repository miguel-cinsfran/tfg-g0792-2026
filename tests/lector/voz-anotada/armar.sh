#!/usr/bin/env bash
# Arma voz-anotada.apk sin Gradle, con las herramientas del SDK de Linux.
# Uso: app/tests/lector/voz-anotada/armar.sh [salida.apk]
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-$HOME/android-sdk}"
BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"
JAR="$(ls -d "$SDK"/platforms/android-* | sort -V | tail -1)/android.jar"
JDK="${JAVA_HOME:-$(dirname "$(dirname "$(ls "$HOME"/.local/share/jdk/*/bin/javac /usr/lib/jvm/*/bin/javac 2>/dev/null | head -1)")")}"
SALIDA="${1:-$AQUI/voz-anotada.apk}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

"$BT/aapt2" compile --dir "$AQUI/res" -o "$TMP/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest "$AQUI/AndroidManifest.xml" \
    --min-sdk-version 26 --target-sdk-version 34 -o "$TMP/base.apk" "$TMP/res.zip"
mkdir -p "$TMP/clases" "$TMP/dex"
"$JDK/bin/javac" --release 11 -nowarn -classpath "$JAR" -d "$TMP/clases" \
    $(find "$AQUI/src" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 26 --output "$TMP/dex" $(find "$TMP/clases" -name '*.class')
(cd "$TMP/dex" && zip -q "$TMP/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$TMP/base.apk" "$TMP/alineado.apk"
"$BT/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android \
    --out "$SALIDA" "$TMP/alineado.apk"
echo "$SALIDA"
