#!/usr/bin/env bash
#
# fork-verify.sh — artifact verification gate for the v1.5.5 fork build.
# Runs after scripts/fork-build.sh and must PASS for the artifact to ship.
#
# Usage: scripts/fork-verify.sh [apk]
#   default: build/fork/PocketOrca-LLM-v1.5.5-fork-vc<VC>.apk
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BT=/root/Android/Sdk/build-tools/34.0.0
# single source of truth lives in fork-build.sh; keep the gate in lockstep
VC="$(sed -n 's/^VC=//p' "$ROOT/scripts/fork-build.sh")"
VN="$(sed -n 's/^VN=//p' "$ROOT/scripts/fork-build.sh")"
[ -n "$VC" ] && [ -n "$VN" ] || { echo "VERIFY_FAIL: cannot read VC/VN from fork-build.sh"; exit 1; }
APK="${1:-$ROOT/build/fork/PocketOrca-LLM-v${VN}-fork-vc${VC}.apk}"

fail() { echo "VERIFY_FAIL: $*" >&2; exit 1; }
ok()   { echo "  ok: $*"; }

[ -f "$APK" ] || fail "apk not found: $APK"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "== gate: $APK =="

# ---- badging: package / version / launchable activity ----
BADGING="$("$BT/aapt2" dump badging "$APK")"
echo "$BADGING" | grep -q "package: name='com.dawoer.npullm'" || fail "package name"
echo "$BADGING" | grep -q "versionCode='$VC'" || fail "versionCode $VC"
echo "$BADGING" | grep -q "versionName='$VN'" || fail "versionName $VN"
echo "$BADGING" | grep -q "launchable-activity: name='com.dawoer.npullm.MainActivity'" || fail "launchable activity"
ok "badging (pkg/version/activity)"

# ---- dex: entry class present ----
unzip -q -o "$APK" classes.dex -d "$tmp"
grep -aq 'Lcom/dawoer/npullm/MainActivity;' "$tmp/classes.dex" || fail "MainActivity not in dex"
grep -aq 'Lcom/dawoer/npullm/ServerService;' "$tmp/classes.dex" || fail "ServerService not in dex"
grep -aq 'LlamaLogicTest' "$tmp/classes.dex" && fail "test code shipped in APK dex (LlamaLogicTest present)"
ok "dex entry classes"

# ---- assets: version injected, real UI present ----
unzip -q -o "$APK" assets/index.html assets/app.js -d "$tmp"
grep -q "verLine\">$VN · llama.cpp (MIT)" "$tmp/assets/index.html" || fail "verLine not injected"
grep -q "APP_VER=\"$VN\"" "$tmp/assets/app.js" || fail "APP_VER not injected"
grep -q 'id="pageServer"' "$tmp/assets/index.html" || fail "pageServer missing"
grep -aq 'AndroidBridge' "$tmp/assets/app.js" || fail "JS entry AndroidBridge missing"
grep -aq 'wsFetch' "$tmp/assets/app.js" || fail "JS entry wsFetch missing"
ok "assets (version + pages + JS entries)"

# ---- manifest components / processes / native-library (binary XML via aapt2 xmltree) ----
XMLTREE="$("$BT/aapt2" dump xmltree --file AndroidManifest.xml "$APK" 2>/dev/null)"
[ -n "$XMLTREE" ] || fail "aapt2 xmltree gave nothing"
echo "$XMLTREE" | grep -q "uses-native-library" || fail "uses-native-library missing"
echo "$XMLTREE" | grep -q "libOpenCL" || fail "libOpenCL native library missing"
echo "$XMLTREE" | grep -q "foregroundServiceType" || fail "foregroundServiceType missing"
echo "$XMLTREE" | grep -q "foregroundServiceType(0x01010599)=0x40000000" || fail "specialUse (0x40000000) foreground type missing"
echo "$XMLTREE" | grep -q "foregroundServiceType(0x01010599)=0x00000080" || fail "microphone (0x80) foreground type missing"
echo "$XMLTREE" | grep -q '":tts"' || fail ":tts process missing"
echo "$XMLTREE" | grep -q '":asr"' || fail ":asr process missing"
echo "$XMLTREE" | grep -q '":mcp"' || fail ":mcp process missing"
for comp in NotifAlarmReceiver SearchForegroundService SpeechForegroundService \
            SpeechAsrService RagForegroundService; do
  echo "$XMLTREE" | grep -q "$comp" || fail "manifest component missing: $comp"
