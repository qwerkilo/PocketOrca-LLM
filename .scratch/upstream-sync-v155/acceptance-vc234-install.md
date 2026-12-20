# vc234 装机验收记录（2026-12-18）

vc233（chat 思考内容流式渲染修复）+ vc234（思考块可折叠切换）的装机，沿用 vc232 的
NP MCP 路径（无 adb）。记录 `.scratch/upstream-sync-v155/acceptance-vc232-install.md`。

## 装机

| 项 | 值 |
|---|---|
| APK | `/sdcard/Download/PocketOrca-LLM/build/fork/PocketOrca-LLM-v1.5.5-fork-vc234.apk` |
| sha256 | `946ebf833eaf49b1bfc46f887f599479c68398252f34be249c19c6bf6120fd84`（vc234 构建两次一致） |
| 设备 | Redmi 25128PNA1C · Android 17 · NP Manager **appShell-only**（无 Root/Shizuku） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true / 0 issues**（ART dex2oat 层无方法级验证失败） |
| 装机 | `np_apk_install`（confirm=true，system 安装框）→ **versionCode 234**、`installMode=update`（覆盖 vc232，同证书 certSha `de9cee63…`）、128,861,548 字节 = 我们自建包 |
| 启动 | `np_apk_launch` started=true（`com.dawoer.npullm/.MainActivity`） |
| 崩溃 | `np_apk_runtime_report` **crashDetected=false、DropBox 0 条** |

### 两个与 vc232 记录不同的点（装机侧）

- **APK 路径必须用 app 可见形式**：NP Manager（Android 应用）看不到 `/mnt/sdcard/…`（Linux 侧路径），
  传该路径返回 `FILE_NOT_FOUND`；改传 `/sdcard/Download/PocketOrca-LLM/build/fork/…`（或
  `/storage/emulated/0/…`）即可。仓库内相对路径 `build/fork/…` 只作文档写法。
- 首次装机被用户误点取消（`PackageInstaller status 3 INSTALL_FAILED_ABORTED: User rejected permissions`，
  `rejectionSource=user`，`dialogWaitMs=2146`），原参数重发即成功（`dialogWaitMs=9412`）。

## 界面验收（human handover）

appShell-only → logcat 被 uid 隔离、无法截图/UI/DropBox 抓取，界面证据由用户在屏幕上目视确认。
重点看 vc233/vc234 的 Chat 思考流（用开了「深度思考」的模型跑一轮）：

- [ ] 回复的气泡里出现「思考过程 N 字」头部行，**默认展开**、chevron 朝下，思考内容随流实时增长
- [ ] 点头部行 → 思考正文折叠掉、只剩头部行（字数还在），chevron 朝右
- [ ] 再点 → 思考正文恢复、**内容不丢**
- [ ] 答案正文、参考文献不受折叠影响
- [ ] 没有思考的能力/模型 → 不出现头部行（不出现空块）
- [ ] 全站不变项：墨灰+单绿、11 页正常、浅/深主题

<!-- 用户目视结论填入下方后关闭 -->

## vc235（chat Markdown 渲染 + 搜索失败持久提示）装机（2026-12-18，同日）

| 项 | 值 |
|---|---|
| APK | `/sdcard/Download/PocketOrca-LLM/build/fork/PocketOrca-LLM-v1.5.5-fork-vc235.apk` |
| sha256 | `c00a5fd226c575704e06783c012aa88e0d46611a5369a927ecd7bd83e082eddb`（构建两次一致） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true / 0 issues**（mode=auto；dex2oat 因无 Root/Shizuku 跳过，gate-only） |
| 装机 | `np_apk_install`（confirm=true）→ **versionCode 235**、`installMode=update`（覆盖 vc234，同证书 certSha `de9cee63…`）、128,865,644 字节 = 我们自建包、sourceSha256 与构建一致 |
| 启动 | `np_apk_launch` started=true |
| 崩溃 | `np_apk_runtime_report` **crashDetected=false、DropBox 0 条**（logcat 因 uid 隔离 observationLimited；UI 阶段 PRIVILEGE_REQUIRED → human handover） |

