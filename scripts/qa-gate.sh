#!/usr/bin/env bash
#
# qa-gate.sh — aggregate quality gate: one command, every check.
#
# Serial aggregation of the fork's 9 verification seams (spec q12/q14,
# docs/testing-quality-system-design.md):
#   1. logic-gate          lightweight PC-JVM LogicGate (javac + java; NOT fork-build)
#   2. fork-verify         artifact verification gate (13 invariants)
#   3. test-fork-gate      fork-verify self-test (positive + negative tampering)
#   4. playwright          4 headless-Chromium behavior seams (refs/search/reasoning/md)
#   5. site-audit          66-combination eight-dimension audit
#   6. i18n-audit          no NEW missing dict keys (known-good baseline kept)
#   7. shellcheck          scripts/*.sh + scripts/lib/*.sh at severity=error (SKIP if absent)
#   8. test-logic-gate     logic-gate self-test (positive + negative tampering)
#   9. test-wiring         logic-gate-wiring-check self-test (unwired test goes red)
#
# After all seams pass, a REPORT stage runs tools/quality/metrics.sh (ticket 05)
# and rewrites docs/quality-report.md with the 8-metric + CRaP table. The report
# is NOT a seam: it cannot fail the gate (its exit code is never propagated).
#
# Any non-zero seam -> exit 1. All seams pass (SKIP does not fail) -> exit 0 and
# print "QA_GATE_RESULT: N/9 passed". Run AFTER the build, BEFORE install
# (q14: independent of fork-build, never blocks packaging).
#
# Usage: bash scripts/qa-gate.sh [apk]
# Env:
#   I18N_BASELINE          known-good count of missing dict keys (default 33: current
#                          known-good set; vc244 recorded 33, the design's "34" is a
#                          historical ceiling, so 33 catches any single new key)
#   POCKETORCA_BUILD_DIR   logic-gate javac output dir (default /tmp/opencode/pocketorca-fork-build)
#   POCKETORCA_TOOLCHAIN   toolchain cache dir (default /root/.pocketorca-fork/toolchain)
#   PW_CORE_DIR            playwright-core install dir (default /tmp/opencode/pw, read by harness.mjs)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TC="${POCKETORCA_TOOLCHAIN:-/root/.pocketorca-fork/toolchain}"
BUILD="${POCKETORCA_BUILD_DIR:-/tmp/opencode/pocketorca-fork-build}"
# single source of truth: the artifact version comes from fork-build.sh
VC="$(sed -n 's/^VC=//p' "$ROOT/scripts/fork-build.sh")"
VN="$(sed -n 's/^VN=//p' "$ROOT/scripts/fork-build.sh")"
APK="${1:-$ROOT/build/fork/PocketOrca-LLM-v${VN}-fork-vc${VC}.apk}"
[ -n "$VC" ] && [ -n "$VN" ] || { echo "QA_GATE_FAIL: cannot read VC/VN from fork-build.sh" >&2; exit 1; }
# shared logic-gate compile/run shape + i18n counter (S2/S5: single source of truth)
# shellcheck source=lib/logic-gate.sh
source "$ROOT/scripts/lib/logic-gate.sh"

# ---- colors (auto-off when not a tty) ----
# shellcheck disable=SC2317  # seam functions dispatched dynamically via "$fn"; "unreachable" is a false positive
if [ -t 1 ]; then
  GREEN=$'\033[1;32m'; RED=$'\033[1;31m'; YELLOW=$'\033[1;33m'; NC=$'\033[0m'
else
  GREEN=""; RED=""; YELLOW=""; NC=""
fi
c() { printf '%s%s%s' "$2" "$1" "$NC"; }   # c "text" color

SEAM_SKIP=42
TOTAL=10
PASSED=0; FAILED=0; SKIPPED=0
declare -a SEAM_NAMES=(dummy logic-gate fork-verify test-fork-gate playwright site-audit i18n-audit shellcheck test-logic-gate test-wiring bridge-args)
declare -a SEAM_STATES=(dummy dummy dummy dummy dummy dummy dummy dummy dummy dummy dummy)
declare -a SEAM_TIMES=(dummy 0 0 0 0 0 0 0 0 0 0 0)

