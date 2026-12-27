package com.musicd.server.android

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import kotlin.math.PI
import kotlin.math.sin

/*
 * Halloween's scenes (item 719, ReportScenes.kt), 15 to 31 October: a big moon low in the sky's corner, bats
 * flapping across it, ghosts rising from the foot of the screen in turn, swaying and fading as they go, and three
 * jack-o'-lanterns on a dark hill among the gravestones, grinning with slanted eyes, their candlelight flickering.
 */

private val MOON = Color(0xFFF3E9C6)
private val BAT = Color(0xFF120A18)
private val GHOST = Color(0xFFF4F1FA)
private val PUMPKIN = Color(0xFFE8741C)
private val RIDGE = Color(0xFFB9531A)
private val STEM = Color(0xFF4E6B2A)
private val HILL = Color(0xFF140B1C)
private val STONE = Color(0xFF3A3346)
private val FLAME = Color(0xFFFFD34D)
private val EMBER = Color(0xFFFF8A1F)

internal fun DrawScope.halloweenScene(t: Float, dp: Float) {
    moon(dp)
    for (i in 0..3) bat(t, i, dp)
    ghost(t, 0, size.width * 0.24f, dp)
    ghost(t, 1, size.width * 0.72f, dp)
    hill(dp)
    val ground = size.height - 16 * dp
    lantern(t, Offset(size.width * 0.16f, ground), 0.9f, 0, dp)
    lantern(t, Offset(size.width * 0.5f, ground + 2 * dp), 1.15f, 1, dp)
    lantern(t, Offset(size.width * 0.84f, ground), 0.85f, 2, dp)
}

private fun DrawScope.moon(dp: Float) {
    val c = Offset(size.width * 0.8f, size.height * 0.15f)
    val r = 44 * dp
    drawCircle(Brush.radialGradient(listOf(MOON.copy(alpha = 0.35f), Color.Transparent), c, r * 2.4f), r * 2.4f, c)
    drawCircle(MOON, r, c)
    for ((dx, dy, rr) in listOf(Triple(-14f, -8f, 9f), Triple(12f, 10f, 7f), Triple(4f, -18f, 5f), Triple(-6f, 16f, 4f)))
        drawCircle(Color(0xFFD9CDA4), rr * dp, Offset(c.x + dx * dp, c.y + dy * dp))
}

// A bat across the sky, left to right, its wings beating.
private fun DrawScope.bat(t: Float, i: Int, dp: Float) {
    val span = size.width + 120 * dp
    val speed = (38f + i * 9f) * dp
    val x = ((t * speed + scHash(i) * span) % span) - 60 * dp
    val y = size.height * (0.1f + 0.05f * i) + scWave(t, 0.35f, i * 0.3f) * 16 * dp
    val f = scWave(t, 2.6f, i * 0.4f)
    val s = (0.8f + 0.1f * i) * dp
    for (side in listOf(-1f, 1f)) {
        val wing = Path().apply {
            moveTo(x + side * 3 * s, y - 2 * s)
            lineTo(x + side * 12 * s, y - 7 * s - f * 9 * s)
            lineTo(x + side * 22 * s, y - 3 * s - f * 12 * s)
            lineTo(x + side * 18 * s, y + 2 * s - f * 6 * s)
            lineTo(x + side * 14 * s, y - f * 4 * s)
            lineTo(x + side * 10 * s, y + 3 * s - f * 3 * s)
            lineTo(x + side * 4 * s, y + 3 * s)
            close()
        }
        drawPath(wing, BAT)
        val ear = Path().apply { moveTo(x + side * 1.5f * s, y - 4 * s); lineTo(x + side * 3.5f * s, y - 9 * s); lineTo(x + side * 4 * s, y - 3 * s); close() }
        drawPath(ear, BAT)
    }
    drawOval(BAT, Offset(x - 4 * s, y - 5 * s), Size(8 * s, 10 * s))
}

// A ghost rising from the foot of the screen every ten seconds ([i] five apart), swaying, fading in then out.
private fun DrawScope.ghost(t: Float, i: Int, x0: Float, dp: Float) {
    val p = scCycle(t, 10f, -i * 5f)
    val a = scClamp(p / 0.15f) * scClamp((1f - p) / 0.3f)
    if (a <= 0f) return
    val x = x0 + scWave(t, 0.4f, i * 0.5f) * 22 * dp
    val y = scLerp(size.height - 40 * dp, size.height * 0.58f, p)
    val r = 17 * dp
    val body = Path().apply {
        moveTo(x - r, y)
        cubicTo(x - r, y - r * 1.35f, x + r, y - r * 1.35f, x + r, y)
        lineTo(x + r, y + r * 1.3f)
        // A wavy hem, rippling.
        val n = 4
        for (k in 0 until n) {
            val x1 = x + r - (k + 1) * 2 * r / n
            val dip = if ((k % 2 == 0)) 5f else -2f
            val wob = sin(t * 5f + k + i) * 2.5f
            scQuad(x + r - k * 2 * r / n, y + r * 1.3f, (x + r - (k + 0.5f) * 2 * r / n), y + r * 1.3f + (dip + wob) * dp, x1, y + r * 1.3f)
        }
        close()
    }
    drawPath(body, GHOST.scFade(a * 0.9f))
    drawOval(BAT.scFade(a), Offset(x - 8 * dp, y - 8 * dp), Size(5 * dp, 7 * dp))
    drawOval(BAT.scFade(a), Offset(x + 3 * dp, y - 8 * dp), Size(5 * dp, 7 * dp))
    drawOval(BAT.scFade(a), Offset(x - 3 * dp, y + 2 * dp), Size(6 * dp, 8 * dp))
}

