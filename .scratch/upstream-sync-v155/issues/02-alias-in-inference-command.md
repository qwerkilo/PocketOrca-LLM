# 02: 推理启动命令注入 `--alias`

**What to build:** 普通引擎（CPU/GPU/NPU/MTP 等使用通用启动命令构建器的路径）启动 llama-server 时，命令自动带上 `--alias <模型文件名>`，让接口里的模型名稳定可辨认；不破坏既有启动参数覆盖、额外参数清洗与固定尾部顺序，并通过 Java 宿主逻辑测试钉住。

**Blocked by:** 01（自包含混合整包构建、自有签名与产物校验门）

**Status:** resolved

- [x] 普通引擎启动命令包含 `--alias` 且其值为模型文件名（basename），不是完整路径或带目录的路径。
- [x] 命令中 `--alias` 恰好出现一次：若 profile 参数或用户额外参数已提供 `--alias`，不再重复追加或覆盖；既有上下文/推理/线程/ubatch/KV/省电/额外参数规则与 `--host`/`--port` 固定尾部顺序保持。
- [x] 有效的主源 Java 逻辑测试扩展 `--alias` 断言（模型文件名派生、profile 已带 alias、extraArgs 已带 alias、与覆盖项及 host/port 顺序），在构建提供的 JVM 类路径下运行通过；不依赖已落后的 test-tree 旧副本。
- [x] 现有 `buildCommand` 相关测试全部通过不回归；不改变 MoE 自有命令构建路径（若确认需要覆盖则另记并测试）。
- [x] 真机验证服务启动后模型别名生效放在 05 首次装机验收中确认。

## Answer

**实现（`app/src/main/java/com/dawoer/npullm/LlamaServerManager.java`，vc224）**
在最深重载的 `buildCommand` 末尾、`--host/--port` 之前注入：
- 值 = 模型路径 basename（同时剥 `/` 与 `\` 目录前缀）；
- 若 profile 参数或 `extraArgs` 已含 `--alias`，**不追加、不覆盖**，只保证恰好一次；
- 位置固定在 `--host` 之前，`--host`/`--port` 的固定尾部顺序不变；
- `extraArgs` 里自带的 `--host/--port` 仍被丢弃（尾部固定参数优先），因此「用户显式 alias +
  自定义端口」场景下端口仍为 Java 侧状态机的那个。

**测试（`LlamaLogicTest.testVc224()`，已挂进 `main()`）**
5 组断言：A 正常命令 `--alias` 恰好一次且值为 basename、位于 `--host` 前、端口仍在末位、
`--host` 位置不变（`len-4`）；B profile 已带 `--alias my-model` 不重复且值保留；
C `extraArgs` 带 `--alias extra-name` 不重复且值保留、其 `--host/--port` 被丢弃；
D 反斜杠路径派生 basename；E 裸文件名保持原样。
同时修正 4 处因尾部追加 2 个 token 而位移的「相对末尾位置」断言（`--device` 15→17、
`--threads` 13→15、`--jinja` 5→7）。`--host`/端口类断言无需改。

**新建 JVM 逻辑门禁（ticket 02 起，构建内置）**
- `tools/logic/LogicGate.java`：跑 25 个**不依赖作者机器文件**的纯逻辑测试 + `testVc224`。
  上游其余 80+ 个测试读 `patch-vc*.py`、`app.js.pristine`、根目录 `build.sh`/`build-verify.sh`、
  `vendor-libs/*.so`——本仓库不发布这些，故不纳入门禁（文件头有说明）。
- `scripts/fork-build.sh` 新增 `== logic test (PC JVM) ==`：`javac` 到独立 `logic-classes`
  （不 strip、不进 dex），`java -cp logic-classes:test-libs/org-json.jar:android.jar` 运行，
  **test-libs/org-json.jar 必须排在 android.jar 之前**，否则真实 `JSONObject` 被 SDK stub 抢走而抛
  `RuntimeException: Stub!`。任一失败即 `FORK_BUILD_FAIL`。
- **测试代码不再进 APK**：`LlamaLogicTest.java` 从 dex 源列表剔除（`fork-verify.sh` 新增
  「dex 不得出现 LlamaLogicTest」检查，正反两向）。
- 结果：`LOGIC_GATE_RESULT: 260 passed, 0 failed`。

**版本与产物**
- `fork-build.sh` 顶部 `VC=223 → 224`；`fork-verify.sh` 与 `test-fork-gate.sh` 改为从
  `fork-build.sh` 的 `VC=`/`VN=` 单一来源取值（此前各自硬编码，改版本会静默失同步，已消除）。
- 产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc224.apk`，128,853,356 bytes，
  sha256 `221c315f52d1f2cf43b79d59d138f7fc34ec1697b5100b99236aa3d4d9cbd6bf`（连续两次构建一致）。
- `fork-verify.sh` VERIFY_OK、`test-fork-gate.sh` GATE_TEST_OK。

**不回归的依据**
`--alias` 不影响 App 的模型路由：`app.js` 请求体里的 `model` 为空串、`MainActivity` 只把模型
**路径**存进 prefs 供启动命令用；别名只改变 `/v1/models` 对外报的名字，App 不按其匹配。
MoE（bmoe）走 `BmoeSession.buildCommand` 自有 argv 构建路径，未改动。

**真机验证**：模型别名在 `/v1/models` / 日志中呈现，放入 ticket 05 首次装机验收。

- [ ] 普通引擎启动命令包含 `--alias` 且其值为模型文件名（basename），不是完整路径或带目录的路径。
- [ ] 命令中 `--alias` 恰好出现一次：若 profile 参数或用户额外参数已提供 `--alias`，不再重复追加或覆盖；既有上下文/推理/线程/ubatch/KV/省电/额外参数规则与 `--host`/`--port` 固定尾部顺序保持。
- [ ] 有效的主源 Java 逻辑测试扩展 `--alias` 断言（模型文件名派生、profile 已带 alias、extraArgs 已带 alias、与覆盖项及 host/port 顺序），在构建提供的 JVM 类路径下运行通过；不依赖已落后的 test-tree 旧副本。
- [ ] 现有 `buildCommand` 相关测试全部通过不回归；不改变 MoE 自有命令构建路径（若确认需要覆盖则另记并测试）。
- [ ] 真机验证服务启动后模型别名生效放在 05 首次装机验收中确认。