done
ok "manifest components/processes/native-library"

# ---- native libs ----
unzip -q -o "$APK" 'lib/*' -d "$tmp" || fail "no lib/ in apk"
LIBDIR="$tmp/lib/arm64-v8a"
N=$(ls "$LIBDIR" | wc -l)
[ "$N" -ge 30 ] || fail "too few native libs: $N"
for required in libllamaserver.so libjnisrv.so libsherpa-onnx-jni.so \
                libOCLstub.so libllama-server-impl.so \
                libcdsprpc.so libc++.so libonnxruntime.so; do
  [ -f "$LIBDIR/$required" ] || fail "missing native lib: $required"
done
# v1.5.6 (vc276) renamed the llama.cpp backends to liblxgg-* (vc248: cpu/opencl/
# hexagon 改 liblxgg 前缀, bmoe-server 扫描隔离); v1.5.5 was libggml-opencl.so.
# Accept whichever the build carries.
OCLLIB=""
for cand in liblxgg-opencl.so libggml-opencl.so; do
  [ -f "$LIBDIR/$cand" ] && { OCLLIB="$cand"; break; }
done
[ -n "$OCLLIB" ] || fail "missing native lib: liblxgg-opencl.so / libggml-opencl.so"
ok "native libs count ($N) + required set ($OCLLIB)"

# ---- native closure invariants ----
RE=readelf
# the OpenCL backend must NEED libOpenCL.so and not the stub
"$RE" -d "$LIBDIR/$OCLLIB" | grep -q 'NEEDED.*\[libOpenCL\.so\]' \
  || fail "$OCLLIB missing NEEDED libOpenCL.so"
"$RE" -d "$LIBDIR/$OCLLIB" | grep -q 'libOCLstub' \
  && fail "$OCLLIB still references libOCLstub"
# libOCLstub SONAME must be libOpenCL.so
"$RE" -d "$LIBDIR/libOCLstub.so" | grep -q 'SONAME.*\[libOpenCL\.so\]' \
  || fail "libOCLstub SONAME not libOpenCL.so"
# jni shim chain
"$RE" -d "$LIBDIR/libjnisrv.so" | grep -q 'NEEDED.*\[libllama-server-impl\.so\]' \
  || fail "libjnisrv missing NEEDED libllama-server-impl.so"
# every non-HTP skel lib must be 16KB aligned (page-size rule); HTP skels are exempt
unaligned=$(python3 - "$LIBDIR" <<'PY'
import subprocess, sys, os, re
d = sys.argv[1]
bad = []
for f in sorted(os.listdir(d)):
    if not f.endswith('.so'):
        continue
    if f.startswith('libggml-htp-v') or f.startswith('lbmlibggml-htp-v') \
            or f.startswith('sbmggml-htp-v'):
        continue
    p = os.path.join(d, f)
    out = subprocess.run(['readelf','-l','-W',p], capture_output=True, text=True).stdout
    m = 0
    for line in out.splitlines():
        if not line.lstrip().startswith('LOAD'):
            continue
        # LOAD           0x000000 0x... 0x... 0x... 0x... R E 0x4000
        parts = line.split()
        if parts and parts[0] == 'LOAD':
            al = parts[-1]
            if al.startswith('0x'):
                v = int(al, 16)
                m = max(m, v)
    if m < 16384:
        bad.append('%s(%s)' % (f, hex(m)))
print('\n'.join(bad))
PY
)
[ -z "$unaligned" ] || fail "native libs not 16KB aligned: $(echo "$unaligned" | tr '\n' ' ')"
ok "native closure (OpenCL NEEDED/SONAME, jni chain, 16KB align)"

# ---- signature ----
"$BT/apksigner" verify "$APK" || fail "apksigner verify"
"$BT/apksigner" verify --print-certs "$APK" | grep -q "CN=PocketOrca Fork" \
  || fail "signer CN not our fork cert"
ok "signature (our cert)"

echo "VERIFY_OK"
