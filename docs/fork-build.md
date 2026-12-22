# fork 自包含构建与产物校验（ADR-0006 落地，ticket 01）

本 fork 的构建路线是**混合整包构建**：Java 从仓库源码全量编译成 dex，assets 用仓库文件，
原生库从官方 v1.5.6 发布 APK 原样复制，资源（`res/` 与 `resources.arsc`）由仓库 v1.5.6 源码
`app/src/main/res/` 经 `aapt2 link` 生成（与官方 APK 内资源同源同版本），结果用**自有证书**签名。

上游 `scripts/build.sh` / `scripts/build-verify.sh` 硬编码作者机器路径
（`/home/dawoer/npu-llm-apk`、`~/llama-apk/sdk/...`、`~/.annpu-sign.env`），并需要仓库里没有的
`libs-vendored/`、`mtp16-stage/`、`bmoe-dist/` 与 `ocl-libs`——**不可作为本 fork 的构建命令**。

## 真实命令

```bash
# 1) 构建（幂等；工具链与证书缓存在 ~/.pocketorca-fork，构建在 /tmp 暂存目录完成）
bash scripts/fork-build.sh
# 产物: build/fork/PocketOrca-LLM-v1.5.6-fork-vc276.apk   （VC 随 ticket 递增，见脚本顶部 VC=）
# 尾部打印 FORK_BUILD_OK + sha256；任何关键不变量失败即失败（FORK_BUILD_FAIL）
# 构建内置 JVM 逻辑门禁（LogicGate）：全绿才继续，见下方「JVM 逻辑门禁」

# 2) 产物校验门（构建后、装机前必跑；PASS 才算可交付）
bash scripts/fork-verify.sh

# 3) 校验门自测（正反两向：真品必须 PASS，两个篡改副本必须 FAIL）
bash scripts/test-fork-gate.sh

# 4) 聚合质量门（出包后、装机前必跑；10 项全绿 = 可交付前提，见「聚合质量门」）
bash scripts/qa-gate.sh

# 5) 逻辑门正反自测（原样 → 全绿；篡改一处 → 门必红）
bash scripts/test-logic-gate.sh
```

当前产物（**可复现**）：

| 字段 | 值 |
|---|---|
| 路径 | `build/fork/PocketOrca-LLM-v1.5.6-fork-vc276.apk` |
| sha256 | `d8e7bfa90a8bf24f8ac8d5e1513efcfe3fbc08915a17f2c0f1e4eca00749f09e` |
| 大小 | 128,869,740 bytes（~123 MB） |
| 签名证书 | `CN=PocketOrca Fork, OU=dev, O=local, C=TW`（SHA-256 指纹 `de9cee63d8c2e7c41e61691309bdcb47df9cae2548b384ac85227b9034ddbf43`） |

连续两次构建 sha256 完全一致：`classes.dex` 与 `lib/*.so` 的 zip 条目时间戳钉到
`@${SOURCE_DATE_EPOCH:-0}`（aapt2 生成的 `res/`/`assets/`/manifest 本来就是固定 `1980-01-01`）。
源码或工具链不变时产物字节不变；改代码后 sha 会变，属正常。

## 环境变量（可选覆盖）

- `POCKETORCA_TOOLCHAIN`（默认 `/root/.pocketorca-fork/toolchain`）：依赖缓存目录。
- `POCKETORCA_BUILD_DIR`（默认 `/tmp/opencode/pocketorca-fork-build`）：构建暂存目录，每次清空。
- `OFFICIAL_APK`（默认 `/mnt/sdcard/Download/ABDM/Programs/PocketOrca-LLM-v1.5.6-release.apk`）：原生库来源。

## 版本号单一来源

`scripts/fork-build.sh` 顶部 `VC=233` / `VN=1.5.5`。经 `aapt2 link --version-code/--version-name`
注入 manifest，并 `sed` 注入 `assets/index.html` 的 `verLine` 与 `assets/app.js` 的 `APP_VER`。
后续迭代只递增 `VC`。

## 工具链与外部依赖

全部缓存在 `/root/.pocketorca-fork/toolchain`（仓库外、不入库；`deps/` 是下载物，顶层是最终输入）：

