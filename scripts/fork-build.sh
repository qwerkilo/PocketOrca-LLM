#!/usr/bin/env bash
#
# fork-build.sh — self-contained hybrid whole-APK build for the v1.5.6 fork.
#
# Route (ADR-0006, ticket 01):
#   - Java is compiled from app/src/main/java (Android 36 platform jar).
#   - assets use the repository's app/src/main/assets (version injected in a
#     staging copy, never the tracked files).
#   - native libs and resources are taken from the official v1.5.6 release APK
#     (lib/* only; resources.arsc and res/ come from aapt2 link of our res/).
#   - the result is signed with our own self-signed certificate (ADR-0005).
#
# The script is idempotent: every toolchain artefact is cached under
# $POCKETORCA_TOOLCHAIN (default /root/.pocketorca-fork/toolchain) and the
# keystore under /root/.pocketorca-fork. It never rewrites tracked source.
#
# Usage: scripts/fork-build.sh [--official-apk <path>]
#
# Env:
#   POCKETORCA_TOOLCHAIN   toolchain cache dir (default /root/.pocketorca-fork/toolchain)
#   POCKETORCA_BUILD_DIR   build staging dir (default /tmp/opencode/pocketorca-fork-build)
#   OFFICIAL_APK           upstream release APK to take native libs from
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO="$ROOT"
BT=/root/Android/Sdk/build-tools/34.0.0
TC="${POCKETORCA_TOOLCHAIN:-/root/.pocketorca-fork/toolchain}"
BUILD="${POCKETORCA_BUILD_DIR:-/tmp/opencode/pocketorca-fork-build}"
FORK_DIR=/root/.pocketorca-fork

# ---- version single source of truth (ticket 04: vc226 search timeouts 3s) ----
VC=276
VN=1.5.6

# ---- official upstream APK for native libs ----
OFFICIAL_APK="${OFFICIAL_APK:-/mnt/sdcard/Download/ABDM/Programs/PocketOrca-LLM-v1.5.6-release.apk}"

fail() { echo "FORK_BUILD_FAIL: $*" >&2; exit 1; }

mkdir -p "$TC/deps" "$FORK_DIR"

fetch() { # url out
  local url="$1" out="$2"
  [ -f "$out" ] && [ -s "$out" ] && return 0
  echo "  fetch $out"
  curl -sL --retry 3 --retry-delay 2 --max-time 300 -o "$out" "$url" \
    || fail "download failed: $url"
  [ -s "$out" ] || fail "empty download: $url"
}

extract_aar_classes() { # aar out.jar
  local aar="$1" out="$2"
  [ -f "$out" ] && [ -s "$out" ] && return 0
  local d
  d="$(mktemp -d)"
  (cd "$d" && unzip -q "$aar" classes.jar) || fail "extract classes.jar from $aar"
  cp "$d/classes.jar" "$out"
  rm -rf "$d"
}

strip_jar_method_parameters() { # jar — strip MethodParameters from a prebuilt jar's class files
  local jar="$1" d total
  [ -f "$jar" ] && [ -s "$jar" ] || return 1
  d="$(mktemp -d)"
  (cd "$d" && unzip -q "$jar") || { rm -rf "$d"; fail "unzip $jar"; }
  total="$(python3 "$ROOT/tools/strip-methodparameters.py" "$d" 2>/dev/null | sed -n 's/.*removed \([0-9]*\) attribute.*/\1/p')" \
    || { rm -rf "$d"; fail "strip $jar"; }
  (cd "$d" && zip -q -r "$jar.tmp" .) || { rm -rf "$d"; fail "rezip $jar"; }
  mv "$jar.tmp" "$jar"
  rm -rf "$d"
  echo "  strip-methodparameters: $jar ($total removed)"
}

