package com.ketick.gamehub.tv

import org.junit.Assert.*
import org.junit.Test

class KartSamplesTest {
    @Test fun eightSlotsRoundTripAndExpire() {
        val inputs = KartSamples()
        repeat(1000) { pass ->
            for (slot in 0..7) {
                val x = (pass+slot)%201-100
                val pedal = (pass+slot)%3-1
                inputs.update(slot, KartSamples.pack(x,pedal)!!, pass.toLong())
            }
            for (slot in 0..7) {
                val value = inputs.read(slot,pass.toLong())
                assertEquals((pass+slot)%201-100,(value shr 2)-101)
                assertEquals((pass+slot)%3-1,(value and 3)-1)
            }
        }
        assertEquals(0,inputs.read(2,1250))
        inputs.clear(2000)
        inputs.update(2,402,1999)
        assertEquals(0,inputs.read(2,2001))
    }
    @Test fun invalidAndDisconnected() {
        assertNull(KartSamples.pack(-101,1))
        assertNull(KartSamples.pack(0,3))
        assertEquals(0,KartSamples.pack(0,2))
        val samples = KartSamples()
        for (bad in listOf(-1,1,7,807,808,Int.MAX_VALUE)) samples.update(0,bad,100)
        assertEquals(0,samples.read(0,100))
        samples.update(8,400,100)
        assertEquals(0,samples.read(8,100))
    }
}
