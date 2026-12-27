package com.musicd.server.android

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import kotlin.math.abs
import kotlin.math.sin

/*
 * Summer's scenes (item 719, ReportScenes.kt), under its sun: the sea rolling in along the foot in three waves, a
 * strip of sand before it, a beach ball bouncing along the sand every eleven seconds, and seagulls gliding across
 * the sky.
 */

private val SEA = listOf(Color(0xFF1B7FAE), Color(0xFF2898C6), Color(0xFF4DB6E0))
private val FOAM = Color(0xFFFFFFFF)
private val SAND = Color(0xFFE9CF94)
private val SAND_DARK = Color(0xFFCDAE6E)
private val BALL = listOf(Color(0xFFE84545), Color(0xFFFFFFFF), Color(0xFF2F80ED), Color(0xFFF5D34B))
private val GULL = Color(0xFFFFFFFF)

internal fun DrawScope.summerScene(t: Float, dp: Float) {
    for (k in 0..2) gull(t, k, dp)
    sea(t, dp)
    beachBall(t, dp)
}

private fun DrawScope.sea(t: Float, dp: Float) {
    val w = size.width
    val sand = size.height - 26 * dp
    for (k in 0..2) {
        val top = sand - (54 - k * 16) * dp
        val len = (110 - k * 16) * dp
        val speed = (18f + k * 10f) * dp
        val path = Path().apply {
            moveTo(0f, size.height)
            var x = 0f
            while (x <= w + 6 * dp) {
                lineTo(x, top + sin((x + t * speed) / len * 6.283f) * (4 + k) * dp)
                x += 6 * dp
            }
            lineTo(w, size.height)
            close()
        }
        drawPath(path, SEA[k])
        if (k == 2) {
            val foam = Path().apply {
                var x = 0f
                moveTo(0f, top + sin((t * speed) / len * 6.283f) * (4 + k) * dp)
                while (x <= w + 6 * dp) {
                    lineTo(x, top + sin((x + t * speed) / len * 6.283f) * (4 + k) * dp)
                    x += 6 * dp
                }
            }
            drawPath(foam, FOAM.copy(alpha = 0.75f), style = Stroke(2 * dp, cap = StrokeCap.Round))
        }
    }
    drawRect(SAND, Offset(0f, sand), Size(w, size.height - sand))
    drawLine(FOAM.copy(alpha = 0.55f), Offset(0f, sand), Offset(w, sand), 1.5f * dp)
    for (k in 0 until 30) drawCircle(SAND_DARK, (0.8f + scHash(k) * 0.8f) * dp, Offset(w * scHash(k + 3), sand + (5 + scHash(k + 6) * 16) * dp))
}

// The beach ball across the sand in the first six seconds of every eleven, bouncing and turning.
private fun DrawScope.beachBall(t: Float, dp: Float) {
    val p = scCycle(t, 11f, -2f) * 11f / 6f
    if (p > 1f) return
    val r = 11 * dp
    val x = scLerp(-r * 2, size.width + r * 2, p)
    val y = size.height - 14 * dp - r - abs(sin(p * 3.1416f * 5f)) * 60 * dp * (1f - p * 0.4f)
    drawOval(Color(0x33000000), Offset(x - r, size.height - 16 * dp), Size(r * 2, 5 * dp))
    rotate(p * 900f, Offset(x, y)) {
        for (k in 0..3) drawArc(BALL[k], k * 90f, 90f, true, Offset(x - r, y - r), Size(r * 2, r * 2))
        drawCircle(FOAM, 2.5f * dp, Offset(x, y))
    }
    drawCircle(Color(0x55FFFFFF), r * 0.35f, Offset(x - r * 0.35f, y - r * 0.4f))
}

// A gull gliding right to left, wrapping round, now and then a beat of its wings.
private fun DrawScope.gull(t: Float, k: Int, dp: Float) {
    val span = size.width + 120 * dp
    val x = size.width + 60 * dp - ((t * (22f + k * 7f) * dp + scHash(k) * span) % span)
    val y = size.height * (0.17f + k * 0.035f) + scWave(t, 0.12f, k * 0.3f) * 10 * dp
    val beat = scClamp(scWave(t, 0.25f, k * 0.31f)) * scWave(t, 2.5f)
    val lift = (6 + beat * 4) * dp
    val s = (1f + k * 0.12f) * dp
    val wings = Path().apply {
        moveTo(x - 13 * s, y + 1 * s)
        scQuad(x - 13 * s, y + 1 * s, x - 6 * s, y - lift, x, y)
        scQuad(x, y, x + 6 * s, y - lift, x + 13 * s, y + 1 * s)
    }
    drawPath(wings, GULL, style = Stroke(2.2f * dp, cap = StrokeCap.Round))
}
