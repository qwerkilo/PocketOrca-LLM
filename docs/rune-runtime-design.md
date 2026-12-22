# 设计文档：anomalyco/rune 是否值得引入以提升运行效能

**状态**：已定稿（2026-12-22，grill-docs-ui）· **结论：不值得采用**
**会话**：20261222-131102-d68e

## Summary

本 fork 的运行效能瓶颈在**推理侧**（llama.cpp / LiteRT 在 8080 端口跑模型），UI 只是 WebView 薄层（index.html ≈1485 行 + app.js，11 页），UI 成本相对推理是零头。`anomalyco/rune` 是 **native GPU-rendered Rust UI framework**（README：macOS/Windows/Linux/iOS/Android/web，自带 renderer/text/layout/springs、120Hz feel），但它**只渲染 UI、不触碰推理**，且目前是 `0.0.0-dev.N` 开发快照（README：Pinning a `dev` git revision is the supported way）；本 fork 构建链是 Java-only（aapt2 + d8 + apksigner，无 cargo/rust/ndk/clang）。

**结论：不值得采用**——Rune 触及不到推理瓶颈；UI 成本是零头；迁移要新增整套 Rust/NDK 构建线且依赖 dev 快照。收益上限封顶、成本确定且高。

## Terms

见 `CONTEXT.md`。本次引入的术语：

- **运行效能**：本次限定为 **UI 层**——界面流畅度、页面切换、冷启动。避免与「推理吞吐（token/s）」「内存占用」混用。

## Why

用户问「如果用 https://github.com/anomalyco/rune 会不会提高运行效能」。用户希望判断引入 rune 是否值得，并以「出结论、不动代码」为本次边界。

## Locked decisions

- **Q3（durable）：Rune 值不值得采用 → 不值得**。拒绝的选项与理由：
  - **A（推荐）不值得采用**——Rune 触及不到推理瓶颈；本应用 UI 成本相对推理是零头；迁移要新增整套 Rust/NDK 构建线且依赖 `0.0.0-dev.N` 快照。收益上限封顶、成本确定且高。
  - **B 值得，作为长期 UI 重写方向单独立项**——与本次「只要结论」边界不符；且 UI 重写是 1485 行 HTML + 11 页的大工程，应单独评估迁移成本。
  - **C 先做最小 PoC**——PoC 大概率复现「UI 是零头」的结论，而搭 Rust/NDK 工具链的成本不小。

  > 注：此决策**未建 ADR**——它不满足 domain-modeling 的 ADR 三条件（「硬可逆性」弱：未提交任何代码、随时可重访），故只在 `CONTEXT.md` 记录，不再新增 `docs/adr/` 文件。

## Routine choices

- **Q1：运行效能指哪一层 → UI 层**（界面流畅度、页面切换、冷启动）。Rune 是 UI 框架，唯一切入点是 UI 层。
- **Q2：本次边界 → 只要结论，出设计文档，不动代码**。
- **Q4：「UI 是零头」要实测吗 → 不用**。无论 UI 成本高低，Rune 不碰推理瓶颈、迁移成本巨大，结论方向不变；实测只是把「零头」换成毫秒数，要数据另立项。

## Verified facts

- **Rune 是什么**（README）：native GPU-rendered Rust UI framework for macOS, Windows, Linux, iOS, Android and the web, with its own renderer, text, layout and springs；analytic springs，120Hz feel。
- **Rune 稳定性**（README）：Pinning a `dev` git revision is the supported way；发布 30-crate `0.0.0-dev.N` 开发快照（`rune-ui` 及 companion crates）。
- **Rune 目标平台含 Android**（README targets），但接入需要 Rust/NDK 工具链。
- **本 fork 构建链**：Java-only——aapt2 + d8（R8 9.6.3）+ apksigner；`grep` `scripts/fork-build.sh` 无 cargo/rust/ndk/clang 命中。
- **本应用 UI**：纯 WebView——index.html（≈1485 行）+ app.js（187 行：行 1 上游压缩块 + 行 2–188 可读 fork 代码），11 页，无第三方库/网络字体（ADR-0007 / 记忆 #496）。
- **本应用运行成本**：推理侧——llama.cpp / LiteRT 在 8080 端口跑模型；UI 相对推理是零头（结构性判断，**未实测**毫秒数）。

## Risks

- **不引入 Rune 的风险**：无——本次只改文档、不动代码。
- **若未来重新考虑 Rune**：需重新评估 (a) Rune 是否已脱离 dev 快照、(b) 是否有实测的 UI 层成本数据支撑、(c) Rust/NDK 工具链的接入成本。
- **记录风险**：`CONTEXT.md` 已记结论，未来读者不会重复走「Rune 值不值得」的弯路。

## Deferred

无。

## Open threads

无。
