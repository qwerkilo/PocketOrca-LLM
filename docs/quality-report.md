# 质量报告 — 9 项指标

> 本版本：`0e9351a`（分支 `feat/testing-quality`），采集于 2026-12-18 23:28:11 UTC。
> 由 `tools/quality/metrics.sh` 在 qa-gate（ticket 04）之后自动产出；
> 这是**报告不是门**——任何指标不可得记为 `n/a` 并注明原因，绝不判失败。
> CRaP 代理指标（ticket 06）在下方独立段落，报警只标注不判失败。

| 指标 | 当前值 | 说明 |
|---|---|---|
| 逻辑门断言 | 703/0 | LOGIC_GATE_RESULT: 703 passed, 0 failed |
| JS 行为断言 | 116 | chat-refs-test 28/0 + chat-search-test 23/0 + chat-reasoning-test 38/0 + chat-md-test 27/0 = 116 断言（4 缝全绿） |
| site-audit HARD/SOFT | 0/8 | HARD=0 / SOFT=8（66 组合八维审计，exit 0） |
| i18n 缺键 | 33 | 原始缺键数（基线 33=已知缺键，超过即新键引入；exit 1） |
| APK 确定性 sha | 5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b | PocketOrca-LLM-v1.5.5-fork-vc244.apk |
| shellcheck 错误 | 0 | ShellCheck - shell script analysis tool severity=error，scripts/*.sh scripts/lib/*.sh（exit 0） |
| 校验门 / 门自测 | VERIFY_OK / GATE_TEST_OK | fork-verify=VERIFY_OK；test-fork-gate=GATE_TEST_OK |
| 漏接线数 | 0 | MUST-WIRE 集大小（130/55 main/gate，exit 0） |
| CRaP 代理报警 | 7/报警 9 项 | CRaP 代理指标（目标 10，零依赖）：7 项超过目标；见下方 CRaP 段落（exit 0） |

## CRaP 代理指标（目标 10，零依赖）

> **公式**：`CRaP_proxy = 判定点密度 + 断言覆盖缺口`，其中
> `判定点密度 = 判定点 ÷ 方法数`，`断言覆盖缺口 = max(0, 10 − 该类关联的逻辑门断言数)`。
> 判定点 = `if/for/while/switch/catch/case/&&/||/三元 ?`（注释与字符串已剔除）。
> 教科书 CRaP = 圈复杂度 + (10 − 行覆盖率%)；本仓库无 Gradle → 无 JaCoCo，
> 故以断言数代理覆盖。**这是趋势对比，不是绝对判定**——只在该值跨版本变化时看趋势。
> 关联断言取 `LlamaLogicTest` 中被 `LogicGate.run()` 实际执行的测试方法；
> 一个类在门里没有任何断言跑 → 记「无断言」并按满缺口 10 保守计（不静默记 0）。
> 计数是词法近似：按方法体里的 `eq(` 调用数静态统计（运行时门实测 700 断言；
> 本近似 693，偏差 0.9%——分支不执行/helper 内断言不计，趋势对比足够）。
> `>10` 标 ⚠，但**报告不是门**：报警只标注，不判失败。

| 类 | 判定点 | 方法数 | 密度 | 关联断言 | 缺口 | CRaP_proxy | 报警 |
|---|---|---|---|---|---|---|---|
| `DataSources` | 6 | 1 | 6.00 | 无断言 | 10 | **16.00** | ⚠ 报警 |
| `EngineRegistry` | 54 | 14 | 3.86 | 无断言 | 10 | **13.86** | ⚠ 报警 |
| `OpenMeteoProvider` | 52 | 9 | 5.78 | 无断言 | 10 | **15.78** | ⚠ 报警 |
| `QuoteProvider` | 51 | 11 | 4.64 | 无断言 | 10 | **14.64** | ⚠ 报警 |
| `SearchController` | 10 | 9 | 1.11 | 无断言 | 10 | **11.11** | ⚠ 报警 |
| `SearchServer` | 46 | 17 | 2.71 | 24 | 0 | **2.71** | — |
| `SpeedTester` | 22 | 4 | 5.50 | 无断言 | 10 | **15.50** | ⚠ 报警 |
| `BmoeSession` | 110 | 23 | 4.78 | 102 | 0 | **4.78** | — |
| `LlamaServerManager.buildCommand` | 68 | 5 | 13.60 | 123 | 0 | **13.60** | ⚠ 报警 |

### 归属依据（关联断言的来源测试）

> 「门内」= 已被 `LogicGate.run()` 接进门、真正执行的测试；「未接线」= 写在
> `LlamaLogicTest` 里但门里不跑，**不计入覆盖**。未接线的类按满缺口 10 计分，
> 这就是它的 CRaP 报警原因。

| 类 | 门内测试方法 | 门内断言 | 未接线测试（不进门） |
|---|---|---|---|
| `DataSources` | 无 | 无断言 | testVc126, testVc127Wiring（73 断言） |
| `EngineRegistry` | 无 | 无断言 | testVc123Engines, testVc126（151 断言） |
| `OpenMeteoProvider` | 无 | 无断言 | testVc126（64 断言） |
| `QuoteProvider` | 无 | 无断言 | testVc126（64 断言） |
| `SearchController` | 无 | 无断言 | testVc122WebSearch, testVc133Batch4（119 断言） |
| `SearchServer` | testVc135SearxngSchema | 24 | testVc122WebSearch, testVc123Engines, testVc124Engines, testVc127Wiring, testVc133Batch4（235 断言） |
| `SpeedTester` | 无 | 无断言 | testVc130（24 断言） |
| `BmoeSession` | testVc242ReasoningEffort, testBmoeProtocol, testBmoeBuildCommand, testBmoeLibClosure, testVc113MoeCompat, testVc118Batch1 | 102 | — |
| `LlamaServerManager.buildCommand` | testVc242ReasoningEffort, testBuildCommand, testUnifiedParams, testMtpProfile, testVc244Dspark, testVc91MtpCtxFollowsUi, testVc91SleepIdle, testVc99C1C2, testVc224 | 123 | testVc97KvOffloadAndVqti, testVc104PortAndKey, testVc118Batch2, testVc119KvQuantPowerMode, testVc120UiPolish, testVc140, testVc179, testVc199（216 断言） |

### 未计分（Android 依赖 / 设计排除）

> 判定点已实测列出，仅供审计排除理由——它们不参与 CRaP 计分。

| 排除单元 | 判定点 | 方法数 | 排除理由 |
|---|---|---|---|
| `MainActivity` | 711 | 249 | Android: Activity/WebView/Context; not instantiable on the PC JVM |
| `LlamaServerManager` | 341 | 67 | Android: Service/binder glue; only buildCommand is carved out above |
| `SearchService` | 265 | 50 | ticket 06 design decision: not scored (SERP fetcher); note it has 0 android. refs, so per-method carving would be possible |
| `SearchConfig` | 29 | 18 | Android: SharedPreferences/Context getters |
| `SearchForegroundService` | 13 | 14 | Android: Service lifecycle |

报警 7 / 9 项。
