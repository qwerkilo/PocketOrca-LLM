# 03: 安全契约断言四连——桥契约 / XSS 守卫 / argv 形态 / 导出组件白名单

**What to build:** 用「读源码字符串做契约锁定」的逻辑门断言补上安全面自动化（既有 `testVcNNN` 模式，非运行时打桩）。① 桥契约双锁：每个 JS `bridge("…")` 调用名在 native 端 `@JavascriptInterface` 存在（否则运行时静默返回 `""`）、每个 native 方法至少被 JS 调一次（死接口不积累）；② XSS 守卫：fork 追加代码内 `innerHTML` 直插次数 ≤ 白名单 1 处、`mdRenderInto` 段落内 `innerHTML`=0、`createElement`>0（模型输出不可信）；③ argv/exec 形态：无 `Runtime.exec(String)` 单参形式、LLM 路径全 `ProcessBuilder(List/数组)`；④ 导出组件白名单：`exported="true"` 仅 MainActivity(LAUNCHER)/NotificationCollector/ShizukuProvider，其余不扩散。

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] 桥契约双锁断言（JS 调用名 ⊆ native 方法集、native 方法集 ⊆ JS 调用名 ∪ 白名单）
- [ ] XSS 守卫断言（innerHTML 直插 ≤1、mdRenderInto 段落 0 直插、createElement>0）
- [ ] argv 形态断言（无单参 exec、LLM 路径全 ProcessBuilder 数组）
- [ ] 导出组件白名单断言（仅 3 个 exported="true"）
- [ ] 全部双接线进逻辑门、逻辑门全绿、断言数同步进 CONTEXT.md

