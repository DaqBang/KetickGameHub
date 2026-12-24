package com.ketick.gamehub.tv

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.os.Messenger
import android.os.Message
import android.os.RemoteException
import android.os.SystemClock
import android.content.Context
import android.graphics.Color
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import com.ketick.gamehub.Diagnostics
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import android.webkit.WebViewClient
import org.json.JSONObject
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.Collections
import java.security.SecureRandom

const val SERVICE_TYPE = "_ketickhub._tcp."
const val DEFAULT_PORT = 8765

class MainActivity : Activity() {
    private val diagnostics = Diagnostics()

    private lateinit var web: WebView
    private var server: GameServer? = null
    @Volatile private var serverPort = 0
    @Volatile private var failed = false
    private val monitor = java.util.concurrent.Executors.newSingleThreadScheduledExecutor()
    private var lastInfo = ""

    @Volatile private var join: JoinServer? = null
    @Volatile private var lanIp = "?"
    private var lastUrl: String? = null
    private var matrix = ""

    @Synchronized private fun serverInfo(): JSONObject {
        val origin = join?.origin
        if (lastUrl != origin) {
            matrix = origin?.let { JoinPolicy.matrix(it) } ?: ""
            lastUrl = origin
        }
        return JSONObject().put("joinUrl", origin ?: "").put("qr", matrix)
            .put("t", "info").put("ip", lanIp).put("port", serverPort)
            .put("name", tvName).put("pairingCode", pairingCode).put("failed", failed)
    }

