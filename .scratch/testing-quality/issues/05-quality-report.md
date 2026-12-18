# 05: 自动质量报告——8 项指标

**What to build:** 让质量指标连续可比。构建后自动产出 Markdown 指标表：逻辑门断言数、JS 行为断言数（4 条缝合计）、site-audit HARD/SOFT、i18n 缺键（基线 34）、APK 确定性 sha、shellcheck（0 error）、校验门/门自测标记、**漏接线数**（依赖 01 的检测门）。可 `git diff` 逐版本对比。

**Blocked by:** 01（漏接线数指标需要漏接线检测门）

**Status:** ready-for-agent

- [x] 指标脚本采集全部 8 项，输出 Markdown 表
- [x] 漏接线数来自 01 的检测脚本（差集分类后「必须接线」集大小）
- [x] 跑一遍产出完整表格，数字与 CONTEXT.md 一致
- [x] 指标脚本挂在聚合门（04）之后作为报告阶段

