# 10: 玻璃终端 Settings / Search / CLI 页

**What to build:** 把玻璃终端系统落地到 Settings、Search、CLI 三页，并守住旧装机反馈踩过的坑：抽屉纵向排布、CLI 纯文本日志控制台可读、分段控件与分栏响应式正确、宽屏日志就地展开。

**Blocked by:** 08（玻璃终端设计系统、外壳与 Server 页）

**Status:** done

- [x] 三页按玻璃终端系统重建（display 身份锚点、6 档字号、间距档位、控件尺度、浅/深双主题、触控目标 ≥44px），保留全部 id/class/data-i18n 与上游功能。
- [x] 参数/引擎抽屉纵向排布并覆盖行内 `display:flex`，滑杆、胶囊、长选项不挤压不裁切；Settings 与 Search 在 ≥900px 为两栏、窄屏单栏。
- [x] CLI 引擎日志 `#log` 纯文本以高对比度墨色显示在深色台面，清屏/导出等按钮清晰可读；命令预览只显示真实 `[cmd]` 行；宽屏点「日志 ›」就地展开右侧日志面板，手机端跳转 CLI 页日志区。
- [x] Search 页引擎列表与说明对齐、分段/语言等控件命中区 ≥44px 且不破坏行高节奏，端口/服务开关/测速（依 06 结论）等既有行为保持；三页浏览器冒烟通过；归档手机/宽屏 × 浅/深截图与降级层级证据。

## 交付记录（2026-12-17）

- 产物：`build/fork/PocketOrca-LLM-v1.5.5-fork-vc229.apk`，sha256 `b27763387f49c7113b3e6ebe2b392a31d039be46589af7b850f02850bcd8b379`（连跑两次一致）。
- 逻辑门 263/0；`fork-verify.sh` VERIFY_OK；`test-fork-gate.sh` GATE_TEST_OK。
- 行为测试：chat-refs 28/28、chat-search 23/23 全绿；i18n 审计 34 基线缺键、0 新增。
- 新缝 `tools/trio-shot.mjs`；证据 `.scratch/upstream-sync-v155/evidence/t10-settings-search-cli/`（44 张：11 基线 + 去色/6px 模糊/色块）。
- 要点：三页 `ptitle` 身份锚点；`#paramsCli`/`#engDrawer` 显式纵向（app.js 用 `style.display="flex"` 开抽屉，默认 flex-direction 是 row）；Settings/Search ≥900 两栏 grid（`.active` 限定，否则压过 `.page:not(.active)` 隐藏规则）；`#logwrap` 深浅两主题都 `#0a0d12` + 墨色 `#d9e3de`（覆盖上游 `body.light #logwrap #f7f9fb`）；宽屏 `#logPanel` 右栏 360 sticky 就地展开、手机端跳 CLI。