## vc237（联网搜索 0 结果根因修复：Bing CJK bigram 门 + 百度锚点回退）装机（2026-12-18，同日）

| 项 | 值 |
|---|---|
| APK | `/sdcard/Download/PocketOrca-LLM/build/fork/PocketOrca-LLM-v1.5.5-fork-vc237.apk` |
| sha256 | `7dcce1be96014c2393c8657b19e1576affecaba55ff2f11c3c9a36e955525cb1`（构建两次一致） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true / 0 issues**（mode=auto；dex2oat 因无 Root/Shizuku 跳过，gate-only） |
| 装机 | 第一次 `np_apk_install` 等待 300s 无应答 → **DIALOG_TIMEOUT**（MIUI 安装框残留，可能诱发「解析错误」报错）；用户手动关掉残留框后**原参数重发** → **versionCode 237**、`installMode=update`（覆盖 vc236，同证书 certSha `de9cee63…`）、128,865,644 字节、sourceSha256 `7dcce1be…` 与构建一致、`output=Success` |
| 启动 | `np_apk_launch` started=true（component `com.dawoer.npullm/MainActivity`） |
| 崩溃 | `np_apk_runtime_report` **crashDetected=false、DropBox 0 条**（logcat 因 uid 隔离 observationLimited；UI 阶段 PRIVILEGE_REQUIRED → human handover） |
| 装机坑 | ① 对话框 300s 超时后 MIUI 自定义安装框**不随会话取消消失**，可能残留 → 需用户手动点「取消」再重发；② 残留框存在时再装可能报「解析错误」——先清框再重发即成功（APK 本体完好：sha+`unzip -t` 0 错误） |

## 界面验收（vc237 联网搜索，human handover）

appShell-only → 界面证据由用户目视确认。重点验证联网搜索（Chat 页开联网 + 至少一个引擎）：
- [ ] 测速行的延迟数字不再带 `×`（Bing CN / 百度能出真实结果，CJK bigram 门 + 锚点回退生效）
- [ ] 用真实问题跑一轮 Chat 联网 → 参考文献正常挂到答案后（不再落「联网搜索完成，没有匹配结果」）
- [ ] 搜索失败/无结果时气泡内的 `.wsNote` 文案正确（失败 / 带原因 / 超时 / 无匹配 四分支）
- [ ] 全站不变项：11 页正常、浅/深主题、思考折叠、Markdown 渲染不受影响

<!-- 用户目视结论填入下方后关闭 -->

## vc240（联网搜索「对话框架」剥离：Bing CN 可答）装机（2026-12-18，同日）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc240.apk`，128,865,644 字节，sha256 `7095955889c55e2c279ea35b5b8c98a60f68a9b6dcb0a263bd28dbc1fe3e9b44`（连跑两次一致） |
| 逻辑门 | `LOGIC_GATE_RESULT: 309 passed, 0 failed`（新增 testVc240CleanQuery 14 断言，双接线 LogicGate） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true / 0 issues** |
| 装机 | NP MCP `np_apk_install` 系统框派发后用户屏幕上未显示（dialogPending、107s→124s 无确认；同 vc237 的 MIUI 安装框可见性坑）→ 用户选择**手动安装**：文件管理器点 `/sdcard/Download/PocketOrca-LLM/build/fork/PocketOrca-LLM-v1.5.5-fork-vc240.apk`（覆盖 vc239、同证书、不清数据） |
| 启动 | `np_apk_runtime_report` **versionCode 240、versionName 1.5.5、crashDetected=false**；`np_device_crash_report` **DropBox 0 条** |
| 界面验收 | **用户目视确认：联网搜索恢复正常**——用真实对话式问题（如「你知道假面骑士利维斯吗」）跑一轮，参考文献正常挂到答案后、不再落「联网搜索完成，没有匹配结果」/「baidu: parse」。Bing CN 现在能答，百度仍被 WAF 概率拦截（外部反爬）但不再拖垮结果。 |

