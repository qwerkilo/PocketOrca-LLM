# 测试用例体系补全与质量工具选型 — 规格

**Status**: ready-for-agent
**Design**: `docs/testing-quality-system-design.md`（14 决策已锁，commit `d107b2a`）
**ADR**: `docs/adr/0009-openurl-http-only-scheme-whitelist.md`
**测试接缝**: LogicGate（PC-JVM 逻辑门）+ Playwright 既有行为缝 + 新 qa-gate 正反自测（已与用户确认）

## Problem Statement

维护者视角：fork（v1.5.5/vc244）功能已全绿，但**测试体系本身有结构缺口**——

1. **逻辑门双接线完整性只有 35/128（27%）**：`LlamaLogicTest.main()` 接线完整（调全部 128 个方法），但 `LogicGate` 只硬编码 `run()` 了 35 个、且**不调 `main()`** → 93 个 test 方法在 fork-build 构建门里**静默不跑**。其中 17 个只读仓内文件、本可跑却漏接线（含权限类 `testVc101MicPermission`、数据面最重的 `testVc166` 66 断言）。这正是 AGENTS.md 警告的「漏接线的新测试会静默不跑（逻辑门计数不变，容易误判为通过）」的实际现状。
2. **权限与安全维度完全无覆盖**：Android 运行时权限（麦克风/存储/通知/短信拒绝路径）、WebView JS bridge 滥用面（127 个 `@JavascriptInterface`）、导出组件/file URI、openUrl **无 scheme 白名单**（`intent://`/`tel:`/`sms:`/`market://` 均可被触发，入口是模型输出 Markdown 链接与 SERP URL——**攻击者可控**）。
3. **8 个校验步骤无聚合门**：逻辑门 / fork-verify / test-fork-gate / 4 条 Playwright 缝 / site-audit / i18n-audit / shellcheck 全靠人记着逐个跑，`fork-build.sh` 只内联了逻辑门，任何一个跳过都不阻塞出包。
4. **无自动质量报告**：逻辑门断言数、JS 断言数、site-audit HARD/SOFT、i18n 缺键、APK 确定性 sha 等指标散在各处，无连续可比趋势。
5. **CRaP 目标分 10 缺失**：无任何复杂度/覆盖量度门槛。

## Solution

维护者视角：让测试体系「补全、收敛、可比」——

1. **补齐已知漏接线**：把 17 个本可跑却漏接线的 test 方法接进 `LogicGate` 的 `run()` 列表（它们已进 `main()`，只差门侧接线），并逐方法核对确实只读仓内文件、门里能跑。
2. **加漏接线检测门**：新建检测脚本比对「`main()` 里的 testVcNNN 名单」与「`LogicGate` `run()` 名单」的差集，非空即失败——从此**任何**新测试忘接线会在构建门里变红，不再静默。
3. **补安全面测试**：① openUrl scheme 白名单修复（抽纯 JVM 可测 `sanitizeOpenUrl` 只放行 `^https?://` + **红测试先行**，ADR-0009）；② 桥契约双锁断言（JS 调用名必须在 native 端存在、native 方法至少被调一次）；③ XSS 守卫断言（fork 追加代码内 `innerHTML` 直插计数 ≤ 白名单 **2 处**、`mdRenderInto` 段落 `innerHTML`=0、`createElement`>0）；④ argv/exec 形态断言（无 `Runtime.exec(String)` 单参、LLM 路径全 `ProcessBuilder(List/数组)`）；⑤ 导出组件白名单断言（仅 MainActivity LAUNCHER / NotificationCollector / ShizukuProvider 三个 `exported="true"`）。
4. **新建聚合门**：`scripts/qa-gate.sh` 串行跑 9 项（逻辑门 / fork-verify / test-fork-gate / 4 条 Playwright 缝 / site-audit / i18n-audit / shellcheck / 逻辑门自测 / 漏接线自测），任一非 0 即失败；**独立运行、出包后装机前跑**（不阻塞 fork-build 出包）。
5. **自动质量报告**：`tools/quality/metrics.sh` 汇总 8 项指标（逻辑门断言、JS 断言、site-audit HARD/SOFT、i18n 缺键、APK sha、shellcheck、校验门/门自测标记、漏接线数）→ Markdown 表。
6. **CRaP 零依赖代理指标**：`tools/quality/crap.py` 用判定点密度 + 逻辑门/JS 断言数近似（目标 10），按类白名单报告纯逻辑类。

