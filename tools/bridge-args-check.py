#!/usr/bin/env python3
"""bridge-args-check.py — 锁 JS→native 桥实参个数一致性（vc276 off-by-one 回归防）

不变量：native `startServer` 的形参个数 == JS 调用点实参 + 拦截器补参。
等价地在 app.js 拦截器里：`a.length === 1 + native_params - padding`
（`a` 含方法名本身，`1` 是方法名那一项；`padding` 是拦截器 push 的补参个数）。

vc276 装机「正在启动」根因（b3a43cc）：拦截器写 `a.length===15`，但正确的
`bridge("startServer", ...15 实参)` 是 `arguments.length===16`（15 实参 + 方法名），
条件永不匹配 → 3 个补参永不 push → native 18 参 startServer 从没被调用，
Chromium JavaBridge 的 throw 又被 line 1 `bridge()` 的 catch 吞掉 → 静默卡死。

退出码 0 = 一致；1 = 不一致（打印诊断）。
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MA = ROOT / "app/src/main/java/com/dawoer/npullm/MainActivity.java"
JS = ROOT / "app/src/main/assets/app.js"


def native_startserver_params(text: str) -> int:
    """数 MainActivity$Bridge.startServer(String...) 的顶层逗号分隔形参数。"""
    m = re.search(r"public\s+String\s+startServer\s*\((.*?)\)\s*\{", text, re.S)
    if not m:
        return -1
    sig = m.group(1)
    # 逐个 char，只在深度 1（括号层）数逗号；泛型/注解的尖括号不参与
    depth = 0
    params = 1 if sig.strip() else 0
    for ch in sig:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif ch == "," and depth == 0:
            params += 1
    return params


def interceptor_values(text: str):
    """返回 (expected_len, padding)。expected_len 是 `a.length===N` 的 N，
    padding 是该分支里 a.push(...) 的实参个数。找不到返回 (None, None)。"""
    m = re.search(r'startServer"\s*&&\s*a\.length===(\d+)', text)
    if not m:
        return (None, None)
    expected = int(m.group(1))
    # 同一分支里的补参 push：抓 a.push(t[1],t[2],t[3]) 的实参个数
    p = re.search(r'a\.push\((.*?)\)', text[m.start():], re.S)
    padding = len([x for x in p.group(1).split(",") if x.strip()]) if p else 0
    return (expected, padding)


def main() -> int:
    ma = MA.read_text(encoding="utf-8")
    js = JS.read_text(encoding="utf-8")
    params = native_startserver_params(ma)
    expected, padding = interceptor_values(js)
    if params < 0:
        print("FAIL: native startServer signature not found in MainActivity.java")
        return 1
    if expected is None:
        print("FAIL: interceptor condition `startServer\"&&a.length===N` not found in app.js")
        return 1
    # 关系：a.length = 1(方法名) + (native_params - padding)
    want = 1 + params - padding
    ok = expected == want
    print("native startServer params = %d" % params)
    print("interceptor a.length      = %d (expects %d; padding=%d)" % (expected, want, padding))
    if ok:
        print("OK: bridge arg counts are consistent")
        return 0
    print("FAIL: a.length(=%d) != 1 + params(%d) - padding(%d) = %d"
          % (expected, params, padding, want))
    print("  -> 上游改了 startServer 形参个数，拦截器/调用点没同步（b3a43cc 同款 bug）")
    return 1


if __name__ == "__main__":
    sys.exit(main())
