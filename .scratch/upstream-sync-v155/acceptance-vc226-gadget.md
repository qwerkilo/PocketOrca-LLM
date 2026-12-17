# vc226 真机验收证据（frida-gadget 17.32.1 自动化）

日期：2026-12-17。设备：Redmi 25128PNA1C（Android 17），NP Manager 仅 appShell 后端（无 Root/Shizuku），
因此用 Frida gadget fork 包（`FORK_GADGET=1 bash scripts/fork-build.sh`）注入 `lib/arm64-v8a/libgadget.so`
经 127.0.0.1:27042 接管。本机 frida 17.32.1；agent 用 frida-compile 打包 frida-java-bridge（frida 17 不再内置 Java 桥）。

## 装机与启动

- 卸载官方 v1.5.5 → 装 gadget 版 vc226（`np_apk_install` system 后端，fresh）。`np_apk_launch` started=true，无崩溃。
- 应用存活：frida 按 pid 附加成功，`Java.perform` 正常，`currentApplication()` 返回真实 Application。
- 运行中页面：`pageState` → `{"active":"pageServices","btnSpeedTest":true,"speedResults":true,"wsState":"已停止","engineRows":true}`。

## ticket 02 — `--alias` 注入（真机引擎日志，用户提供）

```
[cmd] ... --alias Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf ... --device HTP0 --jinja --host 127.0.0.1 --port 8080
[health] OK — 服务已就绪 http://0.0.0.0:8080
```

模型文件名 `Spark-X2.6-4B-uncensored.i1-Q4_K_M.gguf` 被注入 `--alias`；NPU HTP0 加载；服务真实启动、health OK。

## ticket 04 — 原生 3s 超时（真机侧证）

测速结果中 DuckDuckGo 与 Wikipedia 均封顶 ~3007/3009ms（`SearchService` connect/read 超时 3000ms），ticket 04 生效。

## ticket 06 — 测速按钮：异步、不冻结，保留（决定性）

- 源码：`Bridge.wsSpeedTest()` 为 vc148 重构，`new Thread(new Vc148SpeedWorker(...), "vc148-speed").start()`，立即返回 rid；测量在 `vc148-speed` 工作线程。
- 真机 frida：同步 `bridge("wsSpeedTest")` 往返 **11ms**，返回 `spd1797509326925`（JS 线程不阻塞）。
- 异步完成端到端：`#speedResults` 最终渲染
  `百度: 183ms × | Bing CN: 459ms | 搜狗: 2117ms × | DuckDuckGo: 3007ms × | Wikipedia: 3009ms ×`（`onWsSpeedResult` 回调更新 UI）。
- 结论：**保留测速按钮**；无界面冻结。浏览器断言钉住（chat-search-test.mjs [6]）。

## 无头 Chromium 行为测试（真实 assets）

- `node tools/chat-refs-test.mjs` → 26 passed, 0 failed（参考文献来源块）。
- `node tools/chat-search-test.mjs` → 19 passed, 0 failed（20s 等待、发送键「搜索中…」、重复发送拒绝且输入保留、失败/超时直接发送、测速按钮+入口钉住）。

## 待用户视觉确认

联网搜索参考文献块点击复制、Chat 流式/停止/发送、RAG / 语音（TTS/ASR）/ MCP / 通知(Outbox) 冒烟。
