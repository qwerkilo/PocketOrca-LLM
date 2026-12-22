#!/usr/bin/env python3
"""logic-gate-wiring-check.py — detect tests wired into main() but missing from LogicGate.run().

Dual-wiring rule (AGENTS.md / #555): every new testVcNNN must appear BOTH in
LlamaLogicTest.main() AND in LogicGate's run("testVcNNN", ...) list. LogicGate does
NOT call main(); it only runs the methods it hardcodes. A method that is only in
main() therefore silently never executes in the fork-build logic gate — the gate
count does not move and a broken assertion passes unnoticed.

This script diffs the two lists and classifies each method in the diff:

  MUST-WIRE  — the method reads only files that exist in the repo (or is pure
               logic with no disk reads). It CAN run in the gate, so its absence
               is a wiring failure → script exits 1 and prints the list.
  EXCLUDED   — the method hard-reads a file the repo does not ship (patch-*.py,
               root build.sh, app.js.pristine, vendor-libs/*.so, llama.cpp/*,
               etc.). These are known-unwireable: wiring them would crash the
               gate with a missing-file error, which is a gate-supply gap, not
               an App bug. Warn only, never fail.

Fake paths are NOT treated as missing deps: string literals that merely mention
a path (assertion messages, command-string fixtures like "/x/libllamaserver.so",
"/nonexistent/libx.so") are not disk reads and never trigger exclusion. Only a
path actually passed to a read operation (Files.readAllBytes / readSrc / Files.copy
source / Files.walk / FileInputStream / new File(...).length()) is resolved.

Exit: 0 when the MUST-WIRE set is empty (all runnable methods are wired);
      1 when it is non-empty (print the missing methods, one per line).

Usage: python3 tools/logic-gate-wiring-check.py
"""

import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEST_FILE = os.path.join(REPO, "app/src/main/java/com/dawoer/npullm/LlamaLogicTest.java")
GATE_FILE = os.path.join(REPO, "tools/logic/LogicGate.java")

# Methods that read repo-missing vendor artifacts through opaque helper calls
# (VendorDsp.needed(File) / Files.readAllBytes(File.toPath()) on a vendor dir,
# md5(path)) that PathResolver resolves as soft/unknown, so the auto-exclusion
# in classify_method does not fire. Wiring them would fail the gate on missing
# vendor data (author-machine), not on an App bug — same convention as the
# auto-EXCLUDED set, but the reads are invisible to the resolver.
UNWIREABLE = {
    "testVc212": "vendor-libs/*.so (author-machine, not shipped)",
    "testVc261": "vendor-litert/* (upstream author-machine, not shipped)",
}

# ---- helpers ----------------------------------------------------------------

def read_file(path):
    with open(path, "r", encoding="utf-8") as fh:
        return fh.read()


def brace_matched(text):
    """True when '{' and '}' balance in `text`, skipping string literals and comments.

    Java string literals can legally contain braces (the test suite asserts on
    source fingerprints like contains("changed = true; continue; }")), so a raw
    brace count truncates a method body early and silently hides every file read
    after that line. Skipping literals/comments keeps the boundary exact.
    """
    depth = 0
    instr = inchar = line_c = block_c = esc = False
    i = 0
    while i < len(text):
        ch = text[i]
        nxt = text[i + 1] if i + 1 < len(text) else ""
        if line_c:
            if ch == "\n":
                line_c = False
            i += 1
            continue
        if block_c:
            if ch == "*" and nxt == "/":
                block_c = False
                i += 2
                continue
            i += 1
            continue
        if instr:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                instr = False
            i += 1
            continue
        if inchar:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == "'":
                inchar = False
            i += 1
            continue
        if ch == '"':
            instr = True
            i += 1
        elif ch == "'":
            inchar = True
            i += 1
        elif ch == "/" and nxt == "/":
            line_c = True
            i += 2
        elif ch == "/" and nxt == "*":
            block_c = True
            i += 2
        elif ch == "{":
            depth += 1
            i += 1
        elif ch == "}":
            depth -= 1
            i += 1
            if depth == 0:
                return True
        else:
            i += 1
    return depth == 0


