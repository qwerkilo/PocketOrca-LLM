# 14: UI 版出包、第二次装机验收与文档收尾

**What to build:** 把完整玻璃终端 UI 重建打进第二个自签 APK，用同一证书覆盖安装到手机并做最终真机验收，同时同步仓库文档与本任务状态，让下次上游同步可以直接续上。

**Blocked by:** 13（全站八维自检、层级降级检查与 UI 证据归档）

**Status:** done（2026-12-17 用户真机目视通过）

- [x] 用自包含构建脚本产出包含全部 UI 重建与行为修复的自签 APK，产物校验门全部通过；在已装行为修复版的同证书设备上覆盖安装成功（无需卸载）；记录最终产物路径、sha256、大小与签名。
  - 2026-12-17：`vc232.apk`（sha256 `583bbb18…`，128,861,548 字节，自签 ADR-0005）已装机 versionCode 232 / uid 10481；`np_apk_verify_dex` verdict=go 0 high；`np_apk_runtime_report` crashDetected=false。记录见 `.scratch/upstream-sync-v155/acceptance-vc232-install.md`。
- [x] 真机验收 11 个页面在浅/深主题下的主要状态与响应式布局（宽屏若真机不可用则记录替代验证方式）；服务启停/遥测/数字落位/命令预览/地平线、Chat、联网搜索与参考文献复制、RAG、语音、MCP、Outbox/Services 功能冒烟通过。
  - 2026-12-17 用户目视：**界面全部正常，通过**（11 页浅/深、响应式、触控均无错位/裁切/点不到/发糊）。设备 appShell-only：logcat uid 隔离、截图/UI/DropBox 需 Root 或 Shizuku → 界面证据由用户目视确认（human handover）。宽屏（≥900px）与层级降级由无头 Chromium 证据覆盖（`tools/site-audit.mjs` 0 HARD / 0 违规 + 142 张层级图）。
- [x] 确认 06 测速结论在最终包中一致：需移除则无按钮/调用路径残留，需保留则行为符合记录；记录验收结果与截图/证据位置。
  - 结论：**保留测速**。`Bridge.wsSpeedTest()` 在 v1.5.5 已异步（`new Thread(Vc148SpeedWorker)` 即返回），vc226 真机往返 11ms、结果异步渲染 `#speedResults`；tickets 08–13 未触碰该路径；`tools/chat-search-test.mjs` 23/23 钉住按钮存在与行为。
- [x] 同步 `CONTEXT.md`、`GLOSSARY.md`、相关 ADR（含实现中新决策）、设计文档、`AGENTS.md` 的实际构建/测试/验收命令与 spec/ticket 状态，关闭本任务前无过期路径或占位命令。
  - CONTEXT.md 推进至 vc232 + ticket 14 进度；`docs/fork-build.md` 装机段补 NP MCP 装机路径（本机无 adb）；`AGENTS.md` 已含 6 条截图缝 + `site-audit.mjs` + gadget 段；产物路径与 sha 均为 vc232，无占位命令。
