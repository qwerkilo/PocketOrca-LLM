# 08: 玻璃终端设计系统、外壳与 Server 页

**What to build:** 把选定的玻璃终端方案落成公共 CSS 变量体系、组件规则与响应式外壳，并端到端重建 Server 页——它是设备仪表舱的主展示面，包含状态、遥测数字落位、真实日志地平线与只来自日志 `[cmd]` 的命令预览。

**Blocked by:** 07（玻璃终端原型评审与选型）

**Status:** resolved

**数据来源决策（2026-12-17）：** 用户选「A」——Server 页仪表只用真实 mono-data、不放假数字（无 NPU/SoC 遥测源，见记忆 #536）。

## 交付物

- 设计系统覆盖层：`app/src/main/assets/index.html` 的玻璃终端 CSS 追加层（`/* ---------- glass terminal design system ... */` 起）
  - token：墨灰中性 ramp（`--bg/--surface/--surface2/--border/--line`）+ 单绿 accent（`--primary/--primary-hi/--cta/--cta-ink`）+ 三档文本角色（`--text-hi/--dim/--faint`）
  - 6 档字号（`--fs-d:20/t:15/b:14/m:12/u:10.5/mono:20`，400/600 字重）+ 4px 基准间距（`--sp-8…48`）
  - 四档圆角（`--r-card:18/--r-btn:12/--r-pill:999`）；红只用于停止/错误（`--err`）；渐变只给唯一主 CTA
  - 浅/深双主题（`body.light` 单独设计，非 token 反转）；`prefers-reduced-motion`；`:focus-visible` 仅交互元素
- 响应式外壳：`#navrail` 左栏图标导航（≥900px，`Server/Chat/设置` 图标），内容最大宽 760 居中；窄屏底栏药丸保留；`#header` 顶栏（状态胶囊 + 主题切换）重排
- Server 页端到端重建：`.ptitle` display 标题「服务」+「推理引擎」副题（不随状态改名）、状态胶囊、遥测内联 stats（模型/量化、上下文、KV、端口、内存）、命令预览只显示日志真实 `[cmd]` 行（无则整块隐藏）、地平线显示日志最后一行 +「日志 ›」入口、唯一主 CTA 渐变、`#btnStop` 红色停止
- 数字落位动效：`inst.js` 注入 `refreshInstrument()`/`countUp()`（约 600ms，仅真实状态变化触发；状态点脉冲三次后常亮；reduced-motion 直接到位）
- 截图脚本：`tools/server-shot.mjs`（Playwright 无头 Chromium，手机/宽屏 × 深/浅 + 去色/6px 模糊/色块层级证据）
- 证据：`.scratch/upstream-sync-v155/evidence/t08-server/`（17 张，含 360px）

## 验收

- 行为测试缝不回归：`node tools/chat-refs-test.mjs` 26/0、`node tools/chat-search-test.mjs` 19/0
- i18n 审计：新增「命令预览/推理引擎/日志」等键全部进 zh-TW/en 字典，无新增缺键
- 构建：`scripts/fork-build.sh` → vc227，sha `bab2380…`（连跑两次一致），`LOGIC_GATE_RESULT 263 passed, 0 failed`，`fork-verify.sh` VERIFY_OK、`test-fork-gate.sh` GATE_TEST_OK
- 视觉：手机/宽屏 × 深/浅截图 + 去色/6px 模糊/色块层级证据通过；360px 可用；`#log` 纯文本高对比；抽屉纵向排布保留

## 说明

- 保留全部已有 id/class/data-i18n 与上游功能；未引入网络字体、第三方库、WebGL、Canvas；所有 `var(--x)` 均在样式中定义（含 `--dot` 兜底）。
- 无 NPU/SoC 遥测源（记忆 #536）：遥测格全部为真实 mono-data（模型/量化、上下文、KV、端口、内存、聊天记忆数），不放假数字、不留空格位。
- 修了一个 ticket 06 引入的回归：`fork-build.sh` 的 `FORK_GADGET` 引用在非 gadget 路径下触 `set -u` 未绑定变量；改为 `${FORK_GADGET:-}` 后非 gadget 构建恢复。
