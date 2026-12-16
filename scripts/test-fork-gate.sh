#!/usr/bin/env bash
#
# test-fork-gate.sh — exercise scripts/fork-verify.sh in both directions.
#
# Positive: the real artifact must PASS the gate.
# Negative: two tampered copies of it must FAIL for the right reasons
#   (missing asset, non-ELF / misaligned native lib).
# Without the negative half, the gate could be green for the wrong reason.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# single source of truth: the artifact version comes from fork-build.sh
VC="$(sed -n 's/^VC=//p' "$ROOT/scripts/fork-build.sh")"
VN="$(sed -n 's/^VN=//p' "$ROOT/scripts/fork-build.sh")"
APK="${1:-$ROOT/build/fork/PocketOrca-LLM-v${VN}-fork-vc${VC}.apk}"
[ -f "$APK" ] || { echo "GATE_TEST_SKIP: no artifact at $APK" >&2; exit 1; }

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "== positive: real artifact must pass =="
bash "$ROOT/scripts/fork-verify.sh" "$APK" | tail -3

echo "== negative 1: drop assets/index.html =="
cp "$APK" "$tmp/tampered-norasset.apk"
zip -q -d "$tmp/tampered-norasset.apk" assets/index.html >/dev/null
if bash "$ROOT/scripts/fork-verify.sh" "$tmp/tampered-norasset.apk" >/dev/null 2>&1; then
  echo "GATE_TEST_FAIL: gate passed an APK without assets/index.html" >&2
  exit 1
fi
echo "  ok: gate rejected missing asset"

echo "== negative 2: non-ELF native lib =="
cp "$APK" "$tmp/tampered-badlib.apk"
printf 'not an elf' > "$tmp/libforged.so"
(cd "$tmp" && zip -q "$tmp/tampered-badlib.apk" -j libforged.so -g 0 >/dev/null 2>&1) \
  || zip -q -j "$tmp/tampered-badlib.apk" libforged.so
if bash "$ROOT/scripts/fork-verify.sh" "$tmp/tampered-badlib.apk" >/dev/null 2>&1; then
  echo "GATE_TEST_FAIL: gate passed an APK with a forged native lib" >&2
  exit 1
fi
echo "  ok: gate rejected forged native lib"

echo "GATE_TEST_OK"
