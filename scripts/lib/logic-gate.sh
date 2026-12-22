#!/usr/bin/env bash
#
# scripts/lib/logic-gate.sh — shared library for the PC-JVM logic gate (ticket 01).
#
# Sourced by scripts/qa-gate.sh (seam 1), scripts/test-logic-gate.sh and
# tools/quality/metrics.sh (collect_logic_gate): the single source of truth for
# the gate's compile/run shape. Three places used to repeat the same
# "7-jar classpath + javac --release 11 compile + java run + parse
# LOGIC_GATE_RESULT" — a jar version bump is now a one-line change here.
#
# Provides:
#   LOGIC_GATE_CP            the 7-jar compile classpath
#   LOGIC_GATE_RUN_CP        the runtime classpath tail (org-json before android)
#   LOGIC_GATE_GATE_SRC      tools/logic/LogicGate.java path
#   I18N_BASELINE            known-good missing-key baseline (default 33)
#   logic_gate_compile <classes> <cp_prefix> <gate_src> <all|gate-only>
#   logic_gate_run <run_classpath>
#   logic_gate_result_line <gate_output>
#   logic_gate_pass_count <gate_output>
#   logic_gate_fail_count <gate_output>
#   run_logic_gate <classes> <cp_prefix> <run_cp_prefix> <gate_src> <all|gate-only>
#   run_i18n_count <audit_output>
#
# Sourcing is PASSIVE: this library never sets -e or -u. metrics.sh deliberately
# runs with `set -uo pipefail` (a report must never abort on a failing collector
# — it degrades to n/a instead); imposing errexit here would change that
# contract. The caller must define ROOT and TC before sourcing.
#
# Every real caller captures run_logic_gate in a command substitution, so the
# parse helpers work on the captured output (a subshell cannot hand globals back).
#
# Required caller environment:
#   ROOT   repo root (every sourcing script sets it first)
#   TC     toolchain cache dir ($POCKETORCA_TOOLCHAIN or the default)

# ---- 7-jar compile classpath (single source of truth for jar versions) -------
LOGIC_GATE_CP="$TC/android.jar:$TC/jsoup-1.17.2.jar:$TC/sherpa-onnx-1.12.15-classes.jar:$TC/kotlin-stdlib-1.9.24.jar:$TC/shizuku-api-13.1.0.jar:$TC/shizuku-provider-13.1.5.jar:$TC/shizuku-aidl-13.1.5.jar:$TC/litertlm-android-0.16.1.jar"

# Runtime classpath tail: org-json BEFORE android.jar so the real JSONObject wins
# (a stdlib android.jar JSONObject would shadow it); jsoup is needed by the
# serp-parsing assertions at runtime. Mirrors fork-build.sh's logic-test step.
LOGIC_GATE_RUN_CP="$ROOT/test-libs/org-json.jar:$TC/jsoup-1.17.2.jar:$TC/android.jar:$TC/litertlm-android-0.16.1.jar:$TC/kotlin-stdlib-1.9.24.jar"

LOGIC_GATE_GATE_SRC="$ROOT/tools/logic/LogicGate.java"

# I18N_BASELINE — known-good count of missing dict keys. Default 33 (current
# known-good set; vc244 recorded 33, the design's "34" is a historical ceiling,
# so 33 catches any single new key).
I18N_BASELINE="${I18N_BASELINE:-33}"

