# 06: 测速按钮按真机结论收口

**What to build:** 按 05 的真机实测结论决定搜索页「测速」按钮的去留：仍卡就移除按钮与测速调用路径、更新测试并重建行为修复包覆盖安装确认；已流畅就保留并用测试钉住，记录理由，不做无依据删除。

**Blocked by:** 05（行为修复版出包与首次装机验收（含测速实测））

**Status:** resolved

- [ ] 若 05 实测仍冻结或明显卡顿界面：移除测速按钮、搜索页测速结果区与 `wsSpeedTest` 调用路径/入口，保留搜索服务其余功能；浏览器断言确认按钮与入口不存在；用构建脚本重建自签 APK（产物校验门通过）并在已装同证书设备上覆盖安装确认。
- [x] 若 05 实测已流畅：记录实测证据与结论，保留按钮与调用路径；浏览器断言钉住按钮存在与测速入口；在 ticket 或文档中记录保留理由。
  - 实测（2026-12-17 frida）：`bridge("wsSpeedTest")` 同步往返 **11ms**、立即返回 rid `spd1797509326925` → JS 线程不阻塞；`#speedResults` 异步渲染 `百度: 183ms × | Bing CN: 459ms | 搜狗: 2117ms × | DuckDuckGo: 3007ms × | Wikipedia: 3009ms ×`（vc148 工作线程 `vc148-speed`，结果经 `onWsSpeedResult` 回调）。
  - 保留理由：v1.5.5 上游已把测速改为异步（`Bridge.wsSpeedTest()` 只启动 `Vc148SpeedWorker` 线程即返回 rid，`SpeedTester.measure` 在 `vc148-speed` 线程跑、每引擎 connect/read 超时 3s），无界面冻结，**保留**。旧版（v1.5.0 fork）实测阻塞约 20s 是因当时同步串行——本版已不同。
  - 浏览器断言：`tools/chat-search-test.mjs` [6] 钉住 `window.wsSpeedTest` 为 function、`#btnSpeedTest` 存在于 pageSearch（在可折叠 `#engDrawer` 内）。19 passed, 0 failed。
  - 证据：`.scratch/upstream-sync-v155/acceptance-vc226-gadget.md`。
- [x] 无论走哪条分支，自动测试结果与实际资产一致，行为修复版 APK 记录最终产物 sha256 与安装结果（若重新出包）。
  - 走「已流畅」分支，无需改码/重出包；行为修复版仍为 `build/fork/PocketOrca-LLM-v1.5.5-fork-vc226.apk`（sha256 `f521de38e4faecec988cae14caedbb31fc78752117fdbe9d08e800f9eab8c202`）。gadget 验收版为 `PocketOrca-LLM-v1.5.5-fork-vc226-gadget.apk`（仅验收用，非交付）。
