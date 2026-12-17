package com.dawoer.npullm;

/**
 * Fork-only instrumentation loader (built ONLY with FORK_GADGET=1, never shipped):
 * loads the frida-gadget native lib inside the main process so a frida client can
 * attach over loopback without root. Inert on clean builds (lib absent, load fails
 * and is swallowed). MainActivity.onCreate calls load() as its first statement.
 */
public final class FridaGadget {
    private FridaGadget() { }

    public static void load() {
        try {
            System.loadLibrary("frida-gadget");
        } catch (Throwable ignored) {
            // not an instrumented build; never let this disturb normal startup
        }
    }
}
