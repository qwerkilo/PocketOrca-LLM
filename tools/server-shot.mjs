#!/usr/bin/env node
// tools/server-shot.mjs — real Server-page screenshot + visual-hierarchy evidence.
//
// Loads the REAL assets (index.html + app.js) via tools/harness.mjs, drives the
// Server page into a realistic running state, and renders phone/desktop ×
// dark/light screenshots. Then post-processes with PIL into desaturate / 6px
// blur / color-block evidence (ADR-0007, memory #507) per viewport+theme.
//
// Usage: SHOT_DIR=/tmp/opencode/server-shots node tools/server-shot.mjs
// Depends on tools/harness.mjs (playwright-core) + PIL (Pillow).
import { launch } from "./harness.mjs";
import { mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const dir = process.env.SHOT_DIR || "/tmp/opencode/server-shots";
await mkdir(dir, { recursive: true });
// fresh dir each run: stale evidence from earlier runs must not leak in
for (const f of await readdir(dir)) if (f.endsWith(".png")) await rm(join(dir, f));

const { page, browser, srv } = await launch();

// realistic running state on the Server page
await page.evaluate(() => {
  gotoPage("pageServer");
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set("mcName", "Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf");
  const q = document.getElementById("mcQuant"); if (q) { q.textContent = "NPU Q4_K_M · 预检 OK"; q.className = "quant ok"; }
  const kv = document.getElementById("kvSel"); if (kv) kv.value = "q8_0";
  const port = document.getElementById("port"); if (port) port.value = "8080";
  set("memMsgs", "12");
  const es = document.querySelector("#engineSeg button.active"); if (es) es.textContent = "NPU";
  const log = document.getElementById("log");
  if (log) log.textContent = "[cmd] /data/llama-server --model /sdcard/Models/Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf --alias Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf --device HTP0 --jinja --host 127.0.0.1 --port 8080\n[health] OK — 服务已就绪 http://0.0.0.0:8080";
  const dot = document.getElementById("stateDot"); if (dot) dot.className = "stateDot running";
});
await page.waitForTimeout(1200); // let cmd/horizon refresh + pulse settle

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
  const shot = join(dir, `server-${c.name}.png`);
  await page.screenshot({ path: shot, fullPage: false });
  console.log("shot", shot);
}

await browser.close();
await srv.close();

// ---- PIL evidence pass: desaturate / 6px blur / color-block ----
const py = `
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
import os, re
d = ${JSON.stringify(dir)}
# base shots only (not evidence variants): server-<view>-<theme>.png
pat = re.compile(r"^server-(?:phone|desktop)-(?:dark|light)\\.png$")
for f in sorted(x for x in os.listdir(d) if pat.match(x)):
    p = os.path.join(d, f)
    im = Image.open(p).convert("RGB")
    base = os.path.splitext(f)[0]
    # desaturate: hierarchy must survive with no hue at all
    ImageEnhance.Color(im).enhance(0).save(os.path.join(d, base + "-desat.png"))
    # 6px blur: text/structure must survive
    im.filter(ImageFilter.GaussianBlur(6)).save(os.path.join(d, base + "-blur.png"))
    # color-block: posterize to 5 levels, read hierarchy from blocks alone
    ImageOps.posterize(im, 5).save(os.path.join(d, base + "-block.png"))
    print("evidence", base)
`;
const pyf = "/tmp/opencode/server-evidence.py";
await (await import("node:fs/promises")).writeFile(pyf, py);
try {
  execFileSync("python3", [pyf], { stdio: "inherit" });
} catch (e) {
  console.error("PIL evidence pass failed (is Pillow installed?):", e.message);
}
console.log("DONE");
