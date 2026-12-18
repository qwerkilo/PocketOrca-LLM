# 02: 思考强度 — 服务端启动命令 `--reasoning-effort` 兜底（Java 层）

**What to build:** llama.cpp 路径的启动命令在现有 `--reasoning on|off` 之外追加 `--reasoning-effort <档位>`，作为服务端兜底（请求体漏传或模板默认不同时，服务端仍用所选档位）。从用户视角：选「超高」后启动的引擎日志 `[cmd]` 行带 `--reasoning-effort xhigh`；bmoe 引擎路径永不带 `--reasoning-effort`（它无强度语义，保持二元开关）。

**Blocked by:** 01（需 01 落定的档位值与持久化通道）

**Status:** ready-for-agent

- [ ] llama.cpp 启动命令构建读档位并追加 `--reasoning-effort <档位>`（非关档时）；`--reasoning on|off` 既有行为不回归
- [ ] bmoe 路径（自有 argv 构建）永不带 `--reasoning-effort`
- [ ] LogicGate（`LlamaLogicTest.testVcNNN` + `tools/logic/LogicGate.java` 双接线）锁契约：llama.cpp 命令含 `--reasoning-effort <档位>`、bmoe 命令不含、关档不带 `--reasoning-effort`；全绿
- [ ] 构建（VC 递增）+ `fork-verify.sh`（VERIFY_OK）+ `test-fork-gate.sh`（GATE_TEST_OK）+ 复现构建 sha 一致
- [ ] 真机装机成功、无崩溃，引擎日志 `[cmd]` 行核对 `--reasoning-effort` 生效
