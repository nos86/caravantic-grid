#!/bin/sh
# The minifier, with its version pinned in one place.
exec npx --yes terser@5.51.4 "$@"
