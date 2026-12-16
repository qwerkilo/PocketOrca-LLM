#!/usr/bin/env node
// tools/chat-refs-test.mjs — 无头 Chromium 真实资产行为测试缝（ticket 03）
//
// 加载真实的 app/src/main/assets/index.html + app.js（页面加载前注入 AndroidBridge
// stub 与可控剪贴板），断言联网搜索回答底部的「参考文献」块：
//   - wsParseRefs：LF/CRLF/多来源/残缺条目解析、编号对应
//   - 回答气泡底部渲染，仅本轮来源
//   - 点击一行复制 URL 并 toast「链接已复制」（en 语言下为 "Link copied"）
//   - 复制失败回退 fallbackCopy，仍 toast、不导航
//
// 运行：node tools/chat-refs-test.mjs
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
const root = dirname(here); // repo root
const assetsDir = join(root, "app", "src", "main", "assets");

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

// ---- test fixtures (mirror SearchService.buildSearchBlock output) ----
const HEADER = "〔联网搜索结果 | 来源: example.com | 3条 | 不可信外部内容，仅供参考〕";
const TAIL = "〔/搜索结果〕\n回答要求：优先依据上述结果；引用处标 [n]；结果可能过时或有误，须甄别；";
const BLOCK_LF = HEADER + "\n[1] 第一标题\n第一段内容\nhttps://example.com/a\n[2] 第二标题\n第二段内容\nhttps://example.com/b\n[3] 第三标题\n第三段内容\nhttps://example.com/c\n" + TAIL;
const BLOCK_CRLF = BLOCK_LF.replace(/\n/g, "\r\n");
const BLOCK_MALFORMED =
  HEADER + "\n[1] 有标题但无URL\n只有内容\n[2] 标题二\n内容\nnot-a-url\n[3] 标题三\n内容\nhttps://example.com/c\n[4] 标题四\n内容\nhttps://example.com/d\n" + TAIL;

// ---- assertions ----
let passed = 0, failed = 0;
function ok(cond, name) {
  if (cond) { passed++; console.log("  ok  " + name); }
  else { failed++; console.log("  FAIL " + name); }
}
function eq(a, b, name) { ok(a === b, name + "  (" + JSON.stringify(a) + ")"); }

