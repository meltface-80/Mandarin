package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.platform.LocalContext
import com.musicd.server.client.Choice
import com.musicd.server.client.Contract
import com.musicd.server.client.Handover
import com.musicd.server.client.ServerClient
import org.json.JSONObject

/*
 * The queue's handover, as the owner sets it (bug list item 570, after Mallard's SettingsTransfer.kt), under the devices
 * in Settings → Audio Devices, after a divider and with no title of its own: Transfer Queue (last playing zone), Stop
 * Transfer Zone Playing, Away from Home Transfer Queue and the Default Home Zone, in one block. The switches are the
 * server's (/api/settings/transfer, Playback/Handover.cs), so the page's Audio Devices (app/transfer-prefs.js) shows the
 * same ones; core Handover holds the words for both. HomeAway.kt follows them as the phone leaves home and comes back.
 */

private val W = Handover.WORDS

/** The handover's switches ([zones]: every zone, for the Default Home Zone; [info]: an ⓘ's words shown). */
@Composable
internal fun TransferBlock(client: () -> ServerClient?, zones: List<Choice>, info: (String) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    // As last read, then the server's (item 198); saved at once, put back if the server refuses.
    val kept = remember { keptSetting("transfer")?.let(Handover.Prefs::parse) }
    var p by remember { mutableStateOf(kept ?: Handover.Prefs()) }
    var known by remember { mutableStateOf(kept != null) }
    LaunchedEffect(Unit) { readSetting(client, "transfer")?.let { p = Handover.Prefs.parse(it); known = true } }
    fun save(next: Handover.Prefs, body: JSONObject) {
        val before = p
        p = next
        saveSetting(scope, context, client, "transfer", body, null, undo = { p = before }) { j -> if (j.has("out")) p = Handover.Prefs.parse(j) }
    }
    val name = Modifier.parity("settings-audio.name")
    val note = Modifier.parity("settings-audio.note")
    Block {
        SetupRow(W.getValue("out"), name, Modifier.parity("settings-audio.info", Contract.label("settings-audio.info", 0, W.getValue("out"))).clickable { info(W.getValue("info")) }) {
            Toggle(p.out, Modifier.parity("settings-audio.transfer-out", Contract.label("settings-audio.transfer-out"))
                .clickable { save(p.copy(out = !p.out), JSONObject().put("out", !p.out)) }, known)
        }
        SetupNote(W.getValue(if (p.out) "out.on" else "out.off"), note)
        Column(Modifier.alpha(if (p.out) 1f else 0.45f)) {
            SetupRow(W.getValue("stop"), name, null) {
                Toggle(p.stopHome, Modifier.parity("settings-audio.transfer-stop", Contract.label("settings-audio.transfer-stop"))
                    .clickable(enabled = p.out) { save(p.copy(stopHome = !p.stopHome), JSONObject().put("stopHome", !p.stopHome)) }, known)
            }
            SetupNote(W.getValue(if (p.stopHome) "stop.on" else "stop.off"), note)
        }
        SetupRow(W.getValue("in"), name, Modifier.parity("settings-audio.info", Contract.label("settings-audio.info", 0, W.getValue("in"))).clickable { info(W.getValue("info")) }) {
            Toggle(p.back, Modifier.parity("settings-audio.transfer-in", Contract.label("settings-audio.transfer-in"))
                .clickable { save(p.copy(back = !p.back), JSONObject().put("in", !p.back)) }, known)
        }
        SetupNote(W.getValue(if (p.back) "in.on" else "in.off"), note)
        Column(Modifier.alpha(if (p.back) 1f else 0.45f)) {
            // The last zone that played, then every zone but this phone's own player.
            val homes = Handover.homeChoices(zones, Store.phoneZone(context))
            SetupRow(W.getValue("home"), name, null) {
                SelectBox(choiceWords(homes, p.homeRoom).ifEmpty { W.getValue("last") }, homes, Modifier.parity("settings-audio.caret"),
                    Modifier.parity("settings-audio.transfer-home", Contract.label("settings-audio.transfer-home")).clickable(enabled = p.back) {
                        pickChoice(context, homes, p.homeRoom) { id -> save(p.copy(homeRoom = id), JSONObject().put("homeRoom", id)) }
                    })
            }
            SetupNote(W.getValue("home.note"), note)
        }
    }
}
