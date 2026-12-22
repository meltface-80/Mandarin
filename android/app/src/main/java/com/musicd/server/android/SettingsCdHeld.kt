package com.musicd.server.android

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.CdHeld
import com.musicd.server.client.CdState
import com.musicd.server.client.Contract
import com.musicd.server.client.HeldCd
import com.musicd.server.client.HeldRelease
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/*
 * The CD drive in the app (CD-5 of todo.md; docs/specs/screens.json, settings-cd-held): under Settings → Music folders' CD
 * rips go to, what the box's drive is doing and, while any are held, Held CDs; that opens the CDs ripped and checked but
 * held because MusicBrainz couldn't name them for sure, each with why, the releases found by its disc ID (File as this),
 * a search of MusicBrainz by artist and album (only releases with a disc of its number of tracks), File with CD-Text
 * names, and Delete the rip (asked first).
 */

/** Under CD rips go to: what each drive is doing (read again every few seconds while one works), and Held CDs ([onHeld]) while any are held. */
@Composable
internal fun CdDriveRows(client: () -> ServerClient?, onHeld: () -> Unit) {
    var state by remember { mutableStateOf<CdState?>(null) }
    LaunchedEffect(Unit) {
        while (true) {
            client()?.let { c -> withContext(Dispatchers.IO) { runCatching { CdHeld.parse(c.getJson(CdHeld.PATH)) } }.onSuccess { state = it } }
            delay(if (state?.drives?.any { it.doing.isNotEmpty() } == true) 3_000L else 15_000L)
        }
    }
    val s = state ?: return
    Text(CdHeld.doing(s), Modifier.parity("settings-folders.rips-doing").padding(top = 8.dp), color = paletteColor(Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp)
    if (s.held.isNotEmpty()) Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.End) {
        SetupButton(CdHeld.heldRow(s.held.size), false, Modifier.parity("settings-folders.rips-held", Contract.label("settings-folders.rips-held", 0, s.held.size.toString())).clickable(onClick = onHeld))
    }
}

/** The Held CDs screen ([onBack]: back to Music folders). */
@Composable
internal fun SettingsCdHeld(client: () -> ServerClient?, onBack: () -> Unit) {
    BackHandler(onBack = onBack)
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var held by remember { mutableStateOf<List<HeldCd>?>(null) }
    var err by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var asking by remember { mutableStateOf<Pair<String, () -> Unit>?>(null) }
    LaunchedEffect(Unit) {
        val c = client() ?: run { err = "Couldn’t ask the server."; return@LaunchedEffect }
        withContext(Dispatchers.IO) { runCatching { CdHeld.parse(c.getJson(CdHeld.PATH)).held } }
            .onSuccess { held = it }.onFailure { err = com.musicd.server.client.Failure.said(it, "Couldn’t ask the server.") }
    }
    // A filing or a delete: the held CDs as the server now has them, [done] said.
    fun act(path: String, body: JSONObject, done: (JSONObject) -> String) {
        val c = client() ?: return
        busy = true
        scope.launch {
            withContext(Dispatchers.IO) { runCatching { c.post(path, body, 300_000) } }
                .onSuccess { j -> held = CdHeld.held(j); err = ""; setupToast(context, done(j)) }
                .onFailure { err = com.musicd.server.client.Failure.said(it, "Couldn’t do it") }
            busy = false
        }
    }
    Box(Modifier.fillMaxSize()) {
        SettingsFrame {
            SettingsHead(Modifier.parity("settings-cd-held.back", Contract.label("settings-cd-held.back")).clip(CircleShape).clickable(onClick = onBack), R.drawable.np_back,
                CdHeld.TITLE, Modifier.parity("settings-cd-held.heading"))
            Block {
                val list = held
                if (list != null && list.isEmpty()) SetupNote(CdHeld.NONE, Modifier.parity("settings-cd-held.none"))
                Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    for (h in list.orEmpty()) HeldCard(h, client, busy,
                        file = { r -> act(CdHeld.FILE, CdHeld.fileBody(h.id, r?.mbid)) { CdHeld.filed(it.optString("folder")) } },
                        delete = { asking = CdHeld.deleteQuestion(h) to { act(CdHeld.DELETE, JSONObject().put("id", h.id)) { CdHeld.DELETED } } })
                }
                if (err.isNotEmpty()) Text(err, Modifier.parity("settings-cd-held.error").padding(top = 8.dp), color = paletteColor(Palette.DANGER), fontSize = 12.sp, lineHeight = 17.4.sp)
            }
        }
        asking?.let { (q, yes) -> ConfirmDialog(q) { ok -> asking = null; if (ok) yes() } }
    }
}

