# 思考强度可选 + DSpark 支持 + llama.cpp 版本核实 设计

**日期**: 2026-12-18（grill 定稿，7 个决策全部锁定）
**状态**: 设计定稿，尚未实现

## Summary

用户三连问——深度思考开关要能选强度、看看能不能支持 dspark、同时更新 llama.cpp 版本。核查后确认：App 内嵌的是 DeepSeek 的 BigMoeOnEdge fork（`LLAMA_BUILD_NUMBER=0.58.0`），**已经带** `--reasoning-effort`（`minimal/low/medium/high/xhigh/max`）与 DeepSeek-V4 的 `--spec-type draft-dspark`——引擎能力都在，问题只在 App 侧接线与模型文件。三件事定为：①思考强度从二元升级为 **6 档**（关/低/中/高/超高/最高→`off`/`low`/`medium`/`high`/`xhigh`/`max`），服务端 `--reasoning-effort` 兜底 + 请求体 `reasoning_effort` 覆盖（双传、即时生效），只给 llama.cpp 路径加强度、bmoe 保留二元开关，`btnThink` 换 6 段分段控件；②DSpark **完整实现**（新 profile + drafter 文件管理/UI 选择，以现有 MTP 档为模板）——诚实预期是只对 V4-Flash-0731/Pro（284B）目标 + ~7GB drafter 有意义；③**llama.cpp 不动**——fork 已当前（领先最新公开 BigMoeOnEdge v0.57.1）、且是唯一带 DSV4 DSpark 的线，升上游 v1.2.0 会丢 DSpark（ADR-0008）。

## Terms

见 `CONTEXT.md`。本 grill 新增术语（`GLOSSARY.md`）：

- **思考强度档位** — 深度思考（链式思考）的强度档位；App 原为二元「深度思考 开/关」，现定为 6 档：关/低/中/高/超高/最高。_Avoid_: 思考力度、thinking budget
- **草稿模型（drafter）** — 投机解码里替目标模型提前提出候选 token 的独立小模型，与目标模型分开加载；它由哪个目标训练决定能否搭用。_Avoid_: draft model、草稿机
- **DSpark** — DeepSeek-V4 的半自回归并行草稿模型 + 置信度校验的投机解码方案。_Avoid_: ds-parks、dsparc

## Why

「深度思考的开关不能选择思考强度，我需要能够选择思考强度。然后目前项目还不支持dspark，看看能不能支持。同时更新llama.cpp的版本。」

现状：Chat 页只有一个「深度思考 开/关」二元开关（`enable_thinking`），无强度；dspark 没有任何 profile/UI；llama.cpp 版本从未核对。

## Locked decisions

- **q2 · 思考强度档位**（durable）：**6 档** 关/低/中/高/超高/最高 → `off`/`low`/`medium`/`high`/`xhigh`/`max`（native 已核实支持 `xhigh`/`max`，`low<medium<high<xhigh<max`）。_落选_：B 三档（少「低」档）、C 二元+token 预算（token 上限不是标准 effort 语义、不映射 native）、D 两档（不满足「能选强度」）。
- **q3 · 传参位置**（durable）：**双传**——服务端 `--reasoning-effort` 兜底 + 请求体 `reasoning_effort` 覆盖（即时生效、不重启引擎）。_落选_：A 只请求体（无服务端兜底，模板默认可能不同）、B 只服务端（改档要重启引擎）。
- **q6 · DSpark 落地程度**（durable）：**完整实现**——新 profile + drafter 文件管理/UI 选择（以现有 MTP 档 `--spec-type draft-mtp` 为模板）。_落选_：B 只做「加载 drafter+选 spec」能力（半吊子）、C 只做可行性调研写进文档（不实现等于没支持）、D 不做（放弃）。诚实预期：只对 V4-Flash-0731/Pro 目标 + ~7GB drafter 有意义。
- **q7 · llama.cpp 版本**（durable）：**不动**——fork 已当前（领先最新公开 BigMoeOnEdge release v0.57.1，2026-12-16）、且是唯一带 DSV4 DSpark 的线；升上游 v1.2.0 会**丢** DSpark。→ **ADR-0008**（保持内嵌 BigMoeOnEdge fork，不重编到上游 stock llama.cpp；被动跟进官方新版）。_落选_：B 被动跟进（作为零成本策略保留在 ADR 后果里）、C 升上游重编（丢 DeepSeek 定制与 DSV4 DSpark）。

