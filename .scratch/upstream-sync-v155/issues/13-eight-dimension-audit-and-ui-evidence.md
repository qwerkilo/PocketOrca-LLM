# 13: 全站八维自检、层级降级检查与 UI 证据归档

**What to build:** 对重建后的全部 11 页做统一验收：双主题、手机/宽屏、360px 与宽屏断点、触控与无障碍、CSS token、i18n 相对基线、已知装机坑回归，以及去色/6px 模糊/只看色块三种降级层级检查；按八维标准修掉明显可提升处并归档证据。

**Blocked by:** 09（玻璃终端 Chat 页）、10（玻璃终端 Settings / Search / CLI 页）、11（玻璃终端 RAG / Speech / ASR / MCP 页）、12（玻璃终端 Outbox / Services 页与跨页一致性）

**Status:** done

- [x] 全部 11 页（Server、Chat、Settings、Search、CLI、RAG、Speech、ASR、MCP、Outbox、Services）在浅/深主题、手机（含 360px）与宽屏（≥900px）下走查：无溢出/截断/重叠/不可点击控件，触控目标 ≥44px，`:focus-visible` 仅交互元素，`prefers-reduced-motion` 信息等价，文本对比度达标，双主题颜色语义正确。
- [x] 全部 CSS token 有定义、关键 JS 入口存在、无未定义入口；`node tools/i18n-audit.js` 相对 v1.5.5 基线无新增缺失键（基线既有缺键不扩 scope）；命令预览只显示真实 `[cmd]`、抽屉纵向、`#log` 纯文本高对比度、发送键实心可读、页面容器无整页焦点描边等已知装机坑回归通过。
- [x] 对每页做去色、6px 模糊、只看色块三种层级降级检查并归档证据；按排版/留白/视觉层级/色彩/动效/微交互/响应式/原创性八维自检，修掉明显可提升处后复验。
- [x] 归档最终截图索引、层级证据与已知剩余差距（若受系统字体/离线 WebView 等约束），记录在验收文档中。

**Done (2026-12-17, vc232):** 新缝 `tools/site-audit.mjs`（66 组合可测审计）0 HARD / 0 违规。修掉第三档文本对比度（`--faint` 暗 `#7e8798` / 浅 `#5f6976`、`--dim` 浅 `#4a5464`、`--primary`/`--ok` 浅 `#0a8452`）、`#btnCopy` 与 `#btnWsAddrCopy` 触控 <44px、MCP 权限状态内联色改主题 token。142 张层级证据重拍归档。验收文档 `.scratch/upstream-sync-v155/acceptance-t13-eight-dimension.md`。
