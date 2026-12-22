# UI 去 AI 味优化设计（unslop · vc277）

grill 定稿（2026-12-22，session `intelligentrascal-skills-3804ba1e/20261222-132821-3705`，7 轮）。方向与细节均由 grill 收敛，本文件是落地规格。

**结论一句话**：不做全面重建，做「图标语义化 + 用户可选强调色 + 状态点签名」三件事，其余保留。

## 现状（客观证据，非印象）

`site-audit.mjs` 在 v1.5.6 合并后的全站（11 页 × 2 主题 × 3 视口 = 66 组合）扫出的 slop 指标：

| 项 | 结果 |
|---|---|
| emoji 当图标 | 8 处（Chat 5 + 搜索页 phint 2 + Chat 按钮 1） |
| 紫蓝/渐变/毛玻璃 slop 三件套 | **全无**（`backdrop-filter` 0、`blur(` 仅 log 模糊层、`radial-gradient` 0） |
| 图标尺寸混用 | 卡片 16 / nav 20 / btnWs 18 |
| 「数字落位」签名动效 | **缺失**（`#gt-keyframes` 只注入了 `statePulse`） |
| 全站 token 未定义 / 对比度 <4.5 | 0 |

Chat 页与 Server 页已经干净；slop 只落在 Chat 页 5 个 emoji 按钮 + 搜索页 2 处 phint emoji。

## grill 决策（q1–q7）

| # | 问题 | 结论 |
|---|---|---|
| q1 | 改多少 | **B** Polish（不做全站重建） |
| q2 | 方向选哪几条线 | **C** 调整 Signature（配合 q7） |
| q3 | emoji 图标怎么换 | **A** 全换 8 处 + 统一 18px / 1.5 stroke |
| q4 | accent 色 | **用户可选，不固定**（原「蓝」候选被否） |
| q5 | 落地范围 | **A** 完整闭环（site-audit → qa-gate → fork-build → fork-verify → 装机验收） |
| q6 | 新统计块数据口径 | **A** 只呈现真实数据，不做 mock → **q1-B 的新统计块取消**，Server 页状态格保持现状（即「时刻」） |
| q7 | Signature 调成什么 | **A** 状态点随用户所选 accent |

q6 是 q1-B 的否：Server 页新推理统计块依赖温度/功耗等遥测，而记忆 #536 记录本 app **无 NPU/SoC 遥测数据源**（玻璃终端原型里的 2.21GHz / 56°C / 43% / 1.9GB 全是 mock）。mock 数字冒充真实数据是 slop 最硬的形态，故取消。

## 落地规格

### 1. 图标语义化（q3-A）

8 处 emoji → `.ic` 线性 SVG（Feather 路径，`fill:none` + `stroke:currentColor`，与现有 34 处 `.ic` 同机制，零新增依赖）：

| 按钮 | 原 emoji | 新图标（Feather 语义） |
|---|---|---|
| `#btnChatAttach` | 📎 | paperclip |
| `#btnNewChat` | ➕ | plus（stroke 1.5，视觉加重） |
| `#btnKb` | 📚 | book-open |
| `#btnVoiceAsr` | 🎤 | mic |
| `#btnVoiceTts` | 🔊 | volume-2 |
| `#btnChatTools` | 🛠 | cpu |
| `#chatToBottom` | ↓ | arrow-down |
| 搜索页 `.phint`（2 处） | 🔍 | 去掉（纯文本），语义由 phint 文案承担 |

图标尺寸统一 **18px**（与 `#btnWs` 现值一致，`font-size:17px` 的 emoji 位也归位），stroke **1.5**。
**不动**卡片标题 16px 与导航栏 20px——那是上下文各自的刻意尺寸，不是 slop（unslop 原则：只改审计找到的）。

### 2. 用户可选强调色（q4）

Settings「系统设置」→ 主题行下方新增「主题色」行，5 个 44px 色板按钮，`localStorage.npullmAccent` 持久化。
选中态通过 `body.accent-<name>` 覆盖 6 个 token：`--primary` / `--primary-hi` / `--ok` / `--cta` / `--cta-ink` / `--ring`。

| 色板 | 深色 `--primary` / `--cta-ink` | 浅色 `--primary` | CTA 墨字 |
|---|---|---|---|
| 翡翠（默认） | `#34d399` | `#0a8452` | 深墨（现状） |
| 蓝 | `#60a5fa` | `#2563eb` | 白墨 |
| 青 | `#22d3ee` | `#0e7490` | 深墨 |
| 琥珀 | `#fbbf24` | `#b45309` | 深墨 |
| 玫红 | `#fb7185` | `#e11d48` | 白墨 |

规则：**浅色主题一律取同色相的深值**，保证 `--primary` 作为正文/链接文字时对比度 ≥4.5；CTA 墨字按亮度选深/白（CTA 渐变本身是 ADR-0007 允许的「唯一渐变」，单色相、不做 hue gradient）。
因为 `.seg button.active` / `.chip.on` / `#btnWs.on` / `#btnKb.on` 全部走 `var(--cta)` + `var(--cta-ink)`，换色即全站生效，无需逐处改。
`#log` 的墨色同步改用 `var(--primary)`（浅色主题原硬编码 `#0b8a57` 改为跟随 accent）。

### 3. Signature：状态点随 accent（q2-C + q7-A）

`#stateDot` 的 running 态走 `var(--ok)`，而 `--ok` 进入 accent 预设 → 运行中状态点与 glow 跟随用户所选强调色。选中态（accent elements）与状态点同色，整套「状态/选中」语义在视觉上是同一 accent，自洽。
不新增 mock 数字落位（q6-A）。

## 硬约束（沿用 ADR-0007）

- 不引入网络字体 / 第三方库 / WebGL / Canvas；改动限于 `index.html` 的 CSS 与白名单小改 + `app.js` 可读追加段。
- 保留全部既有 id/class（校验清单与 4 条 Playwright 行为测试锁定）；新增 id/class 仅 `#accentSeg` + `.swatch`。
- 自 360px 起可用；深浅双主题同时达标；触控 ≥44px；每个 `var(--x)` 必须在 `<style>` 有定义。
- 新增 i18n 键同时写入 `app.js` 第 1 行 I18N 字典（zh-TW/en——`i18n-audit` 静态扫描只认第 1 行）与可读追加段 `addKeys()`（运行时合并，记忆 #614）。

## 验收（q5-A 完整闭环）

1. `tools/site-audit.mjs` → HARD=0（含 emoji 图标清零、对比度、token 定义）
2. `tools/i18n-audit.js` → 新增键全部有 zh-TW/en 条目
3. `scripts/qa-gate.sh` → 10/10
4. `scripts/fork-build.sh` → `scripts/fork-verify.sh` → 装机验收（深浅 × 手机/宽屏截图 + 5 个 accent 各验一遍）

## 取舍（不做的，理由）

- **全站玻璃终端重建**：q1-B。UI 是 WebView 薄层，重建不动推理瓶颈；且 v1.5.6 刚完成上游同步，重建会大幅抬高下次同步成本。
- **Server 页推理统计块**：q6-A。无真实遥测源（#536），mock 数字冒充实时数据是最硬的 slop。
- **mono 块状光标 / keycap signature**：q7-A 选了状态点方案，另两者不采用。