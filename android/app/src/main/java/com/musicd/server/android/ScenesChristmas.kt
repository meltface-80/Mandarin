package com.musicd.server.android

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

/*
 * Christmas's scenes (item 719, ReportScenes.kt): two snowmen on a bank of snow along the foot, one each side,
 * throwing snowballs at each other in turn (the arm wound back over the head, flung forward, the ball arcing across
 * and bursting on the other); and every eighteen seconds Santa's sleigh, its four reindeer galloping ahead, the
 * first one's nose aglow, crossing the sky left to right with a trail of sparkles.
 */

private val SNOW = Color(0xFFF7FBFF)
private val SHADE = Color(0xFFCADCEB)
private val COAL = Color(0xFF1B1B1B)
private val CARROT = Color(0xFFF08A24)
private val TWIG = Color(0xFF6B4423)
private val SCARF = Color(0xFFD23A3A)
private val FUR = Color(0xFF8B5A2B)
private val ANTLER = Color(0xFFD9B98C)
private val SLEIGH = Color(0xFFC62828)
private val GOLD = Color(0xFFF2C94C)
private val HAT = Color(0xFF3B3F4A)
private val HAT_EDGE = Color(0xFF8A93A6)
private val SKIN = Color(0xFFF5C9A6)

/** A throw every [THROW] seconds between them, left first. */
private const val THROW = 5f

internal fun DrawScope.christmasScene(t: Float, dp: Float) {
    val ground = size.height - 14 * dp
    snowBank(dp)
    val left = Offset(size.width * 0.15f, ground)
    val right = Offset(size.width * 0.85f, ground)
    // Both snowmen, then the snowballs over them.
    snowman(left, 1f, raise(turn(t, 0f)), hat = true, dp = dp)
    snowman(right, -1f, raise(turn(t, 0.5f)), hat = false, dp = dp)
    snowball(turn(t, 0f), left, right, 1f, dp)
    snowball(turn(t, 0.5f), right, left, -1f, dp)
    sleigh(t, dp)
}

private fun DrawScope.snowBank(dp: Float) {
    val w = size.width
    val h = size.height
    drawRect(SNOW, Offset(0f, h - 14 * dp), Size(w, 14 * dp))
    for (i in 0..6) drawOval(SNOW, Offset(w * i / 6f - 55 * dp, h - 24 * dp - (i % 2) * 4 * dp), Size(110 * dp, 26 * dp))
}

// The thrower's arm: 0 at rest, to 0.6 wound back over the head, to 1 flung forward.
private fun raise(u: Float): Float = if (u > 1f) 0f else when {
    u < 0.18f -> u / 0.18f * 0.6f
    u < 0.25f -> 0.6f + (u - 0.18f) / 0.07f * 0.4f
    u < 0.40f -> 1f - (u - 0.25f) / 0.15f
    else -> 0f
}

// How far through its own throw a snowman is (0 to 1, more once its turn is over): left first, the right [shift] later.
private fun turn(t: Float, shift: Float): Float = scCycle(t, THROW * 2, -shift * THROW * 2) * 2f

// The snowball thrown at [them] at [u] (turn()): in flight, then bursting on them.
private fun DrawScope.snowball(u: Float, at: Offset, them: Offset, facing: Float, dp: Float) {
    if (u in 0.25f..0.47f) {
        val p = (u - 0.25f) / 0.22f
        val release = handAt(at, facing, 1f, dp)
        val target = Offset(them.x - facing * 10 * dp, them.y - 52 * dp)
        val x = scLerp(release.x, target.x, p)
        val y = scLerp(release.y, target.y, p) - sin(p * PI.toFloat()) * 110 * dp
        drawCircle(SNOW, 5.5f * dp, Offset(x, y))
        drawCircle(SHADE, 5.5f * dp, Offset(x, y), style = Stroke(dp))
    } else if (u in 0.47f..0.58f) {
        val q = (u - 0.47f) / 0.11f
        val hit = Offset(them.x - facing * 14 * dp, them.y - 52 * dp)
        for (k in 0 until 9) {
            val a = k / 9f * 2 * PI.toFloat()
            drawCircle(SNOW.scFade(1f - q), (1f - q) * 3.5f * dp + dp, Offset(hit.x + cos(a) * q * 22 * dp, hit.y + sin(a) * q * 22 * dp))
        }
    }
}

// Where the throwing hand is at [r] (raise()).
private fun handAt(at: Offset, facing: Float, r: Float, dp: Float): Offset {
    val chest = at.y - 48 * dp - 17 * dp * 0.7f
    val rest = Offset(at.x - facing * 34 * dp, chest + 8 * dp)
    val back = Offset(at.x - facing * 22 * dp, chest - 28 * dp)
    val flung = Offset(at.x + facing * 20 * dp, chest - 24 * dp)
    return if (r <= 0.6f) {
        val f = r / 0.6f
        Offset(scLerp(rest.x, back.x, f), scLerp(rest.y, back.y, f))
    } else {
        val f = (r - 0.6f) / 0.4f
        Offset(scLerp(back.x, flung.x, f), scLerp(back.y, flung.y, f))
    }
}

