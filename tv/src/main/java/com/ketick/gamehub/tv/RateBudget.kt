package com.ketick.gamehub.tv

/** Monotonic token bucket; safe for concurrent WebSocket decoder threads. */
internal class RateBudget(private val rate: Double, private val burst: Double) {
    private var tokens = burst
    private var last = System.nanoTime()
    @Synchronized fun allow(now: Long = System.nanoTime()): Boolean {
        val elapsed = (now - last).coerceAtLeast(0L) / 1_000_000_000.0
        tokens = (tokens + elapsed * rate).coerceAtMost(burst)
        last = maxOf(last, now)
        if (tokens < 1.0) return false
        tokens -= 1.0
        return true
    }
}
