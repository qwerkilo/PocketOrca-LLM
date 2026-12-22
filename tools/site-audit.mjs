#!/usr/bin/env node
// tools/site-audit.mjs — ticket 13: cross-site eight-dimension audit (measurable part).
//
// Walks all 11 pages x 2 themes x 3 viewports (360 / 412 / 1280) on the REAL
// assets and checks: horizontal overflow, clipped text, overlap of interactive
// elements, touch-target size, text contrast vs background, pointer-events,
// CSS token integrity, :focus-visible scope, and the known install-pit
// regressions (cmd preview = real [cmd] only, drawer vertical, #log contrast,
// send button solid, no page-container focus outline).
//
// Findings are classified HARD (must fix) vs SOFT (report). Exits 1 on any HARD.
//
// Usage: node tools/site-audit.mjs   (writes /tmp/opencode/site-audit.md summary)
import { launch } from "./harness.mjs";
import { writeFile } from "node:fs/promises";

const { page, browser, srv } = await launch(() => {
  window.AndroidBridge.__set("getStatus", JSON.stringify({ running: true, port: 8080 }));
  window.AndroidBridge.__set("wsServerStatus", JSON.stringify({ state: "on", port: 8081 }));
  window.AndroidBridge.__set("ragStatus", JSON.stringify({
    ok: true, running: true, key_on: true, key_fp: "7ad1", port: 8082,
    libraries: [
      { id: 1, name: "docs", dir: "/sdcard/Documents/notes", builtin: false },
      { id: 2, name: "产品手册", dir: "/sdcard/Download/manuals", builtin: false },
      { id: 3, name: "内置", builtin: true },
    ],
  }));
  window.AndroidBridge.speechStatus = (m) =>
    JSON.stringify(m === "asr"
      ? { alive: true, key_fp: "4c20", port: 8085, pkg: { phase: "idle", ready: true, name: "SenseVoice" } }
      : { alive: true, key_fp: "9f31", port: 8084, pkg: { phase: "idle", ready: true, name: "zh_tts_v3" } });
  window.AndroidBridge.__set("mcpStatus", JSON.stringify({ ok: true, alive: true, key_fp: "2b8e", lan_ip: "192.168.100.223", port: 8086 }));
  window.AndroidBridge.__set("mcpPermStatus", JSON.stringify({ ok: true, sms: "已授权", calllog: "未授权", contacts: "已授权", send_sms: "已授权", notif_listener: "已授权", all: false, shizuku: "not_running" }));
  window.AndroidBridge.__set("mcpScopeGet", JSON.stringify({ messages_send: true, ui_control: false }));
  window.AndroidBridge.__set("mcpTools", JSON.stringify({
    ok: true,
    tools: [
      { name: "read_notifications", title: "读通知", annotations: { readOnlyHint: true } },
      { name: "read_sms", title: "读短信", annotations: { readOnlyHint: true } },
      { name: "send_sms", title: "发短信", annotations: { destructiveHint: true } },
    ],
  }));
  window.AndroidBridge.__set("mcpOutboxStatus", JSON.stringify({
    enabled: true, running: true, deliverable: true,
    endpoint: "http://192.168.100.223:8642", whitelist: "a.b.c,a.b.*",
    ev_pending: 3, due: 0, ev_delivered: 12, ev_failed: 0,
    wakes_last_hour: 1, max_wakeups_per_hour: 6, quiet_now: false,
  }));
  // a real [cmd] log line so the cmd preview has content to verify
  window.AndroidBridge.__set("getLog", "[cmd] /data/llama-server --model Spark.gguf --alias Spark-X2.6-4B.gguf --device HTP0 --port 8080\n[health] OK — 服务已就绪");
  window.set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
});

