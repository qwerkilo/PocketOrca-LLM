# CONTEXT — PocketOrca-LLM fork

## 是什么

`qwerkilo/PocketOrca-LLM` 的源码 fork，目标是给自己的手机出可长期覆盖升级的自建 APK。
基底是上游 v1.5.5 源码（commit `bc70aaf`，versionCode 223 / versionName 1.5.5，`com.dawoer.npullm`）。
词汇表见 [`GLOSSARY.md`](./GLOSSARY.md)。

## 当前状态（2026-12-15）

- 上游 v1.5.5 官方包已装在设备上（sha256 `eed71cb5…`，签名 ANNPU-LM）。
- 旧 v1.5.0 fork 的工作区、补丁层、测试套件与 ADR 已不在本机磁盘上；本仓是一份干净的 v1.5.5 起点。
- 重建方案已通过 grill 定稿，尚未开始实现：
  - 设计文档：[`docs/upstream-sync-v155-design.md`](./docs/upstream-sync-v155-design.md)
  - 决策记录：[`docs/adr/`](./docs/adr/): 0001 重建 fork、0002 源码 fork、0003 全站 UI 重建、0004 四项行为修复、0005 自建证书与安装方式、0006 混合整包构建、0007 玻璃终端 UI 规则（重录）

## 待办顺序（已定）

1. 行为修复点名与构建工具链（混合整包构建脚本、外部编译依赖、自建 keystore）→ 出第一个可装 APK → 装机确认。
2. C 玻璃终端 UI 系统全站重建（先出原型评审，再逐页验收，覆盖 v1.5.5 的 11 个页面）→ 再出包 → 装机确认。

## 代码地图

- `app/src/main/java/com/dawoer/npullm/` — Android 源码（115 个 Java 文件）：`MainActivity`、`LlamaServerManager`、`search/`、`rag/` 等。
- `app/src/main/assets/` — `index.html`（110 KB）、`app.js`（151 KB，构建后的单行资产）、`engines.json`、`profiles.json`；与官方 APK 逐字节一致。
- `scripts/` — 上游作者的构建/校验脚本，`build.sh` 依赖仓库里缺失的文件（见设计文档「已验证事实」），不直接可用。
- `docs/` — 上游发布说明、用户指南、领域文档约定（`docs/agents/`）。
