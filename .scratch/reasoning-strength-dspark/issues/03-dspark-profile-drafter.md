# 03: DSpark 档 + drafter 文件管理

**What to build:** 应用支持 DSpark 投机解码（DeepSeek-V4 的半自回归并行草稿模型 + 置信度校验）。从用户视角：为 DeepSeek-V4-Flash-0731/Pro 模型选「dspark」档并指向一个 drafter GGUF 文件，启动后引擎日志 `[cmd]` 行带 `--spec-type draft-dspark --spec-draft-model <drafter路径>`（+ 可配置 `--spec-draft-p-min`，默认关闭）——投机解码用 DSpark 草稿模型跑。drafter 文件由用户自备（不自动下载），路径持久化，重启后仍在。

**Blocked by:** None (can start immediately)

**Status:** vc244 已装机（versionCode 244），DSpark 运行时验收**延期**（用户暂无 drafter 模型）

- [x] 新 `dspark` profile 对标现有 `mtp` 投机解码档：`--spec-type draft-dspark --spec-draft-model {DRAFT} --spec-draft-p-min <阈值>`
- [x] 命令构建器代入 `{DRAFT}`（镜像 `{MODEL}` 代入）；drafter 路径由桥持久化（`lastDraftModel`）
- [x] drafter 文件选择 UI 镜像模型文件选择（用户指向 GGUF，不自动下载）
- [x] 置信度阈值 `--spec-draft-p-min` 默认关闭（空/0 时整对 flag+值剔除）；阈值作为用户可配置项（`#draftPMin`，持久化 `npullmDraftPMin`）
- [x] LogicGate 锁契约：dspark profile 参数、`{DRAFT}`/`{P_MIN}` 代入、阈值默认关、bmoe/其它档不受影响；全绿（`testVc244Dspark` 16 断言，双接线）
- [x] 构建（VC 递增）+ `fork-verify.sh`（VERIFY_OK）+ `test-fork-gate.sh`（GATE_TEST_OK）+ 复现构建 sha 一致
- [ ] 真机装机成功、无崩溃，引擎日志 `[cmd]` 行核对 `--spec-type draft-dspark --spec-draft-model` 生效
## 真机装机验收（vc244，部分完成；DSpark 运行时项延期——用户暂无 drafter GGUF）

产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc244.apk`（sha256 `5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b`，连跑两次一致）。

- [x] 装到真机（vc244，PackageManager 确认 versionCode 244 / cert `de9cee63…` / sha `5aba0136…`）
- [ ] 指向一个 drafter GGUF（如 `v4-dspark-Q8_0.gguf`）→ 名称/大小显示
- [ ] 启动 → 引擎日志 `[cmd]` 行含 `--spec-type draft-dspark --spec-draft-model <drafter>`；不设阈值时**无** `--spec-draft-p-min`
- [ ] 阈值填 `0.7` 再启动 → `[cmd]` 含 `--spec-draft-p-min 0.7`
- [ ] 无崩溃；其它档（htp/mtp）启动命令不含 drafter 相关 flag

> 延期原因：用户暂无 DSpark drafter GGUF（`v4-dspark-Q8_0.gguf` 一类），dspark 档运行时路径（`--spec-draft-model` 代入 + 阈值）需真实 drafter 才能验证；装回后待用户备好 drafter 再测。
