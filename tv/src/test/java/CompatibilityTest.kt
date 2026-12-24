package com.ketick.gamehub.tv

import org.junit.Assert.*
import org.junit.Test

class CompatibilityTest {
    private val base = Capability(0x30000,3,true,true,1024*MIB,400*MIB,128*MIB,true,false)
    @Test fun conservativeMemoryBudget() {
        assertTrue(base.ultra)
        assertNull(base.failure)
        assertNull(base.copy(available=320*MIB).failure)
        assertEquals(EngineFailure.MEMORY,base.copy(available=319*MIB).failure)
        assertEquals(EngineFailure.MEMORY,base.copy(threshold=220*MIB).failure)
        assertEquals(EngineFailure.MEMORY,base.copy(underPressure=true, lowRam=false).failure)
        assertEquals(EngineFailure.MEMORY,base.copy(total=0).failure)
        assertFalse(base.copy(lowRam=false,total=4096*MIB,available=2000*MIB).ultra)
    }
    @Test fun verifyActualContextAndPackagedDependencies() {
        assertEquals(EngineFailure.GLES,base.copy(declared=0x20000).failure)
        assertEquals(EngineFailure.GLES,base.copy(context=2).failure)
        assertEquals(EngineFailure.EGL,base.copy(context=0).failure)
        assertEquals(EngineFailure.CHECKING,base.copy(context=null).failure)
        assertEquals(EngineFailure.ASSETS,base.copy(assets=false).failure)
        assertEquals(EngineFailure.NATIVE,base.copy(libraries=false).failure)
        assertNull(base.copy(declared=0x30002).failure)
    }
    @Test fun startupFailuresRemainDistinctAndRecover() {
        val events = mutableListOf<String>()
        var closes = 0
        val adapter = ArenaAdapter({true},{if(it==4) error("startup")},{_,_->},{closes++},{_,s->events.add(s)})
        adapter.launch(1)
        adapter.expireStartup()
        adapter.ready(1)
        adapter.ended(1,true)
        assertEquals(EngineFailure.TIMEOUT,adapter.cause)
        assertEquals(1,closes)
        adapter.launch(2)
        adapter.ready(2)
        adapter.expireStartup()
        assertEquals(EngineState.ACTIVE,adapter.state)
        adapter.ended(2,true)
        assertEquals(EngineFailure.CHILD,adapter.cause)
        adapter.launch(3)
        adapter.fail(3,EngineFailure.NATIVE)
        assertEquals(EngineFailure.NATIVE,adapter.cause)
        adapter.launch(4)
        assertEquals(EngineFailure.UNKNOWN,adapter.cause)
        adapter.launch(5)
        adapter.fail(4,EngineFailure.CHILD)
        adapter.ready(5)
        adapter.stop(5)
        assertNull(adapter.cause)
        assertEquals(EngineState.IDLE,adapter.state)
        assertEquals(listOf("failed","active","failed","failed","failed","active","closed"),events)
    }
}