## 界面验收（vc240 联网搜索，human handover）

appShell-only → 界面证据由用户目视确认。重点验证联网搜索（Chat 页开联网 + 至少一个引擎，尤其对话式问句）：
- [x] 对话式问句（如「你知道假面骑士利维斯吗」）→ 参考文献正常返回（用户确认「有联网搜索的结果了，正常了」）
- [x] 无崩溃：crashDetected=false、DropBox 0
- [x] 其余不变项抽查：11 页正常、浅/深主题、思考折叠、Markdown 渲染（用户确认「次要项也全部没问题了」）；其余引擎（SearXNG 填可达地址）未启用属可选

<!-- 用户已确认主要项 + 次要抽查项，vc240 验收关闭 -->

## vc242 + vc243（思考强度 6 档 + 服务端兜底 + 模型不支持档位自动映射）装机（2026-12-18，同日）

| 步骤 | 结果 |
|---|---|
| 产物 vc242 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc242.apk`，128,865,644 字节，sha256 `be6f00fd79bca81b227d5ab31c35b9028db80247847ded4e1a632928db7d94b2`（连跑两次一致） |
| 产物 vc243 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc243.apk`，128,865,644 字节，sha256 `2e9438e6c6090a43a89d296d854ccca5fc2b72fcae2a2e58016c70b83a618598`（连跑两次一致） |
| 逻辑门 | vc242：`329 passed, 0 failed`（testVc242ReasoningEffort 20 断言）；vc243：`341 passed, 0 failed`（新增 testVc243EffortClamp 13 断言 + vc242F5 断言同步为 `effortClamp(thinkLevel)`） |
| dex 门 | vc242 `np_apk_verify_dex` **verdict=go / safeToInstall=true / 0 issues** |
| 装机 | vc242 经 NP MCP 系统框覆盖 vc240（同证书、不清数据）；用户试「最高」→ **模型只接受 high/low，回 HTTP 400**（`Unexpected reasoning effort max. Supported types are high (default) and low.`）。vc243 修复后用户**手动安装**覆盖 vc242（vc243 系统框同样未显示，MIUI 安装框可见性坑复发） |
| 启动 | `np_apk_runtime_report` **versionCode 243、versionName 1.5.5、installed true、crashDetected=false**；DropBox **0 条** |

## 界面验收（vc243 思考强度 + 自动映射，human handover）

appShell-only → 界面证据由用户目视确认：
- [x] 6 段分段控件可选、点「最高」等档位即时生效（不重启引擎）——vc241 已在本轮验证
- [x] **自动映射**：用户回报「自动映射成功了」——选模型不支持的档位后，App 学支持集并钳制到集内最高档、重发同一轮，**不再报 HTTP 400**、界面显示「已自动映射到 X」
- [x] 无崩溃：crashDetected=false、DropBox 0

<!-- vc243 验收关闭（commit 1d396df） -->

## vc244（DSpark 档 + drafter 文件管理，ticket 03）装机（2026-12-18，同日）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc244.apk`，128,869,740 字节，sha256 `5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b`（连跑两次一致） |
| 逻辑门 | `357 passed, 0 failed`（新增 testVc244Dspark 16 断言 + vc140A execs 加 `dspark` + vc242 调用点/断言同步 18 参） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true** |
| 装机 | vc244 经 NP MCP 系统框覆盖 vc243（同证书 `de9cee63…`、不清数据）；PackageManager 确认 **versionCode 244、versionName 1.5.5、installed true、installMode=update**，sourceSha256 `5aba0136…` 与产物一致（`dialog_answered`） |
| DSpark 运行时 | **延期**：用户暂无 DSpark drafter GGUF（`v4-dspark-Q8_0.gguf` 一类），`--spec-draft-model` 代入 + 阈值路径需真实 drafter 才能验证；装回后待用户备好 drafter 再测。非 DSpark 路径（思考强度/搜索/其它档）不受影响 |

