# 01: 思考强度 6 档 — Chat 分段控件 + 请求体契约（JS/UI 层）

**What to build:** Chat 页的深度思考开关从二元「开/关」升级为 **6 档强度**（关/低/中/高/超高/最高），并让所选档位在**下一条消息**就生效（不重启引擎）。从用户视角：在 Chat 页用 6 段分段控件选强度，选「超高」后下一条消息的请求体就带 `reasoning_effort:"xhigh"` 且 `enable_thinking:true`；选「关」时行为与现在完全一致（无思考、无 `reasoning_effort`）。档位在重启后仍被记住。

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `btnThink` 换成 6 段分段控件（关/低/中/高/超高/最高），触控 ≥44px、无新依赖、360px 起可用、深浅双主题、符合玻璃终端视觉规则
- [ ] 档位值 `off`/`low`/`medium`/`high`/`xhigh`/`max` 映射到请求体：`off` → `enable_thinking:false`（不发送 `reasoning_effort`）；其余 → `enable_thinking:true` + `reasoning_effort:<档位>`
- [ ] 请求体契约即时生效（选档后下一条消息即带新值，不重启引擎）
- [ ] 6 档 label 进 i18n 静态字典（zh-TW/en）+ merge 块，i18n 审计 0 新增缺键
- [ ] 档位持久化到思考状态通道，重启后保留
- [ ] `tools/chat-reasoning-test.mjs` 锁请求体契约（选中「超高」→ `reasoning_effort:"xhigh"`；「关」→ 无 `reasoning_effort`）+ 分段控件交互；全绿
- [ ] `tools/chat-shot.mjs` + `tools/site-audit.mjs` 视觉达标（6 段控件 ≥44px/双主题/360-1280px 无溢出/对比度），0 HARD / 0 违规
- [ ] 构建（VC 递增）+ `fork-verify.sh`（VERIFY_OK）+ `test-fork-gate.sh`（GATE_TEST_OK）+ 复现构建 sha 一致
- [ ] 真机装机（NP MCP 或手动）成功、无崩溃，界面验收通过
