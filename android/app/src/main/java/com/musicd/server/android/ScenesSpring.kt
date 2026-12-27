package com.musicd.server.android

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

/*
 * Spring's scenes (item 719, ReportScenes.kt), over its drifting petals: flowers growing up from the grass along
 * the foot and opening one after another, swaying; butterflies fluttering over them; and every twenty-two seconds a
 * small cloud bringing a quick shower, a rainbow after it.
 */

private val GRASS = Color(0xFF5E9B4A)
private val STALK = Color(0xFF4C8A3C)
private val PETALS = listOf(Color(0xFFF8B4C8), Color(0xFFF9D56E), Color(0xFFFFFFFF), Color(0xFFC9A7F2), Color(0xFFF08CAE))
private val HEART = Color(0xFFF2B33D)
private val WINGS = listOf(Color(0xFFF7A8C4) to Color(0xFFF3D36B), Color(0xFF9FD3F2) to Color(0xFFFFFFFF), Color(0xFFF9C46B) to Color(0xFFF08C3A))
private val CLOUD = Color(0xFFD5DEE6)
private val RAIN = Color(0xFFBFE3FA)
private val RAINBOW = listOf(Color(0xFFE85C5C), Color(0xFFF2A14B), Color(0xFFF5DA5B), Color(0xFF6CC56F), Color(0xFF5AA6E8), Color(0xFF9A7AE0))

internal fun DrawScope.springScene(t: Float, dp: Float) {
    shower(t, dp)
    meadow(t, dp)
    for (i in WINGS.indices) butterfly(t, i, dp)
}

// The grass, and eight flowers grown from it in turn and opened, swaying.
private fun DrawScope.meadow(t: Float, dp: Float) {
    val h = size.height
    for (k in 0 until 40) {
        val x = size.width * k / 39f
        val tall = (8 + scHash(k) * 10) * dp
        drawLine(GRASS, Offset(x, h), Offset(x + scWave(t, 0.5f, k * 0.1f) * 2 * dp, h - tall), 2 * dp, StrokeCap.Round)
    }
    drawRect(GRASS, Offset(0f, h - 6 * dp), Size(size.width, 6 * dp))
    for (k in 0 until 8) {
        val x = size.width * (k + 0.5f) / 8f + (scHash(k + 7) - 0.5f) * 20 * dp
        val grow = scEase((t - k * 0.45f) / 2.4f)
        if (grow <= 0f) continue
        val tall = (30 + (k % 3) * 10) * dp * grow
        val sway = scWave(t, 0.4f, k * 0.23f) * 4 * dp * grow
        val top = Offset(x + sway, h - 6 * dp - tall)
        drawLine(STALK, Offset(x, h - 6 * dp), top, 2.2f * dp, StrokeCap.Round)
        drawOval(STALK, Offset(x - (if (k % 2 == 0) 10f else 0f) * dp, h - 6 * dp - tall * 0.45f), Size(10 * dp, 5 * dp))
        val open = scEase((t - k * 0.45f - 2.0f) / 1.2f)
        if (open <= 0f) continue
        val petal = PETALS[k % PETALS.size]
        for (j in 0 until 5) rotate(j * 72f + k * 11f, top) {
            drawOval(petal, Offset(top.x - 3.5f * dp * open, top.y - 11 * dp * open), Size(7 * dp * open, 10 * dp * open))
        }
        drawCircle(HEART, 3.5f * dp * open, top)
    }
}

// A butterfly looping over the meadow, its wings opening and closing.
private fun DrawScope.butterfly(t: Float, i: Int, px: Float) {
    val dp = px * 1.4f
    val x = size.width * (0.5f + 0.42f * sin(t * (0.21f + i * 0.05f) + i * 2.1f))
    val y = size.height * (0.8f - 0.12f * i) + sin(t * (0.53f + i * 0.07f) + i) * 40 * px
    val flap = 0.25f + 0.75f * abs(cos(t * (9f + i)))
    val (a, b) = WINGS[i]
    for (side in listOf(-1f, 1f)) {
        val w = 11 * dp * flap
        drawOval(a, Offset(if (side < 0) x - w else x, y - 10 * dp), Size(w, 11 * dp))
        drawOval(b, Offset(if (side < 0) x - w * 0.8f else x, y), Size(w * 0.8f, 8 * dp))
    }
    drawLine(Color(0xFF2B2420), Offset(x, y - 9 * dp), Offset(x, y + 7 * dp), 1.8f * dp, StrokeCap.Round)
    drawLine(Color(0xFF2B2420), Offset(x, y - 9 * dp), Offset(x - 4 * dp, y - 14 * dp), dp)
    drawLine(Color(0xFF2B2420), Offset(x, y - 9 * dp), Offset(x + 4 * dp, y - 14 * dp), dp)
}

// The shower: a cloud drifts in, rains five seconds and goes; the rainbow after it.
private fun DrawScope.shower(t: Float, dp: Float) {
    val s = scCycle(t, 22f, -3f) * 22f
    val bow = scClamp((s - 6f) / 1.5f) * scClamp((13f - s) / 2f)
    if (bow > 0f) {
        val c = Offset(size.width * 0.5f, size.height * 1.02f)
        for ((k, colour) in RAINBOW.withIndex()) {
            val r = size.width * 0.62f - k * 9 * dp
            drawArc(colour.scFade(bow * 0.55f), 180f, 180f, false, Offset(c.x - r, c.y - r), Size(r * 2, r * 2), style = Stroke(9 * dp))
        }
    }
    val a = scClamp(s / 1.5f) * scClamp((8f - s) / 1.5f)
    if (a <= 0f) return
    val cx = scLerp(size.width * 0.2f, size.width * 0.42f, scClamp(s / 8f))
    val cy = size.height * 0.24f
    if (s in 1.5f..6.5f) {
        val rain = scClamp((s - 1.5f) / 0.5f) * scClamp((6.5f - s) / 0.5f)
        for (k in 0 until 22) {
            val x = cx - 50 * dp + scHash(k) * 100 * dp
            val fall = scCycle(t, 0.7f, scHash(k + 9))
            val y = cy + 14 * dp + fall * size.height * 0.28f
            drawLine(RAIN.scFade(rain * (1f - fall * 0.5f)), Offset(x, y), Offset(x - 2 * dp, y + 10 * dp), 1.5f * dp, StrokeCap.Round)
        }
    }
    for ((dx, dy, r) in listOf(Triple(-34f, 6f, 20f), Triple(-10f, -6f, 26f), Triple(18f, 0f, 22f), Triple(38f, 8f, 16f)))
        drawCircle(CLOUD.scFade(a), r * dp, Offset(cx + dx * dp, cy + dy * dp))
    drawRect(CLOUD.scFade(a), Offset(cx - 34 * dp, cy + 4 * dp), Size(72 * dp, 20 * dp))
}