def find_method_bodies(src):
    """Return {name: body} for every 'static void name()' method at 4-space indent."""
    lines = src.split("\n")
    methods = {}
    for i, line in enumerate(lines):
        m = re.match(r"^    static void (\w+)\(\)", line)
        if not m:
            continue
        # collect whole lines until the braces balance (literal-aware)
        j, acc = i, ""
        while j < len(lines):
            acc += lines[j] + "\n"
            # the closing '}' line has no '{', so check balance after EVERY line,
            # not just ones that open a block
            if brace_matched(acc.rstrip("\n")):
                methods[m.group(1)] = acc.rstrip("\n")
                break
            j += 1
    return methods


def main_calls(src):
    """Ordered list of method names called inside main()."""
    m = re.search(r"public static void main\(String\[\] args\) throws Exception \{(.*?)\n    \}",
                  src, re.S)
    if not m:
        return []
    return re.findall(r"\b(\w+)\(\);", m.group(1))


def gate_run_names(src):
    """Set of method names wired into LogicGate's run(...) list."""
    return set(re.findall(r'run\("(\w+)"', src))


# ---- read-path resolution ----------------------------------------------------

TEMP = "<temp>"
HOME = "<home>"
ABSOLUTE = "<absolute>"
UNKNOWN = "<unknown>"


def balanced_paren(expr, start):
    """Return the text of the balanced parenthesized expression starting at start (an index of '(')."""
    depth = 0
    i = start
    instr = False
    while i < len(expr):
        c = expr[i]
        if instr:
            if c == "\\":
                i += 2
                continue
            if c == '"':
                instr = False
        else:
            if c == '"':
                instr = True
            elif c == "(":
                depth += 1
            elif c == ")":
                depth -= 1
                if depth == 0:
                    return expr[start:i + 1]
        i += 1
    return expr[start:]


def split_statements(body):
    """Split a method body into top-level statements (split on ';' outside parens/strings)."""
    stmts, cur, depth, instr, esc = [], "", 0, False, False
    for ch in body:
        if instr:
            cur += ch
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                instr = False
            continue
        if ch == '"':
            instr = True
            cur += ch
        elif ch == "(":
            depth += 1
            cur += ch
        elif ch == ")":
            depth -= 1
            cur += ch
        elif ch == ";" and depth == 0:
            stmts.append(cur)
            cur = ""
        else:
            cur += ch
    if cur.strip():
        stmts.append(cur)
    return stmts


