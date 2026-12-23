package com.ketick.gamehub.controller

import kotlin.math.*

enum class Profile { STEERING, AIM, SPORTS }

// Gravity cannot provide heading. Never offer accelerometer-only aiming or swings.
fun <T : Any> sources(profile: Profile, vector: T?, game: T?, accel: T?) =
    listOfNotNull(vector, game, accel.takeIf { profile == Profile.STEERING })

data class MotionConfig(val profile: Profile, val sensitivity: Double, val dead: Double,
                        val smoothing: Double, val sampleHz: Int, val sendHz: Int) {
    init {
        require(sensitivity in 0.5..2.0 && dead in 0.0..0.35 && smoothing in 0.0..0.9)
        require(sampleHz in 20..100 && sendHz in 10..min(30, sampleHz))
    }
}

// Device-to-world rotation, scalar first. Keep the shortest arc across q/-q.
data class Rotation(val w: Double, val x: Double, val y: Double, val z: Double) {
    fun unit(): Rotation? {
        val n = sqrt(w*w + x*x + y*y + z*z)
        return if (n.isFinite() && n > 1e-8) Rotation(w/n,x/n,y/n,z/n) else null
    }
    fun inverse() = Rotation(w,-x,-y,-z)
    operator fun times(b: Rotation) = Rotation(
        w*b.w-x*b.x-y*b.y-z*b.z, w*b.x+x*b.w+y*b.z-z*b.y,
        w*b.y-x*b.z+y*b.w+z*b.x, w*b.z+x*b.y-y*b.x+z*b.w)
    fun dot(b: Rotation) = w*b.w+x*b.x+y*b.y+z*b.z
    fun blend(b: Rotation, weight: Double): Rotation {
        val a = 1-weight
        val t = if (dot(b)<0) -weight else weight
        return Rotation(w*a+b.w*t,x*a+b.x*t,y*a+b.y*t,z*a+b.z*t).unit() ?: this
    }

    companion object {
        // Gravity gives tilt only. Reject impacts and the inverted singularity.
        fun gravity(x: Double, y: Double, z: Double): Rotation? {
            val n = sqrt(x*x+y*y+z*z)
            if (n !in 7.5..12.0 || z/n < -0.98) return null
            return Rotation(1+z/n,y/n,-x/n,0.0).unit()
        }
    }
}

class MotionEngine(val config: MotionConfig) {
    var orientation: Rotation? = null
        private set
    var at = 0L
        private set
    var x = 0.0
        private set
    var y = 0.0
        private set
    var hz = 0.0
        private set
    var swings = 0
        private set
    private var neutral: Rotation? = null
    private var previous: Rotation? = null
    private var lastRead = 0L
    private var lastSwing = 0L
    private var burst = 0.0
    private var armed = true
    private var fastSamples = 0

    fun center() {
        neutral = orientation
        previous = null
        x = 0.0
        y = 0.0
        burst = 0.0
        fastSamples = 0
        armed = true
    }

    private fun axis(v: Double): Double {
        val d = config.dead
        return sign(v)*((abs(v)*config.sensitivity-d)/(1-d)).coerceIn(0.0,1.0)
    }

    // All time arguments are monotonic nanoseconds, from SensorEvent / elapsedRealtimeNanos.
    fun accept(raw: Rotation, stamp: Long, now: Long): Boolean {
        if (stamp <= at || now-stamp !in 0L..150_000_000L) return false
        val q = raw.unit() ?: return false
        val gap = stamp-at
        if (at != 0L && gap < 1_000_000_000L/config.sampleHz * 9/10) return false
        at = stamp
        val old = orientation
        if (old == null || gap > 250_000_000L) {
            orientation = q
            hz = 0.0
            center()
            return true
        }
        val dt = gap*1e-9
        hz = if (hz == 0.0) 1/dt else hz*0.9+0.1/dt
        val filtered = old.blend(q,1-config.smoothing.pow(dt*50))
        orientation = filtered
        val angle = 2*acos(abs(old.dot(filtered)).coerceIn(0.0,1.0))
        val speed = angle/dt
        val base = neutral!!
        // Creep correction only inside a stationary neutral cone. No synthetic absolute yaw.
        if (speed < 0.04 && abs(base.dot(filtered)) > 0.99985)
            neutral = base.blend(filtered,dt*0.25)
        val local = base.inverse()*filtered
        val k = if (local.w < 0) -1.0 else 1.0
        val scale = if (config.profile == Profile.AIM) 2.0 else 4.0
        // Limit extrapolation to 15 ms and 0.04 of full deflection. Never predict gestures.
        val prior = previous
        fun channel(v: Double, before: Double?): Double {
            val current = axis(v*k*scale)
            if (before == null || current == 0.0 || prior == null || local.dot(prior)<0) return current
            val lead = (current-axis(before*k*scale))*min(0.5,0.015/dt)
            return (current+lead.coerceIn(-0.04,0.04)).coerceIn(-1.0,1.0)
        }
        x = channel(local.y,prior?.y)
        y = channel(local.x,prior?.x)
        previous = local
        if (config.profile == Profile.SPORTS) {
            if (speed < 1.0) armed = true
            if (speed in 3.5..18.0 && dt <= 0.08) {
                burst += angle
                fastSamples++
            } else {
                burst = 0.0
                fastSamples = 0
            }
            if (armed && fastSamples >= 3 && burst >= 0.55 && stamp-lastSwing >= 550_000_000L) {
                swings++
                armed = false
                lastSwing = stamp
            }
        }
        return true
    }

    fun take(now: Long): Boolean {
        if (at == 0L || now-at !in 0L..200_000_000L || at <= lastRead ||
            lastRead != 0L && now-lastRead < 1_000_000_000L/config.sendHz) return false
        lastRead = now
        return true
    }
}
