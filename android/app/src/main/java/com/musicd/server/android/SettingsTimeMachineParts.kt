package com.musicd.server.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.TimeMachineTiles

/*
 * Settings → Audio Time Machine's own pieces (bug list item 611; SettingsTimeMachine.kt draws the page): the tiles' list,
 * as Home Screen's rows are (.home-row-item), and a chip of the genres or the birthdays (.lib-chip).
 */

/**
 * The tiles in their order ([tiles]), each with its handle, name and switch. Held by its handle a tile follows the finger,
 * the rows it passes stepping past it ([onMove] with the order as it is); let go, or switched, [onSave] with the order.
 */
@Composable
internal fun TmTilesList(tiles: List<Pair<String, Boolean>>, onMove: (List<Pair<String, Boolean>>) -> Unit, onSave: (List<Pair<String, Boolean>>) -> Unit) {
    var dragging by remember { mutableStateOf<String?>(null) }
    var dy by remember { mutableFloatStateOf(0f) }
    val heights = remember { mutableStateMapOf<String, Int>() }
    val order = rememberUpdatedState(tiles)
    // The tile held moved by [by] down the screen: past each neighbour once the finger is beyond its middle.
    fun drag(id: String, by: Float) {
        dy += by
        var now = order.value
        while (true) {
            val at = now.indexOfFirst { it.first == id }
            val prev = now.getOrNull(at - 1)?.let { heights[it.first] } ?: Int.MAX_VALUE
            val next = now.getOrNull(at + 1)?.let { heights[it.first] } ?: Int.MAX_VALUE
            val step = if (dy < -prev / 2f) -1 else if (dy > next / 2f) 1 else 0
            if (step == 0) break
            now = now.toMutableList().also { val t = it.removeAt(at); it.add(at + step, t) }
            dy -= step * (if (step < 0) prev else next)
        }
        if (now != order.value) onMove(now)
    }
    fun drop() { if (dragging == null) return; dragging = null; dy = 0f; onSave(order.value) }
    Column(Modifier.padding(top = 8.dp)) {
        for ((i, t) in tiles.withIndex()) key(t.first) {
            val tile = TimeMachineTiles.NAMES[t.first] ?: t.first
            val held = dragging == t.first
            TmTileRow(tile, t.second, i == tiles.lastIndex, held, if (held) dy else 0f,
                Modifier.onSizeChanged { heights[t.first] = it.height },
                Modifier.parity("settings-timemachine.tile-grip", Contract.label("settings-timemachine.tile-grip", 0, tile)).pointerInput(t.first) {
                    detectDragGestures(onDragStart = { dragging = t.first; dy = 0f }, onDragEnd = { drop() }, onDragCancel = { drop() }) { change, amount ->
                        change.consume(); drag(t.first, amount.y)
                    }
                },
                Modifier.parity("settings-timemachine.tile-on", Contract.label("settings-timemachine.tile-on", 0, tile)).clickable {
                    onSave(order.value.map { if (it.first == t.first) it.first to !it.second else it })
                })
        }
    }
}

/**
 * A tile's row (.home-row-item): its handle (32 by 44, the dots faint), its name in 15, its switch; 10 and 2 in, a
 * hairline under all but the [last]. Held, it rides [dy] over the rest, raised on the lighter ground.
 */
@Composable
private fun TmTileRow(name: String, on: Boolean, last: Boolean, held: Boolean, dy: Float, measure: Modifier, grip: Modifier, switch: Modifier) {
    val shape = RoundedCornerShape(8.dp)
    Column(measure.zIndex(if (held) 1f else 0f).graphicsLayer { translationY = dy }
        .let { if (held) it.shadow(10.dp, shape).background(paletteColor(Palette.BG_ELEV_2), shape) else it.background(paletteColor(Palette.BG_ELEV)) }) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 2.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            val faint = paletteColor(Palette.TEXT_FAINT)
            Canvas(grip.size(32.dp, 44.dp)) {
                // The page's ⠿: two columns of three dots.
                val r = 1.3.dp.toPx(); val gx = 3.2.dp.toPx(); val gy = 4.4.dp.toPx()
                for (cx in listOf(-gx, gx)) for (cy in listOf(-gy, 0f, gy)) drawCircle(faint, r, Offset(size.width / 2 + cx, size.height / 2 + cy))
            }
            Text(name, Modifier.parity("settings-timemachine.tile-name").weight(1f), color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 21.sp, maxLines = 1)
            Toggle(on, switch)
        }
        if (!last && !held) Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.PANEL_HAIRLINE)))
    }
}

/** A genre's chip: crossed out where it is left out; a tap leaves it out, or lets it back in. */
@Composable
internal fun GenreChip(genre: String, out: Boolean, onTap: () -> Unit) {
    Box(Modifier.parity("settings-timemachine.genre", Contract.label("settings-timemachine.genre", if (out) 1 else 0, genre)).chip(false, out).clickable(onClick = onTap)
        .padding(horizontal = 12.dp, vertical = 7.dp)) { ChipText(genre, false, out) }
}

/** A birthday's chip: in brass where Turning marks it. */
@Composable
internal fun MarkChip(age: Int, on: Boolean, onTap: () -> Unit) {
    Box(Modifier.parity("settings-timemachine.mark", Contract.label("settings-timemachine.mark", if (on) 1 else 0, age.toString())).chip(on, false).clickable(onClick = onTap)
        .padding(horizontal = 12.dp, vertical = 7.dp)) { ChipText(age.toString(), on, false) }
}

/** A chip's ground (.lib-chip): plain, [on] (in brass), or [not] (in red: a genre left out); a pill with its edge. */
private fun Modifier.chip(on: Boolean, not: Boolean): Modifier {
    val pill = RoundedCornerShape(999.dp)
    return clip(pill).background(if (on) paletteColor(Palette.ACCENT_SOFT) else if (not) Color(0x29E8836B) else paletteColor(Palette.BG_ELEV_2))
        .border(1.dp, paletteColor(if (on) Palette.ACCENT else if (not) Palette.DANGER else Palette.BORDER), pill)
}

/** A chip's words: 12.5 at 600, dim unless [on] or [not], struck through where [not]. */
@Composable
private fun ChipText(text: String, on: Boolean, not: Boolean) {
    Text(text, color = paletteColor(if (on || not) Palette.TEXT else Palette.TEXT_DIM), fontSize = 12.5.sp, lineHeight = 17.sp, fontWeight = FontWeight.W600,
        textDecoration = if (not) TextDecoration.LineThrough else null)
}
