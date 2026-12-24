package com.ketick.gamehub.tv

enum class EngineFailure(val message: String) {
    GLES("OpenGL ES 3.0 or newer required. Classic games remain available."),
    EGL("EGL could not verify a GLES 3 context. Check Hardware Diagnostics."),
    MEMORY("Insufficient free memory for 3D. Close other apps and retry."),
    ASSETS("Godot project files missing or unreadable. Reinstall the TV APK."),
    NATIVE("Godot native library missing or failed to load. Check the TV APK and ABI."),
    TIMEOUT("Godot startup timed out. Return to Settings and check available memory."),
    CHILD("The 3D process terminated unexpectedly. Classic games remain available."),
    UNKNOWN("Godot could not initialize. Check Hardware Diagnostics."),
    CHECKING("Checking graphics support. Please retry shortly.")
}

const val MIB = 1048576L
data class Capability(
    val declared: Int, val context: Int?, val assets: Boolean, val libraries: Boolean,
    val total: Long, val available: Long, val threshold: Long,
    val lowRam: Boolean, val underPressure: Boolean
) {
    val ultra = lowRam || total < 1536*MIB || available < 512*MIB
    // A launch reserve above the OS pressure watermark, not a measured Godot footprint.
    val minimum = maxOf(320*MIB, threshold + 192*MIB)
    val failure: EngineFailure? get() = when {
        declared in 1 until 0x30000 -> EngineFailure.GLES
        !assets -> EngineFailure.ASSETS
        !libraries -> EngineFailure.NATIVE
        context == null -> EngineFailure.CHECKING
        context == 0 -> EngineFailure.EGL
        context < 3 -> EngineFailure.GLES
        total <= 0 || available > total || threshold <= 0 || underPressure || available < minimum -> EngineFailure.MEMORY
        else -> null
    }
}

// No legacy renderer is registered. A future implementation must use the same
// session-bound seats and release resources before returning to the launcher.
interface LegacyGameAdapter : EngineAdapter {
    val gameId: String
    fun offerInput(slot: Int, revision: Int, command: Int, elapsedMs: Long)
}
