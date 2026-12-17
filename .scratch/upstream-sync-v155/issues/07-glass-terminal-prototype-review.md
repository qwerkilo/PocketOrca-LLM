# 07: 玻璃终端原型评审与选型

**What to build:** 在正式重建 11 页前，做出可点击的玻璃终端 HTML 原型，覆盖代表页面与典型状态、浅/深主题、手机与宽屏，交用户选型确认并归档结论与证据，作为后续全站实现依据。

**Blocked by:** 06（测速按钮按真机结论收口）

**Status:** resolved

## 交付物

- 可点击原型（单文件、零外部依赖）：`.scratch/upstream-sync-v155/prototype/glass-terminal/index.html`
  - 顶栏切换：变体 A/B/C · 页 Server/Chat/RAG · 状态 待机/运行/错误 · 主题 深/浅 · 宽 360/≥900
  - 本机服务：`python3 -m http.server 8090`（该目录下）→ http://localhost:8090
- 截图证据：`prototype/glass-terminal/shots/`（24 张）+ 拼版 `sheet-a|b|c.png`（montage）
- 截图脚本：`tools/proto-shots.mjs`（Playwright 无头 Chromium，逐组合截图）
- 说明与方向：`prototype/glass-terminal/README.md`

## 原型遵守 ADR-0007（已核对）

6 档字号（display 36/32/24 · title 20 · body 15 · meta 13 · micro 10.5 · mono-data 30）、4px 基准间距、
400/600 两档字重、红只用于停止/错误、渐变只给唯一主 CTA（绿色单色渐变，非 hue 渐变）、
状态色只在状态点/状态胶囊/地平线三处、触控 ≥44px、`prefers-reduced-motion` 关运动、
命令预览只显示真实 `[cmd]` 行、所有 `var(--x)` 有定义（`--dot` 恒带兜底）。

## unslop 优化（heydamir/unslop 全局技能，2026-12-17）

方向：product=手机 NPU 推理服务器控制台；character=`exact, instrument-like, calm`；
world=仪器与夜班 → 墨灰中性 + 单一绿色 accent；moment=遥测数字（tabular-mono）+ 命令控制台；
signature=活的运行状态点。
清理：紫→蓝 hue 渐变 CTA→绿色单色渐变；状态点光晕→3px 环；大写字距标签→句首无字距；
地平线渐变彩带删除；五档灰阶→三档文本角色；`✓/✗`→`OK/FAIL` 文本；强调字重统一 600。
检查清单全过（无大写追踪/无渐变文字/CTA 单 hue/无光晕/无斜体/小字无负字距/tabular-nums 三处/无 emoji/字重 ≤600/嵌套圆角）。

## 选型结论

**选定：变体 B 玻璃卡片**（用户 2026-12-17 选「b」）。

- 概念：玻璃卡片，留白呼吸，18px 大圆角，遥测内联 stats 20px，左栏 + 居中 760，绿色单色渐变 CTA。
- 后续全站实现（ticket 08–12）以此为视觉基准：墨灰中性 ramp + 单绿 accent + 三档文本角色 + 上述 tokens。
- 证据位置：`prototype/glass-terminal/shots/sheet-b.png` 及 `v?-*-*-*.png`。
