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

    var cause: EngineFailure? = null
        private set

    fun fail(id: Int, reason: EngineFailure) {
        if (generation != id || state !in listOf(EngineState.STARTING, EngineState.ACTIVE, EngineState.PAUSED)) return
        cause = reason
        ended(id, true)
    }

    fun expireStartup() {
        if (state != EngineState.STARTING) return
        close()
        fail(generation, EngineFailure.TIMEOUT)
    }

    override fun available() = state == EngineState.IDLE && supported()

    override fun launch(id: Int) {
        cause = null
        if (id <= generation || !available()) return notify(id, "failed")
        generation = id
        state = EngineState.STARTING
        try {
            start(id)
        } catch (_: RuntimeException) {
            fail(id, EngineFailure.UNKNOWN)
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
        if (failed && cause == null) cause = EngineFailure.CHILD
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

// Slot assignment lives in the TV session layer. Never accept a player id from the wire.
class KartSamples {
    private val values = IntArray(8)
    private val updated = LongArray(8)

    @Synchronized fun update(slot: Int, packed: Int, at: Long) {
        if (slot !in values.indices || at < updated[slot] || !valid(packed)) return
        updated[slot] = at
        values[slot] = packed
    }

    @Synchronized fun read(slot: Int, now: Long): Int =
        if (slot in values.indices && now - updated[slot] in 0L..250L) values[slot] else 0

    @Synchronized fun clear(now: Long) {
        values.fill(0)
        updated.fill(now)
    }

    companion object {
        // Zero means disconnected or expired. Connected values encode steering and pedal.
        fun valid(value: Int) = value == 0 || (value shr 2 in 1..201 && value and 3 in 0..2)
        fun pack(steer: Int, pedal: Int): Int? = when {
            steer !in -100..100 || pedal !in -1..2 -> null
            pedal == 2 -> 0
            else -> ((steer + 101) shl 2) + pedal + 1
        }
    }
}

// Packed turn, action edge, and two biased axes. Keep an edge until its first
// render-thread read, even when a newer continuous aim reaches Binder first.
class ActionSamples {
    private val values = IntArray(8)
    private val updated = LongArray(8)

    @Synchronized fun update(slot: Int, value: Int, at: Long) {
        if (slot !in values.indices || at < updated[slot] || !valid(value)) return
        if (value != 0 && values[slot] and EDGE != 0 && at - updated[slot] <= 250) return
        values[slot] = value
        updated[slot] = at
    }

    @Synchronized fun read(slot: Int, now: Long): Int {
        if (slot !in values.indices || now - updated[slot] !in 0L..250L) return 0
        val value = values[slot]
        values[slot] = value and EDGE.inv()
        return value
    }

    @Synchronized fun clear(now: Long) {
        updated.fill(now)
        values.fill(0)
    }

    companion object {
        const val EDGE = 65536
        fun valid(v: Int) = v == 0 || (v shr 17 in 1..200 &&
            (v shr 8 and 255) <= 200 && (v and 255) <= 200)
    }
}
