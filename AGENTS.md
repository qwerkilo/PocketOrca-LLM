## CodeGraph（优先使用）

仓库已有 `.codegraph/` 索引（Java 115 文件 + `app.js` + `jni_shim.cpp`），文件监听会自动同步改动。

- 查架构、符号、调用路径、「X 在哪」先用 CodeGraph：MCP 工具 `codegraph_explore`，或 shell `codegraph explore "<符号或问题>"`、`codegraph node <符号|路径>`（源码+调用者）、`codegraph callers|callees|impact <符号>`。
- CodeGraph 返回的源码可直接当已读用；只用 grep/Read 补它没覆盖的（配置、文档、`.sh`、具体细节）。
- `app/src/main/assets/app.js` 是 187 行 / 175 KB 压缩产物：第 1 行 ≈135 KB 是上游压缩块，第 2–187 行 ≈15.7 KB 是可读的 fork 追加代码（IIFE + I18N 词典）。`grep`/`Read` 第 1 行会整行吐出；需要看片段用 python 切片或 `grep -o`，改动用精确字符串替换。
- `.codegraph/` 是本地索引数据，不入库；不需要再 `codegraph init`。

## Fork 上下文（v1.5.5）

- 当前是 `qwerkilo/PocketOrca-LLM` 的 v1.5.5 源码（HEAD `bc70aaf`，vc223），不是旧的 v1.5.0 fork。旧 fork 的 `mod/`、1010 断言测试、CSS、ADR 已不在磁盘。
- 动手前先读 `CONTEXT.md`、`GLOSSARY.md`、`docs/upstream-sync-v155-design.md` 与 `docs/adr/`（0001–0007）。既定顺序：先带回行为修复（`--alias`、搜索参考文献来源块、搜索等待 20s / 原生超时 3s、测速真机验证后决定去留）→ 出包装机 → 再全站重建 C 玻璃终端 UI（覆盖 11 个页面）→ 再出包装机。
- 构建路线是混合整包构建（ADR-0006，已由 ticket 01 实现）：Java 从源码编译成 dex，assets 用仓库文件，原生库从官方 APK 原样复制，资源由仓库 `res/` 经 aapt2 link 生成，自有证书签名（ADR-0005）。真实命令与工具链/依赖/校验门/装机指引见 `docs/fork-build.md`：`bash scripts/fork-build.sh` → `bash scripts/fork-verify.sh`（产物校验门，PASS 才可交付）→ `bash scripts/test-fork-gate.sh`（门自测，正反两向）。不要直接依赖上游 `scripts/build.sh`：它硬编码作者机器路径（`/home/dawoer/npu-llm-apk`、`~/llama-apk/sdk/...`、`~/.annpu-sign.env`），并需要仓库里没有的 `libs-vendored/`、`mtp16-stage/`、`bmoe-dist/`，以及需从 Release 附件下载的 `ocl-libs`。`scripts/build-verify.sh` 同样硬编码作者路径。
- 我们的自建包用自有签名，安装前必须先卸载官方 v1.5.5（`com.dawoer.npullm`），应用内数据清空；模型文件在外部存储不受影响。

## 代码地图与约定

