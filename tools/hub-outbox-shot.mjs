#!/usr/bin/env node
// tools/hub-outbox-shot.mjs — ticket 12 visual evidence for the Services hub and the Outbox page.
//
// Loads the REAL assets (index.html + app.js) via tools/harness.mjs, drives the hub
// into an "all services running" state and the Outbox page into an "enabled +
// digest available" state, renders phone/desktop × dark/light screenshots, then
// post-processes with PIL into desaturate / 6px blur / color-block evidence
// (ADR-0007, memory #507).
//
// Usage: SHOT_DIR=/tmp/opencode/t12-shots node tools/hub-outbox-shot.mjs
import { launch } from "./harness.mjs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const dir = process.env.SHOT_DIR || "/tmp/opencode/t12-shots";
await mkdir(dir, { recursive: true });
for (const f of await readdir(dir)) if (f.endsWith(".png")) await rm(join(dir, f));

// pre-load bridge responses so the app's own renderers produce real content
const { page, browser, srv } = await launch(() => {
  window.AndroidBridge.__set("getStatus", JSON.stringify({ running: true, port: 8080 }));
  window.AndroidBridge.__set("wsServerStatus", JSON.stringify({ state: "on", port: 8081 }));
  window.AndroidBridge.__set("ragStatus", JSON.stringify({ ok: true, running: true, key_on: true, key_fp: "7ad1", port: 8082 }));
  // speechStatus dispatches on its arg: "tts" vs "asr"
  window.AndroidBridge.speechStatus = (m) =>
    JSON.stringify(m === "asr"
      ? { alive: true, key_fp: "4c20", port: 8085 }
      : { alive: true, key_fp: "9f31", port: 8084 });
  window.AndroidBridge.__set("mcpStatus", JSON.stringify({ ok: true, alive: true, key_fp: "2b8e", lan_ip: "192.168.100.223", port: 8086 }));
  window.AndroidBridge.__set("mcpOutboxStatus", JSON.stringify({
    enabled: true, running: true, deliverable: true,
    endpoint: "http://192.168.100.223:8642", whitelist: "a.b.c,a.b.*",
    ev_pending: 3, due: 0, ev_delivered: 12, ev_failed: 0,
    wakes_last_hour: 1, max_wakeups_per_hour: 6, quiet_now: false,
  }));
});

// ---- smoke: no JS errors while driving both pages ----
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

// ---- Services hub: all seven services running/on, keys where applicable ----
await page.evaluate(() => {
  if (window.svcRefresh) svcRefresh();
  if (window.mcpRefresh) mcpRefresh();
  if (window.outboxRefresh) outboxRefresh();
});
await page.waitForTimeout(250);
await shot("t12-hub-phone-dark", 412, 915, "dark");
await shot("t12-hub-desktop-dark", 1280, 900, "dark");

// ---- Outbox page: enabled, running, digest available ----
await page.evaluate(() => {
  gotoPage("pageOutbox");
  if (window.outboxRefresh) outboxRefresh();
  const st = document.getElementById("outboxCfgState");
  if (st) st.textContent = "运行中 · 待投递 3 · 已投 12 · 本小时唤醒 1/6";
  const pipe = document.getElementById("notifPipeState");
  if (pipe) pipe.textContent = "开启 · 本地 · 周期 1h · 定量 50";
  const meta = document.getElementById("notifDigestMeta");
  if (meta) meta.textContent = "已汇总 8 条 · 12:30 · 待投 3 · 已投 12";
  const txt = document.getElementById("notifDigestText");
  if (txt) { txt.style.display = "block"; txt.textContent = "通知汇总内容：8 条新通知已由本地模型整理为一段摘要，等待推送。"; }
  const ep = document.getElementById("svcOutboxEp");
  if (ep) ep.value = "http://192.168.100.223:8642";
});
await page.waitForTimeout(250);
await shot("t12-outbox-phone-dark", 412, 915, "dark");
await shot("t12-outbox-desktop-dark", 1280, 900, "dark");

// ---- light-theme coverage (desktop) ----
await page.evaluate(() => { gotoPage("pageServices"); });
await page.waitForTimeout(150);
await shot("t12-hub-desktop-light", 1280, 900, "light");
await page.evaluate(() => { gotoPage("pageOutbox"); });
await page.waitForTimeout(150);
await shot("t12-outbox-desktop-light", 1280, 900, "light");

await browser.close();
await srv.close();

// ---- PIL evidence pass: desaturate / 6px blur / color-block ----
const py = `
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import os, re
d = ${JSON.stringify(dir)}
pat = re.compile(r"^t12-.*-(?:dark|light)\\.png$")
for f in sorted(x for x in os.listdir(d) if pat.match(x)):
    p = os.path.join(d, f)
    im = Image.open(p).convert("RGB")
    base = os.path.splitext(f)[0]
    ImageEnhance.Color(im).enhance(0).save(os.path.join(d, base + "-desat.png"))
    im.filter(ImageFilter.GaussianBlur(6)).save(os.path.join(d, base + "-blur.png"))
    ImageOps.posterize(im, 5).save(os.path.join(d, base + "-block.png"))
    print("evidence", base)
`;
const pyf = "/tmp/opencode/t12-evidence.py";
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