class PathResolver:
    """Resolve the path argument of a read operation to a concrete repo path (or a marker).

    Java re-declares same-named locals in nested scopes, so a flat whole-body var
    scan resolves the wrong value (the last assignment wins). Resolution therefore
    walks the method statement by statement: an assignment visible at the time of a
    read is the one that decides it.
    """

    def __init__(self, body):
        self.body = body
        self.vars = {}   # var name -> resolved path string or marker
        # seed from class-level / earlier helper methods is not needed: every read
        # path here is built from literals assigned inside the method itself.

    def resolve_all(self):
        hard, soft = set(), set()
        for stmt in split_statements(self.body):
            self._apply_assignments(stmt)
            self._apply_reads(stmt, hard, soft)
        return hard, soft

    def _apply_assignments(self, stmt):
        m = re.search(r"\b(?:String|(?:java\.io\.)?File)\s+(\w+)\s*=\s*(.+)$", stmt)
        if m:
            self.vars[m.group(1)] = self._resolve_expr(m.group(2).strip())

    def _apply_reads(self, stmt, hard, soft):
        def collect(expr, target):
            resolved = self._resolve_expr(expr)
            if isinstance(resolved, str) and resolved not in (TEMP, HOME, ABSOLUTE, UNKNOWN):
                target.add(resolved)

        # readSrc("rel") — the helper reads Paths.get(rel)
        for m in re.finditer(r"\breadSrc\((.+?)\)", stmt, re.S):
            collect(m.group(1), hard)
        # Files.readAllBytes / readString / readAllLines / exists
        for m in re.finditer(r"(?:java\.nio\.file\.)?Files\.(readAllBytes|readString|readAllLines|exists)\((.*?)\)", stmt, re.S):
            inner = balanced_paren(stmt, m.start(0) + m.group(0).find("("))
            collect(inner[1:-1], hard)
        # Files.copy(src, dst) — source is a hard read
        for m in re.finditer(r"(?:java\.nio\.file\.)?Files\.copy\((.*?)\)", stmt, re.S):
            inner = balanced_paren(stmt, m.start(0) + m.group(0).find("("))
            top = self._split_top_args(inner[1:-1])
            if top:
                collect(top[0], hard)
        # Files.walk(Paths.get(...))
        for m in re.finditer(r"(?:java\.nio\.file\.)?Files\.walk\((.*?)\)", stmt, re.S):
            inner = balanced_paren(stmt, m.start(0) + m.group(0).find("("))
            collect(inner[1:-1], hard)
        # FileInputStream(...)
        for m in re.finditer(r"(?:java\.io\.)?FileInputStream\((.*?)\)", stmt, re.S):
            inner = balanced_paren(stmt, m.start(0) + m.group(0).find("("))
            collect(inner[1:-1], hard)
        # new File("rel").length()/canRead()/exists()/isFile() — soft existence probe
        for m in re.finditer(r"new\s+(?:java\.io\.)?File\(([^)]*)\)\s*\.(?:length|canRead|exists|isFile|canWrite)\(\)", stmt):
            collect(m.group(1), soft)

    def _resolve_expr(self, expr):
        expr = expr.strip()
        # new File(<inner>)
        fm = re.match(r"new\s+(?:java\.io\.)?File\((.*)\)", expr, re.S)
        if fm:
            return self._resolve_expr(fm.group(1))
        # createTempDirectory(...) or ...createTempDirectory(...).toFile()
        if "createTempDirectory" in expr or "toFile()" in expr:
            return TEMP
        # System.getProperty("user.home")
        if "getProperty(\"user.home\")" in expr or "getProperty('user.home')" in expr:
            return HOME
        # Paths.get(a, b) multi-arg
        pg = re.match(r"(?:java\.nio\.file\.)?Paths\.get\((.*)\)", expr, re.S)
        if pg:
            args = self._split_top_args(pg.group(1))
            parts = []
            for a in args:
                r = self._resolve_expr(a)
                if r in (TEMP, HOME, ABSOLUTE, UNKNOWN):
                    return r
                parts.append(r)
            return "/".join(p for p in parts if p)
        # literal string
        sm = re.match(r'^"((?:[^"\\]|\\.)*)"$', expr)
        if sm:
            return sm.group(1)
        # var + "lit" or "lit" + var concat
        plus = re.match(r'^(.*?)\s*\+\s*(.+)$', expr, re.S)
        if plus:
            a, b = self._resolve_expr(plus.group(1)), self._resolve_expr(plus.group(2))
            if a in (TEMP, HOME, ABSOLUTE, UNKNOWN) or b in (TEMP, HOME, ABSOLUTE, UNKNOWN):
                # home-based: keep the repo-relative suffix as the path key
                suffix = b if a == HOME else (a if b == HOME else None)
                if suffix and isinstance(suffix, str) and suffix not in (TEMP, HOME, ABSOLUTE, UNKNOWN):
                    return suffix
                return a if isinstance(a, str) else b
            if isinstance(a, str) and isinstance(b, str):
                return a + b
        # bare variable
        vm = re.match(r'^(\w+)$', expr)
        if vm and vm.group(1) in self.vars:
            return self.vars[vm.group(1)]
        # x.toPath() where x is a File variable
        tp = re.match(r'^(\w+)\.toPath\(\)$', expr)
        if tp and tp.group(1) in self.vars:
            return self.vars[tp.group(1)]
        # absolute path literal
        if expr.startswith("/"):
            return ABSOLUTE
        return UNKNOWN

    @staticmethod
    def _split_top_args(text):
        """Split comma-separated top-level args (respecting parens and strings)."""
        args, depth, instr, cur = [], 0, False, ""
        for ch in text:
            if instr:
                cur += ch
                if ch == "\\":
                    pass
                elif ch == '"':
                    instr = False
                continue
            if ch == '"':
                instr = True
                cur += ch
            elif ch == "(":
                depth += 1
                cur += ch
            elif ch == ")":
                depth -= 1
                cur += ch
            elif ch == "," and depth == 0:
                args.append(cur.strip())
                cur = ""
            else:
                cur += ch
        if cur.strip():
            args.append(cur.strip())
        return args


