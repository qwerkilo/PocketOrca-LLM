package com.dawoer.npullm;

/**
 * Fork JVM logic gate (ticket 02+): runs the fixture-independent subset of the
 * upstream LlamaLogicTest suite plus this fork's own testVcNNN methods, on the
 * PC JVM under the build's classpath (android.jar + deps + test-libs/org-json.jar).
 *
 * Why not the whole suite: the rest of LlamaLogicTest reads author-machine files
 * this repo does not ship (patch-vc*.py, app.js.pristine, root build.sh /
 * build-verify.sh) — those are not part of the published v1.5.5 source. The
 * methods here are the pure-logic ones (command building, splitArgs, ring buffer,
 * streamers, bmoe, mem alarm, quant whitelist). Each call is wrapped so one
 * throwing test cannot abort the rest.
 *
 * Same package as LlamaLogicTest to reach its package-private test methods and
 * the shared pass/fail counters.
 */
public final class LogicGate {
    interface ThrowingRunnable { void run() throws Exception; }

    private static void run(String name, ThrowingRunnable r) {
        try {
            r.run();
        } catch (Throwable t) {
            LlamaLogicTest.fail++;
            System.out.println("FAIL " + name + " threw " + t);
        }
    }

    public static void main(String[] args) throws Exception {
        run("testBuildCommand", () -> LlamaLogicTest.testBuildCommand());
        run("testUnifiedParams", () -> LlamaLogicTest.testUnifiedParams());
        run("testHtpEnvOverlay", () -> LlamaLogicTest.testHtpEnvOverlay());
        run("testSplitArgs", () -> LlamaLogicTest.testSplitArgs());
        run("testQuantWhitelist", () -> LlamaLogicTest.testQuantWhitelist());
        run("testRingBuffer", () -> LlamaLogicTest.testRingBuffer());
        run("testChatStreamerDelta", () -> LlamaLogicTest.testChatStreamerDelta());
        run("testChatStreamerStats", () -> LlamaLogicTest.testChatStreamerStats());
        run("testRamLabel", () -> LlamaLogicTest.testRamLabel());
        run("testRebornAction", () -> LlamaLogicTest.testRebornAction());
        run("testTempGuard", () -> LlamaLogicTest.testTempGuard());
        run("testBmoeProtocol", () -> LlamaLogicTest.testBmoeProtocol());
        run("testBmoeBuildCommand", () -> LlamaLogicTest.testBmoeBuildCommand());
        run("testBmoeShardHelpers", () -> LlamaLogicTest.testBmoeShardHelpers());
        run("testBmoePromptFromMessages", () -> LlamaLogicTest.testBmoePromptFromMessages());
        run("testBmoeResolvePath", () -> LlamaLogicTest.testBmoeResolvePath());
        run("testVc91SleepIdle", () -> LlamaLogicTest.testVc91SleepIdle());
        run("testVc91MemAlarm", () -> LlamaLogicTest.testVc91MemAlarm());
        run("testVc98Dma64Pin", () -> LlamaLogicTest.testVc98Dma64Pin());
        run("testVc99C1C2", () -> LlamaLogicTest.testVc99C1C2());
        run("testVc99C1Media", () -> LlamaLogicTest.testVc99C1Media());
        run("testVc99Mmproj", () -> LlamaLogicTest.testVc99Mmproj());
        run("testVc108GgufStrSpec", () -> LlamaLogicTest.testVc108GgufStrSpec());
        run("testVc135SearxngSchema", () -> LlamaLogicTest.testVc135SearxngSchema());
        run("testVc221r2", () -> LlamaLogicTest.testVc221r2());
        run("testVc224", () -> LlamaLogicTest.testVc224());
        run("testVc226", () -> LlamaLogicTest.testVc226());
        run("testVc236WsOutcomes", () -> LlamaLogicTest.testVc236WsOutcomes());
        run("testVc237SerpQuality", () -> LlamaLogicTest.testVc237SerpQuality());
        run("testVc238BaiduRetry", () -> LlamaLogicTest.testVc238BaiduRetry());
        run("testVc239SearchNeverThrows", () -> LlamaLogicTest.testVc239SearchNeverThrows());
        run("testVc240CleanQuery", () -> LlamaLogicTest.testVc240CleanQuery());
        run("testVc242ReasoningEffort", () -> LlamaLogicTest.testVc242ReasoningEffort());
        run("testVc243EffortClamp", () -> LlamaLogicTest.testVc243EffortClamp());
        run("testVc244Dspark", () -> LlamaLogicTest.testVc244Dspark());
        run("testVc245UrlScheme", () -> LlamaLogicTest.testVc245UrlScheme());
        run("testVc246SecurityContracts", () -> LlamaLogicTest.testVc246SecurityContracts());
        run("testVc246StartSpec", () -> LlamaLogicTest.testVc246StartSpec());
        run("testVc247SearchFetcher", () -> LlamaLogicTest.testVc247SearchFetcher());
        run("testVc248McpProtocol", () -> LlamaLogicTest.testVc248McpProtocol());
        run("testVc249StructuredProviders", () -> LlamaLogicTest.testVc249StructuredProviders());
        run("testVc250McpOutbox", () -> LlamaLogicTest.testVc250McpOutbox());
        run("testVc251McpShell", () -> LlamaLogicTest.testVc251McpShell());
        run("testVc252McpDiag", () -> LlamaLogicTest.testVc252McpDiag());
        run("testVc253RagServer", () -> LlamaLogicTest.testVc253RagServer());
        run("testVc254McpDataLayer", () -> LlamaLogicTest.testVc254McpDataLayer());
        run("testVc255ToolUi", () -> LlamaLogicTest.testVc255ToolUi());
        run("testVc256SpeechAudio", () -> LlamaLogicTest.testVc256SpeechAudio());
        run("testVc276BridgeArgCount", () -> LlamaLogicTest.testVc276BridgeArgCount());
        // testVc213 (upstream v1.5.6 版): 读 App 源码断言 MCP key 重置/tts_speak/messages_send，
        // 全部是仓内文件，可运行 → 接线（vc212/261 读仓外 vendor 产物，见 wiring-check UNWIREABLE）。
        run("testVc213", () -> LlamaLogicTest.testVc213());
        // ---- upstream v1.5.6 测试（合并自 3109b55，与本 fork 同名但后缀不同，不冲突）----
        run("testVc246", () -> LlamaLogicTest.testVc246());
        run("testVc247", () -> LlamaLogicTest.testVc247());
        run("testVc248", () -> LlamaLogicTest.testVc248());
        run("testVc249", () -> LlamaLogicTest.testVc249());
        run("testVc250", () -> LlamaLogicTest.testVc250());
        run("testVc251", () -> LlamaLogicTest.testVc251());
        run("testVc254", () -> LlamaLogicTest.testVc254());
        run("testVc256", () -> LlamaLogicTest.testVc256());
        run("testVc257", () -> LlamaLogicTest.testVc257());
        // testVc261 读 author-machine vendor-litert/classes.jar（不在仓库）→ 自动 EXCLUDED（warn only）
        run("testVc262", () -> LlamaLogicTest.testVc262());
        run("testVc263", () -> LlamaLogicTest.testVc263());
        run("testVc264", () -> LlamaLogicTest.testVc264());
        // testVc265 读 author-machine run-jvm-test.sh（不在仓库）→ 自动 EXCLUDED（warn only）
        run("testVc269", () -> LlamaLogicTest.testVc269());
        run("testVc270", () -> LlamaLogicTest.testVc270());
        run("testVc271", () -> LlamaLogicTest.testVc271());
        run("testVc272", () -> LlamaLogicTest.testVc272());
        run("testVc273", () -> LlamaLogicTest.testVc273());
        run("testVc274", () -> LlamaLogicTest.testVc274());
        run("testVc275", () -> LlamaLogicTest.testVc275());
        // ticket 01 wiring: the fixture-independent methods that read only repo files
        // (or are pure logic) but were missing from the run() list — they were in
        // main() so they never executed in the build gate. Dual-wiring rule (#555):
        // both lists must carry a test; tools/logic-gate-wiring-check.py enforces it.
        run("testCpuProfileExec", () -> LlamaLogicTest.testCpuProfileExec());
        run("testExecEnvPolicy", () -> LlamaLogicTest.testExecEnvPolicy());
        run("testBmoeLibClosure", () -> LlamaLogicTest.testBmoeLibClosure());
        run("testMtpProfile", () -> LlamaLogicTest.testMtpProfile());
        run("testVc91MtpCtxFollowsUi", () -> LlamaLogicTest.testVc91MtpCtxFollowsUi());
        run("testVc101MicPermission", () -> LlamaLogicTest.testVc101MicPermission());
        run("testVc109PrefillWalls", () -> LlamaLogicTest.testVc109PrefillWalls());
        run("testVc113MoeCompat", () -> LlamaLogicTest.testVc113MoeCompat());
        run("testVc118Batch1", () -> LlamaLogicTest.testVc118Batch1());
        run("testVc125Fixes", () -> LlamaLogicTest.testVc125Fixes());
        run("testVc129", () -> LlamaLogicTest.testVc129());
        run("testVc134PageStructure", () -> LlamaLogicTest.testVc134PageStructure());
        run("testVc138", () -> LlamaLogicTest.testVc138());
        run("testVc147", () -> LlamaLogicTest.testVc147());
        run("testVc152", () -> LlamaLogicTest.testVc152());
        run("testVc165", () -> LlamaLogicTest.testVc165());
        run("testVc166", () -> LlamaLogicTest.testVc166());
        run("testVc175", () -> LlamaLogicTest.testVc175());
        System.out.println("\nLOGIC_GATE_RESULT: " + LlamaLogicTest.pass + " passed, "
                + LlamaLogicTest.fail + " failed");
        if (LlamaLogicTest.fail > 0) System.exit(1);
    }
}
