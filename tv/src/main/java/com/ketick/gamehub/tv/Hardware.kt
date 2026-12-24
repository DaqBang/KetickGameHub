package com.ketick.gamehub.tv

import android.app.ActivityManager
import android.content.Context
import android.opengl.EGL14 as E
import android.opengl.EGLConfig
import android.opengl.GLES20
import android.os.Build
import android.os.SystemClock
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

private data class Graphics(val major: Int, val version: String, val vendor: String = "Unavailable",
                            val renderer: String = "Unavailable")

// A disposable pbuffer on a dedicated thread. Never bind a context on WebView's thread.
private fun probe(): Graphics {
    fun error(step: String) = Graphics(0, "$step (EGL 0x${E.eglGetError().toString(16)})")
    val display = E.eglGetDisplay(E.EGL_DEFAULT_DISPLAY)
    if (display == E.EGL_NO_DISPLAY) return error("No display")
    if (!E.eglInitialize(display, IntArray(2), 0, IntArray(2), 0)) return error("Initialize failed")
    try {
        for (version in 3 downTo 2) {
            val configs = arrayOfNulls<EGLConfig>(1)
            val count = IntArray(1)
            val attrs = intArrayOf(E.EGL_SURFACE_TYPE, E.EGL_PBUFFER_BIT,
                E.EGL_RENDERABLE_TYPE, if (version == 3) 0x40 else E.EGL_OPENGL_ES2_BIT, E.EGL_NONE)
            if (!E.eglChooseConfig(display, attrs, 0, configs, 0, 1, count, 0) || count[0] == 0) continue
            val ctx = E.eglCreateContext(display, configs[0], E.EGL_NO_CONTEXT,
                intArrayOf(E.EGL_CONTEXT_CLIENT_VERSION,version,E.EGL_NONE),0)
            if (ctx == E.EGL_NO_CONTEXT) continue
            try {
                val surface = E.eglCreatePbufferSurface(display,configs[0],
                    intArrayOf(E.EGL_WIDTH,1,E.EGL_HEIGHT,1,E.EGL_NONE),0)
                if (surface == E.EGL_NO_SURFACE) return error("Pbuffer failed")
                try {
                    if (!E.eglMakeCurrent(display,surface,surface,ctx)) return error("Make current failed")
                    val text = GLES20.glGetString(GLES20.GL_VERSION) ?: return error("Missing GL version")
                    val major = Regex("OpenGL ES (\\d+)").find(text)?.groupValues?.get(1)?.toIntOrNull() ?: 0
                    return Graphics(if (version == 2 && major >= 3) 0 else major,
                        if (version == 2) "ES3 probe failed · $text" else text,
                        GLES20.glGetString(GLES20.GL_VENDOR) ?: "Unknown",
                        GLES20.glGetString(GLES20.GL_RENDERER) ?: "Unknown")
                } finally {
                    E.eglMakeCurrent(display,E.EGL_NO_SURFACE,E.EGL_NO_SURFACE,E.EGL_NO_CONTEXT)
                    E.eglDestroySurface(display,surface)
                }
            } finally { E.eglDestroyContext(display,ctx) }
        }
        return error("Context failed")
    } finally {
        E.eglTerminate(display)
        E.eglReleaseThread()
    }
}

class Hardware(private val app: Context) {
    private val am = app.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    private val worker = Executors.newSingleThreadExecutor()
    private val history = app.getSharedPreferences("engine_health",Context.MODE_PRIVATE)
    private val missing = listOf("project.godot","arena.tscn","arena.gd","race.gd","kart.gd",
        "race_hud.gd","club.gd","club_hud.gd","sports.gd").filter { name ->
        runCatching { app.assets.open(name).use { it.read() < 0 } }.getOrDefault(true)
    }
    private val libs = listOf("libgodot_android.so","libc++_shared.so").filter {
        File(app.applicationInfo.nativeLibraryDir,it).length() <= 0
    }
    @Volatile private var gpu: Graphics? = null
    @Volatile var status = "Idle"
    @Volatile var failure: EngineFailure? = null
    @Volatile private var started = -1L
    var preferUltra: Boolean
        get() = history.getBoolean("preferUltra",false)
        set(value) { history.edit().putBoolean("preferUltra",value).apply() }

    @Synchronized fun refresh() {
        if (worker.isShutdown || (gpu == null && started >= 0)) return
        started = SystemClock.elapsedRealtime()
        gpu = null
        worker.execute {
            gpu = try { probe() } catch (_: RuntimeException) { Graphics(0,"EGL initialization failed") }
                catch (_: LinkageError) { Graphics(0,"EGL library unavailable") }
        }
    }
    private fun graphics(): Graphics? {
        if (started < 0) refresh()
        return gpu ?: if (SystemClock.elapsedRealtime()-started>5000) Graphics(0,"EGL probe timed out") else null
    }
    @Synchronized fun close() { worker.shutdownNow() }

    fun assess(): Capability {
        val ram = ActivityManager.MemoryInfo()
        am.getMemoryInfo(ram)
        return Capability(am.deviceConfigurationInfo.reqGlEsVersion,graphics()?.major,missing.isEmpty(),
            libs.isEmpty(),ram.totalMem,ram.availMem,ram.threshold,am.isLowRamDevice,ram.lowMemory)
    }

    fun failed(reason: EngineFailure) {
        status = "Failed · ${reason.name}"
        failure = reason
        history.edit().putString("last",reason.message).apply()
    }

    fun report(): String {
        val cap = assess()
        val g = graphics()
        val declared = if (cap.declared<=0) "Unknown" else "${cap.declared shr 16}.${cap.declared and 65535}"
        val ultra = cap.ultra || preferUltra
        val result = cap.failure?.message ?: if (ultra) "Ultra Lite · 720p / 30 FPS target" else "Hardware checks passed"
        val rows = JSONObject()
            .put("Manufacturer / model", "${Build.MANUFACTURER} · ${Build.MODEL}")
            .put("Android", "${Build.VERSION.RELEASE} · API ${Build.VERSION.SDK_INT}")
            .put("CPU architecture", System.getProperty("os.arch","Unknown"))
            .put("Supported ABIs", Build.SUPPORTED_ABIS.joinToString())
            .put("RAM · total / available", "${cap.total/MIB} / ${cap.available/MIB} MiB")
            .put("Low RAM / pressure", "${cap.lowRam} / ${cap.underPressure}")
            .put("Pressure / launch minimum", "${cap.threshold/MIB} / ${cap.minimum/MIB} MiB")
            .put("Declared OpenGL ES",declared)
            .put("EGL context / GLES",g?.version ?: "Probing…")
            .put("GPU vendor",g?.vendor ?: "Probing…")
            .put("GPU renderer",g?.renderer ?: "Probing…")
            .put("Godot assets",missing.joinToString().ifEmpty { "All present" })
            .put("Native libraries",libs.joinToString().ifEmpty { "Both present" })
            .put("Engine startup",status)
            .put("Last failure",history.getString("last","None recorded"))
        return JSONObject().put("ready",cap.failure==null).put("pending",g==null)
            .put("summary",result).put("ultra",ultra).put("preferUltra",preferUltra).put("rows",rows).toString()
    }
}