bootstrap_toolchain() {
  echo "== toolchain: $TC =="
  # Android 36 platform jar
  if [ ! -f "$TC/android.jar" ]; then
    echo "  download android-36"
    fetch "https://dl.google.com/android/repository/platform-36_r02.zip" "$TC/deps/platform-36.zip"
    (cd "$TC/deps" && unzip -q -o platform-36.zip android.jar)
    mv "$TC/deps/android.jar" "$TC/android.jar"
    rm -f "$TC/deps/platform-36.zip"
  fi
  # jsoup / kotlin-stdlib
  fetch "https://repo1.maven.org/maven2/org/jsoup/jsoup/1.17.2/jsoup-1.17.2.jar" "$TC/deps/jsoup-1.17.2.jar"
  [ -f "$TC/jsoup-1.17.2.jar" ] || cp "$TC/deps/jsoup-1.17.2.jar" "$TC/jsoup-1.17.2.jar"
  fetch "https://repo1.maven.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/1.9.24/kotlin-stdlib-1.9.24.jar" "$TC/deps/kotlin-stdlib-1.9.24.jar"
  [ -f "$TC/kotlin-stdlib-1.9.24.jar" ] || cp "$TC/deps/kotlin-stdlib-1.9.24.jar" "$TC/kotlin-stdlib-1.9.24.jar"

  # sherpa-onnx classes.jar (from release AAR; API must match source, gated below)
  if [ ! -f "$TC/sherpa-onnx-1.12.15-classes.jar" ]; then
    SHERPA_AAR="$TC/deps/sherpa-onnx-1.12.15.aar"
    if [ ! -f "$SHERPA_AAR" ]; then
      # v1.12.15 asset id (from releases API assets[].id). Direct GitHub API
      # octet-stream is ~3.3 MB/s vs ~6 KB/s through gh-proxy; gh-proxy stays as fallback.
      curl -sL --retry 3 --retry-delay 2 --max-time 600 \
        -H 'Accept: application/octet-stream' \
        -o "$SHERPA_AAR" \
        "https://api.github.com/repos/k2-fsa/sherpa-onnx/releases/assets/307274104" \
        || fetch "https://gh-proxy.com/https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-1.12.15.aar" "$SHERPA_AAR"
    fi
    [ -s "$SHERPA_AAR" ] || fail "sherpa AAR empty"
    extract_aar_classes "$SHERPA_AAR" "$TC/sherpa-onnx-1.12.15-classes.jar"
  fi

  # shizuku api/provider/aidl classes.jar
  for spec in \
    "api/13.1.0/api-13.1.0.aar:shizuku-api-13.1.0.jar" \
    "provider/13.1.5/provider-13.1.5.aar:shizuku-provider-13.1.5.jar" \
    "aidl/13.1.5/aidl-13.1.5.aar:shizuku-aidl-13.1.5.jar"; do
    local rel="${spec%%:*}" out="${spec##*:}"
    local aar="$TC/deps/$(basename "$rel")"
    fetch "https://repo1.maven.org/maven2/dev/shizuku/${rel%/*}/${rel#*/}/$(basename "$rel")" "$aar"
    extract_aar_classes "$aar" "$TC/$out"
  done

  # LiteRT-LM SDK (v1.5.6 adds the LiteRT engine: LiteRtEngine/LiteRtServer import
  # com.google.ai.edge.litertlm.*). 0.16.1 is the version whose Backend/CPU/GPU
  # API matches the source — class file major v65 (javac 21 reads it); 0.21.0
  # does not. Compile-time only: the native libs ship inside the release APK.
  if [ ! -f "$TC/litertlm-android-0.16.1.jar" ]; then
    fetch "https://dl.google.com/android/maven2/com/google/ai/edge/litertlm/litertlm-android/0.16.1/litertlm-android-0.16.1.aar" \
      "$TC/deps/litertlm-android-0.16.1.aar"
    extract_aar_classes "$TC/deps/litertlm-android-0.16.1.aar" "$TC/litertlm-android-0.16.1.jar"
  fi
  # The 0.16.1 SDK jar is a prebuilt javac-21 artifact: 285 null-named implicit
  # outer MethodParameters attributes across 72 classes, which d8 8.2.2 dies on
  # (NPE in String.length). The app's own classes compile with --release 11 so
  # they never emit it; upstream build.sh strips only nanohttpd, but a prebuilt
  # SDK jar needs the same treatment. Stripped once, marker-gated.
  if [ ! -f "$TC/litertlm-android-0.16.1.jar.stripped" ]; then
    strip_jar_method_parameters "$TC/litertlm-android-0.16.1.jar"
    touch "$TC/litertlm-android-0.16.1.jar.stripped"
  fi

  # nanohttpd source (2.3.1) + utf8 fallback marker
  if [ ! -f "$TC/nanohttpd-src/fi/iki/elonen/NanoHTTPD.java" ]; then
    fetch "https://repo1.maven.org/maven2/org/nanohttpd/nanohttpd/2.3.1/nanohttpd-2.3.1-sources.jar" "$TC/deps/nanohttpd-2.3.1-sources.jar"
    (cd "$TC" && mkdir -p nanohttpd-src && (cd nanohttpd-src && unzip -q "$TC/deps/nanohttpd-2.3.1-sources.jar"))
  fi
  python3 - "$TC/nanohttpd-src/fi/iki/elonen/NanoHTTPD.java" <<'PY' || fail "nano marker"
import sys
p=sys.argv[1]
s=open(p,encoding='utf-8').read()
if 'vc205-utf8-fallback-from-src' not in s:
    if 'tryUTF8()' not in s:
        # apply upstream vc205 utf8 fallback patch (compile from source, not jar)
        old='        public boolean isMultipart() {'
        if old not in s: raise SystemExit('tryUTF8 anchor missing')
        s=s.replace(old, '        public ContentType tryUTF8() {\n            if (encoding == null) {\n                return new ContentType(this.contentTypeHeader + "; charset=UTF-8");\n            }\n            return this;\n        }\n\n'+old,1)
    marker='\n        // vc205-utf8-fallback-from-src: compiled from source with charset=UTF-8 fallback\n        public ContentType tryUTF8() {'
    s=s.replace('        public ContentType tryUTF8() {', marker,1)
    open(p,'w',encoding='utf-8').write(s)
print('ok')
PY

  # R8 9.6.3 D8 (upstream vc261): build-tools 34's d8 8.2.2 can't read the
  # LiteRT-LM SDK jar (Java 21 bytecode, class v65 — NPE/UnsupportedClassVersion
  # in the dex step); R8 9.6.3 handles v65+ and dexes all inputs in one pass.
  if [ ! -f "$ROOT/tools/r8/r8-9.6.3.jar" ]; then
    mkdir -p "$ROOT/tools/r8"
    fetch "https://dl.google.com/android/maven2/com/android/tools/r8/9.6.3/r8-9.6.3.jar" \
      "$ROOT/tools/r8/r8-9.6.3.jar"
  fi
  [ "$(sha1sum "$ROOT/tools/r8/r8-9.6.3.jar" | cut -d' ' -f1)" = "09090b588cf8f8d2c7dcf3a785db3a9c40d62d5c" ] \
    || fail "r8-9.6.3.jar checksum mismatch"

  # sanity: jars exist and are non-trivial
  for j in android.jar jsoup-1.17.2.jar kotlin-stdlib-1.9.24.jar \
           sherpa-onnx-1.12.15-classes.jar shizuku-api-13.1.0.jar \
           shizuku-provider-13.1.5.jar shizuku-aidl-13.1.5.jar \
           litertlm-android-0.16.1.jar; do
    [ -s "$TC/$j" ] || fail "missing $j in toolchain"
  done
  grep -q 'vc205-utf8-fallback-from-src' "$TC/nanohttpd-src/fi/iki/elonen/NanoHTTPD.java" \
    || fail "nanohttpd marker missing"
  [ -f "$OFFICIAL_APK" ] || fail "official APK not found: $OFFICIAL_APK"
}

