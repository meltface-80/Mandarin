package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.DevicePage
import com.musicd.server.client.Palette

/*
 * A device's volume limit on its page (bug list item 691): on or off, and when on, the limit on a track as this phone's
 * USB DAC's is (10 to 95 in fives), its value beside it as it moves, kept once let go. [save] sends the limit, or null
 * for none.
 */
@Composable
internal fun VolumeLimitRows(d: DevicePage, busy: Boolean, save: (Int?) -> Unit) {
    val kept = d.volumeLimit
    SetupRow("Volume limit", Modifier.parity("settings-device.name"), null) {
        Toggle(kept != null, Modifier.parity("settings-device.volume-limit-on", Contract.label("settings-device.volume-limit-on"))
            .clickable(enabled = !busy) { save(if (kept == null) DevicePage.LIMIT_START else null) })
    }
    if (kept != null) {
        var limit by remember(kept) { mutableIntStateOf(kept) }
        Box(Modifier.padding(top = 10.dp)) {
            SetupRow("Never above", Modifier.parity("settings-device.name"), null) {
                Text("$limit%", Modifier.parity("settings-device.value"), color = paletteColor(Palette.TEXT), fontSize = 13.5.sp, lineHeight = 18.9.sp)
            }
        }
        fun at(x: Float, w: Int) { limit = DevicePage.limitAt(x / w) }
        LimitTrack(DevicePage.limitFrac(limit), Modifier.parity("settings-device.volume-limit", Contract.label("settings-device.volume-limit")).fillMaxWidth().height(22.dp)
            .pointerInput(Unit) { detectTapGestures { at(it.x, size.width); save(limit) } }
            .pointerInput(Unit) { detectHorizontalDragGestures(onDragEnd = { save(limit) }) { change, _ -> at(change.position.x, size.width) } })
    }
    DeviceNote(d.limitNote, Modifier.parity("settings-device.note"))
}

/*
 * A Squeezelite's or a Mandarin Bridge's start-up volume on its page (bug list item 711): the volume it is given when it
 * has just started (powered on, updated), 5 to 100 in fives, its value beside it as it moves, kept once let go.
 */
@Composable
internal fun StartupVolumeRows(d: DevicePage, save: (Int) -> Unit) {
    var v by remember(d.startupVolume) { mutableIntStateOf(d.startupVolume ?: 10) }
    SetupRow("Start-up volume", Modifier.parity("settings-device.name"), null) {
        Text("$v%", Modifier.parity("settings-device.value"), color = paletteColor(Palette.TEXT), fontSize = 13.5.sp, lineHeight = 18.9.sp)
    }
    fun at(x: Float, w: Int) { v = DevicePage.startupAt(x / w) }
    LimitTrack(DevicePage.startupFrac(v), Modifier.parity("settings-device.startup-volume", Contract.label("settings-device.startup-volume")).fillMaxWidth().height(22.dp).padding(top = 6.dp)
        .pointerInput(Unit) { detectTapGestures { at(it.x, size.width); save(v) } }
        .pointerInput(Unit) { detectHorizontalDragGestures(onDragEnd = { save(v) }) { change, _ -> at(change.position.x, size.width) } })
    DeviceNote("What it is set to when it has just started (powered on, updated); after Mandarin restarts it keeps the volume it had.", Modifier.parity("settings-device.note"))
}
