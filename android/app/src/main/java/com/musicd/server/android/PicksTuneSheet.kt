package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.TuneDraft
import com.musicd.server.client.TuneView
import com.musicd.server.client.picksTune
import com.musicd.server.client.picksWhy
import com.musicd.server.client.saveTune
import com.musicd.server.client.tuneArtist
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/*
 * Tune Smart Picks and a pick's own Tune (docs/specs/screens.json, picks-tune and pick-tune; the page's
 * app/smart-picks-tune.js): the sheets up from the foot. Tune: the Listening window and Adventure on five stops, each
 * genre and decade of your listening Never, Less, As I listen or More, the artists set to More from or Never start
 * from with their ✕; Reset, and Save, which keeps it and rebuilds today's picks. A pick's: the artists it came from,
 * each More from and Never start from, saved at once; All Tune settings. Their words are core's [TuneView]'s.
 */

private val TUNE_FOOT_PAD = PaddingValues(horizontal = 8.dp)
private val CHIP = RoundedCornerShape(999.dp)

/** A pill of the sheets (the page's .pick-block, .tune-chip): [on] in brass; [modifier] carrying its key and its tap. */
@Composable
private fun TuneChip(words: String, on: Boolean, enabled: Boolean, modifier: Modifier) {
    Box(modifier.defaultMinSize(minHeight = 34.dp).alpha(if (enabled) 1f else 0.6f).clip(CHIP)
        .background(if (on) paletteColor(Palette.ACCENT_SOFT) else MaterialTheme.colorScheme.background)
        .border(1.dp, if (on) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline, CHIP)
        .padding(horizontal = 6.dp, vertical = 4.dp), contentAlignment = Alignment.Center) {
        Text(words, color = if (on) MaterialTheme.colorScheme.onSurface else paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 14.sp,
            fontWeight = FontWeight.W600, textAlign = TextAlign.Center)
    }
}

/** The sheets' words: [modifier] carrying its key; [bold] a heading. */
@Composable
private fun TuneWords(words: String, modifier: Modifier, bold: Boolean = false, top: Int = 0) {
    Text(words, modifier.padding(top = top.dp, bottom = 6.dp), color = if (bold) MaterialTheme.colorScheme.onSurface else paletteColor(Palette.TEXT_DIM),
        fontSize = 14.sp, lineHeight = 20.sp, fontWeight = if (bold) FontWeight.W700 else FontWeight.W400)
}

/** A slider's stop said above it ([label]: the stop it is at). */
@Composable
private fun TuneStop(label: String, stops: List<String>, at: Int) {
    Text(label + ": " + stops.getOrElse(at) { "" }, Modifier.parity("picks-tune.stop").padding(top = 12.dp), color = MaterialTheme.colorScheme.onSurface,
        fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600)
}

/** A slider's two ends under it. */
@Composable
private fun TuneEnds(stops: List<String>) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(stops.firstOrNull().orEmpty(), Modifier.parity("picks-tune.ends"), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 16.sp)
        Text(stops.lastOrNull().orEmpty(), Modifier.parity("picks-tune.ends"), color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 16.sp)
    }
}

private fun stopOf(f: Float) = Math.round(f).coerceIn(0, 4)

