# 以源码 fork 为基座，不再从 APK 反编译重打

旧流程是「拆官方 APK → 换 assets → NP MCP 重打 dex → 打包」，代价包括一次 `IllegalAccessError` 闪退（dex 里内部类访问外部类 private 字段没有合成访问器）。现在 clone 的资产与官方 v1.5.5 逐字节一致、Java 源码 115 个文件可读可改。决定把改动提交在源码树里，补齐可用的构建脚本，上游更新走高版本 merge。

**Status**: accepted (2026-12-15)

## Considered Options

- 仍当 APK 补丁层（源码只读，产物从官方 APK 替换/重打）——回到反编译重打，`--alias` 这类 Java 改动仍要手写 smali。
- 混合（assets 改源码树，Java 改动仍靠 APK 重打）——两套流程并存，源码只剩参考。

## Consequences

需要先补齐工具链（外部 jar、NanoHTTPD 源码、android-36 平台 jar）；若补齐失败，退路是「只改 assets」或回 APK 补丁。