private fun DrawScope.hill(dp: Float) {
    val w = size.width
    val h = size.height
    val path = Path().apply {
        moveTo(0f, h - 30 * dp)
        scQuad(0f, h - 30 * dp, w * 0.3f, h - 52 * dp, w * 0.6f, h - 34 * dp)
        scQuad(w * 0.6f, h - 34 * dp, w * 0.85f, h - 22 * dp, w, h - 38 * dp)
        lineTo(w, h)
        lineTo(0f, h)
        close()
    }
    drawPath(path, HILL)
    for ((fx, tilt) in listOf(0.33f to -0.08f, 0.66f to 0.1f, 0.94f to 0f)) {
        val x = w * fx
        val base = h - 30 * dp
        val stone = Path().apply {
            moveTo(x - 9 * dp, base)
            lineTo(x - 9 * dp + tilt * 20 * dp, base - 18 * dp)
            cubicTo(x - 8 * dp + tilt * 20 * dp, base - 28 * dp, x + 10 * dp + tilt * 20 * dp, base - 28 * dp, x + 9 * dp + tilt * 20 * dp, base - 18 * dp)
            lineTo(x + 9 * dp, base)
            close()
        }
        drawPath(stone, STONE)
        drawLine(HILL, Offset(x - 4 * dp + tilt * 14 * dp, base - 16 * dp), Offset(x + 4 * dp + tilt * 14 * dp, base - 16 * dp), 1.5f * dp)
    }
}

// A jack-o'-lantern standing at [at], [scale] of its size: ridged, slanted eyes and a jagged grin lit from inside.
private fun DrawScope.lantern(t: Float, at: Offset, scale: Float, i: Int, dp: Float) {
    val u = dp * scale
    val flick = scClamp(0.65f + 0.2f * sin(t * 11f + i * 2f) + 0.15f * sin(t * 7.3f + i))
    val c = Offset(at.x, at.y - 18 * u)
    drawCircle(Brush.radialGradient(listOf(EMBER.copy(alpha = 0.45f * flick), Color.Transparent), c, 54 * u), 54 * u, c)
    drawOval(RIDGE, Offset(c.x - 26 * u, c.y - 18 * u), Size(30 * u, 36 * u))
    drawOval(RIDGE, Offset(c.x - 4 * u, c.y - 18 * u), Size(30 * u, 36 * u))
    drawOval(PUMPKIN, Offset(c.x - 21 * u, c.y - 19 * u), Size(42 * u, 38 * u))
    drawOval(PUMPKIN.copy(red = 0.95f), Offset(c.x - 9 * u, c.y - 19 * u), Size(18 * u, 38 * u))
    drawRect(STEM, Offset(c.x - 2.5f * u, c.y - 25 * u), Size(5 * u, 8 * u))
    val light = Color(
        red = scLerp(FLAME.red, EMBER.red, 1f - flick), green = scLerp(FLAME.green, EMBER.green, 1f - flick),
        blue = scLerp(FLAME.blue, EMBER.blue, 1f - flick))
    for (side in listOf(-1f, 1f)) {
        // Eyes slanted down toward the nose: a scowl.
        val eye = Path().apply {
            moveTo(c.x + side * 3 * u, c.y - 4 * u)
            lineTo(c.x + side * 15 * u, c.y - 11 * u)
            lineTo(c.x + side * 12 * u, c.y - 1 * u)
            close()
        }
        drawPath(eye, light)
    }
    val nose = Path().apply { moveTo(c.x, c.y - 1 * u); lineTo(c.x - 3 * u, c.y + 4 * u); lineTo(c.x + 3 * u, c.y + 4 * u); close() }
    drawPath(nose, light)
    val grin = Path().apply {
        moveTo(c.x - 16 * u, c.y + 5 * u)
        val teeth = 6
        for (k in 0..teeth) {
            val x = c.x - 16 * u + k * 32 * u / teeth
            lineTo(x, c.y + (if (k % 2 == 0) 7f else 11f) * u + sin(k / teeth.toFloat() * PI.toFloat()) * 3 * u)
        }
        lineTo(c.x + 16 * u, c.y + 5 * u)
        scQuad(c.x + 16 * u, c.y + 5 * u, c.x, c.y + 26 * u, c.x - 16 * u, c.y + 5 * u)
        close()
    }
    drawPath(grin, light)
}
