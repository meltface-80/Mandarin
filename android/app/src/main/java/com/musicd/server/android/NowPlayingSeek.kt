package com.musicd.server.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.NowPlayingView
import com.musicd.server.client.Palette

/** The seek bar on the room's own clock, read here alone (item 158: read by Now Playing, its every half second drew the whole screen again). */
@Composable
internal fun RoomSeekBar(room: RoomState, v: NowPlayingView, onSeek: (Double) -> Unit) = SeekBar(v, room.now, onSeek)

/**
 * Now playing's seek bar, where the track is and how long it is, as the
 * page's (docs/specs/screens.json, now-playing; style.css, `.np-progress`):
 * the level meter (brass segments over faint ones, 7 lit of each 10) with a
 * white thumb riding along it. The thumb travels from half its width in to half its width short
 * of the end, as the page's does, so a moment in the track is at one place
 * on both. A drag shows its time at once and seeks ([onSeek], in seconds) as
 * it ends; a tap seeks there.
 */
@Composable
internal fun SeekBar(v: NowPlayingView, now: Long, onSeek: (Double) -> Unit) {
    var dragging by remember { mutableStateOf<Float?>(null) }
    val length = v.lengthSeconds
    val fraction = dragging ?: v.fraction(now)
    val played = MaterialTheme.colorScheme.primary
    val rest = paletteColor(Palette.METER_OFF)
    val ahead = MaterialTheme.colorScheme.onSurfaceVariant
    val thumb = paletteColor(Palette.MODAL_TEXT)
    // The thumb's travel, as the page's: it can't hang off either end.
    fun at(x: Float, width: Float, thumbW: Float): Float = if (width <= thumbW) 0f else ((x - thumbW / 2) / (width - thumbW)).coerceIn(0f, 1f)
    Column(Modifier.fillMaxWidth().padding(top = 18.dp)) {
        Box(Modifier.fillMaxWidth().height(14.dp)) {
            // The bar itself: the meter and the thumb, dragged or tapped.
            Canvas(Modifier.parity("now-playing.seek", Contract.label("now-playing.seek")).fillMaxSize()
                .pointerInput(length) {
                    if (length == null) return@pointerInput
                    val thumbW = 14.dp.toPx()
                    detectDragGestures(
                        onDragStart = { dragging = at(it.x, size.width.toFloat(), thumbW) },
                        onDrag = { change, _ -> dragging = at(change.position.x, size.width.toFloat(), thumbW) },
                        onDragEnd = { val f = dragging; dragging = null; if (f != null) onSeek(f * length) },
                        onDragCancel = { dragging = null }
                    )
                }
                .pointerInput(length) {
                    if (length == null) return@pointerInput
                    val thumbW = 14.dp.toPx()
                    detectTapGestures { onSeek(at(it.x, size.width.toFloat(), thumbW) * length) }
                }) {
                val thumbW = 14.dp.toPx()
                val head = thumbW / 2 + fraction * (size.width - thumbW)
                // The level meter: 7 of each 10 lit to the thumb, 4 tall, through the thumb's middle.
                val on = 7.dp.toPx(); val pitch = 10.dp.toPx(); val barH = 4.dp.toPx(); val top = (size.height - barH) / 2
                var x = 0f
                while (x < size.width) {
                    val w = minOf(on, size.width - x)
                    drawRect(rest, Offset(x, top), Size(w, barH))
                    val lit = minOf(w, head - x)
                    if (lit > 0f) drawRect(played, Offset(x, top), Size(lit, barH))
                    x += pitch
                }
                drawCircle(if (length == null) ahead else thumb, thumbW / 2, Offset(head, size.height / 2))
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = 8.dp)) {
            val faint = paletteColor(Palette.TEXT_FAINT)
            Text(NowPlayingView.clock(dragging?.let { it * (length ?: 0.0) } ?: v.position(now)), Modifier.parity("now-playing.position"), fontSize = 12.sp, lineHeight = 17.sp, color = faint)
            Spacer(Modifier.weight(1f))
            Text(length?.let { NowPlayingView.clock(it) }.orEmpty(), Modifier.parity("now-playing.length"), fontSize = 12.sp, lineHeight = 17.sp, color = faint)
        }
    }
}
