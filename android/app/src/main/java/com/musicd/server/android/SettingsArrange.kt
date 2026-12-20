package com.musicd.server.android

import android.content.Context
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.SettingsLists
import com.musicd.server.client.SettingsRow

/*
 * Settings' tiles rearranged (item 674, the owner's ask): a long press on a tile and they all wobble, as an iPhone's
 * apps do; a tile held and dragged follows the finger, and let go over another's place it drops there, the rest moving
 * along one; OK at the top keeps the order (on the phone) and stops the wobbling. Back leaves it as it was kept.
 */

/** The tiles' order and the rearranging under way. */
internal class Arrange(private val context: Context) {
    /** The tiles in the order shown: the owner's kept one, or as they come. */
    val order = mutableStateListOf<SettingsRow>().apply { addAll(SettingsLists.ordered(SettingsLists.orderOf(Store.settingsOrder(context)))) }
    /** Wobbling: a long press started it, OK or Back ends it. */
    var editing by mutableStateOf(false)
        private set
    /** The tile held, and how far it has been dragged from its place. */
    var held by mutableStateOf<String?>(null)
        private set
    var drag by mutableStateOf(Offset.Zero)
        private set
    /** Where each tile is on the screen, to tell which place a dropped one is over. */
    private val places = mutableStateMapOf<String, Rect>()

    fun start() { editing = true }

    /** OK: the order kept, the wobbling stopped. */
    fun done() { Store.setSettingsOrder(context, SettingsLists.orderText(order)); stop() }

    /** Back: the order as it was kept. */
    fun cancel() { order.clear(); order.addAll(SettingsLists.ordered(SettingsLists.orderOf(Store.settingsOrder(context)))); stop() }

    private fun stop() { editing = false; held = null; drag = Offset.Zero }

    fun placed(pane: String, at: Rect) { places[pane] = at }
    fun hold(pane: String) { held = pane; drag = Offset.Zero }
    fun move(by: Offset) { drag += by }

    /** Let go: dropped in the place it is over, the rest moving along one; over none, back where it was. */
    fun drop() {
        val pane = held ?: return
        val from = order.indexOfFirst { it.pane == pane }
        val centre = places[pane]?.center?.plus(drag)
        val to = centre?.let { c -> order.indexOfFirst { t -> t.pane != pane && places[t.pane]?.contains(c) == true } } ?: -1
        if (from >= 0 && to >= 0) {
            val moved = SettingsLists.moved(order.toList(), from, to)
            order.clear(); order.addAll(moved)
        }
        held = null; drag = Offset.Zero
    }
}

/** A tile's part in the rearranging: its place noted; while wobbling, it rocks (each the other way to its neighbour), and held it follows the finger. */
internal fun Modifier.arranged(arrange: Arrange, tile: SettingsRow, index: Int): Modifier = composed {
    val pane = tile.pane
    val rock = if (arrange.editing) {
        val t = rememberInfiniteTransition(label = "wobble")
        t.animateFloat(-1.6f, 1.6f, infiniteRepeatable(tween(130, easing = LinearEasing), RepeatMode.Reverse), label = "rock").value
    } else 0f
    val held = arrange.held == pane
    this.onGloballyPositioned { arrange.placed(pane, it.boundsInRoot()) }
        .zIndex(if (held) 1f else 0f)
        .graphicsLayer {
            if (held) { translationX = arrange.drag.x; translationY = arrange.drag.y; scaleX = 1.08f; scaleY = 1.08f; shadowElevation = 12.dp.toPx() }
            else rotationZ = if (index % 2 == 0) rock else -rock
        }
}

/** A finger dragging tile [pane] while they wobble: held, moved, let go. */
internal suspend fun PointerInputScope.dragTile(arrange: Arrange, pane: String) {
    detectDragGestures(onDragStart = { arrange.hold(pane) }, onDragEnd = { arrange.drop() }, onDragCancel = { arrange.drop() }) { change, amount -> change.consume(); arrange.move(amount) }
}

/** OK at the top while the tiles wobble: the order kept. */
@Composable
internal fun ArrangeOk(onOk: () -> Unit) {
    Text(Contract.label("settings.ok"), Modifier.parity("settings.ok", Contract.label("settings.ok")).clip(RoundedCornerShape(999.dp)).background(paletteColor(Palette.ACCENT))
        .clickable(onClick = onOk).padding(horizontal = 22.dp, vertical = 11.dp),
        color = paletteColor(Palette.ON_ACCENT), fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.W700, maxLines = 1)
}
