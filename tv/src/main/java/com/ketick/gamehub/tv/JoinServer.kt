package com.ketick.gamehub.tv

import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import java.io.Closeable
import java.io.IOException
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.ScheduledThreadPoolExecutor

internal object JoinPolicy {
    private val files = listOf("browser.js", "ctrl.js", "input.js", "motion.js", "smart.js", "kart.js", "club.js", "ar.js", "carar.js",
        "ctrl.css", "mobile.css", "smart.css").associate { "/$it" to "join/$it" } +
        (listOf("neon.css", "neon.js", "700-normal.woff2", "900-italic.woff2") +
            listOf("quiz","buzz","draw","impostor","ghost","carar").map { "covers/$it.webp" })
            .associate { "/neon/$it" to "tv/neon/$it" } + ("/" to "join/index.html")

    fun asset(path: String) = files[path]

    fun url(ip: String, port: Int): String? {
        val parts = ip.split('.')
        if (parts.size != 4 || port !in 1024..65535) return null
        val octets = parts.map { s -> s.toIntOrNull()?.takeIf { it in 0..255 && it.toString() == s } ?: return null }
        if (octets[0] !in 1..223 || octets[0] == 127) return null
        return "http://$ip:$port"
    }

    fun allowed(path: String, origin: String?, host: String, http: String?, wsPort: Int): Boolean {
        if (origin == null) return path == "/" // Android OkHttp
        return path == "/join" && http != null && origin == http &&
            host == http.removePrefix("http://").substringBefore(':') + ":" + wsPort
    }

    // Include ZXing's four-module white margin in the TV canvas.
    fun matrix(url: String): String {
        val bits = QRCodeWriter().encode("$url/", BarcodeFormat.QR_CODE, 1, 1)
        return buildString {
            for (y in 0 until bits.height) for (x in 0 until bits.width) append(if (bits[x,y]) '1' else '0')
        }
    }
}

/** GET-only, one bounded request per connection. Never interpret paths as filenames. */
internal class JoinServer(private val address: () -> String, private val wsPort: () -> Int,
                          private val read: (String) -> ByteArray) : Closeable {
    private val socket = ServerSocket(0, 24)
    private val workers = ThreadPoolExecutor(4, 4, 0, TimeUnit.SECONDS, ArrayBlockingQueue(16))
    // SO_TIMEOUT bounds reads only. Also close blocked writers and queued requests.
    private val timeouts = ScheduledThreadPoolExecutor(1).apply { removeOnCancelPolicy = true }
    private val budget = RateBudget(80.0, 240.0)
    val origin: String? get() = if (socket.isClosed || wsPort() == 0) null else JoinPolicy.url(address(), socket.localPort)

    fun start() {
        Thread({
            try {
                while (!socket.isClosed) {
                    val client = socket.accept()
                    if (!budget.allow()) { client.close(); continue }
                    try {
                        val expiry = timeouts.schedule({ client.close() }, 10, TimeUnit.SECONDS)
                        workers.execute {
                            try { client.use { serve(it) } } catch (_: IOException) { /* timeout or peer left */ }
                            finally { expiry.cancel(false) }
                        }
                    } catch (_: java.util.concurrent.RejectedExecutionException) { client.close() }
                }
            } catch (_: IOException) { close() }
        }, "ketick-http").start()
    }

    private fun serve(client: Socket) {
        client.soTimeout = 3000
        val input = client.getInputStream().buffered()
        val request = StringBuilder()
        val deadline = System.nanoTime() + 4_000_000_000L
        while (request.length < 8192 && System.nanoTime() < deadline) {
            val b = input.read()
            if (b !in 32..126 && b != 13 && b != 10) return
            request.append(b.toChar())
            if (b == 10 && request.endsWith("\r\n\r\n")) break
        }
        if (!request.endsWith("\r\n\r\n")) return
        val lines = request.toString().split("\r\n")
        val parts = lines.first().split(' ')
        val authority = origin?.removePrefix("http://") ?: return
        val hosts = lines.filter { it.startsWith("Host:", true) }
        val path = if (parts.size == 3 && parts[0] == "GET" && parts[2] == "HTTP/1.1" &&
            hosts.singleOrNull()?.substringAfter(':')?.trim() == authority) JoinPolicy.asset(parts[1]) else null
        val output = client.getOutputStream()
        if (path == null) {
            output.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray())
            return
        }
        val type = when (path.substringAfterLast('.')) {
            "html" -> "text/html; charset=utf-8"
            "js" -> "text/javascript; charset=utf-8"
            "css" -> "text/css"
            "woff2" -> "font/woff2"
            else -> "image/webp"
        }
        val endpoint = "ws://${authority.substringBefore(':')}:${wsPort()}/join"
        val bytes = if (path == "join/index.html") read(path).toString(Charsets.UTF_8)
            .replace("__SOCKET__", endpoint).toByteArray() else read(path)
        val headers = listOf("HTTP/1.1 200 OK","Content-Type: $type","Content-Length: ${bytes.size}",
            "Cache-Control: no-store", "Connection: close", "X-Content-Type-Options: nosniff",
            "Referrer-Policy: no-referrer", "Cross-Origin-Resource-Policy: same-origin",
            "Permissions-Policy: camera=(), microphone=(), accelerometer=(), gyroscope=(), magnetometer=()",
            "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                "img-src 'self' data:; font-src 'self'; connect-src $endpoint; base-uri 'none'; " +
                "form-action 'none'; frame-ancestors 'none'; worker-src 'none'")
        output.write((headers.joinToString("\r\n") + "\r\n\r\n").toByteArray())
        output.write(bytes)
    }

    override fun close() {
        socket.close()
        workers.shutdown()
        timeouts.shutdown()
    }
}
