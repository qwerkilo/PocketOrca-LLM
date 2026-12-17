#!/usr/bin/env node
// tools/svc-shot.mjs — ticket 11 visual evidence for the RAG / Speech / ASR / MCP pages.
//
// Loads the REAL assets (index.html + app.js) via tools/harness.mjs, drives each
// service-detail page into a realistic running state, renders phone/desktop ×
// dark/light screenshots, then post-processes with PIL into desaturate / 6px
// blur / color-block evidence (ADR-0007, memory #507).
//
// Usage: SHOT_DIR=/tmp/opencode/t11-shots node tools/svc-shot.mjs
import { launch } from "./harness.mjs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const dir = process.env.SHOT_DIR || "/tmp/opencode/t11-shots";
await mkdir(dir, { recursive: true });
for (const f of await readdir(dir)) if (f.endsWith(".png")) await rm(join(dir, f));

// pre-load bridge responses so the app's own renderers produce real content
const { page, browser, srv } = await launch(() => {
  window.AndroidBridge.__set("ragStatus", JSON.stringify({
    ok: true, running: true, key_on: true, key_fp: "7ad1", port: 8082,
    libraries: [
      { id: 1, name: "docs", dir: "/sdcard/Documents/notes", builtin: false },
      { id: 2, name: "产品手册", dir: "/sdcard/Download/manuals", builtin: false },
      { id: 3, name: "内置", builtin: true },
    ],
  }));
  window.AndroidBridge.__set("speechStatus", JSON.stringify({
    alive: true, key_fp: "9f31", port: 8084,
    pkg: { phase: "idle", ready: true, name: "zh_tts_v3", files: [{ ok: true, label: "model.onnx" }] },
    speakers: 3, sid: 0,
  }));
  window.AndroidBridge.__set("mcpPermStatus", JSON.stringify({
    ok: true, sms: "已授权", calllog: "未授权", contacts: "已授权",
    send_sms: "已授权", notif_listener: "已授权", all: false, shizuku: "not_running",
  }));
  window.AndroidBridge.__set("mcpScopeGet", JSON.stringify({ messages_send: true, ui_control: false }));
  window.AndroidBridge.__set("mcpTools", JSON.stringify({
    ok: true,
    tools: [
      { name: "read_notifications", title: "读通知", annotations: { readOnlyHint: true } },
      { name: "read_sms", title: "读短信", annotations: { readOnlyHint: true } },
      { name: "send_sms", title: "发短信", annotations: { destructiveHint: true } },
      { name: "get_device_state", title: "设备状态", annotations: {} },
      { name: "get_foreground", title: "当前前台", annotations: {} },
    ],
  }));
});

// ---- smoke: no JS errors while driving the four pages ----
let jsErrors = [];
page.on("pageerror", (e) => jsErrors.push(String((e && e.message) || e)));
page.on("console", (m) => { if (m.type() === "error") jsErrors.push(m.text()); });

async function theme(t) {
  await page.evaluate((x) => document.body.classList.toggle("light", x === "light"), t);
  await page.waitForTimeout(120);
}
async function shot(name, w, h, t) {
  await page.setViewportSize({ width: w, height: h });
  await theme(t);
  const p = join(dir, `${name}.png`);
  await page.screenshot({ path: p, fullPage: false });
  console.log("shot", p);
}

// ---- RAG page: running, 3 libraries, a search hit block ----
await page.evaluate(() => {
  gotoPage("pageRag");
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const cls = (id, c) => { const e = document.getElementById(id); if (e) e.className = c; };
  const st = document.getElementById("ragState");
  if (st) { st.textContent = "运行中"; st.className = "ok"; }
  const port = document.getElementById("ragPortIn"); if (port) port.value = "8082";
  set("ragKeyTxt", "sk-rag-…7ad1");
  set("ragDirTxt", "Documents/notes");
  set("ragStat", "3 库 · 1842 块");
  const tg = document.getElementById("btnRagToggle");
  if (tg) { tg.textContent = "停止服务"; tg.classList.add("stop"); }
  // rebuild the library list the same way the real renderer does
  const libs = document.getElementById("ragLibs");
  if (libs) {
    libs.innerHTML = "";
    for (const [name, sub] of [["docs", "128 文件"], ["产品手册", "64 文件"], ["内置", "内置"]]) {
      const row = document.createElement("div");
      row.className = "librow";
      const b = document.createElement("b"); b.textContent = name; row.appendChild(b);
      const sp = document.createElement("span"); sp.textContent = sub; row.appendChild(sp);
      const btn = document.createElement("button"); btn.textContent = "索引"; row.appendChild(btn);
      libs.appendChild(row);
    }
  }
  const hits = document.getElementById("ragHits");
  if (hits) {
    hits.style.display = "block";
    hits.textContent = "1. docs/onboarding.md\n   NPU 功耗模式建议开启 Qwen3 系…\n2. 产品手册/faq.md\n   本地模型默认使用 --device HTP0…";
  }
  const mem = document.getElementById("memMsgs");
  if (mem) { mem.textContent = "36"; mem.className = "ok"; }
});
await page.waitForTimeout(200);
await shot("t11-rag-phone-dark", 412, 915, "dark");
await shot("t11-rag-desktop-dark", 1280, 900, "dark");

