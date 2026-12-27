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
import kotlin.math.cos
import kotlin.math.sin

/*
 * Autumn's scenes (item 719, ReportScenes.kt), over its drifting leaves: a gust every nine seconds whirling a
 * handful of leaves across the screen with streaks of wind; a squirrel bounding along the foot, stopping halfway to
 * sit up with its acorn and flick its tail, then off; geese in a V crossing the sky; fallen leaves along the foot.
 */

private val LEAVES = listOf(Color(0xFFE8742C), Color(0xFFC94A1C), Color(0xFFF4C25B), Color(0xFFA8521E))
private val SQUIRREL = Color(0xFFB0602A)
private val SQUIRREL_LIGHT = Color(0xFFE3A774)
private val ACORN = Color(0xFF8A5A2B)
private val CUP = Color(0xFF5C3B1E)
private val GOOSE = Color(0xFFEADFCF)
private val WIND = Color(0xFFFFF3E0)

internal fun DrawScope.autumnScene(t: Float, dp: Float) {
    fallen(dp)
    geese(t, dp)
    gust(t, dp)
    squirrel(t, dp)
}

private fun DrawScope.leaf(at: Offset, s: Float, turn: Float, colour: Color) = rotate(turn, at) {
    drawOval(colour, Offset(at.x - s / 2, at.y - s * 0.32f), Size(s, s * 0.64f))
    drawLine(colour.copy(alpha = 0.6f), Offset(at.x - s * 0.62f, at.y), Offset(at.x + s * 0.5f, at.y), strokeWidth = s * 0.08f)
}

// A drift of fallen leaves along the foot, where they lie.
private fun DrawScope.fallen(dp: Float) {
    for (k in 0 until 26) {
        val x = size.width * scHash(k)
        val y = size.height - (4 + scHash(k + 40) * 14) * dp
        leaf(Offset(x, y), (9 + scHash(k + 80) * 7) * dp, scHash(k + 120) * 360f, LEAVES[k % LEAVES.size])
    }
}

// The gust: the first three and a half seconds of every nine.
private fun DrawScope.gust(t: Float, dp: Float) {
    val p = scCycle(t, 9f, -2f) * 9f / 3.5f
    if (p > 1f) return
    val a = scClamp(p / 0.15f) * scClamp((1f - p) / 0.2f)
    val band = size.height * 0.64f
    for (j in 0..2) {
        val y = band + (j - 1) * 26 * dp
        val x0 = scLerp(-size.width * 0.4f, size.width * 1.1f, p) - j * 40 * dp
        val streak = Path().apply {
            moveTo(x0, y)
            scQuad(x0, y, x0 + 60 * dp, y - 12 * dp, x0 + 120 * dp, y)
            scQuad(x0 + 120 * dp, y, x0 + 150 * dp, y + 8 * dp, x0 + 140 * dp, y + 14 * dp)
        }
        drawPath(streak, WIND.scFade(a * 0.45f), style = Stroke(1.6f * dp, cap = StrokeCap.Round))
    }
    for (k in 0 until 7) {
        val ang = p * 9f + k * 0.9f
        val r = (26 + k * 5) * dp
        val x = scLerp(-40 * dp, size.width + 40 * dp, scClamp(p * 1.1f - k * 0.02f)) + cos(ang) * r
        val y = band + sin(ang) * r * 0.6f
        leaf(Offset(x, y), (11 + k % 3 * 3) * dp, ang * 57f, LEAVES[k % LEAVES.size].scFade(a))
    }
}

