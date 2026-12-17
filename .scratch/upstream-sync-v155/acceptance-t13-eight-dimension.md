# 验收：全站八维自检、层级降级检查与 UI 证据归档（ticket 13）

**Date:** 2026-12-17 · **Build:** vc232（本次改动） · **Scope:** 全部 11 页统一验收

## 结论

✅ **通过。** 11 页 × 2 主题 × 3 视口（360/412/1280）= 66 组合的可测审计 **0 HARD / 0 违规**；对比度、触控、CSS token、i18n、已知装机坑回归全部达标；层级降级（去色/6px 模糊/只看色块）每页归档证据。修掉了两处明显可提升处（第三档文本对比度、两个 <44px 触控按钮），均属八维自检范围。

## 一、可测审计（`tools/site-audit.mjs`）

审计工具：`node tools/site-audit.mjs`（退出码 0 = 通过；输出 `/tmp/opencode/site-audit.md`）。覆盖：

- 布局：横向溢出、文本裁切（排除设计意图的省略号）、交互元素互相遮挡、`pointer-events:none` 的交互元素。
- 触控：所有 `button/input/select/a/.tab/.nbtn/[role=button]` ≥44×44（固定 chrome 排除）。
- 对比度：可见文本 vs 最近不透明背景（跳过 CTA 渐变——墨字印绿按设计）、WCAG 4.5 阈值。
- 全局：CSS token 全定义、`:focus-visible` 不落在页面容器、关键 JS 入口存在、i18n 相对基线无新增。

**结果（66 组合）：HARD 0 / SOFT 0 违规。** 各分类：

| 检查 | 结果 |
|---|---|
| 横向溢出 | 0 |
| 文本裁切（非省略号） | 0 |
| 交互元素重叠 | 0 |
| pointer-events:none | 0 |
| 触控 <44px | 0（修前 2 个：`#btnCopy` 34×30、`#btnWsAddrCopy` 30×26） |
| 对比度 <4.5 | 0（修前 261 处：第三档文本角色 + MCP 权限绿） |
| CSS token 未定义 | 0（35 定义 / 27 使用） |
| `:focus-visible` 页面容器 | 0 |
| JS 入口缺失 | 0 |
| 浏览器 JS 错误 | 0 |

## 二、已知装机坑回归（全部通过）

| 坑 | 结果 |
|---|---|
| 命令预览只显示真实 `[cmd]`（无则隐藏，不合成 argv） | ✅ 注入 `[cmd]` 行 → `#cmdCard` 显示精确行文本 |
| 参数/引擎抽屉纵向（`display:flex` 打开时 `flex-direction:column`） | ✅ `#paramsCli`、`#engDrawer` 均 column |
| `#log` 纯文本深色台面高对比 | ✅ fg `rgb(217,227,222)` on bg `rgb(10,13,18)` ≈ 14:1，深浅两主题均钉深色 |
| 发送键实心可读（不依赖缺失 `--grad` token） | ✅ CTA 渐变 + 深色墨字 |
| 页面容器无整页焦点描边 | ✅ 无容器级 `:focus-visible` 规则 |

## 三、本轮修掉的明显可提升处（八维：色彩 / 微交互）

1. **第三档文本角色对比度不足**（`--faint`/`--muted`，用于页标题副题、仪表标签、提示行、Key/指纹）：
   - 暗色：`#6b7480` → **`#7e8798`**（在 `--surface2` 上 3.75 → **4.57**）。
   - 浅色：`#8d97a6` → **`#5f6976`**（白底 2.96 → **5.53**；`--surface2` 上 4.79）。
   - 为保持三档角色可辨，浅色 `--dim` 同步加深：`#5b6676` → **`#4a5464`**（白底 5.8 → **6.6**），与 `--faint` 拉开一档。
   - 浅色 `--primary`/`--ok` 微调：`#0b8a57` → **`#0a8452`**（白底 4.39 → **4.71**，修「日志 ›」「自动滚动」链接与状态绿）。
   - 影响：全部页面第三档文本与浅色主绿，均只更清晰、不改变语义。
2. **两个 <44px 触控按钮**（微交互）：
   - `#btnCopy`（Server 端点复制）34×30 → **min 44×44**（`display:inline-flex` 居中、`--r-btn` 圆角）。
   - `#btnWsAddrCopy`（Search 端点复制）30×26 → **44×44**，硬编码边框 `#2a3345` → `var(--border)`（随主题）。
