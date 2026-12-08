package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.BridgeRow
import com.musicd.server.client.BridgeUpdates
import com.musicd.server.client.OsUpdates
import com.musicd.server.client.UpdateCheck
import com.musicd.server.client.UpdateFound
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import kotlin.coroutines.resume

/*
 * Settings → Updates natively (the group T of old/plan-android-native.md, T9; bug list item 92), as the page's
 * (docs/specs/screens.json, settings-system; check-update.js, android-app-update.js; style.css .settings-update-btn,
 * .is-update-ready, .settings-release-notes): the server and this app a row each (item 223), its version and its own
 * Check for update, which looks for that one's update alone and becomes Update available once one is found, or says how
 * things stand for a few seconds. Opened, each says what was last found. Under both, what each update brings, its short
 * lines (core's UpdateCheck). The server's install is the update banner's (UpdateNow, item 111), which follows the
 * download, the unpacking and the restart: Settings closes onto Home, where the banner is drawn. This app's is handed to
 * Android's installer from here. Under them, each Mandarin Bridge Mandarin knows (item 291, core's BridgeUpdates): its
 * name and version, and Update available where a newer build is published for it, a tap asking it to update itself.
 * On a Mandarin OS box, Mandarin OS's own row above them (item 589, core's OsUpdates), at home or away: Check for update
 * asks Mandarin OS to look, Update available asks it to update itself and start again.
 */