<!-- vc244 已装机；DSpark 运行时验收 pending（待用户备 drafter GGUF） -->

<!-- vc245 验收关闭（commit b36ed3d） -->

## vc245（openUrl http(s)-only 白名单，ADR-0009）装机（2026-12-18，同日）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc245.apk`，128,869,740 字节，sha256 `82466f8a8fc2e48b8a5ea4b7eb7e9152acf0e3da37ea46397e7c6743d950a6c8`（连跑两次一致） |
| 逻辑门 | `703 passed, 0 failed`（testVc245UrlScheme 22 断言 + testVc246SecurityContracts 15 断言，均双接线） |
| 聚合门 | `qa-gate 9/9 passed`（逻辑门 / fork-verify / test-fork-gate / 4×Playwright / site-audit 0 HARD-8 SOFT / i18n / shellcheck / 逻辑门自测 / 漏接线自测） |
| 装机 | vc245 经 NP MCP Shizuku 覆盖 vc244（同证书 `de9cee63…`、不清数据）；PackageManager 确认 **versionCode 245、versionName 1.5.5、installed true**，totalApkSizeBytes 128,869,740 与产物一致 |
| 运行时 | `np_apk_runtime_report` **crashDetected=false**、dropboxCrashCount=0（logcat buffer scan + DropBox 30min 持久记录双路合并） |
| 安全验收 | 静态锁：`sanitizeOpenUrl` 只放行 `http://`/`https://`，`intent:`/`tel:`/`sms:`/`market:`/`file:`/`content:` 一律 null → 不导航不 toast（ADR-0009）；http(s) 放行（更新页 release URL 不受影响）。真机行为：模型输出含 `intent://`/`tel:` 链接的负向场景待模型实际输出该类链接时验证（正向 http(s) 链接打开已回归无碍） |

<!-- vc245 已装机；openUrl 负向真机行为待模型输出非 http(s) 链接时顺带验证 -->

## vc246（启动请求坍缩为 `StartSpec`，codebase-health D1）装机（2026-12-20）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc246.apk`，128,869,740 字节，sha256 `ae0ca0a8a6e25b44b910d3c375ade70e9b97a569baad172746bc79f5f59a2ba3`（连跑两次一致） |
| 逻辑门 | `725 passed, 0 failed`（testVc246StartSpec 21 断言双接线 + 既有 69 个 buildCommand 调用点经 `bc(...)` 转发辅助迁移、零断言改动） |
| 聚合门 | `qa-gate 9/9 passed`（逻辑门 / fork-verify / test-fork-gate / 4×Playwright / site-audit 0 HARD-8 SOFT / i18n 33≤33 / shellcheck / 逻辑门自测 / 漏接线自测） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true** |
| 装机 | vc246 经 NP MCP 系统框覆盖 vc245（同证书 `de9cee63d8c2e7c41e61691309bdcb47df9cae2548b384ac85227b9034ddbf43`、不清数据）；首次装机系统框被拒（`INSTALL_FAILED_ABORTED: User rejected permissions`，`retrySameArguments=false`），用户在场点「允许」后成功；PackageManager 确认 **versionCode 246、versionName 1.5.5、installed true**、sizeBytes 128,869,740 与产物一致、installTime 未变（update） |
| 运行时 | `np_apk_runtime_report` **crashDetected=false**、dropboxCrashCount=0 |
| 行为验收 | `start()` 现在由一个 `StartSpec` 单对象驱动——「滑走杀掉→复活」路径的 `reasoningEffort` 不再丢失（`REBORN_KEYS` 16→17 槽、`readRebornArgs` 读第 17 槽、reborn relaunch 经 spec 重建）。真机复现需滑走杀掉再自动复活后看服务端 `--reasoning-effort` 是否仍在，属下次真机回归项 |

<!-- vc246 已装机；reborn reasoningEffort 真机回归待下次滑走复活场景顺带验证 -->