3. **MCP 权限状态文本对比度**（浅色下 3.12）：`app.js` 内联硬编码 `#3ba55d`/`#8a8f9a` → **`var(--ok)`/`var(--dim)`**（主题自适应，浅色 4.71 / 6.6，暗色 9.4 / 7.8）。

## 四、层级降级证据（ADR-0007 / 记忆 #507）

每页出基线 + 去色 + 6px 模糊 + 只看色块四种，全部页面×主题×断点归档（`tools/{server,trio,chat,svc,hub-outbox}-shot.mjs`）。**本次为 vc232 全量重拍**，见各页证据目录。

| 页 | 证据目录 | 张数 |
|---|---|---|
| Server | `evidence/t08-server/` | 17 |
| Chat | `evidence/t09-chat/` | 17 |
| Settings/Search/CLI | `evidence/t10-settings-search-cli/` | 44 |
| RAG/Speech/ASR/MCP | `evidence/t11-rag-speech-asr-mcp/` | 40 |
| Services hub/Outbox | `evidence/t12-outbox-services/` | 24 |
| 全站可测审计 | `evidence/t13-audit/`（`site-audit.md`） | — |

## 五、八维自检（排版/留白/层级/色彩/动效/微交互/响应式/原创性）

按记忆 #498（Awwwards/Webby/FWA 获奖级）逐维自检，结论：

- **排版**：6 档尺度（20/15/14/12/10.5/20）、400/600 字重、tabular-mono 遥测；页标题浅色下已修（1.15→15）。`✅`
- **留白**：4px 基准（8/12/16/24/32/48）、18px 卡片/12px 控件圆角、宽屏左栏+760 居中。`✅`
- **视觉层级**：三档文本角色对比度阶梯清晰（暗色 15/7.8/4.6、浅色 16/6.6/5.5）；每页 display 级身份锚点；状态由胶囊/遥测/CTA 承载。`✅`
- **色彩**：墨灰中性 ramp + 单绿 accent；红只用于停止/错误；渐变只给唯一 CTA；状态色只落 dot/pill/horizon + badge/quant/c-health/开关/CTA；状态值文本中性。全部文本 ≥4.5。`✅`
- **动效**：数字落位（逐位计数到真实值 + 状态点脉冲 3 次常亮），仅真实状态变化触发、无无限循环；`prefers-reduced-motion` 信息等价。`✅`
- **微交互**：全部触控 ≥44px；`:focus-visible` 仅交互元素；active/flat 状态；分段控件；开关。`✅`
- **响应式**：360→1280；窄屏底栏药丸、宽屏左栏图标导航 + 就地日志面板；Settings/Search 两栏、RAG/MCP 两列；无溢出/重叠。`✅`
- **原创性**：「玻璃终端」设备仪表舱概念——真实 `[cmd]` 预览、真实引擎日志台面、真实设备数据为主角；不伪造遥测（记忆 #536）；命令预览不合成 argv（记忆 #511）。`✅`

## 六、已知剩余差距（诚实记录）

1. **EN 语言在 ≤360px**：RAG 文档目录、MCP Key 行的值单元格被英文长标签（"Document folder"/"Choose folder"）挤到 ~30px，值文本按设计省略号截断。行仍完全可用（标签与按钮可读可点）；这是省略号的设计意图（内联 `text-overflow:ellipsis`），非缺陷。zh-TW（设备默认）下无此现象。
2. **i18n 34 个既有缺键**：v1.5.5 基线自带，本 fork 未新增（0 新增），按项目规则（记忆 #517）不扩 scope。
3. **系统字体 / 离线 WebView**：按 ADR 硬约束不引网络字体、无第三方库，使用系统字体栈；离线环境下界面完全自足。

## 七、验证链

- `node tools/site-audit.mjs` → exit 0，0 违规
- `node tools/chat-refs-test.mjs` → 28 passed / 0 failed
- `node tools/chat-search-test.mjs` → 23 passed / 0 failed
- `node tools/i18n-audit.js` → 34 基线缺键 / **0 新增**
- `bash scripts/fork-build.sh`（VC=232）→ BUILD_EXIT=0，LOGIC_GATE 263/0
- `bash scripts/fork-verify.sh` → VERIFY_OK
- `bash scripts/test-fork-gate.sh` → GATE_TEST_OK
- 复现构建 → 同一 sha 一致
