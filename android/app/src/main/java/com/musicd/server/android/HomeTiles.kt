package com.musicd.server.android

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.platform.LocalDensity
import com.musicd.server.client.WallPrefs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.pow
import kotlinx.coroutines.flow.first

/*
 * Home's own tiles (bug list item 57): Random Album's turning disc (its tile in HomeTimeMachine.kt), and how wide a cover
 * today's album asks for. An album's tile is the walls' (AlbumTile.kt), with ★ Today on today's album; Home's rows are
 * icons (item 657, HomeIcons.kt).
 */

/** How wide a cover Home's tiles ask for (the page's tileImgSize for a 144 tile): in device pixels to the next 100, within 200 and 500. */
@Composable
internal fun homeCoverPx(prefs: WallPrefs): Int {
    val density = LocalDensity.current.density
    return (ceil(144 * prefs.tile * min(2f, density) / 100f) * 100).toInt().coerceIn(200, 500)
}

/**
 * Random Album's disc (the page's .unheard-disc and playUnheard): two slow turns as Home is drawn, then still; while
 * an album is being found it speeds up (seven and a half times, eased over 0.6 s, the page's rampDisc) and turns on,
 * then slows and comes to rest at the end of the turn it is on, so the angle never jumps.
 */
internal class DiscSpin {
    var angle by mutableFloatStateOf(0f)
        private set
    var finding by mutableStateOf(false)
        private set
    private var speed = 0f
    private var from = 0f; private var to = 0f; private var rampAt = 0L
    private var stopAt: Float? = 720f

    init { ramp(SLOW) }
    private fun ramp(target: Float) { from = speed; to = target; rampAt = System.currentTimeMillis() }
    fun start() { finding = true; stopAt = null; ramp(SLOW * 7.5f) }
    fun stop() { finding = false; ramp(SLOW); stopAt = (floor(angle / 360f) + 1) * 360f }

    /** Turns the disc, a frame at a time while it moves. */
    suspend fun run() {
        var last = withFrameMillis { it }
        while (true) {
            val now = withFrameMillis { it }
            val dt = (now - last).coerceIn(0L, 100L); last = now
            val k = ((System.currentTimeMillis() - rampAt) / 600f).coerceIn(0f, 1f)
            speed = from + (to - from) * (1 - (1 - k).pow(3))
            val stop = stopAt
            // Still: no frames asked for until a Random Album sets it turning again (item 158: ten a second, all the time Home was up).
            if (stop != null && angle >= stop) { angle = stop; speed = 0f; from = 0f; to = 0f; snapshotFlow { finding }.first { it }; last = withFrameMillis { it }; continue }
            angle += speed * dt
            if (stop != null && angle > stop) angle = stop
        }
    }

    companion object { const val SLOW = 360f / 6000f }
}
