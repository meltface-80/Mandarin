package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.musicd.server.client.Contract
import com.musicd.server.client.ServerClient
import com.musicd.server.client.TmSettings
import java.util.Calendar
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/*
 * Settings → Audio Time Machine natively (bug list item 611), as the page's (docs/specs/screens.json,
 * settings-timemachine; time-machine-settings.js): Home's five tiles in their order, each with its handle, name and
 * switch; the years and genres every tile keeps to (the genres ticked in a dropdown, item 612); each tile's own
 * choices; how many albums know their release day. Kept on the server for every device and in backups
 * (/api/settings/time-machine); each change is sent as it is made (the genres on Save), the answer drawn, and Home's
 * tiles read again with it.
 */

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun SettingsTimeMachine(client: () -> ServerClient?, onBack: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    // As last seen, then the server's (item 198).
    var st by remember { mutableStateOf(keptSetting(TmSettings.NAME)?.let { runCatching { TmSettings.parse(it) }.getOrNull() }) }
    var lookingUp by remember { mutableStateOf(false) }
    // The genres left out as ticked so far while the dropdown is open, sent only on Save (item 612); null while it is shut.
    var genresOut by remember { mutableStateOf<List<String>?>(null) }
    // The preset box whose name is being asked for, to save into (0–5; item 614); null while the dialog is shut.
    var asking by remember { mutableStateOf<Int?>(null) }
    suspend fun reload() { readSetting(client, TmSettings.NAME)?.let { j -> runCatching { TmSettings.parse(j) }.getOrNull()?.let { st = it } } }
    LaunchedEffect(Unit) { reload() }
    // [body] sent; the answer drawn and Home's tiles read again; a refusal said, and the server's state read back.
    fun save(body: JSONObject) {
        saveSetting(scope, context, client, TmSettings.NAME, body, null, undo = { scope.launch { reload() } }) { j ->
            runCatching { TmSettings.parse(j) }.getOrNull()?.let { st = it }
            scope.launch { TmKept.refresh(client()) }
        }
    }
    // A preset loaded or saved ([body], TmSettings.presetLoad / presetSave): the answer drawn, Home's tiles read again, [said] told.
    fun preset(body: JSONObject, said: String) {
        saveSetting(scope, context, client, TmSettings.PRESET, body, said, undo = { scope.launch { reload() } }) { j ->
            runCatching { TmSettings.parse(j) }.getOrNull()?.let { st = it }
            scope.launch { TmKept.refresh(client()) }
        }
    }
    SettingsFrame {
        SettingsHead(Modifier.parity("settings-timemachine.back", Contract.label("settings-timemachine.back")).clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back,
            "Audio Time Machine", Modifier.parity("settings-timemachine.heading"))
        val s = st ?: return@SettingsFrame
        val name = Modifier.parity("settings-timemachine.name")
        val note = Modifier.parity("settings-timemachine.note")
        Block {
            TmPresets(s.presets, s.preset, onLoad = { slot -> preset(TmSettings.presetLoad(slot), TmSettings.presetName(s.presets[slot - 1], slot - 1) + " loaded") }) { i -> asking = i }
            SetupNote("Tap a preset to load its settings. Hold one to keep this page's settings in it, under a name if you like. Where Time Drift has got to stays as it is.", note)
        }
        asking?.let { i ->
            PresetDialog(i, s.presets[i], onCancel = { asking = null }) { name ->
                asking = null
                preset(TmSettings.presetSave(i + 1, name), "Saved to preset " + name.trim().ifEmpty { (i + 1).toString() })
            }
        }
        Block {
            SetupNote("The tiles beside Random Album under Home's greeting, each choosing an album with one tap. Hold the handle to drag a tile to a new place.", note)
            TmTilesList(s.tiles, onMove = { order -> st = st?.copy(tiles = order) }) { order -> save(TmSettings.tilesBody(order)) }
        }
        val now = Calendar.getInstance().get(Calendar.YEAR)
        val anyYear = TmSettings.years(now, any = true)
        Block {
            SetupRow("From the year", name, null) {
                val v = s.from?.toString().orEmpty()
                SelectBox(choiceWords(anyYear, v), anyYear, null, Modifier.parity("settings-timemachine.from", Contract.label("settings-timemachine.from")).clickable {
                    pickChoice(context, anyYear, v) { y -> save(TmSettings.yearBody("from", y.toIntOrNull())) }
                }, width = 110.dp)
            }
            Spacer(Modifier.height(10.dp))
            SetupRow("To the year", name, null) {
                val v = s.to?.toString().orEmpty()
                SelectBox(choiceWords(anyYear, v), anyYear, null, Modifier.parity("settings-timemachine.to", Contract.label("settings-timemachine.to")).clickable {
                    pickChoice(context, anyYear, v) { y -> save(TmSettings.yearBody("to", y.toIntOrNull())) }
                }, width = 110.dp)
            }
            Spacer(Modifier.height(10.dp))
            SetupRow("Qobuz and Tidal albums", name, null) {
                Toggle(s.services, Modifier.parity("settings-timemachine.services", Contract.label("settings-timemachine.services")).clickable {
                    st = s.copy(services = !s.services); save(JSONObject().put("services", !s.services))
                })
            }
            SetupNote("Every tile keeps to these years, and to the library's own albums unless Qobuz's and Tidal's are let in.", note)
        }
        Block {
            val names = s.genreNames
            SetupRow("Genres", name, null) {
                GenresBox(TmSettings.genresWords(names, s.leaveOut), genresOut != null) { genresOut = if (genresOut == null) s.leaveOut else null }
            }
            genresOut?.let { out ->
                GenresDrop(names, out, onTick = { g -> genresOut = TmSettings.tickedWith(out, g) }, onCancel = { genresOut = null }) {
                    genresOut = null
                    save(JSONObject().put("leaveOut", org.json.JSONArray(out)))
                }
            }
            SetupNote("No tile chooses an album of a genre left unticked. Untick a genre to leave it out, tick it to let it back in, then Save.", note)
        }
        Block {
            SetupRow("No album that day? Widen to the days either side", name, null) {
                Toggle(s.widen, Modifier.parity("settings-timemachine.widen", Contract.label("settings-timemachine.widen")).clickable {
                    st = s.copy(widen = !s.widen); save(JSONObject().put("widen", !s.widen))
                })
            }
            SetupNote("On This Day and A Year Ago look three days either side of today when today has nothing.", note)
        }
        Block {
            val years = TmSettings.years(now, any = false)
            SetupRow("Time Drift starts in", name, null) {
                SelectBox(s.driftFrom.toString(), years, null, Modifier.parity("settings-timemachine.drift-from", Contract.label("settings-timemachine.drift-from")).clickable {
                    pickChoice(context, years, s.driftFrom.toString()) { y -> save(JSONObject().put("driftFrom", y.toInt())) }
                }, width = 110.dp)
            }
            Spacer(Modifier.height(10.dp))
            SetupRow("Each album moves the clock on", name, null) {
                SelectBox(choiceWords(TmSettings.STEPS, s.driftStep), TmSettings.STEPS, null,
                    Modifier.parity("settings-timemachine.drift-step", Contract.label("settings-timemachine.drift-step")).clickable {
                        pickChoice(context, TmSettings.STEPS, s.driftStep) { v -> save(JSONObject().put("driftStep", v)) }
                    })
            }
            Spacer(Modifier.height(10.dp))
            SetupRow(s.driftNow, Modifier.parity("settings-timemachine.drift-now"), null) {
                SetupButton("Start again", false, Modifier.parity("settings-timemachine.drift-restart", Contract.label("settings-timemachine.drift-restart")).clickable {
                    save(JSONObject().put("restart", true))
                })
            }
            SetupNote("Time Drift plays the albums in the order they came out, each one moving its clock on.", note)
        }
        Block {
            SetupRow("Birthdays Turning marks", name, null) {}
            FlowRow(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(7.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                for (age in TmSettings.MARKS) {
                    val on = age in s.marks
                    MarkChip(age, on) {
                        val next = s.marksWith(age)
                        if (next == null) setupToast(context, "Turning needs one birthday at least")
                        else save(JSONObject().put("marks", org.json.JSONArray(next)))
                    }
                }
            }
            SetupNote("Turning chooses albums reaching one of these ages in the coming week, or the month when the week has none.", note)
        }
        Block {
            SetupRow(s.daysText, Modifier.parity("settings-timemachine.days"), null) {
                SetupButton("Look up", lookingUp, Modifier.parity("settings-timemachine.look-up", Contract.label("settings-timemachine.look-up")).clickable(enabled = !lookingUp) {
                    val c = client() ?: return@clickable
                    lookingUp = true
                    scope.launch {
                        val r = withContext(Dispatchers.IO) { runCatching { c.post("/api/time-machine/look-up", JSONObject()) } }
                        setupToast(context, if (r.isSuccess) "Looking up release days on MusicBrainz" else "Couldn't start the look-up")
                        delay(4000); reload(); lookingUp = false
                    }
                })
            }
            SetupNote("On This Day and Turning go by an album's release day. Where its tags give only the year, Mandarin finds the day after each scan: from the match Identify made, the same album on Qobuz or Tidal, or MusicBrainz. Look up asks again now, those missed too.", note)
        }
    }
}
