package com.musicd.server.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.runtime.withFrameMillis
import com.musicd.server.client.YearReports
import kotlin.math.PI
import kotlin.math.sin
import kotlin.random.Random

/** What falls, or rises, across a report: autumn's leaves, winter's and Christmas's snow, spring's petals, summer's specks of light, Halloween's embers. */
internal enum class ReportFx { LEAF, SNOW, PETAL, SPARK }

/**
 * A season's look for the year in music (item 683), as the mock-up agreed: the ground's two colours top to bottom, the
 * [accent] (bars, the disc's label, buttons), the [gold] (small headings, the ranks), what drifts across it and in
 * which colours, how many, and Christmas's fairy lights along the top or summer's sun in its corner; [scene] the
 * season whose scenes play behind the cards (ReportScenes.kt, item 719).
 */
internal class ReportLook(val top: Color, val bottom: Color, val accent: Color, val gold: Color, val fx: ReportFx, val colours: List<Color>, val count: Int,
                          val speeds: ClosedFloatingPointRange<Float>, val lights: Boolean = false, val sun: Boolean = false, val scene: String = "")

internal object ReportLooks {
    private fun c(hex: Long) = Color(0xFF000000 or hex)

    private val LOOKS = mapOf(
        "autumn" to ReportLook(c(0x5a2410), c(0x1c0d06), c(0xe8742c), c(0xf4c25b), ReportFx.LEAF, listOf(c(0xe8742c), c(0xc94a1c), c(0xf4c25b), c(0xa8521e)), 16, 9f..15f,
            scene = "autumn"),
        "halloween" to ReportLook(c(0x2a1240), c(0x0a0610), c(0xff7a1a), c(0xffc04d), ReportFx.SPARK, listOf(c(0xffa24d), c(0xff7a1a), c(0xffd36b)), 14, 9f..15f,
            scene = "halloween"),
        "winter" to ReportLook(c(0x1d3a57), c(0x08111b), c(0x6fb7e8), c(0xd8ecfa), ReportFx.SNOW, listOf(c(0xffffff), c(0xd8ecfa), c(0xbcdcf2)), 34, 10f..18f,
            scene = "winter"),
        YearReports.CHRISTMAS to ReportLook(c(0x174a2b), c(0x0a140d), c(0xd23a3a), c(0xf2c94c), ReportFx.SNOW, listOf(c(0xffffff), c(0xfbe9c6)), 26, 11f..18f, lights = true,
            scene = YearReports.CHRISTMAS),
        "spring" to ReportLook(c(0x3c5a3a), c(0x16201a), c(0xf08cae), c(0xf9d56e), ReportFx.PETAL, listOf(c(0xf8b4c8), c(0xf08cae), c(0xfde2ea)), 20, 10f..16f,
            scene = "spring"),
        "summer" to ReportLook(c(0x0f6f8f), c(0x0a2433), c(0xff9a3c), c(0xffe08a), ReportFx.SPARK, listOf(c(0xffe08a), c(0xffffff), c(0xffc56b)), 18, 8f..14f, sun = true,
            scene = "summer"),
    )

    /** The look of a [season]; an unknown one, Christmas's. */
    fun of(season: String): ReportLook = LOOKS[season] ?: LOOKS.getValue(YearReports.CHRISTMAS)

    /** The ground: the look's two colours, top to bottom. */
    fun ground(l: ReportLook): Brush = Brush.verticalGradient(listOf(l.top, l.bottom))

    /** The fairy lights' colours, in turn. */
    val LIGHTS = listOf(c(0xff4d4d), c(0xffd34d), c(0x4dd27a), c(0x4db8ff))
}

/** One thing drifting: where across (0–1), how long one fall takes (s), how far into it it starts, its size (dp), sway (dp) and spin (degrees a fall). */
private class Drift(val x: Float, val secs: Float, val phase: Float, val size: Float, val sway: Float, val spin: Float, val colour: Color)

