# 思考强度可选 + DSpark 支持 + llama.cpp 版本核实 — 规格书

**Status**: ready-for-agent
**日期**: 2026-12-18
**上游**: grill 定稿（7 决策全锁）+ 设计文档 `docs/reasoning-strength-dspark-design.md` + ADR-0008

## Problem Statement

Chat 页的深度思考开关是二元的（开/关），没有强度选择——用户想选思考强度。项目当前不支持 dspark（DeepSeek-V4 的半自回归并行草稿模型 + 置信度校验的投机解码），用户想知道能不能支持。llama.cpp 版本从未核对。

## Solution

1. **思考强度从二元升级为 6 档**：关/低/中/高/超高/最高 → `off`/`low`/`medium`/`high`/`xhigh`/`max`（native 已核实支持 `xhigh`/`max`）。档位**双传**：请求体 `chat_template_kwargs` 带 `enable_thinking` + `reasoning_effort`（每请求、即时生效、不重启引擎），服务端启动命令带 `--reasoning-effort <档位>`（兜底）。`btnThink` 换成 6 段分段控件。bmoe 引擎路径**保留二元开关**（无强度语义，不假装支持）。
2. **DSpark 完整支持**：新 profile `dspark`（对标现有 `mtp` 投机解码档）：`--spec-type draft-dspark --spec-draft-model <drafter 路径> --spec-draft-p-min <阈值>`；drafter 文件由用户指向（镜像模型文件选择），路径持久化、不自动下载。
3. **llama.cpp 不动**（ADR-0008）：内嵌 DeepSeek fork 已当前（领先最新公开 BigMoeOnEdge v0.57.1）、且是唯一带 DSV4 DSpark 的线；升上游 v1.2.0 会丢 DSpark。非代码产出。

## User Stories

1. 作为 Chat 用户，我想在 6 档里选择思考强度（关/低/中/高/超高/最高），以便按对话控制模型思考多深。
2. 作为 Chat 用户，我想强度选择在**下一条消息**即时生效，以便不必重启引擎。
3. 作为 Chat 用户，我想看到全部 6 档并一步点选（6 段分段控件替代原开/关按钮），以便一次看清所有档位。
4. 作为 Chat 用户，我想「关」档行为与现在的关闭完全一致，以便不丢失无思考路径。
5. 作为 Chat 用户，我想档位标签用我的语言显示（zh-TW/en），以便控件可读。
6. 作为 Chat 用户（llama.cpp 路径），我想启动命令带上所选档位（`--reasoning-effort`），以便请求体漏传时服务端仍有正确兜底。
7. 作为 Chat 用户（bmoe 引擎），我想思考控件保持二元开/关，以便不被显示引擎兑现不了的档位。
8. 作为深度用户，我想为 DeepSeek-V4-Flash-0731/Pro 模型选 dspark 档，以便引擎用 DSpark 草稿模型跑投机解码。
9. 作为深度用户，我想把应用指向一个 drafter GGUF 文件（镜像模型文件选择），以便自备 drafter 而无需应用下载。
10. 作为深度用户，我想 drafter 路径被持久化，以便重启后仍在。
11. 作为深度用户，我想 dspark 档的启动命令包含草稿路径、spec 类型与置信度阈值，以便服务端正确初始化投机解码。
12. 作为用户，我想知道内嵌 llama.cpp fork 已当前、且是唯一带 DSV4 dspark 的线，以便升级不丢 dspark。
13. 作为用户，我想分段控件满足触控/对比度/响应式规则（≥44px、深浅双主题、360px 起），以便可用。
14. 作为维护者，我想请求体契约与启动命令契约被测试锁住，以便未来改动不悄悄破坏强度行为。
15. 作为维护者，我想 dspark 档被逻辑门锁住，以便 spec 类型/草稿参数不回归。
16. 作为用户，我想思考强度在应用重启后仍被记住，以便不必重新选。
17. 作为维护者，我想分段控件与强度档位进既有视觉审计，以便不引入可测的 UI 回归。
18. 作为用户，我想档位选择对不支持强度能力的聊天模板安全降级（模板无 `reasoning_effort` 能力时忽略该字段），以便不出错。
19. 作为用户，我想 dspark 档对没有置信度头的 drafter 安全处理（阈值默认关闭），以便不触发引擎报错。
20. 作为维护者，我想 bmoe 路径断言不带 `--reasoning-effort`，以便锁定「bmoe 无强度语义」这一设计。

## Implementation Decisions

**模块/契约**（不列文件路径，防过时）：