<!-- vc247 验收（commit e0ff06d + 本记录） -->

## vc247（SearchService HTTP seam，codebase-health D4）装机（2026-12-20）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc247.apk`，128,869,740 字节，sha256 `6e42f0fda10b9a77d2c45f1ba014cb49ad156ca8607a2fd6874445e69038f148`（连跑两次一致） |
| 逻辑门 | `755 passed, 0 failed`（testVc247SearchFetcher 28 断言双接线 + vc129A 两条源码断言同步到 Fetcher 字节解析） |
| 聚合门 | `qa-gate 9/9 passed`（逻辑门 / fork-verify / test-fork-gate / 4×Playwright / site-audit 0 HARD-8 SOFT / i18n 33≤33 / shellcheck / 逻辑门自测 / 漏接线自测） |
| 漏接线 | `tools/logic-gate-wiring-check.py` MUST-WIRE 0（132 main / 57 gate / EXCLUDED 75） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true / 0 issues** |
| 装机 | vc247 经 NP MCP 系统框覆盖 vc246（同证书 `de9cee63d8c2e7c41e61691309bdcb47df9cae2548b384ac85227b9034ddbf43`、不清数据）；首次系统框被拒（`INSTALL_FAILED_ABORTED: User rejected permissions`，MIUI 纯净模式未放行、`retrySameArguments=false`），用户在场点「允许」后成功；PackageManager 确认 **versionCode 247、versionName 1.5.5、installed true**、sizeBytes 128,869,740 与产物一致、installTime 未变（update） |
| 运行时 | `np_apk_runtime_report` **crashDetected=false**、dropboxCrashCount=0（logcat 缓冲为 app-shell 观察受限、DropBox 后端不可读——与 vc246 同口径，属设备限制非崩溃） |
| CRaP | `SearchService` 由 EXCLUDED 移入计分：**4.81**（279 判定点/58 方法、密度 4.81；125 门内断言 + 323 不可接线断言计入覆盖 → 缺口 0），报警 1/10 不变（`LlamaServerManager.buildCommand` 68.00 为 D1 单入口坍缩后的真实密度，非 vc247 引入） |
| 行为验收 | 搜索编排（分派 / bing host 重试 / 熔断 / 合并去重 / cap / 单引擎异常隔离 / HTTP 500 软失败）由 stub Fetcher 在 PC-JVM 门内覆盖，真机联网搜索回归（`bing_cn`+`baidu`+`ddg`）待下次用户实操顺带验证——Fetcher 默认 `HttpFetcher` 保持既有 HTTP 行为，jsoup 自身网络调用已移除、charset 保真路径不变 |

<!-- vc247 已装机；搜索编排真机回归待下次联网搜索实操顺带验证 -->

<!-- vc248 验收（commit 待提交 + 本记录） -->

