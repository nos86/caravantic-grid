#!/bin/sh
# Builds the files of a release into release/dist/. Nothing here is committed.
# Usage: ./build.sh [version]   (default: dev)
set -e
cd "$(dirname "$0")"
VERSION="${1:-dev}"; export VERSION
rm -rf dist; mkdir dist

../shelly/build.sh
cp ../shelly/dist/caravantic-dry-run.shelly.js ../shelly/dist/caravantic-dry-run.min.js dist/

# The name must stay the one in hacs.json. The map contains the readable source: the browser shows it when debugging.
sed "s/^const VERSION = 'dev';/const VERSION = '$VERSION';/" ../integrations/home-assistant/card/grid-battery-card.js > dist/source.js
grep -qF "const VERSION = '$VERSION';" dist/source.js || { echo "version not written" >&2; exit 1; }
(cd dist && ../terser.sh source.js -c passes=2 -m \
  --format "preamble='/* Caravantic Grid card, version $VERSION */'" \
  --source-map "includeSources,url='grid-battery-card.js.map'" -o grid-battery-card.js)
rm dist/source.js
wc -c dist/*
