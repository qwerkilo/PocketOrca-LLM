# 混合整包构建：Java 从源码编译，原生库与资源复用官方 APK

仓库的 `scripts/build.sh` 是上游作者自己机器的脚本，依赖仓库里根本没有的文件：50+ 个 `patch-*.py`/`apply-*.py`（`app.js` 只提交了最终成品）、`libs-vendored`（jsoup、kotlin-stdlib、sherpa-onnx classes、shizuku jar、NanoHTTPD 补丁源）、原生库暂存目录（`~/npu-llm-apk/mtp16-stage`、`bmoe-dist`、`vendor-libs-sherpa` 与 llama.cpp 源码）以及 android-36 的 `android.jar`。决定采用混合整包构建：Java 从仓库源码全量编译成 dex，assets 用仓库文件，原生库与资源从官方 APK 原样取用，自建证书签名，自写一份自包含构建脚本（不追上游 `build.sh`）。

**Status**: implemented (2026-12-16, ticket 01) — see `docs/fork-build.md` for the real commands, toolchain, gate coverage and install guidance. `scripts/fork-build.sh` (build) + `scripts/fork-verify.sh` (artifact gate) + `scripts/test-fork-gate.sh` (gate self-test) produce a signed APK at `build/fork/PocketOrca-LLM-v1.5.5-fork-vc223.apk`.

## Considered Options

- 回到官方 APK 打补丁（assets 直接替换，Java 小改用 smali 塞进官方 dex）——更省事，但源码只剩参考，改 Java 又要手写 smali。
- 先只做不动 Java 的行为修复出前端包——`--alias` 等需要 Java 的无限期推迟，路线问题没解决。

## Consequences

- 需要补齐外部编译依赖：jsoup、kotlin-stdlib、sherpa-onnx classes、shizuku 从 Maven Central 或 GitHub 取；NanoHTTPD 取 2.3.1 上游源并自行打 charset 补丁；取不到就用最小桩。
- 原生库不动（从官方 APK 原样复制），所以原生能力与官方一致；但若将来需要改原生，此路线不覆盖。
- 自维护构建脚本与上游 `build.sh` 分叉，上游再更新时要重新对照。
