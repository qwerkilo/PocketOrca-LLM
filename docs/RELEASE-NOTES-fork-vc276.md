# PocketOrca-LLM fork v1.5.6（vc276）更新日志

本构建是**在 v1.5.6 官方源码上的 fork 重建**（ADR-0001/0002），不是对官方 APK 的补丁：Java 从源码编译、assets 用仓库文件、原生库从官方 APK 原样拷贝、资源由仓库 `res/` 生成（ADR-0006），自有证书签名（ADR-0005）。版本号 1.5.6，构建号 vc276。

## 一、上游 v1.5.6 合并（LiteRT 引擎）

- 上游 v1.5.6（合并提交 `4bb72a1`，上游 vc275）是**大版本升级**：新增第三推理引擎 **LiteRT**（`.litertlm` 模型，`LiteRtEngine`，后端 CPU/NPU/GPU）——与既有 bmoe/dspark/mtp 并列；128K/256K 上下文选项；TTS 流式重做；MOE 引擎选择 chip（`moeEngine`）。
- 上游把 llama.cpp 后端 `libggml-opencl.so` 改名为 `liblxgg-*`（bmoe 扫描隔离后），fork 校验门随之适配（先探 `liblxgg-opencl` 再探 `libggml-opencl`；16KB 对齐豁免扩到 v1.5.6 的三个 HTP 前缀）。
- **fork 硬化全部保留**：`app.js` = 上游第 1 行压缩块 + fork 可读重写（I18N 增补、思考强度 6 档、DSpark、联网搜索修复、`mdRenderInto`、`chatStreamBubble`/`onChatReasoning`/`onChatChunk`、`effortClamp`/`effortLearn`/`thinkEffHint`、`_wsNoResult`/`_wsNoteTxt`、`wsTimeout` 20s、参考文献复制 i18n）；`index.html` 补回 `#btnThink` 隐藏占位。

## 二、构建与签名

- **dex 改用 R8 9.6.3**：build-tools 34 自带 d8 8.2.2 读不了 LiteRT-LM SDK 的 Java 21 字节码（class v65）——`UnsupportedClassVersion`/NPE；R8 9.6.3 由 fork-build 自取并校验 sha1 `09090b58…`（`tools/r8/` 已 gitignore）。
- **LiteRT-LM 0.16.1 classpath**：`LiteRtEngine` 依赖 Google LiteRT-LM SDK（`com.google.ai.edge.litertlm`），0.16.1 与用法兼容（major v65、javac 21 可读）；jar 不在仓库内，fork-build 自取并接入逻辑门运行 CP。
- **MethodParameters 剥离**：d8 对带 null 名隐式 outer 构造参数的类抛 NPE（`Cannot invoke "String.length()"`）——两个来源都要剥：(1) 整个 `$BUILD/classes`（vc276 的 `speech/SpeechTts$StreamCb` 触发）；(2) LiteRT-LM 0.16.1 `classes.jar`（285 属性/72 类）。`tools/strip-methodparameters.py`。
- 产物：`PocketOrca-LLM-v1.5.6-fork-vc276.apk`，152,825,364 字节，SHA-256 `d8e7bfa90a8bf24f8ac8d5e1513efcfe3fbc08915a17f2c0f1e4eca00749f09e`。

## 三、启动卡住修复（b3a43cc）+ 桥回归加固

- **根因**：`index.html` 的 AndroidBridge stub 与原生 `startServer` 都是 18 参，但 line 1 minified `doStart` 只传 15 实参，缺的 3 参（effort/draft/pMin）本该由 fork 可读追加段的 `window.bridge` 拦截器补上——拦截器条件写死 `a.length===15`，而 `a` 含方法名、实际 `a.length===16`，条件永不匹配 → 3 参永不 push → Chromium JavaBridge 不补齐缺参，桥内 `apply()` 抛异常被 line 1 `bridge()` 的 catch 静默吞掉返回 `null` → 原生 `startServer` 从未执行 → 卡「启动中」+ app 内日志空。修复：`a.length===15` → `a.length===16`。
- **回归锁定**：`testVc276BridgeArgCount`（逻辑门 4 断言，双接线）+ `tools/bridge-args-check.py`（锁 `a.length === 1 + native_params − padding`，接入 qa-gate 第 10 缝）。
- **诊断可及性**（retro #1）：桥拦截器实参个数不符时 `console.warn`（经 `PoWebChrome.onConsoleMessage` 转发到 logcat，tag PoTts），不再零输出。

## 四、逻辑门与 qa-gate

- PC-JVM 逻辑门：**1864 passed, 0 failed**（含 `testVc276BridgeArgCount`）。
- 完整 qa-gate：**10/10 全绿**（新增第 10 缝 bridge-args）。
- 校验门 `fork-verify.sh`：badging/manifest/64 原生库/原生闭包不变式/16KB 对齐/签名全过（VERIFY_OK）。

## 安装

下载 `PocketOrca-LLM-v1.5.6-fork-vc276.apk`

- Android 12+，arm64。**与官方 v1.5.6 不同证书**：先卸载官方 `com.dawoer.npullm` 再装本 fork；应用内数据会清空，模型文件在外部存储不受影响。
- 文件大小 152,825,364 字节；SHA-256 `d8e7bfa90a8bf24f8ac8d5e1513efcfe3fbc08915a17f2c0f1e4eca00749f09e`。
- 装完到设置页确认版本号 1.5.6（构建号 vc276）；升级前先停各服务，升级后到服务页各「停 → 起」一次。
- 重点验收：LiteRT 引擎加载 `.litertlm`、TTS 流式、128K/256K 上下文、GPU 多模态不崩、MOE/DSpark 回归、思考强度 6 档、联网搜索。

GitHub 仓库：https://github.com/qwerkilo/PocketOrca-LLM
