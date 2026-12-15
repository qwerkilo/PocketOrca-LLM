# 带回四项旧行为修复，先逐项复核上游现状

旧 fork 有四类行为补丁，在 v1.5.5 源码里核对后仍缺四项：① 启动命令注入 `--alias <模型文件名>`；② 联网搜索回答末尾的参考文献来源块（编号对应正文 `[n]`，点击复制链接）；③ 搜索等待延长到 20s、发送键显示「搜索中…」；④ 移除启动 1.5s 自动测速与「测速」按钮。决定四项都带回，但逐项先复核上游 v1.5.5 现状：上游已自修的不重复打补丁。

**Status**: accepted (2026-12-15)

## Considered Options

- 只带 `--alias` 与参考文献来源块——放弃搜索超时等待与测速卡顿的修复。
- 只带参考文献来源块——放弃需要动 Java 的 `--alias`。

## Consequences

- `--alias` 要改 Java 启动命令（`LlamaServerManager`）。
- 测速那项：v1.5.1 更新日志称慢调用（测速、推理结束）已移出 JavaBridge 线程，按钮与 `wsSpeedTest` 仍在；是否移除需真机验证后才能定。
- 上游已自修的一项：v1.5.5 `index.html` 里 `id="chatScroll"` 只有一个（旧 fork 的「对话留白/重复容器」问题不再需要补丁）。
- 仍缺的三项（源码核对）：`--alias` 在 `app/src/main/java` 0 命中；`wsParseSources` / 参考文献来源块 0 命中；JS 搜索 `wsFetch` 等待仍为 `8e3`（8s），`SearchService` 的 `CONNECT_TIMEOUT_MS`/`READ_TIMEOUT_MS` 仍为 8000ms。
