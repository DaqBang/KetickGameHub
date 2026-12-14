package com.ketick.gamehub.tv

import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import java.net.InetSocketAddress
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * Server WebSocket dalam TV. Setiap phone = satu sambungan dengan id (cid).
 * Semua logik game ada dalam JavaScript (assets/tv); kelas ini cuma hantar mesej.
 */
class GameServer(port: Int, private val listener: Listener) :
    WebSocketServer(InetSocketAddress(port)) {

    interface Listener {
        fun onStarted(port: Int)
        fun onOpen(cid: Int)
        fun onMessage(cid: Int, msg: String)
        fun onClose(cid: Int)
        fun onFailed(e: Exception)
    }

    private val ids = ConcurrentHashMap<WebSocket, Int>()
    private val conns = ConcurrentHashMap<Int, WebSocket>()
    private val next = AtomicInteger(1)

    init {
        isReuseAddr = true
        connectionLostTimeout = 8
    }

    override fun onStart() {
        listener.onStarted(port)
    }

    override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
        val id = next.getAndIncrement()
        ids[conn] = id
        conns[id] = conn
        listener.onOpen(id)
    }

    override fun onClose(conn: WebSocket, code: Int, reason: String?, remote: Boolean) {
        val id = ids.remove(conn) ?: return
        conns.remove(id)
        listener.onClose(id)
    }

    override fun onMessage(conn: WebSocket, message: String) {
        val id = ids[conn] ?: return
        listener.onMessage(id, message)
    }

    override fun onError(conn: WebSocket?, ex: Exception) {
        // conn == null bermaksud ralat pada server sendiri (contoh: port sudah digunakan)
        if (conn == null) listener.onFailed(ex)
    }

    fun sendTo(cid: Int, msg: String) {
        val c = conns[cid] ?: return
        if (c.isOpen) {
            try {
                c.send(msg)
            } catch (_: Exception) {
            }
        }
    }

    fun kick(cid: Int) {
        conns[cid]?.close(1000, "replaced")
    }
}
