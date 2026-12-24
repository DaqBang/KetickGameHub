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
internal const val DRIVE = 7
internal const val LINK_ERROR = 10
internal const val INIT_ERROR = 11
internal const val ACTION = 9
internal const val STANDINGS = 8

// Only bounded kart controls and race telemetry cross the process boundary.
class KetickInput(godot: Godot, private val stick: StickSample, private val karts: KartSamples,
                  private val actions: ActionSamples, private val ultra: Boolean, private val config: String, private val standings: (String) -> Unit,
                  private val loaded: () -> Unit) : GodotPlugin(godot) {
    override fun getPluginName() = "KetickInput"
    override fun onMainBackPressed(): Boolean {
        activity?.finish()
        return true
    }
    @UsedByGodot fun ultraLite() = ultra
    @UsedByGodot fun kartConfig() = config
    @UsedByGodot fun readAction(slot: Int) = actions.read(slot, SystemClock.elapsedRealtime())
    @UsedByGodot fun readKart(slot: Int) = karts.read(slot, SystemClock.elapsedRealtime())
    @UsedByGodot fun raceUpdate(rows: String) {
        if (config.isNotEmpty() && rows.length <= 2048) standings(rows)
    }
    @UsedByGodot fun arenaReady() = loaded()
    @UsedByGodot fun readStick() = stick.read(SystemClock.elapsedRealtime())
}

class ArenaActivity : GodotActivity() {
    private val stick = StickSample()
    private val karts = KartSamples()
    private val actions = ActionSamples()
    private val main = Handler(Looper.getMainLooper())
    private val parent by lazy {
        @Suppress("DEPRECATION")
        intent.getParcelableExtra<Messenger>("launcher")
    }
    private val death = IBinder.DeathRecipient { main.post { finish() } }
    private var foreground = false
    private val channel = Messenger(Handler(Looper.getMainLooper()) { m ->
        if (m.what == ACTION && foreground) actions.update(m.arg1, m.arg2, m.data.getLong("at"))
        if (m.what == DRIVE && foreground) karts.update(m.arg1, m.arg2, m.data.getLong("at"))
        if (m.what == STOP) finish()
        if (m.what == MOVE && foreground) stick.update(m.arg1, m.arg2, m.data.getLong("at"))
        true
    })

    private fun report(code: Int, rows: String? = null) {
        try {
            parent?.send(Message.obtain(null, code, intent.getIntExtra("id", 0), 0).apply {
                replyTo = channel
                if (rows != null) data = Bundle().apply { putString("rows", rows) }
            })
                ?: finish()
        } catch (_: RemoteException) { finish() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        try {
            super.onCreate(savedInstanceState)
        } catch (error: LinkageError) {
            report(LINK_ERROR)
            throw error
        } catch (error: RuntimeException) {
            report(if (error.cause is LinkageError) LINK_ERROR else INIT_ERROR)
            throw error
        }
        try { parent?.binder?.linkToDeath(death, 0) } catch (_: RemoteException) { finish() }
        report(ATTACH)
    }

    override fun getHostPlugins(engine: Godot): Set<GodotPlugin> =
        setOf(KetickInput(engine, stick, karts, actions, intent.getBooleanExtra("ultra",false), intent.getStringExtra("kart") ?: "",
            { rows -> main.post { if (foreground) report(STANDINGS, rows) } }) {
            main.post {
                setResult(RESULT_OK)
                report(READY)
                if (!foreground) report(PAUSE)
            }
        })

    override fun onPause() {
        foreground = false
        actions.clear(SystemClock.elapsedRealtime())
        karts.clear(SystemClock.elapsedRealtime())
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
