# 04: qa-gate 聚合门 + 逻辑门正反自测

**What to build:** 把「一条命令全绿」变成可交付前提。新建聚合门脚本：串行跑 7 项（逻辑门 / fork-verify / test-fork-gate / 4 条 Playwright 行为缝 / site-audit / i18n-audit / shellcheck），任一非 0 即失败；**独立运行、出包后装机前跑**（不阻塞 fork-build 出包）。另加逻辑门正反自测（镜像 test-fork-gate 模式：临时篡改一处逻辑 → 门必红），证明门不会无理由绿灯。

**Blocked by:** 01（漏接线检测门）、02（openUrl 白名单）、03（安全契约断言）——聚合的是完整后的门

**Status:** ready-for-agent

- [ ] 聚合门脚本串行跑 7 项，任一非 0 → exit 1
- [ ] 聚合门在出包后、装机前独立运行（不接进 fork-build，文档说明流程约定）
- [ ] 逻辑门正反自测：篡改一处逻辑 → 门必红（正）；原样 → 门全绿（反）
- [ ] 完整跑一遍聚合门全绿（含新增 01/02/03 的断言）
- [ ] 文档同步（fork-build 流程、CONTEXT.md、质量报告接入点）

