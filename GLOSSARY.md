# PocketOrca-LLM Fork

这是 PocketOrca-LLM 源码 fork 的上下文：以 qwerkilo 上游 v1.5.5 源码为基线，产出可在个人设备上长期覆盖升级的自建 APK，并带回旧定制。

## Language

**源码基线**:
qwerkilo/PocketOrca-LLM 的 master：上游 v1.5.5 源码（bc70aaf），四份资产与官方 APK 逐字节一致。
_Avoid_: 上游仓库

**旧定制**:
v1.5.0 时期旧 fork 上的全部改动：C 玻璃终端 UI 系统、行为修复、--alias 补丁、测试套件与 ADR（磁盘上已无副本）。
_Avoid_: 我们的补丁

**混合整包构建**:
Java 从仓库源码全量编译成 dex，assets 用仓库文件，原生库与资源复用官方 APK 原样，自建证书签名的一键出包方式。
_Avoid_: 源码构建

**思考强度档位**:
深度思考（链式思考）的强度档位。App 原为二元「深度思考 开/关」，现定为 6 档：关/低/中/高/超高/最高。
_Avoid_: 思考力度、thinking budget

**草稿模型（drafter）**:
投机解码里替目标模型提前提出候选 token 的独立小模型，与目标模型分开加载；它由哪个目标训练决定能否搭用。
_Avoid_: draft model、草稿机

**DSpark**:
DeepSeek-V4 的半自回归并行草稿模型 + 置信度校验的投机解码方案。
_Avoid_: ds-parks、dsparc

**逻辑门**:
fork 构建内嵌的 PC-JVM 断言集（`LogicGate` + `LlamaLogicTest`）：只执行硬编码 `run()` 列表里的方法，任一失败即 FORK_BUILD_FAIL。不是 JUnit。
_Avoid_: 单元测试框架、测试框架

**双接线**:
新逻辑测试必须同时进 `LlamaLogicTest.main()` 序列与 `LogicGate` 的 `run()` 列表，否则在构建门里静默不跑。
_Avoid_: 注册、登记、接线（单指一处）

**漏接线**:
只接进 `main()` 却未进 `LogicGate` `run()` 列表的 `testVcNNN`，构建门实际不执行、计数不变、误判通过。
_Avoid_: 跳过、禁用

**测试缝**:
一条可重复运行的验证入口（逻辑门 / Playwright 行为测试 / 站点审计 / 产物校验门 / 视觉截图）。不是单个测试用例。
_Avoid_: 测试用例、测试脚本、测试套件

## Pointers

- `CONTEXT.md` — 当前状态与文档地图
- `docs/adr/` — 锁定的决策（0001–0006 本次同步；0007 重录的玻璃终端 UI 规则；0008 保持内嵌 fork 不升上游 llama.cpp；0009 openUrl 只放行 http(s)）
- `docs/upstream-sync-v155-design.md` — 本次 v1.5.5 同步的完整设计
- `docs/reasoning-strength-dspark-design.md` — 思考强度 / DSpark / llama.cpp 版本的定稿设计
- `docs/testing-quality-system-design.md` — 测试用例体系补全与质量工具选型的定稿设计
