#!/usr/bin/env node
// tools/trio-shot.mjs — ticket 10 visual evidence for Settings / Search / CLI pages
// + the wide in-place log panel on the Server page.
//
// Loads the REAL assets (index.html + app.js) via tools/harness.mjs, drives each
// page into a realistic state, renders phone/desktop × dark/light screenshots,
// then post-processes with PIL into desaturate / 6px blur / color-block evidence
// (ADR-0007, memory #507).
//
// Usage: SHOT_DIR=/tmp/opencode/t10-shots node tools/trio-shot.mjs
import { launch } from "./harness.mjs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const dir = process.env.SHOT_DIR || "/tmp/opencode/t10-shots";
await mkdir(dir, { recursive: true });
for (const f of await readdir(dir)) if (f.endsWith(".png")) await rm(join(dir, f));

const { page, browser, srv } = await launch();

// stub the search-engine list so the Search drawer renders real rows
await page.evaluate(() => {
  window.AndroidBridge.__set("wsEnginesGet", JSON.stringify([
    { id: "google", label: "Google", builtin: false, on: true },
    { id: "bing", label: "Bing CN", builtin: false, on: false },
    { id: "baidu", label: "百度", builtin: false, on: true },
    { id: "ddg", label: "DuckDuckGo", builtin: false, on: false },
    { id: "wiki", label: "Wikipedia", builtin: false, on: true },
  ]));
});

// a shared engine-log blob (CLI + Server horizon)
const LOGLINES =
  "[cmd] /data/llama-server --model /sdcard/Models/Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf --alias Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf --device HTP0 --jinja --host 127.0.0.1 --port 8080\n" +
  "[预检] NPU HTP0 · Q4_K_M · 4B · ctx 8192\n" +
  "[kv] q8_0 · ubatch 512 · threads 6\n" +
  "[health] OK — 服务已就绪 http://0.0.0.0:8080";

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

// ---- CLI page: params drawer open + engine log fold open + log lines ----
await page.evaluate((LINES) => {
  gotoPage("pageCli");
  const log = document.getElementById("log");
  if (log) log.textContent = LINES;
  const fold = document.getElementById("engLogFold");
  if (fold) fold.open = true;
  const pc = document.getElementById("paramsCliCard");
  if (pc && !pc.classList.contains("open")) toggleParamsCli();
}, LOGLINES);
await page.waitForTimeout(200);
await shot("t10-cli-phone-dark", 412, 915, "dark");
await shot("t10-cli-phone-light", 412, 915, "light");
await shot("t10-cli-desktop-dark", 1280, 900, "dark");
// CLI log section (below the fold on phone): scroll into view, verify contrast ink
await page.evaluate(() => {
  const lw = document.getElementById("logwrap");
  if (lw) lw.scrollIntoView({ block: "start" });
});
await page.waitForTimeout(150);
await shot("t10-cli-log-phone-dark", 412, 915, "dark");

// ---- Search page: engine drawer open + running state + speed result ----
await page.evaluate(() => {
  gotoPage("pageSearch");
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set("wsState2", "运行中");
  set("wsAddr", "http://192.168.1.42:8081");
  document.getElementById("wsAddr")?.classList.remove("idle");
  const port = document.getElementById("wsPortIn"); if (port) port.value = "8081";
  try { if (window.wsEngRender) wsEngRender(); } catch {}
  const ec = document.getElementById("engineCard");
  if (ec && !ec.classList.contains("open")) toggleEngines();
  const sr = document.getElementById("speedResults");
  if (sr) sr.textContent = "百度: 183ms × | Bing CN: 459ms | DuckDuckGo: 3007ms ×";
});
await page.waitForTimeout(200);
await shot("t10-search-phone-dark", 412, 915, "dark");
await shot("t10-search-desktop-dark", 1280, 900, "dark");

// ---- Settings page ----
await page.evaluate(() => { gotoPage("pageSettings"); });
await page.waitForTimeout(150);
await shot("t10-settings-phone-dark", 412, 915, "dark");
await shot("t10-settings-desktop-dark", 1280, 900, "dark");
await shot("t10-settings-desktop-light", 1280, 900, "light");

// ---- Server page: wide in-place log panel (horizon "日志 ›") ----
await page.evaluate((LINES) => {
  gotoPage("pageServer");
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set("mcName", "Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf");
  const log = document.getElementById("log");
  if (log) log.textContent = LINES;
  const dot = document.getElementById("stateDot"); if (dot) dot.className = "stateDot running";
  const horizon = document.getElementById("horizon");
  if (horizon && window.innerWidth >= 900) horizon.click();
}, LOGLINES);
await page.waitForTimeout(400);
await shot("t10-server-logpanel-desktop-dark", 1280, 900, "dark");
await shot("t10-server-logpanel-desktop-light", 1280, 900, "light");

await browser.close();
await srv.close();

// ---- PIL evidence pass: desaturate / 6px blur / color-block ----
const py = `
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import os, re
d = ${JSON.stringify(dir)}
pat = re.compile(r"^t10-.*-(?:dark|light)\\.png$")
for f in sorted(x for x in os.listdir(d) if pat.match(x)):
    p = os.path.join(d, f)
    im = Image.open(p).convert("RGB")
    base = os.path.splitext(f)[0]
    ImageEnhance.Color(im).enhance(0).save(os.path.join(d, base + "-desat.png"))
    im.filter(ImageFilter.GaussianBlur(6)).save(os.path.join(d, base + "-blur.png"))
    ImageOps.posterize(im, 5).save(os.path.join(d, base + "-block.png"))
    print("evidence", base)
`;
const pyf = "/tmp/opencode/t10-evidence.py";
await (await import("node:fs/promises")).writeFile(pyf, py);
try {
  execFileSync("python3", [pyf], { stdio: "inherit" });
} catch (e) {
  console.error("PIL evidence pass failed (is Pillow installed?):", e.message);
}
console.log("DONE");