## User Stories

1. 作为维护者，我想把 17 个本可跑的漏接测试接进逻辑门，以使 fork 构建门真正执行它们的断言而不是静默跳过。
2. 作为维护者，我想新增一条「漏接线检测」检查，以使任何新 testVcNNN 只进 `main()` 未进 `LogicGate.run()` 时构建门变红。
3. 作为维护者，我想在检测失败时看到差集名单（哪些方法漏接），以快速定位。
4. 作为维护者，我想逐方法确认那 17 个方法只读仓内文件，以使接线后门里不会因缺文件崩溃。
5. 作为维护者，我想 openUrl 只放行 http(s)，以使模型输出或 SERP 里的 `intent://`/`tel:`/`sms:`/`market://` 链接不再拉起任意应用/发短信/打电话。
6. 作为维护者，我想先写一个必红的 openUrl 白名单测试，以使修复有可复现的失败证据（TDD）。
7. 作为维护者，我想断言每个 JS `bridge("…")` 调用名在 native 端 `@JavascriptInterface` 存在，以使静默返回 `""` 的坏桥名被门拦住。
8. 作为维护者，我想断言每个 native `@JavascriptInterface` 方法至少被 JS 调用一次，以使死接口（僵尸方法）不积累。
9. 作为维护者，我想断言 fork 追加代码里 `innerHTML` 直插次数 ≤ 白名单 **2 处**且 `mdRenderInto` 段落为 0，以使模型输出（不可信）不会走 `innerHTML`（白名单 2 处均为 `cmdPreview` 的 `[cmd]` 日志行预览，ADR-0007，非模型输出注入面）。
10. 作为维护者，我想断言无 `Runtime.exec(String)` 单参形式，以使 LLM 路径不会被 shell 解析注入。
11. 作为维护者，我想断言导出组件白名单只有 MainActivity(LAUNCHER)/NotificationCollector/ShizukuProvider，以使跨用户/跨组件暴露不扩散。
12. 作为维护者，我想 qa-gate.sh 串行聚合 9 项校验且任一失败即失败，以使「一条命令全绿」成为可交付前提。
13. 作为维护者，我想 qa-gate.sh 在出包后、装机前独立运行，以使 UI 侧校验失败不会毁掉一个能装好的 APK。
14. 作为维护者，我想 qa-gate.sh 有正反自测（篡改 → 必红），以使聚合门本身有防回归（镜像 test-fork-gate 模式）。
15. 作为维护者，我想构建后自动产出 8 项质量指标表，以使指标连续可比、驱动改进。
16. 作为维护者，我想漏接线数出现在指标表里，以使「静默不跑」的风险有趋势线可盯。
17. 作为维护者，我想 CRaP 代理指标（目标 10）按类报告，以使复杂度/覆盖度有个可判定的门槛。
18. 作为维护者，我想 JS 侧权限拒绝路径（如剪贴板/存储）在 Playwright 缝里模拟，以使真实降级行为被断言而不是只读源码。
19. 作为维护者，我想全部新校验零新增外部依赖（离线可跑），以使本机工具链不因测试体系膨胀。
20. 作为维护者，我想 AGENTS.md/CONTEXT.md 更正 app.js 行数描述（187 行非单行），以使后续 agent 不用重复踩坑。
21. 作为维护者，我想密钥扫描不做（已定），以使不引入一个零命中的额外流程。
22. 作为维护者，我想 JUnit/Gherkin/PIT/JS 覆盖率/eslint/android lint 不引入（已判不必要），以使测试体系不被低信噪比的工具拖累。

## Implementation Decisions

