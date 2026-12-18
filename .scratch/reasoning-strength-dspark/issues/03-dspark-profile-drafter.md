# 03: DSpark 档 + drafter 文件管理

**What to build:** 应用支持 DSpark 投机解码（DeepSeek-V4 的半自回归并行草稿模型 + 置信度校验）。从用户视角：为 DeepSeek-V4-Flash-0731/Pro 模型选「dspark」档并指向一个 drafter GGUF 文件，启动后引擎日志 `[cmd]` 行带 `--spec-type draft-dspark --spec-draft-model <drafter路径>`（+ 可配置 `--spec-draft-p-min`，默认关闭）——投机解码用 DSpark 草稿模型跑。drafter 文件由用户自备（不自动下载），路径持久化，重启后仍在。

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] 新 `dspark` profile 对标现有 `mtp` 投机解码档：`--spec-type draft-dspark --spec-draft-model {DRAFT} --spec-draft-p-min <阈值>`
- [ ] 命令构建器代入 `{DRAFT}`（镜像 `{MODEL}` 代入）；drafter 路径持久化
- [ ] drafter 文件选择 UI 镜像模型文件选择（用户指向 GGUF，不自动下载）
- [ ] 置信度阈值 `--spec-draft-p-min` 默认关闭（0/不设）——fork 对无置信度头的 drafter 在非零阈值下报错；阈值作为用户可配置项
- [ ] LogicGate 锁契约：dspark profile 参数、`{DRAFT}` 代入、阈值默认关、bmoe/其它档不受影响；全绿
- [ ] 构建（VC 递增）+ `fork-verify.sh`（VERIFY_OK）+ `test-fork-gate.sh`（GATE_TEST_OK）+ 复现构建 sha 一致
- [ ] 真机装机成功、无崩溃，引擎日志 `[cmd]` 行核对 `--spec-type draft-dspark --spec-draft-model` 生效