run_seam() {  # idx name fn
  local idx="$1" name="$2" fn="$3" rc=0 start end secs
  start=$(date +%s%N)
  echo ""
  echo "== [$idx/$TOTAL] $name =="
  "$fn" || rc=$?
  end=$(date +%s%N)
  secs=$(awk -v d=$((end - start)) 'BEGIN{printf "%.1f", d / 1e9}')
  SEAM_TIMES[$idx]="$secs"
  if [ "$rc" -eq 0 ]; then
    PASSED=$((PASSED + 1)); SEAM_STATES[$idx]=PASS
    echo "  $(c "PASS" "$GREEN") (${secs}s)"
  elif [ "$rc" -eq "$SEAM_SKIP" ]; then
    SKIPPED=$((SKIPPED + 1)); SEAM_STATES[$idx]=SKIP
    echo "  $(c "SKIP" "$YELLOW") (${secs}s)"
  else
    FAILED=$((FAILED + 1)); SEAM_STATES[$idx]=FAIL
    echo "  $(c "FAIL" "$RED") (${secs}s)"
  fi
  return 0
}

# ============================================================================
# 1. logic-gate — lightweight PC-JVM LogicGate. javac + java only; never a full
#    fork-build. classpath mirrors fork-build.sh's `== logic test (PC JVM) ==`
#    step (test-libs/org-json.jar before android.jar so real JSONObject wins).
#    Compile/run/parse shape comes from scripts/lib/logic-gate.sh (S2).
# ============================================================================
seam_logic_gate() {
  local jdir="$BUILD/logic-classes" SRC NANO out rc
  rm -rf "$jdir" || return 1
  mkdir -p "$jdir" || return 1
  SRC="$(find "$ROOT/app/src/main/java" -name '*.java' | sort)" || return 1
  NANO="$(find "$TC/nanohttpd-src" -name '*.java' | sort)" || return 1
  [ -n "$SRC" ] || { echo "  fail: no java sources under app/src/main/java"; return 1; }
  [ -n "$NANO" ] || { echo "  fail: nanohttpd sources missing in $TC/nanohttpd-src"; return 1; }
  echo "  compile $(echo "$SRC" | wc -l) app + $(echo "$NANO" | wc -l) nanohttpd + LogicGate"
  out=""; rc=0
  out="$(run_logic_gate "$jdir" "" "" "" "all" 2>&1)" || rc=$?
  echo "$out" | grep -E '^(FAIL |LOGIC_GATE_RESULT)' | sed 's/^/  /' || true
  [ "$rc" -eq 0 ] || { echo "  fail: logic gate run (exit $rc)"; return 1; }
  echo "$out" | grep -q 'LOGIC_GATE_RESULT' || { echo "  fail: LOGIC_GATE_RESULT line missing"; return 1; }
  return 0
}

# ============================================================================
# 2. fork-verify — artifact verification gate.
# ============================================================================
seam_fork_verify() {
  [ -f "$APK" ] || { echo "  fail: artifact not found: $APK"; return 1; }
  local out rc
  out="$(bash "$ROOT/scripts/fork-verify.sh" "$APK" 2>&1)"; rc=$?
  echo "$out" | tail -n 3 | sed 's/^/  /'
  [ "$rc" -eq 0 ] || return 1
  return 0
}

# ============================================================================
# 3. test-fork-gate — fork-verify self-test (positive + negative tampering).
# ============================================================================
seam_test_fork_gate() {
  [ -f "$APK" ] || { echo "  fail: artifact not found: $APK"; return 1; }
  local out rc
  out="$(bash "$ROOT/scripts/test-fork-gate.sh" 2>&1)"; rc=$?
  echo "$out" | sed 's/^/  /'
  [ "$rc" -eq 0 ] || return 1
  return 0
}

