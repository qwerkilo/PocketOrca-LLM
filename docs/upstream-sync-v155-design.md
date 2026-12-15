# 上游同步设计：PocketOrca-LLM v1.5.5 fork 重建

## Summary

本文档是 2026-12-15「上游更新了（v1.5.5）」grill 的定稿设计，自包含地记录重建 fork 的全部决策与依据：以 qwerkilo 上游 v1.5.5 源码（`bc70aaf`，versionCode 223）为基座做源码 fork（不再从官方 APK 反编译重打）；用混合整包构建（Java 从仓库源码全量编译成 dex，assets 用仓库文件，原生库与资源复制官方 APK，自建证书签名，自维护构建脚本）先带回四项旧行为修复并出第一个可装 APK，装机确认后再把 C 玻璃终端 UI 系统整套重建到 v1.5.5 的全部 11 个页面并再过一遍装机验收。本次 grill 没有绘制视觉原型（未触发 Visualize），无 visual 文件。

## Terms

上下文与文档地图见 [`CONTEXT.md`](../CONTEXT.md)，词汇表见 [`GLOSSARY.md`](../GLOSSARY.md)。本次 grill 引入并确认的词：

- **源码基线**：qwerkilo/PocketOrca-LLM 的 master，即上游 v1.5.5 源码（`bc70aaf`），四份资产与官方 APK 逐字节一致。_Avoid_: 上游仓库
- **旧定制**：v1.5.0 时期旧 fork 上的全部改动：C 玻璃终端 UI 系统、行为修复、`--alias` 补丁、测试套件与 ADR（磁盘上已无副本）。_Avoid_: 我们的补丁
- **混合整包构建**：Java 从仓库源码全量编译成 dex，assets 用仓库文件，原生库与资源复用官方 APK 原样，自建证书签名的一键出包方式。_Avoid_: 源码构建

## Why

用户只说了「上游更新了」并用 `@grill-docs-ui` 起设计问答。事实是：上游从旧 fork 的 v1.5.0 一路走到 v1.5.5，手机里 14:02 刚更新成官方 v1.5.5；而旧 fork 的整套工作区（`mod/` 补丁层、1010 断言测试套件、ADR、C 玻璃终端 UI）已不在磁盘上。官方新功能已经进包，但旧 fork 独有的体验在 v1.5.5 源码里仍然缺失（`--alias` 0 命中、搜索回答末尾不渲染参考文献来源块、搜索等待与原生超时错配），需要用源码 fork 把这些带回新版本，并重建已丢失的 UI 系统与工程设施。

## Locked decisions

每项 decisions 对应一份 ADR（`durable: true` 的问题）：

