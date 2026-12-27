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
import kotlin.math.cos
import kotlin.math.sin

/*
 * Winter's scenes (item 719, ReportScenes.kt), 7 January to February, over its falling snow: the northern lights
 * rippling across the sky; icicles hanging from the top edge, a glint running along them and drops falling from
 * their tips; frost creeping in from two corners; a frozen pond along the foot with a skater gliding to and fro,
 * scratching lines in the ice; a robin on a snowy branch, bobbing; and a snowman built, ball by ball, then its face,
 * arms and hat, standing a while, melting away and built again.
 */

private val AURORA = listOf(Color(0xFF4DFFA6), Color(0xFF3FD9D9), Color(0xFFB57BFF))
private val ICE = Color(0xFFE6F6FF)
private val ICE_BLUE = Color(0xFF9FD4F2)
private val FROST = Color(0xFFEAF6FF)
private val POND = Color(0xFFBFE3F5)
private val POND_DEEP = Color(0xFF7FBFE3)
private val SNOW = Color(0xFFF7FBFF)
private val SKATER = Color(0xFF2B3A55)
private val WOOL = Color(0xFFD23A3A)
private val SKIN = Color(0xFFF5C9A6)
private val BARK = Color(0xFF5A3E2B)
private val ROBIN = Color(0xFF7A5C45)
private val BREAST = Color(0xFFE8642C)
private val COAL = Color(0xFF1B1B1B)
private val CARROT = Color(0xFFF08A24)

internal fun DrawScope.winterScene(t: Float, dp: Float, top: Float) {
    aurora(t, dp, top)
    icicles(t, dp)
    frost(t, Offset(0f, size.height), -1f, dp)
    frost(t, Offset(size.width, top + 60 * dp), 1f, dp)
    snowGround(dp)
    pond(t, dp)
    robin(t, dp)
    snowmanBuilt(t, dp)
}

// The northern lights: three ribbons of light rippling across the top of the sky, fading downward.
private fun DrawScope.aurora(t: Float, dp: Float, top: Float) {
    val step = 5 * dp
    for ((r, colour) in AURORA.withIndex()) {
        var x = 0f
        while (x <= size.width) {
            val f = x / size.width
            val y = top + size.height * (0.06f + 0.04f * r) + sin(f * 7.5f + t * 0.35f + r) * 18 * dp + sin(f * 19f - t * 0.5f) * 6 * dp
            val glow = 0.35f + 0.35f * sin(f * 11f + t * 0.8f + r * 2f)
            val long = (60 + 30 * sin(f * 5f + t * 0.3f + r)) * dp
            drawLine(Brush.verticalGradient(listOf(colour.copy(alpha = 0f), colour.copy(alpha = 0.55f * glow), colour.copy(alpha = 0f)), y - long * 0.3f, y + long),
                Offset(x, y - long * 0.3f), Offset(x, y + long), step * 1.15f)
            x += step
        }
    }
}

// Icicles along the top edge: lengths of their own, a glint running along them, drops gathering and falling.
private fun DrawScope.icicles(t: Float, dp: Float) {
    val gap = 17 * dp
    val n = (size.width / gap).toInt() + 1
    val glint = (t * 4f) % (n + 8)
    for (k in 0 until n) {
        val x = k * gap + gap / 2
        val long = (26 + scHash(k) * 44) * dp
        val half = (4 + scHash(k + 50) * 3) * dp
        val shape = Path().apply { moveTo(x - half, 0f); lineTo(x + half, 0f); lineTo(x + (scHash(k + 9) - 0.5f) * 2 * dp, long); close() }
        drawPath(shape, Brush.verticalGradient(listOf(ICE, ICE_BLUE.copy(alpha = 0.8f)), 0f, long))
        val shine = scClamp(1f - kotlin.math.abs(glint - k) / 1.5f)
        drawLine(Color.White.copy(alpha = 0.35f + 0.65f * shine), Offset(x - half * 0.4f, 2 * dp), Offset(x - half * 0.1f, long * 0.7f), (1f + shine) * dp, StrokeCap.Round)
        if (k % 3 == 1) {
            val p = scCycle(t, 3.5f + scHash(k + 20) * 2.5f, scHash(k + 30) * 4f)
            val tip = Offset(x, long + 2 * dp)
            if (p < 0.6f) drawCircle(ICE_BLUE, 2.6f * dp * (p / 0.6f), tip)
            else {
                val q = (p - 0.6f) / 0.4f
                drawCircle(ICE_BLUE.scFade(1f - q), 2.4f * dp, Offset(tip.x, tip.y + q * q * size.height * 0.3f))
            }
        }
    }
}

