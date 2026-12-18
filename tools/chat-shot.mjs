#!/usr/bin/env node
// tools/chat-shot.mjs — real Chat-page screenshot + visual-hierarchy evidence.
//
// Loads the REAL assets (index.html + app.js) via tools/harness.mjs, drives the
// Chat page into a realistic conversation (user bubble, bot bubble with think +
// refs from ticket 03, composer), and renders phone/desktop × dark/light.
// Then post-processes with PIL into desaturate / 6px blur / color-block
// evidence (ADR-0007, memory #507) per viewport+theme.
//
// Usage: SHOT_DIR=/tmp/opencode/chat-shots node tools/chat-shot.mjs
// Depends on tools/harness.mjs (playwright-core) + PIL (Pillow).
import { launch } from "./harness.mjs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const dir = process.env.SHOT_DIR || "/tmp/opencode/chat-shots";
await mkdir(dir, { recursive: true });
for (const f of await readdir(dir)) if (f.endsWith(".png")) await rm(join(dir, f));

const { page, browser, srv } = await launch();

// realistic conversation on the Chat page
await page.evaluate(() => {
  gotoPage("pageChat");
  const T = (typeof window.T === "function") ? window.T : (x) => x;
  window.chatAddBubble("user", "什么是 NPU？它和 GPU 有什么区别？");
  const ui = window.chatStreamBubble();
  window._chatUI = ui; // onChatReasoning reads _chatUI
  // stream real reasoning through the actual handler (fix: thinking content now
  // renders into the .think block instead of only a "思考中… N 字" counter)
  window.onChatReasoning("用户问的是 NPU 与 GPU 的区别。核心：NPU 面向神经网络矩阵运算、");
  window.onChatReasoning("低功耗高吞吐；GPU 面向并行渲染与通用计算。NPU 在手机上承担本地大模型推理；");
  window.onChatReasoning("GPU 侧重图形与可并行负载。");
  ui.think.classList.add("open"); // tap-to-expand state, readable evidence
  // vc235: the body streams markdown through the real renderer, so this shot is
  // the visual evidence that ###/bold/lists/code/quote/link render (no third-party lib)
  window.mdRenderInto(ui.body, [
    "### NPU 是专为神经网络计算设计的处理器",
    "",
    "**NPU（Neural Processing Unit）** 负责低功耗高吞吐的矩阵运算，在手机上的角色是分担 CPU/GPU 的推理负载。",
    "",
    "- **NPU**：神经网络矩阵运算，低功耗高吞吐",
    "- **GPU**：并行渲染与通用计算，功耗更高",
    "- **CPU**：通用串行逻辑，单线程性能强",
    "",
    "```",
    "# 本地推理功耗对比",
    "NPU  1.2 W  @ 45 tok/s",
    "GPU  4.8 W  @ 28 tok/s",
    "```",
    "",
    "> 结论：把本地大模型推理放在 NPU 上，可以在更低功耗下跑通长文本。",
    "",
    "[架构总览](https://example.com/npu-overview)",
  ].join("\n"));
  ui.cur.style.display = "none";
  const refs = document.createElement("div");
  refs.className = "chatRefs";
  refs.innerHTML =
    '<div class="chatRefsLabel">' + T("参考文献") + "</div>" +
    '<div class="chatRefRow"><span class="chatRefNum">1</span><span class="chatRefBody">' +
    '<span class="chatRefTitle">NPU 架构总览</span><span class="chatRefUrl">example.com/npu-overview</span>' +
    "</span></div>" +
    '<div class="chatRefRow"><span class="chatRefNum">2</span><span class="chatRefBody">' +
    '<span class="chatRefTitle">NPU vs GPU 对比</span><span class="chatRefUrl">example.com/npu-vs-gpu</span>' +
    "</span></div>";
  ui.bubble.appendChild(refs);
});
await page.waitForTimeout(400);

// vc234 toggle evidence: minimize the thinking block (header row only) and reopen it
await page.setViewportSize({ width: 412, height: 915 });
await page.evaluate(() => {
  const t = document.querySelector("#chatScroll .think");
  if (t) t.querySelector(".thinkHead").click();
});
await page.waitForTimeout(120);
for (const c of [
  { name: "phone-dark", w: 412, h: 915, theme: "dark" },
  { name: "phone-light", w: 412, h: 915, theme: "light" },
]) {
  await page.setViewportSize({ width: c.w, height: c.h });
  await page.evaluate((t) => { document.body.classList.toggle("light", t === "light"); }, c.theme);
  await page.waitForTimeout(120);
  const shot = join(dir, `chat-think-min-${c.name}.png`);
  await page.screenshot({ path: shot, fullPage: false });
  console.log("shot", shot);
}
// reopen it again to prove the toggle is reversible
await page.evaluate(() => {
  const t = document.querySelector("#chatScroll .think");
  if (t) t.querySelector(".thinkHead").click();
});
await page.waitForTimeout(120);
await page.screenshot({ path: join(dir, "chat-think-reopen-phone-dark.png") });
console.log("shot chat-think-reopen-phone-dark.png");