// The squirrel: across the foot in the first five seconds of every fourteen, sitting up halfway.
private fun DrawScope.squirrel(t: Float, px: Float) {
    val dp = px * 1.4f
    val p = scCycle(t, 14f, -4f) * 14f / 5f
    if (p > 1f) return
    val w = size.width
    val sitting = p in 0.4f..0.62f
    val x = when {
        p < 0.4f -> scLerp(-40 * dp, w * 0.46f, p / 0.4f)
        sitting -> w * 0.46f
        else -> scLerp(w * 0.46f, w + 40 * dp, (p - 0.62f) / 0.38f)
    }
    val hop = if (sitting) 0f else abs(sin(t * 13f)) * 8 * dp
    val ground = size.height - 10 * px
    val y = ground - hop
    val flick = if (sitting) scWave(t, 2.2f) * 0.25f else 0f
    // The tail: a thick curl up behind.
    val tail = Path().apply {
        moveTo(x - 9 * dp, y - 6 * dp)
        cubicTo(x - 30 * dp, y - 8 * dp, x - 30 * dp - flick * 20 * dp, y - 36 * dp, x - 12 * dp - flick * 14 * dp, y - 38 * dp)
    }
    drawPath(tail, SQUIRREL, style = Stroke(11 * dp, cap = StrokeCap.Round))
    drawPath(tail, SQUIRREL_LIGHT.copy(alpha = 0.5f), style = Stroke(4 * dp, cap = StrokeCap.Round))
    if (sitting) {
        drawOval(SQUIRREL, Offset(x - 9 * dp, y - 24 * dp), Size(16 * dp, 24 * dp))
        drawOval(SQUIRREL_LIGHT, Offset(x - 3 * dp, y - 18 * dp), Size(8 * dp, 14 * dp))
        head(Offset(x + 3 * dp, y - 28 * dp), dp)
        acorn(Offset(x + 9 * dp, y - 20 * dp), dp)
    } else {
        drawOval(SQUIRREL, Offset(x - 12 * dp, y - 14 * dp), Size(24 * dp, 14 * dp))
        drawLine(SQUIRREL, Offset(x + 6 * dp, y - 3 * dp), Offset(x + 10 * dp + sin(t * 13f) * 4 * dp, y), 3 * dp, StrokeCap.Round)
        drawLine(SQUIRREL, Offset(x - 7 * dp, y - 3 * dp), Offset(x - 11 * dp - sin(t * 13f) * 4 * dp, y), 3 * dp, StrokeCap.Round)
        head(Offset(x + 13 * dp, y - 15 * dp), dp)
        acorn(Offset(x + 20 * dp, y - 12 * dp), dp)
    }
}

private fun DrawScope.head(c: Offset, dp: Float) {
    drawCircle(SQUIRREL, 6.5f * dp, c)
    val ear = Path().apply { moveTo(c.x - 3 * dp, c.y - 4 * dp); lineTo(c.x - 1 * dp, c.y - 11 * dp); lineTo(c.x + 2 * dp, c.y - 5 * dp); close() }
    drawPath(ear, SQUIRREL)
    drawCircle(Color(0xFF1A1008), 1.3f * dp, Offset(c.x + 2.5f * dp, c.y - 1.5f * dp))
}

private fun DrawScope.acorn(c: Offset, dp: Float) {
    drawOval(ACORN, Offset(c.x - 3 * dp, c.y - 2 * dp), Size(6 * dp, 7 * dp))
    drawOval(CUP, Offset(c.x - 3.5f * dp, c.y - 3.5f * dp), Size(7 * dp, 4 * dp))
}

// Geese in a V, right to left across the sky in the first nine seconds of every twenty-two.
private fun DrawScope.geese(t: Float, dp: Float) {
    val p = scCycle(t, 22f, -1f) * 22f / 9f
    if (p > 1f) return
    val lead = Offset(scLerp(size.width + 30 * dp, -120 * dp, p), size.height * 0.14f + scWave(t, 0.2f) * 6 * dp)
    for (k in 0..6) {
        val rank = (k + 1) / 2
        val side = if (k % 2 == 0) 1f else -1f
        val at = Offset(lead.x + rank * 22 * dp, lead.y + side * rank * 12 * dp)
        val f = scWave(t, 1.6f, k * 0.17f)
        drawOval(GOOSE, Offset(at.x - 6 * dp, at.y - 2.5f * dp), Size(13 * dp, 5 * dp))
        drawLine(GOOSE, Offset(at.x - 5 * dp, at.y), Offset(at.x - 11 * dp, at.y - 1.5f * dp), 2 * dp, StrokeCap.Round)
        drawLine(GOOSE, Offset(at.x, at.y), Offset(at.x + 3 * dp, at.y - 9 * dp * f), 2.2f * dp, StrokeCap.Round)
    }
}
