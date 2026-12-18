# 06: CRaP 零依赖代理指标（目标 10）

**What to build:** 给复杂度/覆盖度一个可判定门槛。用零依赖代理指标近似 CRaP：判定点密度（自写复杂度脚本）+ 逻辑门/JS 断言数，按类报告，>10 报警。只报纯逻辑类白名单（search/、LlamaServerManager.buildCommand 段、BmoeSession 等），不报 Android 依赖类（PC-JVM 不可实例化、覆盖恒 0，全局数字无意义）。

**Blocked by:** 05（质量报告基础设施）

**Status:** done (commit pending on feat/testing-quality)

- [x] 复杂度脚本按文件/方法统计判定点密度
- [x] 代理指标 = 判定点密度 + 断言数 → 按类 CRaP 近似分
- [x] 只报纯逻辑类白名单，>10 报警
- [x] 指标接进 05 的报告表（新增 1 行/类）
- [x] 跑一遍输出与报告一致

