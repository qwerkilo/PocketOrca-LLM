# 05: 行为修复版出包与首次装机验收（含测速实测）

**What to build:** 把 02–04 的行为修复打进第一个自签可安装 APK，走完换签名的真实安装流程并在手机验收旧定制行为与新功能冒烟，同时实测「测速」按钮在真机上是否仍冻结界面，给出 06 收口依据。

**Blocked by:** 01（自包含混合整包构建、自有签名与产物校验门）、02（推理启动命令注入 `--alias`）、03（联网搜索回答底部参考文献来源块）、04（联网搜索等待 20s、发送键反馈与原生 3s 超时）

**Status:** ready-for-human

- [x] 用自包含构建脚本产出包含 02–04 的自签 APK，产物校验门全部通过，记录产物路径、sha256、大小与签名证书信息。
  - 产物 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc226.apk`，sha256 `f521de38e4faecec988cae14caedbb31fc78752117fdbe9d08e800f9eab8c202`（连续两次构建一致），128,853,356 bytes，证书 `CN=PocketOrca Fork, OU=dev, O=local, C=TW`（指纹 `de9cee63d8c2e7c41e61691309bdcb47df9cae2548b384ac85227b9034ddbf43`）；`fork-verify.sh` VERIFY_OK、`test-fork-gate.sh` GATE_TEST_OK、逻辑门 263 断言全绿。
- [ ] 按换签名指引先在手机卸载官方 v1.5.5，再安装自建行为修复版；应用能正常启动，设置页版本信息正确。
  - **阻塞：无可用 adb 设备**（2026-12-16 13:56 `adb devices` 为空、`adb mdns services` 无服务、LAN `adb connect` 探测无果）。需设备连上 adb（或开 adb over WiFi 并给出 IP）后才能执行。
- [ ] 真机验收并记录证据：服务启停与启动命令含 `--alias <模型文件名>`；Chat 流式/停止/发送；联网搜索来源块与点击复制链接；慢搜索时等待与「搜索中…」反馈；RAG、语音（TTS/ASR）、MCP、通知/Outbox 等上游功能与新页面冒烟。
- [ ] 真机点击搜索页「测速」并明确记录是否仍冻结/明显卡顿界面、持续时间与现象；给 06 一个明确结论依据。
- [ ] 验收发现的问题登记为修复票或记录已修复；通过项写明结果与证据。
