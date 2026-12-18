# PocketOrca-LLM fork v1.5.5（vc244）更新日志

本构建是**在 v1.5.5 官方源码上的 fork 重建**（ADR-0001/0002），不是对官方 APK 的补丁：Java 从源码编译、assets 用仓库文件、原生库从官方 APK 原样拷贝、资源由仓库 `res/` 生成（ADR-0006），自有证书签名（ADR-0005）。版本号 1.5.5，构建号 vc244。

## 一、构建与签名

- **自包含混合整包构建**（`scripts/fork-build.sh`）：一条命令出可装机 APK，自带 PC-JVM 逻辑门（LogicGate）作为产物门，构建可复现（同一输入两次构建 sha256 一致）。
- **自有签名证书**：与官方包**不同**。官方 v1.5.5（`com.dawoer.npullm`）必须先卸载再装本 fork；应用内数据会清空，模型文件在外部存储不受影响。
- 产物：`PocketOrca-LLM-v1.5.5-fork-vc244.apk`，128,869,740 字节，SHA-256 `5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b`。

## 二、界面：玻璃终端全站重建（tickets 07–13，ADR-0003/0007）

- 全部 11 个页面（Server / Chat / Settings / Search / CLI / RAG / Speech / ASR / MCP / Services hub / Outbox）重建为**玻璃终端（Glass Terminal）**视觉系统：墨灰中性 ramp + 单绿 accent（`#34d399`），卡片圆角、遥测内联 stats、三档文本角色。
- 设备仪表舱概念：把 SoC/NPU 的真实状态（遥测、启动命令预览）作为界面主角。
- 命令预览**只显示引擎日志里真实出现过的 `[cmd]` 行**，不从配置合成、不伪造（ADR-0007）。
- 全站可用性审计：自 360px 起可用、深浅双主题同时达标、触控目标 ≥44px、尊重 `prefers-reduced-motion`、红只用于停止/错误、渐变只给唯一主 CTA（66 组合 0 硬伤 / 8 软告警）。

## 三、聊天

- **思考流真实渲染**（vc233/234）：`reasoning_content` 以 delta 流入专属可折叠 `.think` 块（头部行含 label + 实时字数 + chevron，`role=button`），点按最小化/展开、折叠不丢内容；正文 chunk 仍走正文 span，思考绝不混入正文。
- **Markdown 渲染**（vc235）：正文与思考块都走自包含 DOM 安全渲染器（`createElement` + `textContent`，禁 `innerHTML` 直插——模型输出不可信），支持 `###` 标题 / **加粗** / *斜体* / 行内码 / 列表 / 引用 / 围栏代码 / `---` 分隔线 / 链接（链接走原生桥，非 `location.href`）。
- **思考强度 6 档**（vc241–243）：原二元「深度思考」开关升级为 6 段分段控件 **关 / 低 / 中 / 高 / 超高 / 最高**（`off`/`low`/`medium`/`high`/`xhigh`/`max`）。请求体 `chat_template_kwargs.reasoning_effort` 即时生效、不重启引擎；服务端启动命令 `--reasoning-effort <档位>` 兜底（bmoe 路径永不带）；档位持久化。
- **模型不支持所选强度自动映射**（vc243）：模型 Jinja 只接受部分档位（如 high/low）时，选「最高」会触发 HTTP 400——现在 App 从报错学习支持集、自动钳制到集内最高档并重发同一轮、界面提示「已自动映射到 X」，不再报错。
- 仅思考轮正文落「(仅思考 N 字)」标记；轮末思考块保留。

## 四、联网搜索修复（vc236–240）

- **区分「无结果」与真实失败**（vc236）：请求成功但 0 条 / 引擎有错 / 超时，分别落持久提示并透出真实原因，不再一律「没有匹配结果」。
- **修复质量门与百度解析器**（vc237）：CJK 查询词整词不命中时改查 2 字 CJK bigram（真实 SERP 不再被整批丢弃）；百度移动端 SERP 的 `data-log` 无 `mu` 时回退块内锚点。
- **百度有界重取**（vc238）：偶发 200 meta-refresh 跳转页导致 0 块——解析不到结果时最多重取 3 次（250ms 退避），3 次全落非 SERP 页才报解析失败。
- **隔离抛异常引擎 + UI 透出原生错误**（vc239）：单个引擎抛异常不再拖垮整次搜索；气泡内持久显示 `o.err` 原文。
- **查询清洗**（vc240）：对话式问句（如「你知道假面骑士利维斯吗」）会被 Bing 分词到语气/框架字（如「你」）返回垃圾——现在清洗掉对话外壳再检索，真实命中（百度百科、bilibili）。

## 五、DSpark（vc244）

- 新增 **dspark** 引擎档（对标既有 mtp 投机解码档）：启动命令 `--spec-type draft-dspark --spec-draft-model <drafter>`（+ 可选置信度 `--spec-draft-p-min <0–1>`，默认关）。
- **drafter 文件管理**：服务页选 GGUF（走原生文件浏览器），名称/大小/时间显示，路径持久化并随重启复活链路保参。
- 模型需为 DeepSeek-V4 系（如 V4-Flash 的 `dspark-...Q8_0.gguf` drafter）；未选 drafter 时 dspark 档启动前即提示，不空跑。

## 六、行为修复（tickets 02–04，ADR-0004）

- exec 档注入 `--alias <模型文件名>`（vc224）。
- 联网搜索答案下带「参考文献」来源块（vc225）。
- 搜索等待 20s + 发送键「搜索中…」反馈 + 原生超时 3s（vc226）。

## 安装

下载 `PocketOrca-LLM-v1.5.5-fork-vc244.apk`

- Android 12+，arm64。**与官方 v1.5.5 不同证书**：先卸载官方 `com.dawoer.npullm` 再装本 fork；应用内数据会清空，模型文件在外部存储不受影响。
- 文件大小 128,869,740 字节；SHA-256 `5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b`。
- 装完到设置页确认版本号 1.5.5（构建号 vc244）；升级前先停各服务，升级后到服务页各「停 → 起」一次。

GitHub 仓库：https://github.com/qwerkilo/PocketOrca-LLM
