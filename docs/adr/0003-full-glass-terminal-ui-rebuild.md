# C 玻璃终端 UI 系统全站重建（覆盖全部页面）

旧 fork 的 C 玻璃终端 UI 系统（6 档尺度、40px 页标题、等宽键值行、地平线、数字落位、深色单独设计、宽屏左栏，以及修正过的抽屉、日志台面、发送键）随旧工作区丢失，只剩规则记录（见 ADR-0007）。v1.5.5 已有 11 个页面（`pageServer`、`pageChat`、`pageSettings`、`pageSearch`、`pageCli`、`pageRag`、`pageSpeech`、`pageAsr`、`pageMcp`、`pageOutbox`、`pageServices`）。决定整套重建并覆盖全部页面：先出原型评审，再逐页验收。

**Status**: accepted (2026-12-15)

## Considered Options

- 先核心后新页（服务/对话/设置/搜索/CLI 精修，新页面只换 token）——新页面会与旧页面两套语言。
- 不重建（沿用上游 v1.5.5 界面，只做行为修复）——放弃旧 fork 唯一的视觉成果与已修排版问题。

## Consequences

这是最大的一块工作量：需要重做原型、对比度与布局验收，且要在 v1.5.5 的 11 页上逐页验证。硬约束沿用 ADR-0007。
