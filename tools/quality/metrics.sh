#!/usr/bin/env bash
#
# metrics.sh — automatic quality report: 8 metrics as a Markdown table.
#
# Reporting stage of the testing-quality pipeline (ticket 05). Run AFTER
# scripts/qa-gate.sh (ticket 04) so the table is a per-version artifact that
# `git diff` compares across builds (the trend line, especially for the wiring
# count). The spec (docs/testing-quality-system-design.md) locks these 8:
#
#   1. logic-gate assertions  passed/failed parsed from LOGIC_GATE_RESULT
#   2. JS behavior assertions sum of the 4 Playwright seams' final summary line
#   3. site-audit HARD/SOFT    parsed from the "HARD=.. SOFT=.." line
#   4. i18n missing keys       raw audit missing-dict-key count
#   5. APK deterministic sha   sha256 of the canonical artifact (none if unbuilt)
#   6. shellcheck errors       error-severity findings over scripts/*.sh
#   7. verify/gate-test flags  VERIFY_OK / GATE_TEST_OK
#   8. wiring count            MUST-WIRE set size (0 = every runnable test wired)
#   9. CRaP proxy alarms        alarms over the target-10 score (ticket 06); the
#                               full per-class table is a separate section below
#
# This is a REPORT, not a gate:
#   - every value is collected from a real run or a real file (no hardcoded
#     numbers); the only fallback is `n/a` when a source is unavailable
#   - an unavailable metric degrades to `n/a` with a note, never a failure
#   - the script ALWAYS exits 0, so it can never red a build or a gate
#
# Usage: bash tools/quality/metrics.sh [out.md]
#   out.md  output file (default docs/quality-report.md, overwritten each run)
# Env:
#   POCKETORCA_TOOLCHAIN  toolchain cache dir  (default /root/.pocketorca-fork/toolchain)
#   POCKETORCA_BUILD_DIR  logic-gate javac dir (default /tmp/opencode/pocketorca-fork-build)
#   I18N_BASELINE         known-good missing-key baseline (default 33: current
#                         known-good set; a new key pushes the metric past it)
#   PW_CORE_DIR           playwright-core install dir (read by harness.mjs)
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TC="${POCKETORCA_TOOLCHAIN:-/root/.pocketorca-fork/toolchain}"
BUILD="${POCKETORCA_BUILD_DIR:-/tmp/opencode/pocketorca-fork-build}"
I18N_BASELINE="${I18N_BASELINE:-33}"
OUT="${1:-$ROOT/docs/quality-report.md}"
WORK="$(mktemp -d /tmp/opencode/quality-metrics.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

# single source of truth: the canonical artifact comes from fork-build.sh
VC="$(sed -n 's/^VC=//p' "$ROOT/scripts/fork-build.sh")"
VN="$(sed -n 's/^VN=//p' "$ROOT/scripts/fork-build.sh")"
APK="$ROOT/build/fork/PocketOrca-LLM-v${VN}-fork-vc${VC}.apk"

# ---- collectors: each sets VAL (current value) and NOTE (source/context) ----
VAL=""; NOTE=""
say() { printf '[metrics] %s\n' "$*" >&2; }   # progress -> stderr, table -> stdout

