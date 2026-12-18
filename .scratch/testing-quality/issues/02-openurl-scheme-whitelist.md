# 02: openUrl 只放行 http(s)——白名单修复红测试先行

**What to build:** 堵上越权/注入缺口里唯一真实可利用的一处。`Vc131.openUrl` 现在把任意 URI 交给 `ACTION_VIEW`，而调用方是模型输出的 Markdown 链接与搜索引擎返回的 URL（攻击者可控）——`intent://`/`tel:`/`sms:`/`market://` 均可被触发。抽纯 JVM 可测的 `sanitizeOpenUrl`（只放行 `^https?://`，其余返回 null），`openUrl` 调它、null 则不导航不 toast。**红测试先行**：先写必红的 openUrl 白名单测试（当前无过滤函数 → 断言必红），再实现修复让它转绿。ADR-0009。

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] 红测试先写：`sanitizeOpenUrl("intent://…") == null`、`"tel:"`/`"sms:"`/`"market://"` 均 null、`"https://…"`/`"http://…"` 原样通过（当前必红，证明缺口存在）
- [ ] `sanitizeOpenUrl` 实现 + `openUrl` 接线（null 不导航不 toast）
- [ ] 测试转绿并双接线进逻辑门
- [ ] 逻辑门全绿，`chat-md-test` 的 Markdown 链接渲染（`[t](url)` 走 openUrl）不回归
- [ ] 文档同步（ADR-0009 状态、CONTEXT.md 安全面条目）

