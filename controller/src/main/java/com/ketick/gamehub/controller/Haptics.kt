package com.ketick.gamehub.controller

// Duration works on API 23 and motors without amplitude control.
internal fun pulseDuration(ms: Int, level: Int): Long {
    val duration = ms.coerceIn(0, 1000).toLong()
    return when (level) {
        1 -> (duration + 1) / 2
        2 -> duration
        else -> 0L
    }
}
