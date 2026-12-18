#!/usr/bin/env node
// tools/chat-md-test.mjs — 无头 Chromium 真实资产行为测试缝 (vc235)
//
// 断言「bot 气泡 Markdown 渲染 + 联网搜索失败持久提示」：
//   - ###/## 标题、**加粗**、*斜体*、`行内码`、- 列表、> 引用、``` 代码块、
//     --- 分隔线、[文字](url) 链接 全部 DOM 安全渲染（无 innerHTML 直插、无第三方库）
//   - .thinkText 思考块同样渲染 markdown
//   - 流式重渲染幂等（保留标题、追加尾部）
//   - 联网搜索失败（ok:false / 超时）→ 气泡内持久 .wsNote（此前只有瞬态 toast）
//   - 搜索成功 → 参考文献行渲染、无 .wsNote
//
// 运行：node tools/chat-md-test.mjs
import { launch, ok, eq, result } from "./harness.mjs";

async function main() {
  const { page, browser, srv } = await launch();

  // ===== 1) markdown block + inline rendering =====
  console.log("\n[1] markdown renders into bot bubble (headings/bold/italic/code/list/quote/fence/hr/link)");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = false; // no search: direct send path
    window.chatMsgs = [{ role: "user", content: "md" }];
    gotoPage("pageChat");
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "md";
    window.chatStreaming=false; chatSend();
  });
  await page.waitForTimeout(50);
  const md = [
    "### 主角设定",
    "主角是**假面骑士Decade**与*时间使徒*，常量`42`。",
    "",
    "## 副标题",
    "",
    "- 项目一",
    "- 项目二",
    "",
    "> 引用文字",
    "",
    "```",
    "code line 1",
    "code line 2",
    "```",
    "",
    "---",
    "",
    "[链接文字](https://example.com/x)",
  ].join("\n");
  await page.evaluate((m) => window.onChatChunk(m), md);
  await page.waitForTimeout(40);
  const r1 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const body = [...b.children].find((el) => !el.className);
    const q = (s) => (body ? body.querySelector(s) : null);
    return {
      hasH3: !!(q(".md-h3") && q(".md-h3").textContent === "主角设定"),
      hasH2: !!(q(".md-h2") && q(".md-h2").textContent === "副标题"),
      hasStrong: !!(q("strong") && q("strong").textContent === "假面骑士Decade"),
      hasEm: !!(q("em") && q("em").textContent === "时间使徒"),
      hasCode: !!(q("code:not(pre code)") && q("code:not(pre code)").textContent === "42"),
      listItems: q(".md-list") ? q(".md-list").querySelectorAll(".md-item").length : 0,
      hasQuote: !!(q(".md-quote") && /引用文字/.test(q(".md-quote").textContent)),
      hasPre: !!(q("pre code") && /code line 1/.test(q("pre code").textContent)),
      hasHr: !!q("hr"),
      hasLink: !!(q(".md-link") && q(".md-link").getAttribute("data-url") === "https://example.com/x"),
      noRawMd: body ? !/\*\*|###|```/.test(body.textContent) : false,
    };
  });
  eq(r1.hasH3, true, "### heading -> .md-h3");
  eq(r1.hasH2, true, "## heading -> .md-h2");
  eq(r1.hasStrong, true, "**bold** -> <strong>");
  eq(r1.hasEm, true, "*italic* -> <em>");
  eq(r1.hasCode, true, "`code` -> <code>");
  eq(r1.listItems, 2, "list renders 2 items");
  eq(r1.hasQuote, true, "blockquote renders");
  eq(r1.hasPre, true, "fenced code renders as <pre><code>");
  eq(r1.hasHr, true, "--- renders as <hr>");
  eq(r1.hasLink, true, "[text](url) renders as .md-link");
  eq(r1.noRawMd, true, "no raw markdown markers leak into rendered text");

  // ===== 2) thinking block also renders markdown =====
  console.log("\n[2] thinking block renders markdown too");
  await page.evaluate(() => {
    window.onChatReasoning("### 思路\n先**分析**再*综合*。");
  });
  await page.waitForTimeout(30);
  const r2 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const tx = b.querySelector(".think .thinkText");
    const h = tx.querySelector(".md-h3");
    const s = tx.querySelector("strong");
    return {
      h3: h ? h.textContent : null,
      strong: s ? s.textContent : null,
      visible: getComputedStyle(tx).display !== "none",
    };
  });
  eq(r2.h3, "思路", "thinking block renders heading");
  eq(r2.strong, "分析", "thinking block renders bold");
  ok(r2.visible, "thinking block text visible");

  // ===== 3) streaming re-render is idempotent =====
  console.log("\n[3] streaming re-render keeps the markdown and appends the tail");
  await page.evaluate(() => {
    window.onChatChunk("\n更多正文。");
  });
  await page.waitForTimeout(30);
  const r3 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const body = [...b.children].find((el) => !el.className);
    return { hasH3: !!body.querySelector(".md-h3"), text: body.textContent };
  });
  ok(r3.hasH3, "re-render keeps the heading");
  ok(/更多正文/.test(r3.text), "streamed tail present after re-render");

  // ===== 4) search failure -> persistent wsNote in the bubble =====
  console.log("\n[4] search failure -> wsNote in bubble (persistent, not just a transient toast)");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = true; // web search toggle ON
    window.chatMsgs = [{ role: "user", content: "搜索问题" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "搜索问题";
    window.chatStreaming=false; chatSend();
  });
  await page.waitForTimeout(50);
  const wsCalls = await page.evaluate(() => window.__bridgeCalls.filter((c) => c[0] === "wsFetch"));
  eq(wsCalls.length, 1, "wsFetch issued when the search toggle is on");
  await page.evaluate(() => {
    const id = window._wsPending;
    window.onWsResult(JSON.stringify({ ok: false, reqId: id, block: "", titles: [], err: "未启用任何搜索引擎" }));
  });
  await page.waitForTimeout(60);
  await page.evaluate(() => { window.onChatDone("200", '{"completion_tokens":2,"total_ms":300}'); });
  await page.waitForTimeout(40);
  const r4 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const note = b.querySelector(".wsNote");
    return { has: !!note, text: note ? note.textContent : null, expected: T("联网搜索失败，未附参考文献") + "：未启用任何搜索引擎" };
  });
  ok(r4.has, "wsNote appended to the bot bubble");
  ok(!!r4.text, "wsNote text non-empty");
  eq(r4.text, r4.expected, "wsNote carries the FAILURE note (ok:false, not just empty)");
  ok(r4.text.includes("未启用任何搜索引擎"), "wsNote surfaces the native err (vc239: the real reason is no longer dropped)");

  // ===== 5) search timeout -> wsNote as well =====
  console.log("\n[5] search timeout -> wsNote");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = true;
    window.chatMsgs = [{ role: "user", content: "超时问题" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "超时问题";
    window.chatStreaming=false; chatSend();
  });
  await page.waitForTimeout(50);
  await page.evaluate(() => { window.wsTimeout(); });
  await page.waitForTimeout(60);
  await page.evaluate(() => { window.onChatDone("200", '{"completion_tokens":1,"total_ms":200}'); });
  await page.waitForTimeout(40);
  const r5 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const note = b.querySelector(".wsNote");
    return { has: !!note, text: note ? note.textContent : null, expected: T("联网搜索超时，未附参考文献") };
  });
  ok(r5.has, "wsNote appended on search timeout");
  eq(r5.text, r5.expected, "wsNote carries the TIMEOUT note");

  // ===== 6) successful search -> refs render, no wsNote =====
  console.log("\n[6] successful search -> refs render, no wsNote");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = true;
    window.chatMsgs = [{ role: "user", content: "有结果" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "有结果";
    window.chatStreaming=false; chatSend();
  });
  await page.waitForTimeout(50);
  await page.evaluate(() => {
    const id = window._wsPending;
    const block = "〔联网搜索结果 | 来源: searx | 2条〕\n[1] 标题一\nhttps://a.com\n[2] 标题二\nhttps://b.com\n〔/搜索结果〕\n回答要求：优先依据上述结果。";
    window.onWsResult(JSON.stringify({ ok: true, reqId: id, block: block, titles: ["标题一", "标题二"], engines: ["searx"], ms: 50, err: "" }));
  });
  await page.waitForTimeout(60);
  await page.evaluate(() => { window.onChatDone("200", '{"completion_tokens":2,"total_ms":300}'); });
  await page.waitForTimeout(40);
  const r6 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    return { note: !!b.querySelector(".wsNote"), refs: b.querySelectorAll(".chatRefRow").length };
  });
  eq(r6.note, false, "no wsNote when search succeeds");
  eq(r6.refs, 2, "reference rows render on success");

  // ===== 7) ok:true + empty block + engine error -> note carries the reason =====
  console.log("\n[7] ran-but-empty + engine error -> note shows per-engine reason");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = true;
    window.chatMsgs = [{ role: "user", content: "限流问题" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "限流问题";
    window.chatStreaming=false; chatSend();
  });
  await page.waitForTimeout(50);
  await page.evaluate(() => {
    const id = window._wsPending;
    window.onWsResult(JSON.stringify({ ok: true, reqId: id, block: "", titles: [], engines: [], ms: 40, err: "", outcomes: { searxng: "http 403" } }));
  });
  await page.waitForTimeout(60);
  await page.evaluate(() => { window.onChatDone("200", '{"completion_tokens":2,"total_ms":300}'); });
  await page.waitForTimeout(40);
  const r7 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const note = b.querySelector(".wsNote");
    return { text: note ? note.textContent : null, expected: T("联网搜索未返回结果") + "：searxng: http 403" };
  });
  eq(r7.text, r7.expected, "wsNote carries the per-engine reason (not a bare failure)");

  // ===== 8) ok:true + empty block + no error -> clean "no matches" =====
  console.log("\n[8] ran-but-empty, no error -> clean no-matches note");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = true;
    window.chatMsgs = [{ role: "user", content: "真没结果" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "真没结果";
    window.chatStreaming=false; chatSend();
  });
  await page.waitForTimeout(50);
  await page.evaluate(() => {
    const id = window._wsPending;
    window.onWsResult(JSON.stringify({ ok: true, reqId: id, block: "", titles: [], engines: [], ms: 40, err: "", outcomes: {} }));
  });
  await page.waitForTimeout(60);
  await page.evaluate(() => { window.onChatDone("200", '{"completion_tokens":2,"total_ms":300}'); });
  await page.waitForTimeout(40);
  const r8 = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const note = b.querySelector(".wsNote");
    return { text: note ? note.textContent : null, expected: T("联网搜索完成，没有匹配结果") };
  });
  eq(r8.text, r8.expected, "wsNote carries the clean no-matches note");

  const r = result();
  console.log("\n" + r.passed + " passed, " + r.failed + " failed");
  await browser.close();
  srv.close();
  process.exit(r.code);
}

main().catch((e) => { console.error(e); process.exit(1); });