strip_method_parameters() { # dir — delegate to the repo's proven tool (upstream build.sh uses it)
  python3 "$ROOT/tools/strip-methodparameters.py" "$1"
}

ensure_keystore() {
  local ks="$FORK_DIR/pocketorca-fork.keystore" env="$FORK_DIR/sign.env"
  if [ -f "$env" ]; then
    . "$env"
  else
    KS_PASS="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
    : > "$env"
    echo "export FORK_KS=\"$ks\"" >> "$env"
    echo "export FORK_KS_PASS=\"$KS_PASS\"" >> "$env"
    echo "export FORK_KEY_ALIAS=\"pocketorca-fork\"" >> "$env"
    chmod 600 "$env"
    . "$env"
  fi
  if [ ! -f "$ks" ]; then
    keytool -genkeypair -v -keystore "$ks" -storepass "$FORK_KS_PASS" \
      -keypass "$FORK_KS_PASS" -alias "$FORK_KEY_ALIAS" -keyalg RSA \
      -keysize 2048 -validity 10000 \
      -dname "CN=PocketOrca Fork, OU=dev, O=local, C=TW" >/dev/null 2>&1 \
      || fail "keytool genkeypair"
  fi
}

bootstrap_toolchain

CP="$TC/android.jar:$TC/jsoup-1.17.2.jar:$TC/sherpa-onnx-1.12.15-classes.jar:$TC/kotlin-stdlib-1.9.24.jar:$TC/shizuku-api-13.1.0.jar:$TC/shizuku-provider-13.1.5.jar:$TC/shizuku-aidl-13.1.5.jar:$TC/litertlm-android-0.16.1.jar"
DEPS_INPUTS="$TC/jsoup-1.17.2.jar $TC/sherpa-onnx-1.12.15-classes.jar $TC/kotlin-stdlib-1.9.24.jar $TC/shizuku-api-13.1.0.jar $TC/shizuku-provider-13.1.5.jar $TC/shizuku-aidl-13.1.5.jar $TC/litertlm-android-0.16.1.jar"

