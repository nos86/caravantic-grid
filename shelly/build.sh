#!/bin/sh
# Joins Core, configuration and dry run into dist/. Stops if it finds a relay command.
# Usage: ./build.sh [configuration file]   (default: config.js)
set -e
cd "$(dirname "$0")"
CFG="${1:-config.js}"
[ -f "$CFG" ] || { echo "$CFG not found: copy config.example.js to config.js and adapt it." >&2; exit 1; }
mkdir -p dist
OUT=dist/caravantic-dry-run.shelly.js
MIN=dist/caravantic-dry-run.min.js
{ [ -z "$VERSION" ] || echo "// Caravantic Grid, dry run, version $VERSION"; cat src/core.js "$CFG" src/dry-run.js; } > "$OUT"
# Version to upload: same code, minified. Global names stay: the tests and Script.Eval read them.
../release/terser.sh "$OUT" --ecma 5 -c passes=2 -m --format "preamble='// Caravantic Grid, dry run, version ${VERSION:-dev}'" -o "$MIN"
if grep -niE 'Switch\.|/relay|Cover\.|Light\.|Schedule\.|Webhook\.|KVS\.|Reboot|SetConfig' "$OUT" "$MIN"; then
  echo "FORBIDDEN COMMAND FOUND" >&2; rm "$OUT" "$MIN"; exit 1
fi
wc -c "$OUT" "$MIN"