# ============================================================================
# 4. playwright — 4 headless-Chromium behavior seams (shared harness.mjs).
#    Each is its own function so a single red test is pinpointed in the report.
# ============================================================================
pw_run_one() {  # mjs
  local t="$1" out rc
  printf '  -- %s --\n' "${t%.mjs}"
  out="$( (cd "$ROOT" && node "tools/$t") 2>&1 )"; rc=$?
  echo "$out" | grep -E '[0-9]+ passed, [0-9]+ failed' | tail -n 1 | sed 's/^/     /'
  if [ "$rc" -ne 0 ]; then
    echo "$out" | grep -E '^  FAIL|^FAIL |Error:|playwright-core' | head -n 6 | sed 's/^/     /' || true
    printf '     %s %s\n' "$(c "FAIL" "$RED")" "${t%.mjs}"
    return 1
  fi
  printf '     %s %s\n' "$(c "PASS" "$GREEN")" "${t%.mjs}"
  return 0
}

seam_playwright() {
  local rc=0
  pw_run_one chat-refs-test.mjs || rc=1
  pw_run_one chat-search-test.mjs || rc=1
  pw_run_one chat-reasoning-test.mjs || rc=1
  pw_run_one chat-md-test.mjs || rc=1
  [ "$rc" -eq 0 ] || return 1
  return 0
}

# ============================================================================
# 5. site-audit — 66-combination eight-dimension audit (exit 1 on any HARD).
# ============================================================================
seam_site_audit() {
  local out rc
  out="$( (cd "$ROOT" && node tools/site-audit.mjs) 2>&1 )"; rc=$?
  echo "$out" | tail -n 5 | sed 's/^/  /'
  [ "$rc" -eq 0 ] || { echo "  fail: site-audit found HARD findings"; return 1; }
  return 0
}

# ============================================================================
# 6. i18n-audit — raw audit exits 1 on the known-good baseline too, so the seam
#    passes iff no NEW missing keys (<= I18N_BASELINE) AND the welcome layer has
#    no hardcoded CJK. The exit code alone cannot be the verdict.
# ============================================================================
seam_i18n() {
  local out rc missing=0 welcome=0
  out="$( (cd "$ROOT" && node tools/i18n-audit.js) 2>&1 )"; rc=$?
  echo "$out" | sed 's/^/  /'
  missing="$(run_i18n_count "$out")"
  if echo "$out" | grep -q 'HARDCODED CJK LINES'; then welcome=1; fi
  [ "$welcome" -eq 0 ] || { echo "  fail: welcome layer hardcoded CJK without data-i18n"; return 1; }
  if [ "$missing" -gt "$I18N_BASELINE" ]; then
    echo "  fail: $missing missing keys > baseline $I18N_BASELINE (new keys introduced)"
    return 1
  fi
  echo "  ok: $missing missing keys (baseline $I18N_BASELINE, no new)"
  return 0
}

# ============================================================================
# 7. shellcheck — scripts/*.sh + scripts/lib/*.sh at severity=error. Missing
#    tool -> SKIP (never a failure: the gate must not go red because a linter
#    is absent).
# ============================================================================
seam_shellcheck() {
  if ! command -v shellcheck >/dev/null 2>&1; then
    echo "  skip: shellcheck not installed (seam skipped, not a failure)"
    return "$SEAM_SKIP"
  fi
  local out rc ver
  ver="$(shellcheck --version | sed -n '1p' | tr -d '\r')"
  out="$(shellcheck -S error "$ROOT"/scripts/*.sh "$ROOT"/scripts/lib/*.sh 2>&1)"; rc=$?
  [ -z "$out" ] || echo "$out" | sed 's/^/  /'
  if [ "$rc" -eq 0 ]; then
    echo "  ok: $ver — 0 error-severity findings across scripts/*.sh scripts/lib/*.sh"
    return 0
  fi
  echo "  fail: shellcheck error-severity findings"
  return 1
}

# ============================================================================
# 8. test-logic-gate — logic-gate self-test (positive + negative tampering).
#    Proves the gate is real: the shipped tree must PASS, a tampered LogicGate
#    (throwing run() entry) must FAIL. Throwaway tree only; never touches
#    tracked files.
# ============================================================================
seam_test_logic_gate() {
  local out rc
  out="$(bash "$ROOT/scripts/test-logic-gate.sh" 2>&1)"; rc=$?
  echo "$out" | sed 's/^/  /'
  [ "$rc" -eq 0 ] || return 1
  return 0
}

