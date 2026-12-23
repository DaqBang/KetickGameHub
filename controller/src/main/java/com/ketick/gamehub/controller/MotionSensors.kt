package com.ketick.gamehub.controller

import android.hardware.*
import android.os.SystemClock
import org.json.JSONObject

// One active consumer and one latest sample. Pull from the WebView, never queue frame callbacks.
class MotionSensors(private val manager: SensorManager?) {
    private val vector = manager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
    private val game = manager?.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
    private val accel = manager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private var listener: SensorEventListener? = null
    private var engine: MotionEngine? = null
    private var source = ""
    private var resumed = false

    fun capabilities() = JSONObject()
        .put("gyro",manager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE) != null)
        .put("accel",accel != null).put("rotation",vector != null).put("gameRotation",game != null)

    @Synchronized fun foreground(value: Boolean) {
        resumed = value
        if (!value) stop()
    }

    @Synchronized fun stop() {
        listener?.let { manager?.unregisterListener(it) }
        listener = null
        engine = null
        source = ""
    }

    @Synchronized fun start(config: MotionConfig): String {
        stop()
        if (!resumed || manager == null) return ""
        for (sensor in sources(config.profile,vector,game,accel)) {
            val filter = MotionEngine(config)
            val handler = object : SensorEventListener {
                val quat = FloatArray(4)
                override fun onAccuracyChanged(s: Sensor?, accuracy: Int) = Unit
                override fun onSensorChanged(event: SensorEvent) {
                    synchronized(this@MotionSensors) {
                        if (listener !== this || event.accuracy == SensorManager.SENSOR_STATUS_UNRELIABLE) return
                        val v = event.values
                        if (v.size < 3) return
                        val q = if (sensor.type == Sensor.TYPE_ACCELEROMETER)
                            Rotation.gravity(v[0].toDouble(),v[1].toDouble(),v[2].toDouble())
                        else {
                            SensorManager.getQuaternionFromVector(quat,v)
                            Rotation(quat[0].toDouble(),quat[1].toDouble(),quat[2].toDouble(),quat[3].toDouble())
                        }
                        if (q != null) filter.accept(q,event.timestamp,SystemClock.elapsedRealtimeNanos())
                    }
                }
            }
            if (!manager.registerListener(handler,sensor,1_000_000/config.sampleHz)) continue
            listener = handler
            engine = filter
            source = when (sensor.type) {
                Sensor.TYPE_ROTATION_VECTOR -> "Rotation vector"
                Sensor.TYPE_GAME_ROTATION_VECTOR -> "Game rotation"
                else -> "Gravity tilt"
            }
            break
        }
        return source
    }

    @Synchronized fun center() = engine?.center()
    @Synchronized fun read(): String {
        val e = engine ?: return ""
        val now = SystemClock.elapsedRealtimeNanos()
        if (!e.take(now)) return ""
        val q = e.orientation ?: return ""
        return """{"at":${e.at/1000000},"age":${(now-e.at)/1000000},"hz":${e.hz},"q":[${q.w},${q.x},${q.y},${q.z}],"x":${e.x},"y":${e.y},"swings":${e.swings}}"""
    }
}