# ---- stage assets (never touch tracked files) ----
rm -rf "$BUILD"
mkdir -p "$BUILD/assets" "$BUILD/res" "$BUILD/classes" "$BUILD/dex" "$BUILD/lib/arm64-v8a"
cp -a "$REPO/app/src/main/assets/." "$BUILD/assets/"
cp -a "$REPO/app/src/main/res/." "$BUILD/res/"

echo "== inject version ($VN / vc$VC) into staged assets =="
sed -i "s#verLine\">[^<]*#verLine\">$VN · llama.cpp (MIT)#" "$BUILD/assets/index.html"
grep -q "verLine\">$VN · llama.cpp (MIT)" "$BUILD/assets/index.html" || fail "verLine inject"
sed -i -E "s#APP_VER=\"[^\"]*\"#APP_VER=\"$VN\"#" "$BUILD/assets/app.js"
grep -q "APP_VER=\"$VN\"" "$BUILD/assets/app.js" || fail "APP_VER inject"

# ---- frida-gadget instrumentation (FORK_GADGET=1 only; NEVER in the deliverable) ----
# Adds libfrida-gadget.so + config to lib/arm64-v8a and calls FridaGadget.load() as the
# first statement of MainActivity.onCreate. Used to attach a frida client over loopback
# without Root/Shizuku for on-device acceptance; the artifact is a -gadget.apk test copy.
if [ "${FORK_GADGET:-}" = "1" ]; then
  GADGET="$TC/frida-gadget-17.32.1.so"
  [ -f "$GADGET" ] || fail "frida-gadget missing: $GADGET"
  echo "== frida-gadget: stage patched java + inject lib =="
  rm -rf "$BUILD/jsrc"
  mkdir -p "$BUILD/jsrc"
  cp -a "$REPO/app/src/main/java/." "$BUILD/jsrc/"
  cp "$REPO/tools/gadget/FridaGadget.java" "$BUILD/jsrc/com/dawoer/npullm/"
  sed -i 's/        super.onCreate(savedInstanceState);/        com.dawoer.npullm.FridaGadget.load();\n        super.onCreate(savedInstanceState);/' \
    "$BUILD/jsrc/com/dawoer/npullm/MainActivity.java"
  grep -q 'FridaGadget.load()' "$BUILD/jsrc/com/dawoer/npullm/MainActivity.java" || fail "gadget inject into MainActivity"
  cp "$GADGET" "$BUILD/lib/arm64-v8a/libfrida-gadget.so"
  printf '%s' '{"interaction":{"type":"listen","address":"127.0.0.1","port":27042,"on_port_conflict":"fail","on_load":"resume"}}' \
    > "$BUILD/lib/arm64-v8a/libfrida-gadget.config.so"
  touch -d "@${SOURCE_DATE_EPOCH:-0}" "$BUILD/lib/arm64-v8a/libfrida-gadget.so" \
    "$BUILD/lib/arm64-v8a/libfrida-gadget.config.so"