- **Q1 这次更新做到哪里 → 重建 fork**：以 v1.5.5 源码为基线，把旧定制按需带回，产出可装的新 APK。否定「只做评估后停」——只是清单拿不回旧体验；否定「不跟了」——放弃 `--alias`、来源列表等旧定制。见 [ADR-0001](../adr/0001-rebuild-fork-on-v155-source.md)。代价：基底跨 5 个版本、旧工作区从零重建。
- **Q2 以后以源码 fork 为基座吗 → 源码 fork**：改动提交在源码树，补齐可用构建脚本，上游更新走高版本 merge。否定「仍当 APK 补丁层」——旧流程正是 `IllegalAccessError` 的根源，Java 改动还得手写 smali；否定「混合（assets 改源码、Java 重打）」——两套流程并存。见 [ADR-0002](../adr/0002-source-fork-not-apk-patching.md)。代价：先补齐工具链，卡死再退到只改 assets / APK 补丁。
- **Q3 UI 系统重建到什么程度 → 整套重建**：把 C 玻璃终端系统重建并覆盖 v1.5.5 全部 11 个页面，先出原型评审，再逐页验收。否定「先核心后新页」——新页会与旧页两套语言；否定「不重建」——放弃旧 fork 唯一的视觉成果与已修排版问题。见 [ADR-0003](../adr/0003-full-glass-terminal-ui-rebuild.md)。
- **Q4 旧行为修复带回哪些 → 四项都带回，逐项先复核上游**：① `--alias <模型文件名>` 启动命令注入；② 搜索回答末尾参考文献来源块（编号对应正文 `[n]`，点击复制链接；纯 JS，不必带旧原生 UrlBridge）；③ 搜索等待延长到 20s、发送键显示「搜索中…」、原生单引擎超时 8s→3s；④ 移除启动 1.5s 自动测速与「测速」按钮。否定只带 ①② 或只带 ②——放弃搜索超时与测速卡顿修复。见 [ADR-0004](../adr/0004-bring-back-four-behavior-fixes.md)。复核结果：上游已自修的（重复 `#chatScroll`）不重复补；仍缺的（`--alias`、来源块、搜索 8s 等待/8s 引擎超时）按上表带回；测速按钮上游 v1.5.1 已称移出 JavaBridge 线程但仍存在，需真机验证后决定去留。
- **Q5 自建包怎么签、怎么装（原 Q7）→ 先试复用 `qwerkilo.jks`，失败则新建自有证书**：用户否定了推荐 A（直接新建）而选 B（先试复用 `/mnt/sdcard/NP/keystore/qwerkilo.jks`，不行再新建）。实际探测：该 keystore 密码未知（空密码与常见猜测均未通过），因此落入新建自有证书的兜底路线，以后各版沿用同一证书。安装时卸载官方 v1.5.5（应用内设置/缓存/Key 清空，外部存储的模型文件不受影响）。见 [ADR-0005](../adr/0005-own-signing-cert-uninstall-official.md)。
- **Q8 构建路线 → 混合整包构建**：Java 从仓库源码全量编译成 dex（补齐外部编译依赖：jsoup、kotlin-stdlib、sherpa-onnx classes、shizuku 从 Maven Central 或 GitHub 获取；NanoHTTPD 取 2.3.1 上游源并自行打 charset 补丁；取不到用最小桩），assets 用仓库文件，原生库与资源从官方 APK 原样复制，自建证书签名，自写自包含构建脚本（不追上游 `build.sh`）。否定「回官方 APK 打补丁」——源码只剩参考、Java 改动要手写 smali；否定「只做不动 Java 的前端包」——`--alias` 无限期推迟。见 [ADR-0006](../adr/0006-hybrid-whole-package-build.md)。

UI 重建的硬约束（旧 fork 规则，重录于 [ADR-0007](../adr/0007-glass-terminal-ui-rules-carried-over.md)）：玻璃终端视觉系统（6 档字号、4px 基准间距、display 身份锚点、红只用于停止/错误、渐变只给唯一主 CTA、深色单独设计、状态色只在三处、数字落位签名动效、宽屏左栏）；不引入网络字体/第三方库/WebGL/Canvas；保留全部 id/class；360px 起可用、双主题达标、触控 ≥44px、60fps、`prefers-reduced-motion`；每个 `var(--x)` 必须在 `<style>` 中有定义；命令预览只显示日志中真实 `[cmd]` 行；八维自检与三种降级层级验收（去色/6px 模糊/只看色块）。

## Routine choices

- **Q5 先后顺序 → 先行为修复、后 UI 重建**：先行为修复出可装 APK → 装机确认 → 再 UI 重建（11 页）→ 再出包 → 再装机确认。否定先 UI 后修复（旧体验晚到）、否定并行（出包互相堵）。代价是两次出包、两次装机验收。
- **Q6 测试与文档基建 → 精简回归网**：只给带回的定制写自动断言（`--alias`、来源块、搜索等待/发送键文案、测速去留等）+ 复跑上游自带校验（`scripts/build-verify.sh`、`LlamaLogicTest` 等），不重建旧 1010 断言 DOM 沙箱。代价：上游自身行为变化不在我们的网内，靠上游校验与逐页实机检查。
- **签名细节（承接 Q7）**：新建自有证书；自建包与官方包包名相同（`com.dawoer.npullm`）但签名不同，安装前卸载官方 v1.5.5；keystore 与口令不提交进 git。
- **实现级复核结论（承接 Q4，均为已验证事实）**：四项中 ① 仍缺（`--alias` 在 `app/src/main/java` 0 命中）→ 在 `LlamaServerManager` 的启动命令里注入 `--alias <模型文件名>`；② 仍缺（`wsParseSources`/参考文献来源块 0 命中）→ 纯 JS 解析搜索块并在回答气泡底部列出来源（编号对应正文 `[n]`，每行带 URL，点击复制链接，不新增原生桥）；③ 仍错配（JS `wsFetch` 等待 `8e3`=8s，`SearchService.CONNECT_TIMEOUT_MS`/`READ_TIMEOUT_MS`=8000ms）→ JS 等待 20s + 发送键显示「搜索中…」，原生单引擎超时 8s→3s；④ 启动自动测速已不在 v1.5.5（`wsSpeedTest` 只由按钮点击触发的 `setTimeout(...,10)` 调用），「测速」按钮与 `wsSpeedTest` 仍在（`btnSpeedTest` 于 `app.js`/`index.html` 各 2 处）→ v1.5.1 已把慢调用移出 JavaBridge 线程，先真机验证是否仍卡；仍卡则移除按钮与 `wsSpeedTest`，不卡则不重复打补丁。
- **旧 fork「对话留白」修复**：v1.5.5 `index.html` 中 `id="chatScroll"` 只有一个，上游已修，不再需要补丁。
- **UI 重建中要保留的旧装机反馈坑**（详见 ADR-0007）：抽屉 `flex-direction: column`、日志 `#log` 纯文本对比度、发送键不依赖未定义 token、`:focus-visible` 仅限交互元素。