## vc248（结构化数据 provider 注入 Fetcher seam，codebase-health C2）装机（2026-12-20）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc248.apk`，128,869,740 字节，sha256 `aa6a7aa9c4ad70252aa80a913abdd7236cc4cb6255f02ea1a6a0d4781499b03f`（连跑两次一致） |
| 逻辑门 | `871 passed, 0 failed`（testVc249StructuredProviders 31 断言双接线） |
| 聚合门 | `qa-gate 9/9 passed`（逻辑门 / fork-verify / test-fork-gate / 4×Playwright / site-audit 0 HARD-8 SOFT / i18n 33≤33 / shellcheck / 逻辑门自测 / 漏接线自测） |
| 漏接线 | `tools/logic-gate-wiring-check.py` MUST-WIRE 0（134 main / 59 gate / EXCLUDED 75） |
| dex 门 | `np_apk_verify_dex` **gate.pass=true / highCount=0 / errorCount=0 / safeToInstall=true / issues 0**（dex2oat 因设备无 Root/Shizuku 跳过，gate-only 静态分析即权威，与 vc247 同口径） |
| 装机 | vc248 经系统安装确认框覆盖 vc247（同证书 `de9cee63d8c2e7c41e61691309bdcb47df9cae2548b384ac85227b9034ddbf43`、不清数据）；用户在场于系统框点「允许」；PackageManager 确认 **versionCode 248、versionName 1.5.5、installed true**、sizeBytes 128,869,740 与产物一致 |
| 运行时 | `np_apk_runtime_report` **crashDetected=false**、dropboxCrashCount=0 |
| CRaP | 三类「无断言」→ **31 门内断言**（归 testVc249StructuredProviders），`OpenMeteoProvider` 3.00 / `QuoteProvider` 4.73 / `DataSources` 3.92 全 <10 不报警，报警仍 1/13（`LlamaServerManager.buildCommand` 68.00 为 D1 单入口坍缩后的已知密度，非 vc248 引入） |
| 行为验收 | `lookup()` 编排（OpenMeteo 两跳 6 值、Quote 显式码 **GBK 保真** + 名称解析、DataSources **quote>weather 优先** 数据缺失不回退、全失败路径 null）由 stub Fetcher 在 PC-JVM 门内覆盖。真机回归待下次用户实操顺带验证：provider HTTP 超时 5000→3000ms（HttpFetcher 常量），两者都是静默回退适配器（失败 yield null 回退普通搜索），3s 足够 |

<!-- vc248 已装机；结构化数据 provider 真机回归待下次实操顺带验证（超时 5s→3s 为已知行为变化） -->


<!-- vc249 验收（commit 待提交 + 本记录） -->

## vc249（RAG HTTP dispatch 可测化，codebase-health 第三轮 C5）装机（2026-12-20）

| 步骤 | 结果 |
|---|---|
| 产物 | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc249.apk`，128,869,740 字节，sha256 `4dc4af40c1550d6738181ec223e4425711ab600e1038df54f5448fad65f0fc06`（连跑两次一致） |
| 逻辑门 | `1297 passed, 0 failed`（testVc253RagServer 59 断言双接线） |
| 聚合门 | `qa-gate 9/9 passed`（逻辑门 / fork-verify / test-fork-gate / 4×Playwright / site-audit 0 HARD / i18n / shellcheck / 逻辑门自测 / 漏接线自测） |
| 漏接线 | `tools/logic-gate-wiring-check.py` MUST-WIRE 0（138 main / 63 gate） |
| dex 门 | `np_apk_verify_dex` **verdict=go / safeToInstall=true / highCount=0 / errorCount=0 / issues 0**（dex2oat 因设备无 Root/Shizuku 跳过，gate-only 静态分析即权威，与 vc247/vc248 同口径） |
| 装机 | vc249 经系统安装确认框覆盖 vc248（同证书 `de9cee63…`、不清数据——installTime 未变）；PackageManager 确认 **versionCode 249、versionName 1.5.5、installed true、enabled true**、sizeBytes 128,869,740 与产物一致 |
| 运行时 | `np_apk_runtime_report` **crashDetected=false**、dropboxCrashCount=0（ui 截屏/层级为无 Root/Shizuku 观察受限，与 vc246–vc248 同口径；crashDetected+dropbox 为权威判据） |
| CRaP | `rag/RagServer` 加白名单 17→**18 单元**：4.21（59 dp/14 方法）不报警，报警仍 1/18（`LlamaServerManager.buildCommand` 68.00 为 D1 单入口坍缩后的已知密度，非 vc249 引入） |
| 行为验收 | `serve()` 全路由矩阵 + key 门三通道 + GET/POST 参数契约（vc159 `min_score` GET 曾静默忽略，现已锁到实参）由 stub `IHTTPSession` + `RagApiStub` 在 PC-JVM 门内覆盖；生产行为不变（唯一调用点 `RagForegroundService:90` 传的仍是 `RagService`，它是 `RagApi` 实现） |

<!-- vc249 已装机；RAG 服务真机回归（/v1/rag/search GET+POST、/v1/embeddings 透传）待下次用户实操顺带验证 -->
