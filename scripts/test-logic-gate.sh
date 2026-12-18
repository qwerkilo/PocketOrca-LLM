#!/usr/bin/env bash
#
# test-logic-gate.sh — positive/negative self-test of the PC-JVM logic gate
# (tools/logic/LogicGate.java), mirroring the test-fork-gate.sh convention.
#
# Positive: the shipped gate must PASS (exit 0, LOGIC_GATE_RESULT "N passed, 0 failed").
# Negative: a tampered copy of LogicGate.java (a throwing run() entry injected)
#   must FAIL (exit non-zero). The tamper lives in a throwaway tree and never
#   touches tracked files; the tampered class shadows the real one on the run
#   classpath, so only the tampered source is recompiled.
# Without the negative half, the gate could be green for the wrong reason.
#
# Usage: bash scripts/test-logic-gate.sh
# Env:
#   POCKETORCA_TOOLCHAIN   toolchain cache dir (default /root/.pocketorca-fork/toolchain)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TC="${POCKETORCA_TOOLCHAIN:-/root/.pocketorca-fork/toolchain}"
CP="$TC/android.jar:$TC/jsoup-1.17.2.jar:$TC/sherpa-onnx-1.12.15-classes.jar:$TC/kotlin-stdlib-1.9.24.jar:$TC/shizuku-api-13.1.0.jar:$TC/shizuku-provider-13.1.5.jar:$TC/shizuku-aidl-13.1.5.jar"

T="$(mktemp -d /tmp/opencode/logic-gate-selftest-XXXXXX)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/classes" "$T/tampered/classes"

# ============================================================================
# positive: shipped gate must PASS
# ============================================================================
echo "== positive: shipped LogicGate must pass =="
SRC="$(find "$ROOT/app/src/main/java" -name '*.java' | sort)"
NANO="$(find "$TC/nanohttpd-src" -name '*.java' | sort)"
[ -n "$SRC" ] || { echo "GATE_TEST_FAIL: no java sources under app/src/main/java" >&2; exit 1; }
[ -n "$NANO" ] || { echo "GATE_TEST_FAIL: nanohttpd sources missing in $TC/nanohttpd-src" >&2; exit 1; }
javac --release 11 -encoding UTF-8 -cp "$CP" -d "$T/classes" $SRC $NANO "$ROOT/tools/logic/LogicGate.java" \
  || { echo "GATE_TEST_FAIL: logic javac (positive)" >&2; exit 1; }
[ -f "$T/classes/com/dawoer/npullm/LogicGate.class" ] || { echo "GATE_TEST_FAIL: LogicGate.class missing" >&2; exit 1; }

pos_out=""; pos_rc=0
pos_out="$( (cd "$ROOT" && java -cp "$T/classes:$ROOT/test-libs/org-json.jar:$TC/jsoup-1.17.2.jar:$TC/android.jar" \
  com.dawoer.npullm.LogicGate) 2>&1 )" || pos_rc=$?
echo "$pos_out" | grep 'LOGIC_GATE_RESULT' | sed 's/^/  /'
if [ "$pos_rc" -ne 0 ]; then
  echo "GATE_TEST_FAIL: shipped gate exited $pos_rc (expected 0)" >&2
  exit 1
fi
echo "$pos_out" | grep -Eq 'LOGIC_GATE_RESULT: [0-9]+ passed, 0 failed' \
  || { echo "GATE_TEST_FAIL: shipped gate not all-pass (expected 0 failed)" >&2; exit 1; }
echo "  ok: shipped gate PASS"

# ============================================================================
# negative: tampered LogicGate (a throwing run() entry) must FAIL
# ============================================================================
echo "== negative: tampered LogicGate must fail =="
cp "$ROOT/tools/logic/LogicGate.java" "$T/tampered/LogicGate.java"
grep -q 'tamperedSelfTest' "$T/tampered/LogicGate.java" \
  && { echo "GATE_TEST_FAIL: tamper copy already has marker" >&2; exit 1; }
python3 - "$T/tampered/LogicGate.java" <<'PY' || { echo "GATE_TEST_FAIL: tamper did not apply" >&2; exit 1; }
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
anchor = '        System.out.println("\\nLOGIC_GATE_RESULT: " + LlamaLogicTest.pass + " passed, "'
if anchor not in s:
    raise SystemExit("LOGIC_GATE_RESULT anchor missing from LogicGate.main()")
s = s.replace(anchor,
    '        run("tamperedSelfTest", () -> { throw new RuntimeException("selftest tamper"); });\n' + anchor, 1)
open(p, "w", encoding="utf-8").write(s)
PY
# only the tampered source is recompiled; it shadows the real LogicGate on the classpath
javac --release 11 -encoding UTF-8 -cp "$T/classes:$CP" -d "$T/tampered/classes" "$T/tampered/LogicGate.java" \
  || { echo "GATE_TEST_FAIL: logic javac (negative)" >&2; exit 1; }

neg_out=""; neg_rc=0
neg_out="$( (cd "$ROOT" && java -cp "$T/tampered/classes:$T/classes:$ROOT/test-libs/org-json.jar:$TC/jsoup-1.17.2.jar:$TC/android.jar" \
  com.dawoer.npullm.LogicGate) 2>&1 )" || neg_rc=$?
echo "$neg_out" | grep -E '^(FAIL |LOGIC_GATE_RESULT)' | sed 's/^/  /'
if [ "$neg_rc" -eq 0 ]; then
  echo "GATE_TEST_FAIL: tampered gate exited 0 (expected non-zero)" >&2
  exit 1
fi
echo "$neg_out" | grep -q 'FAIL tamperedSelfTest' \
  || { echo "GATE_TEST_FAIL: tampered gate did not report tamperedSelfTest" >&2; exit 1; }
echo "  ok: tampered gate FAIL (exit $neg_rc), tamperedSelfTest reported"

echo "GATE_TEST_OK"
exit 0