/** The season's sun, its scenes (ReportScenes.kt), its drifting things and its lights, over the whole screen, moving for as long as it shows. */
@Composable
internal fun SeasonFx(look: ReportLook, modifier: Modifier) {
    val drifts = remember(look) {
        val r = Random(look.count)
        List(look.count) { i ->
            val size = when (look.fx) { ReportFx.SNOW -> 3f + r.nextFloat() * 5f; ReportFx.SPARK -> 2f + r.nextFloat() * 4f; else -> 9f + r.nextFloat() * 9f }
            val spin = if (look.fx == ReportFx.LEAF || look.fx == ReportFx.PETAL) (if (r.nextBoolean()) 1 else -1) * (200f + r.nextFloat() * 400f) else 0f
            Drift(r.nextFloat(), look.speeds.start + r.nextFloat() * (look.speeds.endInclusive - look.speeds.start), r.nextFloat(), size,
                if (look.fx == ReportFx.SNOW) 10f + r.nextFloat() * 10f else 20f + r.nextFloat() * 40f, spin, look.colours[i % look.colours.size])
        }
    }
    val secs = produceState(0f) { val start = withFrameMillis { it }; while (true) withFrameMillis { value = (it - start) / 1000f } }
    val dp = LocalDensity.current.density
    val top = WindowInsets.statusBars.getTop(LocalDensity.current).toFloat()
    Canvas(modifier.parity("year-report.season")) {
        val t = secs.value
        if (look.sun) sun(t, dp)
        reportScene(look.scene, t, dp, top)
        for (d in drifts) drift(d, look.fx, t, dp)
        if (look.lights) lights(t, dp)
    }
}

// One drifting thing at [t] seconds: down the screen (summer's specks up it), swaying, turning.
private fun DrawScope.drift(d: Drift, fx: ReportFx, t: Float, dp: Float) {
    val p = ((t / d.secs + d.phase) % 1f)
    val margin = 30 * dp
    val fall = -margin + p * (size.height + 2 * margin)
    val y = if (fx == ReportFx.SPARK) size.height - fall else fall
    val x = d.x * size.width + sin(p * 2 * PI.toFloat() * 1.5f + d.phase * 6f) * d.sway * dp
    val s = d.size * dp
    when (fx) {
        ReportFx.SNOW -> drawCircle(d.colour.copy(alpha = 0.85f), s / 2, Offset(x, y))
        ReportFx.SPARK -> drawCircle(d.colour.copy(alpha = 0.7f * (1f - p * 0.6f)), s / 2, Offset(x, y))
        ReportFx.LEAF -> rotate(d.spin * p, Offset(x, y)) {
            drawOval(d.colour, Offset(x - s / 2, y - s * 0.35f), Size(s, s * 0.7f))
            drawLine(d.colour.copy(alpha = 0.6f), Offset(x - s * 0.6f, y), Offset(x + s * 0.5f, y), strokeWidth = dp)
        }
        ReportFx.PETAL -> rotate(d.spin * p, Offset(x, y)) {
            drawOval(d.colour.copy(alpha = 0.9f), Offset(x - s * 0.4f, y - s * 0.27f), Size(s * 0.8f, s * 0.55f))
        }
    }
}

// Christmas's fairy lights: twelve along a sagging wire across the top, twinkling in turn.
private fun DrawScope.lights(t: Float, dp: Float) {
    val n = 12
    val top = 58 * dp
    for (i in 0 until n) {
        val x = size.width * (i + 0.5f) / n
        val y = top + sin(i / (n - 1f) * PI.toFloat()) * 14 * dp
        val glow = 0.35f + 0.65f * (0.5f + 0.5f * sin(t * 3.9f + (i % 4) * 1.6f))
        val colour = ReportLooks.LIGHTS[i % 4]
        drawCircle(colour.copy(alpha = glow * 0.35f), 11 * dp, Offset(x, y))
        drawCircle(colour.copy(alpha = glow), 4.5f * dp, Offset(x, y))
    }
}

// Summer's sun: a warm glow in the top corner, slowly swelling and easing back.
private fun DrawScope.sun(t: Float, dp: Float) {
    val r = size.width * 0.38f * (1f + 0.06f * sin(t * 0.63f))
    val centre = Offset(size.width * 0.95f, size.height * 0.02f + 20 * dp)
    drawCircle(Brush.radialGradient(listOf(Color(0xFFFFE08A), Color(0x66FFB347), Color.Transparent), centre, r), r, centre)
}
