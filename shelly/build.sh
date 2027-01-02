#!/bin/sh
# Joins Core and dry run into dist/. Stops if it finds a relay command.
# Usage: ./build.sh   (VERSION=0.1.0 ./build.sh writes that version into the script; otherwise it is "dev")
set -e
cd "$(dirname "$0")"
VERSION="${VERSION:-dev}"
mkdir -p dist
OUT=dist/caravantic-dry-run.shelly.js
MIN=dist/caravantic-dry-run.min.js
cat src/core.js src/dry-run.js | sed "s/^var VERSION = \"dev\";/var VERSION = \"$VERSION\";/" > "$OUT"
grep -qF "var VERSION = \"$VERSION\";" "$OUT" || { echo "version not written" >&2; exit 1; }
# Version to upload: same code, minified. Global names stay: the tests and Script.Eval read them.
../release/terser.sh "$OUT" --ecma 5 -c passes=2 -m --format "preamble='// Caravantic Grid, dry run, version $VERSION'" -o "$MIN"
if grep -niE 'Switch\.|/relay|Cover\.|Light\.|Schedule\.|Webhook\.|KVS\.Delete|Reboot|SetConfig' "$OUT" "$MIN"; then
  echo "FORBIDDEN COMMAND FOUND" >&2; rm "$OUT" "$MIN"; exit 1
fi
# Seen on a 2PM, firmware 2.2.1: in try{...}catch(e){...}"number"==typeof x&&(...) the Shelly silently skips what follows
# the catch. The minifier writes it that way, and node runs it, so only this check finds it.
if grep -noE 'catch(\([^)]*\))?\{[^{}]*\}[^;}]{1,20}' "$MIN"; then
  echo "CODE AFTER A CATCH: THE SHELLY WOULD SKIP IT" >&2; rm "$OUT" "$MIN"; exit 1
fi
wc -c "$OUT" "$MIN"
