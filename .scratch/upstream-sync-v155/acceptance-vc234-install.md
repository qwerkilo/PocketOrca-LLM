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