- **思考强度值**：把现有二元思考状态（`thinkOn` 布尔）升级为 6 级值 `off`/`low`/`medium`/`high`/`xhigh`/`max`。映射：`off` → `enable_thinking:false`（不发送 `reasoning_effort`）；其余 → `enable_thinking:true` + `reasoning_effort:<档位>`。native `--reasoning-effort` 接受 `minimal/low/medium/high/xhigh/max`（arg help 已核实），`low<medium<high<xhigh<max`。
- **请求体契约（每请求）**：`chat_template_kwargs` 加 `reasoning_effort:<档位>`（非 off 时）；`enable_thinking` 沿用现有语义。即时生效、不重启引擎。
- **启动命令契约（服务端兜底）**：llama.cpp 启动命令在现有 `--reasoning on|off` 之外追加 `--reasoning-effort <档位>`（由档位值驱动，与请求体双传）；bmoe 引擎路径**永不**带 `--reasoning-effort`（自有 argv 构建）。
- **UI**：`btnThink` 换成 6 段分段控件（关/低/中/高/超高/最高）。触控 ≥44px、无新依赖、360px 起可用、深浅双主题、符合玻璃终端视觉规则（ADR-0007/#496/#497）。档位 label 进 i18n 静态字典（zh-TW/en）+ merge 块（#538）。
- **持久化**：档位存到与现有思考开关同一设置通道，重启后保留。
- **dspark 档**：新 profile `dspark` 对标现有 `mtp` 投机解码档：`--spec-type draft-dspark --spec-draft-model {DRAFT} --spec-draft-p-min <阈值>`。drafter 路径经占位符 `{DRAFT}` 代入（镜像 `{MODEL}` 代入）；drafter 文件选择镜像模型文件选择（用户指向 GGUF、路径持久化、不自动下载）。
- **置信度阈值**：`--spec-draft-p-min` 默认关闭（0）/不设——fork 对无置信度头的 drafter 在非零阈值下报错；阈值作为用户可配置项。
- **llama.cpp**：无代码改动；ADR-0008 记录保持内嵌 fork、被动跟进官方新版。

**架构/技术说明**：

- DSpark 引擎能力已在（fork 带 `--spec-type draft-dspark`）；本规格只做 App 侧接线（profile + drafter 文件管理）。
- DSpark 只对特定目标（DeepSeek-V4-Flash-0731/Pro，284B）有效；drafter 与目标不匹配时投机解码不初始化（fork 按草稿模型识别类型）。诚实预期：设备跑不动 284B 目标就不选该档。

## Testing Decisions

- **好测试 = 只测外部行为**（可观察契约），不测实现细节。三处各验其对外契约：
  - **JS 请求体契约**：驱动真实 `chatSend` 路径，断言发送的请求体 `chat_template_kwargs` 的 `enable_thinking`/`reasoning_effort`（外部契约——真正发给服务端的载荷）。
  - **启动命令契约**：调用启动命令构建（真实 argv），断言 llama.cpp 路径含 `--reasoning-effort <档位>`、dspark profile 含 `--spec-type draft-dspark`/`--spec-draft-model`/`--spec-draft-p-min`、bmoe 路径不含 `--reasoning-effort`。
  - **UI 视觉契约**：渲染真实分段控件，断言触控 ≥44px、360/412/1280px 无溢出、深浅双主题、对比度达标。
- **测试模块**：chat 请求体构造（JS）、启动命令构建（Java）、分段控件（UI）。
- **既有先例**：`tools/chat-reasoning-test.mjs`（JS 行为，19 断言）、`LlamaLogicTest.testVcNNN` + `tools/logic/LogicGate.java`（命令断言，先例 `testVc237` 等）、`tools/chat-shot.mjs` + `tools/site-audit.mjs`（视觉，66 组合）。全部既有接缝（用户已确认），无新接缝。

## Out of Scope

- **升级 llama.cpp 到上游 v1.2.0**——已决定不做（ADR-0008，会丢 DSV4 DSpark）。
- **在设备上运行 dspark 目标模型（284B V4-Flash-0731/Pro）**——profile 接线是代码事，能否跑是用户硬件事。
- **自动下载 drafter**——用户自备文件。
- **bmoe 引擎获得强度语义**——保留二元开关，不假装支持。
- **搜索引擎/WAF 等外部问题**——非本规格。
- **玻璃终端视觉系统本身的改动**——分段控件须适配现有规则，不改变规则。

## Further Notes

- drafter 只对特定目标有效；用错目标可能不初始化投机解码（fork 识别类型、不匹配则不初始化，不崩溃）。
- `--reasoning-effort` 对无该能力的聊天模板是 no-op（fork 有 capability check），档位选择仍安全（降级默认）。
- 3 个测试接缝已与用户确认（JS 行为 / 原生命令 / 视觉），全部既有。
