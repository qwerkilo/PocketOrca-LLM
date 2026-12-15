# 01: 自包含混合整包构建、自有签名与产物校验门

**What to build:** fork 维护者按文档准备好工具链后，用一条命令即可从 v1.5.5 源码基线得到一把自有证书签名的可安装 APK：Java 全量编译成 dex、assets 使用仓库文件、原生库与资源取自官方 v1.5.5 APK；构建在暂存目录完成，不改写已跟踪源码；外部依赖有固定获取/校验方式，取不到才用最小桩并明确记录；脚本末尾内置产物校验门，任何关键不变量失败即构建失败。

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] 从 v1.5.5 源码基线（commit `bc70aaf`，versionCode 223 / versionName 1.5.5）在暂存目录完成 Java 源码到 dex 的编译、assets（含四份界面/配置资产）使用仓库文件、原生库与资源从官方 v1.5.5 发布 APK 原样复制；仓库已跟踪源码与 assets 在构建前后无改动。
- [ ] 外部编译依赖（jsoup、kotlin-stdlib、sherpa-onnx classes、shizuku、NanoHTTPD 2.3.1 补丁源、API 36 平台 jar）优先按固定版本与校验获取真实制品；GitHub 下载走 gh-proxy；确实取不到才用最小桩并记录桩范围、对应页面与真机回归要求；缺少必要依赖时构建立即失败并指明缺项。
- [ ] 沿用上游编译/打包约束：NanoHTTPD 从源码编译而非从 jar 进 dex、javac 21 为内部类构造器生成的 `MethodParameters` 属性在 dex 前清理、manifest 组件/权限/进程（`:tts`、`:asr`、`:mcp`）不丢失。
- [ ] 放弃密码未知的 `qwerkilo.jks`，用 keytool 新建自有签名证书，密钥与口令放在仓库外且不入库；产出的 APK 用该证书签名并通过 `apksigner verify`，所有后续自建版本沿用同一证书。
- [ ] 包名保持 `com.dawoer.npullm`；初始 versionName 1.5.5、versionCode 223 从构建配置单一来源同步写入 manifest 与界面版本文本，后续可递增 versionCode。
- [ ] 构建脚本末尾的产物校验门覆盖：包名与版本、dex 可启动类、manifest 前景服务类型/`uses-native-library`/NotifAlarmReceiver 等关键组件、assets 齐全与关键 JS 入口、原生库闭包/OpenCL 依赖/16KB 页对齐（HTP skel 例外）、签名有效；任一失败即构建失败。
- [ ] 实际构建并产出基线自签 APK，通过全部门禁并记录路径、sha256、大小、签名证书；将真实构建/校验命令与换签名安装指引（先卸载官方 v1.5.5，应用内数据清空、外部存储模型文件保留）写入仓库文档；同步更新 `AGENTS.md`，注明上游 `scripts/build.sh`、`scripts/build-verify.sh` 硬编码作者路径、不可直接作为本 fork 命令。
