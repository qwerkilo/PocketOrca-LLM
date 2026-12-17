#!/usr/bin/env node
// tools/proto-shots.mjs — screenshot the ticket 07 glass-terminal prototype at
// key variant × page × theme × width combos for the user's selection review.
// Run: node tools/proto-shots.mjs [outdir]
import { chromium } from "/tmp/opencode/pw/node_modules/playwright-core/index.mjs";
import { mkdirSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";

function findChromium() {
  const cache = join(homedir(), ".cache", "ms-playwright");
  let dirs = [];
  try { dirs = readdirSync(cache); } catch {}
  const cands = [];
  for (const d of dirs) {
    if (!/^chromium[-_]?\d+$/.test(d)) continue;
    for (const sub of ["chrome-linux/chrome", "chrome-linux/headless_shell", "chrome-headless-shell-linux/headless_shell"]) {
      const p = join(cache, d, sub);
      try { statSync(p); cands.push(p); } catch {}
    }
  }
  return cands.sort().pop() || null;
}

const root = resolve("/mnt/sdcard/Download/PocketOrca-LLM/.scratch/upstream-sync-v155/prototype/glass-terminal");
const outdir = process.argv[2] || join(root, "shots");
mkdirSync(outdir, { recursive: true });

const combos = [];
for (const v of ["a", "b", "c"]) {
  for (const p of ["server", "chat", "rag"]) {
    for (const th of ["dark", "light"]) {
      for (const w of ["phone", "desktop"]) {
        // trim the matrix: full for A (reference), sparser for B/C
        if (v !== "a" && (p === "rag" || (th === "light" && w === "desktop"))) continue;
        combos.push({ v, p, th, w });
      }
    }
  }
}

const browser = await chromium.launch({ executablePath: findChromium(), headless: true });
const page = await browser.newPage();
const url = "file://" + join(root, "index.html");

const files = [];
for (const c of combos) {
  await page.setViewportSize({ width: c.w === "phone" ? 360 : 900, height: c.w === "phone" ? 780 : 860 });
  await page.goto(url);
  // set via the control buttons (real click path)
  await page.evaluate((c) => {
    const set = (k, v) => { const b = document.querySelector(`.ctrl button[data-${k}="${v}"]`); if (b) b.click(); };
    set("var", c.v); set("page", c.p); set("theme", c.th); set("width", c.w); set("state", "running");
  }, c);
  await page.waitForTimeout(80);
  const name = `v${c.v}-${c.p}-${c.th}-${c.w}.png`;
  const path = join(outdir, name);
  await page.screenshot({ path, fullPage: true });
  files.push(name);
}

console.log(files.length + " shots -> " + outdir);
console.log(files.join("\n"));
await browser.close();