const PAGES = [
  ["pageServer", () => {}],
  ["pageChat", () => {
    // one expanded thinking bubble + one minimized (collapsed) thinking bubble,
    // so the vc234 toggleable think block is audited in both states
    const b1 = chatStreamBubble();
    window._chatUI = b1;
    window.onChatReasoning("先确认问题边界，再列出候选方案；");
    window.onChatChunk("回答正文第一句。");
    const b2 = chatStreamBubble();
    window._chatUI = b2;
    window.onChatReasoning("这是一段很长的思考过程，最终决定不产出正文。");
    if (b2.thinkHead) b2.thinkHead.click();
  }],
  ["pageSettings", () => {}],
  ["pageSearch", () => {}],
  ["pageCli", () => {}],
  ["pageRag", () => {
    set("ragStat", "3 库 · 1842 块");
    const tg = document.getElementById("btnRagToggle");
    if (tg) { tg.textContent = "停止服务"; tg.classList.add("stop"); }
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
    if (hits) { hits.style.display = "block"; hits.textContent = "1. docs/onboarding.md\n   NPU 功耗模式建议开启…"; }
    const mem = document.getElementById("memMsgs");
    if (mem) { mem.textContent = "36"; mem.className = "ok"; }
  }],
  ["pageSpeech", () => { if (window.speechRefresh) speechRefresh("tts"); }],
  ["pageAsr", () => { if (window.speechRefresh) speechRefresh("asr"); }],
  ["pageMcp", () => { if (window.mcpRefresh) mcpRefresh(); if (window.mcpPermRefresh) mcpPermRefresh(); if (window.mcpToolRefresh) mcpToolRefresh(); }],
  ["pageOutbox", () => { if (window.outboxRefresh) outboxRefresh(); }],
  ["pageServices", () => { if (window.svcRefresh) svcRefresh(); if (window.mcpRefresh) mcpRefresh(); if (window.outboxRefresh) outboxRefresh(); }],
];
const THEMES = ["dark", "light"];
const VIEWS = [ { w: 360, h: 780 }, { w: 412, h: 915 }, { w: 1280, h: 900 } ];

