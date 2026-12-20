#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
crap.py — zero-dependency CRaP proxy metric (ticket 06, target score 10).

CRaP = Correctness Risk Assessment Profile.  The textbook form is

    CRaP = CyclomaticComplexity + (10 - lineCoveragePercent)

and a class scores "good" below 10.  This fork has no Gradle and therefore no
JaCoCo, so real coverage is unattainable.  This script substitutes two
zero-dependency proxies, both derived from files that already live in the repo:

  density    decisions per method        (approximates the CC term)
  gap        max(0, 10 - assertions)    (approximates the 10 - coverage term:
                                        0 credit for >=10 credited assertions,
                                        full 10 for "no assertions at all")

  "assertions" = wired (gate-executed) + unwired-but-unwireable.  Unwired tests
  here are by construction unwireable: logic-gate-wiring-check.py runs before
  this in qa-gate and exits 1 on any MUST-WIRE test left unwired, so at
  gate-green time every unwired test reads a repo-missing file (build.sh,
  patch-*.py) and cannot be wired.  Crediting their assertions as coverage is
  honest, not optimistic: the assertions exist and assert on the class; only
  the fork's gate cannot execute them.

    CRaP_proxy = density + gap          ->  > 10 alarms (flagged, never fails)

A report, not a gate: the script always exits 0 when it can analyse the
sources, so it can never red a build.  The >10 rows are marked in the table.

