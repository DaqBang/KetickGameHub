package com.ketick.gamehub.controller

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.hardware.SensorManager
import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import com.ketick.gamehub.Diagnostics
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.ByteArrayInputStream
import android.webkit.WebViewClient
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONObject
import java.net.Inet4Address
import java.net.Inet6Address
import java.net.InetAddress
import java.util.UUID
import java.util.concurrent.TimeUnit

const val SERVICE_TYPE = "_ketickhub._tcp."
private const val REQ_CAMERA = 7

class MainActivity : Activity() {
    private val diagnostics = Diagnostics()

    private lateinit var web: WebView
    private lateinit var prefs: SharedPreferences
    private lateinit var nsd: NsdManager
    private val main = Handler(Looper.getMainLooper())

    private val http = OkHttpClient.Builder()
        .pingInterval(5, TimeUnit.SECONDS)
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .followRedirects(false)
        .followSslRedirects(false)
        .build()

    @Volatile private var ws: WebSocket? = null
    @Volatile private var connGen = 0

    private var discovery: NsdManager.DiscoveryListener? = null
    private val found = LinkedHashMap<String, JSONObject>()
    private val pending = ArrayDeque<NsdServiceInfo>()
    private var resolving = false
    private var multicastLock: WifiManager.MulticastLock? = null

