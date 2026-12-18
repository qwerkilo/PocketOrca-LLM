#!/usr/bin/env bash
#
# test-logic-gate-wiring.sh — positive/negative self-test of
# tools/logic-gate-wiring-check.py (ticket 01, testing-quality).
#
# Mirrors the test-fork-gate.sh convention: prove the gate is real by proving it
# goes red on tampering and green on the shipped tree. It copies the two source
# files into a throwaway repo-shaped tree so it never touches tracked files.
#
#   negative  a pure-logic testVc999Selftest added to main() only  -> exit 1
#   positive  the same method also wired into LogicGate.run()      -> exit 0
#
# Usage: bash tools/test-logic-gate-wiring.sh
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC_TEST="$ROOT/app/src/main/java/com/dawoer/npullm/LlamaLogicTest.java"
SRC_GATE="$ROOT/tools/logic/LogicGate.java"
CHECK="$ROOT/tools/logic-gate-wiring-check.py"

[ -f "$SRC_TEST" ] || { echo "SELFTEST_FAIL: missing $SRC_TEST"; exit 1; }
[ -f "$SRC_GATE" ] || { echo "SELFTEST_FAIL: missing $SRC_GATE"; exit 1; }
[ -f "$CHECK" ] || { echo "SELFTEST_FAIL: missing $CHECK"; exit 1; }

T="$(mktemp -d /tmp/opencode/wiring-selftest-XXXXXX)"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/tools/logic" "$T/app/src/main/java/com/dawoer/npullm"
cp "$SRC_TEST" "$T/app/src/main/java/com/dawoer/npullm/LlamaLogicTest.java"
cp "$SRC_GATE" "$T/tools/logic/LogicGate.java"
cp "$CHECK" "$T/tools/logic-gate-wiring-check.py"
T_TEST="$T/app/src/main/java/com/dawoer/npullm/LlamaLogicTest.java"
T_GATE="$T/tools/logic/LogicGate.java"

FAILS=0

# ---- negative: a testVcNNN that only reaches main() must go red ----
# Insert the call right before main()'s RESULT print, plus a pure-logic body
# (no disk reads) so the classifier judges it runnable and therefore must-wire.
grep -q 'testVc999Selftest' "$T_TEST" && { echo "SELFTEST_FAIL: test tree already tampered"; exit 1; }
python3 - "$T_TEST" <<'PY' || { echo "SELFTEST_FAIL: negative tamper did not apply"; exit 1; }
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
anchor = '        System.out.println("\\nRESULT: " + pass + " passed, " + fail + " failed");'
if anchor not in s:
    raise SystemExit("RESULT print anchor missing from LlamaLogicTest.main()")
s = s.replace(anchor, "        testVc999Selftest();\n" + anchor, 1)
s = s.rstrip("\n") + "\n\n    /** Self-test hook: a pure-logic method wired only into main(). */\n" \
     "    static void testVc999Selftest() {\n" \
     "        eq(1 + 1, 2, \"selftest: method exists\");\n" \
     "    }\n"
open(p, "w", encoding="utf-8").write(s)
PY

out="$(python3 "$T/tools/logic-gate-wiring-check.py" 2>&1)"
rc=$?
if [ "$rc" -ne 1 ]; then
  echo "SELFTEST_FAIL: negative direction expected exit 1, got $rc"
  FAILS=$((FAILS + 1))
else
  if echo "$out" | grep -q 'testVc999Selftest'; then
    echo "SELFTEST_OK: negative — unwired main() test flagged red (exit 1), diff listed"
  else
    echo "SELFTEST_FAIL: negative direction red but did not name testVc999Selftest"
    FAILS=$((FAILS + 1))
  fi
fi

# ---- positive: wiring the same method must go green ----
python3 - "$T_GATE" <<'PY' || { echo "SELFTEST_FAIL: positive tamper did not apply"; exit 1; }
import sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
anchor = '        System.out.println("\\nLOGIC_GATE_RESULT: " + LlamaLogicTest.pass + " passed, "'
if anchor not in s:
    raise SystemExit("LOGIC_GATE_RESULT anchor missing from LogicGate.main()")
s = s.replace(anchor, '        run("testVc999Selftest", () -> LlamaLogicTest.testVc999Selftest());\n' + anchor, 1)
open(p, "w", encoding="utf-8").write(s)
PY

out="$(python3 "$T/tools/logic-gate-wiring-check.py" 2>&1)"
rc=$?
if [ "$rc" -ne 0 ]; then
  echo "SELFTEST_FAIL: positive direction expected exit 0, got $rc"
  FAILS=$((FAILS + 1))
else
  echo "SELFTEST_OK: positive — fully wired tree is green (exit 0)"
fi

# ---- shipped tree must be green too (the real invariant) ----
python3 "$CHECK" >/dev/null 2>&1
rc=$?
if [ "$rc" -ne 0 ]; then
  echo "SELFTEST_FAIL: shipped tree is not fully wired (check exit $rc)"
  FAILS=$((FAILS + 1))
else
  echo "SELFTEST_OK: shipped tree green (exit 0)"
fi

if [ "$FAILS" -ne 0 ]; then
  echo "LOGIC_GATE_WIRING_SELFTEST: FAIL ($FAILS problem(s))"
  exit 1
fi
echo "LOGIC_GATE_WIRING_SELFTEST: PASS"
exit 0
