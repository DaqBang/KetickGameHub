package com.ketick.gamehub.controller

import java.net.Inet6Address
import java.net.InetAddress

internal fun lanHost(host: String, port: Int): String {
    // Literal local address only; no URL injection or remote redirects.
    val literal = host.removePrefix("[").removeSuffix("]")
    require(port in 1..65535 && (literal.matches(Regex("[0-9.]+")) || (literal.contains(':') && literal.matches(Regex("[0-9a-fA-F:.]+")))))
    val address = InetAddress.getByName(literal)
    val ula = address is Inet6Address && (address.address[0].toInt() and 0xfe) == 0xfc
    require(address.isSiteLocalAddress || address.isLinkLocalAddress || ula) { "Alamat LAN diperlukan" }
    return literal
}
