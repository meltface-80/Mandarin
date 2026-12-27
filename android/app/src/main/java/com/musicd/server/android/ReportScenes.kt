package com.musicd.server.android

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import kotlin.math.PI
import kotlin.math.sin

/*
 * The season's scenes behind a report's cards (item 719), drawn over its ground and under the cards: in the sky and
 * along the foot of the screen, softened (ReportScenes.SOFT) so the cards' words stay easy to read. Each season's in
 * its own file: Christmas (ScenesChristmas.kt: snowmen in a snowball fight, Santa's sleigh and reindeer), Halloween
 * (ScenesHalloween.kt: a moon, bats, ghosts and grinning jack-o'-lanterns), autumn (ScenesAutumn.kt: gusts, a
 * squirrel, geese), spring (ScenesSpring.kt: butterflies, flowers, a shower and a rainbow), summer (ScenesSummer.kt:
 * waves, gulls, a beach ball) and winter (ScenesWinter.kt: the northern lights, icicles, frost, a skater, a robin,
 * a snowman being built). Drawn from the time alone (t, seconds since the report showed), so a frame can be drawn
 * again exactly, as a film of the report will be (item 720). Only Compose's drawing, nothing of the screen's.
 */

internal object ReportScenes {
    /** How strongly the scenes show over the ground: enough to be seen, not enough to fight the words. */
    const val SOFT = 0.8f

    /** The seasons with scenes. */
    val SEASONS = listOf("christmas", "halloween", "autumn", "winter", "spring", "summer")
}

/** The [season]'s scenes at [t] seconds; [dp] pixels to a dp, [top] the status bar's height in pixels (none in a film). */
internal fun DrawScope.reportScene(season: String, t: Float, dp: Float, top: Float = 0f) {
    if (season !in ReportScenes.SEASONS) return
    drawIntoCanvas { it.saveLayer(Rect(Offset.Zero, size), Paint().apply { alpha = ReportScenes.SOFT }) }
    when (season) {
        "christmas" -> christmasScene(t, dp)
        "halloween" -> halloweenScene(t, dp)
        "autumn" -> autumnScene(t, dp)
        "winter" -> winterScene(t, dp, top)
        "spring" -> springScene(t, dp)
        "summer" -> summerScene(t, dp)
    }
    drawIntoCanvas { it.restore() }
}

/** How far through its [period] (s) a thing is at [t], 0 to 1, started [shift] seconds early. */
internal fun scCycle(t: Float, period: Float, shift: Float = 0f): Float = (((t + shift) % period) + period) % period / period

/** [a] to [b] by [f]. */
internal fun scLerp(a: Float, b: Float, f: Float): Float = a + (b - a) * f

/** [v] held to 0..1. */
internal fun scClamp(v: Float): Float = v.coerceIn(0f, 1f)

/** Eased in and out, 0 to 1. */
internal fun scEase(f: Float): Float { val c = scClamp(f); return c * c * (3 - 2 * c) }

/** A wave, -1 to 1, [hz] times a second. */
internal fun scWave(t: Float, hz: Float, phase: Float = 0f): Float = sin((t * hz + phase) * 2 * PI.toFloat())

/** A number 0 to 1 from [i], the same each time: where things stand without a random number. */
internal fun scHash(i: Int): Float { val x = sin(i * 12.9898f + 78.233f) * 43758.547f; return x - kotlin.math.floor(x) }

/** [c] at [a] of its own alpha. */
internal fun Color.scFade(a: Float): Color = copy(alpha = alpha * scClamp(a))

/** A quadratic curve from ([x0], [y0]) through the pull of ([cx], [cy]) to ([x], [y]), as a cubic (every Compose has cubicTo). */
internal fun Path.scQuad(x0: Float, y0: Float, cx: Float, cy: Float, x: Float, y: Float) =
    cubicTo(x0 + 2f / 3f * (cx - x0), y0 + 2f / 3f * (cy - y0), x + 2f / 3f * (cx - x), y + 2f / 3f * (cy - y), x, y)