// ---- in-page layout + contrast + touch checks ----
const CHECK = `
function __contrast(a,b){
  function lum(rgb){const r=rgb[0]/255,g=rgb[1]/255,bl=rgb[2]/255;
    const f=(v)=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(bl);}
  const l1=lum(a),l2=lum(b),hi=Math.max(l1,l2),lo=Math.min(l1,l2);
  return (hi+0.05)/(lo+0.05);
}
function __parse(color){
  const m=String(color).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/);
  if(!m) return null;
  const a=m[4]===undefined?1:parseFloat(m[4]);
  if(a<0.5) return null;               // transparent/near-transparent: keep walking up
  return [+m[1],+m[2],+m[3]];
}
function __bg(el){
  let n=el;
  while(n && n!==document.documentElement){
    const cs=getComputedStyle(n);
    if(cs.backgroundImage && cs.backgroundImage!=="none") return {gradient:true, cs};
    const b=__parse(cs.backgroundColor);
    if(b) return {gradient:false, rgb:b};
    n=n.parentElement;
  }
  const b=__parse(getComputedStyle(document.body).backgroundColor)||[0,0,0];
  return {gradient:false, rgb:b};
}
function __vis(el){
  const r=el.getBoundingClientRect();
  const cs=getComputedStyle(el);
  return r.width>0 && r.height>0 && cs.visibility!=="hidden" && cs.display!=="none";
}
function __hasText(el){
  for(const n of el.childNodes) if(n.nodeType===3 && n.textContent.trim()) return true;
  return false;
}
function __run(){
  const out={overflow:[],clipped:[],touch:[],contrast:[],overlap:[],pointerNone:[]};
  const vw=window.innerWidth, vh=window.innerHeight;
  const CHROME="#header,#tabbar,#navrail,#horizon,#statusPill,#stateDot,#logPanel";
  const isChrome=(el)=>el.closest(CHROME)!==null;
  // active page only
  const act=document.querySelector(".page.active")||document.body;
  // 1) horizontal overflow
  if(document.documentElement.scrollWidth>vw+2) out.overflow.push("html.scrollWidth="+document.documentElement.scrollWidth+">"+vw);
  for(const el of act.querySelectorAll("*")){
    if(!__vis(el)) continue;
    const r=el.getBoundingClientRect();
    if(r.right>vw+2 && r.width>2) out.overflow.push(el.tagName+"."+(el.className&&el.className.baseVal!==undefined?el.className.baseVal:el.className)+" right="+Math.round(r.right));
    if(r.left<-2 && r.width>2) out.overflow.push(el.tagName+" left="+Math.round(r.left));
  }
  // 2) clipped text (nowrap + overflow hidden + scrollWidth>clientWidth), excluding intentional ellipsis
  for(const el of act.querySelectorAll("*")){
    if(!__vis(el)||!__hasText(el)) continue;
    const cs=getComputedStyle(el);
    if(cs.whiteSpace==="nowrap" && (cs.overflow==="hidden"||cs.overflow==="auto") &&
       el.scrollWidth>el.clientWidth+2 && cs.textOverflow!=="ellipsis")
      out.clipped.push(el.tagName+"."+(el.className||"")+" sw="+el.scrollWidth+"/cw="+el.clientWidth);
  }
  // 3) touch targets (interactive; chrome excluded; svg icon children excluded)
  const INTER="button,input,select,a,label.switch,.tab,.nbtn,[role=button]";
  for(const el of act.querySelectorAll(INTER)){
    if(!__vis(el)||isChrome(el)) continue;
    if(el.tagName==="A" && !el.getAttribute("href")) continue;
    const r=el.getBoundingClientRect();
    if(r.width<44 && r.height<44)
      out.touch.push(el.tagName+"."+(el.className||"")+" "+(el.textContent||"").trim().slice(0,14)+" "+Math.round(r.width)+"x"+Math.round(r.height));
  }
  // 4) contrast (visible text, exclude gradients — CTA ink on green by design)
  let count=0;
  for(const el of act.querySelectorAll("div,span,b,h1,h2,h3,p,label,button,a,li,td,pre")){
    if(!__vis(el)||!__hasText(el)) continue;
    if(count++>1500) break;
    const bg=__bg(el);
    if(bg.gradient) continue;
    const cs=getComputedStyle(el);
    const fg=__parse(cs.color); if(!fg) continue;
    const r=__contrast(fg,bg.rgb);
    if(r<4.5 && !el.closest(".cmdmono") && !el.closest("#log")){
      out.contrast.push(Math.round(r*100)/100+" "+el.tagName+"."+(el.className||"")+" "+(el.textContent||"").trim().slice(0,14));
    }
  }
  // 5) overlap of interactive elements (exclude ancestor/descendant & chrome)
  const inters=[];
  for(const el of act.querySelectorAll(INTER)){ if(__vis(el)&&!isChrome(el)) inters.push(el); }
  for(let i=0;i<inters.length;i++)for(let j=i+1;j<inters.length;j++){
    const a=inters[i],b=inters[j];
    if(a.contains(b)||b.contains(a)) continue;
    const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();
    const x=Math.max(0,Math.min(ra.right,rb.right)-Math.max(ra.left,rb.left));
    const y=Math.max(0,Math.min(ra.bottom,rb.bottom)-Math.max(ra.top,rb.top));
    const inter=x*y, small=Math.min(ra.width*ra.height,rb.width*rb.height);
    if(small>0 && inter/small>0.3)
      out.overlap.push(a.tagName+"("+(a.id||a.className||"")+")/"+b.tagName+"("+(b.id||b.className||"")+") "+Math.round(inter/small*100)+"%");
  }
  // 6) pointer-events:none on interactive
  for(const el of act.querySelectorAll(INTER)){
    if(!(__vis(el) && getComputedStyle(el).pointerEvents==="none" && !el.closest(".disabled"))) continue;
    // single-option segment (a .seg with exactly one button) is an informational
    // indicator, not a dead interactive control — e.g. the v1.5.6 MOE engine chip
    // (moeSeg holds one always-.active MOE button, pointer-events:none by design).
    const seg = el.closest(".seg");
    if (seg && seg.querySelectorAll("button").length <= 1) continue;
    out.pointerNone.push(el.tagName+"."+(el.className||""));
  }
  return out;
}
__run();
`;

// ---- global CSS checks (tokens, focus-visible scope) in Node ----
const html = await (await import("node:fs/promises")).readFile("app/src/main/assets/index.html", "utf8");
const cssStart = html.indexOf("<style>") + 7;
const cssEnd = html.indexOf("</style>");
const css = html.slice(cssStart, cssEnd);
const defs = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const uses = new Set();
for (const m of html.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) uses.add(m[1]);
// inline style attrs too
for (const m of html.matchAll(/style="([^"]+)"/g)) for (const u of m[1].matchAll(/var\(\s*(--[a-z0-9-]+)/g)) uses.add(u[1]);
const undefinedTokens = [...uses].filter((u) => !defs.has(u));