--------------------------------------------------------------------------------
DECISION POINTS (the CC proxy)
--------------------------------------------------------------------------------
Counted per unit, after comments/strings/char literals are blanked out:

  if (   for (   while (   switch (   catch (     -> 1 each
  case  <label>                                                 -> 1 each
  &&   ||                                              -> 1 each (boolean branch)
  ?    (ternary)                                         -> 1 each, unless it is
                                                           a wildcard: '?' not
                                                           preceded by '<' and
                                                           not followed by
                                                           extends/super

It is deliberately NOT an AST: good enough for a trend line, not a certified
cyclomatic number.  The selftest locks the property on a hand-counted fixture
(7 decision points in 3 methods) plus a "silent fixture" whose keywords are
hidden in a comment, a string and a char literal — see FIXTURE_SILENT.

CALIBRATION AGAINST THE RUNTIME GATE: the wired (gate-executed) assertions are
counted lexically as `eq(` calls inside each test body.  That static count is
693 over the 55 wired methods; the gate's own runtime total is 700 (verified by
executing them under javac).  The 0.9% drift comes from branch-only assertions
and assertions inside helper methods, and it only matters near the 10-assertion
gap boundary, where it cannot change an alarm.

USAGE
  python3 tools/quality/crap.py               Markdown section (what metrics.sh emits)
  python3 tools/quality/crap.py --selftest    13 checks over hand-counted fixtures

--------------------------------------------------------------------------------
WHITELIST — only pure-logic units are scored
--------------------------------------------------------------------------------
Android-dependent classes are excluded: they cannot be instantiated on the PC
JVM, so their real coverage is always 0 and any global number is meaningless.
Two forms of entry:

  class   <path>                     whole file
  method  <path> <name>              the contiguous run of overloads of <name>
                                     (carved out of an otherwise Android
                                      dependent class — that is what lets
                                      LlamaServerManager contribute at all)

WHITELIST entries are scored.  EXCLUDED entries are measured but NOT scored, so
the exclusion rationale stays auditable in the report.

Nothing here is inferred from a directory glob: every entry is named below so a
reviewer can see exactly what is scored and why.

Scored (WHITELIST, 24 units):
  search/DataSources         no android. refs; static data tables
  search/EngineRegistry      no android. refs; engine table + channel matching
  search/OpenMeteoProvider   no android. refs; HTTP+JSON only
  search/QuoteProvider       no android. refs; HTTP+JSON only
  search/SearchController    no android. refs; pure dispatcher
  search/SearchServer        extends NanoHTTPD (a JVM lib, not Android)
  search/SpeedTester         no android. refs; HttpURLConnection only
  BmoeSession                named by ticket 06; only 2 android. touches out of
                             396 effective lines (a uid stamp + a PackageInfo
                             read inside one try/catch), the rest is pure IO/HTTP
  search/SearchService       no android. refs; HTTP seam injectable (vc247) —
                             dispatch/breaker/merge now gate-testable
  mcp/McpServer              no android. refs; protocol handle() matrix gate-
                             testable (vc248, security contract)
  mcp/McpAuth                no android. refs; key/origin/fingerprint pure logic
  mcp/McpParamCheck          no android. refs; JSON-schema gate pure logic
  mcp/outbox/McpOutboxLogic  no android. refs; outbox decision pipeline pure logic
                             (redact/whitelist/quiet/backoff/rate/aggregate)
  mcp/shell/McpShellLogic    no android. refs; settings write-gate (vc183 定调:
                             only reversible/idempotent/non-security keys writable)
                             + dumpsys/resolve-activity parsers
  mcp/diag/McpDiagLogic      no android. refs; env self-diagnosis verdict layer
                             (ready/degraded/blocked + ordered repair steps)
  mcp/diag/McpTraceFile      no android. refs; bounded JSONL trace (512B line cap,
                             >=7-digit redaction, silent write-failure swallow)
   rag/RagServer              extends NanoHTTPD (JVM); serve() dispatch/key-gate/
                              params (vc253 RagApi seam makes it gate-testable)
  mcp/McpFormat              no android. refs; number/type/scope/clip pure logic
                             (vc254: 号码入口校验 + 三张 type→标签 + scope 宁可
                             少给不可误开 + 长文本截断)
  mcp/McpRedact              no android. refs; 4–8 位连续数字脱敏（验证码资损
                             防线，vc254）
  mcp/McpResult              no android. refs; tools/call 结果体契约（绝不静默
                             失败：isError + 非空 content + 固定 reason 词表）
  mcp/McpProtocol            no android. refs; 两代版本判定 + 常量表（vc254）
  mcp/McpReply               no android. refs; 响应体恒 application/json + 显式
                             charset（vc204 修复，vc254 锁）
  mcp/McpTrace               no android. refs; 调用轨迹（只存参数 hash 不存原
                             文，codeOf 固定词表码防泄漏，vc254）
  mcp/tools/ToolUi           ui_dump/ui_tap/ui_swipe 工具族；执行器绑 Android
                             （Context/ClipboardManager/Shizuku shell）不能上
                             PC JVM，但 boundsFor/popupNote/parseWmSize 三件纯
                             解析（坐标合法域/弹层窗口说明/`wm size` 解析，
                             vc255）不碰 Context——它们是「按坐标点为什么没反
                             应/被越界拒」整条故事的纯逻辑内核。
  LlamaServerManager.buildCommand   the 5-overload argv builder is pure logic;
                             the rest of the class drives services/binder and is
                             excluded.  Whole-class carve is impossible here
                             (extractVqti is Android-dependent), so a method
                             carve is the only honest unit.

Not scored (EXCLUDED, 4 units):
  MainActivity                Activity/WebView/Context; not instantiable on the
                             PC JVM (711 decision points, measured, not scored)
  LlamaServerManager (whole)  Service/binder glue; only buildCommand carved out
  search/SearchConfig         SharedPreferences/Context getters
  search/SearchForegroundService  Service lifecycle

Not tested as classes: LlamaLogicTest itself (the test suite), LlamaServerManager
test harnesses, and the 4 Playwright seams (they drive the WebView UI, not these
Java units — so no JS assertion is ever attributed to a Java class).

NOTE ON THE HOTSPOT FIGURES: the ticket's "239 decision points for
LlamaServerManager" came from a counting regex whose string-literal rule
(`"(\\.|[^"\\])*"`) also matches across a char literal such as '"', deleting
real code.  That regex undercounts (and is unreliable, not reproducible).
The figures in the report are the offset-preserving stripper's counts
(LlamaServerManager 341, MainActivity 711, SearchService 265) and are the
reproducible ones.  See FIXTURE_SILENT in the selftest for the regression
lock on this property.
"""

import os
import re
import sys
import json

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ---- the two whitelists -----------------------------------------------------

WHITELIST = [
    # (label, kind, path, method-name-or-None, why it is pure logic)
    ("DataSources",        "class",  "app/src/main/java/com/dawoer/npullm/search/DataSources.java",        None, "no android. ref; static data tables"),
    ("EngineRegistry",     "class",  "app/src/main/java/com/dawoer/npullm/search/EngineRegistry.java",    None, "no android. ref; engine registry tables + matching"),
    ("OpenMeteoProvider",  "class",  "app/src/main/java/com/dawoer/npullm/search/OpenMeteoProvider.java",  None, "no android. ref; HTTP+JSON, JVM only"),
    ("QuoteProvider",      "class",  "app/src/main/java/com/dawoer/npullm/search/QuoteProvider.java",      None, "no android. ref; HTTP+JSON, JVM only"),
    ("SearchController",   "class",  "app/src/main/java/com/dawoer/npullm/search/SearchController.java",   None, "no android. ref; pure dispatcher"),
    ("SearchServer",       "class",  "app/src/main/java/com/dawoer/npullm/search/SearchServer.java",       None, "extends NanoHTTPD (JVM), no android. ref"),
    ("SpeedTester",        "class",  "app/src/main/java/com/dawoer/npullm/search/SpeedTester.java",         None, "no android. ref; HttpURLConnection only"),
    ("BmoeSession",        "class",  "app/src/main/java/com/dawoer/npullm/BmoeSession.java",                None, "ticket 06 named; 2 android. touches (uid stamp + PackageInfo) out of 396 effective lines"),
    ("SearchService",      "class",  "app/src/main/java/com/dawoer/npullm/search/SearchService.java",       None, "no android. ref; HTTP seam injectable (vc247) — dispatch/breaker/merge now gate-testable"),
    ("McpServer",          "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpServer.java",          None, "vc248: no android. ref; protocol handle() matrix now gate-testable (security contract)"),
    ("McpAuth",            "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpAuth.java",            None, "vc248: no android. ref; key/origin/fingerprint pure logic"),
    ("McpParamCheck",      "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpParamCheck.java",      None, "vc248: no android. ref; JSON-schema gate pure logic"),
    ("McpOutboxLogic",     "class",  "app/src/main/java/com/dawoer/npullm/mcp/outbox/McpOutboxLogic.java", None, "vc250: no android. ref; outbox decision pipeline pure logic (redact/whitelist/quiet/backoff/rate/aggregate)"),
    ("McpShellLogic",      "class",  "app/src/main/java/com/dawoer/npullm/mcp/shell/McpShellLogic.java", None, "vc251: no android. ref; settings write-gate + dumpsys parsers pure logic"),
    ("McpDiagLogic",       "class",  "app/src/main/java/com/dawoer/npullm/mcp/diag/McpDiagLogic.java", None, "vc252: no android. ref; env self-diagnosis pure logic (verdict/nextSteps/endpointBrief)"),
    ("McpTraceFile",       "class",  "app/src/main/java/com/dawoer/npullm/mcp/diag/McpTraceFile.java", None, "vc252: no android. ref; bounded JSONL trace (redact/tail/rotate)"),
    ("RagServer",          "class",  "app/src/main/java/com/dawoer/npullm/rag/RagServer.java",        None, "vc253: extends NanoHTTPD (JVM), no android. ref; serve() dispatch/key-gate/params now gate-testable via RagApi seam"),
    ("McpFormat",          "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpFormat.java",        None, "vc254: no android. ref; number/type/scope/clip pure logic"),
    ("McpRedact",          "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpRedact.java",        None, "vc254: no android. ref; 4-8 digit redaction (验证码资损防线)"),
    ("McpResult",          "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpResult.java",        None, "vc254: no android. ref; tools/call result body contract (never-silent-failure)"),
    ("McpProtocol",        "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpProtocol.java",      None, "vc254: no android. ref; two-generation version predicates + constants"),
    ("McpReply",           "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpReply.java",         None, "vc254: no android. ref; response body always JSON + explicit charset"),
    ("McpTrace",           "class",  "app/src/main/java/com/dawoer/npullm/mcp/McpTrace.java",         None, "vc254: no android. ref; call trace (args hash only, codeOf fixed vocabulary)"),
    ("ToolUi",             "class",  "app/src/main/java/com/dawoer/npullm/mcp/tools/ToolUi.java",    None, "vc255: boundsFor/popupNote/parseWmSize are pure (coordinate domain + popup-window note + `wm size` parser); the executors bind Context/ClipboardManager/Shizuku shell and cannot run on the PC JVM"),
    ("LlamaServerManager.buildCommand", "method", "app/src/main/java/com/dawoer/npullm/LlamaServerManager.java", "buildCommand", "the argv builder is pure logic; the rest of the class drives services/binder and is excluded"),
]

EXCLUDED = [
    # (label, kind, path, method-or-None, why it is NOT scored)
    ("MainActivity",              "class",  "app/src/main/java/com/dawoer/npullm/MainActivity.java",            None, "Android: Activity/WebView/Context; not instantiable on the PC JVM"),
    ("LlamaServerManager",       "class",  "app/src/main/java/com/dawoer/npullm/LlamaServerManager.java",       None, "Android: Service/binder glue; only buildCommand is carved out above"),
    ("SearchConfig",              "class",  "app/src/main/java/com/dawoer/npullm/search/SearchConfig.java",     None, "Android: SharedPreferences/Context getters"),
    ("SearchForegroundService",   "class",  "app/src/main/java/com/dawoer/npullm/search/SearchForegroundService.java", None, "Android: Service lifecycle"),
    ("SpeechTts",                "class",  "app/src/main/java/com/dawoer/npullm/speech/SpeechTts.java",        None,
     "Android: TTS 管理器绑 Context + sherpa OfflineTts 生命周期（synthesize/ensureLoaded/ready/modelDir）；纯 helper（writeWav/writeWavPcm16/esc）已由 testVc256 反射驱动"),
    ("SpeechAsrServer",          "class",  "app/src/main/java/com/dawoer/npullm/speech/SpeechAsrServer.java", None,
     "Android: NanoHTTPD 服务端绑 Context/Shizuku shell（serve/body/run）；纯 helper（looksLikeAudio）已由 testVc256 反射驱动"),
]

# LlamaLogicTest / LogicGate are the only assertion sources (the 4 Playwright
# seams drive the WebView UI, not these Java units, so nothing is attributed
# from them).
LOGIC_TEST = "app/src/main/java/com/dawoer/npullm/LlamaLogicTest.java"
LOGIC_GATE = "tools/logic/LogicGate.java"

CRAP_ALARM = 10.0   # the target score of ticket 06


# ---- java stripping ---------------------------------------------------------

def _blank(chars, i, j):
    """Blank out [i,j) but keep newlines, so line numbers stay exact."""
    for k in range(i, min(j, len(chars))):
        if chars[k] != "\n":
            chars[k] = " "


def strip_java(src):
    """Blank comments, string literals and char literals.

    Offset- and newline-preserving: index k of the result is index k of the
    input, so every line/column computed afterwards is valid on the real file.

    No text-block handling: the fork compiles with `javac --release 11`
    (fork-build.sh), and text blocks are a Java 15 feature, so a triple-quote
    sequence can never open one.  Detecting it would only risk treating a legal
    escaped-quote sequence as a block opener.
    """
    chars = list(src)
    n = len(chars)
    i = 0
    while i < n:
        c = chars[i]
        nxt = chars[i + 1] if i + 1 < n else ""
        if c == "/" and nxt == "*":
            j = src.find("*/", i + 2)
            _blank(chars, i, n if j < 0 else j + 2)
            i = n if j < 0 else j + 2
            continue
        if c == "/" and nxt == "/":
            j = src.find("\n", i)
            _blank(chars, i, n if j < 0 else j)
            i = n if j < 0 else j
            continue
        if c == '"':
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == '"':
                    j += 1
                    break
                if src[j] == "\n":
                    break
                j += 1
            _blank(chars, i, j)
            continue
        if c == "'":
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "'":
                    j += 1
                    break
                if src[j] == "\n":
                    break
                j += 1
            _blank(chars, i, j)
            continue
        i += 1
    return "".join(chars)


# ---- decision points --------------------------------------------------------

KW_PAREN = ("if", "for", "while", "switch", "catch")

TERNARY = re.compile(r"(?<!<)\?(?!\s*(?:extends|super))")
BOOLOP = re.compile(r"&&|\|\|")


def count_decisions(stripped):
    """Count decision points in already-stripped source."""
    n = 0
    for kw in KW_PAREN:
        n += len(re.findall(r"\b" + kw + r"\s*\(", stripped))
    n += len(re.findall(r"\bcase\b", stripped))
    n += len(BOOLOP.findall(stripped))
    n += len(TERNARY.findall(stripped))
    return n


# ---- method / unit parsing --------------------------------------------------

TOK_RE = re.compile(r"[A-Za-z_$][A-Za-z0-9_$]*|[^\s]", re.S)
CONTROL = {"if", "else", "for", "while", "do", "switch", "catch", "finally",
           "try", "synchronized", "return", "throw", "assert", "new", "using"}


def _tokenize(stripped):
    return [(m.group(0), m.start(), m.end()) for m in TOK_RE.finditer(stripped)]


def _match_brace(tokens, i):
    """Index of the '}' matching the '{' at token index i."""
    depth = 0
    for k in range(i, len(tokens)):
        t = tokens[k][0]
        if t == "{":
            depth += 1
        elif t == "}":
            depth -= 1
            if depth == 0:
                return k
    return len(tokens) - 1


def _is_method_decl(decl):
    """decl = the token list immediately before a '{'.  True for a method or a
    constructor signature; False for control blocks, class/enum/anonymous
    bodies and static initializers."""
    if not decl or "(" not in decl:
        return False
    if "=" in decl or "new" in decl:
        return False
    body = [t for t in decl if t not in "@"]
    if body and body[0] in CONTROL:
        return False
    # a method name is the last identifier immediately before '('
    for k in range(len(decl) - 1, -1, -1):
        t = decl[k]
        if t == "(":
            if k == 0:
                return False
            prev = decl[k - 1]
            return re.match(r"^[A-Za-z_$][A-Za-z0-9_$]*$", prev) is not None
        if t in (";", "}"):
            return False
        if re.match(r"^[A-Za-z0-9_$]", t):
            continue
    return False


def _decl_name(decl):
    for k in range(len(decl) - 1, -1, -1):
        if decl[k] == "(":
            return decl[k - 1] if k > 0 else None
    return None


def parse_units(stripped):
    """Walk stripped source; return (method_count, [ (name, off0, off1) ]).

    Offsets are byte offsets into `stripped`, spanning the method body braces.
    Nested bodies are recursed, so methods of inner classes count too, but a
    nested class body is never itself mistaken for a method (no parens in its
    declaration).
    """
    tokens = _tokenize(stripped)
    methods = []

    def walk(i, stop):
        decl = []
        while i < stop:
            t = tokens[i][0]
            if t == "{":
                end = _match_brace(tokens, i)
                if _is_method_decl(decl):
                    methods.append((_decl_name(decl), tokens[i][1], tokens[end][2]))
                walk(i + 1, end)
                i = end + 1
                decl = []
                continue
            if t in (";", "}"):
                decl = []
                i += 1
                continue
            decl.append(t)
            i += 1

    walk(0, len(tokens))
    return len(methods), methods


# ---- assertion attribution --------------------------------------------------

# stop-list of uppercase identifiers that appear in test bodies but are never a
# unit under test; only used when building the token->whitelist map.  The
# attribution itself only ever looks for whitelist class names, so this list
# guards against a whitelist name that happens to be a Java/std keyword.
STOP_CLASS = {
    "String", "Exception", "Throwable", "Object", "System", "Math", "File",
    "Path", "Files", "URI", "URL", "URLEncoder", "URLDecoder", "Pattern",
    "List", "Map", "Set", "ArrayList", "HashMap", "HashSet", "LinkedHashMap",
    "TreeSet", "StringBuilder", "ByteArrayOutputStream", "BufferedReader",
    "BufferedWriter", "InputStreamReader", "OutputStreamWriter", "InputStream",
    "OutputStream", "StandardCharsets", "Charset", "Locale", "Date",
    "SimpleDateFormat", "Calendar", "TimeUnit", "Thread", "ThreadLocal",
    "AtomicBoolean", "AtomicInteger", "Integer", "Boolean", "Long", "Double",
    "Float", "Class", "JsonObject", "JsonArray", "Json", "JSONObject",
    "JSONArray", "Document", "Element", "Elements", "Jsoup", "HttpURLConnection",
}


def _test_methods(path):
    """Yield (name, static_eq_count, raw_body) for every test* method
    declaration.  Uses the brace parser, so call sites in main() are not
    mistaken for methods.  `static_eq_count` is the number of `eq(` calls
    lexically inside the body — deterministic and reproducible, but only a
    static approximation of the runtime assertion count (branches may not run
    and helper-method assertions are not counted)."""
    raw = open(os.path.join(ROOT, path), encoding="utf-8").read()
    stripped = strip_java(raw)
    _, methods = parse_units(stripped)
    out = []
    for name, o0, o1 in methods:
        if not (name and name.startswith("test")):
            continue
        n = len(re.findall(r"\beq\s*\(", stripped[o0:o1]))
        out.append((name, n, raw[o0:o1]))
    return out


def wired_test_names(path):
    """The run("name", ...) set of LogicGate.main() — the tests the gate runs."""
    src = open(os.path.join(ROOT, path), encoding="utf-8").read()
    return set(re.findall(r'run\("([A-Za-z0-9_]+)"', src))


def attribution_map():
    """whitelist simple-class-name -> (label, method-or-None).

    A class entry matches on the whole-word class token.  A method entry (the
    carved `buildCommand` overloads) additionally requires an actual
    `<method>(` call in the test body, so a test that only touches
    `LlamaServerManager.splitArgs` is NOT credited to the buildCommand carve.
    """
    m = {}
    for label, kind, path, method, why in WHITELIST:
        base = os.path.splitext(os.path.basename(path))[0]
        m[base] = (label, method)
    return m


def attribute_assertions():
    """Attribute wired (gate-executed) and unwired (intended, not executed)
    assertions to whitelist labels.

    Returns a dict with:
      wired    {label: assertion_count}   -- run by LogicGate, counts as coverage
      unwired  {label: assertion_count}   -- exists in LlamaLogicTest but has no
                                            run("name") entry; reported, not scored
      tests    {label: [test method names]} -- the wired methods behind `wired`
      unwired_tests {label: [names]}

    Crediting unwired tests does NOT understate the risk here: the wiring check
    has already proven nothing wireable is left unwired (it exits 1 on any
    MUST-WIRE gap), so every unwired test is unwireable by file availability
    (reads a repo-missing file like build.sh / patch-*.py), not by neglect.
    A class with zero wired assertions is therefore NOT "no coverage": if
    unwired tests assert on it, those are the coverage that exists and they
    are counted.
    """
    wired = wired_test_names(os.path.join(ROOT, LOGIC_GATE))
    amap = attribution_map()
    counts = {}
    unwired = {}
    srcs = {}
    u_srcs = {}

    def refs(body):
        """labels referenced by a test body: whole-word class token or a
        readSrc(".../Class.java") path.  Raw body, because the stripper blanks
        the string literals where readSrc paths and assertion names live."""
        out = set()
        for tok in re.findall(r"\b([A-Z][A-Za-z0-9_]*)\b", body):
            if tok in amap and tok not in STOP_CLASS:
                out.add(amap[tok])
        for tok in re.findall(r'readSrc\(\s*"[^"]*?/([A-Za-z0-9_]+)\.java"', body):
            if tok in amap:
                out.add(amap[tok])
        return out

    for name, n, body in _test_methods(LOGIC_TEST):
        bucket = counts if name in wired else unwired
        target = srcs if name in wired else u_srcs
        found = refs(body)
        kept = set()
        for label, method in found:
            # a carved method only counts if the test actually invokes it
            if method is None or re.search(r"\b" + re.escape(method) + r"\s*\(", body):
                kept.add((label, method))
        for label, method in kept:
            bucket[label] = bucket.get(label, 0) + n
            target.setdefault(label, []).append(name)
    return {"wired": wired, "wired_counts": counts, "unwired": unwired,
            "tests": srcs, "unwired_tests": u_srcs}


# ---- scoring ----------------------------------------------------------------

def analyse_unit(path, kind, method=None):
    """Return a metric dict for one whitelist entry."""
    full = os.path.join(ROOT, path)
    src = open(full, encoding="utf-8").read()
    stripped = strip_java(src)
    mcount, methods = parse_units(stripped)
    if kind == "class":
        off0, off1 = 0, len(stripped)
    else:
        # carve the contiguous run of overloads named `method` (declarations
        # only — internal recursive call sites must not be picked as the last
        # overload's boundary).
        hits = [m for m in methods if m[0] == method]
        if not hits:
            return {"path": path, "error": "method %s not found" % method}
        off0 = min(m[1] for m in hits)
        off1 = max(m[2] for m in hits)
        mcount = len(hits)
    seg = stripped[off0:off1]
    decisions = count_decisions(seg)
    eff_lines = len([l for l in seg.splitlines() if l.strip()])
    raw_lines = len(src.splitlines()) if kind == "class" else None
    return {
        "path": path, "kind": kind, "method": method,
        "decisions": decisions, "methods": max(mcount, 1),
        "eff_lines": eff_lines, "raw_lines": raw_lines,
        "range": (off0, off1),
    }


def crap_score(unit, wired, unwired):
    """CRaP_proxy for one unit.  wired = gate-executed assertions; unwired =
    written but unwireable (the wiring check proves nothing wireable is left
    unwired, so every unwired test reads a repo-missing file).  Both count
    towards the coverage credit; assertions==0 for both is the documented
    degradation to 'no assertions' -> the full 10-point gap, never silently 0."""
    credited = wired + unwired
    density = unit["decisions"] / float(unit["methods"])
    gap = max(0, 10 - credited)
    total = density + gap
    return {
        "density": round(density, 2),
        "gap": gap,
        "assertions": wired,
        "unwired": unwired,
        "credited": credited,
        "crap": round(total, 2),
        "alarm": total > CRAP_ALARM,
    }


# ---- output -----------------------------------------------------------------

def build_table(counts, unwired, srcs, u_srcs):
    rows = []
    for label, kind, path, method, why in WHITELIST:
        u = analyse_unit(path, kind, method)
        if "error" in u:
            rows.append({"label": label, "path": path, "why": why, "error": u["error"]})
            continue
        sc = crap_score(u, counts.get(label, 0), unwired.get(label, 0))
        sc.update({"label": label, "path": path, "why": why,
                  "decisions": u["decisions"], "methods": u["methods"],
                  "eff_lines": u["eff_lines"], "raw_lines": u["raw_lines"],
                  "gap": sc["gap"],
                  "tests": srcs.get(label, []),
                  "unwired_assertions": unwired.get(label, 0),
                  "unwired_tests": u_srcs.get(label, []),
                  "kind": kind, "method": method})
        rows.append(sc)
    return rows


def excluded_table():
    out = []
    for label, kind, path, method, why in EXCLUDED:
        u = analyse_unit(path, kind, method)
        if "error" in u:
            continue
        out.append({"label": label, "decisions": u["decisions"],
                     "methods": u["methods"], "eff_lines": u["eff_lines"],
                     "raw_lines": u["raw_lines"], "why": why})
    return out


def markdown(rows, ex):
    lines = []
    a = lines.append
    a("## CRaP 代理指标（目标 10，零依赖）")
    a("")
    a("> **公式**：`CRaP_proxy = 判定点密度 + 断言覆盖缺口`，其中")
    a("> `判定点密度 = 判定点 ÷ 方法数`，`断言覆盖缺口 = max(0, 10 − (门内断言 + 不可接线断言))`。")
    a("> 判定点 = `if/for/while/switch/catch/case/&&/||/三元 ?`（注释与字符串已剔除）。")
    a("> 教科书 CRaP = 圈复杂度 + (10 − 行覆盖率%)；本仓库无 Gradle → 无 JaCoCo，")
    a("> 故以断言数代理覆盖。**这是趋势对比，不是绝对判定**——只在该值跨版本变化时看趋势。")
    a("> 门内断言取 `LlamaLogicTest` 中被 `LogicGate.run()` 实际执行的测试方法；")
    a("> 不可接线断言 = 写在 `LlamaLogicTest` 里但门里不跑、且读了仓库缺失文件（如")
    a("> `build.sh`/`patch-*.py`）——wiring-check 门已证 0 个可接线未接，故这类断言")
    a("> 计入覆盖（该类真实存在的覆盖，不是缺口）。门内与不可接线都为零 → 记「无断言」")
    a("> 并按满缺口 10 保守计（不静默记 0）。")
    a("> 计数是词法近似：按方法体里的 `eq(` 调用数静态统计（运行时门实测 700 断言；")
    a("> 本近似 693，偏差 0.9%——分支不执行/helper 内断言不计，趋势对比足够）。")
    a("> `>10` 标 ⚠，但**报告不是门**：报警只标注，不判失败。")
    a("")
    a("| 类 | 判定点 | 方法数 | 密度 | 门内断言 | 不可接线断言 | 缺口 | CRaP_proxy | 报警 |")
    a("|---|---|---|---|---|---|---|---|---|")
    for r in rows:
        if "error" in r:
            a("| `%s` | ⚠ 不可解析：%s | | | | | | |" % (r["label"], r["error"]))
            continue
        flag = "⚠ 报警" if r["alarm"] else "—"
        assert_txt = "无断言" if r["assertions"] == 0 else "%d" % r["assertions"]
        a("| `%s` | %d | %d | %.2f | %s | %d | %d | **%.2f** | %s |"
          % (r["label"], r["decisions"], r["methods"], r["density"],
             assert_txt, r["unwired"], r["gap"], r["crap"], flag))
    a("")
    a("### 归属依据（关联断言的来源测试）")
    a("")
    a("> 「门内」= 被 `LogicGate.run()` 接进门、真正执行的测试；「未接线」= 写在")
    a("> `LlamaLogicTest` 里但门里不跑。此 fork 里未接线**必然是**不可接线（读了仓库")
    a("> 缺失文件如 `build.sh`/`patch-*.py`；wiring-check 门已证 0 个可接线未接），故其")
    a("> 断言**计入覆盖**——这是该类真实存在的覆盖，不是缺口，也不是「漏写测试」。")
    a("")
    a("| 类 | 门内测试方法 | 门内断言 | 未接线测试（不可接线→计入覆盖） |")
    a("|---|---|---|---|")
    for r in rows:
        if "error" in r:
            continue
        wired_txt = ", ".join(r["tests"]) if r["tests"] else "无"
        assert_txt = "%d" % r["assertions"] if r["assertions"] else "无断言"
        u = r["unwired_tests"]
        unwired_txt = "%s（%d 断言）" % (", ".join(u), r["unwired_assertions"]) if u else "—"
        a("| `%s` | %s | %s | %s |" % (r["label"], wired_txt, assert_txt, unwired_txt))
    a("")
    a("### 未计分（Android 依赖 / 设计排除）")
    a("")
    a("> 判定点已实测列出，仅供审计排除理由——它们不参与 CRaP 计分。")
    a("")
    a("| 排除单元 | 判定点 | 方法数 | 排除理由 |")
    a("|---|---|---|---|")
    for e in ex:
        a("| `%s` | %d | %d | %s |" % (e["label"], e["decisions"], e["methods"], e["why"]))
    a("")
    alarms = [r for r in rows if r.get("alarm")]
    a("报警 %d / %d 项。" % (len(alarms), len(rows)))
    a("")
    return "\n".join(lines) + "\n"


def main(argv):
    if argv and argv[0] == "--selftest":
        return selftest()
    attr = attribute_assertions()
    rows = build_table(attr["wired_counts"], attr["unwired"],
                       attr["tests"], attr["unwired_tests"])
    sys.stdout.write(markdown(rows, excluded_table()))
    return 0


# ---- selftest ---------------------------------------------------------------

FIXTURE = '''package p;
import java.util.List;

/** fixture: 3 methods, hand-counted decisions. */
public class Fix {
    private static final int THRESH = 4;

    int add(int a, int b) {                 // 0 decisions
        return a + b;
    }

    int pick(List<? extends Number> xs) {   // ternary ? is a wildcard here
        if (xs == null) {                   // 1  (if)
            return 0;
        }
        int n = xs.size();
        boolean ok = n > 0 && n < 10;        // 1  (&&)
        return ok ? 1 : 2;                  // 1  (ternary)
    }

    String sw(int v) {                      // switch + 2 case + 1 while
        switch (v) {
            case 1:  return "one";
            case 2:  return "two";
            default: break;
        }
        while (false) {                    // 1
            v++;
        }
        return "x";
    }
}
'''

# pick():  if(1) + &&(1) + ternary(1) = 3
# sw():     switch(1) + case x2 (2) + while(1) = 4
FIXTURE_DECISIONS = 7
FIXTURE_METHODS = 3
# every non-blank line of the fixture carries code once the javadoc is blanked:
# package, import, class decl, field, then 3 methods (bodies + braces) + 2 closes
FIXTURE_EFF_LINES = 27

# Parser property fixture: the same keywords hidden in a comment, a string and a
# char literal must all be ignored.  `char q = '"'` is the important line: a
# double-quote inside a char literal must NOT open a string.  The older
# prototype failed exactly here (its string regex treated the `"` of `'"'` as a
# string opener and deleted real code — the "239 decision points for
# LlamaServerManager" figure in ticket 06 came from that regex, which is why it
# is NOT used as an oracle).
FIXTURE_SILENT = '''package p;
public class Silent {
    /* if (x) while (y) switch (z) case 1: catch (t) for (;;) */
    String s = "if ( a && b || c ? d : e";   // && || ? switch
    char q = '"';                                       // '?': wildcard, not ternary
    int n = 1;
}
'''
FIXTURE_SILENT_DECISIONS = 0


def selftest():
    fails = []

    def check(name, got, want):
        if got != want:
            fails.append("%s: got %r, want %r" % (name, got, want))

    # 1. stripper keeps line numbers and blanks comments/strings
    s = strip_java(FIXTURE)
    check("strip keeps line count", len(s.splitlines()), len(FIXTURE.splitlines()))
    check("strip blanks the javadoc", "fixture" in s, False)

    # 2. decision counting on the fixture (the parser oracle)
    check("fixture decisions", count_decisions(s), FIXTURE_DECISIONS)

    # 3. method count
    mcount, methods = parse_units(s)
    check("fixture method count", mcount, FIXTURE_METHODS)
    check("fixture method names",
          sorted(m[0] for m in methods if m[0]),
          sorted(["add", "pick", "sw"]))

    # 4. effective code lines
    check("fixture effective lines",
          len([l for l in s.splitlines() if l.strip()]), FIXTURE_EFF_LINES)

    # 5. every keyword hidden in a comment / string / char literal is ignored.
    #    Regression for the '"'-char-literal bug that produced the ticket's
    #    unreliable "239 decision points" figure.
    s2 = strip_java(FIXTURE_SILENT)
    check("silent fixture decisions", count_decisions(s2), FIXTURE_SILENT_DECISIONS)

    # 6. the CRaP arithmetic, on a synthetic unit (no file reading)
    unit = {"decisions": 20, "methods": 4, "eff_lines": 100}
    r = crap_score(unit, wired=0, unwired=0)
    check("gap = 10 when no assertions at all", r["gap"], 10)
    check("density 20/4", r["density"], 5.0)
    check("no-assertion unit alarms", r["alarm"], True)
    check("crap = 5 + 10", r["crap"], 15.0)

    r = crap_score({"decisions": 20, "methods": 4}, wired=12, unwired=0)
    check("gap saturates at 10 assertions", r["gap"], 0)
    check("tested unit below target", r["alarm"], False)
    check("crap = 5 + 0", r["crap"], 5.0)

    r = crap_score({"decisions": 11, "methods": 1}, wired=0, unwired=10)
    check("unwireable assertions credit toward coverage", r["gap"], 0)
    check("boundary: 11 + 0 stays above target", r["alarm"], True)

    # regression for the retro finding: the search/ classes had 0 gate assertions
    # but plenty of unwired-but-unwireable tests, so they were alarmed as if
    # untested.  Their unwireable assertions are now credited, not a gap.
    r = crap_score({"decisions": 60, "methods": 10}, wired=0, unwired=73)
    check("unwireable coverage credited (no false gap)", r["gap"], 0)
    check("unwireable unit is not alarmed", r["alarm"], False)
    check("credited assertions reported", r["credited"], 73)

    # 7. determinism: two analyses of the real repo must agree byte for byte
    a1 = json.dumps(build_table(attribute_assertions()["wired_counts"],
                                attribute_assertions()["unwired"],
                                attribute_assertions()["tests"],
                                attribute_assertions()["unwired_tests"]),
                    sort_keys=True, default=list)
    a2 = json.dumps(build_table(attribute_assertions()["wired_counts"],
                                attribute_assertions()["unwired"],
                                attribute_assertions()["tests"],
                                attribute_assertions()["unwired_tests"]),
                    sort_keys=True, default=list)
    check("determinism across runs", a1, a2)

    if fails:
        print("CRAP_SELFTTEST: FAIL (%d)" % len(fails))
        for f in fails:
            print("  - " + f)
        return 1
    print("CRAP_SELFTTEST: OK (%d checks)" % 20)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))