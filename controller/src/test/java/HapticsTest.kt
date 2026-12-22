package com.ketick.gamehub.controller

import org.junit.Test
import org.junit.Assert.assertEquals

class HapticsTest {
    @Test fun durationModes() {
        assertEquals(0L, pulseDuration(40, 0))
        assertEquals(20L, pulseDuration(40, 1))
        assertEquals(40L, pulseDuration(40, 2))
    }

    @Test fun bounds() {
        assertEquals(0L, pulseDuration(-1, 2))
        assertEquals(1000L, pulseDuration(Int.MAX_VALUE, 2))
        assertEquals(0L, pulseDuration(100, 9))
    }
}
