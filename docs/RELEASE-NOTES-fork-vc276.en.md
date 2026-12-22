# PocketOrca-LLM fork v1.5.6 (vc276) Release Notes

This build is a **fork rebuild from the official v1.5.6 source** (ADR-0001/0002), not a patch of the official APK: Java compiled from source, assets from the repository files, native libraries copied verbatim from the official APK, resources generated from the repo's `res/` (ADR-0006), signed with our own certificate (ADR-0005). Version 1.5.6, build vc276.

## 1. Upstream v1.5.6 merge (LiteRT engine)

- Upstream v1.5.6 (merge commit `4bb72a1`, upstream vc275) is a **major upgrade**: a third inference engine **LiteRT** (`.litertlm` models, `LiteRtEngine`, CPU/NPU/GPU backends) alongside the existing bmoe/dspark/mtp slots; 128K/256K context options; TTS streaming rework; an MOE engine selector chip (`moeEngine`).
- Upstream renamed the llama.cpp backend `libggml-opencl.so` to `liblxgg-*` (after bmoe scan isolation); the fork verify gate adapted (probe `liblxgg-opencl` first, then `libggml-opencl`; the 16KB alignment exemption was extended to v1.5.6's three HTP prefixes).
- **All fork hardening preserved**: `app.js` = upstream line-1 minified block + the fork readable rewrite (I18N additions, 6 thinking-strength levels, DSpark, web-search fixes, `mdRenderInto`, `chatStreamBubble`/`onChatReasoning`/`onChatChunk`, `effortClamp`/`effortLearn`/`thinkEffHint`, `_wsNoResult`/`_wsNoteTxt`, 20s `wsTimeout`, reference-copy i18n); `index.html` restored the hidden `#btnThink` placeholder.

## 2. Build & signing

- **dex switched to R8 9.6.3**: build-tools 34's bundled d8 8.2.2 cannot read the LiteRT-LM SDK's Java 21 bytecode (class v65) — `UnsupportedClassVersion`/NPE; R8 9.6.3 is fetched and sha1-checked (`09090b58…`) by fork-build (`tools/r8/` is gitignored).
- **LiteRT-LM 0.16.1 classpath**: `LiteRtEngine` depends on the Google LiteRT-LM SDK (`com.google.ai.edge.litertlm`); 0.16.1 is compatible (major v65, javac 21 readable); the jar is not in the repo — fork-build fetches it and wires it into the logic-gate run CP.
- **MethodParameters stripping**: d8 throws NPE (`Cannot invoke "String.length()"`) on classes with a null-named implicit-outer `MethodParameters` attribute — both sources must be stripped: (1) the whole `$BUILD/classes` (vc276's `speech/SpeechTts$StreamCb` triggers it); (2) the LiteRT-LM 0.16.1 `classes.jar` (285 attributes / 72 classes). Via `tools/strip-methodparameters.py`.
- Artifact: `PocketOrca-LLM-v1.5.6-fork-vc276.apk`, 152,825,364 bytes, SHA-256 `d8e7bfa90a8bf24f8ac8d5e1513efcfe3fbc08915a17f2c0f1e4eca00749f09e`.

## 3. Startup-stuck fix (b3a43cc) + bridge regression hardening

- **Root cause**: `index.html`'s AndroidBridge stub and native `startServer` are both 18-arg, but line-1 minified `doStart` passes only 15 args; the missing 3 (effort/draft/pMin) were to be appended by the fork readable `window.bridge` interceptor — but the interceptor condition was hard-coded `a.length===15` while `a` includes the method name and is actually `a.length===16`, so the condition never matched and the 3 args were never pushed; Chromium's JavaBridge does not pad missing args, `apply()` throws inside the bridge and is silently swallowed by line-1 `bridge()`'s catch returning `null` → native `startServer` never ran → stuck on "starting" with an empty in-app log. Fix: `a.length===15` → `a.length===16`.
- **Regression locks**: `testVc276BridgeArgCount` (4 logic-gate assertions, double-wired) + `tools/bridge-args-check.py` (locks `a.length === 1 + native_params − padding`, wired as qa-gate seam 10).
- **Diagnostic reachability** (retro #1): the bridge interceptor now `console.warn`s on an arg-count mismatch (forwarded to logcat via `PoWebChrome.onConsoleMessage`, tag PoTts) instead of failing silently.

## 4. Logic gate & qa-gate

- PC-JVM logic gate: **1864 passed, 0 failed** (incl. `testVc276BridgeArgCount`).
- Full qa-gate: **10/10 green** (new seam 10, bridge-args).
- Verify gate `fork-verify.sh`: badging/manifest/64 native libs/native closure invariants/16KB alignment/signing all pass (VERIFY_OK).

## Install

Download `PocketOrca-LLM-v1.5.6-fork-vc276.apk`

- Android 12+, arm64. **Different certificate from official v1.5.6**: uninstall the official `com.dawoer.npullm` first, then install this fork; in-app data is cleared, model files on external storage are unaffected.
- Size 152,825,364 bytes; SHA-256 `d8e7bfa90a8bf24f8ac8d5e1513efcfe3fbc08915a17f2c0f1e4eca00749f09e`.
- After installing, confirm version 1.5.6 (build vc276) in Settings. If a service was running before the upgrade, stop and start each service once on the Server page.
- Key acceptance checks: LiteRT loading a `.litertlm` model, TTS streaming, 128K/256K context, GPU multimodal not crashing, MOE/DSpark regression, the 6 thinking-strength levels, web search.

GitHub: https://github.com/qwerkilo/PocketOrca-LLM