## Verified facts

**上游仓库与基线**

- 工作目录是 `qwerkilo/PocketOrca-LLM` 的新 clone，默认分支 master，35 个提交，HEAD `bc70aaf`（2026-12-10 13:27:57 +0800，提交信息「Sync source to v1.5.5 (vc223): fix NPU startup on OnePlus 15 / Ace 6 ... build.sh VC=223」）。
- 工作树无已跟踪文件改动，只有未跟踪的 harness 文件（`.codegraph/`、`AGENTS.md`、`docs/agents/`）。
- 旧 fork 设施全部不在磁盘：`mod/`、`mod/patches.d/verify.list`、`.scratch/`、`CONTEXT.md`、`docs/adr/`、`upstream-apks/`、旧签名环境（`~/.annpu-sign.env`、旧证书）均找不到；全局搜索 `verify.list` / `engine.list` / `BASELINE.md` / `upstream-sync-*` / `verify-artifact.sh` / `reflink*` 无命中（只有 `/mnt/sdcard/NP/keystore/qwerkilo.jks` 一把 keystore）。
- v1.5.5 新增功能（官方发布与源码核对）：RAG :8082、语音 TTS/ASR :8084/:8085、MCP 29 工具 + 通知摘要推送、Hexagon 2.0、一加 15 NPU 启动修复、聊天持久化；`index.html` 有 11 个页面（`pageServer`、`pageChat`、`pageSettings`、`pageSearch`、`pageCli`、`pageRag`、`pageSpeech`、`pageAsr`、`pageMcp`、`pageOutbox`、`pageServices`），底栏仍是服务/Chat/设置三个。

**官方 APK 与设备**

- 官方产物 `/mnt/sdcard/Download/ABDM/Programs/PocketOrca-LLM-v1.5.5-release.apk`：`package com.dawoer.npullm`，versionCode 223，versionName 1.5.5，minSdk 29，targetSdk 36，compileSdk 36；sha256 `eed71cb5d9552f77547d3de60ed10173e19ecbf4b9bd5a93495cc31c4b1d57c9`。
- 手机 `/data/app/.../base.apk` 的 sha256 与上述官方 APK 完全一致（即 2026-11-29 那次更新装的就是 v1.5.5），包名 `com.dawoer.npullm`。
- 仓库 `app/src/main/assets/` 的 `index.html`、`app.js`、`engines.json`、`profiles.json` 用 `cmp` 验证与官方 APK 内 `assets/` 逐字节一致。`app.js` 为压缩后的单行资产（约 151 KB，`index.html` 约 110 KB）。

**源码规模与构建环境**