/** A held CD (.mf-row's ground): its name, why it is held, the releases found, the search, File with CD-Text names and Delete the rip. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun HeldCard(h: HeldCd, client: () -> ServerClient?, busy: Boolean, file: (HeldRelease?) -> Unit, delete: () -> Unit) {
    val scope = rememberCoroutineScope()
    var artist by remember(h.id) { mutableStateOf(h.performer) }
    var album by remember(h.id) { mutableStateOf(h.title) }
    var results by remember(h.id) { mutableStateOf<List<HeldRelease>?>(null) }
    var searching by remember(h.id) { mutableStateOf(false) }
    var said by remember(h.id) { mutableStateOf("") }
    val focus = remember { List(2) { MutableInteractionSource() } }
    val shape = RoundedCornerShape(14.dp)
    Column(Modifier.parity("settings-cd-held.disc").fillMaxWidth().clip(shape).background(paletteColor(Palette.BG_ELEV_2)).border(1.dp, paletteColor(Palette.BORDER), shape)
        .padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(h.name, Modifier.parity("settings-cd-held.name"), color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.W600)
        Text(h.why, Modifier.parity("settings-cd-held.why"), color = paletteColor(Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp)
        if (h.found.isNotEmpty()) AeLabel(CdHeld.FOUND, Modifier.parity("settings-cd-held.found-title"))
        for (r in h.found) ReleaseRow(r, busy, Modifier.parity("settings-cd-held.found"),
            Modifier.parity("settings-cd-held.file", Contract.label("settings-cd-held.file")).clickable(enabled = !busy) { file(r) })
        AeLabel(CdHeld.SEARCH_TITLE, Modifier.parity("settings-cd-held.search-title"))
        // Artist and Album in the album editor's boxes, the words greyed while empty.
        BasicTextField(artist, { artist = it }, Modifier.parity("settings-cd-held.artist", Contract.label("settings-cd-held.artist")).fillMaxWidth().padding(top = 6.dp),
            singleLine = true, textStyle = aeText(), cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), interactionSource = focus[0],
            decorationBox = { AeBox(artist, "Artist", focus[0], it) })
        BasicTextField(album, { album = it }, Modifier.parity("settings-cd-held.album", Contract.label("settings-cd-held.album")).fillMaxWidth().padding(top = 6.dp),
            singleLine = true, textStyle = aeText(), cursorBrush = SolidColor(paletteColor(Palette.ACCENT)), interactionSource = focus[1],
            decorationBox = { AeBox(album, "Album", focus[1], it) })
        SetupNote(CdHeld.SEARCH_NOTE, Modifier.parity("settings-cd-held.search-note"))
        Row(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.End) {
            val can = !searching && CdHeld.canSearch(artist, album)
            SetupButton(CdHeld.SEARCH_TITLE, !can, Modifier.parity("settings-cd-held.search", Contract.label("settings-cd-held.search")).clickable(enabled = can) {
                val c = client() ?: return@clickable
                searching = true
                scope.launch {
                    withContext(Dispatchers.IO) { runCatching { CdHeld.found(c.post(CdHeld.SEARCH, CdHeld.searchBody(h.id, artist, album), 60_000)) } }
                        .onSuccess { results = it; said = if (it.isEmpty()) CdHeld.NOTHING_FOUND else "" }
                        .onFailure { results = null; said = com.musicd.server.client.Failure.said(it, "Couldn’t search") }
                    searching = false
                }
            })
        }
        if (said.isNotEmpty()) Text(said, Modifier.parity("settings-cd-held.search-said"), color = paletteColor(Palette.TEXT_DIM), fontSize = 13.sp, lineHeight = 18.sp)
        for (r in results.orEmpty()) ReleaseRow(r, busy, Modifier.parity("settings-cd-held.result"),
            Modifier.parity("settings-cd-held.file-result", Contract.label("settings-cd-held.file-result")).clickable(enabled = !busy) { file(r) })
        FlowRow(Modifier.fillMaxWidth().padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SetupButton(CdHeld.AS_IS, busy, Modifier.parity("settings-cd-held.as-is", Contract.label("settings-cd-held.as-is")).clickable(enabled = !busy) { file(null) })
            SetupButton(CdHeld.DELETE_WORDS, busy, Modifier.parity("settings-cd-held.delete", Contract.label("settings-cd-held.delete")).clickable(enabled = !busy, onClick = delete))
        }
    }
}

/** A release ([row]): its artist and title, what tells it apart, the disc's tracks where known, and File as this ([fileAs], its key and tap). */
@Composable
private fun ReleaseRow(r: HeldRelease, busy: Boolean, row: Modifier, fileAs: Modifier) {
    Row(row.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(r.name, color = paletteColor(Palette.TEXT), fontSize = 14.sp, lineHeight = 19.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (r.line.isNotEmpty()) Text(r.line, color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 17.sp)
            if (r.tracks.isNotEmpty()) Text(r.tracks.joinToString(" · "), color = paletteColor(Palette.TEXT_FAINT), fontSize = 12.sp, lineHeight = 17.sp, maxLines = 3, overflow = TextOverflow.Ellipsis)
        }
        SetupButton(CdHeld.FILE_AS, busy, fileAs)
    }
}
