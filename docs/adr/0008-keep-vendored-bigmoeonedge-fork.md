# 保持内嵌的 BigMoeOnEdge fork，不重编到上游 stock llama.cpp

App 跑的是 DeepSeek 的 BigMoeOnEdge fork（`LLAMA_BUILD_NUMBER=0.58.0`），不是上游 ggml-org/llama.cpp；该 fork 已带 `--reasoning-effort`（`minimal/low/medium/high/xhigh/max`）与 DeepSeek-V4 的 `--spec-type draft-dspark`（+`--spec-draft-model`/`--spec-draft-p-min`）。决定**不升级 llama.cpp 到上游**。

**Status**: accepted (2026-12-18)

## 理由

- 上游 ggml-org/llama.cpp 已到 v1.2.0（2026-12-16），但**不支持 DeepSeek-V4 的 DSpark**——它的 `draft-dspark` 只支持 Qwen3/Spark2.5 骨架的 drafter，重编到上游会**丢失** DSV4 DSpark 支持，而那正是本项目要接的能力。
- 内嵌 fork（0.58.0）已领先最新公开 BigMoeOnEdge release（v0.57.1，2026-12-16），基本就是当前线——「跟上版本」在这条线上没有动作可做。
- native 库随官方 APK 原样拷贝；上游官方仓库（`PocketOrca/PocketOrca-LLM`，非 qwerkilo）最新 release = v1.5.5（2026-12-10），无更新，无移植动作。

## 后果

- DSpark / 思考强度这类能力全部建在内嵌 fork 之上，不受上游升级影响。
- **被动跟进策略**：DeepSeek 发布更新官方 APK（带新 native 库）或公开 BigMoeOnEdge 新 release 时，再评估重移植 native 库——不是主动升级。
