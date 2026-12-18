# openUrl 只放行 http(s)，拒绝其它 URI scheme

`Vc131.openUrl(url)` → `Intent(ACTION_VIEW, Uri.parse(url))` **无 scheme 白名单**（`MainActivity.java:3748-3759`）。调用方是 `mdRenderInto` 渲染的**模型输出** Markdown 链接与搜索引擎返回的 URL——两者都**攻击者可控**（模型输出不可信，#549；SERP URL 来自外部网页）。`intent://`（拉起任意应用/发短信/打电话）、`tel:`、`sms:`、`market://` 均可被触发。决定**抽纯 JVM 可测的 `static String sanitizeOpenUrl(String)`（只放行 `^https?://`）+ 红测试先行**，`Vc131.openUrl` 调用它。

**Status**: accepted (2026-12-18)

**落地**（ticket 02）：`MainActivity.Vc131.sanitizeOpenUrl(String)` 已实现、`openUrl` 已接线（null → 不导航不 toast）；红测试先行的 `LlamaLogicTest.testVc245UrlScheme`（22 断言，双接线进 LogicGate）先红后绿，逻辑门 666→688/0。

## 理由

- 这是本项目「越权/注入」类缺口里**唯一真实可利用的一处**：入口攻击者可控 + 零过滤。其它面已安全——无 `setAllowFileAccess*`（默认 false）、LLM 路径全用 `ProcessBuilder(List)` 无 `Runtime.exec(String)` 单参形式、`file://`/`content://` 访问默认关闭。
- 修复完全离线可验证：`sanitizeOpenUrl` 是纯 JVM 函数，可挂逻辑门永久锁住（`testVc245UrlScheme` 红测试先行）。
- 改动小：一个纯函数 + 一处调用点，不改变 http(s) 行为。

## 后果

- `intent://`、`tel:`、`sms:`、`market://` 等 scheme 一律拒绝（返回 null，不导航、不 toast）。
- 可能误拦少量非 http(s) 链接——当前代码库无合法非 http(s) 用例（模型输出与 SERP 链接均为网页 URL）。
- 未来若确需 `tel:` 等，须显式加白名单并同步测试。