collect_logic_gate() {
  VAL="n/a"; NOTE="轻量逻辑门不可用"
  command -v javac >/dev/null 2>&1 || { NOTE="javac 未安装"; return; }
  command -v java  >/dev/null 2>&1 || { NOTE="java 未安装"; return; }
  [ -f "$TC/android.jar" ] || { NOTE="toolchain 缺失: $TC"; return; }
  local jdir="$WORK/logic-classes" CP SRC NANO out rc passed failed res
  mkdir -p "$jdir" || { NOTE="javac 输出目录不可写"; return; }
  CP="$TC/android.jar:$TC/jsoup-1.17.2.jar:$TC/sherpa-onnx-1.12.15-classes.jar:$TC/kotlin-stdlib-1.9.24.jar:$TC/shizuku-api-13.1.0.jar:$TC/shizuku-provider-13.1.5.jar:$TC/shizuku-aidl-13.1.5.jar"
  SRC="$(find "$ROOT/app/src/main/java" -name '*.java' 2>/dev/null | sort)"
  NANO="$(find "$TC/nanohttpd-src" -name '*.java' 2>/dev/null | sort)"
  [ -n "$SRC" ] || { NOTE="app/src/main/java 无源码"; return; }
  javac --release 11 -encoding UTF-8 -cp "$CP" -d "$jdir" $SRC $NANO "$ROOT/tools/logic/LogicGate.java" \
    >"$WORK/logic-compile.log" 2>&1 || { NOTE="javac 失败（见 $WORK/logic-compile.log）"; return; }
  # classpath mirrors qa-gate seam 1: org-json before android.jar so the real
  # JSONObject wins; jsoup needed by the serp-parsing assertions at runtime.
  out="$( (cd "$ROOT" && java -cp "$jdir:$ROOT/test-libs/org-json.jar:$TC/jsoup-1.17.2.jar:$TC/android.jar" \
    com.dawoer.npullm.LogicGate) 2>&1 )"; rc=$?
  res="$(printf '%s\n' "$out" | grep '^LOGIC_GATE_RESULT:' | tail -n1)"
  [ -n "$res" ] || { NOTE="LOGIC_GATE_RESULT 行缺失（exit $rc）"; return; }
  passed="$(printf '%s' "$res" | sed -n 's/.*: \([0-9]\+\) passed.*/\1/p')"
  failed="$(printf '%s' "$res" | sed -n 's/.*, \([0-9]\+\) failed.*/\1/p')"
  [ -n "$passed" ] && [ -n "$failed" ] || { NOTE="LOGIC_GATE_RESULT 不可解析: $res"; return; }
  VAL="${passed}/${failed}"
  NOTE="LOGIC_GATE_RESULT: ${passed} passed, ${failed} failed"
}

JS_SEAMS="chat-refs-test.mjs chat-search-test.mjs chat-reasoning-test.mjs chat-md-test.mjs"
collect_js() {
  VAL="n/a"; NOTE="JS 行为缝不可用"
  command -v node >/dev/null 2>&1 || { NOTE="node 未安装"; return; }
  local s out rc passed failed last missing="" sum=0 ran=0 breakdown="" label
  for s in $JS_SEAMS; do
    label="${s%.mjs}"
    out="$( (cd "$ROOT" && node "tools/$s") 2>&1 )"; rc=$?
    # final summary line of every seam (shared harness.mjs): "N passed, N failed";
    # also accept a bare "N/N" line. Missing dependency => that seam is n/a.
    last="$(printf '%s\n' "$out" | grep -oE '[0-9]+ passed, [0-9]+ failed' | tail -n1)"
    passed=""; failed=""
    if [ -n "$last" ]; then
      passed="$(printf '%s' "$last" | sed -n 's/^\([0-9]\+\) passed.*/\1/p')"
      failed="$(printf '%s' "$last" | sed -n 's/.*, \([0-9]\+\) failed.*/\1/p')"
    else
      last="$(printf '%s\n' "$out" | grep -oE '[0-9]+/[0-9]+' | tail -n1)"
      [ -n "$last" ] && { passed="${last%%/*}"; failed="${last##*/}"; }
    fi
    if [ -n "$passed" ]; then
      ran=$((ran + 1)); sum=$((sum + passed))
      breakdown="${breakdown:+$breakdown + }${label} ${passed}/${failed}"
    else
      missing="${missing:+$missing }${label}"
    fi
  done
  if [ "$ran" -eq 4 ]; then
    VAL="$sum"
    NOTE="${breakdown} = ${sum} 断言（4 缝全绿）"
  else
    NOTE="仅 ${ran}/4 缝可跑：${breakdown}${missing:+；不可用: $missing}"
  fi
}

collect_site_audit() {
  VAL="n/a"; NOTE="site-audit 不可用"
  command -v node >/dev/null 2>&1 || { NOTE="node 未安装"; return; }
  local out rc line hard soft
  out="$( (cd "$ROOT" && node tools/site-audit.mjs) 2>&1 )"; rc=$?
  line="$(printf '%s\n' "$out" | grep -E '^HARD=[0-9]+ SOFT=[0-9]+' | tail -n1)"
  [ -n "$line" ] || { NOTE="site-audit 无 HARD/SOFT 行（exit $rc）"; return; }
  hard="$(printf '%s' "$line" | sed -n 's/^HARD=\([0-9]\+\).*/\1/p')"
  soft="$(printf '%s' "$line" | sed -n 's/.*SOFT=\([0-9]\+\).*/\1/p')"
  VAL="${hard}/${soft}"
  NOTE="HARD=${hard} / SOFT=${soft}（66 组合八维审计，exit $rc）"
}