def method_read_paths(body):
    """Return (hard_paths, soft_paths): paths read by the method, split by crash-risk.

    hard — Files.readAllBytes / readSrc / Files.copy(source) / Files.walk /
           FileInputStream: a missing file throws and crashes the gate.
    soft — new File(...).length()/canRead()/exists()/isFile(): a missing file
           returns false/0, never throws.
    """
    return PathResolver(body).resolve_all()


def classify_method(name, body):
    """Return ('MUST-WIRE', []) or ('EXCLUDED', [missing...]) for a diff method.

    Only HARD reads decide the verdict: a missing file passed to readAllBytes /
    readSrc / Files.copy / Files.walk / FileInputStream throws and crashes the
    gate, so such a method is genuinely unwireable. A soft existence probe
    (new File(...).canRead()/exists()) never throws on a missing file — those
    tests guard with an if (f.canRead()) skip, so they stay runnable; they are
    reported but do not exclude.
    """
    hard, soft = method_read_paths(body)
    missing = []
    for p in sorted(hard):
        if os.path.exists(os.path.join(REPO, p)):
            continue
        missing.append(p)
    if missing:
        return "EXCLUDED", missing
    return "MUST-WIRE", []


def main():
    verbose = "-v" in sys.argv or "--verbose" in sys.argv
    if not os.path.exists(TEST_FILE):
        print(f"ERROR: {TEST_FILE} not found", file=sys.stderr)
        return 2
    if not os.path.exists(GATE_FILE):
        print(f"ERROR: {GATE_FILE} not found", file=sys.stderr)
        return 2

    test_src = read_file(TEST_FILE)
    gate_src = read_file(GATE_FILE)
    bodies = find_method_bodies(test_src)
    main_tests = main_calls(test_src)
    gate_tests = gate_run_names(gate_src)

    diff = [t for t in main_tests if t not in gate_tests]
    if not diff:
        print("LOGIC_GATE_WIRING: OK — every main() test is wired into LogicGate.run()")
        return 0

    must_wire, excluded = [], []
    for name in diff:
        if name not in bodies:
            # not a test method (e.g. a helper or static import) — ignore
            continue
        hard, soft = method_read_paths(bodies[name])
        if name in UNWIREABLE:
            excluded.append((name, [UNWIREABLE[name]]))
            continue
        kind, missing = classify_method(name, bodies[name])
        if verbose:
            repo_hard = sorted(p for p in hard if os.path.exists(os.path.join(REPO, p)))
            print(f"  [{name}]")
            print(f"      reads : {sorted(repo_hard) if repo_hard else '(no disk reads — pure logic)'}")
            if missing:
                print(f"      missing: {missing}")
            soft_missing = sorted(p for p in soft
                                 if not os.path.exists(os.path.join(REPO, p)))
            if soft_missing:
                print(f"      soft-probe (missing, non-crashing): {soft_missing}")
        if kind == "EXCLUDED":
            excluded.append((name, missing))
        else:
            must_wire.append(name)

    print(f"main() test calls: {len(main_tests)}   gate run() entries: {len(gate_tests)}")
    print(f"diff (in main, missing from gate): {len(diff)}")
    print(f"  MUST-WIRE (reads only repo files / pure logic): {len(must_wire)}")
    print(f"  EXCLUDED  (reads a repo-missing file): {len(excluded)}")
    if excluded:
        print("\nEXCLUDED (known-unwireable, warn only):")
        for name, missing in excluded:
            print(f"  {name}: missing -> {missing[:4]}{'...' if len(missing) > 4 else ''}")
    if must_wire:
        print("\nMISSING WIRING — these methods are runnable but not in LogicGate.run():")
        for name in must_wire:
            print(f"  {name}")
        print(f"\nLOGIC_GATE_WIRING: FAIL — {len(must_wire)} runnable test(s) not wired")
        return 1
    print("\nLOGIC_GATE_WIRING: OK — all runnable diff methods are wired")
    return 0


if __name__ == "__main__":
    sys.exit(main())