- Java 源码 115 个文件、约 38,224 行。
- 本机：JDK 21（javac/keytool）、Android SDK 仅 build-tools 34.0.0 与 android-34 平台、`aapt2`/`d8`/`apksigner` 可用、`apktool`/`jadx` 可用；Maven Central 可达；GitHub 经 gh-proxy 镜像可达。
- 上游 `scripts/build.sh` 依赖但仓库缺失：50+ 个 `patch-*.py` / `apply-*.py`（`app.js` 只提交最终成品）、`libs-vendored`（jsoup、kotlin-stdlib、sherpa-onnx classes、shizuku jar，以及 NanoHTTPD 补丁源码）、原生库暂存目录（`~/npu-llm-apk/mtp16-stage`、`bmoe-dist`、`vendor-libs-sherpa` 与 llama.cpp 源码）、android-36 的 `android.jar`、`~/.annpu-sign.env`；本机均不具备。
- `/mnt/sdcard/NP/keystore/qwerkilo.jks` 存在但用途不明、密码未知（空密码与常见猜测未通过）。

**行为修复相关的源码核对**

- `app/src/main/java` 全目录 `--alias` 0 命中；`LlamaServerManager` 无 alias 相关代码。
- `app.js`/`index.html` 中 `wsParseSources`、`wsRenderRefs`、`参考文献` 均 0 命中；不存在来源块渲染。
- `app.js` 搜索发起处 `window._wsTO=setTimeout(function(){window.wsTimeout()},8e3)` 即 8s 等待；`SearchService.java` 中 `CONNECT_TIMEOUT_MS = 8000`、`READ_TIMEOUT_MS = 8000`，多处在 HTTP 客户端上设置。
- `wsSpeedTest`/`btnSpeedTest` 仍在：`#btnSpeedTest` 的点击处理里 `setTimeout(function(){wsSpeedTest()},10)`，不是启动时调用；`docs/RELEASE-NOTES-v1.5.1.en.md` 记录「Fixed UI freeze: slow calls (speed test, inference end) moved off the JavaBridge thread」。
- `index.html` 中 `id="chatScroll"` 计数为 1（上游已修重复容器）。
- 上游自带校验设施：`scripts/build-verify.sh`、`scripts/build.sh`、Java `LlamaLogicTest`；无旧 fork 的 DOM 沙箱与 1010 断言套件。

## Risks

- **官方 dex 与我们编译的 dex 不等价**：官方 APK 的 Java 源码可能经过仓库外的 patch 脚本或不同编译配置；用仓库源码重编出的 dex 与官方可能行为有细微差异，且无法逐字节比对。缓解：先按上游校验 + 真机冒烟（启动服务、Chat、搜索、RAG、MCP 页面）验证；上游原生库原样复制以锁住原生行为。
- **外部编译依赖缺口**：sherpa-onnx classes、shizuku jar 等在 Maven 上未必有可直接编译的坐标，NanoHTTPD charset 补丁需自行复刻；若取不到，最小桩可能让 Speech/ASR 或 Shizuku 路径在运行时出错。缓解：优先从 GitHub 官方仓库/release 取真实制品；拿不到桩化的类要在文档中列出并真机回归对应页面。
- **`--alias` 改 Java 启动命令**：需真机确认服务端能接受该参数且不与其他参数冲突；影响模型名显示与对外 API。
- **测速去留依赖真机**：上游虽把慢调用移出 JavaBridge 线程，仍需在设备上看点击「测速」是否还会冻结足够久；若移除按钮，会少一个上游功能。
- **取消官方包会清应用内数据**：换签名必须卸载官方 v1.5.5，应用内设置、会话持久化、已存 Key 缓存会清空；模型文件在外部存储不受影响。用户需提前知悉。
- **UI 重建范围大且旧 CSS 丢失**：11 个页面要从规则文字重建，存在视觉回归与验收工时风险；硬约束（不改 id/class、无第三方库、双主题对比度、44px 触控）需逐页核对。
- **自维护构建脚本分叉**：不追上游 `build.sh`，上游后续更新时脚本与上游依赖变化会脱节，需在每次同步时重新对照。
- **精简回归网的盲区**：只钉带回定制的断言，上游自身行为变化与布局像素不在自动网内，依赖上游校验与逐页实机检查。

## Deferred

无。8 个问题全部 answering/accepted，无 deferred/reopened 问题。

（Q7 的「先试 `qwerkilo.jks`」已在实现前探测失败，按该选项的兜底新建证书，不属于 deferred。）

## Open threads

无。无未决 thread 讨论。
