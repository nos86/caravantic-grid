#!/bin/sh
# Joins Core, configuration and dry run into dist/. Stops if it finds a relay command.
# Usage: ./build.sh [configuration file]   (default: config.js)
set -e
cd "$(dirname "$0")"
CFG="${1:-config.js}"
[ -f "$CFG" ] || { echo "$CFG not found: copy config.example.js to config.js and adapt it." >&2; exit 1; }
mkdir -p dist
OUT=dist/caravantic-dry-run.shelly.js
cat src/core.js "$CFG" src/dry-run.js > "$OUT"
if grep -niE 'Switch\.|/relay|Cover\.|Light\.|Schedule\.|Webhook\.|KVS\.|Reboot|SetConfig' "$OUT"; then
  echo "FORBIDDEN COMMAND FOUND" >&2; rm "$OUT"; exit 1
fi
# version to upload: same code without comments and indentation
sed -E 's@(^|[[:space:]]+)//.*$@@; s@^[[:space:]]+@@; /^$/d' "$OUT" > dist/caravantic-dry-run.min.js
wc -c "$OUT" dist/caravantic-dry-run.min.js
