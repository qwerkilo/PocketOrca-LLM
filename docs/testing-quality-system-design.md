# 测试用例体系补全与质量工具选型 — 设计

**Status**: accepted (2026-12-18) · 通过 grill（docs 收尾）定稿 · 对应 vc244 之后的下一批工作

## Summary

本 fork（v1.5.5 / vc244）在「功能」上已全绿，但**测试体系本身有结构缺口**：逻辑门双接线完整性实测只有 **35/128（27%）**（93 个 test 方法在构建门里静默不跑），「权限与安全」维度**完全无覆盖**（Android 运行时权限、WebView JS bridge 滥用面、导出组件、openUrl 无 scheme 白名单），且 8 个校验步骤全靠人记着逐个跑、无聚合门、无自动质量报告。

本设计按「正常 / 边界 / 异常 / 权限 / 数据 / 回归」六类型盘点全部既有测试缝，确定要补的缺口与优先级，并做工具选型（CRaP / 单元测试 / Gherkin / 变异 / 覆盖率 / 密钥扫描 / 越权注入 / 静态分析）。**选型结论**：绝大多数 Rust 示例工具在本栈（Android + WebView JS + 手写 shell 构建链，**无 Gradle**）**不可行或不必要**；可落地的全部是**零新增依赖**（判定点密度代理指标、聚合门、漏接线检测、openUrl 白名单、shellcheck）——唯一值得引入的外部依赖是 shellcheck（已装）。全部校验收敛进 `scripts/qa-gate.sh`（出包后、装机前独立运行）。

## Terms

见 CONTEXT.md（新增：逻辑门 / 双接线 / 漏接线 / 测试缝 四个词条）。

## Why

用户要求：按本项目性质补全合适的测试用例（正常/边界/异常/权限/数据/回归），以 Rust 工具（CRaP 目标 10、变异测试、覆盖率、密钥扫描、越权注入等）为参考——**以本项目实际使用的语言（Java + JS）为准**判断各项是否必要；密钥扫描是否做须先与用户确认；尽可能让子代理去做。

## Locked decisions

- **q1 · 密钥扫描：不做。** 被拒：只扫工作树 / 扫工作树+历史。用户明确选择不做。调研佐证：当前仓库实测 0 命中（`ghp_`/`sk-`/`AKIA`/`BEGIN PRIVATE KEY` 均无），真实密钥（keystore / sign.env）在仓库外且 `.gitignore` 已排除；但「曾入库的密钥删文件也撤不回」这一事实在调研中确认，若未来把密钥入库属事故而非决策。
- **q2 · CRaP 目标分：照搬目标 10，用等价本地度量。** 被拒：只做定性分级 / 放弃 CRaP 只做行覆盖率。理由：门槛的价值在「持续可比」而非具体工具；cargo-crap 跑不了 Java/JS，本地用等价度量实现。
- **q3 · 引入新工具：允许，但必须离线可跑。** 被拒：只用系统已有工具 / 尽量零新增。理由：PIT/JaCoCo 是纯 jar、无网络依赖，离线可跑；但最终选型（q9）落到零依赖代理指标，故此条实际未触发新增依赖。
- **q4 · 验收门槛：全部挂进现有本地门，不加 CI。** 被拒：本地门 + 轻量 CI / 全量 CI。理由：本机 Android 工具链 + box64 + 官方 APK 拷贝（不在仓库）跑不进 GitHub Actions，fork-build 搬不上去；能 CI 的只有无依赖项，而「一条命令全绿」的本地门已足够。
- **q6 · 双接线缺口 35/128：接上 17 个本可跑的 + 加「漏接线检测」门。** 被拒：只加检测不接线 / 让 LogicGate 调 main() 跑全量。理由：调 main() 会崩（76 个方法引用仓库缺失文件）；只加检测会留 17 个已知本可跑的继续哑火。漏接线检测 = 比对「main() 里的 testVcNNN 名单」与「LogicGate run() 名单」差集，非空即失败。
- **q8 · 权限与安全测试落地：静态+逻辑门为主，Playwright 模拟拒绝路径。** 被拒：真机 Frida gadget 缝 / 静态为主+关键项用 Frida。理由：逻辑门+Playwright 已能覆盖「声明正确、入参有校验、拒绝路径有降级」且可进构建门；Frida 缝成本高、只在装机验收可用、不能进门。真机实际行为仍靠装机验收兜底。
- **q10 · openUrl 无 scheme 白名单：修**（抽 `sanitizeOpenUrl` 只放行 `^https?://` + 红测试先行）→ ADR-0009。被拒：只加红测试记录不改代码 / 不处理。理由：攻击者可控入口（模型输出 Markdown 链接 + SERP URL）+ 零过滤是真实可利用面；改动小（一个纯函数 + 一处调用）、可挂逻辑门永久锁住。代价是可能误拦少量非 http(s) 链接——当前无合法用例。
- **q12 · 聚合门：新建 `scripts/qa-gate.sh` 串行聚合全部 9 项（7 校验 + 2 门自测），任一非 0 即失败。** 被拒：只聚合逻辑门+Playwright / 只汇总打印。理由：不阻塞的门等于没有门；9 项全是既有缝与既有门自测、无新增依赖，另两条门自测（逻辑门正反自测、漏接线检测正反自测，镜像 test-fork-gate 模式）防「一条命令全绿」漏掉门自身的回归。
- **q14 · qa-gate 与出包链关系：独立运行，出包后、装机前跑。** 被拒：fork-build 末尾自动调用（阻塞出包）/ QA_GATE=1 开关可选调用。理由：逻辑门已在 fork-build 内联（Java 侧不变量照常阻塞），UI 侧校验挡在出包之后不会毁掉一个能装好的包；代价是「门」靠流程约定而非编译器强制。