| 依赖 | 来源 | 备注 |
|---|---|---|
| `android.jar` | `dl.google.com/android/repository/platform-36_r02.zip` | API 36 平台 |
| `jsoup-1.17.2.jar` | Maven Central `org/jsoup/jsoup/1.17.2` | |
| `kotlin-stdlib-1.9.24.jar` | Maven Central `org/jetbrains/kotlin/kotlin-stdlib/1.9.24` | |
| `sherpa-onnx-1.12.15-classes.jar` | k2-fsa/sherpa-onnx GitHub release AAR → `unzip classes.jar` | **必须用 AAR 内旧式 Kotlin data-class API**；JVM `sherpa-onnx-v1.12.15.jar` 是 Builder API，编译报错 |
| `shizuku-api-13.1.0.jar` 等 | Maven Central `dev/shizuku/{api,provider,aidl}` AAR → classes.jar | |
| `nanohttpd-src/` | Maven Central `org/nanohttpd/nanohttpd/2.3.1` sources.jar | 编译时打 `charset=UTF-8` 回退补丁（`tryUTF8`，标记 `vc205-utf8-fallback-from-src`）；**从源码编译，不从 jar** |

> sherpa-onnx AAR（38 MB）用 GitHub API asset 端点直连下载（`Accept: application/octet-stream`，
> `repos/k2-fsa/sherpa-onnx/releases/assets/307274104`，实测 ~3.3 MB/s），gh-proxy 仅 ~6 KB/s 作兜底。
> 大 release 附件走 API asset id，gh-proxy 只在 api.github.com 也慢时兜底。

## 自有签名（ADR-0005）

- 密钥/口令在仓库外：`/root/.pocketorca-fork/pocketorca-fork.keystore` + `sign.env`
  （`FORK_KS` / `FORK_KS_PASS` / `FORK_KEY_ALIAS=pocketorca-fork`，600 权限）。
- 放弃密码未知的 `qwerkilo.jks`；所有后续自建版本沿用同一证书，可同证书覆盖安装（无需卸载）。

## 产物校验门覆盖（fork-verify.sh）

1. badging：包名 `com.dawoer.npullm`、versionCode/versionName、launchable-activity。
2. dex：`MainActivity` / `ServerService` 类存在；**测试代码不进 APK**（`LlamaLogicTest` 不得出现在 dex）。
3. assets：`verLine`/`APP_VER` 版本注入、`pageServer`、JS 入口 `AndroidBridge`/`wsFetch`。
4. manifest：`uses-native-library libOpenCL`、`foregroundServiceType`（specialUse `0x40000000` +
   microphone `0x80`）、`:tts`/`:asr`/`:mcp` 进程、NotifAlarmReceiver / Search / Speech / Rag 组件。
5. 原生库：≥30 个、必需集（llamaserver/jnisrv/sherpa-onnx-jni/ggml-opencl/OCLstub/llama-server-impl/cdsprpc/c++/onnxruntime）。
6. 原生闭包：`libggml-opencl` NEED `libOpenCL.so` 且不引用 `libOCLstub`、`libOCLstub` SONAME=`libOpenCL.so`、
   `libjnisrv` NEED `libllama-server-impl.so`、非 HTP-skel 库 16KB 页对齐。
7. 签名：`apksigner verify` 且证书 CN 为本 fork 证书。

## JVM 逻辑门禁（build 内置，ticket 02 起）

`fork-build.sh` 在 `== logic test (PC JVM) ==` 步骤里把主源 + `LlamaLogicTest` + `tools/logic/LogicGate.java`
编译到独立目录并运行 `LogicGate`（类路径：`logic-classes:test-libs/org-json.jar:android.jar`，
**test-libs/org-json.jar 必须在 android.jar 之前**，否则真实 `JSONObject` 被 SDK stub 抢走）。

- 只跑**不依赖作者机器文件**的纯逻辑测试（命令构建、splitArgs、ring buffer、streamers、bmoe、
  内存告警、量化白名单、本 fork 的 `testVc224`）；上游其余 80+ 个测试读 `patch-vc*.py`、
  `app.js.pristine`、根目录 `build.sh`/`build-verify.sh`、`vendor-libs/*.so`——本仓库不发布这些，
  不纳入门禁（见 `LogicGate.java` 头部注释）。
- 每次构建都跑，任一失败即 `FORK_BUILD_FAIL`。`LlamaLogicTest.java` 与 `LogicGate.java` 只编译进
  `logic-classes`，**从不进 APK dex**（fork-verify.sh 守着）。
- 版本号变更后：新增 `testVcNNN()` 并把 `testVcNNN();` 加进 `LlamaLogicTest.main()` 与 `LogicGate`
  （上游惯例：`build.sh` grep `testVcNNN();` 标记）。

**手动跑一次（最小可跑例子）**——`ROOT`/`TC` 必须在 **source 之前**定义（`logic-gate.sh` 在 source 时
就用它们算 `LOGIC_GATE_RUN_CP`/`LOGIC_GATE_GATE_SRC`，事后定义会得到 `/tools/logic/LogicGate.java`
这类空根路径）；单步是 `run_logic_gate "$BUILD"`（内部先 `logic_gate_compile` 再 `logic_gate_run`）：

