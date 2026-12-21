#!/usr/bin/env bash
# Reconstructed convenience wrapper. Compare both binary passes without requiring missing upstream glue.
set -euo pipefail
[[ $# == 2 ]] || { echo "Usage: bash rebuild-wasm.sh WABT_1.0.32_BIN WABT_1.0.41_BIN" >&2; exit 2; }
first=$(realpath "$1")
second=$(realpath "$2")
cd "$(dirname "$0")"
unset PYTHONOPTIMIZE
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for tool in wasm2wat wat2wasm; do
 [[ $("$first/$tool" --version) == 1.0.32 ]]
 [[ $("$second/$tool" --version) == 1.0.41 ]]
done
PATH="$first:$PATH" python3 engine/mirror.py upstream/devilutionx.wasm "$tmp/base.wasm"
PATH="$second:$PATH" python3 engine/presentation.py "$tmp/base.wasm" "$tmp/final.wasm"
cmp "$tmp/final.wasm" public/classic/devilutionx.wasm
sha256sum "$tmp/base.wasm" "$tmp/final.wasm"
echo "WASM reproduces the distributed binary."
