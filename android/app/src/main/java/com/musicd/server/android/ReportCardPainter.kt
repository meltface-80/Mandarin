package com.musicd.server.android

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.text.TextUtils
import android.text.TextPaint
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import com.musicd.server.client.ListenStats
import com.musicd.server.client.YearReport
import com.musicd.server.client.YearReports
import java.io.ByteArrayOutputStream
import kotlin.random.Random

/**
 * The year in music's summary as a picture to share (item 683, ReportCards.kt's Share card and Save): 1080 × 1350, the
 * season's ground with its snow, leaves, petals or specks scattered over it, the title, the most played album with its
 * cover, and the four figures two to a row, Mandarin at the foot.
 */
internal object ReportCardPainter {
    private const val W = 1080
    private const val H = 1350

    /** The summary's four figures: minutes, albums, albums played end to end, the top genre, each with what it counts. */
    fun figures(r: YearReport): List<Pair<String, String>> = listOf(
        ListenStats.figure(r.stats.minutes) to "minutes",
        ListenStats.figure(r.stats.albums.toLong()) to "albums",
        ListenStats.figure(r.stats.albumsThrough.toLong()) to "played end to end",
        YearReports.topGenre(r.stats) to "top genre",
    )

    /** The picture, as PNG. */
    fun png(r: YearReport, look: ReportLook, cover: Bitmap?): ByteArray {
        val bmp = draw(r, look, cover)
        return ByteArrayOutputStream().also { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
    }

    private fun draw(r: YearReport, look: ReportLook, cover: Bitmap?): Bitmap {
        val bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val ground = Paint().apply { shader = LinearGradient(0f, 0f, 0f, H.toFloat(), look.top.toArgb(), look.bottom.toArgb(), Shader.TileMode.CLAMP) }
        c.drawRect(0f, 0f, W.toFloat(), H.toFloat(), ground)
        scatter(c, look)
        val pad = 90f
        text(c, r.title, pad, 200f, 76f, Color.White, Typeface.create(Typeface.SERIF, Typeface.BOLD))
        text(c, YearReports.seasonName(r.season) + " · " + r.year, pad, 270f, 38f, look.gold, Typeface.DEFAULT_BOLD)
        val box = RectF(pad, 340f, W - pad, 1180f)
        c.drawRoundRect(box, 44f, 44f, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = android.graphics.Color.argb(56, 0, 0, 0) })
        val first = r.stats.topAlbums.firstOrNull()
        var y = 400f
        if (first != null) {
            val art = RectF(box.left + 50f, y, box.left + 50f + 260f, y + 260f)
            if (cover != null) c.drawBitmap(cover, null, art, Paint(Paint.FILTER_BITMAP_FLAG))
            else c.drawRoundRect(art, 16f, 16f, Paint().apply { color = look.top.toArgb() })
            val tx = art.right + 40f
            val room = box.right - 50f - tx
            text(c, first.title, tx, y + 90f, 50f, Color.White, Typeface.DEFAULT_BOLD, room)
            text(c, first.artist, tx, y + 150f, 38f, Color.White.copy(alpha = 0.8f), Typeface.DEFAULT, room)
            text(c, "most played · " + YearReports.plays(first.plays), tx, y + 205f, 32f, look.gold, Typeface.DEFAULT, room)
            y += 340f
        }
        val colW = (box.width() - 100f) / 2
        figures(r).forEachIndexed { i, (n, what) ->
            val x = box.left + 50f + (i % 2) * colW
            val fy = y + (i / 2) * 200f + 80f
            text(c, n, x, fy, 76f, Color.White, Typeface.DEFAULT_BOLD, colW - 20f)
            text(c, what, x, fy + 56f, 34f, Color.White.copy(alpha = 0.75f), Typeface.DEFAULT, colW - 20f)
        }
        text(c, "Mandarin", pad, 1270f, 40f, Color.White.copy(alpha = 0.85f), Typeface.DEFAULT_BOLD)
        return bmp
    }

    // The season's things scattered still across the ground, as they drift on the screen.
    private fun scatter(c: Canvas, look: ReportLook) {
        val rnd = Random(look.count * 7)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        repeat(look.count * 2) { i ->
            p.color = look.colours[i % look.colours.size].copy(alpha = 0.55f).toArgb()
            val x = rnd.nextFloat() * W
            val y = rnd.nextFloat() * H
            when (look.fx) {
                ReportFx.SNOW, ReportFx.SPARK -> c.drawCircle(x, y, 4f + rnd.nextFloat() * 8f, p)
                else -> { val s = 20f + rnd.nextFloat() * 20f; c.save(); c.rotate(rnd.nextFloat() * 360f, x, y); c.drawOval(x - s / 2, y - s * 0.35f, x + s / 2, y + s * 0.35f, p); c.restore() }
            }
        }
        if (look.lights) ReportLooks.LIGHTS.let { l -> for (i in 0 until 12) c.drawCircle(W * (i + 0.5f) / 12, 60f + kotlin.math.sin(i / 11f * Math.PI).toFloat() * 30f, 12f, p.apply { color = l[i % 4].toArgb() }) }
    }

    // One line at [x], baseline [y], cut short with … past [room].
    private fun text(c: Canvas, words: String, x: Float, y: Float, size: Float, colour: Color, face: Typeface, room: Float = W - 2 * x) {
        val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = size; color = colour.toArgb(); typeface = face }
        c.drawText(TextUtils.ellipsize(words, p, room, TextUtils.TruncateAt.END).toString(), x, y, p)
    }
}
