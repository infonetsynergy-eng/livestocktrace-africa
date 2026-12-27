#!/bin/sh
# Tests the app's real records, queue and screens on a computer, against a local copy of the service.
# BACKEND: a copy of the backend folder after npm install. DATABASE_URL: a local PostgreSQL. LIBS: sqlite-jdbc, slf4j-api and android-json (com.vaadin.external.google) jars. ANDROID_JAR as in build.sh.
set -eu
here=$(cd "$(dirname "$0")" && pwd); app=$(dirname "$here"); out=$app/build/test; j=africa/livestocktrace/farm
"$app/build.sh" assets; rm -rf "$out"; mkdir -p "$out/classes" "$out/data"
javac -nowarn -Xlint:none -d "$out/classes" -cp "$LIBS:$ANDROID_JAR" $(find "$here/phone" -name '*.java') "$app/java/$j/Core.java" "$app/java/$j/Vault.java" "$app/java/$j/PhoneVault.java" "$app/java/$j/Answers.java"
(cd "$BACKEND" && sh tools/reset.sh && exec node "$here/service.ts" 8801) > "$out/service.log" 2>&1 & a=$!
java -cp "$out/classes:$LIBS:$ANDROID_JAR" africa.livestocktrace.farm.Computer "$out/data" "$app/build/assets" http://127.0.0.1:8801 8802 > "$out/phone.log" 2>&1 & b=$!
trap 'kill $a $b 2>/dev/null || true' EXIT
for i in $(seq 60); do grep -q ready "$out/service.log" && grep -q ready "$out/phone.log" && break; sleep 0.5; done
node "$here/screens.test.mjs" "$out"