// ---- Speech (TTS) page: running, ready model, 3 voices, a synthesis result ----
await page.evaluate(() => {
  gotoPage("pageSpeech");
  const q = document.getElementById("speechQ");
  if (q) q.value = "你好，这是一次语音合成测试。";
  if (window.speechRefresh) speechRefresh("tts");
  const out = document.getElementById("speechOut");
  if (out) { out.style.display = "block"; out.textContent = "已生成 · 2.3s · 8.4 MB"; }
});
await page.waitForTimeout(200);
await shot("t11-speech-phone-dark", 412, 915, "dark");
await shot("t11-speech-desktop-dark", 1280, 900, "dark");

// ---- ASR page: running, ready SenseVoice, a recognition result ----
await page.evaluate(() => {
  gotoPage("pageAsr");
  // ASR reuses the speechStatus bridge; refresh with a distinct payload
  window.AndroidBridge.__set("speechStatus", JSON.stringify({
    alive: true, key_fp: "4c20", port: 8085,
    pkg: { phase: "idle", ready: true, name: "SenseVoice" },
  }));
  if (window.speechRefresh) speechRefresh("asr");
  const out = document.getElementById("asrOut");
  if (out) { out.style.display = "block"; out.textContent = "识别 · 你好，请帮我查一下明天的天气 · 12 字"; }
});
await page.waitForTimeout(200);
await shot("t11-asr-phone-dark", 412, 915, "dark");
await shot("t11-asr-desktop-dark", 1280, 900, "dark");

// ---- MCP page: running, perms granted, tool list rendered ----
async function applyMcp() {
  await page.evaluate(() => {
    gotoPage("pageMcp");
    const st = document.getElementById("mcpCfgState");
    if (st) { st.textContent = "运行中"; st.className = "running"; }
    const key = document.getElementById("mcpCfgKey");
    if (key) key.textContent = "sk-mcp-…2b8e";
    if (window.mcpPermRefresh) mcpPermRefresh();
    if (window.mcpToolRefresh) mcpToolRefresh();
    const tg = document.getElementById("btnMcpMain");
    if (tg) { tg.textContent = "停止服务"; tg.classList.add("stop"); }
  });
  await page.waitForTimeout(250);
}
await applyMcp();
await shot("t11-mcp-phone-dark", 412, 915, "dark");
await shot("t11-mcp-desktop-dark", 1280, 900, "dark");

// ---- light-theme coverage (one per page group, desktop) ----
await page.evaluate(() => { gotoPage("pageRag"); });
await page.waitForTimeout(150);
await shot("t11-rag-desktop-light", 1280, 900, "light");
await applyMcp();
await shot("t11-mcp-desktop-light", 1280, 900, "light");

await browser.close();
await srv.close();

// ---- PIL evidence pass: desaturate / 6px blur / color-block ----
const py = `
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import os, re
d = ${JSON.stringify(dir)}
pat = re.compile(r"^t11-.*-(?:dark|light)\\.png$")
for f in sorted(x for x in os.listdir(d) if pat.match(x)):
    p = os.path.join(d, f)
    im = Image.open(p).convert("RGB")
    base = os.path.splitext(f)[0]
    ImageEnhance.Color(im).enhance(0).save(os.path.join(d, base + "-desat.png"))
    im.filter(ImageFilter.GaussianBlur(6)).save(os.path.join(d, base + "-blur.png"))
    ImageOps.posterize(im, 5).save(os.path.join(d, base + "-block.png"))
    print("evidence", base)
`;
const pyf = "/tmp/opencode/t11-evidence.py";
await (await import("node:fs/promises")).writeFile(pyf, py);
try {
  execFileSync("python3", [pyf], { stdio: "inherit" });
} catch (e) {
  console.error("PIL evidence pass failed (is Pillow installed?):", e.message);
}
if (jsErrors.length) {
  console.log("JS ERRORS (" + jsErrors.length + "):");
  for (const e of jsErrors.slice(0, 12)) console.log("  -", e);
} else {
  console.log("JS ERRORS: none");
}
console.log("DONE");