fi

# ---- javac ----
echo "== javac =="
if [ "${FORK_GADGET:-}" = "1" ]; then
  SRC="$(find "$BUILD/jsrc" -name '*.java' | sort)"
else
  SRC="$(find "$REPO/app/src/main/java" -name '*.java' | sort)"
fi
# test code never ships in the APK dex (it is compiled separately for the logic gate)
SRC_DEX="$(echo "$SRC" | grep -v 'LlamaLogicTest.java')"
NANO="$(find "$TC/nanohttpd-src" -name '*.java' | sort)"
echo "  java sources: $(echo "$SRC_DEX" | wc -l) + nano $(echo "$NANO" | wc -l)"
javac --release 11 -encoding UTF-8 -cp "$CP" -d "$BUILD/classes" $SRC_DEX $NANO \
  || fail "javac"
[ -f "$BUILD/classes/com/dawoer/npullm/MainActivity.class" ] || fail "MainActivity.class missing"
[ -f "$BUILD/classes/fi/iki/elonen/NanoHTTPD.class" ] || fail "NanoHTTPD.class missing"
grep -Faq 'tryUTF8' "$BUILD/classes/fi/iki/elonen/NanoHTTPD.class" \
  || fail "NanoHTTPD compiled from jar (tryUTF8 missing; the utf8-fallback patch did not reach the class)"

echo "== logic test (PC JVM) =="
mkdir -p "$BUILD/logic-classes"
# test code + the fork LogicGate runner, compiled on their own; never in the dex
javac --release 11 -encoding UTF-8 -cp "$CP" -d "$BUILD/logic-classes" \
  $SRC $NANO "$REPO/tools/logic/LogicGate.java" || fail "logic javac"
[ -f "$BUILD/logic-classes/com/dawoer/npullm/LogicGate.class" ] || fail "LogicGate.class missing"
# test-libs/org-json.jar must precede android.jar so the real JSONObject wins over the SDK stub;
# jsoup is a real dependency of SearchService (parseBaiduSerp etc.) and must be on the run path too
(cd "$REPO" && java --add-opens java.base/java.lang=ALL-UNNAMED \
  -cp "$BUILD/logic-classes:$REPO/test-libs/org-json.jar:$TC/jsoup-1.17.2.jar:$TC/android.jar:$TC/litertlm-android-0.16.1.jar:$TC/kotlin-stdlib-1.9.24.jar" \
  com.dawoer.npullm.LogicGate) || fail "logic gate"

echo "== strip MethodParameters (javac 21 inner-class implicit-outer-param pitfall) =="
# Strips the whole app compile output, not just nanohttpd: the v1.5.6 TTS
# redo added SpeechTts$StreamCb (and the LiteRT SDK jar is a prebuilt javac-21
# artifact), and d8 8.2.2 crashes on any class whose non-static inner-class
# constructor carries a null-named implicit outer MethodParameters entry.
# The attribute only feeds reflection Parameter.getName(); removing it is safe.
strip_method_parameters "$BUILD/classes"
if javap -v -p "$BUILD/classes/fi/iki/elonen/NanoHTTPD\$ClientHandler.class" \
  | grep -q 'MethodParameters:'; then
  fail "MethodParameters still present in NanoHTTPD\$ClientHandler"