/** Settings' Updates ([client]: the server's, [onBack]: one step back). */
@Composable
internal fun SettingsUpdates(client: () -> ServerClient?, onBack: () -> Unit) {
    val scope = rememberCoroutineScope()
    var serverVersion by remember { mutableStateOf<String?>(null) }
    var server by remember { mutableStateOf<UpdateFound?>(null) }
    var app by remember { mutableStateOf<UpdateFound?>(null) }
    var serverWords by remember { mutableStateOf(UpdateCheck.CHECK) }
    var appWords by remember { mutableStateOf(UpdateCheck.CHECK) }
    var serverBusy by remember { mutableStateOf(false) }
    var serverWhy by remember { mutableStateOf<String?>(null) }   // why its last check failed (item 437)
    var appBusy by remember { mutableStateOf(false) }
    var bridges by remember { mutableStateOf<List<BridgeRow>>(emptyList()) }
    var bridgeHeld by remember { mutableStateOf<String?>(null) }    // a Bridge whose check's answer is on its button
    suspend fun lookBridges(fresh: Boolean = false) {
        val c = client() ?: return
        val rows = BridgeUpdates.rows(withContext(Dispatchers.IO) { runCatching { c.getJson("/api/update/bridges" + if (fresh) "?fresh=1" else "") }.getOrNull() })
        // A check's answer stays on its button for its few seconds; the rest as they stand.
        bridges = bridgeHeld?.let { held -> rows.map { r -> if (r.id == held) bridges.firstOrNull { it.id == held } ?: r else r } } ?: rows
    }
    // The Bridges as they stand, asked again in a few seconds while one updates, else every half minute the page is open.
    LaunchedEffect(Unit) {
        while (true) {
            lookBridges()
            delay(if (BridgeUpdates.underWay(bridges)) 3_000 else 30_000)
        }
    }
    fun updateBridge(id: String) {
        val c = client() ?: return
        bridges = bridges.map { if (it.id == id) it.copy(words = BridgeUpdates.UPDATING, canUpdate = false, busy = true) else it }
        scope.launch {
            withContext(Dispatchers.IO) { runCatching { c.post("/api/update/bridges/apply", JSONObject().put("id", id)) } }
            delay(1_500)
            lookBridges()
        }
    }
    // Mandarin OS's row (item 589): as it stands, asked again every few seconds while it updates. While the box starts
    // again nothing answers: the row stays as it was until Mandarin is back.
    var os by remember { mutableStateOf<BridgeRow?>(null) }
    var osHeld by remember { mutableStateOf(false) }   // a check's answer on its button
    suspend fun lookOs() {
        val c = client() ?: return
        val j = withContext(Dispatchers.IO) { runCatching { c.getJson("/api/update/os") }.getOrNull() } ?: return
        if (!osHeld) os = OsUpdates.row(j)
    }
    LaunchedEffect(Unit) {
        while (true) {
            lookOs()
            delay(if (os?.busy == true) 3_000 else 30_000)
        }
    }
    fun updateOs() {
        val c = client() ?: return
        os = os?.copy(words = OsUpdates.UPDATING, canUpdate = false, busy = true, why = null)
        scope.launch {
            val failed = withContext(Dispatchers.IO) { runCatching { c.post("/api/update/os/apply", JSONObject(), 30_000) }.exceptionOrNull() }
            if (failed != null) {
                osHeld = true
                os = os?.copy(words = UpdateCheck.FAILED, why = failed.message)
                delay(UpdateCheck.HOLD_MS)
                osHeld = false
            } else delay(1_500)
            lookOs()
        }
    }
    // Check for update on Mandarin OS's row: Mandarin OS looks (a minute or two at most), then its update, or what it found for a few seconds.
    fun checkOs() {
        val c = client() ?: return
        osHeld = true
        os = os?.copy(words = UpdateCheck.CHECKING, busy = true, checked = null, why = null)
        scope.launch {
            val asked = withContext(Dispatchers.IO) { runCatching { c.post("/api/update/os/check", JSONObject(), 160_000) } }
            val answer = asked.getOrNull()
            val fresh = OsUpdates.row(answer?.optJSONObject("os"))
            if (fresh?.canUpdate == true) { os = fresh; osHeld = false; return@launch }
            os = (fresh ?: os)?.copy(words = OsUpdates.answer(answer), busy = true, checked = null,
                why = asked.exceptionOrNull()?.message ?: fresh?.why)
            delay(UpdateCheck.HOLD_MS)
            osHeld = false
            lookOs()
        }
    }
    // Check for update on a Bridge's row (item 293): GitHub asked again, then its update, or what it found for a few seconds.
    fun checkBridge(id: String) {
        bridges = bridges.map { if (it.id == id) it.copy(words = UpdateCheck.CHECKING, busy = true, checked = null) else it }
        scope.launch {
            lookBridges(fresh = true)
            val fresh = bridges.firstOrNull { it.id == id }
            if (fresh?.canUpdate == true) return@launch
            val words = BridgeUpdates.answer(fresh)
            bridgeHeld = id
            bridges = bridges.map { if (it.id == id) it.copy(words = words, busy = true, checked = null) else it }
            delay(UpdateCheck.HOLD_MS)
            bridgeHeld = null
            lookBridges()
        }
    }
    // As last seen: the server's status as its last check left it, this app's as last looked for (within the hour).
    LaunchedEffect(Unit) {
        client()?.let { c ->
            val s = withContext(Dispatchers.IO) { runCatching { c.getJson("/api/update/status") }.getOrNull() }
            serverVersion = UpdateCheck.current(s)
            if (!serverBusy) serverWhy = UpdateCheck.serverWhy(s)
            if (!serverBusy) UpdateCheck.found(s)?.let { server = it; serverWords = UpdateCheck.AVAILABLE }
        }
        val a = appStatus(false)
        if (!appBusy) UpdateCheck.found(a)?.let { app = it; appWords = UpdateCheck.AVAILABLE }
    }
    fun checkServer() {
        val c = client() ?: return
        serverBusy = true; serverWords = UpdateCheck.CHECKING; server = null; serverWhy = null
        scope.launch {
            val s = withContext(Dispatchers.IO) { runCatching { c.post("/api/update/check", JSONObject()); c.getJson("/api/update/status") }.getOrNull() }
            UpdateCheck.current(s)?.let { serverVersion = it }
            serverWhy = UpdateCheck.serverWhy(s)
            val f = UpdateCheck.found(s)
            if (f != null) { server = f; serverWords = UpdateCheck.AVAILABLE; serverBusy = false; return@launch }
            val words = UpdateCheck.serverNothing(s)
            serverWords = words; delay(UpdateCheck.holdMs(words)); serverWords = UpdateCheck.CHECK; serverBusy = false
        }
    }
    fun checkApp() {
        appBusy = true; appWords = UpdateCheck.CHECKING; app = null
        scope.launch {
            val f = UpdateCheck.found(appStatus(true))
            if (f != null) { app = f; appWords = UpdateCheck.AVAILABLE; appBusy = false; return@launch }
            val words = UpdateCheck.appNothing(serverVersion, BuildConfig.VERSION_NAME)
            appWords = words; delay(UpdateCheck.holdMs(words)); appWords = UpdateCheck.CHECK; appBusy = false
        }
    }
    // Update available, tapped: the server's installs on Home, under the banner (Settings, its list under this page, closes
    // onto it); this app's goes to Android's installer, this page staying under it.
    fun installServer() { UpdateNow.apply(server = true, app = false); onBack(); onBack() }
    fun installApp() { UpdateNow.apply(server = false, app = true) }
    SettingsFrame {
        SettingsHead(Modifier.parity("settings-system.back", Contract.label("settings-system.back")).clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back,
            "Updates", Modifier.parity("settings-system.heading"))
        Block {
            UpdateRow(UpdateCheck.serverName(serverVersion), why = serverWhy, server = true) {
                UpdateButton(serverWords, serverBusy, Modifier.padding(start = 16.dp)
                    .parity("settings-system.check", Contract.label("settings-system.check", 1, serverWords))
                    .clickable(enabled = !serverBusy) { if (serverWords == UpdateCheck.AVAILABLE && server != null) installServer() else checkServer() })
            }
            UpdateRow(UpdateCheck.appName(BuildConfig.VERSION_NAME), Modifier.padding(top = 12.dp)) {
                UpdateButton(appWords, appBusy, Modifier.padding(start = 16.dp)
                    .parity("settings-system.app-check", Contract.label("settings-system.app-check", 1, appWords))
                    .clickable(enabled = !appBusy) { if (appWords == UpdateCheck.AVAILABLE && app != null) installApp() else checkApp() })
            }
            os?.let { o ->
                UpdateRow(o.name, Modifier.padding(top = 12.dp), o.why, os = true) {
                    UpdateButton(o.words, o.busy, Modifier.padding(start = 16.dp)
                        .parity("settings-system.os-update", Contract.label("settings-system.os-update", 1, o.words))
                        .clickable(enabled = !o.busy && (o.canUpdate || o.checked != null)) { if (o.canUpdate) updateOs() else checkOs() })
                }
            }
            for (b in bridges) {
                UpdateRow(b.name, Modifier.padding(top = 12.dp), b.why) {
                    UpdateButton(b.words, b.busy, Modifier.padding(start = 16.dp)
                        .parity("settings-system.bridge-update", Contract.label("settings-system.bridge-update", 1, b.words))
                        .clickable(enabled = b.canUpdate || b.checked != null) { if (b.canUpdate) updateBridge(b.id) else checkBridge(b.id) })
                }
            }
            for (part in UpdateCheck.whatsNew(server, app)) {
                Text(part.head, Modifier.parity("settings-system.notes-head").padding(top = 16.dp), color = paletteColor(Palette.TEXT), fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600)
                Text(part.notes, Modifier.parity("settings-system.notes").padding(top = 6.dp, bottom = 4.dp),
                    color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 18.sp)
            }
        }
    }
}