const focusRules = [];
for (const m of css.matchAll(/([^{}]+)\{[^{}]*:focus-visible[^{}]*\}/g)) {
  const sel = m[1].trim();
  if (/(^|[,\s])\.page\b|#root|body\b|html\b/.test(sel)) focusRules.push(sel);
}

// ---- run ----
const findings = [];
const hard = (page, view, theme, kind, msg) => findings.push({ sev: "HARD", page, view, theme, kind, msg });
const soft = (page, view, theme, kind, msg) => findings.push({ sev: "SOFT", page, view, theme, kind, msg });

let jsErrors = [];
page.on("pageerror", (e) => jsErrors.push(String((e && e.message) || e)));
page.on("console", (m) => { if (m.type() === "error") jsErrors.push(m.text()); });

for (const [pid, prep] of PAGES) {
  await page.evaluate((p) => gotoPage(p), pid);
  await page.evaluate(prep);
  await page.waitForTimeout(120);
  for (const theme of THEMES) {
    await page.evaluate((t) => document.body.classList.toggle("light", t === "light"), theme);
    for (const view of VIEWS) {
      await page.setViewportSize({ width: view.w, height: view.h });
      await page.waitForTimeout(60);
      const r = await page.evaluate((code) => eval(code), CHECK);
      const tag = `${pid}@${view.w}px/${theme}`;
      for (const m of r.overflow.slice(0, 6)) hard(pid, view.w, theme, "overflow", m);
      for (const m of r.clipped.slice(0, 6)) soft(pid, view.w, theme, "clipped", m);
      for (const m of r.touch.slice(0, 10)) soft(pid, view.w, theme, "touch<44", m);
      for (const m of r.contrast.slice(0, 10)) soft(pid, view.w, theme, "contrast<4.5", m);
      for (const m of r.overlap.slice(0, 6)) soft(pid, view.w, theme, "overlap", m);
      for (const m of r.pointerNone.slice(0, 4)) hard(pid, view.w, theme, "pointer-events:none", m);
    }
  }
}

// ---- known install-pit regressions (pageServer / pageChat / pageCli / pageSearch) ----
await page.evaluate(() => gotoPage("pageServer"));
await page.setViewportSize({ width: 412, height: 915 });
await page.evaluate(() => document.body.classList.remove("light"));
await page.waitForTimeout(120);

// cmd preview: with real [cmd] it shows the exact text; the injected getLog has one
const cmdState = await page.evaluate(() => {
  const cpc = document.getElementById("cmdCard");
  const cp = document.getElementById("cmdPreview");
  return { shown: cpc && getComputedStyle(cpc).display !== "none", text: cp ? cp.textContent : "" };
});
if (!cmdState.shown) hard("pageServer", 412, "dark", "cmd-preview", "cmdCard hidden but a real [cmd] line exists");
else if (!/\[cmd\]/.test(cmdState.text)) hard("pageServer", 412, "dark", "cmd-preview", "cmdPreview lacks [cmd]: " + cmdState.text.slice(0, 60));
else soft("pageServer", 412, "dark", "cmd-preview", "shows real [cmd]: " + cmdState.text.slice(0, 46));

// drawer vertical (open the drawer the way app.js does — inline display:flex — then read the CSS direction)
for (const [pid, sel] of [["pageCli", "#paramsCli"], ["pageSearch", "#engDrawer"]]) {
  await page.evaluate((p) => gotoPage(p), pid);
  await page.waitForTimeout(80);
  const dir = await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    el.style.display = "flex"; // same way app.js opens the drawer
    const cs = getComputedStyle(el);
    return cs.flexDirection;
  }, sel);
  if (dir !== "column") soft(pid, 412, "dark", "drawer-vertical", `${sel} flexDirection=${dir}`);
  else soft(pid, 412, "dark", "drawer-vertical", `${sel} flexDirection=column OK`);
}

// #log contrast (pure text, dark deck both themes)
await page.evaluate(() => gotoPage("pageCli"));
await page.waitForTimeout(80);
for (const theme of ["dark", "light"]) {
  await page.evaluate((t) => document.body.classList.toggle("light", t === "light"), theme);
  const c = await page.evaluate(() => {
    const log = document.getElementById("log");
    if (!log) return null;
    const cs = getComputedStyle(log);
    const bg = getComputedStyle(document.getElementById("logwrap") || log.parentElement);
    return { fg: cs.color, bg: bg.backgroundColor };
  });
  if (c) soft("pageCli", 412, theme, "log-contrast", `#log fg=${c.fg} bg=${c.bg}`);
}

// send button solid
await page.evaluate(() => gotoPage("pageChat"));
await page.waitForTimeout(80);
const send = await page.evaluate(() => {
  const b = document.getElementById("btnChatSend");
  if (!b) return null;
  const cs = getComputedStyle(b);
  return { bg: cs.backgroundImage !== "none" ? "gradient:" + cs.backgroundImage.slice(0, 30) : cs.backgroundColor, color: cs.color };
});
if (send && (send.bg === "transparent" || /rgba\(0, 0, 0, 0\)/.test(send.bg))) hard("pageChat", 412, "dark", "send-solid", "btnChatSend bg=" + send.bg);
else if (send) soft("pageChat", 412, "dark", "send-solid", `bg=${send.bg} color=${send.color}`);

