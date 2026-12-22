package com.ketick.gamehub

import android.content.pm.ApplicationInfo
import android.os.Debug
import android.os.Process
import android.os.SystemClock
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView

/** Only fixed event codes and numeric counters may cross the logging boundary. */
internal class Diagnostics {
    private var lastWall = SystemClock.elapsedRealtime()
    private var lastCpu = Process.getElapsedCpuTime()
    private val errors = mutableMapOf<String, Int>()

    companion object {
        private val codes = setOf("server", "discovery", "connect", "transport", "storage",
            "game", "timer", "render", "script", "promise", "protocol")

        fun safeCode(code: String?) = code?.takeIf { it in codes } ?: "unknown"

        fun cpuPercent(cpuMs: Long, wallMs: Long): Long =
            if (wallMs > 0) cpuMs.coerceAtLeast(0) * 100 / wallMs else 0
    }

    // Log the first occurrence, then powers of two to bound repeated failures.
    @JavascriptInterface
    @Synchronized fun fault(raw: String?) {
        val code = safeCode(raw)
        val count = (errors[code] ?: 0) + 1
        errors[code] = count
        if (Integer.bitCount(count) == 1) Log.w("GameHubQA", "event=$code count=$count")
    }

    @JavascriptInterface
    @Synchronized fun sample(fps: Int, rtt: Int) {
        val now = SystemClock.elapsedRealtime()
        val elapsed = now - lastWall
        if (elapsed < 4500 || fps !in 0..500 || rtt !in -1..60000) return
        val cpu = Process.getElapsedCpuTime()
        val usage = cpuPercent(cpu - lastCpu, elapsed)
        lastWall = now
        lastCpu = cpu
        // Runs on the bridge thread, never on the Android UI thread.
        Log.i("GameHubQA", "cpuPct=$usage pssKiB=${Debug.getPss()} rafFps=$fps rttMs=$rtt")
    }

    fun attach(web: WebView) {
        if (web.context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
            web.addJavascriptInterface(this, "GameHubQA")
    }

    fun start(web: WebView) {
        web.evaluateJavascript("""
            (() => {
              if (!window.GameHubQA || window.qaActive) return;
              window.qaActive = true;
              let start = performance.now(), frames = 0;
              function frame(now) {
                frames++;
                if (now - start >= 5000) {
                  const rtt = typeof S !== 'undefined' && Number.isFinite(S.rtt) ? S.rtt : -1;
                  GameHubQA.sample(Math.round(frames * 1000 / (now - start)), rtt);
                  frames = 0;
                  start = now;
                }
                requestAnimationFrame(frame);
              }
              requestAnimationFrame(frame);
            })();
        """.trimIndent(), null)
    }
}
