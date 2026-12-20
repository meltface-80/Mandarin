package com.musicd.server.android

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Choice
import com.musicd.server.client.Contract
import com.musicd.server.client.Failure
import com.musicd.server.client.HistoryEntry
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.ListenHistory
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.WallPrefs
import com.musicd.server.client.playAgain
import com.musicd.server.client.removeHistory
import com.musicd.server.client.saveHistoryShare
import java.time.ZoneId
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The search and the sort as last left, while the app runs (the page's historyQuery and historySort). */
private object HistoryKept {
    var q = ""
    var sort = "newest"
}

/**
 * Listening History, natively (item 552; docs/specs/screens.json, history; the page's listen-history.js), Home's Recently
 * played since item 671, so headed: Back and the
 * heading, the search (title, artist, album; asked a quarter second after the last letter) and the sort, then every
 * entry with its cover, its title, its second line and when it was heard, ✕ taking it off (no asking, as the page);
 * tapped, it plays again in the room (the album, or the track alone); what's said when there's nothing; and at the foot
 * how much of a track is heard before it counts. The mini player and the row along the foot under it all.
 */
@Composable
internal fun HistoryScreen(prefs: WallPrefs, zoneId: String, client: () -> ServerClient?, onBack: () -> Unit,
                           onNowPlaying: (String) -> Unit, onRoom: (String) -> Unit, onNav: (String) -> Unit, onPage: (String, String?) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var zone by remember { mutableStateOf(zoneId) }
    val room = followRoom(zone, client)
    var typed by remember { mutableStateOf(HistoryKept.q) }
    var q by remember { mutableStateOf(HistoryKept.q) }
    var sort by remember { mutableStateOf(HistoryKept.sort) }
    var entries by remember { mutableStateOf<List<HistoryEntry>>(emptyList()) }
    var share by remember { mutableStateOf(ListenHistory.SHARE) }
    // Where the list is when there's nothing to list: nothing yet, nothing matching, or that it couldn't be read.
    var said by remember { mutableStateOf<String?>(null) }
    var asks by remember { mutableStateOf(0) }
    var failed by remember { mutableStateOf(false) }
    fun toast(text: String) = Toast.makeText(context, text, Toast.LENGTH_SHORT).show()
    BackHandler(onBack = onBack)
    AskAgain(failed) { asks++ }
    LaunchedEffect(typed) { delay(250); q = typed.trim(); HistoryKept.q = q }
    LaunchedEffect(q, sort, asks) {
        val c = client() ?: return@LaunchedEffect
        val r = withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.listenHistory(q, sort) } }
        failed = r.exceptionOrNull()?.let { Failure.worthAgain(it) } == true
        r.onSuccess { h -> entries = h.entries; share = h.share; said = if (h.entries.isEmpty()) ListenHistory.empty(q, h.share) else null }
            .onFailure { e -> entries = emptyList(); said = ListenHistory.failed(Failure.said(e, "no answer")) }
    }
    fun remove(e: HistoryEntry) {
        val c = client() ?: return
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { c.removeHistory(e.ids) } }
            r.onSuccess { asks++ }.onFailure { toast("Couldn't remove it: " + Failure.said(it, "no answer")) }
        }
    }
    fun play(e: HistoryEntry) {
        if (!e.playable) { toast("That's no longer in the library"); return }
        if (zone.isEmpty()) { toast("Pick a zone first"); return }
        val c = client() ?: return
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { c.playAgain(e, zone) } }
            val error = r.getOrNull()?.takeIf { !it.isNull("error") }?.optString("error")?.takeIf { it.isNotEmpty() }
                ?: r.exceptionOrNull()?.let { Failure.said(it, "no answer") }
            toast(if (error == null) "Playing " + e.title else "Couldn't play it: $error")
        }
    }
    fun keepShare(value: String) {
        val c = client() ?: return
        val n = value.toIntOrNull() ?: return
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { c.saveHistoryShare(n) } }
            r.onSuccess { kept -> share = kept; toast(ListenHistory.shareSaid(kept)) }.onFailure { toast("Couldn't keep that: " + Failure.said(it, "no answer")) }
        }
    }
    val now = System.currentTimeMillis()
    val here = ZoneId.systemDefault()
    val locale = Locale.getDefault()
    val time = android.text.format.DateFormat.getBestDateTimePattern(locale, if (android.text.format.DateFormat.is24HourFormat(context)) "HHmm" else "hhmm")
    val day = android.text.format.DateFormat.getBestDateTimePattern(locale, "dMMM")
    val dayYear = android.text.format.DateFormat.getBestDateTimePattern(locale, "dMMMyyyy")
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = WALL_PADDING) {
            item { WallHead("Recently played", prefs.copy(layout = "list"), null) }
            // The search and the sort side by side (the page's .history-tools, 8 apart).
            item {
                Row(Modifier.fillMaxWidth().padding(bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.parity("history.search").weight(1f).height(37.dp).clip(RoundedCornerShape(10.dp)).background(paletteColor(Palette.BG_ELEV_2))
                        .border(1.dp, paletteColor(Palette.BORDER), RoundedCornerShape(10.dp)).padding(horizontal = 12.dp), contentAlignment = Alignment.CenterStart) {
                        if (typed.isEmpty()) Text("Search", color = paletteColor(Palette.TEXT_FAINT), fontSize = 15.sp, lineHeight = 19.sp, maxLines = 1)
                        BasicTextField(typed, { typed = it }, Modifier.parity("history.search", Contract.label("history.search")).fillMaxWidth(), singleLine = true,
                            textStyle = TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 19.sp), cursorBrush = SolidColor(MaterialTheme.colorScheme.primary))
                    }
                    SelectBox(Choice.words(ListenHistory.SORTS, sort), ListenHistory.SORTS, null,
                        Modifier.parity("history.sort", Contract.label("history.sort")).clickable { pickChoice(context, ListenHistory.SORTS, sort) { v -> sort = v; HistoryKept.sort = v } })
                }
            }
            items(entries.size, key = { i -> entries[i].ids.joinToString(",") + "|" + i }) { i ->
                val e = entries[i]
                HistoryRow(e, ListenHistory.whenText(e.at, now, here, locale, time, day, dayYear), client,
                    Modifier.parity("history.entry", Contract.label("history.entry", 0, e.title)).clickable { play(e) },
                    Modifier.parity("history.remove", Contract.label("history.remove")).clickable { remove(e) })
            }
            said?.let { words -> item { Text(words, Modifier.parity("history.empty").padding(vertical = 12.dp), color = dim, fontSize = 14.sp, lineHeight = 20.sp) } }
            // How much of a track is heard before it counts (the page's .history-share), under the list.
            item {
                Row(Modifier.parity("history.share-name").fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Counts a track once", color = dim, fontSize = 13.5.sp, lineHeight = 19.sp)
                    SelectBox(Choice.words(ListenHistory.SHARES, share.toString()), ListenHistory.SHARES, null,
                        Modifier.parity("history.share", Contract.label("history.share")).clickable { pickChoice(context, ListenHistory.SHARES, share.toString()) { v -> keepShare(v) } })
                    Text("of it has played", color = dim, fontSize = 13.5.sp, lineHeight = 19.sp)
                }
            }
        }
        WallBack(onBack)
        Column(Modifier.align(Alignment.BottomCenter)) {
            MiniPlayer(zone, room, client, onOpen = { onNowPlaying(zone) }, onRoom = { id -> zone = id; onRoom(id) }, onPage = onPage)
            TouchNav("", onTap = onNav)
        }
    }
}

/**
 * An entry (the page's .history-row): its cover (52, 8 round), its title (600), its second line and when, dim, 12 apart,
 * and ✕ at the end; a line under it. [modifier] carries its key and its tap, [remove] the ✕'s.
 */
@Composable
private fun HistoryRow(e: HistoryEntry, heard: String, client: () -> ServerClient?, modifier: Modifier, remove: Modifier) {
    val cover = rememberCover(e.imageKey, 120, client)
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    Column(modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(52.dp).clip(RoundedCornerShape(8.dp)).background(paletteColor(Palette.BG_ELEV_2))) {
                cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
            }
            Column(Modifier.weight(1f)) {
                Text(e.title, Modifier.parity("history.title"), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.W600,
                    maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(e.sub, Modifier.parity("history.sub"), color = dim, fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(heard, Modifier.parity("history.when"), color = dim, fontSize = 13.sp, lineHeight = 18.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Box(remove.size(40.dp), contentAlignment = Alignment.Center) {
                Text("✕", color = dim, fontSize = 18.sp, lineHeight = 22.sp)
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.BORDER)))
    }
}