// Frost creeping from a corner at [at] (in over the first eight seconds), branching like a crystal; [side] which way it leans.
private fun DrawScope.frost(t: Float, at: Offset, side: Float, dp: Float) {
    val grown = scEase(t / 8f)
    val up = if (at.y > size.height / 2) -1f else 1f
    for (k in 0 until 5) {
        val a = (k / 4f) * (PI.toFloat() / 2)
        val dir = Offset(-side * cos(a), up * sin(a))
        frostBranch(at, dir, (70 + scHash(k) * 40) * dp * grown, 3, t, dp)
    }
}

private fun DrawScope.frostBranch(from: Offset, dir: Offset, long: Float, depth: Int, t: Float, dp: Float) {
    if (long < 4 * dp) return
    val to = Offset(from.x + dir.x * long, from.y + dir.y * long)
    val shimmer = 0.55f + 0.25f * sin(t * 1.3f + from.x * 0.02f)
    drawLine(FROST.copy(alpha = shimmer), from, to, (0.6f + depth * 0.4f) * dp, StrokeCap.Round)
    if (depth == 0) return
    for (j in 1..3) {
        val f = j / 4f
        val at = Offset(from.x + dir.x * long * f, from.y + dir.y * long * f)
        for (turn in listOf(0.7f, -0.7f)) {
            val c = cos(turn)
            val s = sin(turn)
            frostBranch(at, Offset(dir.x * c - dir.y * s, dir.x * s + dir.y * c), long * 0.32f * (1.2f - f), depth - 1, t, dp)
        }
    }
}

private fun DrawScope.snowGround(dp: Float) {
    drawRect(SNOW, Offset(0f, size.height - 12 * dp), Size(size.width, 12 * dp))
    for (i in 0..5) drawOval(SNOW, Offset(size.width * i / 5f - 50 * dp, size.height - 22 * dp), Size(100 * dp, 22 * dp))
}

// The pond along the foot, and the skater gliding to and fro across it, the ice scratched behind.
private fun DrawScope.pond(t: Float, dp: Float) {
    val c = Offset(size.width * 0.5f, size.height - 20 * dp)
    val w = size.width * 0.66f
    drawOval(Brush.verticalGradient(listOf(POND, POND_DEEP), c.y - 14 * dp, c.y + 14 * dp), Offset(c.x - w / 2, c.y - 14 * dp), Size(w, 28 * dp))
    drawLine(Color.White.copy(alpha = 0.6f), Offset(c.x - w * 0.3f, c.y - 6 * dp), Offset(c.x - w * 0.1f, c.y - 8 * dp), 1.5f * dp, StrokeCap.Round)
    fun at(s: Float) = Offset(c.x + sin(s * 0.55f) * w * 0.36f, c.y + sin(s * 1.1f) * 5 * dp)
    for (i in 1..14) drawLine(Color.White.copy(alpha = 0.5f * (1f - i / 15f)), at(t - i * 0.09f), at(t - (i - 1) * 0.09f), 1.2f * dp, StrokeCap.Round)
    val here = at(t)
    val facing = if (cos(t * 0.55f) >= 0f) 1f else -1f
    skater(t, here, facing, dp)
}

