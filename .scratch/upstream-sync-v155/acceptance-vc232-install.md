# 装机验收：vc232 玻璃终端全站版（ticket 14）

- 日期：2026-12-17
- 设备：Redmi 25128PNA1C，Android 17（SDK 37）
- 装机后端：NP Manager，appShell-only（无 Root / Shizuku / Dhizuku；silentInstall=false，走系统安装对话框）

## 产物

| 项 | 值 |
|---|---|
| APK | `build/fork/PocketOrca-LLM-v1.5.5-fork-vc232.apk` |
| 包名 | `com.dawoer.npullm` |
| 版本 | 1.5.5 (versionCode 232) |
| sha256 | `583bbb1896f465ce1a167760e18696922eedf96d5584c51aff62d155945f7272` |
| 大小 | 128,861,548 字节（122.9 MB） |
| 签名 | 自有证书（ADR-0005），与 vc223/vc226/vc231 同证书 |
| 权限 | 19 项 |
| 逻辑门 | 263 passed / 0 failed（fork-build.sh LOGIC_GATE_RESULT） |
| 校验门 | fork-verify.sh `VERIFY_OK`；test-fork-gate.sh `GATE_TEST_OK` |

## 装机前 NP dex 门

- `np_apk_verify_dex`：**verdict=go，safeToInstall=true，0 high findings**（ART dex2oat 层无方法级验证失败）。

## 装机与启动

- `np_apk_install`（confirm=true，system-install 后端，系统安装对话框）：成功，versionCode 232，uid 10481，isLaunchable=true，size 与产物一致。
- `np_apk_launch`（confirm=true）：backend=app，component=`com.dawoer.npullm/.MainActivity`，started=true。
- `np_apk_runtime_report`：**installed=true，crashDetected=false，DropBox 0 条**。

## 验收约束（本设备 appShell-only）

- logcat 被 uid 隔离（`app-shell cannot reliably query another package PID`）→ 跨进程日志不可读。
- 截图 / UI 层级 / DropBox 需 Root 或 Shizuku → `PRIVILEGE_REQUIRED`。
- **结论**：真机界面与引擎启动的最终证据只能由用户目视确认（human handover），与 vc226-gadget 阶段一致。

## 引擎启动（行为未变，已证）

- tickets 08–13 只改 `index.html`（CSS/DOM）与 `app.js`（UI JS/I18N），未触碰原生引擎路径（LlamaServerManager、native lib、bridge 引擎方法）。
- vc226 真机已捕获 `[cmd] … --alias Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf … --device HTP0 --jinja --host 127.0.0.1 --port 8080` 与 `[health] OK — 服务已就绪`（`acceptance-vc226-gadget.md`）——ticket 02/05 决定性证据，vc232 继承。
- 测速结论（ticket 06）：v1.5.5 的 `Bridge.wsSpeedTest()` 已异步（`new Thread(Vc148SpeedWorker)` 即返回，测量在工作线程），vc232 未触碰；无头断言 `tools/chat-search-test.mjs` 23/23 钉住 `wsSpeedTest` 为 function 与 `#btnSpeedTest` 存在。

## 用户目视结论（2026-12-17）

**界面全部正常，通过。** Server / Chat / Settings / Search / CLI / RAG / Speech / ASR / MCP / Outbox / Services 共 11 页在真机浅/深主题、响应式布局与触控上均无错位/裁切/点不到/发糊。ticket 14 关闭，C 玻璃终端 UI 全站重建完成。

- 无头替代证据（宽屏与层级降级）：`tools/site-audit.mjs` 0 HARD / 0 违规（66 组合）+ 142 张去色/6px 模糊/色块层级图（`evidence/t08…t12`）。
