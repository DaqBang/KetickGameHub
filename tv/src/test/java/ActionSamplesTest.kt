package com.ketick.gamehub.tv

import org.junit.Assert.*
import org.junit.Test

class ActionSamplesTest {
    @Test fun consumeEdgesOnceAndExpire() {
        val actions = ActionSamples()
        val aim = (1 shl 17) or (200 shl 8) or 100
        val shot = aim or ActionSamples.EDGE
        for (slot in 0..7) {
            actions.update(slot, shot, 100)
            actions.update(slot, aim, 110)
            assertEquals(shot,actions.read(slot,120))
            assertEquals(aim,actions.read(slot,130))
            assertEquals(0,actions.read(slot,351))
        }
        actions.update(0,shot,380)
        actions.clear(400)
        actions.update(0,shot,399)
        assertEquals(0,actions.read(0,401))
        for (v in listOf(-1,1,201 shl 17,aim or 255)) assertFalse(ActionSamples.valid(v))
        actions.update(8,shot,500)
        assertEquals(0,actions.read(8,500))
    }
}
