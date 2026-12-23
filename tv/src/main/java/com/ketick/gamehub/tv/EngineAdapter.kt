package com.ketick.gamehub.tv

enum class EngineState { IDLE, STARTING, ACTIVE, PAUSED, DISPOSED }

interface EngineAdapter {
    fun available(): Boolean
    fun launch(id: Int)
    fun pause()
    fun resume()
    fun move(id: Int, x: Int, y: Int)
    fun stop(id: Int)
    fun dispose()
}

// Only the launcher owns a session. An id here identifies one child activity, never a player.
class ArenaAdapter(
    private val supported: () -> Boolean,
    private val start: (Int) -> Unit,
    private val deliver: (Int, Int) -> Unit,
    private val close: () -> Unit,
    private val notify: (Int, String) -> Unit
) : EngineAdapter {
    var state = EngineState.IDLE
        private set
    var generation = 0
        private set

    override fun available() = state == EngineState.IDLE && supported()

    override fun launch(id: Int) {
        if (id <= generation || !available()) return notify(id, "failed")
        generation = id
        state = EngineState.STARTING
        try {
            start(id)
        } catch (_: RuntimeException) {
            ended(id, true)
        }
    }

    fun ready(id: Int) {
        if (id != generation || state != EngineState.STARTING) return
        state = EngineState.ACTIVE
        notify(id, "active")
    }

    override fun pause() {
        if (state != EngineState.ACTIVE) return
        state = EngineState.PAUSED
        deliver(0, 0)
        notify(generation, "paused")
    }

    override fun resume() {
        if (state != EngineState.PAUSED) return
        state = EngineState.ACTIVE
        notify(generation, "active")
    }

    override fun move(id: Int, x: Int, y: Int) {
        if (id == generation && state == EngineState.ACTIVE && x in -100..100 && y in -100..100)
            deliver(x, y)
    }

    fun ended(id: Int, failed: Boolean) {
        if (generation != id || state == EngineState.IDLE || state == EngineState.DISPOSED) return
        state = EngineState.IDLE
        notify(id, if (failed) "failed" else "closed")
    }

    override fun stop(id: Int) {
        if (generation != id || state == EngineState.IDLE || state == EngineState.DISPOSED) return
        close()
        ended(id, false)
    }

    override fun dispose() {
        stop(generation)
        state = EngineState.DISPOSED
    }
}

// Read on the Godot rendering thread. Keep coordinates and their monotonic expiry atomic.
class StickSample {
    private data class Sample(val value: Int, val at: Long)
    @Volatile private var last = Sample(0, -1000)
    fun update(x: Int, y: Int, now: Long) {
        if (x in -100..100 && y in -100..100) last = Sample((x + 100) * 256 + y + 100, now)
    }
    fun read(now: Long): Int {
        val sample = last
        return if (now - sample.at in 0L..300L) sample.value else 0
    }
}