// A skater gliding [facing] (1 right): leaning in, arms out, one leg pushing back in turn, a scarf flying behind.
private fun DrawScope.skater(t: Float, foot: Offset, facing: Float, dp: Float) {
    val stride = sin(t * 2.4f)
    val hip = Offset(foot.x, foot.y - 18 * dp)
    val neck = Offset(hip.x + facing * 5 * dp, hip.y - 16 * dp)
    drawLine(SKATER, hip, Offset(foot.x + facing * 2 * dp, foot.y), 3.5f * dp, StrokeCap.Round)
    drawLine(SKATER, hip, Offset(hip.x - facing * (10 + stride * 6) * dp, foot.y - (4 + stride * 3) * dp), 3.5f * dp, StrokeCap.Round)
    drawLine(SKATER, hip, neck, 5 * dp, StrokeCap.Round)
    drawLine(SKATER, Offset(neck.x, neck.y + 3 * dp), Offset(neck.x + facing * 14 * dp, neck.y + 2 * dp - stride * 3 * dp), 2.6f * dp, StrokeCap.Round)
    drawLine(SKATER, Offset(neck.x, neck.y + 3 * dp), Offset(neck.x - facing * 13 * dp, neck.y + 5 * dp + stride * 3 * dp), 2.6f * dp, StrokeCap.Round)
    val scarf = Path().apply {
        moveTo(neck.x, neck.y + 1 * dp)
        scQuad(neck.x, neck.y + 1 * dp, neck.x - facing * 8 * dp, neck.y - 2 * dp + scWave(t, 3f) * 2 * dp, neck.x - facing * 15 * dp, neck.y + 1 * dp + scWave(t, 3f, 0.3f) * 3 * dp)
    }
    drawPath(scarf, WOOL, style = Stroke(2.5f * dp, cap = StrokeCap.Round))
    val head = Offset(neck.x + facing * 2 * dp, neck.y - 6 * dp)
    drawCircle(SKIN, 5 * dp, head)
    drawArc(WOOL, 180f, 180f, true, Offset(head.x - 5.5f * dp, head.y - 6 * dp), Size(11 * dp, 10 * dp))
    drawCircle(Color.White, 2 * dp, Offset(head.x, head.y - 7 * dp))
}

// A robin on a snowy branch reaching in from the left, bobbing, now and then a hop along it.
private fun DrawScope.robin(t: Float, dp: Float) {
    val y = size.height - 120 * dp
    drawLine(BARK, Offset(-4 * dp, y + 4 * dp), Offset(96 * dp, y - 6 * dp), 5 * dp, StrokeCap.Round)
    drawLine(BARK, Offset(60 * dp, y - 2 * dp), Offset(84 * dp, y - 18 * dp), 3 * dp, StrokeCap.Round)
    drawLine(SNOW, Offset(0f, y), Offset(92 * dp, y - 9 * dp), 3 * dp, StrokeCap.Round)
    val hopP = scCycle(t, 6f)
    val hop = if (hopP > 0.85f) sin((hopP - 0.85f) / 0.15f * PI.toFloat()) * 8 * dp else 0f
    val x = 44 * dp + (if (scCycle(t, 12f) > 0.5f) 10 * dp else 0f)
    val bodyY = y - 12 * dp - hop + (x - 44 * dp) * -0.1f
    val bob = if (scCycle(t, 1.7f) < 0.12f) 3 * dp else 0f
    drawLine(ROBIN, Offset(x - 6 * dp, bodyY + 2 * dp), Offset(x - 14 * dp, bodyY - 1 * dp), 4 * dp, StrokeCap.Round)
    drawOval(ROBIN, Offset(x - 8 * dp, bodyY - 6 * dp), Size(16 * dp, 13 * dp))
    drawOval(BREAST, Offset(x - 1 * dp, bodyY - 3 * dp), Size(9 * dp, 9 * dp))
    val head = Offset(x + 6 * dp, bodyY - 7 * dp + bob)
    drawCircle(ROBIN, 5.5f * dp, head)
    drawCircle(BREAST, 3 * dp, Offset(head.x + 1.5f * dp, head.y + 2 * dp))
    drawCircle(COAL, 1.1f * dp, Offset(head.x + 2 * dp, head.y - 1.5f * dp))
    val beak = Path().apply { moveTo(head.x + 5 * dp, head.y - 1 * dp); lineTo(head.x + 9 * dp, head.y); lineTo(head.x + 5 * dp, head.y + 1 * dp); close() }
    drawPath(beak, Color(0xFF3A2A1A))
    drawLine(Color(0xFF3A2A1A), Offset(x - 1 * dp, bodyY + 6 * dp), Offset(x - 1 * dp, bodyY + 11 * dp + hop), dp)
    drawLine(Color(0xFF3A2A1A), Offset(x + 2 * dp, bodyY + 6 * dp), Offset(x + 2 * dp, bodyY + 11 * dp + hop), dp)
}

