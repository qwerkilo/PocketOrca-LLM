#!/usr/bin/env node
// tools/chat-reasoning-test.mjs — 无头 Chromium 真实资产行为测试缝
//
// 断言「思考流」的显示与切换（vc233 显示修复 + vc234 可折叠切换）：
// native 侧（ServerChatStreamer.onReasoning / BmoeAdapter）把 reasoning_content
// 作为 delta 单独派发到 window.onChatReasoning。app.js 把它累进 chatThink。
//
//   - 思考段流式进入气泡的 .think 折叠块（原为 display:none 且永远为空）
//   - 正文 chunk 仍进正文 span，思考绝不混入正文 / chatMsgs（vc158 硬约束）
//   - 一轮结束（onChatDone）后思考块仍在，可点开
//   - .think 头部行（label + 实时字数 + chevron）可最小化/重新点开
//
// 运行：node tools/chat-reasoning-test.mjs
// 依赖与共享启动逻辑见 tools/harness.mjs。
import { launch, ok, eq, result } from "./harness.mjs";

async function main() {
  const { page, browser, srv } = await launch();

  // ===== 1) real chatSend direct path, then stream reasoning chunks =====
  console.log("\n[1] chatSend -> stream reasoning -> .think block shows the text");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = false; // no search: go straight to the direct send path
    window.chatMsgs = [{ role: "user", content: "测试问题" }];
    gotoPage("pageChat");
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "测试问题";
    chatSend();
  });
  await page.waitForTimeout(60);

  const chatStartCalls = await page.evaluate(() =>
    window.__bridgeCalls.filter((c) => c[0] === "chatStart"));
  eq(chatStartCalls.length, 1, "chatStart called once (real send path)");

  await page.evaluate(() => {
    window.onChatReasoning("先确认问题边界，");
    window.onChatReasoning("再列出候选方案；");
  });
  await page.waitForTimeout(40);

  const thinkWhileStreaming = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    if (!b) return null;
    const t = b.querySelector(".think");
    const tx = t ? t.querySelector(".thinkText") : null;
    const cs = t ? getComputedStyle(t) : null;
    return {
      text: tx ? tx.textContent : null,
      display: cs ? cs.display : null,
      visible: cs ? cs.display !== "none" : false,
      open: t ? t.classList.contains("open") : false,
      textShown: tx ? getComputedStyle(tx).display !== "none" : false,
      head: t && t.querySelector(".thinkHead") ? t.querySelector(".thinkHead").textContent : null,
      // body span = the direct child with no class (think/cursor have classes)
      body: ([...b.children].find((el) => !el.className) || {}).textContent || null,
    };
  });
  eq(
    thinkWhileStreaming.text,
    "先确认问题边界，再列出候选方案；",
    "reasoning text streams into the .thinkText block (was empty/counter-only)"
  );
  ok(
    thinkWhileStreaming.visible,
    ".think block is visible while thinking streams (was display:none)"
  );
  ok(
    thinkWhileStreaming.open && thinkWhileStreaming.textShown,
    "thinking block starts expanded so the stream is live (vc234)"
  );
  ok(
    /16 字/.test(thinkWhileStreaming.head || ""),
    "header shows the live reasoning count (" + JSON.stringify(thinkWhileStreaming.head) + ")"
  );
  ok(
    (thinkWhileStreaming.body || "").indexOf("先确认问题边界") < 0,
    "reasoning text never leaks into the bot body (vc158 separation)"
  );
  ok(
    !!thinkWhileStreaming.body,
    "body still carries a 'thinking…' status until content streams"
  );

  // ===== 2) content chunks still go to the body, not the thinking block =====
  console.log("\n[2] content chunks -> body, reasoning stays separate");
  await page.evaluate(() => {
    window.onChatChunk("回答正文第一句。");
    window.onChatChunk("回答正文第二句。");
  });
  await page.waitForTimeout(40);

  const afterContent = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const tx = b.querySelector(".think .thinkText");
    const body = [...b.children].find((el) => !el.className);
    return { think: tx.textContent, body: body ? body.textContent : null };
  });
  eq(
    afterContent.body,
    "回答正文第一句。回答正文第二句。",
    "content chunks render into the body span"
  );
  eq(
    afterContent.think,
    "先确认问题边界，再列出候选方案；",
    "thinking block keeps the reasoning, not the content"
  );

  // ===== 3) turn end: thinking block survives, reasoning never enters chat history =====
  console.log("\n[3] onChatDone -> thinking block survives, chat.db keeps content only");
  await page.evaluate(() => {
    window.onChatDone("200", '{"completion_tokens":8,"total_ms":1500,"first_token_ms":1200}');
  });
  await page.waitForTimeout(40);

  const afterDone = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const t = b.querySelector(".think");
    const tx = t.querySelector(".thinkText");
    const cs = getComputedStyle(t);
    return {
      think: tx.textContent,
      visible: cs.display !== "none",
      msgs: window.chatMsgs.map((m) => m.content),
      lastBot: window._chatLastBot,
    };
  });
  eq(afterDone.think, "先确认问题边界，再列出候选方案；", "thinking block retained after the turn ends");
  ok(afterDone.visible, "thinking block still shown after onChatDone");
  eq(afterDone.lastBot, "回答正文第一句。回答正文第二句。", "assistant history holds the body only");
  ok(
    !afterDone.msgs.some((m) => m.indexOf("先确认问题边界") >= 0),
    "reasoning text never enters chatMsgs (vc158)"
  );

  // ===== 4) only-thinking turn (no content): think block + "(仅思考 N 字)" body =====
  console.log("\n[4] only-reasoning turn -> thinking block holds it, body notes the fallback");
  await page.evaluate(() => {
    window.chatMsgs = [{ role: "user", content: "只思考不回答" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "只思考不回答";
    chatSend();
  });
  await page.waitForTimeout(40);
  await page.evaluate(() => {
    window.onChatReasoning("这是一段很长的思考过程，");
    window.onChatReasoning("最终决定不产出正文。");
    window.onChatDone("200", '{"completion_tokens":0,"total_ms":800}');
  });
  await page.waitForTimeout(40);
  const onlyThink = await page.evaluate(() => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const tx = b.querySelector(".think .thinkText");
    const body = [...b.children].find((el) => !el.className);
    return { think: tx.textContent, body: body ? body.textContent : null };
  });
  eq(
    onlyThink.think,
    "这是一段很长的思考过程，最终决定不产出正文。",
    "only-thinking turn keeps the full reasoning in the think block"
  );
  ok(
    /仅思考|thinking only/i.test(onlyThink.body),
    "only-thinking body falls back to '(仅思考 N 字)' (" + JSON.stringify(onlyThink.body) + ")"
  );

  // ===== 5) toggle: header minimizes / reopens the reasoning =====
  console.log("\n[5] header toggle -> minimize and reopen the reasoning");
  const toggle = await page.evaluate(async () => {
    const b = document.querySelector("#chatScroll .bubble.bot:last-of-type");
    const t = b.querySelector(".think");
    const tx = t.querySelector(".thinkText");
    const h = t.querySelector(".thinkHead");
    const seen = {};
    seen.before = {
      open: t.classList.contains("open"),
      expanded: h.getAttribute("aria-expanded"),
      textShown: getComputedStyle(tx).display !== "none",
    };
    h.click();
    await new Promise((r) => setTimeout(r, 20));
    seen.collapsed = {
      open: t.classList.contains("open"),
      expanded: h.getAttribute("aria-expanded"),
      textShown: getComputedStyle(tx).display !== "none",
    };
    h.click();
    await new Promise((r) => setTimeout(r, 20));
    seen.reopened = {
      open: t.classList.contains("open"),
      textShown: getComputedStyle(tx).display !== "none",
      text: tx.textContent,
    };
    return seen;
  });
  ok(toggle.before.open && toggle.before.textShown, "starts expanded (live stream visible)");
  ok(
    !toggle.collapsed.open && !toggle.collapsed.textShown && toggle.collapsed.expanded === "false",
    "header click minimizes the reasoning to the header row"
  );
  ok(toggle.reopened.open && toggle.reopened.textShown, "header click reopens the reasoning");
  eq(
    toggle.reopened.text,
    "这是一段很长的思考过程，最终决定不产出正文。",
    "minimizing keeps the reasoning, it is only hidden"
  );

  // ===== 6) think-strength segmented control: request-body contract =====
  console.log("\n[6] think-strength seg -> chat_template_kwargs carries reasoning_effort");
  const segXhigh = await page.evaluate(() => {
    const el = document.querySelector('#thinkSeg [data-level="xhigh"]');
    if (!el) return null;
    el.click();
    return {
      active: [...document.querySelectorAll("#thinkSeg button.active")].map((b) => b.getAttribute("data-level")),
      level: window.thinkLevel,
      on: window.thinkOn,
    };
  });
  ok(segXhigh, "thinkSeg (6-level control) exists in the composer");
  eq(segXhigh.active.join(","), "xhigh", "active segment moves to xhigh");
  eq(segXhigh.level, "xhigh", "thinkLevel is xhigh after clicking the segment");
  eq(segXhigh.on, true, "thinkOn is true for a non-off level");

  await page.evaluate(() => {
    window.chatMsgs = [{ role: "user", content: "测强度" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "测强度";
    window._wsOn = false;
    chatSend();
  });
  await page.waitForTimeout(60);
  const bodyXhigh = await page.evaluate(() => {
    const c = window.__bridgeCalls.filter((x) => x[0] === "chatStart");
    return c.length ? JSON.parse(c[c.length - 1][1][0]) : null;
  });
  ok(bodyXhigh, "chatStart request captured for xhigh");
  eq(bodyXhigh.chat_template_kwargs.enable_thinking, true, "enable_thinking true for xhigh");
  eq(bodyXhigh.chat_template_kwargs.reasoning_effort, "xhigh", "reasoning_effort xhigh inside chat_template_kwargs");
  ok(
    bodyXhigh.reasoning_effort === undefined,
    "no top-level reasoning_effort (contract: it lives in chat_template_kwargs)"
  );
  // end the xhigh turn so chatSend is not blocked by chatStreaming for the off send
  await page.evaluate(() => {
    window.onChatDone("200", '{"completion_tokens":8,"total_ms":600}');
  });
  await page.waitForTimeout(30);

  await page.evaluate(() => {
    document.querySelector('#thinkSeg [data-level="off"]').click();
  });
  const segOff = await page.evaluate(() => ({
    active: [...document.querySelectorAll("#thinkSeg button.active")].map((b) => b.getAttribute("data-level")),
    level: window.thinkLevel,
    on: window.thinkOn,
  }));
  eq(segOff.active.join(","), "off", "active segment moves to off");
  eq(segOff.level, "off", "thinkLevel is off");
  eq(segOff.on, false, "thinkOn is false for off");

  await page.evaluate(() => {
    window.chatMsgs = [{ role: "user", content: "关思考" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "关思考";
    window._wsOn = false;
    chatSend();
  });
  await page.waitForTimeout(60);
  const bodyOff = await page.evaluate(() => {
    const c = window.__bridgeCalls.filter((x) => x[0] === "chatStart");
    return c.length ? JSON.parse(c[c.length - 1][1][0]) : null;
  });
  eq(bodyOff.chat_template_kwargs.enable_thinking, false, "enable_thinking false for off");
  ok(
    !("reasoning_effort" in bodyOff.chat_template_kwargs),
    "no reasoning_effort in chat_template_kwargs when off"
  );

  // end the off turn so chatStreaming is free for the [7] send
  await page.evaluate(() => {
    window.onChatDone("200", '{"completion_tokens":0,"total_ms":500}');
  });
  await page.waitForTimeout(30);

  // ===== 7) unsupported reasoning_effort -> the model 400s, the app auto-maps and re-sends =====
  console.log("\n[7] unsupported reasoning_effort -> auto-map and re-send (no error shown)");
  const nBefore = await page.evaluate(
    () => window.__bridgeCalls.filter((x) => x[0] === "chatStart").length
  );
  await page.evaluate(() => {
    document.querySelector('#thinkSeg [data-level="max"]').click();
  });
  await page.evaluate(() => {
    window.chatMsgs = [{ role: "user", content: "测自动映射" }];
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "测自动映射";
    window._wsOn = false;
    chatSend();
  });
  await page.waitForTimeout(60);
  const bodyMax = await page.evaluate(() => {
    const c = window.__bridgeCalls.filter((x) => x[0] === "chatStart");
    return c.length ? JSON.parse(c[c.length - 1][1][0]) : null;
  });
  eq(
    bodyMax.chat_template_kwargs.reasoning_effort,
    "max",
    "first attempt sends the selected level as-is"
  );
  await page.evaluate(() => {
    window.onChatDone(
      "400",
      JSON.stringify({
        error:
          "Unexpected reasoning effort max. Supported types are high (default) and low.",
      })
    );
  });
  await page.waitForTimeout(60);
  const mapped = await page.evaluate(() => {
    const c = window.__bridgeCalls.filter((x) => x[0] === "chatStart");
    return {
      calls: c.length,
      safe: window._effortSafe,
      last: c.length ? JSON.parse(c[c.length - 1][1][0]) : null,
      fail: /请求失败/.test(document.body.textContent || ""),
    };
  });
  eq(mapped.calls - nBefore, 2, "the turn is re-sent once after the 400");
  eq(
    mapped.last.chat_template_kwargs.reasoning_effort,
    "high",
    "the re-send carries the clamped level"
  );
  eq(
    JSON.stringify(mapped.safe),
    JSON.stringify(["low", "high"]),
    "the supported set is learned from the error text"
  );
  ok(!mapped.fail, "no failure text is shown to the user");
  const hint = await page.evaluate(() => {
    const h = document.getElementById("thinkEffHint");
    return h ? { hidden: h.hidden, text: h.textContent } : null;
  });
  ok(
    hint && !hint.hidden && hint.text.length > 0,
    "a hint explains the auto-mapping"
  );
  await page.evaluate(() => {
    window.onChatDone("200", '{"completion_tokens":8,"total_ms":600}');
  });
  await page.waitForTimeout(30);

  const r = result();
  console.log("\n" + r.passed + " passed, " + r.failed + " failed");
  await browser.close();
  srv.close();
  process.exit(r.code);
}

main().catch((e) => { console.error(e); process.exit(1); });
