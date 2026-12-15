# 11: 玻璃终端 RAG / Speech / ASR / MCP 页

**What to build:** 把 v1.5.5 的四个新功能页面 RAG、Speech、ASR、MCP 完整纳入玻璃终端设计系统，保留它们原有的上游功能与桥接调用，不留“只换 token 但语言不统一”的页面。

**Blocked by:** 08（玻璃终端设计系统、外壳与 Server 页）

**Status:** ready-for-agent

- [ ] 四页完整纳入玻璃终端系统：display 级身份锚点、6 档字型/间距、卡片与行/控件尺度、状态语义、空态/加载/错误态、浅/深双主题、360px 至宽屏响应式、触控目标 ≥44px、`prefers-reduced-motion`。
- [ ] 保留上游全部功能、id/class/data-i18n 与原生桥调用；不引入网络字体、第三方库、WebGL、Canvas；所有 `var(--x)` 有定义。
- [ ] 四页浏览器冒烟无 JS 错误、关键控件可操作且不出现溢出截断；归档手机/宽屏 × 浅/深截图与去色/6px 模糊/只看色块层级证据。
