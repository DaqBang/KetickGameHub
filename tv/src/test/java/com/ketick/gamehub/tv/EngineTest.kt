package com.ketick.gamehub.tv

import org.junit.Assert.*
import org.junit.Test

class EngineTest {
    @Test fun launchFailureAndDisposal() {
        var supported = false
        val events = mutableListOf<String>()
        val engine = ArenaAdapter({ supported }, { error("unavailable") }, { _, _ -> fail() },
            { fail() }, { _, status -> events.add(status) })
        engine.launch(1)
        supported = true
        engine.launch(2)
        engine.dispose()
        engine.launch(3)
        assertEquals(listOf("failed", "failed", "failed"), events)
        assertEquals(EngineState.DISPOSED, engine.state)
    }

    @Test fun repeatedLaunchAndPause() {
        var closed = 0
        val sent = mutableListOf<Pair<Int, Int>>()
        val engine = ArenaAdapter({ true }, {}, { x, y -> sent.add(x to y) }, { closed++ }, { _, _ -> })
        for (id in 1..100) {
            sent.clear()
            engine.launch(id)
            engine.ready(id - 1)
            engine.move(id, 4, 1)
            engine.ready(id)
            engine.ended(id - 1, true)
            engine.move(id - 1, 100, 0)
            engine.move(id, 101, 0)
            engine.move(id, -100, 0)
            engine.pause()
            engine.move(id, 1, 1)
            engine.resume()
            engine.move(id, 0, -100)
            engine.stop(id)
            engine.stop(id)
            engine.move(id, 1, 2)
            assertEquals(listOf(-100 to 0, 0 to 0, 0 to -100), sent)
            assertTrue(engine.available())
        }
        engine.launch(101)
        engine.dispose()
        assertEquals(101, closed)
    }

    @Test fun expiredAndInvalidSamplesAreNeutral() {
        val stick = StickSample()
        assertEquals(0, stick.read(0))
        stick.update(0, -100, 20)
        stick.update(1000, 0, 21)
        assertEquals(100 shl 8, stick.read(320))
        assertEquals(0, stick.read(321))
        assertEquals(0, stick.read(19))
    }
}
