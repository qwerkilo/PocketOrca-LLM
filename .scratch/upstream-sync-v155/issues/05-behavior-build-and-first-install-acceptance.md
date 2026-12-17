# 05: 行为修复版出包与首次装机验收（含测速实测）

**What to build:** 把 02–04 的行为修复打进第一个自签可安装 APK，走完换签名的真实安装流程并在手机验收旧定制行为与新功能冒烟，同时实测「测速」按钮在真机上是否仍冻结界面，给出 06 收口依据。

**Blocked by:** 01（自包含混合整包构建、自有签名与产物校验门）、02（推理启动命令注入 `--alias`）、03（联网搜索回答底部参考文献来源块）、04（联网搜索等待 20s、发送键反馈与原生 3s 超时）

**Status:** done（2026-12-17 vc232 全站目视通过，主流程收口）

- [x] 用自包含构建脚本产出包含 02–04 的自签 APK，产物校验门全部通过，记录产物路径、sha256、大小与签名证书信息。
  - 产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc226.apk`，sha256 `f521de38e4faecec988cae14caedbb31fc78752117fdbe9d08e800f9eab8c202`（连续两次构建一致），128,853,356 bytes，证书 `CN=PocketOrca Fork, OU=dev, O=local, C=TW`（指纹 `de9cee63d8c2e7c41e61691309bdcb47df9cae2548b384ac85227b9034ddbf43`）；`fork-verify.sh` VERIFY_OK、`test-fork-gate.sh` GATE_TEST_OK、逻辑门 263 断言全绿。
- [x] 按换签名指引先在手机卸载官方 v1.5.5，再安装自建行为修复版；应用能正常启动，设置页版本信息正确。
  - 2026-12-16 晚经 NP MCP `np_apk_install`（system 后端）安装 vc226：先手动卸载官方包（用户确认），装 vc226 后 `np_apk_launch` started=true、无崩溃（DropBox 0 条）；2026-12-17 用 gadget 版（同证书 update）重装并接管。设备无 adb（`adb devices` 空、mdns 无服务、LAN 探测无果），故走 NP + Frida。
- [x] 真机验收并记录证据：服务启停与启动命令含 `--alias <模型文件名>`；Chat 流式/停止/发送；联网搜索来源块与点击复制链接；慢搜索时等待与「搜索中…」反馈；RAG、语音（TTS/ASR）、MCP、通知/Outbox 等上游功能与新页面冒烟。
  - `--alias`：真机引擎日志 `[cmd] ... --alias Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf ... --device HTP0 --jinja --host 127.0.0.1 --port 8080`，`[health] OK` 服务就绪 → ticket 02 判定通过。
  - 服务启动与引擎运行：模型加载成功、HTP0 加载、服务真实启动 → ticket 05 服务项通过。
  - Chat 流式/停止/发送、参考文献点击复制、RAG/语音/MCP 冒烟：**由 2026-12-17 vc232 全站目视验收覆盖**（ticket 14 用户结论「界面全部正常，通过」；逻辑由无头 Chromium 26+19 断言覆盖，见 `acceptance-vc226-gadget.md`）。
- [x] 真机点击搜索页「测速」并明确记录是否仍冻结/明显卡顿界面、持续时间与现象；给 06 一个明确结论依据。
  - frida 实测：`bridge("wsSpeedTest")` 往返 **11ms**、返回 rid `spd1797509326925` → JS 线程不阻塞；`#speedResults` 异步渲染 `百度: 183ms × | Bing CN: 459ms | 搜狗: 2117ms × | DuckDuckGo: 3007ms × | Wikipedia: 3009ms ×`（vc148 工作线程，`onWsSpeedResult` 回调）。结论见 ticket 06。
- [x] 验收发现的问题登记为修复票或记录已修复；通过项写明结果与证据。
  - 证据归档：`.scratch/upstream-sync-v155/acceptance-vc226-gadget.md`；验收中发现的问题已分别落修复票（测速冻结→ticket 06、UI 全站→tickets 07–14）并全部收口。
