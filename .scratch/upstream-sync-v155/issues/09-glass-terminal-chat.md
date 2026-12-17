# 09: 玻璃终端 Chat 页

**What to build:** 用已落地的玻璃终端设计系统端到端重建 Chat 页：保留上游对话功能与已带回的搜索/参考文献行为，统一标题、消息、思考块、Markdown、输入与发送/停止/搜索中状态、地平线锚底以及响应式布局。

**Blocked by:** 08（玻璃终端设计系统、外壳与 Server 页）

**Status:** resolved

- [x] Chat 页采用同一玻璃终端系统：display 级身份锚点、标题/状态、正确的信息层级与间距、地平线锚底（`margin-top:auto`）、窄屏底栏/宽屏左栏一致、浅/深双主题对比度达标。
- [x] Composer 在 360px 起不撑破不重叠；发送/停止按钮状态与文案正确、使用实心可读主色（不依赖未定义 token）；输入与发送触控 ≥44px；联网搜索按钮/文案/搜索中状态与 03/04 行为一致。
- [x] 思考块、Markdown 列表与行内代码/代码块、参考文献区、空态/加载态/错误态纳入同一尺度；参考文献点击复制链接行为保持；不丢流式、停止、重发、上下文/槽、删除/新对话等上游行为。
- [x] 浏览器冒烟通过；归档手机/宽屏 × 浅/深截图与去色/6px 模糊/只看色块层级证据。

**Findings / decisions (2026-12-17, vc228):**

- **Markdown 不入气泡**：上游 `chatStreamBubble`/`chatAddBubble` 用 `textContent`（`t.body.textContent=chatBody`），Chat 气泡是纯文本 `pre-wrap`，不渲染 Markdown（无列表/行内码/代码块样式可缩放）。本次把气泡正文纳入同一尺度（`--fs-b`/1.6、`--r-btn` 圆角），不新增 Markdown 渲染器（超范围新行为）。
- **空态补全**：上游 `app.js` 本就有 `$("chatEmpty").remove()`（首条消息时移除），但 `index.html` 从未有 `#chatEmpty` 元素——本次补上该元素（居中提示「输入消息开始对话」），完成上游预留的空态；行为测试钉住「首条消息前存在、首条消息后移除」。
- **发送键三态**：`#btnChatSend` 用 `MutationObserver` 跟随真实 `textContent`（`T("停止")`→`.stop` 红色、`T("搜索中…")`→`.searching` 暗色、其余→`.cta` 绿色渐变），不依赖 `window._chatStreamOn` 推断；`chat-search-test` 断言 `.searching` 等待中/结束后移除、`.stop` 流式中/回发送后移除（19→23 断言）。
- **Composer 玻璃卡片**：`#chatInputRow` 升为卡片（`--surface`/`--line`/`--r-card`），`margin-top:auto` 锚底；图标按钮 40→44px、`#chatInput`/`#btnChatSend` ≥44px；发送按钮去掉内联 `background` 让 CSS 拥有（`--cta` 渐变 + `--cta-ink` 暗字）。
- **证据**：`tools/chat-shot.mjs`（手机/宽屏 × 深/浅 4 张 + 每张去色/6px 模糊/色块层级 + 空态 1 张 = 17 张），归档 `.scratch/upstream-sync-v155/evidence/t09-chat/`；360px 程序化检查 PASS（无横向溢出、composer 12..348 in 360、send 44×72、input/think ≥44）。
- 行为缝不回归：chat-refs 26→28（+2 空态断言）、chat-search 23（+4 发送键三态）；i18n 审计 34 基线缺键（新增 3 键「对话/本地推理/输入消息开始对话」已进 zh-TW/en 静态字典，0 新增缺键）。
- 产物：`build/fork/PocketOrca-LLM-v1.5.5-fork-vc228.apk`，`LOGIC_GATE 263/0`、`VERIFY_OK`、`GATE_TEST_OK`。
