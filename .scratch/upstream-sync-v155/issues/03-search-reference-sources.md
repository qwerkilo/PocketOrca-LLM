# 03: 联网搜索回答底部参考文献来源块

**What to build:** 联网搜索开启时，回答气泡底部出现「参考文献」区：编号、标题、URL 与正文 `[n]` 一一对应，来源从发给模型的同一份搜索块解析；点击/轻触一行即复制 URL 并提示「链接已复制」，失败时有可见兜底，绝不导航或替换 App 页面；纯 JS 实现，不新增原生桥。

**Blocked by:** 01（自包含混合整包构建、自有签名与产物校验门）

**Status:** resolved

- [ ] 解析器读取发给模型的同一份搜索块并提取 `{编号, 标题, URL}`，支持 LF 与 CRLF、多来源条目，跳过不完整或缺 URL 的条目；不改动搜索块文本协议。
- [ ] 回答气泡底部渲染「参考文献」区，仅列本轮来源、不串到更早气泡；每行显示编号、标题与 URL，编号与正文 `[n]` 对应，触控目标 ≥44px；搜索失败/超时或没有来源时不渲染伪造条目。
- [ ] 点击/轻触来源通过剪贴板复制该 URL 并 toast「链接已复制」；复制失败时有明确可见兜底且不修改页面地址、不依赖新增原生桥。
- [ ] 新增文案补齐 zh-TW/en 翻译；相对改动前运行 i18n 审计不新增缺失键。
- [x] 建立无头 Chromium 真实资产行为测试缝：加载真实界面与脚本，页面加载前注入 `AndroidBridge` stub 与可控剪贴板，断言 LF/CRLF/多来源/残缺条目渲染、编号对应、点击复制与 toast、复制失败兜底、仅本轮气泡显示、不导航；测试命令写入仓库文档。

## Answer

**解析器（`window.wsParseRefs`，纯 JS，不改搜索块协议）**
- 读**发给模型的同一份** `o.block`（`onWsResult` 成功后注入 `_wsMsgs` 的那个 system 块）。
- `\r\n` 归一为 `\n`；按行扫描，`^\[(\d+)\]\s*(.*)$` 为条目头；在 `〔/搜索结果〕` 尾部标记处停扫。
- 每条目的 URL = 该条目块内**从末尾起第一个纯 URL 行**（`^https?:\/\/\S+$`，不匹配带前后缀的正文行）；
  无 URL 的条目（残缺/截断）跳过。编号 `n` 取自 `[n]`，标题 = 编号后整行。
- 产出 `[{n,title,url}]`，按块内顺序。

**渲染（`window.wsRenderRefs`）**
- 回答气泡底部（`onChatDone` 收尾后、光标移除后）追加 `.chatRefs`：`.chatRefsLabel`（`T("参考文献")`）
  + 每源一行 `.chatRefRow`（`data-url`；`.chatRefNum` 编号、`.chatRefTitle` 标题、`.chatRefUrl` URL）。
- 行 `min-height:44px`（触控目标，ADR-0007），`white-space:nowrap + ellipsis` 防溢出，`:active` 按压反馈。
- CSS 加在 `index.html`（`.bubble.bot .chatRefs` 等，用既有 token），不动其它样式。

**点击与兜底**
- `row.onclick` 读 `data-url` → `navigator.clipboard.writeText(url)` 成功则 `toastT("链接已复制")`；
  失败或 `clipboard` 缺失 → 既有 `fallbackCopy(url, done)`（`execCommand("copy")`），仍 toast。
- 不设 `href`、不调 `location.href`/`window.open`，绝不导航（测试断言 `location.href` 不变）。

**接线（不破坏既有行为，用「包装既有回调」而非改回调体）**
- `onWsResult` 包装：成功后 `window._wsRefs = wsParseRefs(o.block)`，否则 `[]`（连接测试/失败清空）。
- `wsTimeout` 包装：超时清空 `_wsRefs`（防上一轮残留串到本轮）。
- `onChatDone` 包装：收尾后若 `_wsRefs` 非空渲染进 `_chatUI.bubble`，随即清空（只本轮、不串更早气泡）。

**i18n**（zh-CN 空表走原文，无需补）：zh-TW `参考文献→參考文獻`、`链接已复制→連結已複製`；
en `参考文献→References`、`链接已复制→Link copied`。相对改动前 i18n 审计无新增缺失键（diff 为空）。

**测试缝（`tools/chat-refs-test.mjs`，无头 Chromium 真实资产）**
- Playwright 加载真实 `assets/index.html`+`app.js`；`addInitScript` 注入 `AndroidBridge` Proxy stub
  （记录调用、默认返回 `""`）、可控 `navigator.clipboard`（ok/reject 两种）、`execCommand` 间谍。
- 26 断言：解析 LF/CRLF/残缺、渲染行数/标题/URL/data-url/标签/44px、不串到无搜索的后续气泡、
  点击复制 URL + toast "Link copied"（en LANG）、`clipboard` 拒绝时 `fallbackCopy` 兜底仍 toast、
  两处点击后 `location.href` 不变（不导航）。`SHOT=/tmp/.../x.png` 出一张证据截图。
- 命令写入 `docs/fork-build.md`「浏览器行为测试缝」与 `AGENTS.md`。

**版本与产物**：`fork-build.sh` `VC=225`。逻辑门 `LOGIC_GATE_RESULT: 260 passed, 0 failed`；
`fork-verify.sh` VERIFY_OK；`test-fork-gate.sh` GATE_TEST_OK。产物
`build/fork/PocketOrca-LLM-v1.5.5-fork-vc225.apk`，128,853,356 bytes，
sha256 `107b4bb3bd1ed9a8c41842fe892b7a83003fad91be868f9fb3adc3d5e43c60db`（连续两次一致）。

**真机确认**：来源行外观与点击复制放入 05 首次装机验收。
