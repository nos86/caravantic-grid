#!/bin/sh
# All the off-device tests. Only node (with npm) and python3 are needed.
# Usage: ./test.sh [simulated days for the Core / Python model comparison, default 20]
set -e
cd "$(dirname "$0")"
./build.sh config.example.js
python3 test/stress.py 8   # only that it runs: the figures in docs/ need 400 and 500 days
for f in shelly.js min.js; do node test/sync.js "dist/caravantic-dry-run.$f"; done
for f in shelly.js min.js; do node test/simulated-shelly.js "dist/caravantic-dry-run.$f" test/data/consumption.csv; done
T=$(mktemp); trap 'rm -f "$T"' EXIT
python3 test/record_reference.py test/reference_model.py "$T" 0 "${1:-20}"
node test/compare.js src/core.js "$T" & CORE=$!
node test/compare.js dist/caravantic-dry-run.min.js "$T"
wait "$CORE"
