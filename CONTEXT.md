# CONTEXT — PocketOrca-LLM fork

## 是什么

`qwerkilo/PocketOrca-LLM` 的源码 fork，目标是给自己的手机出可长期覆盖升级的自建 APK。
基底是上游 v1.5.5 源码（commit `bc70aaf`，versionCode 223 / versionName 1.5.5，`com.dawoer.npullm`）。
词汇表见 [`GLOSSARY.md`](./GLOSSARY.md)。

## 当前状态（2026-12-16）

- 上游 v1.5.5 官方包已装在设备上（sha256 `eed71cb5…`，签名 ANNPU-LM）。
- 旧 v1.5.0 fork 的工作区、补丁层、测试套件与 ADR 已不在本机磁盘上；本仓是一份干净的 v1.5.5 起点。
- 重建方案已通过 grill 定稿：
  - 设计文档：[`docs/upstream-sync-v155-design.md`](./docs/upstream-sync-v155-design.md)
  - 决策记录：[`docs/adr/`](./docs/adr/): 0001 重建 fork、0002 源码 fork、0003 全站 UI 重建、0004 四项行为修复、0005 自建证书与安装方式、0006 混合整包构建、0007 玻璃终端 UI 规则（重录）
- 已完成 **ticket 01**（自包含混合整包构建 + 自有签名 + 产物校验门）：`bash scripts/fork-build.sh` → `fork-verify.sh`（VERIFY_OK）→ `test-fork-gate.sh`（GATE_TEST_OK），产出自有证书签名的 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc223.apk`。构建/工具链/装机细节见 [`docs/fork-build.md`](./docs/fork-build.md)。尚未装机（ticket 05）。
- 已完成 **ticket 02**（推理启动命令注入 `--alias <模型文件名>`，vc224）：`LlamaServerManager.buildCommand` 在 `--host/--port` 前注入 `--alias <模型 basename>`（profile/extraArgs 已带 `--alias` 则不重复）；构建内置 JVM 逻辑门禁（`LogicGate`，ticket 02 起）跑 25 个纯逻辑测试 + `testVc224`，260 断言全绿；产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc224.apk`（sha256 `221c315f52d1f2cf43b79d59d138f7fc34ec1697b5100b99236aa3d4d9cbd6bf`，可复现），校验门与门自测通过。真机验证模型别名生效在 05 首次装机验收中确认。下一步：ticket 03（参考文献来源块）。
- 已完成 **ticket 03**（联网搜索回答底部参考文献来源块，vc225）：纯 JS `wsParseRefs` 从发给模型的同一份搜索块（LF/CRLF、多来源、跳过缺 URL 条目）解析 `{编号,标题,URL}`；`wsRenderRefs` 在回答气泡底部渲染「参考文献」区（编号/标题/URL、≥44px 触控），仅本轮来源、不串到更早气泡；点击复制 URL 并 toast「链接已复制」，失败走 `fallbackCopy` 兜底、绝不导航，不新增原生桥。i18n 补 `参考文献`/`链接已复制` 的 zh-TW/en。新建无头 Chromium 行为测试缝 `tools/chat-refs-test.mjs`（真实 assets + AndroidBridge stub，26 断言，含截图）。构建内置 JVM 逻辑门 260 断言全绿；产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc225.apk`（sha256 `107b4bb3bd1ed9a8c41842fe892b7a83003fad91be868f9fb3adc3d5e43c60db`，可复现），校验门与门自测通过，i18n 审计相对改动前无新增缺失键。真机确认来源行外观与点击复制在 05 首次装机验收中。下一步：ticket 04（搜索等待 20s / 发送键反馈 / 原生 3s 超时）。
- 已完成 **ticket 04**（联网搜索等待 20s、发送键反馈、原生 3s 超时，vc226）：JS 搜索等待 `8e3→2e4`；等待中发送键显示「搜索中…」（`wsSetSearch` 外包一层只在真实状态变化时改 `#btnChatSend` 文案，结束后按流式状态恢复「停止/发送」）；重复发送被拒（只 toast「搜索中…」、不重发 `wsFetch`）且聊天输入保留；成功注入来源块并渲染参考文献（03 不回归），失败/超时直接发送并 toast「搜索失败/超时，直接发送」、不注入来源。原生 `SearchService.CONNECT_TIMEOUT_MS`/`READ_TIMEOUT_MS` 8s→3s（单一常量，`testVc226` 钉住 3000）。`tools/harness.mjs` 抽出共享启动逻辑，新缝 `tools/chat-search-test.mjs`（17 断言：20s 计时捕获、按钮文案、重复发送拒绝+输入保留、成功/失败/超时分支）；逻辑门 260→263 断言全绿；产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc226.apk`（sha256 `f521de38e4faecec988cae14caedbb31fc78752117fdbe9d08e800f9eab8c202`，可复现），校验门与门自测通过，i18n 审计无新增缺失键（基线存 `.scratch/upstream-sync-v155/i18n-baseline.txt`，34 个既有缺键）。真机验证 20s 等待与 3s 超时在 05 首次装机验收中。下一步：ticket 05（行为修复版出包与首次装机验收，含测速实测）。
- 已完成 **ticket 05/06**（首次装机验收 + 测速决策，vc226）：经 Frida-gadget 真机自动化验收（设备无 Root/Shizuku，FORK_GADGET=1 构建 + 17.32.1 gadget 按 pid 附加），ticket 02 由引擎日志 `[cmd] … --alias Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf … --device HTP0 --jinja` + `[health] OK` 确认；ticket 04 原生 3s 超时真机生效（DuckDuckGo/Wikipedia 封顶 ~3007/3009ms）；**测速按钮保留**（`Bridge.wsSpeedTest` 是 vc148 重构，只 `new Thread(Vc148SpeedWorker).start()` 即返回 11ms，测量在工作线程，JS 线程不阻塞）；证据 `.scratch/upstream-sync-v155/acceptance-vc226-gadget.md`，提交 `3794120`。
- 已完成 **ticket 07**（玻璃终端原型选型，2026-12-17）：用户选 **B 玻璃卡片**（墨灰中性 ramp + 单绿 accent + 三档文本角色 + 18px 圆角/12px 控件 + 遥测内联 stats 20px tabular + 左栏 + 居中 760 + 强调 600/正文 400；原型 `.scratch/upstream-sync-v155/prototype/glass-terminal/`），经 unslop 九遍工艺清理（紫蓝 hue 渐变 CTA→绿色单色、状态点光晕→3px 环、大写字距→句首无字距、`✓/✗`→`OK/FAIL`）。提交 `8d250af`。
- 已完成 **ticket 08**（设计系统 + 外壳 + Server 页，vc227）：设计系统 token（墨灰中性 + 单绿 accent + 三档文本角色 + 6 档字号/400/600 + 4px 间距 + 四档圆角 + 红只停止/错误 + 渐变只唯一 CTA + 浅/深双主题）、响应式外壳（`#navrail` ≥900px 左栏 + 内容 760 居中、窄屏底栏药丸、顶栏状态胶囊 + 主题切换）、Server 页端到端重建（ptitle「服务」+ 状态胶囊 + 遥测内联真实 mono-data + 命令预览只显示日志真实 `[cmd]` 行无则隐藏 + 地平线 + 日志 › + 唯一 CTA 渐变 + 红色停止 + 数字落位动效 600ms/状态点脉冲三次/reduced-motion 直接到位）。数据决策 A：只用真实 mono-data、不放假数字（无 NPU 遥测源，记忆 #536）。新增 `tools/server-shot.mjs` + 证据 `.scratch/upstream-sync-v155/evidence/t08-server/`（17 张含 360px）；行为测试 26+19 全绿、i18n 无新增缺键；产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc227.apk`（sha256 `bab23807675fc58f0f24291feab62a0443d0d2a6476f40dec17b76351cf74ca1`，可复现），校验门与门自测通过。顺带修 ticket 06 引入的回归：`fork-build.sh` 的 `FORK_GADGET` 在非 gadget 路径触 `set -u` 未绑定 → 改 `${FORK_GADGET:-}`。
- 已完成 **ticket 09**（Chat 页，vc228）：Chat 页端到端纳入玻璃终端系统——ptitle「对话」+「本地推理」副题（display 级身份锚点）、`#pageChat { overflow:hidden }` + 气泡内滚、气泡同一尺度（`--fs-b`/1.6、`--r-btn`、user=次面卡右/assistant=卡左）、思考块（`--fs-m`/左侧 hairline/暗文）、参考文献区（标签句首无字距）、Composer 玻璃卡片（`margin-top:auto` 锚底）与发送键三态。发送键三态走 `MutationObserver` 跟随真实 `textContent`：`T("停止")`→`.stop` 红、`T("搜索中…")`→`.searching` 暗、其余→`.cta` 绿渐变（不再靠推断），图标按钮 40→44px、`#chatInput`/`#btnChatSend` ≥44px、360px 无溢出/无重叠（程序化检查 PASS）。**空态补全**：上游 `app.js` 本有 `$("chatEmpty").remove()` 但 `index.html` 从无该元素，本次补上居中提示（钉住「首条消息前存在、后移除」）。**Markdown 发现**：上游气泡是 `textContent` 纯文本 `pre-wrap`，不渲染 Markdown，故只把正文纳入同一尺度、不新增渲染器。新缝 `tools/chat-shot.mjs` + 证据 `.scratch/upstream-sync-v155/evidence/t09-chat/`（17 张含空态）；行为测试 chat-refs 26→28（+2 空态）、chat-search 19→23（+4 发送键三态）全绿，i18n 审计 34 基线缺键无新增（新键「对话/本地推理/输入消息开始对话」已进静态 I18N 字典）。产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc228.apk`（sha256 `eaa25e22498128ea1b3e3d2fec52e30501e998d981495511fc5597c6b05dabc5`，可复现），逻辑门 263/0、校验门与门自测通过。下一步：ticket 10（Settings/Search/CLI 页）。

## 待办顺序（已定）

1. 行为修复点名与构建工具链（混合整包构建脚本、外部编译依赖、自建 keystore）→ 出第一个可装 APK → 装机确认。
2. C 玻璃终端 UI 系统全站重建（先出原型评审，再逐页验收，覆盖 v1.5.5 的 11 个页面）→ 再出包 → 装机确认。

## 代码地图

- `app/src/main/java/com/dawoer/npullm/` — Android 源码（115 个 Java 文件）：`MainActivity`、`LlamaServerManager`、`search/`、`rag/` 等。
- `app/src/main/assets/` — `index.html`（110 KB）、`app.js`（151 KB，构建后的单行资产）、`engines.json`、`profiles.json`；与官方 APK 逐字节一致。
- `scripts/` — 上游作者的构建/校验脚本（`build.sh`、`build-verify.sh`）硬编码作者机器路径，**不可直接跑**；本 fork 的构建用 `scripts/fork-build.sh`、校验门 `scripts/fork-verify.sh`、门自测 `scripts/test-fork-gate.sh`（见 [`docs/fork-build.md`](./docs/fork-build.md)）。`tools/strip-methodparameters.py` 在 dex 前清理 javac 21 内部类构造器的 `MethodParameters`。
- `docs/` — 上游发布说明、用户指南、领域文档约定（`docs/agents/`）。