## Routine choices

- **q5 · 质量报告：要，构建后自动出报告。**
- **q7 · 缺口顺序：先补 ①②③ 安全面**（Android 运行时权限 / JS bridge 滥用面 / 导出组件+file URI——三个「完全无覆盖」维度），④ 引擎崩溃/重启、⑤ 网络 4xx/5xx/流中断、⑥ 持久化行为、⑦ 边界随后。
- **q9 · CRaP 度量形态：判定点密度 + JS 断言数代理（零依赖）。** 被拒：JaCoCo agent 按类白名单报 / 只算 Java 侧。理由：本仓度量文化本就是「每 commit 记断言数」（现 357 Java / 116 JS 断言），代理指标零依赖且持续可比；JaCoCo 只对纯逻辑类有意义（Android 依赖类 PC-JVM 不可实例化、覆盖恒 0）、还要新增 2 个 jar。
- **q13 · 报告指标：全 7 项 + 漏接线数**（逻辑门断言 357/0、JS 行为断言 116、site-audit HARD/SOFT 0/8、i18n 缺键 0 新增基线 34、APK 确定性 sha、shellcheck 0 error、校验门/门自测标记、漏接线数）。

## Verified facts

- **双接线完整性 35/128（27%）**：`main()` 接线完整（调全部 128 个），`LogicGate` 只 run() 了 35 个且不调 main() → 93 个静默不跑。其中 76 个引用缺失文件（`patch-*.py`/根 `build.sh`/`app.js.pristine`）、排除有意为之；**17 个只读仓内文件、本可跑却漏接线**（`testVc101MicPermission` 权限类、`testVc166` 66 断言数据面最重、`testVc118Batch1`、`testVc134PageStructure`）。
- **`app.js` 不是 151 KB 单行，而是 187 行 / 175 KB**：第 1 行 ≈135 KB 上游压缩块 + 第 2–187 行 ≈15.7 KB 可读 fork 代码（IIFE + I18N 词典）。AGENTS.md 已按此更正。这一区分决定 lint/coverage/mutation 的可行性（scope 到 2–187 行成本降一个数量级）。
- **`Vc131.openUrl` 无 scheme 白名单**（`MainActivity.java:3748-3759`）：`intent://`/`tel:`/`sms:`/`market://` 均可被触发，入口是模型输出与 SERP URL（攻击者可控）。其它面已安全：无 `setAllowFileAccess*`（默认 false）、LLM 路径全用 `ProcessBuilder(List)` 无 `Runtime.exec(String)` 单参、`file://`/`content://` 默认关闭。
- **工具可行性**（对应 Rust 示例）：CRaP 部分可行（需自写复杂度脚本）；单元测试不必要（逻辑门就是无 JUnit 的等价物，JUnit 迁移成本 >> 收益）；Gherkin 不必要（现有 Playwright 缝已是 Given/When/Then 的编译结果，多一层映射零增益）；变异测试不必要（`test-fork-gate.sh` 正反两向篡改测试已是核心思想，PIT 需先迁 JUnit + 信噪比极低）；覆盖率部分可行（JaCoCo `-javaagent` 可挂 LogicGate 的 java 命令，但只报纯逻辑类；JS 侧压缩块毁掉粒度，用 116 断言作代理）；密钥扫描可行但用户选择不做；越权注入部分可行（桥契约/XSS/argv 形态可自动化，openUrl 是唯一真实缺口）；静态分析部分可行（shellcheck 已装且 3 脚本 0 error；android lint 不可用——build-tools 无 lint 二进制；eslint 无配置且对压缩块无意义）。
- **无 CI**：仓库根无 `.github/workflows`。8 个校验步骤目前全靠手动，`fork-build.sh` 只内联逻辑门。
- **复杂度热点**：MainActivity 3544 行 / 513 判定点、LlamaServerManager 1377 / 239、SearchService 995 / 183、ServerService 628 / 73、EngineRegistry 206 / 32。

## Risks

- **qa-gate 独立运行**（q14）意味着它不阻塞出包——靠流程约定而非编译器强制；缓解：质量报告（q13）作为交付前证据，装机验收前必须见到 qa-gate 全绿。
- **CRaP 代理指标非精确覆盖**（q9）：JS 侧用「函数数/断言数」近似，Java 侧是判定点密度而非真实覆盖。缓解：指标用于趋势对比而非绝对判定。
- **权限测试只能静态 + Playwright 模拟**（q8）：真机权限弹窗 / Shizuku binder / FGS type 行为不在任何自动门内。缓解：这些继续走既有装机验收通道（NP MCP + `FORK_GADGET=1` Frida-gadget）。

## Deferred

- 无（本 grill 全部 14 问已锁）。
- 与本次无关但已记录的既有延期：DSpark 运行时验收（vc244 已装机，延期待 drafter 模型如 `v4-dspark-Q8_0.gguf`）。

## Open threads

无。
