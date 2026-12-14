package com.ketick.gamehub.tv

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Log
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.Collections

const val SERVICE_TYPE = "_ketickhub._tcp."
const val DEFAULT_PORT = 8765

class MainActivity : Activity() {

    private lateinit var web: WebView
    private var server: GameServer? = null
    private var serverPort = 0
    private var pageReady = false
    private val queue = ArrayList<String>()
    private var nsdListener: NsdManager.RegistrationListener? = null
    private var multicastLock: WifiManager.MulticastLock? = null
    private lateinit var tvName: String

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        tvName = (Settings.Global.getString(contentResolver, "device_name") ?: Build.MODEL)
            .ifBlank { "Android TV" }

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#0b0b1a"))
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.textZoom = 100
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                pageReady = true
                queue.forEach { deliver(it) }
                queue.clear()
            }
        }
        web.addJavascriptInterface(Bridge(), "HubNative")
        setContentView(web)
        web.loadUrl("file:///android_asset/tv/index.html")
        web.requestFocus()

        val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
        multicastLock = wifi?.createMulticastLock("gamehub")?.apply {
            setReferenceCounted(false)
            acquire()
        }

        startServer(DEFAULT_PORT)
    }

    // ---------- Server ----------

    private fun startServer(port: Int) {
        val s = GameServer(port, object : GameServer.Listener {
            override fun onStarted(port: Int) {
                runOnUiThread {
                    serverPort = port
                    registerNsd(port)
                    emit(
                        JSONObject().put("t", "info").put("ip", localIp())
                            .put("port", port).put("name", tvName)
                    )
                }
            }

            override fun onOpen(cid: Int) = emit(JSONObject().put("t", "open").put("cid", cid))

            override fun onMessage(cid: Int, msg: String) =
                emit(JSONObject().put("t", "msg").put("cid", cid).put("data", msg))

            override fun onClose(cid: Int) = emit(JSONObject().put("t", "close").put("cid", cid))

            override fun onFailed(e: Exception) {
                Log.e("GameHub", "server error", e)
                runOnUiThread {
                    // Port 8765 sibuk? Cuba port rawak.
                    if (serverPort == 0 && port != 0) startServer(0)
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
                Log.i("GameHub", "NSD registered as ${s.serviceName}")
            }

            override fun onRegistrationFailed(s: NsdServiceInfo, code: Int) {
                Log.e("GameHub", "NSD register failed $code")
            }

            override fun onServiceUnregistered(s: NsdServiceInfo) {}
            override fun onUnregistrationFailed(s: NsdServiceInfo, code: Int) {}
        }
        nsdListener = l
        try {
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, l)
        } catch (e: Exception) {
            Log.e("GameHub", "NSD", e)
        }
    }

    // ---------- Hantar event ke JavaScript ----------

    private fun emit(o: JSONObject) {
        val s = o.toString()
        runOnUiThread {
            if (pageReady) deliver(s) else queue.add(s)
        }
    }

    private fun deliver(s: String) {
        web.evaluateJavascript(
            "window.onHubEvent&&window.onHubEvent(${JSONObject.quote(s)})", null
        )
    }

    inner class Bridge {
        @JavascriptInterface
        fun send(cid: Int, json: String) {
            server?.sendTo(cid, json)
        }

        @JavascriptInterface
        fun kick(cid: Int) {
            server?.kick(cid)
        }

        @JavascriptInterface
        fun info(): String = JSONObject()
            .put("ip", localIp())
            .put("port", serverPort)
            .put("name", tvName)
            .toString()
    }

    private fun localIp(): String {
        try {
            val ifs = NetworkInterface.getNetworkInterfaces() ?: return "?"
            for (ni in Collections.list(ifs)) {
                if (!ni.isUp || ni.isLoopback) continue
                for (a in Collections.list(ni.inetAddresses)) {
                    if (a is Inet4Address && !a.isLoopbackAddress) {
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