    private var pageReady = false
    private val queue = ArrayList<String>()
    private var nsdListener: NsdManager.RegistrationListener? = null
    private var multicastLock: WifiManager.MulticastLock? = null
    private lateinit var tvName: String
    private val random = SecureRandom()
    private val pairingCode = random.nextInt(1_000_000).toString().padStart(6, '0')

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        hardware = Hardware(applicationContext)
        tvName = (Settings.Global.getString(contentResolver, "device_name") ?: Build.MODEL)
            .ifBlank { "Android TV" }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        WebView.setWebContentsDebuggingEnabled(false)
        web = WebView(this)
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.settings.javaScriptCanOpenWindowsAutomatically = false
        web.settings.setSupportMultipleWindows(false)
        web.settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
        web.setBackgroundColor(Color.parseColor("#0b0b1a"))
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.textZoom = 100
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = true
            @Suppress("DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean = true
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest): WebResourceResponse {
                val uri = request.url
                if (uri.scheme == "https" && uri.host == "appassets.androidplatform.net" && uri.port == -1 &&
                    uri.path?.startsWith("/assets/tv/") == true) {
                    assetLoader.shouldInterceptRequest(uri)?.let { return it }
                }
                return WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            }
            override fun onPageFinished(view: WebView?, url: String?) {
                if (url != "https://appassets.androidplatform.net/assets/tv/index.html") return
                diagnostics.start(web)
                pageReady = true
                queue.forEach { deliver(it) }
                queue.clear()
            }
        }
        diagnostics.attach(web)
        web.addJavascriptInterface(Bridge(), "HubNative")
        setContentView(web)
        web.loadUrl("https://appassets.androidplatform.net/assets/tv/index.html")
        web.requestFocus()

        val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        multicastLock = wifi?.createMulticastLock("gamehub")?.apply {
            setReferenceCounted(false)
            acquire()
        }

        monitor.execute {
            try {
                val service = JoinServer({ lanIp }, { serverPort }) { path ->
                    assets.open(path).use { it.readBytes() }
                }
                join = service
                if (monitor.isShutdown) service.close() else service.start()
            } catch (_: java.io.IOException) { diagnostics.fault("server") }
        }
        startServer(DEFAULT_PORT)
        // Observe LAN address changes off the UI thread, including Wi-Fi without internet.
        monitor.scheduleWithFixedDelay({
            lanIp = localIp()
            val info = serverInfo()
            val encoded = info.toString()
            if (encoded != lastInfo) {
                lastInfo = encoded
                runOnUiThread { if (!isDestroyed) emit(info) }
            }
        }, 0, 2, java.util.concurrent.TimeUnit.SECONDS)
    }

    // ---------- Server ----------

    private fun startServer(port: Int) {
        val s = GameServer(port, monitor, { join?.origin }, object : GameServer.Listener {
            override fun onStarted(port: Int) {
                runOnUiThread {
                    if (isDestroyed) return@runOnUiThread
                    serverPort = port
                    registerNsd(port)
                    emit(serverInfo())
                }
            }

            override fun onOpen(cid: Int) = emit(JSONObject().put("t", "open").put("cid", cid))

            override fun onMessage(cid: Int, msg: String) =
                emit(JSONObject().put("t", "msg").put("cid", cid).put("data", msg))

            override fun onClose(cid: Int) = emit(JSONObject().put("t", "close").put("cid", cid))

            override fun onFailed(e: Exception) {
                diagnostics.fault("server")
                runOnUiThread {
                    // Port 8765 sibuk? Cuba port rawak.
                    if (isDestroyed) return@runOnUiThread
                    if (serverPort == 0 && port != 0) startServer(0)
                    else if (serverPort == 0) {
                        failed = true
                        emit(serverInfo())
                    }
                }
            }
        })
        server = s
        s.start()
    }

    // ---------- NSD (mDNS) supaya phone jumpa TV secara auto ----------

    private fun registerNsd(port: Int) {
        val nsd = getSystemService(Context.NSD_SERVICE) as NsdManager
        val info = NsdServiceInfo().apply {
            serviceName = tvName
            serviceType = SERVICE_TYPE
            setPort(port)
        }
        val l = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(s: NsdServiceInfo) {
            }

            override fun onRegistrationFailed(s: NsdServiceInfo, code: Int) {
                diagnostics.fault("discovery")
            }

            override fun onServiceUnregistered(s: NsdServiceInfo) {}
            override fun onUnregistrationFailed(s: NsdServiceInfo, code: Int) {}
        }
        nsdListener = l
        try {
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, l)
        } catch (e: Exception) {
            diagnostics.fault("discovery")
        }
    }

    // ---------- Hantar event ke JavaScript ----------

    private fun emit(o: JSONObject) {
        val s = o.toString()
        runOnUiThread {
            if (pageReady) deliver(s) else if (queue.size < 256) queue.add(s)
        }
    }

    private fun deliver(s: String) {
        web.evaluateJavascript(
            "window.onHubEvent&&window.onHubEvent(${JSONObject.quote(s)})", null
        )
    }

    // Only this activity launches children. A late result cannot close the next generation.
    private fun requestFor(id: Int) = 1 + id % 65534
    private val ui = Handler(Looper.getMainLooper())
    private var child: Messenger? = null
    private var kartConfig = ""
    private var slots = 0
    private lateinit var hardware: Hardware
    private var ultra = false
    private val timeout = Runnable { engine.expireStartup() }
    private val events by lazy {
        Messenger(Handler(Looper.getMainLooper()) { event ->
            if (event.arg1 == engine.generation && !isDestroyed) {
                when (event.what) {
                    ATTACH -> if (engine.state == EngineState.STARTING) child = event.replyTo
                              else runCatching { event.replyTo.send(Message.obtain(null, STOP)) }
                    STANDINGS -> if (slots > 0 && engine.state == EngineState.ACTIVE) {
                        val rows = event.data.getString("rows")
                        if (rows != null && rows.length <= 2048) {
                            emit(JSONObject().put("t", "race").put("id", event.arg1).put("data", rows))
                        }
                    }
                    LINK_ERROR -> engine.fail(event.arg1, EngineFailure.NATIVE)
                    INIT_ERROR -> engine.fail(event.arg1, EngineFailure.UNKNOWN)
                    READY -> engine.ready(event.arg1)
                    PAUSE -> engine.pause()
                    RESUME -> engine.resume()
                }
            }
            true
        })
    }

    private fun closeArena() {
        try { child?.send(Message.obtain(null, STOP)) } catch (_: RemoteException) { }
        finishActivity(requestFor(engine.generation))
    }

    private fun launchArena(id: Int) {
        hardware.status = if (ultra) "Starting · Ultra Lite" else "Starting"
        // Release the launcher's decoded artwork, retaining the live v2 router.
        web.clearCache(false)
        val args = if (ultra) arrayOf("--max-fps","30","--resolution","1280x720") else emptyArray()
        startActivityForResult(Intent(this, ArenaActivity::class.java)
            .putExtra("command_line_params",args).putExtra("ultra",ultra)
            .putExtra("kart", kartConfig).putExtra("launcher", events).putExtra("id", id), requestFor(id))
        ui.postDelayed(timeout, if (ultra) 35000L else 20000L)
    }

    private fun engineEvent(id: Int, status: String) {
        ui.removeCallbacks(timeout)
        if (status == "closed" || status == "failed") {
            child = null
            kartConfig = ""
            slots = 0
            if (!isDestroyed) web.requestFocus()
        }
        if (status == "failed") hardware.failed(engine.cause ?: hardware.failure ?: EngineFailure.UNKNOWN)
        else hardware.status = status + if (ultra) " · Ultra Lite" else ""
        if (!isDestroyed) emit(JSONObject().put("t", "engine").put("id", id).put("status", status)
            .put("reason", if (status == "failed") hardware.failure?.message else null))
    }

    private val engine: ArenaAdapter = ArenaAdapter(
        supported = {
            val cap = hardware.assess()
            ultra = cap.ultra || hardware.preferUltra
            hardware.failure = cap.failure
            cap.failure == null
        },
        start = ::launchArena,
        deliver = { x, y ->
            try {
                child?.send(Message.obtain(null, MOVE, x, y).apply {
                    data = Bundle().apply { putLong("at", SystemClock.elapsedRealtime()) }
                })
            } catch (_: RemoteException) { closeArena() }
        },
        close = ::closeArena,
        notify = ::engineEvent
    )

    @Deprecated("Activity result")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == requestFor(engine.generation)) engine.ended(engine.generation, resultCode != RESULT_OK)
    }

    inner class Bridge {
        @JavascriptInterface fun hardwareReport() = hardware.report()
        @JavascriptInterface fun preferUltra(value: Boolean) { hardware.preferUltra = value }
        @JavascriptInterface fun probeGraphics() = hardware.refresh()

        @JavascriptInterface
        fun launchKart(id: Int, config: String) = runOnUiThread {
            if (engine.state != EngineState.IDLE || config.length > 1024) return@runOnUiThread
            val names = runCatching { JSONObject(config).getJSONArray("names") }.getOrNull()
            if (names == null || names.length() !in 1..8 ||
                (0 until names.length()).any { names.optString(it).length !in 1..14 }) {
                engineEvent(id, "failed")
                return@runOnUiThread
            }
            slots = names.length()
            kartConfig = config
            engine.launch(id)
        }

        @JavascriptInterface
        fun driveKart(id: Int, slot: Int, steer: Int, pedal: Int) {
            val packed = KartSamples.pack(steer, pedal) ?: return
            forwardInput(id, slot, DRIVE, packed)
        }

        @JavascriptInterface
        fun playAction(id: Int, slot: Int, packed: Int) {
            if (ActionSamples.valid(packed)) forwardInput(id, slot, ACTION, packed)
        }

        private fun forwardInput(id: Int, slot: Int, code: Int, packed: Int) {
            val stamp = SystemClock.elapsedRealtime()
            runOnUiThread {
                if (engine.state != EngineState.ACTIVE || id != engine.generation || slot !in 0 until slots)
                    return@runOnUiThread
                try {
                    child?.send(Message.obtain(null, code, slot, packed).apply {
                        data = Bundle().apply { putLong("at", stamp) }
                    })
                } catch (_: RemoteException) { closeArena() }
            }
        }

        @JavascriptInterface fun launchArena(id: Int) = runOnUiThread { engine.launch(id) }
        @JavascriptInterface fun moveArena(id: Int, x: Int, y: Int) = runOnUiThread { engine.move(id, x, y) }
        @JavascriptInterface fun stopArena(id: Int) = runOnUiThread { engine.stop(id) }

        @JavascriptInterface
        fun send(cid: Int, json: String) {
            server?.sendTo(cid, json)
        }

        @JavascriptInterface
        fun confirmPairing(cid: Int) {
            server?.confirmPairing(cid)
        }

        @JavascriptInterface
        fun kick(cid: Int) {
            server?.kick(cid)
        }

        @JavascriptInterface
        fun randomToken(): String = ByteArray(32).also { random.nextBytes(it) }.joinToString("") { "%02x".format(it.toInt() and 0xff) }

        @JavascriptInterface
        fun info(): String = serverInfo().toString()
    }

    private fun localIp(): String {
        try {
            val ifs = NetworkInterface.getNetworkInterfaces() ?: return "?"
            // Prefer Wi-Fi/Ethernet over tunnels and cellular interfaces.
            val interfaces = Collections.list(ifs).sortedBy {
                if (it.name.startsWith("wlan") || it.name.startsWith("eth")) 0 else 1
            }
            for (ni in interfaces) {
                if (!ni.isUp || ni.isLoopback) continue
                for (a in Collections.list(ni.inetAddresses)) {
                    if (a is Inet4Address && !a.isLoopbackAddress && !a.isLinkLocalAddress) {
                        return a.hostAddress ?: continue
                    }
                }
            }
        } catch (_: Exception) {
        }
        return "?"
    }

    // ---------- Butang Back pada remote ----------

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Dalam game: Back = kembali ke lobi. Dalam lobi: keluar app.
        web.evaluateJavascript("(window.hubBack&&window.hubBack())?'1':'0'") { r ->
            if (r != "\"1\"") finish()
        }
    }

    override fun onDestroy() {
        engine.dispose()
        hardware.close()
        ui.removeCallbacks(timeout)
        monitor.shutdownNow()
        join?.close()
        nsdListener?.let {
            try {
                (getSystemService(Context.NSD_SERVICE) as NsdManager).unregisterService(it)
            } catch (_: Exception) {
            }
        }
        nsdListener = null
        val s = server
        server = null
        Thread {
            try {
                s?.stop(300)
            } catch (_: Exception) {
            }
        }.start()
        multicastLock?.let { if (it.isHeld) it.release() }
        web.destroy()
        super.onDestroy()
    }
}
