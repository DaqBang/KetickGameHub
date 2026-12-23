package com.ketick.gamehub.tv

import android.os.*
import org.godotengine.godot.Godot
import org.godotengine.godot.GodotActivity
import org.godotengine.godot.plugin.GodotPlugin
import org.godotengine.godot.plugin.UsedByGodot

internal const val ATTACH = 1
internal const val READY = 2
internal const val PAUSE = 3
internal const val RESUME = 4
internal const val MOVE = 5
internal const val STOP = 6

// Only this read-only plugin is visible to GDScript. No WebView, session or socket access.
class KetickInput(godot: Godot, private val stick: StickSample, private val loaded: () -> Unit) : GodotPlugin(godot) {
    override fun getPluginName() = "KetickInput"
    override fun onMainBackPressed(): Boolean {
        activity?.finish()
        return true
    }
    @UsedByGodot fun arenaReady() = loaded()
    @UsedByGodot fun readStick() = stick.read(SystemClock.elapsedRealtime())
}

class ArenaActivity : GodotActivity() {
    private val stick = StickSample()
    private val main = Handler(Looper.getMainLooper())
    private val parent by lazy {
        @Suppress("DEPRECATION")
        intent.getParcelableExtra<Messenger>("launcher")
    }
    private val death = IBinder.DeathRecipient { main.post { finish() } }
    private var foreground = false
    private val channel = Messenger(Handler(Looper.getMainLooper()) { m ->
        if (m.what == STOP) finish()
        if (m.what == MOVE && foreground) stick.update(m.arg1, m.arg2, m.data.getLong("at"))
        true
    })

    private fun report(code: Int) {
        try {
            parent?.send(Message.obtain(null, code, intent.getIntExtra("id", 0), 0).apply { replyTo = channel })
                ?: finish()
        } catch (_: RemoteException) { finish() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try { parent?.binder?.linkToDeath(death, 0) } catch (_: RemoteException) { finish() }
        report(ATTACH)
    }

    override fun getHostPlugins(engine: Godot): Set<GodotPlugin> =
        setOf(KetickInput(engine, stick) {
            main.post {
                setResult(RESULT_OK)
                report(READY)
                if (!foreground) report(PAUSE)
            }
        })

    override fun onPause() {
        foreground = false
        stick.update(0, 0, SystemClock.elapsedRealtime())
        report(PAUSE)
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        foreground = true
        report(RESUME)
    }

    override fun onGodotForceQuit(instance: Godot) = runOnUiThread { finish() }
    override fun onGodotRestartRequested(instance: Godot) = runOnUiThread { finish() }

    override fun onDestroy() {
        try { parent?.binder?.unlinkToDeath(death, 0) } catch (_: NoSuchElementException) {
            // The launcher may already have died during startup.
        }
        super.onDestroy()
        // Native singleton state cannot be reused. This activity runs exclusively in :arena.
        android.os.Process.killProcess(android.os.Process.myPid())
    }
}