## Routine choices

- **q1 · 范围与顺序**：三件都做，顺序 思考强度 → DSpark → llama.cpp 版本核实（先做最小的、避免把不成熟的两件拖进来）。
- **q4 · bmoe 引擎**：只给 llama.cpp 路径加强度；bmoe 路径保留二元开关（bmoe 无强度语义，不假装支持）。
- **q5 · UI 形态**：`btnThink` 换成 6 段分段控件（关/低/中/高/超高/最高；360px 用胶囊或两行布局，触控 ≥44px、无新依赖——ADR-0007/#496/#497）。

## Verified facts

- **引擎不是 stock llama.cpp**：App 内嵌的是 DeepSeek 的 BigMoeOnEdge fork（`LLAMA_BUILD_NUMBER=0.58.0`，非上游 0.x），随官方 v1.5.5 APK 的 .so 原样拷贝。该 fork **已带** `--reasoning-effort`（arg help 已核实：接受 `default/minimal/low/medium/high/xhigh/max`）+ 请求体 `reasoning_effort` + jinja cap `caps_apply_reasoning_effort`（native 有 capability check「>>> Running capability check: reasoning effort」），以及 `--spec-type draft-dspark|draft-dflash|draft-eagle3|draft-mtp` + `--spec-draft-model` + `--spec-draft-p-min`。
- **DSpark drafter GGUF 已存在**（社区转换）：Unsloth `DeepSeek-V4-Flash-0731-GGUF` 的 `dspark/...-Q8_0.gguf`（10.90GB）/ `-BF16.gguf`（11.31GB）；混合量化 ~6.5-7GB（如 `alessandrobologna` Q2_K-Q8_0 6.97GB）。drafter 是**独立 GGUF**，经 `-md/--spec-draft-model` 单独加载（与目标 `-m` 分开）；`--spec-type draft-dspark` 需 Markov 头（不传自动识别）；`--spec-draft-p-min` 用置信度头截断。
- **关键限制**：drafter 为特定目标训练——只对 DeepSeek-V4-Flash-0731（或 Pro）目标有效，该目标 284B 级；手机上 llama.cpp 跑 284B + 7-11GB drafter 很重。
- **上游不支持 DeepSeek-V4 的 DSpark**：ggml-org/llama.cpp v1.2.0（2026-12-16，nightly b13368）只支持 Qwen3/Spark2.5 骨架；只有 DeepSeek fork 支持 DSV4 DSpark。
- **llama.cpp 版本已经当前**：内嵌 fork（0.58.0）领先最新公开 BigMoeOnEdge release（v0.57.1，2026-12-16）；官方上游仓库 `PocketOrca/PocketOrca-LLM`（非 qwerkilo）最新 release = v1.5.5（2026-12-10），无更新。

## Risks

- **DSpark 实际只在跑 V4-Flash-0731/Pro（284B）时有效**；284B + drafter 在手机上吃紧，可能「有能力但用不上」。
- **思考强度档位是否生效取决于 chat template**：native 有 `caps_apply_reasoning_effort` capability check，模板不支持则 `reasoning_effort` 被忽略（降级为默认档，不报错）。
- **bmoe 引擎无强度语义**：只保留二元开关，不假装支持分档。

## Deferred

无（7 个决策全部锁定，无遗留问题）。

## Open threads

无。