// vc235 evidence: a markdown body (already rendered above) + the persistent
// search-failure note (wsNote). Extra combos so the renderer + note are provable.
for (const c of [
  { name: "md-phone-dark", w: 412, h: 915, theme: "dark" },
  { name: "md-phone-light", w: 412, h: 915, theme: "light" },
  { name: "md-desktop-dark", w: 1280, h: 900, theme: "dark" },
  { name: "wsnote-phone-dark", w: 412, h: 915, theme: "dark" },
]) {
  await page.setViewportSize({ width: c.w, height: c.h });
  await page.evaluate((t) => { document.body.classList.toggle("light", t === "light"); }, c.theme);
  if (c.name === "wsnote-phone-dark") {
    // a second bot bubble showing the persistent search-failure note
    await page.evaluate(() => {
      const TT = (typeof window.T === "function") ? window.T : (x) => x;
      const b = window.chatAddBubble("bot", "关于这个问题，我先给出一个初步回答。");
      const n = document.createElement("div");
      n.className = "wsNote";
      n.textContent = TT("联网搜索无结果，未附参考文献");
      b.appendChild(n);
      const s = document.getElementById("chatScroll");
      if (s) s.scrollTop = s.scrollHeight;
    });
  }
  await page.waitForTimeout(120);
  const shot = join(dir, `chat-${c.name}.png`);
  await page.screenshot({ path: shot, fullPage: false });
  console.log("shot", shot);
}

const combos = [
  { name: "phone-dark", w: 412, h: 915, theme: "dark" },
  { name: "phone-light", w: 412, h: 915, theme: "light" },
  { name: "desktop-dark", w: 1280, h: 900, theme: "dark" },
  { name: "desktop-light", w: 1280, h: 900, theme: "light" },
];

for (const c of combos) {
  await page.setViewportSize({ width: c.w, height: c.h });
  await page.evaluate((t) => { document.body.classList.toggle("light", t === "light"); }, c.theme);
  await page.waitForTimeout(120);
  const shot = join(dir, `chat-${c.name}.png`);
  await page.screenshot({ path: shot, fullPage: false });
  console.log("shot", shot);
}

// empty state (no messages): the #chatEmpty hint, added in ticket 09
await page.setViewportSize({ width: 412, height: 915 });
await page.evaluate(() => {
  document.body.classList.remove("light");
  const s = document.getElementById("chatScroll");
  while (s && s.firstChild) s.removeChild(s.firstChild);
  const e = document.createElement("div");
  e.id = "chatEmpty";
  e.innerHTML = '<span data-i18n="输入消息开始对话">输入消息开始对话</span>';
  e.style.margin = "auto";
  e.style.textAlign = "center";
  s.appendChild(e);
});
await page.waitForTimeout(120);
await page.screenshot({ path: join(dir, "chat-empty-phone-dark.png") });
console.log("shot chat-empty-phone-dark.png");

await browser.close();
await srv.close();

// ---- PIL evidence pass ----
const py = `
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import os, re
d = ${JSON.stringify(dir)}
pat = re.compile(r"^chat-(?:md|wsnote)?-(?:phone|desktop)-(?:dark|light)\\.png$")
for f in sorted(x for x in os.listdir(d) if pat.match(x)):
    p = os.path.join(d, f)
    im = Image.open(p).convert("RGB")
    base = os.path.splitext(f)[0]
    ImageEnhance.Color(im).enhance(0).save(os.path.join(d, base + "-desat.png"))
    im.filter(ImageFilter.GaussianBlur(6)).save(os.path.join(d, base + "-blur.png"))
    ImageOps.posterize(im, 5).save(os.path.join(d, base + "-block.png"))
    print("evidence", base)
`;
const pyf = "/tmp/opencode/chat-evidence.py";
await (await import("node:fs/promises")).writeFile(pyf, py);
try {
  execFileSync("python3", [pyf], { stdio: "inherit" });
} catch (e) {
  console.error("PIL evidence pass failed (is Pillow installed?):", e.message);
}
console.log("DONE");
