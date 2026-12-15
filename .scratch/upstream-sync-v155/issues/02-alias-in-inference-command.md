# 02: 推理启动命令注入 `--alias`

**What to build:** 普通引擎（CPU/GPU/NPU/MTP 等使用通用启动命令构建器的路径）启动 llama-server 时，命令自动带上 `--alias <模型文件名>`，让接口里的模型名稳定可辨认；不破坏既有启动参数覆盖、额外参数清洗与固定尾部顺序，并通过 Java 宿主逻辑测试钉住。

**Blocked by:** 01（自包含混合整包构建、自有签名与产物校验门）

**Status:** ready-for-agent

- [ ] 普通引擎启动命令包含 `--alias` 且其值为模型文件名（basename），不是完整路径或带目录的路径。
- [ ] 命令中 `--alias` 恰好出现一次：若 profile 参数或用户额外参数已提供 `--alias`，不再重复追加或覆盖；既有上下文/推理/线程/ubatch/KV/省电/额外参数规则与 `--host`/`--port` 固定尾部顺序保持。
- [ ] 有效的主源 Java 逻辑测试扩展 `--alias` 断言（模型文件名派生、profile 已带 alias、extraArgs 已带 alias、与覆盖项及 host/port 顺序），在构建提供的 JVM 类路径下运行通过；不依赖已落后的 test-tree 旧副本。
- [ ] 现有 `buildCommand` 相关测试全部通过不回归；不改变 MoE 自有命令构建路径（若确认需要覆盖则另记并测试）。
- [ ] 真机验证服务启动后模型别名生效放在 05 首次装机验收中确认。
