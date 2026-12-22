# 强调色由用户选择（accent 预设覆盖 accent tokens）

**Status**: accepted (2026-12-22, grill session `intelligentrascal-skills-3804ba1e/20261222-132821-3705`)

## 背景

ADR-0007 把「玻璃终端」的色彩语义定死：绿是状态/主操作色，红只给停止与错误，渐变只留给唯一主 CTA。这套语义是对的，但「绿」是一个写死的实现选择——ADR-0007 从没声称绿是不可换的。grill q4 否掉了「换固定蓝」的候选，定为「用户可选、不固定」。

## 决定

在 accent tokens（`--primary` / `--primary-hi` / `--ok` / `--cta` / `--cta-ink` / `--ring`）之上加一层**用户可选强调色**：Settings 主题行下方「主题色」行，5 个色板（翡翠/蓝/青/琥珀/玫红），选中态写 `localStorage.npullmAccent`，落到 `body.accent-<name>`。

## 换来的东西

- **不改语义，只改实现色**：`.seg button.active` / `.chip.on` / `#btnWs.on` / `#btnKb.on` 已经全部走 `var(--cta)` + `var(--cta-ink)`，状态点走 `var(--ok)`，`#log` 走 `var(--primary)`——覆盖 6 个 token 即全站生效，无需逐处改。ADR-0007 的色彩语义（红只给停止/错误、渐变只给唯一 CTA、状态色只出现在状态点/胶囊/地平线圆点）一条未破。
- **浅色主题一律取同色相深值**，保证 `--primary` 作正文/链接文字时对比度 ≥4.5（审计 HARD 门）。CTA 墨字按亮度选深/白；CTA 渐变仍是单色相、不做 hue gradient。
- **状态点跟随 accent**（q7-A）：`--ok` 进预设，运行中状态点与选中态同色，整套「状态/选中」语义视觉自洽。

## 不做的

- **Server 页新推理统计块**（q6-A 否）：本 app 无 NPU/SoC 遥测数据源（记忆 #536），温度/功耗/频率全是 mock；mock 数字冒充实时数据是 slop 最硬的形态。Server 页状态格保持现状。
- **全站玻璃终端重建**（q1-B）：UI 是 WebView 薄层，重建不动推理瓶颈；且刚完成 v1.5.6 上游同步，重建抬高下次同步成本。

## 可逆性

硬约束（记忆 #620 / ADR-0007）要求新增 id/class 只能进白名单：本次仅新增 `#accentSeg` 与 `.swatch`，不动任何既有 id/class。i18n 新键同时写入 `app.js` 第 1 行 I18N 字典（zh-TW/en，`i18n-audit` 静态扫描只认第 1 行）与可读追加段 `addKeys()`（运行时合并，记忆 #614）。