# ============================================================================
# 9. test-wiring — logic-gate-wiring-check self-test. Proves the wiring gate is
#    real: an unwired main()-only test must go red, a fully wired tree green.
#    Throwaway repo-shaped tree only; never touches tracked files.
# ============================================================================
seam_test_wiring() {
  local out rc
  out="$(bash "$ROOT/tools/test-logic-gate-wiring.sh" 2>&1)"; rc=$?
  echo "$out" | sed 's/^/  /'
  [ "$rc" -eq 0 ] || return 1
  return 0
}

# ============================================================================
# 10. bridge-args — JS→native bridge arg-count invariant. Locks the vc276
#    off-by-one class of bug (b3a43cc): native startServer param count must
#    equal the interceptor's expected a.length - 1 (method name) + padding.
# ============================================================================
seam_bridge_args() {
  local out rc
  out="$(python3 "$ROOT/tools/bridge-args-check.py" 2>&1)"; rc=$?
  echo "$out" | sed 's/^/  /'
  [ "$rc" -eq 0 ] || return 1
  return 0
}

# ============================================================================
# report stage (ticket 05) — only after every seam passed. metrics.sh is a
#    REPORT, not a gate: a report that cannot be produced never turns a green
#    gate red (its exit code is ignored here).
# ============================================================================
run_report_stage() {
  echo ""
  echo "== report stage (ticket 05): tools/quality/metrics.sh =="
  local rc=0
  if [ ! -f "$ROOT/tools/quality/metrics.sh" ]; then
    echo "  warn: tools/quality/metrics.sh missing (report, not a gate — qa-gate stays green)"
    return 0
  fi
  bash "$ROOT/tools/quality/metrics.sh" "$ROOT/docs/quality-report.md" || rc=$?
  if [ "$rc" -ne 0 ]; then
    echo "  warn: quality report could not be produced (report, not a gate — qa-gate stays green)"
  fi
  echo ""
  echo " report: docs/quality-report.md"
  return 0
}

# ============================================================================
# run all seams in order
# ============================================================================
echo "==============================================================="
echo " qa-gate — aggregate quality gate ($TOTAL seams)"
echo " artifact: $APK"
echo "==============================================================="

run_seam 1 logic-gate seam_logic_gate
run_seam 2 fork-verify seam_fork_verify
run_seam 3 test-fork-gate seam_test_fork_gate
run_seam 4 playwright seam_playwright
run_seam 5 site-audit seam_site_audit
run_seam 6 i18n-audit seam_i18n
run_seam 7 shellcheck seam_shellcheck
run_seam 8 test-logic-gate seam_test_logic_gate
run_seam 9 test-wiring seam_test_wiring
run_seam 10 bridge-args seam_bridge_args

# ---- summary ----
color_of() { case "$1" in PASS) printf '%s' "$GREEN";; FAIL) printf '%s' "$RED";; SKIP) printf '%s' "$YELLOW";; *) printf '%s' "$NC";; esac; }
echo ""
echo "==============================================================="
for i in $(seq 1 "$TOTAL"); do
  printf '  [%d/%d] %-14s %s (%ss)\n' "$i" "$TOTAL" "${SEAM_NAMES[$i]}" \
    "$(c "${SEAM_STATES[$i]}" "$(color_of "${SEAM_STATES[$i]}")")" "${SEAM_TIMES[$i]}"
done
echo "---------------------------------------------------------------"
if [ "$FAILED" -eq 0 ]; then
  echo " QA_GATE_RESULT: $PASSED/$TOTAL passed ($FAILED failed, $SKIPPED skipped)"
  echo "==============================================================="
  run_report_stage
  exit 0
fi
echo " QA_GATE_RESULT: $PASSED/$TOTAL passed ($FAILED failed, $SKIPPED skipped)"
echo "==============================================================="
exit 1
