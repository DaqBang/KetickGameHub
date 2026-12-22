package com.ketick.gamehub.controller

import org.junit.Assert.*
import org.junit.Test

class EndpointTest {
    @Test fun localLiterals() {
        assertEquals("192.168.0.10", lanHost("192.168.0.10", 8765))
        assertEquals("fd00::5", lanHost("[fd00::5]", 65535))
        assertEquals("169.254.1.2", lanHost("169.254.1.2", 1))
    }

    @Test fun rejectInvalidDestinations() {
        for (host in listOf("localhost", "8.8.8.8", "127.0.0.1", "::1", "10.0.0.1/path", "10.0.0.1@host")) {
            assertThrows(IllegalArgumentException::class.java) { lanHost(host, 8765) }
        }
        for (port in listOf(0, -1, 65536)) {
            assertThrows(IllegalArgumentException::class.java) { lanHost("10.0.0.1", port) }
        }
    }
}
