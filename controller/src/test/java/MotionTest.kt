package com.ketick.gamehub.controller

import java.io.File
import kotlin.math.*
import org.junit.Assert.*
import org.junit.Test

class MotionTest {
    private val start = 1_000_000_000L
    private val step = 20_000_000L
    private val config = MotionConfig(Profile.STEERING,1.0,0.08,0.45,50,20)
    private fun tilt(angle: Double) = Rotation(cos(angle/2),0.0,sin(angle/2),0.0)
    private fun MotionEngine.push(angle: Double, i: Int) {
        val stamp = start+i*step
        assertTrue(accept(tilt(angle),stamp,stamp))
    }

    @Test fun capabilityOrderAndTouchFallback() {
        assertEquals(listOf("rv","game","tilt"),sources(Profile.STEERING,"rv","game","tilt"))
        assertEquals(listOf("game"),sources(Profile.AIM,null,"game","tilt"))
        assertTrue(sources(Profile.SPORTS,null,null,"tilt").isEmpty())
        assertTrue(sources<String>(Profile.STEERING,null,null,null).isEmpty())
        val e = MotionEngine(config.copy(profile=Profile.SPORTS,sampleHz=20,smoothing=0.0))
        e.push(0.0,0)
        e.push(0.7,3)
        e.push(0.0,6)
        assertEquals(0,e.swings)
    }

    @Test fun normalizationAntipodesAndOrientation() {
        val q = tilt(PI/2)
        val flipped = Rotation(-q.w,0.0,-q.y,0.0)
        assertEquals(1.0,q.dot(q.blend(flipped,0.5)),1e-8)
        assertEquals(1.0,(q.inverse()*q).w,1e-8)
        assertEquals(1.0,Rotation(4.0,0.0,0.0,0.0).unit()!!.w,0.0)
        assertNull(Rotation(0.0,0.0,0.0,0.0).unit())
        assertNull(tilt(Double.NaN).unit())
        assertNull(Rotation.gravity(0.0,0.0,0.0))
        assertNull(Rotation.gravity(0.0,0.0,-9.81))
        assertEquals(1.0,Rotation.gravity(0.0,0.0,9.81)!!.w,0.0)
        assertTrue(Rotation.gravity(-4.0,0.0,9.0)!!.y>0)
    }

    @Test fun noiseDriftDeadZoneAndCenter() {
        val engine = MotionEngine(config)
        for (i in 0..1000) {
            engine.push(0.2+0.00002*i+0.002*sin(i.toDouble()),i)
            assertEquals(0.0,engine.x,0.0)
        }
        val drift = MotionEngine(config.copy(dead=0.0,smoothing=0.0))
        drift.push(0.0,0)
        for (i in 1..1500) drift.push(0.01,i)
        assertTrue(abs(drift.x)<0.0001)
        engine.push(0.7,1001)
        assertTrue(engine.x in 0.1..0.9)
        engine.center()
        assertEquals(0.0,engine.x,0.0)
        engine.push(-0.3,1100)
        assertEquals(0.0,engine.x,0.0)
    }

    @Test fun gesturesRequireSustainedMotionAndRearm() {
        val e = MotionEngine(config.copy(profile=Profile.SPORTS,smoothing=0.0))
        for (i in 0..100) e.push(sin(i.toDouble())*0.015,i)
        e.push(1.5,101)
        e.push(0.0,102)
        assertEquals(0,e.swings)
        for (i in 1..22) e.push(i*0.11,102+i)
        assertEquals(1,e.swings)
        for (i in 125..160) e.push(2.42,i)
        for (i in 1..8) e.push(2.42-i*0.12,160+i)
        assertEquals(2,e.swings)
    }

    @Test fun timestampsPredictionAndRateLimit() {
        val e = MotionEngine(config)
        assertFalse(e.take(start))
        assertFalse(e.accept(tilt(0.0),start,start-1))
        assertFalse(e.accept(tilt(0.0),start,start+200_000_000))
        e.push(0.0,0)
        assertFalse(e.accept(tilt(1.0),start,start))
        var reads = 0
        for (i in 1..100000) {
            val now = start+i*1_000_000L
            e.accept(tilt(i*0.001),now,now)
            if (e.take(now)) reads++
            assertTrue(abs(e.x)<=1 && abs(e.y)<=1)
        }
        assertTrue(reads in 1500..2001)
        assertFalse(e.take(e.at+201_000_000))
        assertThrows(IllegalArgumentException::class.java) { config.copy(sensitivity=Double.NaN) }
        assertThrows(IllegalArgumentException::class.java) { config.copy(sendHz=100) }
        val aim = MotionEngine(config.copy(profile=Profile.AIM,smoothing=0.0,dead=0.0))
        aim.push(0.0,0)
        aim.push(0.1,1)
        aim.push(0.25,2)
        assertTrue(aim.x-2*sin(0.125) in 0.0..0.040001)
    }

    @Test fun generateSyntheticControllerTrace() {
        val e = MotionEngine(config)
        val output = File("build/motion/trace.json")
        requireNotNull(output.parentFile).mkdirs()
        val frames = mutableListOf<String>()
        for (i in 0..500) {
            e.push(0.38*min(1.0,i/30.0),i)
            if (!e.take(e.at)) continue
            val q = e.orientation!!
            frames.add("""{"at":${e.at/1000000},"age":0,"hz":${e.hz},"q":[${q.w},${q.x},${q.y},${q.z}],"x":${e.x},"y":${e.y},"swings":${e.swings}}""")
        }
        assertTrue(e.x>0.6)
        output.writeText(frames.joinToString(",", "[", "]"))
    }
}
