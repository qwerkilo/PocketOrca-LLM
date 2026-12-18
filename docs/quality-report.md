# 质量报告 — 8 项指标

> 本版本：`a9dead8`（分支 `feat/testing-quality`），采集于 2026-12-18 16:26:41 UTC。
> 由 `tools/quality/metrics.sh` 在 qa-gate（ticket 04）之后自动产出；
> 这是**报告不是门**——任何指标不可得记为 `n/a` 并注明原因，绝不判失败。

| 指标 | 当前值 | 说明 |
|---|---|---|
| 逻辑门断言 | 700/0 | LOGIC_GATE_RESULT: 700 passed, 0 failed |
| JS 行为断言 | 116 | chat-refs-test 28/0 + chat-search-test 23/0 + chat-reasoning-test 38/0 + chat-md-test 27/0 = 116 断言（4 缝全绿） |
| site-audit HARD/SOFT | 0/8 | HARD=0 / SOFT=8（66 组合八维审计，exit 0） |
| i18n 缺键 | 33 | 原始缺键数（基线 33=已知缺键，超过即新键引入；exit 1） |
| APK 确定性 sha | 5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b | PocketOrca-LLM-v1.5.5-fork-vc244.apk |
| shellcheck 错误 | 0 | ShellCheck - shell script analysis tool severity=error，scripts/*.sh（exit 0） |
| 校验门 / 门自测 | VERIFY_OK / GATE_TEST_OK | fork-verify=VERIFY_OK；test-fork-gate=GATE_TEST_OK |
| 漏接线数 | 0 | MUST-WIRE 集大小（130/55 main/gate，exit 0） |