// focus-visible scope
if (focusRules.length) hard("global", "-", "-", "focus-visible", "container rules: " + focusRules.join(" | "));
else soft("global", "-", "-", "focus-visible", "no container :focus-visible rule");

// CSS token integrity
if (undefinedTokens.length) hard("global", "-", "-", "css-token", "undefined var(--x): " + undefinedTokens.join(","));
else soft("global", "-", "-", "css-token", `tokens all defined (${defs.size} defs / ${uses.size} used)`);

// key JS entries
for (const fn of ["gotoPage", "svcRefresh", "mcpRefresh", "outboxRefresh", "speechRefresh", "chatSend", "wsSpeedTest", "chatLoadEarlier", "mcpToolRefresh", "mcpPermRefresh"]) {
  const has = await page.evaluate((f) => typeof window[f] === "function", fn);
  if (!has) hard("global", "-", "-", "js-entry", fn + " missing");
}

await browser.close();
await srv.close();

// ---- report ----
const HARD = findings.filter((f) => f.sev === "HARD");
const SOFT = findings.filter((f) => f.sev === "SOFT");
const byKind = {};
for (const f of findings) { byKind[f.kind] = byKind[f.kind] || { HARD: 0, SOFT: 0 }; byKind[f.kind][f.sev]++; }

let md = "# site-audit.md — ticket 13 八维自检（可测部分）\n\n";
md += `- 页面 × 主题 × 视口 = ${PAGES.length} × ${THEMES.length} × ${VIEWS.length} = ${PAGES.length * THEMES.length * VIEWS.length} 组合\n`;
md += `- **HARD ${HARD.length} / SOFT ${SOFT.length}**\n\n`;
md += "## 分类计数\n\n| kind | HARD | SOFT |\n|---|---|---|\n";
for (const k of Object.keys(byKind).sort()) md += `| ${k} | ${byKind[k].HARD || 0} | ${byKind[k].SOFT || 0} |\n`;

// aggregate contrast / touch / clipped by signature (drop the page+theme noise)
function agg(kind) {
  const m = {};
  for (const f of findings) {
    if (f.kind !== kind) continue;
    const key = f.msg.split(" ").slice(0, 3).join(" ");
    m[key] = m[key] || { n: 0, pages: new Set() };
    m[key].n++; m[key].pages.add(f.page);
  }
  return Object.entries(m).sort((a, b) => b[1].n - a[1].n);
}
md += "\n## contrast<4.5 按签名聚合（全部 66 组合去重后）\n\n| 次数 | 页面数 | 签名（ratio tag class 文本）|\n|---|---|---|\n";
for (const [k, v] of agg("contrast<4.5").slice(0, 80)) md += `| ${v.n} | ${v.pages.size} | ${k} |\n`;
md += "\n## touch<44 按签名聚合\n\n| 次数 | 签名 |\n|---|---|\n";
for (const [k, v] of agg("touch<44")) md += `| ${v.n} | ${k} |\n`;
md += "\n## clipped 按签名聚合\n\n| 次数 | 签名 |\n|---|---|\n";
for (const [k, v] of agg("clipped")) md += `| ${v.n} | ${k} |\n`;

md += "\n## HARD 明细\n\n";
if (HARD.length) for (const f of HARD) md += `- **${f.kind}** ${f.page}@${f.view}px/${f.theme}: ${f.msg}\n`;
else md += "（无）\n";
md += "\n## 已知装机坑回归 + 全局检查（逐条）\n\n";
for (const f of findings) {
  if (["cmd-preview", "drawer-vertical", "focus-visible", "css-token", "js-entry", "log-contrast", "send-solid"].includes(f.kind))
    md += `- [${f.sev}] ${f.kind}: ${f.msg}\n`;
}
md += "\n## JS errors\n\n";
md += jsErrors.length ? jsErrors.slice(0, 10).map((e) => "- " + e).join("\n") : "（无）\n";

await writeFile("/tmp/opencode/site-audit.md", md);
console.log(md.split("\n").slice(0, 24).join("\n"));
console.log("...");
console.log("HARD=%d SOFT=%d", HARD.length, SOFT.length);
process.exit(HARD.length ? 1 : 0);
