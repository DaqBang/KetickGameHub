package com.ketick.gamehub.tv

import org.java_websocket.drafts.Draft_6455
import org.java_websocket.extensions.IExtension
import org.java_websocket.protocols.Protocol
import java.nio.ByteBuffer
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import org.java_websocket.drafts.Draft
import org.java_websocket.exceptions.InvalidDataException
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
class GameServer(port: Int, private val deadlines: ScheduledExecutorService,
                 private val origin: () -> String?, private val listener: Listener) :
    WebSocketServer(InetSocketAddress(port), listOf(Draft_6455(emptyList<IExtension>(), listOf(Protocol("")), 32768))) {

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
    private val budgets = ConcurrentHashMap<WebSocket, RateBudget>()
    private val globalBudget = RateBudget(400.0, 800.0)
    private val paired = java.util.Collections.newSetFromMap(ConcurrentHashMap<Int, Boolean>())


    init {
        isReuseAddr = true
        connectionLostTimeout = 8
    }

    override fun onStart() {
        listener.onStarted(port)
    }

    override fun onWebsocketHandshakeReceivedAsServer(conn: WebSocket, draft: Draft, request: ClientHandshake):
        org.java_websocket.handshake.ServerHandshakeBuilder {
        val source = if (request.hasFieldValue("Origin")) request.getFieldValue("Origin") else null
        if (!JoinPolicy.allowed(request.resourceDescriptor, source, request.getFieldValue("Host"), origin(), port))
            throw InvalidDataException(1008, "connection refused")
        return super.onWebsocketHandshakeReceivedAsServer(conn, draft, request)
    }

    @Synchronized override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
        if (ids.size >= 16) {
            conn.close(1008, "connection refused")
            return
        }
        budgets[conn] = RateBudget(100.0, 200.0)
        val id = next.getAndIncrement()
        ids[conn] = id
        conns[id] = conn
        listener.onOpen(id)
        deadlines.schedule({
            if (ids[conn] == id && !paired.contains(id)) conn.close(1008, "pairing timeout")
        }, 10L, TimeUnit.SECONDS)
    }

    override fun onClose(conn: WebSocket, code: Int, reason: String?, remote: Boolean) {
        budgets.remove(conn)
        val id = ids.remove(conn) ?: return
        conns.remove(id)
        paired.remove(id)
        listener.onClose(id)
    }

    override fun onMessage(conn: WebSocket, message: String) {
        val id = ids[conn] ?: return
        if (message.length > 32768 || message.toByteArray(Charsets.UTF_8).size > 32768) {
            conn.close(1009, "message too large")
            return
        }
        if (budgets[conn]?.allow() != true || !globalBudget.allow()) {
            conn.close(1008, "rate limit")
            return
        }
        listener.onMessage(id, message)
    }

    override fun onMessage(conn: WebSocket, message: ByteBuffer) {
        conn.close(1003, "text only")
    }

    override fun onError(conn: WebSocket?, ex: Exception) {
        // conn == null bermaksud ralat pada server sendiri (contoh: port sudah digunakan)
        if (conn == null) listener.onFailed(ex)
    }

    fun confirmPairing(cid: Int) {
        if (conns[cid]?.isOpen == true) paired.add(cid)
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
