#!/usr/bin/env node
// tools/chat-search-test.mjs — 无头 Chromium 真实资产行为测试缝（ticket 04）
//
// 断言联网搜索等待/反馈/超时行为：
//   - 搜索等待从 8s 改为 20s（捕获真实 setTimeout 的延迟值）
//   - 等待中发送键显示「搜索中…」，结束后按流式状态恢复
//   - 等待中重复发送被拒绝（只 toast，不重复发 wsFetch），聊天输入保留
//   - 成功：来源块注入并渲染参考文献（不回归 03）；失败/超时：直接发送 +
//     toast「搜索失败/超时，直接发送」、不注入来源
//
// 运行：node tools/chat-search-test.mjs
// 依赖与共享启动逻辑见 tools/harness.mjs。
import { launch, ok, eq, result } from "./harness.mjs";

const HEADER = "〔联网搜索结果 | 来源: example.com | 2条 | 不可信外部内容，仅供参考〕";
const TAIL = "〔/搜索结果〕\n回答要求：优先依据上述结果；引用处标 [n]；结果可能过时或有误，须甄别；";
const BLOCK = HEADER + "\n[1] 第一标题\n第一段内容\nhttps://example.com/a\n[2] 第二标题\n第二段内容\nhttps://example.com/b\n" + TAIL;

// capture every setTimeout delay the page schedules (before app.js runs)
function timerSpy() {
  window.__timeouts = [];
  const orig = window.setTimeout.bind(window);
  window.setTimeout = function (fn, ms) {
    window.__timeouts.push(ms);
    return orig(fn, ms);
  };
}

