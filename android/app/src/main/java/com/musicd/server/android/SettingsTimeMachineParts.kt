package com.musicd.server.android

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.res.painterResource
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.TimeMachineTiles
import com.musicd.server.client.TmSettings

/*
 * Settings → Audio Time Machine's own pieces (bug list item 611; SettingsTimeMachine.kt draws the page): the tiles' list,
 * as Home Screen's rows are (.home-row-item), the genres' dropdown of tick boxes (item 612), and a chip of the birthdays
 * (.lib-chip).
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

/**
 * The genres' dropdown (.tm-genres-btn, item 612): how many are left out ([words]) and its caret, turned up and in the
 * accent's edge while [open]; [onTap] opens or shuts it.
 */
@Composable
internal fun GenresBox(words: String, open: Boolean, onTap: () -> Unit) {
    val shape = RoundedCornerShape(12.dp)
    Row(Modifier.parity("settings-timemachine.genres", Contract.label("settings-timemachine.genres")).clickable(onClick = onTap).widthIn(min = 150.dp).height(37.dp).clip(shape).background(paletteColor(Palette.BG_ELEV_2))
        .border(1.dp, paletteColor(if (open) Palette.ACCENT else Palette.BORDER), shape).padding(start = 16.dp, end = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(words, Modifier.weight(1f, fill = false), color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 19.sp, maxLines = 1, softWrap = false)
        Spacer(Modifier.weight(1f))
        Icon(painterResource(R.drawable.st_caret), contentDescription = null, tint = paletteColor(Palette.TEXT_DIM), modifier = Modifier.size(16.dp).rotate(if (open) 180f else 0f))
    }
}

/**
 * The dropdown opened (.tm-genres-drop): a tick box for each of [names], ticked where let in by [out] (those left out so
 * far), [onTick] turning one; Cancel and Save at its foot, either shutting it, Save sending what is ticked.
 */
@Composable
internal fun GenresDrop(names: List<String>, out: List<String>, onTick: (String) -> Unit, onCancel: () -> Unit, onSave: () -> Unit) {
    val shape = RoundedCornerShape(12.dp)
    Column(Modifier.padding(top = 8.dp).fillMaxWidth().clip(shape).background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, paletteColor(Palette.BORDER), shape)) {
        Column(Modifier.heightIn(max = 340.dp).verticalScroll(rememberScrollState())) {
            for ((i, g) in names.withIndex()) {
                val on = TmSettings.ticked(out, g)
                Row(Modifier.parity("settings-timemachine.genre", Contract.label("settings-timemachine.genre", if (on) 0 else 1, g)).clickable { onTick(g) }
                    .fillMaxWidth().heightIn(min = 44.dp).padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    TickBox(on)
                    Text(g, color = paletteColor(if (on) Palette.TEXT else Palette.TEXT_DIM), fontSize = 15.sp, lineHeight = 19.sp)
                }
                if (i < names.lastIndex) Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.BORDER)))
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.BORDER)))
        Row(Modifier.fillMaxWidth().background(paletteColor(Palette.BG_ELEV)).padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.End)) {
            SetupButton("Cancel", false, Modifier.parity("settings-timemachine.genres-close", Contract.label("settings-timemachine.genres-close")).clickable(onClick = onCancel))
            val pill = RoundedCornerShape(8.dp)
            Box(Modifier.parity("settings-timemachine.genres-save", Contract.label("settings-timemachine.genres-save")).clickable(onClick = onSave)
                .heightIn(min = 36.dp).clip(pill).background(paletteColor(Palette.ACCENT)).padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                Text("Save", color = paletteColor(Palette.ON_ACCENT), fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600)
            }
        }
    }
}

/** A tick box (.tm-tick): 22, 6 round; ticked, filled in the accent with its tick, else an edge in the faint. */
@Composable
private fun TickBox(on: Boolean) {
    val shape = RoundedCornerShape(6.dp)
    Box(Modifier.size(22.dp).clip(shape).let { if (on) it.background(paletteColor(Palette.ACCENT)) else it.border(2.dp, paletteColor(Palette.TEXT_FAINT), shape) },
        contentAlignment = Alignment.Center) {
        if (on) Icon(painterResource(R.drawable.dv_tick), contentDescription = null, tint = paletteColor(Palette.ON_ACCENT), modifier = Modifier.size(14.dp))
    }
}

/** A birthday's chip: in brass where Turning marks it. */
@Composable
internal fun MarkChip(age: Int, on: Boolean, onTap: () -> Unit) {
    Box(Modifier.parity("settings-timemachine.mark", Contract.label("settings-timemachine.mark", if (on) 1 else 0, age.toString())).chip(on).clickable(onClick = onTap)
        .padding(horizontal = 12.dp, vertical = 7.dp)) { ChipText(age.toString(), on) }
}

/** A chip's ground (.lib-chip): plain, or [on] in brass; a pill with its edge. */
private fun Modifier.chip(on: Boolean): Modifier {
    val pill = RoundedCornerShape(999.dp)
    return clip(pill).background(paletteColor(if (on) Palette.ACCENT_SOFT else Palette.BG_ELEV_2)).border(1.dp, paletteColor(if (on) Palette.ACCENT else Palette.BORDER), pill)
}

/** A chip's words: 12.5 at 600, dim unless [on]. */
@Composable
private fun ChipText(text: String, on: Boolean) {
    Text(text, color = paletteColor(if (on) Palette.TEXT else Palette.TEXT_DIM), fontSize = 12.5.sp, lineHeight = 17.sp, fontWeight = FontWeight.W600)
}