fi

echo "== jar classes =="
jar cf "$BUILD/classes.jar" -C "$BUILD/classes" .

echo "== d8 (R8 9.6.3) =="
java -cp "$ROOT/tools/r8/r8-9.6.3.jar" com.android.tools.r8.D8 --release \
  --lib "$TC/android.jar" --min-api 29 \
  --output "$BUILD/dex" "$BUILD/classes.jar" $DEPS_INPUTS \
  || fail "d8"
[ -f "$BUILD/dex/classes.dex" ] || fail "classes.dex missing"

echo "== aapt2 compile res =="
"$BT/aapt2" compile --dir "$BUILD/res" -o "$BUILD/res.zip" || fail "aapt2 compile"
[ -s "$BUILD/res.zip" ] || fail "res.zip empty"

echo "== aapt2 link =="
"$BT/aapt2" link -o "$BUILD/base.apk" -I "$TC/android.jar" \
  --manifest "$REPO/app/src/main/AndroidManifest.xml" \
  -A "$BUILD/assets" \
  --min-sdk-version 29 --target-sdk-version 36 \
  --version-code "$VC" --version-name "$VN" \
  "$BUILD/res.zip" || fail "aapt2 link"

echo "== add dex =="
touch -d "@${SOURCE_DATE_EPOCH:-0}" "$BUILD/dex/classes.dex"
(cd "$BUILD/dex" && zip -q "$BUILD/base.apk" classes.dex)

echo "== native libs from official APK =="
rm -rf "$BUILD/libx"
mkdir -p "$BUILD/libx"
unzip -q -o "$OFFICIAL_APK" 'lib/*' -d "$BUILD/libx" || fail "extract libs"
cp "$BUILD/libx/lib/arm64-v8a/"*.so "$BUILD/lib/arm64-v8a/"
[ -f "$BUILD/lib/arm64-v8a/libllamaserver.so" ] || fail "libllamaserver.so missing"
[ -f "$BUILD/lib/arm64-v8a/libjnisrv.so" ] || fail "libjnisrv.so missing"
[ -f "$BUILD/lib/arm64-v8a/libsherpa-onnx-jni.so" ] || fail "libsherpa-onnx-jni.so missing"
touch -d "@${SOURCE_DATE_EPOCH:-0}" "$BUILD"/lib/arm64-v8a/*.so
(cd "$BUILD" && zip -q -r base.apk lib)

echo "== zipalign =="
"$BT/zipalign" -f 4 "$BUILD/base.apk" "$BUILD/aligned.apk" || fail "zipalign"

echo "== sign =="
ensure_keystore
"$BT/apksigner" sign --ks "$FORK_KS" --ks-pass "pass:$FORK_KS_PASS" \
  --key-pass "pass:$FORK_KS_PASS" --ks-key-alias "$FORK_KEY_ALIAS" \
  --out "$BUILD/app-release.apk" "$BUILD/aligned.apk" || fail "apksigner sign"
"$BT/apksigner" verify "$BUILD/app-release.apk" || fail "apksigner verify"

OUT_APK="$REPO/build/fork/PocketOrca-LLM-v$VN-fork-vc$VC.apk"
if [ "${FORK_GADGET:-}" = "1" ]; then
  OUT_APK="$REPO/build/fork/PocketOrca-LLM-v$VN-fork-vc$VC-gadget.apk"
fi
mkdir -p "$(dirname "$OUT_APK")"
cp "$BUILD/app-release.apk" "$OUT_APK"
echo "== artifact: $OUT_APK =="
ls -la "$OUT_APK"
sha256sum "$OUT_APK" | awk '{print "sha256", $1}'
echo "FORK_BUILD_OK"