collect_i18n() {
  VAL="n/a"; NOTE="i18n-audit 不可用"
  command -v node >/dev/null 2>&1 || { NOTE="node 未安装"; return; }
  local out rc n
  out="$( (cd "$ROOT" && node tools/i18n-audit.js) 2>&1 )"; rc=$?
  n="$(printf '%s\n' "$out" | grep -c '^  \[' || true)"
  [ -n "$n" ] || n=0
  VAL="$n"
  NOTE="原始缺键数（基线 ${I18N_BASELINE}=已知缺键，超过即新键引入；exit $rc）"
}

collect_apk() {
  if [ -f "$APK" ]; then
    VAL="$(sha256sum "$APK" | awk '{print $1}')"
    NOTE="$(basename "$APK")"
  else
    VAL="none"
    NOTE="磁盘无产物（需 bash scripts/fork-build.sh 后刷新）"
  fi
}

collect_shellcheck() {
  VAL="n/a"; NOTE="shellcheck 未安装（不判失败）"
  command -v shellcheck >/dev/null 2>&1 || return
  local out rc n ver
  ver="$(shellcheck --version | sed -n '1p' | tr -d '\r')"
  out="$(shellcheck -S error "$ROOT"/scripts/*.sh 2>&1)"; rc=$?
  n="$(printf '%s\n' "$out" | grep -cE ': error: ' || true)"
  [ -n "$n" ] || n=0
  VAL="$n"
  NOTE="${ver} severity=error，scripts/*.sh（exit $rc）"
}

collect_gates() {
  VAL="n/a"; NOTE="校验门不可用"
  if [ ! -f "$APK" ]; then
    NOTE="APK 不在磁盘，两个标记不可得（需构建后刷新）"
    return
  fi
  local v1 v2
  v1="$(bash "$ROOT/scripts/fork-verify.sh" "$APK" 2>&1 | grep -oE 'VERIFY_(OK|FAIL)' | tail -n1)"
  v2="$(bash "$ROOT/scripts/test-fork-gate.sh" 2>&1 | grep -oE 'GATE_TEST_(OK|FAIL|SKIP)' | tail -n1)"
  VAL="${v1:-n/a} / ${v2:-n/a}"
  NOTE="fork-verify=${v1:-不可得}；test-fork-gate=${v2:-不可得}"
}

collect_wiring() {
  VAL="n/a"; NOTE="漏接线检测不可用"
  command -v python3 >/dev/null 2>&1 || { NOTE="python3 未安装"; return; }
  local out rc n calls gate
  out="$(python3 "$ROOT/tools/logic-gate-wiring-check.py" 2>&1)"; rc=$?
  n="$(printf '%s\n' "$out" | sed -n 's/^  MUST-WIRE (.*): \([0-9]\+\)$/\1/p' | tail -n1)"
  calls="$(printf '%s\n' "$out" | sed -n 's/^main() test calls: \([0-9]\+\)   gate run() entries: \([0-9]\+\).*/\1\/\2/p' | tail -n1)"
  if [ -n "$n" ]; then
    VAL="$n"
    NOTE="MUST-WIRE 集大小（${calls:-?} main/gate，exit $rc）"
  elif printf '%s\n' "$out" | grep -q '^LOGIC_GATE_WIRING: OK'; then
    VAL="0"
    NOTE="检测门通过，无漏接线（${calls:-?} main/gate）"
  else
    NOTE="检测脚本输出不可解析（exit $rc）"
  fi
}

