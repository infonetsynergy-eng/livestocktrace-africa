#!/bin/sh
# Builds the installable file. Needs a JDK, and the Android tools aapt2, zipalign and apksigner on the PATH.
# ANDROID_JAR: the platform classes for API 35. ANDROID_RES: the platform resources, if an older aapt2 cannot read those in ANDROID_JAR. D8_JAR: Google's r8.jar. KEYSTORE and KEYSTORE_PASS_FILE: the signing key, which is never kept here.
set -eu
here=$(cd "$(dirname "$0")" && pwd); site=$(dirname "$here"); out=${OUT:-$here/build}
: "${ANDROID_JAR:?}" "${D8_JAR:?}"
java_home=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
rm -rf "$out"; mkdir -p "$out/assets/lib" "$out/gen" "$out/classes" "$out/dex"

# The screens: this app's own files, plus what it shares with the website.
cp "$here"/web/* "$out/assets/"; mkdir "$out/assets/fonts"; cp "$site"/fonts/source-sans-3-* "$site/fonts/OFL.txt" "$out/assets/fonts/"; cp "$site/work/forms.js" "$site/work/codes.js" "$out/assets/"; cp "$site"/lib/*.js "$out/assets/lib/"
sed "s#'\.\./lib/#'lib/#g" "$site/work/scan.js" > "$out/assets/scan.js"
# Light colours only: easier to read in sunlight, and older phones do not know light-dark().
for f in style.css work/work.css; do sed -E 's/light-dark\(([^,()]*),[^()]*\)/\1/g; s/color-scheme:light dark/color-scheme:light/' "$site/$f" > "$out/assets/$(basename $f)"; done
[ "${1:-}" = assets ] && exit 0

aapt2 compile --dir "$here/res" -o "$out/res.zip"
aapt2 link -I "${ANDROID_RES:-$ANDROID_JAR}" --manifest "$here/AndroidManifest.xml" --java "$out/gen" -A "$out/assets" -o "$out/base.apk" "$out/res.zip"
javac -nowarn -Xlint:-options -encoding UTF-8 --release 8 -classpath "$ANDROID_JAR" -d "$out/classes" $(find "$here/java" "$out/gen" -name '*.java')
java -cp "$D8_JAR" com.android.tools.r8.D8 --release --min-api 26 --lib "$ANDROID_JAR" --lib "$java_home" --output "$out/dex" $(find "$out/classes" -name '*.class')
(cd "$out/dex" && zip -q -X "$out/base.apk" classes.dex)
zipalign -f -p 4 "$out/base.apk" "$out/aligned.apk"
[ -n "${KEYSTORE:-}" ] || { echo "Not signed: set KEYSTORE and KEYSTORE_PASS_FILE"; exit 0; }
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYSTORE_PASS_FILE" --min-sdk-version 26 --out "$out/livestocktrace-farm.apk" "$out/aligned.apk"
apksigner verify --min-sdk-version 26 --print-certs "$out/livestocktrace-farm.apk"
