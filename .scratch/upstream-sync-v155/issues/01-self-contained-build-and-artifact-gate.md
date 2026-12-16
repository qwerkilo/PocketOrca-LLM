# 01: 自包含混合整包构建、自有签名与产物校验门

**What to build:** fork 维护者按文档准备好工具链后，用一条命令即可从 v1.5.5 源码基线得到一把自有证书签名的可安装 APK：Java 全量编译成 dex、assets 使用仓库文件、原生库与资源取自官方 v1.5.5 APK；构建在暂存目录完成，不改写已跟踪源码；外部依赖有固定获取/校验方式，取不到才用最小桩并明确记录；脚本末尾内置产物校验门，任何关键不变量失败即构建失败。

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] 从 v1.5.5 源码基线（commit `bc70aaf`，versionCode 223 / versionName 1.5.5）在暂存目录完成 Java 源码到 dex 的编译、assets（含四份界面/配置资产）使用仓库文件、原生库与资源从官方 v1.5.5 发布 APK 原样复制；仓库已跟踪源码与 assets 在构建前后无改动。
- [x] 外部编译依赖（jsoup、kotlin-stdlib、sherpa-onnx classes、shizuku、NanoHTTPD 2.3.1 补丁源、API 36 平台 jar）优先按固定版本与校验获取真实制品；GitHub 下载走 gh-proxy；确实取不到才用最小桩并记录桩范围、对应页面与真机回归要求；缺少必要依赖时构建立即失败并指明缺项。
- [x] 沿用上游编译/打包约束：NanoHTTPD 从源码编译而非从 jar 进 dex、javac 21 为内部类构造器生成的 `MethodParameters` 属性在 dex 前清理、manifest 组件/权限/进程（`:tts`、`:asr`、`:mcp`）不丢失。
- [x] 放弃密码未知的 `qwerkilo.jks`，用 keytool 新建自有签名证书，密钥与口令放在仓库外且不入库；产出的 APK 用该证书签名并通过 `apksigner verify`，所有后续自建版本沿用同一证书。
- [x] 包名保持 `com.dawoer.npullm`；初始 versionName 1.5.5、versionCode 223 从构建配置单一来源同步写入 manifest 与界面版本文本，后续可递增 versionCode。
- [x] 构建脚本末尾的产物校验门覆盖：包名与版本、dex 可启动类、manifest 前景服务类型/`uses-native-library`/NotifAlarmReceiver 等关键组件、assets 齐全与关键 JS 入口、原生库闭包/OpenCL 依赖/16KB 页对齐（HTP skel 例外）、签名有效；任一失败即构建失败。
- [x] 实际构建并产出基线自签 APK，通过全部门禁并记录路径、sha256、大小、签名证书；将真实构建/校验命令与换签名安装指引（先卸载官方 v1.5.5，应用内数据清空、外部存储模型文件保留）写入仓库文档；同步更新 `AGENTS.md`，注明上游 `scripts/build.sh`、`scripts/build-verify.sh` 硬编码作者路径、不可直接作为本 fork 命令。

## Answer

**命令（仓库根目录）**

```bash
bash scripts/fork-build.sh          # 构建 → build/fork/PocketOrca-LLM-v1.5.5-fork-vc223.apk，尾部 FORK_BUILD_OK
bash scripts/fork-verify.sh         # 产物校验门 → VERIFY_OK
bash scripts/test-fork-gate.sh      # 门自测：正品必须 PASS + 两个篡改副本必须 FAIL → GATE_TEST_OK
```

**产物**：`build/fork/PocketOrca-LLM-v1.5.5-fork-vc223.apk`，128,980,332 bytes，
sha256 `d791c4a385492cd8ad374ae07eefaafc104915cf00301cf67b1be2120adec016`（**可复现**：连续两次构建 sha 完全一致——`classes.dex` 与 `lib/*.so` 的 zip 条目时间戳已钉到 `@${SOURCE_DATE_EPOCH:-0}`），
证书 `CN=PocketOrca Fork`（SHA-256 `de9cee63…`）。产物路径 gitignored。

**依赖获取全部走真实制品、零桩**：jsoup 1.17.2 / kotlin-stdlib 1.9.24 / shizuku api+provider+aidl 从 Maven Central；sherpa-onnx 1.12.15 取 AAR 内 `classes.jar`（旧式 Kotlin data-class API，JVM release jar 是 Builder API、编译报错）；NanoHTTPD 2.3.1 sources.jar 编译并打 `tryUTF8` 回退补丁；android-36 平台 jar 从 dl.google.com 取。取不到即 `fail` 并指明缺项。工具链缓存在 `/root/.pocketorca-fork/toolchain`（仓库外、不入库）。

**修掉的坑**（已固化进脚本/校验，勿回退）：NanoHTTPD 校验必须查 `tryUTF8` 是否在 `.class` 而非注释标记；`MethodParameters` 只剥 `fi/iki/elonen`（app 自身类 d8 本就能处理），手写剥离器删属性必须回写 attribute count，否则 d8 报野索引 `ArrayIndexOutOfBoundsException`；box64 的 `nftw` 警告无害；sdcard 上 `chmod +x` 不生效，脚本一律 `bash scripts/...` 调用。

**装机**：先 `adb uninstall com.dawoer.npullm`（自有签名不能覆盖官方包，应用内数据清空、外部存储模型保留），再 `adb install`。

**文档**：真实命令、工具链依赖表、校验门覆盖清单、已知坑与装机指引见 `docs/fork-build.md`；`AGENTS.md` 与 `CONTEXT.md` 已同步，ADR-0006 status → implemented。
**装机验证不在本票范围**（属 ticket 05）。