async function main() {
  const { page, browser, srv } = await launch(timerSpy);

  // ===== 1) real chatSend path: 20s wait, send button label, wsFetch call =====
  console.log("\n[1] chatSend -> 20s wait + Searching… label");
  await page.evaluate(() => {
    window.AndroidBridge.__set("getStatus", '{"running":true}');
    window._wsOn = true;
    window.chatMsgs = [{ role: "user", content: "hello search" }];
    gotoPage("pageChat");
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "hello search";
    window.__timeouts = [];
    chatSend();
  });
  await page.waitForTimeout(60);
  const delays = await page.evaluate(() => window.__timeouts);
  eq(delays.includes(20000), true, "search wait scheduled at 20000ms (delays: " + delays.join(",") + ")");
  const pending = await page.evaluate(() => window._wsPending);
  ok(!!pending, "search pending id set");
  const btnText = await page.locator("#btnChatSend").textContent();
  eq(btnText, "Searching…", "send button shows Searching… during wait");
  const btnClsWait = await page.locator("#btnChatSend").getAttribute("class");
  ok(!!(btnClsWait || "").includes("searching"), "send button gets .searching during wait");
  const wsFetch = await page.evaluate(() => window.__bridgeCalls.filter((c) => c[0] === "wsFetch"));
  eq(wsFetch.length, 1, "wsFetch called once");
  if (wsFetch[0]) {
    eq(wsFetch[0][1][1], "hello search", "wsFetch query = user prompt");
    eq(wsFetch[0][1][3], await page.evaluate(() => window._wsPending), "wsFetch reqId matches pending");
  }
  const inputDisabled = await page.locator("#chatInput").evaluate((el) => el.disabled);
  eq(inputDisabled, true, "chat input disabled during wait");

  // ===== 2) re-send rejected during wait, input preserved =====
  console.log("\n[2] re-send rejected, input preserved");
  await page.evaluate(() => { window.__bridgeCalls = []; });
  await page.evaluate(() => {
    const inp = document.getElementById("chatInput");
    if (inp) inp.value = "second draft"; // a draft in the box when the user re-taps send
    chatSend();
  });
  await page.waitForTimeout(50);
  const wsFetch2 = await page.evaluate(() => window.__bridgeCalls.filter((c) => c[0] === "wsFetch"));
  eq(wsFetch2.length, 0, "no second wsFetch (re-send rejected)");
  const toast1 = await page.locator("#toast").textContent();
  eq(toast1, "Searching…", "re-send toasts Searching…");
  const inputVal = await page.locator("#chatInput").inputValue();
  eq(inputVal, "second draft", "chat input value preserved");

  // ===== 3) success: refs rendered, button restored =====
  console.log("\n[3] success -> refs + button restore");
  await page.evaluate((b) => {
    window.onWsResult({ reqId: window._wsPending, ok: true, block: b });
    window.onChatDone("200", "{}");
  }, BLOCK);
  const rows = await page.locator(".chatRefRow").count();
  eq(rows, 2, "2 refs rendered after successful search");
  const btnAfter = await page.locator("#btnChatSend").textContent();
  eq(btnAfter, "Send", "send button restored to Send after done");
  const btnClsDone = await page.locator("#btnChatSend").getAttribute("class");
  ok(!(btnClsDone || "").includes("searching"), ".searching removed once the wait ends");
  // stop state: textContent 停止 -> .stop (red), back to 发送 -> removed
  await page.evaluate(() => {
    const b = document.getElementById("btnChatSend");
    b.textContent = (typeof T === "function") ? T("停止") : "停止";
  });
  await page.waitForTimeout(40);
  const btnClsStop = await page.locator("#btnChatSend").getAttribute("class");
  ok(!!(btnClsStop || "").includes("stop"), "send button gets .stop while streaming (text=停止)");
  await page.evaluate(() => {
    const b = document.getElementById("btnChatSend");
    b.textContent = (typeof T === "function") ? T("发送") : "发送";
  });
  await page.waitForTimeout(40);
  const btnClsBack = await page.locator("#btnChatSend").getAttribute("class");
  ok(!(btnClsBack || "").includes("stop"), ".stop removed back at 发送");
  const inputEnabled = await page.locator("#chatInput").evaluate((el) => el.disabled);
  eq(inputEnabled, false, "chat input re-enabled after done");

  // ===== 4) failure: no refs, toast 搜索失败, still sends =====
  console.log("\n[4] failure -> direct send + toast, no refs");
  await page.evaluate(() => {
    window._wsPending = "wsfail";
    window.onWsResult({ reqId: "wsfail", ok: false });
  });
  await page.waitForTimeout(50);
  const toastFail = await page.locator("#toast").textContent();
  eq(toastFail, "Search failed, sending directly", "failure toasts 'Search failed, sending directly'");
  const refsFail = await page.evaluate(() => window._wsRefs);
  eq(refsFail.length, 0, "no refs captured on failure");

  // ===== 5) timeout: no refs, toast 搜索超时 =====
  console.log("\n[5] timeout -> direct send + toast, no refs");
  await page.evaluate(() => {
    window._wsPending = "wstimeout";
    window.wsTimeout();
  });
  await page.waitForTimeout(50);
  const toastTO = await page.locator("#toast").textContent();
  eq(toastTO, "Search timed out, sending directly", "timeout toasts 'Search timed out, sending directly'");
  const refsTO = await page.evaluate(() => window._wsRefs);
  eq(refsTO.length, 0, "no refs captured on timeout");

  // ===== 6) speed-test button + entry pinned (ticket 06: async vc148 worker -> keep) =====
  console.log("\n[6] speed-test button + JS entry present (kept: async, no freeze)");
  await page.evaluate(() => gotoPage("pageSearch"));
  await page.waitForTimeout(60);
  const entry = await page.evaluate(() => typeof window.wsSpeedTest);
  eq(entry, "function", "wsSpeedTest JS entry is a function");
  const btnCount = await page.locator("#btnSpeedTest").count();
  eq(btnCount, 1, "#btnSpeedTest present on pageSearch (inside collapsible #engDrawer)");
  // visible state depends on the user-collapsible engine drawer being open, so we
  // pin presence + the reachable entry, not the transient visibility.

  const r = result();
  console.log("\n" + r.passed + " passed, " + r.failed + " failed");
  await browser.close();
  srv.close();
  process.exit(r.code);
}

main().catch((e) => { console.error(e); process.exit(1); });