// A snowman built at the right, every sixteen seconds: the base rolled in, the middle and head set on, then its face,
// arms and hat; it stands, fades away, and is built again.
private fun DrawScope.snowmanBuilt(t: Float, dp: Float) {
    val s = scCycle(t, 16f) * 16f
    val fade = scClamp((15.5f - s) / 1f)
    val x = size.width * 0.87f
    val ground = size.height - 12 * dp
    val r1 = 20 * dp
    val r2 = 14 * dp
    val r3 = 10 * dp
    val base = scEase(s / 2f)
    if (base <= 0f) return
    val roll = (1f - base) * 40 * dp
    drawCircle(SNOW.scFade(fade), r1 * base, Offset(x + roll, ground - r1 * base))
    val mid = scEase((s - 2f) / 1f)
    val c2y = ground - 2 * r1 - r2 * 0.7f
    if (mid > 0f) drawCircle(SNOW.scFade(fade), r2, Offset(x, scLerp(c2y - 80 * dp, c2y, mid)))
    val top = scEase((s - 3f) / 1f)
    val c3y = c2y - r2 - r3 * 0.7f
    if (top > 0f) drawCircle(SNOW.scFade(fade), r3, Offset(x, scLerp(c3y - 80 * dp, c3y, top)))
    val face = scEase((s - 4f) / 1f)
    if (face <= 0f) return
    drawCircle(COAL.scFade(fade * face), 1.5f * dp, Offset(x - 3.5f * dp, c3y - 2 * dp))
    drawCircle(COAL.scFade(fade * face), 1.5f * dp, Offset(x + 3.5f * dp, c3y - 2 * dp))
    val nose = Path().apply { moveTo(x - 1 * dp, c3y + 1 * dp); lineTo(x - 11 * dp * face, c3y + 2.5f * dp); lineTo(x - 1 * dp, c3y + 3.5f * dp); close() }
    drawPath(nose, CARROT.scFade(fade))
    for (k in 0..1) drawCircle(COAL.scFade(fade * face), 1.5f * dp, Offset(x, c2y - 3 * dp + k * 7 * dp))
    val arms = scEase((s - 4.6f) / 0.8f)
    if (arms > 0f) {
        drawLine(BARK.scFade(fade), Offset(x - r2 * 0.8f, c2y), Offset(x - r2 * 0.8f - 16 * dp * arms, c2y - 8 * dp * arms), 2.2f * dp, StrokeCap.Round)
        drawLine(BARK.scFade(fade), Offset(x + r2 * 0.8f, c2y), Offset(x + r2 * 0.8f + 16 * dp * arms, c2y - 10 * dp * arms), 2.2f * dp, StrokeCap.Round)
    }
    val hat = scEase((s - 5.2f) / 0.8f)
    if (hat > 0f) {
        val hy = scLerp(c3y - r3 - 60 * dp, c3y - r3, hat)
        drawRect(Color(0xFF2E5A88).scFade(fade), Offset(x - 9 * dp, hy - 10 * dp), Size(18 * dp, 10 * dp))
        drawRect(Color(0xFFDCEBF7).scFade(fade), Offset(x - 10 * dp, hy - 2 * dp), Size(20 * dp, 3 * dp))
        drawCircle(Color(0xFFDCEBF7).scFade(fade), 3 * dp, Offset(x, hy - 11 * dp))
    }
}