    /** Permintaan kamera dari WebView (game AR) yang menunggu jawapan kebenaran Android. */
    private var pendingCam: PermissionRequest? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        prefs = getSharedPreferences("gamehub", Context.MODE_PRIVATE)
        nsd = getSystemService(Context.NSD_SERVICE) as NsdManager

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
        web.settings.textZoom = 100
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                if (url == "https://appassets.androidplatform.net/assets/ctrl/index.html") diagnostics.start(web)
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = true
            @Suppress("DEPRECATION")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean = true
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest): WebResourceResponse {
                val uri = request.url
                if (uri.scheme == "https" && uri.host == "appassets.androidplatform.net" && uri.port == -1 &&
                    uri.path?.startsWith("/assets/ctrl/") == true) {
                    assetLoader.shouldInterceptRequest(uri)?.let { return it }
                }
                return WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                main.post { handleCamRequest(request) }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest) {
                main.post { if (pendingCam === request) pendingCam = null }
            }
        }
        diagnostics.attach(web)
        web.addJavascriptInterface(Bridge(), "CtrlNative")
        setContentView(web)
        web.loadUrl("https://appassets.androidplatform.net/assets/ctrl/index.html")
    }

    // ---------- Kamera untuk game AR (getUserMedia dalam WebView) ----------

    private fun handleCamRequest(req: PermissionRequest) {
        if (req.origin.scheme != "https" || req.origin.host != "appassets.androidplatform.net" || req.origin.port !in listOf(-1, 443)) {
            req.deny()
            return
        }
        val wanted = req.resources.filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }
        if (wanted.isEmpty()) {
            req.deny()
            return
        }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            req.grant(wanted.toTypedArray())
            return
        }
        pendingCam?.deny()
        pendingCam = req
        requestPermissions(arrayOf(Manifest.permission.CAMERA), REQ_CAMERA)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        if (requestCode != REQ_CAMERA) {
            super.onRequestPermissionsResult(requestCode, permissions, grantResults)
            return
        }
        val req = pendingCam ?: return
        pendingCam = null
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            req.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
        } else {
            req.deny()
        }
    }

    /** Panggil fungsi JS dengan argumen string (selamat di-escape). */
    private fun js(fn: String, vararg args: String, generation: Int? = null) {
        val a = args.joinToString(",") { JSONObject.quote(it) }
        main.post {
            if (generation != null && generation != connGen) return@post
            web.evaluateJavascript("window.$fn&&window.$fn($a)", null)
        }
    }

    // ---------- Cari TV (NSD / mDNS) ----------

    private fun startDiscovery() {
        stopDiscovery()
        found.clear()
        pushFound()
        val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        if (multicastLock == null) {
            multicastLock = wifi?.createMulticastLock("gamehub-ctrl")?.apply {
                setReferenceCounted(false)
            }
        }
        multicastLock?.acquire()

        val l = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(serviceType: String) {}
            override fun onDiscoveryStopped(serviceType: String) {}

            override fun onServiceFound(s: NsdServiceInfo) {
                main.post {
                    pending.add(s)
                    resolveNext()
                }
            }

            override fun onServiceLost(s: NsdServiceInfo) {
                main.post {
                    found.remove(s.serviceName)
                    pushFound()
                }
            }

            override fun onStartDiscoveryFailed(serviceType: String, code: Int) {
                main.post {
                    discovery = null
                    js("onDiscoveryError", code.toString())
                }
            }

            override fun onStopDiscoveryFailed(serviceType: String, code: Int) {}
        }
        discovery = l
        try {
            nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, l)
        } catch (e: Exception) {
            discovery = null
            diagnostics.fault("discovery")
            js("onDiscoveryError", "?")
        }
    }

    private fun stopDiscovery() {
        discovery?.let {
            try {
                nsd.stopServiceDiscovery(it)
            } catch (_: Exception) {
            }
        }
        discovery = null
        pending.clear()
        multicastLock?.let { if (it.isHeld) it.release() }
    }

    /** Android lama hanya benarkan satu resolve pada satu masa, jadi kita beratur. */
    @Suppress("DEPRECATION")
    private fun resolveNext() {
        if (resolving) return
        val s = pending.removeFirstOrNull() ?: return
        resolving = true
        try {
            nsd.resolveService(s, object : NsdManager.ResolveListener {
                override fun onResolveFailed(si: NsdServiceInfo, code: Int) {
                    main.post {
                        resolving = false
                        resolveNext()
                    }
                }

                override fun onServiceResolved(si: NsdServiceInfo) {
                    main.post {
                        resolving = false
                        val h = hostString(si)
                        if (h != null) {
                            found[si.serviceName] = JSONObject()
                                .put("name", si.serviceName)
                                .put("host", h)
                                .put("port", si.port)
                            pushFound()
                        }
                        resolveNext()
                    }
                }
            })
        } catch (e: Exception) {
            resolving = false
            diagnostics.fault("discovery")
        }
    }

    @Suppress("DEPRECATION")
    private fun hostString(si: NsdServiceInfo): String? {
        val addrs: List<InetAddress> =
            if (Build.VERSION.SDK_INT >= 34) si.hostAddresses else listOfNotNull(si.host)
        val a = addrs.firstOrNull { it is Inet4Address } ?: addrs.firstOrNull() ?: return null
        val s = a.hostAddress ?: return null
        return if (a is Inet6Address) "[" + s.substringBefore('%') + "]" else s
    }

    private fun pushFound() {
        val arr = JSONArray()
        found.values.forEach { arr.put(it) }
        js("onTvsFound", arr.toString())
    }

    // ---------- Sambungan WebSocket ke TV ----------

    private fun connect(host: String, port: Int) {
        val gen = ++connGen
        ws?.close(1000, null)
        ws = null
        js("onConnState", "connecting", generation = gen)
        val req = try {
            val literal = lanHost(host, port)
            val url = okhttp3.HttpUrl.Builder().scheme("http").host(literal).port(port).build()
            Request.Builder().url(url).build()
        } catch (e: Exception) {
            diagnostics.fault("connect")
            js("onConnState", "error", "URL tidak sah", generation = gen)
            return
        }
        ws = http.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (gen == connGen) js("onConnState", "open", generation = gen)
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (gen == connGen) {
                    if (text.length > 65536 || text.toByteArray(Charsets.UTF_8).size > 65536) webSocket.close(1009, "message too large")
                    else js("onTvMessage", text, generation = gen)
                }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (gen == connGen) {
                    main.post {
                        if (gen == connGen) {
                            motion.stop()
                            ws = null
                        }
                    }
                    js("onConnState", "closed", if (reason == "replaced") reason else "", generation = gen)
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (gen == connGen) {
                    main.post {
                        if (gen == connGen) {
                            motion.stop()
                            ws = null
                        }
                    }
                    diagnostics.fault("transport")
                    js("onConnState", "error", "", generation = gen)
                }
            }
        })
    }

    private fun disconnect() {
        motion.stop()
        connGen++
        ws?.close(1000, "bye")
        ws = null
        js("onConnState", "closed", "user", generation = connGen)
    }

    // ---------- Jambatan JS ----------

    private val motion by lazy { MotionSensors(getSystemService(Context.SENSOR_SERVICE) as? SensorManager) }

    inner class Bridge {
        @JavascriptInterface
        fun motionStart(profile: String, gain: Double, dead: Double, smooth: Double, hz: Int, tx: Int): String {
            return try {
                motion.start(MotionConfig(Profile.valueOf(profile),gain,dead,smooth,hz,tx))
            } catch (_: RuntimeException) { motion.stop(); "" }
        }
        @JavascriptInterface fun motionRead() = motion.read()
        @JavascriptInterface fun motionCenter() { motion.center() }
        @JavascriptInterface fun motionStop() = motion.stop()

        @JavascriptInterface
        fun startDiscovery() {
            main.post { this@MainActivity.startDiscovery() }
        }

        @JavascriptInterface
        fun stopDiscovery() {
            main.post { this@MainActivity.stopDiscovery() }
        }

        @JavascriptInterface
        fun connect(host: String, port: Int) {
            main.post { this@MainActivity.connect(host, port) }
        }

        @JavascriptInterface
        fun disconnect() {
            main.post { this@MainActivity.disconnect() }
        }

        @JavascriptInterface
        fun send(json: String) {
            if (json.length <= 32768 && json.toByteArray(Charsets.UTF_8).size <= 32768) ws?.send(json)
        }

        @JavascriptInterface
        fun capabilities(): String {
            val motor = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            return motion.capabilities()
                .put("motor", motor?.hasVibrator() == true)
                .toString()
        }

        @JavascriptInterface
        fun vibrate(ms: Int) {
            val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            val d = pulseDuration(ms, prefs.getString("p_haptic", null)?.toIntOrNull() ?: 2)
            if (d == 0L || !v.hasVibrator()) return
            if (Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(d)
            }
        }

        @JavascriptInterface
        fun deviceId(): String {
            var id = prefs.getString("deviceId", null)
            if (id == null) {
                id = UUID.randomUUID().toString()
                prefs.edit().putString("deviceId", id).apply()
            }
            return id
        }

        @JavascriptInterface
        fun getPref(key: String): String = prefs.getString("p_$key", "") ?: ""

        @JavascriptInterface
        fun setPref(key: String, value: String) {
            prefs.edit().putString("p_$key", value).apply()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("(window.ctrlBack&&window.ctrlBack())?'1':'0'") { r ->
            if (r != "\"1\"") finish()
        }
    }

    override fun onPause() {
        motion.foreground(false)
        web.evaluateJavascript("window.controllerPause?.(true)", null)
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        motion.foreground(true)
        web.evaluateJavascript("window.controllerPause?.(false)", null)
    }

    override fun onDestroy() {
        motion.foreground(false)
        stopDiscovery()
        connGen++
        ws?.close(1000, "bye")
        ws = null
        web.destroy()
        super.onDestroy()
    }
}
