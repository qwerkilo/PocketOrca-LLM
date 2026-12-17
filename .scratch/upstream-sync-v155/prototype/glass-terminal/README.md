# 玻璃终端原型（ticket 07 · 选型评审）

ticket 07 的可点击原型。选型确认前**不改动** `app/src/main/assets/` 的 11 个正式页面。

## 打开方式

单文件、零外部依赖（无网络字体、无第三方库）：

```bash
# 方式一：直接打开
xdg-open .scratch/upstream-sync-v155/prototype/glass-terminal/index.html

# 方式二：本地静态服务
cd .scratch/upstream-sync-v155/prototype/glass-terminal && python3 -m http.server 8090
# 浏览器开 http://localhost:8090
```

顶栏切换：**变体 A/B/C** · 页（Server/Chat/RAG）· 状态（待机/运行/错误）· 主题（深/浅）· 宽（360 / ≥900）。
截图产出：`node tools/proto-shots.mjs`（24 张，存 `shots/`，另有 `montage` 拼版 `sheet-*.png`）。

## 三个变体

| | A 仪表舱 | B 玻璃卡片 | C 终端主导 |
|---|---|---|---|
| 概念 | 设备仪表舱，遥测即主角 | 玻璃卡片，留白呼吸 | 终端窗口，等宽主导 |
| 遥测 | 独立 HUD，4 格 mono 数字 30px | 卡片内联 stats 22px | `key: value` mono 行 |
| 圆角/密度 | 12px，紧 | 18px，宽 | 8px，极简 |
| 地平线 | 渐变色带 + 状态点 | 细线 + 点 | 终端状态栏（底部一行） |
| 主色 | 蓝 `#2f6df0` | 亮蓝 `#5b8cff` | 终端绿 `#6ee7a0` |
| 命令预览 | 绿色边框控制台 | 灰色面板 | 终端最后一行输出 |
| 骨架 | 无边框 + 底部药丸 | 左栏 + 居中 760 | 左栏 + 居中 780 |

## ADR-0007 符合项

6 档字号（display 36/32/24 · title 20 · body 15 · meta 13 · micro 10.5 · mono-data 30）、4px 基准间距、
400/600 两档字重、红只用于停止/错误、渐变只给唯一主 CTA（绿色单色渐变，非 hue 渐变）、
状态色只在状态点/状态胶囊/地平线三处、触控 ≥44px、`prefers-reduced-motion` 关运动。
命令预览只显示真实 `[cmd]` 行（不伪造 argv）。

## unslop 优化（2026-12-17，heydamir/unslop 全局技能）

**方向**：product=手机 NPU 推理服务器控制台；character=`exact, instrument-like, calm`；
world=仪器与夜班 → 墨灰中性 + 单一绿色 accent；moment=遥测数字（tabular-mono）+ 命令控制台；
signature=活的运行状态点。

**审计清理**：① 紫→蓝 hue 渐变 CTA → 绿色单色渐变（`#3fd39b→#22b478`）；② 状态点光晕 → 3px 环；
③ 大写字距标签（card-title/who/horizon/refs 头）→ 句首大写、无字距；④ 地平线渐变彩带删除；
⑤ 五档灰阶 → 三档文本角色（primary/secondary/muted）+ 墨灰中性 ramp；⑥ `✓/✗` 字形 → `OK/FAIL` 文本；
⑦ 强调字重统一 600（ADR-0007）。

**检查清单全过**：无大写追踪、无渐变文字、CTA 单 hue 渐变、无光晕 bloom、无斜体、小字无负字距、
tabular-nums 三处、无 emoji、字重 ≤600、嵌套圆角、四档半径（8/10/14/18）。

## 选型结论

**选定：变体 B 玻璃卡片**（用户 2026-12-17 选「b」）。后续全站实现（ticket 08–12）以此为视觉基准：
墨灰中性 ramp + 单绿 accent + 三档文本角色 + 18px 大圆角 + 内联 stats + 左栏/居中 760。
证据：`shots/sheet-b.png` 及 `shots/vb-*.png`。