```bash
ROOT=$PWD TC=/root/.pocketorca-fork/toolchain BUILD=/tmp/opencode/v156-gate bash -c '
  source scripts/lib/logic-gate.sh
  rm -rf "$BUILD"; mkdir -p "$BUILD"
  run_logic_gate "$BUILD"
'   # 期望输出尾行 LOGIC_GATE_RESULT: N passed, 0 failed
```

## 浏览器行为测试缝（无头 Chromium，ticket 03 起）

纯前端行为（assets 里的 `index.html` + `app.js`）不进 APK 的 dex 逻辑门，所以另有一条缝：
用 Playwright 无头 Chromium 加载**真实的** `app/src/main/assets/index.html` + `app.js`
（页面加载前注入 `AndroidBridge` stub 与可控剪贴板/execCommand 间谍），驱动真实的
`chatSend` / `onWsResult` / `wsTimeout` / `onChatDone` / 点击路径做断言。

```bash
# 首次装依赖（浏览器用本机 ms-playwright 缓存里的 Chromium，不重新下载）
npm install --prefix /tmp/opencode/pw playwright-core
# 联网搜索「参考文献」块（ticket 03，26 断言）
node tools/chat-refs-test.mjs
# 联网搜索 20s 等待 / 发送键反馈 / 重复发送拒绝 / 成功-失败-超时分支（ticket 04，17 断言）
node tools/chat-search-test.mjs
# 顺带出一张证据截图
SHOT=/tmp/opencode/refs-shot.png node tools/chat-refs-test.mjs
```

- 共享启动逻辑（stub 注入、真实 assets 静态服务、断言计数）在 `tools/harness.mjs`；
  新增前端行为测试时加一个 `tools/chat-*-test.mjs`，在里面加断言段
  （`ok()` / `eq()` 计数，任一失败即退出码 1）。
- `playwright-core` 不在本机时可用 `PW_CORE_DIR=/path/to/dir` 指向含 `node_modules` 的目录。
- 与 `fork-build.sh` 的逻辑门互补：逻辑门验 Java 宿主行为，这条验 WebView 前端行为。

## 聚合质量门（qa-gate.sh，spec q12/q14）

`scripts/qa-gate.sh` 把 10 个校验项**串行聚合**成一条命令（任一非 0 → exit 1；全绿 → exit 0 +
`QA_GATE_RESULT: N/10 passed`）：

| # | seam | 内容 | 独立运行前提 |
|---|---|---|---|
| 1 | logic-gate | **轻量** PC-JVM 逻辑门（javac + java，不跑 fork-build；classpath 同 fork-build 的逻辑门步骤） | 工具链就绪 |
| 2 | fork-verify | 产物校验门（13 类不变量） | APK 已出 |
| 3 | test-fork-gate | 校验门正反自测（真品 PASS + 篡改副本 FAIL） | APK 已出 |
| 4 | playwright | 4 条无头 Chromium 行为缝（refs 28 / search 23 / reasoning 38 / md 27 断言） | playwright-core + ms-playwright Chromium |
| 5 | site-audit | 66 组合八维审计（0 HARD 才过） | 同上 |
| 6 | i18n-audit | 无**新增**缺键（已知基线 `I18N_BASELINE=33`，原始 audit 本就 exit 1，故按基线比对） | node |
| 7 | shellcheck | `scripts/*.sh` + `scripts/lib/*.sh` 在 severity=error（0 error 才过；工具缺失 → SKIP，不判失败） | shellcheck（可缺） |
| 8 | test-logic-gate | 逻辑门正反自测（真品 PASS + 篡改副本 FAIL，throwaway 树） | 工具链就绪 |
| 9 | test-wiring | 漏接线检测门正反自测（main() 独有测试判红、全接线判绿） | python3 |
| 10 | bridge-args | JS→native 桥实参个数不变量（`tools/bridge-args-check.py` 锁 `a.length === 1 + native_params − padding`；vc276 卡「启动中」根因） | python3 |

- **出包后、装机前独立运行**（q14）：不接进 `fork-build.sh`，不阻塞出包；Java 侧不变量
  仍由 fork-build 内联逻辑门守着，UI 侧校验挡在出包之后、不会毁掉一个能装好的包。
- **质量报告是交付前证据**：装机验收前必须见到 qa-gate 全绿（设计 q5/q13，缓解 q14 的
  流程约定依赖）。