/** This app's own update ({current, latest, available, installing, notes}), once AppUpdate has looked (12 seconds at most; [force]: afresh, not its hour's). */
private suspend fun appStatus(force: Boolean): JSONObject? {
    withTimeoutOrNull(12_000) { suspendCancellableCoroutine<Unit> { k -> AppUpdate.lookup(force) { if (k.isActive) k.resume(Unit) } } }
    return runCatching { JSONObject(AppUpdate.statusJson()) }.getOrNull()
}

/**
 * A row: its [name] (the server's, this app's or a Bridge's, with its version) and its [button]; under them, a Bridge's
 * [why] where its update failed or waits on the device (item 327: there is no hovering over a button here to read it), or
 * the [server]'s why its check failed (item 437); [os]: Mandarin OS's row, what it said of its update (item 589).
 * Not a Row: there, what is measured first takes what it wants, and a long answer left the name a letter wide (item 178),
 * a long name the button (item 327). As UpdateCheck.rowWidths: the button its words on one line up to half the row, the
 * name the rest, each wrapping inside its own width, never under its longest word.
 */
@Composable
private fun UpdateRow(name: String, modifier: Modifier = Modifier, why: String? = null, server: Boolean = false, os: Boolean = false,
    button: @Composable () -> Unit) {
    Column(modifier.fillMaxWidth()) {
        Layout({
            Text(name, Modifier.parity("settings-system.name").heightIn(min = 22.dp), color = paletteColor(Palette.TEXT), fontSize = 16.sp, lineHeight = 22.sp)
            button()
        }, Modifier.fillMaxWidth()) { parts, c ->
            val (label, btn) = parts
            val (nameWidth, buttonWidth) = UpdateCheck.rowWidths(c.maxWidth, label.maxIntrinsicWidth(Constraints.Infinity),
                btn.maxIntrinsicWidth(Constraints.Infinity), btn.minIntrinsicWidth(Constraints.Infinity))
            val l = label.measure(Constraints(maxWidth = nameWidth))
            val b = btn.measure(Constraints(maxWidth = buttonWidth))
            val h = maxOf(l.height, b.height)
            layout(c.maxWidth, h) {
                l.placeRelative(0, (h - l.height) / 2)
                b.placeRelative(c.maxWidth - b.width, (h - b.height) / 2)
            }
        }
        if (why != null && server) Text(why, Modifier.parity("settings-system.check-why").padding(top = 4.dp), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 17.sp)
        else if (why != null && os) Text(why, Modifier.parity("settings-system.os-why").padding(top = 4.dp), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 17.sp)
        else if (why != null) Text(why, Modifier.parity("settings-system.bridge-why").padding(top = 4.dp), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 17.sp)
    }
}

/** Check for update (.settings-update-btn): 36 tall, 14 in, 8 round, 13 dim; once an update is found (.is-update-ready) its words in brass, 600, in a brass edge. */
@Composable
private fun UpdateButton(words: String, busy: Boolean, modifier: Modifier) {
    val ready = words == UpdateCheck.AVAILABLE
    val shape = RoundedCornerShape(8.dp)
    Box(modifier.heightIn(min = 36.dp).alpha(if (busy && !ready) 0.6f else 1f).clip(shape).background(paletteColor(Palette.BG_ELEV_2))
        .border(1.dp, paletteColor(if (ready) Palette.ACCENT else Palette.BORDER), shape).padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
        Text(words, color = paletteColor(if (ready) Palette.ACCENT_TEXT else Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp,
            fontWeight = if (ready) FontWeight.W600 else FontWeight.W400, textAlign = TextAlign.Center)
    }
}
