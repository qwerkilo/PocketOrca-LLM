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
# Compile/run/parse shape comes from scripts/lib/logic-gate.sh (S2): the 7-jar
# classpath constant and the javac/java/parse recipe are shared with qa-gate.sh
# seam 1 and metrics.sh collect_logic_gate.
#
# Usage: bash scripts/test-logic-gate.sh
# Env:
#   POCKETORCA_TOOLCHAIN   toolchain cache dir (default /root/.pocketorca-fork/toolchain)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TC="${POCKETORCA_TOOLCHAIN:-/root/.pocketorca-fork/toolchain}"
# shellcheck source=lib/logic-gate.sh
source "$ROOT/scripts/lib/logic-gate.sh"

T="$(mktemp -d /tmp/opencode/logic-gate-selftest-XXXXXX)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/classes" "$T/tampered/classes"

# ============================================================================
# positive: shipped gate must PASS
# ============================================================================
echo "== positive: shipped LogicGate must pass =="
[ -f "$LOGIC_GATE_GATE_SRC" ] || { echo "GATE_TEST_FAIL: $LOGIC_GATE_GATE_SRC missing" >&2; exit 1; }
pos_out=""; pos_rc=0
pos_out="$(run_logic_gate "$T/classes" "" "" "" "all" 2>&1)" || pos_rc=$?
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
cp "$LOGIC_GATE_GATE_SRC" "$T/tampered/LogicGate.java"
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
logic_gate_compile "$T/tampered/classes" "$T/classes:" "$T/tampered/LogicGate.java" "gate-only" \
  || { echo "GATE_TEST_FAIL: logic javac (negative)" >&2; exit 1; }

neg_out=""; neg_rc=0
neg_out="$(logic_gate_run "$T/tampered/classes:$T/classes:$LOGIC_GATE_RUN_CP")" || neg_rc=$?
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
