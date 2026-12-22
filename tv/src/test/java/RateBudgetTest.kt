package com.ketick.gamehub.tv

import org.junit.Assert.*
import org.junit.Test
import java.util.concurrent.Executors

class RateBudgetTest {
    @Test fun burstRefillAndClockRegression() {
        val budget = RateBudget(2.0, 2.0)
        val now = System.nanoTime()
        assertTrue(budget.allow(now))
        assertTrue(budget.allow(now))
        assertFalse(budget.allow(now - 1))
        assertFalse(budget.allow(now + 499_999_999))
        assertTrue(budget.allow(now + 500_000_000))
        assertFalse(budget.allow(now + 500_000_000))
    }

    @Test fun concurrentBurstCannotOverspend() {
        val budget = RateBudget(1.0, 80.0)
        val now = System.nanoTime()
        val pool = Executors.newFixedThreadPool(8)
        try {
            val counts = List(8) { pool.submit<Int> { (1..100).count { budget.allow(now) } } }
            assertEquals(80, counts.sumOf { it.get() })
        } finally {
            pool.shutdownNow()
        }
    }
}