// A snowman: three balls, coal eyes and buttons, a carrot nose toward the other, twig arms, a hat or a scarf.
private fun DrawScope.snowman(at: Offset, facing: Float, r: Float, hat: Boolean, dp: Float) {
    val r1 = 24 * dp
    val r2 = 17 * dp
    val r3 = 12 * dp
    val c1 = Offset(at.x, at.y - r1)
    val c2 = Offset(at.x, c1.y - r1 - r2 * 0.7f)
    val c3 = Offset(at.x, c2.y - r2 - r3 * 0.7f)
    val hand = handAt(at, facing, r, dp)
    val shoulderBack = Offset(at.x - facing * r2 * 0.8f, c2.y)
    drawLine(TWIG, shoulderBack, hand, 2.5f * dp, StrokeCap.Round)
    for ((c, rad) in listOf(c1 to r1, c2 to r2, c3 to r3)) {
        drawCircle(SNOW, rad, c)
        drawCircle(SHADE, rad * 0.9f, Offset(c.x - facing * rad * 0.15f, c.y + rad * 0.12f), style = Stroke(dp * 1.2f))
    }
    val front = Offset(at.x + facing * r2 * 0.8f, c2.y)
    val frontEnd = Offset(at.x + facing * (r2 + 16 * dp), c2.y + 6 * dp)
    drawLine(TWIG, front, frontEnd, 2.5f * dp, StrokeCap.Round)
    drawLine(TWIG, Offset(scLerp(front.x, frontEnd.x, 0.7f), scLerp(front.y, frontEnd.y, 0.7f)), Offset(frontEnd.x, frontEnd.y - 6 * dp), 2f * dp, StrokeCap.Round)
    for (k in 0..2) drawCircle(COAL, 1.6f * dp, Offset(at.x + facing * 2 * dp, c2.y - 6 * dp + k * 6 * dp))
    drawCircle(COAL, 1.5f * dp, Offset(at.x + facing * 1 * dp, c3.y - 3 * dp))
    drawCircle(COAL, 1.5f * dp, Offset(at.x + facing * 6 * dp, c3.y - 3 * dp))
    val nose = Path().apply {
        moveTo(at.x + facing * 3 * dp, c3.y - 1 * dp)
        lineTo(at.x + facing * 14 * dp, c3.y + 1 * dp)
        lineTo(at.x + facing * 3 * dp, c3.y + 3 * dp)
        close()
    }
    drawPath(nose, CARROT)
    if (hat) {
        drawRect(HAT, Offset(at.x - 12 * dp, c3.y - r3 - 1 * dp), Size(24 * dp, 3 * dp))
        drawRect(HAT, Offset(at.x - 8 * dp, c3.y - r3 - 14 * dp), Size(16 * dp, 14 * dp))
        drawRect(HAT_EDGE, Offset(at.x - 8 * dp, c3.y - r3 - 14 * dp), Size(16 * dp, 14 * dp), style = Stroke(dp))
        drawRect(SCARF, Offset(at.x - 8 * dp, c3.y - r3 - 5 * dp), Size(16 * dp, 3 * dp))
    } else {
        drawRect(SCARF, Offset(at.x - r3, c3.y + r3 * 0.6f), Size(r3 * 2, 4 * dp))
        drawRect(SCARF, Offset(at.x - facing * r3 * 0.6f - 2 * dp, c3.y + r3 * 0.6f), Size(5 * dp, 13 * dp))
    }
}