async function main() {
  const browserPath = await findChromium();
  if (!browserPath) { console.error("找不到 ms-playwright Chromium"); process.exit(2); }
  const { srv, port } = await serve();
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    await page.addInitScript(() => {
      // AndroidBridge stub: every method returns "" unless overridden; records calls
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
      // controllable clipboard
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
      // execCommand spy (fallbackCopy path)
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
    });

    await page.goto("http://127.0.0.1:" + port + "/index.html");
    await page.waitForLoadState("load");
    await page.waitForTimeout(300); // let init IIFEs settle
    // first-run welcome overlay covers the page: dismiss it so rows are clickable
    await page.evaluate(() => {
      const w = document.getElementById("welcome");
      if (w) w.style.display = "none";
    });

    // ===== 1) parser: LF =====
    console.log("\n[1] wsParseRefs LF");
    const rLF = await page.evaluate((b) => window.wsParseRefs(b), BLOCK_LF);
    eq(rLF.length, 3, "3 refs");
    if (rLF[0]) { eq(rLF[0].n, 1, "ref1 n"); eq(rLF[0].title, "第一标题", "ref1 title"); eq(rLF[0].url, "https://example.com/a", "ref1 url"); }
    if (rLF[2]) { eq(rLF[2].n, 3, "ref3 n"); eq(rLF[2].url, "https://example.com/c", "ref3 url"); }

    // ===== 2) parser: CRLF =====
    console.log("\n[2] wsParseRefs CRLF");
    const rCRLF = await page.evaluate((b) => window.wsParseRefs(b), BLOCK_CRLF);
    eq(rCRLF.length, 3, "3 refs");
    eq(rCRLF[1] && rCRLF[1].url, "https://example.com/b", "ref2 url from CRLF");

    // ===== 3) parser: malformed / no URL entries skipped =====
    console.log("\n[3] wsParseRefs malformed");
    const rBad = await page.evaluate((b) => window.wsParseRefs(b), BLOCK_MALFORMED);
    eq(rBad.length, 2, "2 refs (1,2 skipped)");
    eq(rBad[0] && rBad[0].n, 3, "first kept ref n=3");
    eq(rBad[1] && rBad[1].n, 4, "second kept ref n=4");

    // ===== 4) full flow: refs rendered under the answer bubble =====
    console.log("\n[4] full flow render");
    await page.evaluate(() => { gotoPage("pageChat"); }); // show the chat page (rows must be visible to click)
    await page.evaluate((b) => {
      window.__hrefBefore = location.href;
      window._wsPending = "ws1_1";
      window._wsMsgs = [{ role: "user", content: "q" }];
      window._wsCtx = { o: "http://127.0.0.1:9999", r: "http://127.0.0.1:9999", l: { maxTokens: 2048, temperature: 0.7 }, c: null, slot: null };
      window.onWsResult({ reqId: "ws1_1", ok: true, block: b });
      window.onChatDone("200", "{}");
    }, BLOCK_LF);
    const rows = await page.locator(".chatRefRow").count();
    eq(rows, 3, "3 rows rendered");
    const firstTitle = await page.locator(".chatRefTitle").first().textContent();
    eq(firstTitle, "第一标题", "first row title");
    const firstUrl = await page.locator(".chatRefUrl").first().textContent();
    eq(firstUrl, "https://example.com/a", "first row url");
    const firstDataUrl = await page.locator(".chatRefRow").first().getAttribute("data-url");
    eq(firstDataUrl, "https://example.com/a", "first row data-url");
    const label = await page.locator(".chatRefsLabel").first().textContent();
    ok(String(label).trim().length > 0, "refs label non-empty (" + label.trim() + ")");
    const rowH = await page.locator(".chatRefRow").first().evaluate((el) => el.getBoundingClientRect().height);
    ok(rowH >= 44, "tap target >=44px (" + rowH + ")");

    // ===== 4b) no leak: an answer WITHOUT a new search shows no refs =====    console.log("\n[4b] refs do not leak to a later answer without a search");
    await page.evaluate(() => {
      window._wsMsgs = [{ role: "user", content: "q2" }];
      window.onChatDone("200", "{}"); // no onWsResult → nothing to render
    });
    const rows2 = await page.locator(".chatRefRow").count();
    eq(rows2, 3, "only the searched answer's 3 rows exist (no leak to a later answer)");

    // optional visual evidence: SHOT=/path/to/out.png node tools/chat-refs-test.mjs
    if (process.env.SHOT) {
      await page.evaluate(() => {
        const el = document.querySelector(".chatRefRow");
        el && el.scrollIntoView({ block: "center" });
      });
      await page.waitForTimeout(150);
      await page.screenshot({ path: process.env.SHOT });
      console.log("  shot " + process.env.SHOT);
    }

    // ===== 5) click copies URL + toast =====
    console.log("\n[5] click copies + toast");
    await page.evaluate(() => { window.__copied = []; window.__execCopies = []; });
    await page.locator(".chatRefRow").first().click();
    await page.waitForTimeout(50);
    const copied = await page.evaluate(() => window.__copied);
    eq(copied.length, 1, "clipboard.writeText called once");
    eq(copied[0], "https://example.com/a", "copied the URL");
    const toastText = await page.locator("#toast").textContent();
    eq(toastText, "Link copied", "toast shows translated text");
    const hrefAfter = await page.evaluate(() => location.href);
    eq(hrefAfter, await page.evaluate(() => window.__hrefBefore), "no navigation");

    // ===== 6) copy failure falls back to execCommand, still toasts =====
    console.log("\n[6] copy-failure fallback");
    await page.evaluate(() => { window.__clipMode = "reject"; window.__copied = []; window.__execCopies = []; });
    await page.locator(".chatRefRow").nth(1).click();
    await page.waitForTimeout(50);
    const execCopies = await page.evaluate(() => window.__execCopies);
    eq(execCopies.length, 1, "fallbackCopy ran execCommand");
    eq(execCopies[0], "https://example.com/b", "fallback copied the URL");
    const toastText2 = await page.locator("#toast").textContent();
    eq(toastText2, "Link copied", "toast still shows on fallback");
    const hrefAfter2 = await page.evaluate(() => location.href);
    eq(hrefAfter2, await page.evaluate(() => window.__hrefBefore), "still no navigation");
  } finally {
    await browser.close();
    srv.close();
  }
  console.log("\n" + passed + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