- UI 是纯 WebView：`app/src/main/assets/index.html`（标记+CSS，约 1485 行，11 个 `page*` 页面）+ `app/src/main/assets/app.js`（第 1 行 ≈135 KB 上游压缩块 + 第 2–187 行 ≈15.7 KB 可读 fork 代码；含 I18N 字典——`zh-TW`/`en` 翻译表，`zh-CN` 空表走原文——与 `bridge(...)` 调用）；原生接口是 `MainActivity.onCreate` 注册的 `@JavascriptInterface` `AndroidBridge`。
- UI 硬规则见 ADR-0007：保留全部已有 id/class；不引网络字体/第三方库/WebGL/Canvas；每个 `var(--x)` 必须在 `<style>` 定义；360px 起可用、深浅双主题、触控 ≥44px、`prefers-reduced-motion`；红只用于停止/错误、渐变只给唯一主 CTA；命令预览只显示日志里真实 `[cmd]` 行。
- 无 Gradle；构建链是手写 `aapt2 + d8 + apksigner`。版本号单一来源在 `scripts/fork-build.sh` 顶部 `VC`/`VN`（`--version-code`/`--version-name` 在 aapt2 link 注入，`index.html` 的 `verLine` 与 `app.js` 的 `APP_VER` 也被注入）。上游 `scripts/build.sh` 不可直接跑通；本 fork 用 `scripts/fork-build.sh`。本机是 ARM：aapt2/zipalign 经 box64 跑（`nftw` 警告无害），d8 用 `bash $BT/d8.x86_64`；`chmod +x` 在 sdcard 不生效，一律 `bash scripts/...` 调用。
- 原生进程：主进程之外有 `:tts`、`:asr`、`:mcp`（见 `AndroidManifest.xml`）；服务端口：推理 8080、搜索 8081、RAG 8082、TTS 8084、ASR 8085。
- `LlamaLogicTest`：要改的只有 `app/src/main/java/com/dawoer/npullm/LlamaLogicTest.java`（`build.sh` 会 grep 其中的 `testVcNNN();` 标记；`app/src/test/.../LlamaLogicTest.java` 是 5508 行的旧副本，没有 `testVc223`）。它是带 `main()` 的 PC JVM 逻辑测试，但仓库目前没有接好的运行命令：编译需要 android-36 平台 jar、`libs-vendored` 里的 jar 和 `test-libs/org-json.jar`。**新测试要双接线**：除在 `LlamaLogicTest` 的 `main()` 序列加 `testVcNNN();`，还要在 `tools/logic/LogicGate.java` 的 `run("testVcNNN", () -> LlamaLogicTest.testVcNNN());` 硬编码列表加一行——LogicGate（fork-build 实际跑的入口）**不调 `main()`**，只调它列出的方法；漏接线的新测试会静默不跑（逻辑门计数不变，容易误判为通过）。**有 `tools/logic-gate-wiring-check.py` 可检测漏接线**（比对 main() 名单与 LogicGate run() 名单，差集自动分类 MUST-WIRE vs EXCLUDED，MUST-WIRE 非空即 exit 1；自测 `tools/test-logic-gate-wiring.sh` 正反两向）。vc246 起 `LlamaServerManager.buildCommand(StartSpec, exe, profileArgs, host, slotSavePath)` 是 **5 参**（启动请求 18 字段收进 `StartSpec` 静态嵌套类：18 原始 + kvSel/powerMode 派生，`buildCommand`/`start` 各 1 入口，`testVc246StartSpec` 锁契约；`powerMode` 是死参已随重构消除——它的消费方是 exec env 不是 buildCommand），`testVc244Dspark` 锁 `dspark` profile 契约（`--spec-type draft-dspark` + `--spec-draft-model {DRAFT}` + `--spec-draft-p-min {P_MIN}`）与 `{DRAFT}`/`{P_MIN}` 代入、空/`0` 阈值剔除；`testVc140A` 的 execs 列表含 `dspark`（`--cache-reuse 256` 覆盖）。
- `node tools/chat-refs-test.mjs` 与 `node tools/chat-search-test.mjs`（无头 Chromium 行为测试缝，ticket 03/04 起，共用 `tools/harness.mjs`）：Playwright 加载**真实的** `assets/index.html` + `app.js`（页面加载前注入 `AndroidBridge` stub 与可控剪贴板），驱动真实 `onWsResult`/`onChatDone`/`chatSend` 路径做断言（refs：联网搜索「参考文献」块 26 断言；search：20s 等待计时、发送键「搜索中…」、重复发送拒绝且输入保留、成功/失败/超时分支 17 断言）。改前端行为时在这里加断言。依赖 `playwright-core`（默认在 `/tmp/opencode/pw`，缺失时 `npm install --prefix /tmp/opencode/pw playwright-core`，或用 `PW_CORE_DIR` 指向别处）；浏览器直接用本机 ms-playwright 缓存的 Chromium，不重新下载。`SHOT=/tmp/.../x.png` 额外出一张证据截图。
- `node tools/chat-reasoning-test.mjs`（Chat 思考流行为测试缝，vc233 起，共用 `tools/harness.mjs`）：驱动真实 `chatSend` 直发路径后，经真实 `window.onChatReasoning`/`onChatChunk`/`onChatDone` 断言「思考流」显示与切换——reasoning delta 流式进气泡 `.think` 块内的 `.thinkText`（19 断言：思考文本进 `.thinkText` 且可见、头部行实时字数、思考绝不混入正文/`chatMsgs`（vc158）、正文 chunk 仍进正文 span、轮末思考块保留、仅思考轮正文落 `(仅思考 N 字)`）。vc234 起覆盖 `.think` 折叠切换：默认展开（流式可见）+ 头部行 `.thinkHead`（label+字数+chevron，`role=button`/`aria-expanded`）点按最小化到仅剩头部行、再点按恢复、最小化不丢内容。vc241 起（思考强度 6 档，ticket 01）19→**32 断言**，新增第 6 段锁请求体契约：6 段分段控件 `#thinkSeg`（关/低/中/高/超高/最高 → off/low/medium/high/xhigh/max）可选、active 档移动、点「超高」→ 真实 `chatStart` 请求体 `chat_template_kwargs:{enable_thinking:true,reasoning_effort:"xhigh"}`、点「关」→ `enable_thinking:false` 且不带 `reasoning_effort`、`reasoning_effort` 只在 kwargs 内不在顶层。vc243 起（模型不支持所选强度自动映射）32→**38 断言**，新增第 7 段：模型 Jinja 对所选档位回 HTTP 400（`error:"Unexpected reasoning effort max. Supported types are high (default) and low."`）时，`onChatDone` 最外层包装器解析 `Supported types` 学习支持集（`window._effortSafe`）、把同一轮 `chatStart` 用钳制档重发一次（`effortClamp` 在未知集时原样透传、已知集时钳到集内最高档）、不落「请求失败」文案、`#thinkEffHint` 显示「已自动映射到 X（该模型支持 …）」。
- `node tools/chat-md-test.mjs`（Chat Markdown 渲染 + 搜索失败提示行为测试缝，vc235 起，共用 `tools/harness.mjs`）：驱动真实 `chatSend` 直发路径，经 `window.onChatChunk`/`onChatReasoning`/`onChatDone` 断言——正文与思考块都走自包含 DOM 安全渲染器 `mdRenderInto`（**禁第三方库**，`createElement`+`textContent`，`innerHTML` 直插禁止——模型输出不可信），覆盖 ### 标题 / **加粗** / *斜体* / `行内码` / 列表 / 引用 / ```围栏``` / --- 分隔线 / [链接](url) 九类（23 断言），断言无裸标记泄漏进渲染文本、流式重渲染保留已有 Markdown 并追加尾部；联网搜索失败/超时气泡内落持久 `.wsNote`（非仅瞬态 toast）、成功时不落 wsNote 且参考文献正常渲染。vc236 起 `ok:false` 落「联网搜索失败」note、超时落「联网搜索超时」note，并新增两条「请求成功但 0 结果」分支：引擎有错 → note 带每个引擎真实原因（如 `http 403`）、无错 → 「联网搜索完成，没有匹配结果」。vc239 起 `ok:false` 的 note 追加原生 `err` 原文（「联网搜索失败，未附参考文献：未启用任何搜索引擎」）——此前原生把真因放在 `o.err` 而 UI 直接丢弃，搜索侧的硬失败在界面上无从分辨（共 27 断言）。
- `node tools/server-shot.mjs`（UI 视觉证据缝，ticket 08 起）：Playwright 无头 Chromium 加载真实 `assets/`，注入真实 `[cmd]`/`[health]` 日志行与模型/上下文/KV/端口/内存，出手机(393)/宽屏(1200) × 深/浅 4 张基线图 + 每张的去色/6px 模糊/色块层级三张（视觉层级验证，ADR-0007/记忆 #507），`SHOT_DIR=/tmp/opencode/server-shots` 指定输出目录；证据归档 `.scratch/upstream-sync-v155/evidence/t08-server/`。后续页面（09–12）复用同缝。
- `node tools/trio-shot.mjs`（Settings / Search / CLI 三页 + 宽屏就地日志面板的视觉证据缝，ticket 10 起）：同上，驱动真实三页（CLI 参数抽屉展开 + 引擎日志折叠展开、Search 引擎抽屉展开 + 测速结果、Settings 分段/选择器，以及 `#horizon` 在 1280px 点开 `#logPanel`），出 11 张基线 + 去色/6px 模糊/色块共 44 张，`SHOT_DIR=/tmp/opencode/t10-shots`；证据归档 `.scratch/upstream-sync-v155/evidence/t10-settings-search-cli/`。
- `node tools/chat-shot.mjs`（Chat 页视觉证据缝，ticket 09 起）：同上，驱动真实 Chat 页进真实对话（user/bot 气泡 + 思考块 + ticket 03 参考文献区 + 空态），出手机(412)/宽屏(1280) × 深/浅 4 张 + 去色/6px 模糊/色块层级 + 空态 1 张 + vc234 思考块折叠切换 3 张（最小化手机深/浅 + 再点开）+ vc235 Markdown 渲染 3 张（### 标题/**加粗**/列表/围栏代码/引用/链接 的真实渲染证据，手机深/浅 + 宽屏深）+ 搜索失败持久 `.wsNote` 1 张，共 12 张基线 + 24 张层级图 = 36 张，`SHOT_DIR=/tmp/opencode/chat-shots`；证据归档 `.scratch/upstream-sync-v155/evidence/t09-chat/`。
- `node tools/svc-shot.mjs`（RAG / Speech / ASR / MCP 四页视觉证据缝，ticket 11 起）：同上，驱动真实四页进运行态（RAG 三库+检索命中块、TTS 就绪+合成结果、ASR 就绪+识别结果、MCP 授权+工具列表），出 10 张基线（每页手机/宽屏深色 + RAG/MCP 宽屏浅色）+ 去色/6px 模糊/色块共 40 张，`SHOT_DIR=/tmp/opencode/t11-shots`；证据归档 `.scratch/upstream-sync-v155/evidence/t11-rag-speech-asr-mcp/`。
- `node tools/hub-outbox-shot.mjs`（Services hub + Outbox 页视觉证据缝，ticket 12 起）：同上，驱动 hub 进「七服务全运行」态（推理/搜索/知识库/TTS/ASR/MCP/主动推送，`speechStatus` 按 arg 分发 tts/asr）、Outbox 进「已启用 + 汇总可用」态（推送端点/白名单/唤醒 Key/通知管道/通知汇总），出 6 张基线（hub/outbox 手机+宽屏深色 + 宽屏浅色）+ 去色/6px 模糊/色块共 24 张，`SHOT_DIR=/tmp/opencode/t12-shots`；证据归档 `.scratch/upstream-sync-v155/evidence/t12-outbox-services/`。
- `node tools/i18n-audit.js`（在仓库根运行）：校验 `index.html` 里每个 `data-i18n*` 键都在 `app.js` 的 `zh-TW`/`en` 字典里，并检查欢迎页无硬编码中文。v1.5.5 原始基线就会报缺键（exit 1），先与改动前对比再判断是否是自己引入的。
- `node tools/site-audit.mjs`（全站可测审计，ticket 13 起）：Playwright 无头 Chromium 驱动全部 11 页 × 2 主题 × 3 视口（360/412/1280，共 66 组合），分类审计横向溢出 / 文本裁切（排除设计意图的省略号）/ 交互元素重叠 / pointer-events:none / 触控 <44px / 文本对比度 <4.5（跳过 CTA 渐变墨字）/ CSS token 未定义 / `:focus-visible` 页面容器 / JS 入口缺失，外加已知装机坑回归（命令预览真实 `[cmd]`、抽屉纵向、`#log` 深色台面对比、发送键实心、无容器焦点描边）；退出码 0 = 通过，报告 `SHOT_DIR`（默认 `/tmp/opencode/site-audit.md`）。审计自身曾把 `rgba(0,0,0,0)` 全透明当实心黑导致 408 误报，对比度检查现跳过完全透明背景。pageChat 状态现驱动真实思考对话（一个展开 + 一个最小化的 `.think`，vc234），让折叠切换的触控/对比度进审计。证据归档 `.scratch/upstream-sync-v155/evidence/t13-audit/`。
- Frida-gadget 真机自动化验收（设备无 Root/Shizuku 时，见记忆 #528-#531）：`FORK_GADGET=1 bash scripts/fork-build.sh` 产出注入 `lib/arm64-v8a/libgadget.so` 的 `-gadget.apk`（仅验收用，非交付），经 NP MCP 安装后 `python3 tools/gadget/drive.py tools/gadget/agent.bundle.js <rpc> '[...]'` 在 127.0.0.1:27042 按 pid 附加（gadget 模式进程名是 `Gadget` 不是包名）。agent 用 `tools/gadget/build-agent.sh` 经 frida-compile 打包 `frida-java-bridge`（frida 17 不再内置 Java 桥）；`Java.choose` 不能在 UI 线程跑（VM 枚举挂起会死锁），`evaluateJavascript` 必须 post 到主线程（`Handler(Looper.getMainLooper()).post(...)`）。frida 主机侧 `pip install --break-system-packages frida==<ver>`（PEP 668）。证据样例见 `.scratch/upstream-sync-v155/acceptance-vc226-gadget.md`。
- 仓库自带 `prebuilt/htp-libs-16k`（4 个 HTP skel）、`prebuilt/vendor`（vendor 闭包库）、`native/jni_shim.cpp`；`ocl-libs` 不在仓库（按 README 从 Release 附件取）。
- 文档约定：`docs/agents/` 说明了 issue tracker（`.scratch/<feature>/`）、triage 标签与领域文档；发布说明和 README 有中英双份。

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: `GLOSSARY.md` and `docs/adr/` at repo root. See `docs/agents/domain.md`.
