#!/usr/bin/env bash
set -euo pipefail
# Usage: bash rebuild.sh UPSTREAM_DIR WABT_1.0.32_BIN WABT_1.0.41_BIN
[[ $# == 3 ]] || exit 2
up=$(realpath "$1")
first=$(realpath "$2")
second=$(realpath "$3")
cd "$(dirname "$0")"
unset PYTHONOPTIMIZE
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for tool in wasm2wat wat2wasm; do
  [[ $("$first/$tool" --version) == 1.0.32 ]]
  [[ $("$second/$tool" --version) == 1.0.41 ]]
done
PATH="$first:$PATH" python3 engine/mirror.py "$up/devilutionx.wasm" "$tmp/base.wasm"
PATH="$second:$PATH" python3 engine/presentation.py "$tmp/base.wasm" "$tmp/final.wasm"
cmp "$tmp/final.wasm" public/classic/devilutionx.wasm
mkdir -p "$tmp/engine" "$tmp/public/classic"
cp engine/adapt-browser.mjs "$tmp/engine/"
node "$tmp/engine/adapt-browser.mjs" "$up/devilutionx.js"
cmp "$tmp/public/classic/devilutionx.js" public/classic/devilutionx.js
echo 'Both patched files match the included runtime.'