# logic_gate_compile <classes_dir> <cp_prefix> <gate_src> <all|gate-only>
#   classes_dir : javac -d output dir
#   cp_prefix   : prepended to LOGIC_GATE_CP (tampered shadow: "$T/classes:")
#   gate_src    : LogicGate.java to compile (default LOGIC_GATE_GATE_SRC)
#   mode        : "all" (default) = app sources + nanohttpd + gate_src;
#                 "gate-only"     = just gate_src (the tampered shadow case)
#   Returns 0 on success, non-zero on failure (message on stderr).
logic_gate_compile() {
  local classes="$1" cp_prefix="${2:-}" gate_src="${3:-$LOGIC_GATE_GATE_SRC}" mode="${4:-all}"
  local ccp="${cp_prefix}${LOGIC_GATE_CP}"
  if [ "$mode" = "gate-only" ]; then
    javac --release 11 -encoding UTF-8 -cp "$ccp" -d "$classes" "$gate_src" || return 1
  else
    local src nano
    src="$(find "$ROOT/app/src/main/java" -name '*.java' | sort)" || return 1
    nano="$(find "$TC/nanohttpd-src" -name '*.java' | sort)" || return 1
    [ -n "$src" ] || { echo "  fail: no java sources under app/src/main/java" >&2; return 1; }
    [ -n "$nano" ] || { echo "  fail: nanohttpd sources missing in $TC/nanohttpd-src" >&2; return 1; }
    javac --release 11 -encoding UTF-8 -cp "$ccp" -d "$classes" $src $nano "$gate_src" || return 1
  fi
  [ -f "$classes/com/dawoer/npullm/LogicGate.class" ] || { echo "  fail: LogicGate.class missing" >&2; return 1; }
  return 0
}

# logic_gate_run <run_classpath>
#   Run com.dawoer.npullm.LogicGate from ROOT with the given classpath.
#   Echoes the gate's output (stdout + stderr, as the original callers did) to
#   stdout; returns the gate's exit code.
logic_gate_run() {
  # --add-opens java.base/java.lang=ALL-UNNAMED: 桌面 JVM 上 ProcessImpl 是包私有类，
  # JDK16+ 默认强封装，processPid() 的 pid 反射必须放开才能测（上游 run-jvm-test.sh 同款）。
  ( cd "$ROOT" && java --add-opens java.base/java.lang=ALL-UNNAMED -cp "$1" com.dawoer.npullm.LogicGate ) 2>&1
}

# logic_gate_result_line <gate_output> — echo the LOGIC_GATE_RESULT line ("" if absent)
logic_gate_result_line() {
  printf '%s\n' "$1" | grep '^LOGIC_GATE_RESULT:' | tail -n1 || true
}

# logic_gate_pass_count <gate_output> — echo the passed count ("" if unparseable)
logic_gate_pass_count() {
  local res
  res="$(logic_gate_result_line "$1")"
  [ -n "$res" ] || return 0
  printf '%s' "$res" | sed -n 's/.*: \([0-9]\+\) passed.*/\1/p'
}

# logic_gate_fail_count <gate_output> — echo the failed count ("" if unparseable)
logic_gate_fail_count() {
  local res
  res="$(logic_gate_result_line "$1")"
  [ -n "$res" ] || return 0
  printf '%s' "$res" | sed -n 's/.*, \([0-9]\+\) failed.*/\1/p'
}

# run_logic_gate <classes> <cp_prefix> <run_cp_prefix> <gate_src> <all|gate-only>
#   Compile + run the gate (a thin wrapper over logic_gate_compile + logic_gate_run).
#   Echoes the gate output (stdout + stderr) and returns the gate's exit code.
#   Callers parse the echoed output with logic_gate_pass_count/fail_count.
run_logic_gate() {
  local classes="$1" cp_prefix="${2:-}" run_prefix="${3:-}" gate_src="${4:-$LOGIC_GATE_GATE_SRC}" mode="${5:-all}"
  local out rc run_cp
  logic_gate_compile "$classes" "$cp_prefix" "$gate_src" "$mode" || return 1
  run_cp="${run_prefix}${classes}:${LOGIC_GATE_RUN_CP}"
  out=""; rc=0
  out="$(logic_gate_run "$run_cp")" || rc=$?
  printf '%s\n' "$out"
  return "$rc"
}

# run_i18n_count <audit_output> — echo the missing-dict-key count
#   (the raw audit prints one "  [<key>]" line per missing key).
run_i18n_count() {
  local n
  n="$(printf '%s\n' "$1" | grep -c '^  \[' || true)"
  [ -n "$n" ] || n=0
  printf '%s' "$n"
}