# ---- ticket 06: CRaP zero-dependency proxy metric (target 10) ---------------
# Runs the standalone analysis (tools/quality/crap.py) and appends its Markdown
# section to the report.  The table summary goes into the 8-metric table as a
# 9th row; the full per-class table lives in the CRaP section below it.
# A CRaP alarm is a *report annotation* only — this collector never fails, and
# the report is not a gate (see the header comment above).
CRAP_MD=""   # the CRaP Markdown section, captured by collect_crap
collect_crap() {
  VAL="n/a"; NOTE="CRaP 代理指标不可用"
  command -v python3 >/dev/null 2>&1 || { NOTE="python3 未安装"; return; }
  local out rc alarms scored
  out="$(python3 "$ROOT/tools/quality/crap.py" 2>&1)"; rc=$?
  [ -n "$out" ] || { NOTE="crap.py 无输出（exit $rc）"; return; }
  alarms="$(printf '%s\n' "$out" | sed -n 's/^报警 \([0-9]\+\) \/ \([0-9]\+\) 项。$/\1\/\2/p' | tail -n1)"
  [ -n "$alarms" ] || { NOTE="crap.py 报警摘要行缺失（exit $rc）"; return; }
  VAL="${alarms%/*}/报警 ${alarms#*/} 项"
  NOTE="CRaP 代理指标（目标 10，零依赖）：${alarms%/*} 项超过目标；见下方 CRaP 段落（exit $rc）"
  CRAP_MD="$out"
}

# ---- gather ----------------------------------------------------------------
say "逻辑门断言（javac + LogicGate）"; collect_logic_gate; LOGIC_V="$VAL"; LOGIC_N="$NOTE"
say "JS 行为断言（4 条 Playwright 缝）"; collect_js; JS_V="$VAL"; JS_N="$NOTE"
say "site-audit HARD/SOFT"; collect_site_audit; AUDIT_V="$VAL"; AUDIT_N="$NOTE"
say "i18n 缺键"; collect_i18n; I18N_V="$VAL"; I18N_N="$NOTE"
say "APK 确定性 sha"; collect_apk; APK_V="$VAL"; APK_N="$NOTE"
say "shellcheck"; collect_shellcheck; SC_V="$VAL"; SC_N="$NOTE"
say "校验门 / 门自测"; collect_gates; GATES_V="$VAL"; GATES_N="$NOTE"
say "漏接线数"; collect_wiring; WIRE_V="$VAL"; WIRE_N="$NOTE"
say "CRaP 代理指标"; collect_crap; CRAP_V="$VAL"; CRAP_N="$NOTE"

# ---- assemble the Markdown table -------------------------------------------
SHA="$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo unknown)"
BRANCH="$(git -C "$ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
TS="$(date '+%Y-%m-%d %H:%M:%S %Z')"

{
  echo "# 质量报告 — 9 项指标"
  echo ""
  echo "> 本版本：\`$SHA\`（分支 \`$BRANCH\`），采集于 $TS。"
  echo "> 由 \`tools/quality/metrics.sh\` 在 qa-gate（ticket 04）之后自动产出；"
  echo "> 这是**报告不是门**——任何指标不可得记为 \`n/a\` 并注明原因，绝不判失败。"
  echo "> CRaP 代理指标（ticket 06）在下方独立段落，报警只标注不判失败。"
  echo ""
  echo "| 指标 | 当前值 | 说明 |"
  echo "|---|---|---|"
  echo "| 逻辑门断言 | $LOGIC_V | $LOGIC_N |"
  echo "| JS 行为断言 | $JS_V | $JS_N |"
  echo "| site-audit HARD/SOFT | $AUDIT_V | $AUDIT_N |"
  echo "| i18n 缺键 | $I18N_V | $I18N_N |"
  echo "| APK 确定性 sha | $APK_V | $APK_N |"
  echo "| shellcheck 错误 | $SC_V | $SC_N |"
  echo "| 校验门 / 门自测 | $GATES_V | $GATES_N |"
  echo "| 漏接线数 | $WIRE_V | $WIRE_N |"
  echo "| CRaP 代理报警 | $CRAP_V | $CRAP_N |"
} > "$OUT"

# CRaP (ticket 06) is a section, not a single table row: the per-class table
# goes here, below the summary table.  Appended as-is from collect_crap.
if [ -n "$CRAP_MD" ]; then
  {
    echo ""
    echo "$CRAP_MD"
  } >> "$OUT"
fi

echo ""
cat "$OUT"
echo ""
say "报告已写入 $OUT"
# a report never fails a build; 0 is the only exit
exit 0
