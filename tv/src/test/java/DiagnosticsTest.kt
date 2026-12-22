package com.ketick.gamehub

import org.junit.Assert.assertEquals
import org.junit.Test

class DiagnosticsTest {
    @Test fun redactionUsesExactCodesOnly() {
        for (raw in listOf(null, "token=" + "a".repeat(64), "123456", "game\nPIN", "192.168.1.1", "Ana"))
            assertEquals("unknown", Diagnostics.safeCode(raw))
        assertEquals("transport", Diagnostics.safeCode("transport"))
    }

    @Test fun cpuUsesOneCoreAsOneHundredPercent() {
        assertEquals(25L, Diagnostics.cpuPercent(1250, 5000))
        assertEquals(200L, Diagnostics.cpuPercent(10000, 5000))
        assertEquals(0L, Diagnostics.cpuPercent(20, 0))
    }
}
