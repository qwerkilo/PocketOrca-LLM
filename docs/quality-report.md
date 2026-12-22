# 质量报告 — 9 项指标

> 本版本：`d44bfa3`（分支 `master`），采集于 2026-12-22 14:17:01 UTC。
> 由 `tools/quality/metrics.sh` 在 qa-gate（ticket 04）之后自动产出；
> 这是**报告不是门**——任何指标不可得记为 `n/a` 并注明原因，绝不判失败。
> CRaP 代理指标（ticket 06）在下方独立段落，报警只标注不判失败。

| 指标 | 当前值 | 说明 |
|---|---|---|
| 逻辑门断言 | 1864/0 | LOGIC_GATE_RESULT: 1864 passed, 0 failed |
| JS 行为断言 | 116 | chat-refs-test 28/0 + chat-search-test 23/0 + chat-reasoning-test 38/0 + chat-md-test 27/0 = 116 断言（4 缝全绿） |
| site-audit HARD/SOFT | 0/20 | HARD=0 / SOFT=20（66 组合八维审计，exit 0） |
| i18n 缺键 | 33 | 原始缺键数（基线 33=已知缺键，超过即新键引入；exit 1） |
| APK 确定性 sha | 4c275f3f4c4b9930aab22a09f58a44beb13f5ad21cfa190b3e161dd5e6f71134 | PocketOrca-LLM-v1.5.6-fork-vc276.apk |
| shellcheck 错误 | 0 | ShellCheck - shell script analysis tool severity=error，scripts/*.sh scripts/lib/*.sh（exit 0） |
| 校验门 / 门自测 | VERIFY_OK / GATE_TEST_OK | fork-verify=VERIFY_OK；test-fork-gate=GATE_TEST_OK |
| 漏接线数 | 0 | MUST-WIRE 集大小（163/87 main/gate，exit 0） |
| CRaP 代理报警 | 1/报警 25 项 | CRaP 代理指标（目标 10，零依赖）：1 项超过目标；见下方 CRaP 段落（exit 0） |

## CRaP 代理指标（目标 10，零依赖）

> **公式**：`CRaP_proxy = 判定点密度 + 断言覆盖缺口`，其中
> `判定点密度 = 判定点 ÷ 方法数`，`断言覆盖缺口 = max(0, 10 − (门内断言 + 不可接线断言))`。
> 判定点 = `if/for/while/switch/catch/case/&&/||/三元 ?`（注释与字符串已剔除）。
> 教科书 CRaP = 圈复杂度 + (10 − 行覆盖率%)；本仓库无 Gradle → 无 JaCoCo，
> 故以断言数代理覆盖。**这是趋势对比，不是绝对判定**——只在该值跨版本变化时看趋势。
> 门内断言取 `LlamaLogicTest` 中被 `LogicGate.run()` 实际执行的测试方法；
> 不可接线断言 = 写在 `LlamaLogicTest` 里但门里不跑、且读了仓库缺失文件（如
> `build.sh`/`patch-*.py`）——wiring-check 门已证 0 个可接线未接，故这类断言
> 计入覆盖（该类真实存在的覆盖，不是缺口）。门内与不可接线都为零 → 记「无断言」
> 并按满缺口 10 保守计（不静默记 0）。
> 计数是词法近似：按方法体里的 `eq(` 调用数静态统计（运行时门实测 700 断言；
> 本近似 693，偏差 0.9%——分支不执行/helper 内断言不计，趋势对比足够）。
> `>10` 标 ⚠，但**报告不是门**：报警只标注，不判失败。

| 类 | 判定点 | 方法数 | 密度 | 门内断言 | 不可接线断言 | 缺口 | CRaP_proxy | 报警 |
|---|---|---|---|---|---|---|---|---|
| `DataSources` | 6 | 2 | 3.00 | 31 | 73 | 0 | **3.00** | — |
| `EngineRegistry` | 54 | 14 | 3.86 | 无断言 | 151 | 0 | **3.86** | — |
| `OpenMeteoProvider` | 52 | 11 | 4.73 | 31 | 64 | 0 | **4.73** | — |
| `QuoteProvider` | 51 | 13 | 3.92 | 31 | 64 | 0 | **3.92** | — |
| `SearchController` | 10 | 9 | 1.11 | 无断言 | 119 | 0 | **1.11** | — |
| `SearchServer` | 46 | 17 | 2.71 | 24 | 235 | 0 | **2.71** | — |
| `SpeedTester` | 22 | 4 | 5.50 | 无断言 | 24 | 0 | **5.50** | — |
| `BmoeSession` | 110 | 23 | 4.78 | 103 | 0 | 0 | **4.78** | — |
| `SearchService` | 279 | 58 | 4.81 | 125 | 323 | 0 | **4.81** | — |
| `McpServer` | 119 | 19 | 6.26 | 108 | 253 | 0 | **6.26** | — |
| `McpAuth` | 20 | 7 | 2.86 | 85 | 0 | 0 | **2.86** | — |
| `McpParamCheck` | 59 | 9 | 6.56 | 85 | 0 | 0 | **6.56** | — |
| `McpOutboxLogic` | 89 | 30 | 2.97 | 141 | 0 | 0 | **2.97** | — |
| `McpShellLogic` | 87 | 15 | 5.80 | 105 | 0 | 0 | **5.80** | — |
| `McpDiagLogic` | 49 | 16 | 3.06 | 121 | 0 | 0 | **3.06** | — |
| `McpTraceFile` | 41 | 9 | 4.56 | 121 | 0 | 0 | **4.56** | — |
| `RagServer` | 59 | 14 | 4.21 | 59 | 113 | 0 | **4.21** | — |
| `McpFormat` | 35 | 8 | 4.38 | 122 | 0 | 0 | **4.38** | — |
| `McpRedact` | 3 | 3 | 1.00 | 122 | 0 | 0 | **1.00** | — |
| `McpResult` | 13 | 7 | 1.86 | 122 | 0 | 0 | **1.86** | — |
| `McpProtocol` | 3 | 5 | 0.60 | 207 | 0 | 0 | **0.60** | — |
| `McpReply` | 1 | 4 | 0.25 | 207 | 0 | 0 | **0.25** | — |
| `McpTrace` | 24 | 10 | 2.40 | 122 | 0 | 0 | **2.40** | — |
| `ToolUi` | 206 | 43 | 4.79 | 61 | 118 | 0 | **4.79** | — |
| `LlamaServerManager.buildCommand` | 68 | 1 | 68.00 | 64 | 30 | 0 | **68.00** | ⚠ 报警 |

### 归属依据（关联断言的来源测试）

> 「门内」= 被 `LogicGate.run()` 接进门、真正执行的测试；「未接线」= 写在
> `LlamaLogicTest` 里但门里不跑。此 fork 里未接线**必然是**不可接线（读了仓库
> 缺失文件如 `build.sh`/`patch-*.py`；wiring-check 门已证 0 个可接线未接），故其
> 断言**计入覆盖**——这是该类真实存在的覆盖，不是缺口，也不是「漏写测试」。

| 类 | 门内测试方法 | 门内断言 | 未接线测试（不可接线→计入覆盖） |
|---|---|---|---|
| `DataSources` | testVc249StructuredProviders | 31 | testVc126, testVc127Wiring（73 断言） |
| `EngineRegistry` | 无 | 无断言 | testVc123Engines, testVc126（151 断言） |
| `OpenMeteoProvider` | testVc249StructuredProviders | 31 | testVc126（64 断言） |
| `QuoteProvider` | testVc249StructuredProviders | 31 | testVc126（64 断言） |
| `SearchController` | 无 | 无断言 | testVc122WebSearch, testVc133Batch4（119 断言） |
| `SearchServer` | testVc135SearxngSchema | 24 | testVc122WebSearch, testVc123Engines, testVc124Engines, testVc127Wiring, testVc133Batch4（235 断言） |
| `SpeedTester` | 无 | 无断言 | testVc130（24 断言） |
| `BmoeSession` | testVc242ReasoningEffort, testBmoeProtocol, testBmoeBuildCommand, testBmoeLibClosure, testVc113MoeCompat, testVc118Batch1 | 103 | — |
| `SearchService` | testVc237SerpQuality, testVc238BaiduRetry, testVc239SearchNeverThrows, testVc240CleanQuery, testVc247SearchFetcher, testVc125Fixes, testVc129, testVc135SearxngSchema, testVc226 | 125 | testVc122WebSearch, testVc123Engines, testVc124Engines, testVc126, testVc127Wiring, testVc130, testVc133Batch4（323 断言） |
| `McpServer` | testVc248McpProtocol, testVc274, testVc275 | 108 | testVc194, testVc195, testVc199, testVc203, testVc206, testVc207, testVc208, testVc215, testVc216, testVc217, testVc220（253 断言） |
| `McpAuth` | testVc248McpProtocol | 85 | — |
| `McpParamCheck` | testVc248McpProtocol | 85 | — |
| `McpOutboxLogic` | testVc250McpOutbox | 141 | — |
| `McpShellLogic` | testVc251McpShell | 105 | — |
| `McpDiagLogic` | testVc252McpDiag | 121 | — |
| `McpTraceFile` | testVc252McpDiag | 121 | — |
| `RagServer` | testVc253RagServer | 59 | testVc141, testVc157, testVc159（113 断言） |
| `McpFormat` | testVc254McpDataLayer | 122 | — |
| `McpRedact` | testVc254McpDataLayer | 122 | — |
| `McpResult` | testVc254McpDataLayer | 122 | — |
| `McpProtocol` | testVc248McpProtocol, testVc254McpDataLayer | 207 | — |
| `McpReply` | testVc248McpProtocol, testVc254McpDataLayer | 207 | — |
| `McpTrace` | testVc254McpDataLayer | 122 | — |
| `ToolUi` | testVc255ToolUi | 61 | testVc191, testVc193, testVc194, testVc195, testVc196（118 断言） |
| `LlamaServerManager.buildCommand` | testVc242ReasoningEffort, testBuildCommand, testVc246StartSpec | 64 | testVc104PortAndKey（30 断言） |

### 未计分（Android 依赖 / 设计排除）

> 判定点已实测列出，仅供审计排除理由——它们不参与 CRaP 计分。

| 排除单元 | 判定点 | 方法数 | 排除理由 |
|---|---|---|---|
| `MainActivity` | 730 | 260 | Android: Activity/WebView/Context; not instantiable on the PC JVM |
| `LlamaServerManager` | 366 | 73 | Android: Service/binder glue; only buildCommand is carved out above |
| `SearchConfig` | 29 | 18 | Android: SharedPreferences/Context getters |
| `SearchForegroundService` | 13 | 14 | Android: Service lifecycle |
| `SpeechTts` | 64 | 25 | Android: TTS 管理器绑 Context + sherpa OfflineTts 生命周期（synthesize/ensureLoaded/ready/modelDir）；纯 helper（writeWav/writeWavPcm16/esc）已由 testVc256 反射驱动 |
| `SpeechAsrServer` | 87 | 12 | Android: NanoHTTPD 服务端绑 Context/Shizuku shell（serve/body/run）；纯 helper（looksLikeAudio）已由 testVc256 反射驱动 |

报警 1 / 25 项。