/** Tune Smart Picks: read, drawn, kept on Save ([onSaid]: the server's words once saved). */
@Composable
internal fun PicksTuneSheet(client: () -> ServerClient?, onClose: () -> Unit, onSaid: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    var view by remember { mutableStateOf<TuneView?>(null) }
    var failed by remember { mutableStateOf<String?>(null) }
    var draft by remember { mutableStateOf(TuneDraft.DEFAULT) }
    var note by remember { mutableStateOf("") }
    var saving by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        val c = client()
        val r = if (c == null) Result.failure(IllegalStateException("Mandarin could not be reached.")) else withContext(Dispatchers.IO) { runCatching { c.picksTune() } }
        r.onSuccess { view = it; draft = it.tune }.onFailure { failed = it.message ?: "no answer" }
    }
    fun save() {
        val c = client() ?: return
        saving = true; note = ""
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { c.saveTune(draft) } }
            saving = false
            r.onSuccess { v -> note = v.note ?: "Saved."; onSaid(note); delay(1600); onClose() }
                .onFailure { note = "Couldn't save: " + (it.message ?: "no answer") }
        }
    }
    val ready = view != null && !saving
    SheetPanel(onClose, head = {
        SheetTitle("Tune Smart Picks", Modifier.parity("picks-tune.title"))
        SheetClose(Modifier.parity("picks-tune.close", Contract.label("picks-tune.close")).clip(CircleShape).clickable(onClick = onClose))
    }, foot = {
        Button(onClick = { draft = TuneDraft.DEFAULT; note = TuneView.RESET }, enabled = ready, colors = footColors(false), contentPadding = TUNE_FOOT_PAD,
            modifier = Modifier.parity("picks-tune.reset", Contract.label("picks-tune.reset")).weight(1f).defaultMinSize(minHeight = 40.dp)) {
            Text(Contract.label("picks-tune.reset"), fontSize = 13.sp, fontWeight = FontWeight.W500, maxLines = 1)
        }
        Button(onClick = { save() }, enabled = ready, colors = footColors(true), contentPadding = TUNE_FOOT_PAD,
            modifier = Modifier.parity("picks-tune.save", Contract.label("picks-tune.save", if (saving) 1 else 0)).weight(1f).defaultMinSize(minHeight = 40.dp)) {
            Text(Contract.label("picks-tune.save", if (saving) 1 else 0), fontSize = 13.sp, fontWeight = FontWeight.W500, maxLines = 1)
        }
    }) {
        val v = view
        if (v == null) { TuneWords(failed?.let { "Couldn't read Tune: $it" } ?: "Reading…", Modifier.parity("picks-tune.intro")); return@SheetPanel }
        TuneWords(TuneView.INTRO, Modifier.parity("picks-tune.intro"))
        TuneStop(Contract.label("picks-tune.window"), v.windows, draft.window)
        Slider(value = draft.window.toFloat(), onValueChange = { draft = draft.copy(window = stopOf(it)) }, valueRange = 0f..4f, steps = 3,
            modifier = Modifier.parity("picks-tune.window", Contract.label("picks-tune.window")).fillMaxWidth())
        TuneEnds(v.windows)
        TuneStop(Contract.label("picks-tune.adventure"), v.adventures, draft.adventure)
        Slider(value = draft.adventure.toFloat(), onValueChange = { draft = draft.copy(adventure = stopOf(it)) }, valueRange = 0f..4f, steps = 3,
            modifier = Modifier.parity("picks-tune.adventure", Contract.label("picks-tune.adventure")).fillMaxWidth())
        TuneEnds(v.adventures)
        for ((group, title, none) in listOf(Triple("genres", "Genres", "None yet: they come from whole albums played."), Triple("decades", "Decades", "None yet."))) {
            TuneWords(title, Modifier.parity("picks-tune.group"), bold = true, top = 14)
            val items = v.items(group, draft)
            if (items.isEmpty()) TuneWords(none, Modifier.parity("picks-tune.none"))
            for ((name, share) in items) {
                Text(TuneView.itemWords(name, share), Modifier.parity("picks-tune.item").padding(top = 8.dp, bottom = 4.dp), color = MaterialTheme.colorScheme.onSurface,
                    fontSize = 14.sp, lineHeight = 20.sp)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TuneDraft.LEVELS.forEachIndexed { i, (level, _) ->
                        TuneChip(Contract.label("picks-tune.level", i), draft.levelOf(group, name) == level, true,
                            Modifier.parity("picks-tune.level", Contract.label("picks-tune.level", i)).weight(1f).clip(CHIP).clickable { draft = draft.level(group, name, level) })
                    }
                }
            }
        }
        for ((which, title) in listOf("more" to "More from", "never" to "Never start from")) {
            TuneWords(title, Modifier.parity("picks-tune.group"), bold = true, top = 14)
            val list = if (which == "more") draft.more else draft.never
            if (list.isEmpty()) TuneWords("None. A pick's Tune button adds one.", Modifier.parity("picks-tune.none"))
            for (name in list) Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(name, Modifier.parity("picks-tune.person").weight(1f), color = MaterialTheme.colorScheme.onSurface, fontSize = 14.sp, lineHeight = 20.sp)
                TuneChip("✕", false, true, Modifier.parity("picks-tune.remove", Contract.label("picks-tune.remove", 0, name)).clip(CHIP).clickable {
                    draft = if (which == "more") draft.copy(more = draft.more - name) else draft.copy(never = draft.never - name)
                })
            }
        }
        if (note.isNotEmpty()) TuneWords(note, Modifier.parity("picks-tune.note"), top = 10)
    }
}