- **模块**：`LlamaLogicTest` + `LogicGate`（接 17 方法 + 新增安全契约测试）、`MainActivity` 的 `openUrl`（抽 `sanitizeOpenUrl`）、新增 `qa-gate.sh`（聚合门）、新增 `test-logic-gate.sh`（逻辑门正反自测，镜像 `test-fork-gate.sh` 模式）、新增漏接线检测脚本（比对 main() 名单与 run() 名单差集）、新增 `tools/quality/`（metrics 汇总 + crap.py 代理指标）、文档（AGENTS.md/CONTEXT.md/GLOSSARY.md 同步）。
- **接口契约**：
  - `sanitizeOpenUrl(String) → String`：纯 JVM 静态；只放行 `^https?://`，其余返回 null；`openUrl` 调它、null 则不导航不 toast。
  - 漏接线检测：`main()` 里的 `testVcNNN` 名单 ⊖ `LogicGate` `run()` 名单 = 差集，非空即失败，输出差集名单。
  - `qa-gate.sh`：串行跑 9 项（逻辑门 / fork-verify / test-fork-gate / 4 条 Playwright / site-audit / i18n-audit / shellcheck / 逻辑门自测 / 漏接线自测），任一非 0 → exit 1；独立运行、不阻塞 fork-build。
  - `metrics.sh`：输出 8 字段 Markdown 表（逻辑门断言、JS 断言、HARD/SOFT、i18n 缺键、APK sha、shellcheck、门/门自测、漏接线数）。
  - `crap.py`：判定点密度 + 断言数 → 按类 CRaP 近似分，>10 报警；只报纯逻辑类白名单（search/、LlamaServerManager.buildCommand 段等）。
- **安全契约测试形态**：桥契约 / XSS 守卫 / argv 形态 / 导出组件白名单都是「读源码字符串做契约锁定」的逻辑门断言（既有 `testVcNNN` 模式），非运行时打桩。
- **XSS 白名单 = 2 处的理由**：两处 `innerHTML` 直插均属 `cmdPreview` 的 `[cmd]` 日志行预览（ADR-0007）——一处 `esc()` 转义后仅加两个固定 `<span>` 标签、一处清空赋值，不是模型输出注入面；模型输出路径 `mdRenderInto` 渲染器 IIFE 内 `innerHTML` 仍为 **0**（不可信内容禁直插）。若未来新增第三处，必须先证明它不在模型输出路径上，否则降回更严。
- **新增测试双接线**：所有新 `testVcNNN` 必须同时进 `main()` 序列与 `LogicGate` `run()` 列表（#555）。

## Testing Decisions

- **好测试的标准**：只测外部行为——逻辑门断言「公开可观察的契约」（命令构造、桥名集合、源码守卫、openUrl 结果），不测私有实现细节；qa-gate 自测「篡改 → 必红」测的是门的行为而非门内部。
- **测哪些模块**：逻辑门（Java 契约 + 17 方法回归）、qa-gate.sh（正反自测）、sanitizeOpenUrl（纯 JVM 直接断言）、CRaP 代理指标（跑 repo 断言输出形态）、漏接线检测（构造漏接场景断言差集非空）。
- **先例**：`testVcNNN` 双接线（#555）、`test-fork-gate.sh` 正反两向（真品 PASS + 篡改副本 FAIL）、既有 Playwright 权限模拟（剪贴板 `writeText` 拒绝 → `execCommand` 回退）。

## Out of Scope

- **密钥扫描**（q1 用户决定不做；仓库实测 0 命中）。
- **JUnit 迁移 / Gherkin / PIT 变异测试 / JS 覆盖率 / eslint / android lint**（工具选型判不必要或不可用；逻辑门 + test-fork-gate 已是等价物，build-tools 无 lint 二进制，app.js 第 1 行压缩块毁掉覆盖率粒度）。
- **真机权限弹窗 / Shizuku binder / FGS type 行为**（走既有装机验收通道：NP MCP + `FORK_GADGET=1` Frida-gadget）。
- **DSpark 运行时验收**（vc244 已装机，延期待 drafter 模型）。
- **全局行覆盖率 / 全 App 圈复杂度**（Android 依赖类 PC-JVM 不可实例化，数字无意义）。

## Further Notes

- qa-gate 独立运行（q14）意味着它靠流程约定而非编译器强制——缓解：质量报告作为交付前证据，装机验收前必须见到 qa-gate 全绿。
- CRaP 代理指标非精确覆盖——用于趋势对比而非绝对判定。
- 17 个漏接方法接线前须逐方法核对确实只读仓内文件（避免接上后门里因缺文件崩溃）；若个别方法在门里失败，属「门供给不足」而非 App bug，需按 #553 模式补 classpath。
- 本任务完成后逻辑门断言数将上升（新增安全契约 + 17 方法回归），所有计数同步进 CONTEXT.md 与质量报告。
