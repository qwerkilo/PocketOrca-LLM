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
        System.out.println("\nLOGIC_GATE_RESULT: " + LlamaLogicTest.pass + " passed, "
                + LlamaLogicTest.fail + " failed");
        if (LlamaLogicTest.fail > 0) System.exit(1);
    }
}
