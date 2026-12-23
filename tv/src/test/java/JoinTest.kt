package com.ketick.gamehub.tv

import com.google.zxing.*
import com.google.zxing.common.HybridBinarizer
import org.junit.Assert.*
import org.junit.Test
import java.io.File
import java.net.*
import java.util.concurrent.*

class JoinTest {
    @Test fun qrDecodesOnlyToTheCurrentAddress() {
        listOf("?", "127.0.0.1", "10.1.1.256", "10.0.1.01", "host", "10.0.1.2/").forEach {
            assertNull(JoinPolicy.url(it, 8080))
        }
        assertNull(JoinPolicy.url("10.0.0.1", 0))
        val url = JoinPolicy.url("192.168.100.245", 65535)!!
        val matrix = JoinPolicy.matrix(url)
        val n = kotlin.math.sqrt(matrix.length.toDouble()).toInt()
        val size = n * 6
        val pixels = IntArray(size*size) { i ->
            if (matrix[(i / size / 6)*n + i % size / 6] == '1') 0 else 0xffffff
        }
        val image = BinaryBitmap(HybridBinarizer(RGBLuminanceSource(size,size,pixels)))
        assertEquals("http://192.168.100.245:65535/", MultiFormatReader().decode(image).text)
    }

    @Test fun separateNativeAndWebOrigins() {
        val origin = "http://192.168.1.3:18888"
        val host = "192.168.1.3:8765"
        fun allow(path: String, source: String?, authority: String = host) =
            JoinPolicy.allowed(path, source, authority, origin, 8765)
        assertTrue(allow("/", null))
        assertTrue(allow("/join", origin))
        assertFalse(allow("/", origin))
        assertFalse(allow("/join", origin, "other:8765"))
        for (bad in listOf(null, "null", "", "$origin/", "$origin.evil", "http://192.168.1.3:8765"))
            assertFalse(allow("/join", bad))
    }

    @Test fun boundedHttpAllowlist() {
        val ip = "192.168.1.3"
        JoinServer({ip},{8765}) { "__SOCKET__".toByteArray() }.use { server ->
            server.start()
            val url = URI(server.origin!!)
            fun get(path: String, host: String = url.authority, method: String = "GET") =
                Socket("127.0.0.1", url.port).use {
                    it.soTimeout = 2500
                    it.getOutputStream().write("$method $path HTTP/1.1\r\nHost: $host\r\n\r\n".toByteArray())
                    it.getInputStream().bufferedReader().readText()
                }
            val response = get("/")
            assertTrue(response.contains("frame-ancestors 'none'"))
            assertTrue(response.endsWith("ws://$ip:8765/join"))
            assertTrue(get("/neon/covers/buzz.webp").contains("Content-Type: image/webp"))
            assertTrue(get("/", "foreign").startsWith("HTTP/1.1 404"))
            assertTrue(get("/", method="POST").startsWith("HTTP/1.1 404"))
            for (path in listOf("/../tv/index.html", "/%2e%2e/tv", "/neon/../ctrl.js", "/native.js",
                "//ctrl.js", "/%252e%252e", "/ctrl.js?x", "/tv/security.js", "/a\\b", "/ctrl.js%00"))
                assertTrue(path, get(path).startsWith("HTTP/1.1 404"))
        }
    }

    // Test-only pipe substitutes for the Android WebView bridge. Both listeners are production code.
    @Test(timeout=240000) fun liveServers() {
        val ip = NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback }
            .flatMap { it.inetAddresses.toList() }.filterIsInstance<Inet4Address>()
            .firstOrNull { it.isSiteLocalAddress }?.hostAddress ?: "192.168.1.3"
        val deadlines = Executors.newSingleThreadScheduledExecutor()
        val ready = CompletableFuture<Int>()
        val events = LinkedBlockingQueue<String>()
        val web = JoinServer({ip}, {ready.getNow(0)}) { path ->
            val file = File("src/main/assets",path)
            (if (file.isFile) file else File("build/generated/joinAssets",path)).readBytes()
        }
        val game = GameServer(0, deadlines, {web.origin}, object : GameServer.Listener {
            override fun onStarted(port: Int) { ready.complete(port) }
            override fun onFailed(e: Exception) { ready.completeExceptionally(e) }
            override fun onOpen(cid: Int) { events.add("open $cid") }
            override fun onMessage(cid: Int, msg: String) { events.add("msg $cid $msg") }
            override fun onClose(cid: Int) { events.add("close $cid") }
        })
        try {
            game.start()
            val port = ready.get(10,TimeUnit.SECONDS)
            web.start()
            assertTrue(port > 0 && web.origin != null)
            val python = System.getenv("KETICK_PYTHON") ?: return
            val process = ProcessBuilder(python, "-u", "../tests/instant-browser.py", web.origin!!,
                port.toString(), JoinPolicy.matrix(web.origin!!))
                .redirectError(ProcessBuilder.Redirect.INHERIT).start()
            try {
                val writer = Thread {
                    val stream = process.outputStream.bufferedWriter()
                    while (process.isAlive) {
                        val event = events.poll(1,TimeUnit.SECONDS) ?: continue
                        stream.write(event)
                        stream.newLine()
                        stream.flush()
                    }
                }
                writer.start()
                // Substitute in-memory delivery for Android Binder. The launcher and scene
                // formats here are the production ArenaAdapter and StickSample implementations.
                val frames = mutableListOf<Int>()
                val stick = StickSample()
                val engine = ArenaAdapter({ true }, {}, { x, y ->
                    stick.update(x, y, 100)
                    frames.add(stick.read(100))
                }, {}, { _, _ -> })
                engine.launch(1)
                engine.ready(1)
                process.inputStream.bufferedReader().forEachLine {
                    val command = it.split(" ", limit=3)
                    val id = command[1].toInt()
                    when (command[0]) {
                        "stick" -> engine.move(1, id, command[2].toInt())
                        "send" -> game.sendTo(id, command[2])
                        "confirm" -> game.confirmPairing(id)
                        "kick" -> game.kick(id)
                        else -> error("unexpected bridge command")
                    }
                }
                assertEquals(0,process.waitFor())
                writer.join(1500)
                engine.dispose()
                val right = frames.first { it shr 8 > 130 }
                assertEquals(25700, frames.last())
                System.getenv("KETICK_GODOT")?.let { binary ->
                    val replay = ProcessBuilder(binary, "--headless", "--path", "../godot",
                        "--script", "res://verify.gd", "--", right.toString(), frames.last().toString())
                        .redirectErrorStream(true).start()
                    try {
                        assertTrue(replay.waitFor(30, TimeUnit.SECONDS))
                        val log = replay.inputStream.bufferedReader().readText()
                        assertEquals(log, 0, replay.exitValue())
                        assertTrue(log, "PASS Smart Controller movement" in log && "ERROR" !in log)
                    } finally { replay.destroyForcibly() }
                }
            } finally { process.destroy() }
        } finally {
            web.close()
            game.stop(500)
            deadlines.shutdownNow()
        }
    }
}
