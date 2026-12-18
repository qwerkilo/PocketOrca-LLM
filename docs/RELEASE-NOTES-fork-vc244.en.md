# PocketOrca-LLM fork v1.5.5 (vc244) Release Notes

This build is a **fork rebuild from the official v1.5.5 source** (ADR-0001/0002), not a patch of the official APK: Java compiled from source, assets from the repository files, native libraries copied verbatim from the official APK, resources generated from the repo's `res/` (ADR-0006), signed with our own certificate (ADR-0005). Version 1.5.5, build vc244.

## 1. Build & signing

- **Self-contained hybrid whole-package build** (`scripts/fork-build.sh`): one command produces an installable APK, gated by a PC-JVM logic gate (LogicGate); builds are reproducible (same input -> identical SHA-256 twice).
- **Own signing certificate**: it differs from the official package. Uninstall the official v1.5.5 (`com.dawoer.npullm`) before installing this fork; in-app data is cleared, model files on external storage are unaffected.
- Artifact: `PocketOrca-LLM-v1.5.5-fork-vc244.apk`, 128,869,740 bytes, SHA-256 `5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b`.

## 2. UI: full glass-terminal rebuild (tickets 07–13, ADR-0003/0007)

- All 11 pages (Server / Chat / Settings / Search / CLI / RAG / Speech / ASR / MCP / Services hub / Outbox) rebuilt in the **Glass Terminal** visual system: neutral ink-grey ramp + single green accent (`#34d399`), card radius, inline telemetry stats, three text roles.
- Device-dashboard concept: real SoC/NPU state (telemetry, startup command preview) is the interface protagonist.
- Command preview shows **only `[cmd]` lines that really appeared in the engine log** — never synthesized from config (ADR-0007).
- Site-wide usability audit: usable from 360px, both light/dark themes, touch targets >=44px, respects `prefers-reduced-motion`, red only for stop/error, gradient only on the single primary CTA (66 combos: 0 hard / 8 soft).

## 3. Chat

- **Real thinking stream** (vc233/234): `reasoning_content` deltas flow into a dedicated collapsible `.think` block (head row with label + live word count + chevron, `role=button`), tap to minimize/expand, collapse never loses content; body chunks still go to the body span, thinking never mixes into the body.
- **Markdown rendering** (vc235): body and thinking both go through a self-contained DOM-safe renderer (`createElement` + `textContent`, no `innerHTML` — model output is untrusted), supporting `###` headings / **bold** / *italic* / inline code / lists / quotes / fenced code / `---` rules / links (links via the native bridge, not `location.href`).
- **Thinking strength, 6 levels** (vc241–243): the binary "deep thinking" switch became a 6-segment control **Off / Low / Medium / High / XHigh / Max** (`off`/`low`/`medium`/`high`/`xhigh`/`max`). `chat_template_kwargs.reasoning_effort` takes effect immediately without restarting the engine; the server command `--reasoning-effort <level>` is the fallback (never on the bmoe path); the level is persisted.
- **Auto-mapping a model-unsupported level** (vc243): when a model's Jinja accepts only some levels (e.g. high/low), picking "Max" used to return HTTP 400 — the app now learns the supported set from the error, clamps to the highest supported level and re-sends the same turn, showing "auto-mapped to X" instead of failing.
- Thinking-only turns show "(thinking N chars)"; the thinking block stays after the turn.

## 4. Web-search fixes (vc236–240)

- **Distinguish "no results" from a real failure** (vc236): success-but-0-results / engine error / timeout each get a persistent note with the real reason, no longer a blanket "no matching results".
- **Fix the quality gate and baidu parser** (vc237): when a CJK query's whole word misses, fall back to checking 2-char CJK bigrams (real SERPs are no longer rejected wholesale); when baidu mobile SERP `data-log` has no `mu`, fall back to the first block anchor.
- **Bounded baidu re-fetch** (vc238): occasional 200 meta-refresh redirects returned 0 blocks — now retries up to 3 times (250ms backoff) when parsing yields nothing, and only reports a parse failure if all 3 land on a non-SERP page.
- **Isolate a throwing engine + surface the native error** (vc239): one throwing engine no longer sinks the whole search; the bubble shows the `o.err` text persistently.
- **Query cleaning** (vc240): conversational questions (e.g. "do you know Kamen Rider Revice?") get tokenized by Bing onto the frame word ("you") returning junk — the conversational shell is now stripped before searching, and real hits come back (Baidu Baike, bilibili).

## 5. DSpark (vc244)

- New **dspark** engine profile (mirrors the existing mtp speculative-decoding slot): startup command `--spec-type draft-dspark --spec-draft-model <drafter>` (+ optional confidence `--spec-draft-p-min <0–1>`, off by default).
- **Drafter file management**: pick a GGUF on the Server page (native file browser), name/size/mtime shown, path persisted and carried through the reborn relaunch.
- Requires a DeepSeek-V4-family model (e.g. the `dspark-...Q8_0.gguf` drafter for V4-Flash); without a drafter the dspark profile fails fast with a clear message instead of running empty.

## 6. Behavior fixes (tickets 02–04, ADR-0004)

- Inject `--alias <model basename>` on exec profiles (vc224).
- Reference-source block under web-search answers (vc225).
- 20s search wait + "searching…" send-button feedback + 3s native timeouts (vc226).

## Install

Download `PocketOrca-LLM-v1.5.5-fork-vc244.apk`

- Android 12+, arm64. **Different certificate from official v1.5.5**: uninstall the official `com.dawoer.npullm` first, then install this fork; in-app data is cleared, model files on external storage are unaffected.
- Size 128,869,740 bytes; SHA-256 `5aba0136c42b01c895bbf42f25d7e93fbea39d202d19b8e74db539add8eac24b`.
- After installing, confirm version 1.5.5 (build vc244) in Settings. If a service was running before the upgrade, stop and start each service once on the Server page.

GitHub: https://github.com/qwerkilo/PocketOrca-LLM