/** A pick's own Tune ([artist]): the artists it came from, each More from / Never start from, saved at once; [onAll] opens Tune. */
@Composable
internal fun PickTuneSheet(artist: String, client: () -> ServerClient?, onClose: () -> Unit, onAll: () -> Unit) {
    val scope = rememberCoroutineScope()
    var seeds by remember { mutableStateOf<List<String>?>(null) }
    var view by remember { mutableStateOf<TuneView?>(null) }
    var failed by remember { mutableStateOf<String?>(null) }
    var note by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(artist) {
        val c = client() ?: run { failed = "Mandarin could not be reached."; return@LaunchedEffect }
        val r = withContext(Dispatchers.IO) {
            runCatching {
                val s = c.picksWhy()?.seedsOf(artist).orEmpty()
                // Each one's More / Never as the server matches names, never guessed here.
                s to (if (s.isEmpty()) null else c.picksTune(s))
            }
        }
        r.onSuccess { (s, v) -> seeds = s; view = v }.onFailure { failed = it.message ?: "no answer" }
    }
    // One change at a time: two in flight could answer out of order.
    fun move(name: String, asWhat: String, all: List<String>, on: Boolean) {
        val c = client() ?: return
        busy = true; note = "Saving…"
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { c.tuneArtist(name, if (on) "none" else asWhat, all) } }
            busy = false
            r.onSuccess { nv -> view = nv; note = nv.note ?: "Saved." }.onFailure { note = "Couldn't save: " + (it.message ?: "no answer") }
        }
    }
    SheetPanel(onClose, head = {
        SheetTitle("Tune: $artist", Modifier.parity("pick-tune.title"))
        SheetClose(Modifier.parity("pick-tune.close", Contract.label("pick-tune.close")).clip(CircleShape).clickable(onClick = onClose))
    }, foot = {
        Button(onClick = onAll, colors = footColors(false), contentPadding = TUNE_FOOT_PAD,
            modifier = Modifier.parity("pick-tune.all", Contract.label("pick-tune.all")).weight(1f).defaultMinSize(minHeight = 40.dp)) {
            Text(Contract.label("pick-tune.all"), fontSize = 13.sp, fontWeight = FontWeight.W500, maxLines = 1)
        }
    }) {
        val s = seeds
        val v = view
        when {
            failed != null -> TuneWords("Couldn't read this pick's starting artists: $failed", Modifier.parity("pick-tune.intro"))
            s == null -> TuneWords("Reading…", Modifier.parity("pick-tune.intro"))
            s.isEmpty() || v == null -> TuneWords(TuneView.PICK_NONE, Modifier.parity("pick-tune.intro"))
            else -> {
                TuneWords(TuneView.pickIntro(artist, s), Modifier.parity("pick-tune.intro"))
                for (name in s) {
                    Text(name, Modifier.parity("pick-tune.seed").padding(top = 8.dp, bottom = 4.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = 14.sp, lineHeight = 20.sp)
                    val more = v.states[name] == "more"
                    val never = v.states[name] == "never"
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        TuneChip(Contract.label("pick-tune.more", 0, name), more, !busy,
                            Modifier.parity("pick-tune.more", Contract.label("pick-tune.more", 0, name)).weight(1f).clip(CHIP).clickable(enabled = !busy) { move(name, "more", s, more) })
                        TuneChip(Contract.label("pick-tune.never", 0, name), never, !busy,
                            Modifier.parity("pick-tune.never", Contract.label("pick-tune.never", 0, name)).weight(1f).clip(CHIP).clickable(enabled = !busy) { move(name, "never", s, never) })
                    }
                }
                if (note.isNotEmpty()) TuneWords(note, Modifier.parity("pick-tune.note"), top = 10)
            }
        }
    }
}
