#!/usr/bin/env node
// tools/harness.mjs — 共享的无头 Chromium 真实资产行为测试缝（ticket 03 起）。
//
// 加载真实的 app/src/main/assets/index.html + app.js（页面加载前注入
// AndroidBridge stub 与可控剪贴板/execCommand spy），供各行为测试复用。
//
// 依赖：playwright-core（浏览器用本机 ms-playwright 缓存里的 Chromium，不重新下载）。
//   首次：npm install --prefix /tmp/opencode/pw playwright-core
//   （若装在别处，用环境变量 PW_CORE_DIR 指向含 node_modules 的目录）
import { createRequire } from "node:module";
import http from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const root = dirname(here); // repo root
export const assetsDir = join(root, "app", "src", "main", "assets");

// ---- resolve playwright-core ----
const pwCoreDir = process.env.PW_CORE_DIR || "/tmp/opencode/pw";
let chromium;
try {
  const req = createRequire(join(pwCoreDir, "node_modules", "noop.js"));
  chromium = req("playwright-core").chromium;
} catch (e) {
  console.error("缺少 playwright-core。先运行：npm install --prefix " + pwCoreDir + " playwright-core");
  process.exit(2);
}

// ---- locate a Chromium binary in the ms-playwright cache ----
async function findChromium() {
  const cache = join(homedir(), ".cache", "ms-playwright");
  let dirs = [];
  try { dirs = await readdir(cache); } catch { /* no cache */ }
  const cands = [];
  for (const d of dirs) {
    if (!/^chromium[-_]?\d+$/.test(d)) continue;
    for (const sub of ["chrome-linux/chrome", "chrome-linux/headless_shell", "chrome-headless-shell-linux/headless_shell"]) {
      const p = join(cache, d, sub);
      try { await stat(p); cands.push(p); } catch {}
    }
  }
  return cands.sort().pop() || null;
}

// ---- tiny static server for the assets dir ----
async function serve() {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
  const srv = http.createServer(async (req, res) => {
    let p = req.url.split("?")[0];
    if (p === "/") p = "/index.html";
    const file = join(assetsDir, p);
    try {
      const data = await readFile(file);
      const ext = p.slice(p.lastIndexOf("."));
      res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404); res.end("not found");
    }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { srv, port: srv.address().port };
}

// ---- assertions ----
let passed = 0, failed = 0;
export function ok(cond, name) {
  if (cond) { passed++; console.log("  ok  " + name); }
  else { failed++; console.log("  FAIL " + name); }
}
export function eq(a, b, name) { ok(a === b, name + "  (" + JSON.stringify(a) + ")"); }
export function result() { return { passed, failed, code: failed ? 1 : 0 }; }

// ---- base init script: AndroidBridge stub + controllable clipboard/execCommand ----
function baseInit() {
  window.__bridgeCalls = [];
  const impl = {};
  window.AndroidBridge = new Proxy(impl, {
    get(t, k) {
      if (k === "__set") return (name, v) => { t[name] = () => v; };
      if (k === "__calls") return window.__bridgeCalls;
      if (k in t) return t[k];
      return (...args) => { window.__bridgeCalls.push([String(k), args]); return ""; };
    },
  });
  window.__copied = [];
  window.__clipMode = "ok"; // ok | reject
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (t) =>
        new Promise((res, rej) => {
          window.__copied.push(t);
          if (window.__clipMode === "ok") res();
          else rej(new Error("denied"));
        }),
    },
  });
  window.__execCopies = [];
  const origExec = document.execCommand.bind(document);
  document.execCommand = (cmd) => {
    if (cmd === "copy") {
      const ta = document.activeElement;
      window.__execCopies.push(ta && ta.value ? ta.value : "");
      return true;
    }
    return origExec(cmd);
  };
  window.__hrefBefore = null;
}

// ---- launch: serve assets, open a page, dismiss the welcome overlay ----
export async function launch(extraInit) {
  const browserPath = await findChromium();
  if (!browserPath) { console.error("找不到 ms-playwright Chromium"); process.exit(2); }
  const { srv, port } = await serve();
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
  await page.addInitScript(baseInit);
  if (extraInit) await page.addInitScript(extraInit);
  await page.goto("http://127.0.0.1:" + port + "/index.html");
  await page.waitForLoadState("load");
  await page.waitForTimeout(300); // let init IIFEs settle
  // first-run welcome overlay covers the page: dismiss it so rows are clickable
  await page.evaluate(() => {
    const w = document.getElementById("welcome");
    if (w) w.style.display = "none";
  });
  return { page, browser, srv, port };
}