// Santa's sleigh: across the sky in the first eight seconds of every eighteen.
private fun DrawScope.sleigh(t: Float, dp: Float) {
    val p = (t % 18f) / 8f
    if (p > 1f) return
    val span = size.width + 320 * dp
    val sx = -280 * dp + p * span
    val y = size.height * 0.17f + scWave(t, 0.6f) * 10 * dp - p * 24 * dp
    // A trail of sparkles behind.
    for (k in 1..10) {
        val back = k * 14 * dp
        val tw = 0.5f + 0.5f * scWave(t, 3f, k * 0.37f)
        drawCircle(GOLD.scFade((1f - k / 11f) * tw), (2.2f - k * 0.15f) * dp, Offset(sx - back, y - 8 * dp + scWave(t - k * 0.1f, 0.6f) * 6 * dp))
    }
    val lead = sx + 70 * dp + 3 * 40 * dp
    drawLine(GOLD.scFade(0.8f), Offset(sx + 46 * dp, y - 14 * dp), Offset(lead, y - 18 * dp), 1.2f * dp)
    for (i in 0..3) reindeer(t, Offset(sx + 70 * dp + i * 40 * dp, y - 18 * dp + scWave(t, 1.2f, i * 0.25f) * 3 * dp), i * 0.9f, i == 3, dp)
    // The sleigh: a red body curled up at the front on a gold runner, the sack, Santa.
    drawCircle(Color(0xFF7A4E2D), 10 * dp, Offset(sx + 8 * dp, y - 26 * dp))
    drawCircle(SLEIGH, 10 * dp, Offset(sx + 24 * dp, y - 26 * dp))
    drawCircle(SKIN, 4.5f * dp, Offset(sx + 27 * dp, y - 38 * dp))
    drawCircle(SNOW, 5f * dp, Offset(sx + 28 * dp, y - 34 * dp))
    val cap = Path().apply {
        moveTo(sx + 22 * dp, y - 41 * dp)
        lineTo(sx + 32 * dp, y - 41 * dp)
        lineTo(sx + 36 * dp, y - 51 * dp)
        close()
    }
    drawPath(cap, SLEIGH)
    drawCircle(SNOW, 2.4f * dp, Offset(sx + 36 * dp, y - 51 * dp))
    drawRect(SNOW, Offset(sx + 21 * dp, y - 42.5f * dp), Size(12 * dp, 3 * dp))
    val body = Path().apply {
        moveTo(sx, y - 24 * dp)
        lineTo(sx + 40 * dp, y - 24 * dp)
        scQuad(sx + 40 * dp, y - 24 * dp, sx + 52 * dp, y - 26 * dp, sx + 50 * dp, y - 14 * dp)
        lineTo(sx + 4 * dp, y - 8 * dp)
        close()
    }
    drawPath(body, SLEIGH)
    drawLine(GOLD, Offset(sx + 2 * dp, y - 17 * dp), Offset(sx + 46 * dp, y - 19 * dp), 1.5f * dp)
    val runner = Path().apply {
        moveTo(sx - 4 * dp, y - 2 * dp)
        lineTo(sx + 50 * dp, y - 2 * dp)
        scQuad(sx + 50 * dp, y - 2 * dp, sx + 60 * dp, y - 3 * dp, sx + 58 * dp, y - 12 * dp)
    }
    drawPath(runner, GOLD, style = Stroke(2 * dp, cap = StrokeCap.Round))
    drawLine(GOLD, Offset(sx + 10 * dp, y - 8 * dp), Offset(sx + 10 * dp, y - 2 * dp), 1.5f * dp)
    drawLine(GOLD, Offset(sx + 38 * dp, y - 10 * dp), Offset(sx + 38 * dp, y - 2 * dp), 1.5f * dp)
}

// A reindeer galloping right at [at] (its middle), its legs swinging by [phase]; the [lead] one's nose aglow.
private fun DrawScope.reindeer(t: Float, at: Offset, phase: Float, lead: Boolean, dp: Float) {
    val swing = sin(t * 12f + phase) * 0.7f
    for ((dx, s) in listOf(-10f to swing, -6f to -swing, 8f to -swing, 12f to swing)) {
        val hip = Offset(at.x + dx * dp, at.y + 4 * dp)
        drawLine(FUR, hip, Offset(hip.x + sin(s) * 10 * dp, hip.y + cos(s) * 10 * dp), 2 * dp, StrokeCap.Round)
    }
    drawOval(FUR, Offset(at.x - 15 * dp, at.y - 6 * dp), Size(30 * dp, 13 * dp))
    drawLine(FUR, Offset(at.x + 11 * dp, at.y - 2 * dp), Offset(at.x + 17 * dp, at.y - 11 * dp), 5 * dp, StrokeCap.Round)
    drawOval(FUR, Offset(at.x + 14 * dp, at.y - 16 * dp), Size(11 * dp, 7 * dp))
    drawCircle(SNOW, 1.6f * dp, Offset(at.x - 15 * dp, at.y - 3 * dp))
    for (side in listOf(-1f, 1f)) {
        val base = Offset(at.x + 17 * dp + side * dp, at.y - 15 * dp)
        val tip = Offset(base.x - 4 * dp + side * 2 * dp, base.y - 10 * dp)
        drawLine(ANTLER, base, tip, 1.4f * dp, StrokeCap.Round)
        drawLine(ANTLER, Offset(scLerp(base.x, tip.x, 0.5f), scLerp(base.y, tip.y, 0.5f)), Offset(base.x - 7 * dp, base.y - 7 * dp), 1.2f * dp, StrokeCap.Round)
    }
    val nose = Offset(at.x + 25 * dp, at.y - 12.5f * dp)
    if (lead) {
        val glow = 0.6f + 0.4f * abs(scWave(t, 1.3f))
        drawCircle(Brush.radialGradient(listOf(Color(0xCCFF3B3B), Color.Transparent), nose, 9 * dp), 9 * dp * glow, nose)
        drawCircle(Color(0xFFFF3B3B), 2.4f * dp, nose)
    } else drawCircle(COAL, 1.6f * dp, nose)
}