- 环境变量：`I18N_BASELINE`（缺键基线，默认 33）、`POCKETORCA_TOOLCHAIN`、`POCKETORCA_BUILD_DIR`、
  `PW_CORE_DIR`（playwright-core 目录，默认 `/tmp/opencode/pw`）。可选首个参数 = APK 路径。
- **逻辑门正反自测** `scripts/test-logic-gate.sh`：正向跑原样逻辑门（应 1864/0 PASS），
  反向在临时副本给 `LogicGate.main()` 注入一个抛异常的 `run("tamperedSelfTest", …)`、
  只重编译该副本并让它遮蔽真实类（classpath 前置），跑门应 FAIL（非 0 + `FAIL tamperedSelfTest`）；
  篡改只在 throwaway 树，从不碰跟踪文件。证明门不会无理由绿灯。
- **漏接线自测** `tools/test-logic-gate-wiring.sh`：给 `main()` 加一个只进 main() 的
  `testVc999Selftest` → `logic-gate-wiring-check.py` 判红（exit 1）；同方法再接进
  `LogicGate.run()` → 判绿（exit 0）。证明漏接线检测门是真的，两条自测都已进 seam 8/9。

## 已知坑（都已写进脚本/校验，勿回退）

- **NanoHTTPD 必须从源码编译**：`tryUTF8` 存在于 `.class` 而非注释标记（注释不落 class）；
  校验用 `grep -Faq tryUTF8 NanoHTTPD.class`。
- **MethodParameters 只剥 `fi/iki/elonen`**：javac 21 给非静态内部类构造器输出空参数名的
  `MethodParameters`，d8/R8 8.2.2 无 null 防御会崩。用 `tools/strip-methodparameters.py`
  （上游 build.sh 同款）只剥 nanohttpd，**不碰 app 自身类**（app 类 d8 本就能处理）；
  手写剥离器删属性必须回写 attribute count，否则 d8 报野索引 ArrayIndexOutOfBounds。
- **box64 `nftw` 警告是无害的**：aapt2/zipalign x86_64 在 ARM 上经 box64 跑会打
  `Symbol nftw not found` 警告，但功能正常（已用实际 compile/link/zipalign 验证）。
- **`chmod +x` 在 sdcard 文件系统不生效**：本仓库在 /mnt/sdcard，脚本不可执行位不持久，
  一律用 `bash scripts/...` 调用。
- **`window.bridge` 拦截器计数必须含方法名（vc276 启动卡死根因，b3a43cc）**：
  `bridge("startServer", …15 实参)` 的 `arguments.length` 是 **16**（含 `"startServer"` 方法名），
  不是 15。fork 追加段（app.js 行 216）的拦截器条件若按「方法名后的实参数」写
  （`a.length===15`），条件永不匹配 → 补参（思考强度 / DSpark drafter / p-min）永不 push →
  原生 18 参 `startServer` 从未执行 → UI 卡「正在启动」、app 内日志空（无 `[cmd]`/`[health]`/`[kv]`）。
  Chromium JavaBridge 不补齐缺参：桥内 `apply()` 抛异常被 line 1 `bridge()` 的 catch 吞掉返回
  null，任何桥接错误都静默（真机验证：15 参→`null`，18 参→`{"ok":true}` 且 state→starting）。
  修复：条件写 `a.length===16`。**勿回退**：拦截器计数含方法名，且桥接参数变动必须按
  「含方法名的数组长度」重算。

## 装机指引（自有签名，ADR-0005）

```bash
# 1) 卸载官方 v1.5.6（不同签名不能覆盖安装；应用内数据清空，外部存储模型文件保留）
adb uninstall com.dawoer.npullm
# 2) 安装本 fork 包
adb install build/fork/PocketOrca-LLM-v1.5.6-fork-vc276.apk
```

应用内设置（服务器地址、模型配置等）会清空，需重新配置；`/sdcard/.../models` 下的模型文件不受影响。

**本机（无 adb 的 appShell 设备）用 NP MCP 装机**：`np_apk_verify_dex`（须 verdict=go）→
`np_apk_install`（confirm=true，system 后端弹系统安装框，用户点安装）→ `np_apk_launch`（confirm=true）。
装机验收记录见 `.scratch/upstream-sync-v155/acceptance-vc232-install.md`。

**NP MCP 两条前置（本次实测踩过）**：
- **`apkPaths` 必须用 app 可见形式 `/sdcard/Download/...`**；仓库真实挂载 `/mnt/sdcard/...`
  对 NP Manager **不可见**，会报 `FILE_NOT_FOUND`。
- **NP Manager App 须先打开**，否则 MCP 连接 `ECONNREFUSED`（App 未运行属正常）。
