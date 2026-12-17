#!/usr/bin/env bash
# Compile the frida 17 agent (needs `import Java from "frida-java-bridge"` bundled).
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
COMPILE_DIR="${FRIDA_COMPILE_DIR:-/tmp/opencode/frida-compile}"
OUT="$DIR/agent.bundle.js"
cp "$DIR/agent.js" "$COMPILE_DIR/_agent.js"
( cd "$COMPILE_DIR" && ./node_modules/.bin/frida-compile \
    "_agent.js" -o "$OUT" )
echo "compiled -> $OUT ($(wc -c < "$OUT") bytes)"
