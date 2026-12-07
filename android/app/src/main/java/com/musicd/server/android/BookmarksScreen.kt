package com.musicd.server.android

import android.widget.Toast
import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogWindowProvider
import com.musicd.server.client.Bookmark
import com.musicd.server.client.Bookmarks
import com.musicd.server.client.Contract
import com.musicd.server.client.Failure
import com.musicd.server.client.LibraryView
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.WallPrefs
import com.musicd.server.client.bookmarkCovers
import com.musicd.server.client.bookmarks
import com.musicd.server.client.deleteBookmark
import com.musicd.server.client.saveBookmark
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** What the screen last showed, while the app runs: drawn at once when it is opened again, then read again behind. */
private object BookmarksScreenKept {
    @Volatile var rows: List<Bookmark>? = null
    /** Each view's covers by what they are asked with. */
    val covers = ConcurrentHashMap<String, List<String>>()
}

/** A name being asked for: a new bookmark of the Library's view ([of] null), or a new name for [of]. */
private class Naming(val title: String, val given: String, val of: Bookmark?)

/**
 * The Library's Bookmarks, natively (item 567; docs/specs/screens.json, bookmarks; the page's bookmarks.js; Mallard's
 * MarksScreens.kt): Back and the heading, "Bookmark this view" with the Library's view in a line under it (its sort and
 * way, how many Focus choices), which asks a name (the line given) and keeps it; then each bookmark with a 2 × 2 of the
 * first four albums its view shows, its name and its line, tapped the Library opens as it was saved ([onOpen]), Rename
 * and Delete (asked first) beside it; what's said when there are none. The mini player and the row along the foot.
 */
@Composable
internal fun BookmarksScreen(prefs: WallPrefs, zoneId: String, client: () -> ServerClient?, onBack: () -> Unit, onOpen: (LibraryView) -> Unit,
                             onNowPlaying: (String) -> Unit, onRoom: (String) -> Unit, onNav: (String) -> Unit, onPage: (String, String?) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var zone by remember { mutableStateOf(zoneId) }
    val room = followRoom(zone, client)
    // The Library's view as its wall last kept it (never the name filter): what "Bookmark this view" keeps.
    val view = remember { LibraryView.parse(NativeShell.libraryView) }
    var rows by remember { mutableStateOf(BookmarksScreenKept.rows) }
    var failed by remember { mutableStateOf<String?>(null) }
    var asks by remember { mutableStateOf(0) }
    var naming by remember { mutableStateOf<Naming?>(null) }
    var deleting by remember { mutableStateOf<Bookmark?>(null) }
    fun toast(text: String) = Toast.makeText(context, text, Toast.LENGTH_SHORT).show()
    BackHandler(onBack = onBack)
    AskAgain(failed != null) { asks++ }
    LaunchedEffect(asks) {
        val c = client() ?: return@LaunchedEffect
        val r = withContext(Dispatchers.IO) { runCatching { c.bookmarks() } }
        r.onSuccess { got -> rows = got; BookmarksScreenKept.rows = got; failed = null }.onFailure { failed = Failure.said(it, "no answer") }
    }
    // A write, then the list read again; what the server refused said ("You can have at most 50 bookmarks").
    fun write(said: String?, call: (ServerClient) -> JSONObject) {
        val c = client() ?: return
        scope.launch {
            val r = withContext(Dispatchers.IO) { runCatching { call(c) } }
            r.onSuccess { said?.let { toast(it) }; asks++ }.onFailure { toast(Failure.said(it, "Couldn't reach the server")) }
        }
    }
    fun named(n: Naming, name: String) {
        naming = null
        val words = name.trim()
        val of = n.of
        if (words.isEmpty()) return
        if (of == null) write(Bookmarks.kept(words)) { it.saveBookmark(Bookmarks.body(words, view)) }
        else if (words != of.name) write(null) { it.saveBookmark(Bookmarks.body(words, of.view, of.id)) }
    }
    val list = rows.orEmpty()
    val said = when {
        rows == null -> failed?.let { Bookmarks.failed(it) }
        list.isEmpty() -> Bookmarks.EMPTY
        else -> null
    }
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = WALL_PADDING) {
            item { WallHead(Bookmarks.TITLE, prefs.copy(layout = "list"), null) }
            // Bookmark this view, the Library's view in a line under it (the page's .bm-add).
            item {
                Column(Modifier.fillMaxWidth()) {
                    Column(Modifier.parity("bookmarks.add", Contract.label("bookmarks.add")).fillMaxWidth().clip(RoundedCornerShape(10.dp))
                        .clickable { naming = Naming(Bookmarks.NAME_TITLE, Bookmarks.summary(view), null) }.padding(vertical = 12.dp)) {
                        Text(Bookmarks.ADD, color = MaterialTheme.colorScheme.secondary, fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600)
                        Text(Bookmarks.summary(view), Modifier.parity("bookmarks.add-sub").padding(top = 2.dp), color = dim, fontSize = 13.sp, lineHeight = 17.sp)
                    }
                    Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.PANEL_HAIRLINE)))
                }
            }
            items(list.size, key = { i -> list[i].id + "|" + i }) { i ->
                val b = list[i]
                BookmarkRow(b, client,
                    Modifier.parity("bookmarks.row", Contract.label("bookmarks.row", 0, b.name)).clickable { onOpen(b.view) },
                    Modifier.parity("bookmarks.rename", Contract.label("bookmarks.rename")).clickable { naming = Naming(Bookmarks.RENAME_TITLE, b.name, b) },
                    Modifier.parity("bookmarks.delete", Contract.label("bookmarks.delete")).clickable { deleting = b })
            }
            said?.let { words -> item { Text(words, Modifier.parity("bookmarks.empty").padding(vertical = 12.dp), color = dim, fontSize = 14.sp, lineHeight = 20.sp) } }
        }
        WallBack(onBack)
        Column(Modifier.align(Alignment.BottomCenter)) {
            MiniPlayer(zone, room, client, onOpen = { onNowPlaying(zone) }, onRoom = { id -> zone = id; onRoom(id) }, onPage = onPage)
            TouchNav("", onTap = onNav)
        }
        naming?.let { n -> NameDialog(n.title, n.given, onCancel = { naming = null }) { name -> named(n, name) } }
        deleting?.let { b -> ConfirmDialog(Bookmarks.deleteAsk(b.name)) { yes -> deleting = null; if (yes) write(null) { it.deleteBookmark(b.id) } } }
    }
}

/**
 * A bookmark (the page's .bm-row): its 2 × 2 (56, as last seen at once, then asked again), its name (600, two lines at
 * most) and its line, dim; Rename and Delete as small pills at the end; a line under it. [open] carries the row's key
 * and its tap, [rename] and [delete] theirs.
 */
@Composable
private fun BookmarkRow(b: Bookmark, client: () -> ServerClient?, open: Modifier, rename: Modifier, delete: Modifier) {
    val path = remember(b.view) { Bookmarks.coversPath(b.view) }
    var covers by remember(path) { mutableStateOf(BookmarksScreenKept.covers[path].orEmpty()) }
    LaunchedEffect(path) {
        val c = client() ?: return@LaunchedEffect
        val got = withContext(Dispatchers.IO) { runCatching { c.bookmarkCovers(b.view) }.getOrNull() } ?: return@LaunchedEffect
        BookmarksScreenKept.covers[path] = got
        if (got != covers) covers = got
    }
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    val pill = RoundedCornerShape(999.dp)
    Column(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
            Row(open.weight(1f).clip(RoundedCornerShape(10.dp)), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
                MarkCovers(covers, Modifier.parity("bookmarks.row-art"), client, size = 56.dp)
                Column(Modifier.weight(1f)) {
                    Text(b.name, Modifier.parity("bookmarks.row-name"), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600,
                        maxLines = 2, overflow = TextOverflow.Ellipsis)
                    Text(Bookmarks.summary(b.view), Modifier.parity("bookmarks.row-sub").padding(top = 2.dp), color = dim, fontSize = 13.sp, lineHeight = 17.sp, maxLines = 1,
                        overflow = TextOverflow.Ellipsis)
                }
            }
            Box(rename.clip(pill).border(1.dp, MaterialTheme.colorScheme.outline, pill).padding(horizontal = 12.dp, vertical = 6.dp)) {
                Text(Contract.label("bookmarks.rename"), color = dim, fontSize = 13.sp, lineHeight = 17.sp)
            }
            Box(delete.clip(pill).border(1.dp, MaterialTheme.colorScheme.outline, pill).padding(horizontal = 12.dp, vertical = 6.dp)) {
                Text(Contract.label("bookmarks.delete"), color = paletteColor(Palette.DANGER), fontSize = 13.sp, lineHeight = 17.sp)
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(paletteColor(Palette.PANEL_HAIRLINE)))
    }
}

/**
 * A bookmark's name asked for (the page asks with the browser's prompt): [title] over a field holding [given], all of it
 * chosen to type over; Cancel and Save side by side, Save in brass. In ConfirmDialog's box, the screen under a veil.
 */
@Composable
private fun NameDialog(title: String, given: String, onCancel: () -> Unit, onSave: (String) -> Unit) {
    var typed by remember { mutableStateOf(androidx.compose.ui.text.input.TextFieldValue(given, androidx.compose.ui.text.TextRange(0, given.length))) }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { focus.requestFocus() }
    Dialog(onDismissRequest = onCancel) {
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        SideEffect { window?.setDimAmount(0.55f) }
        val box = RoundedCornerShape(18.dp)
        Column(Modifier.width(340.dp).clip(box).background(MaterialTheme.colorScheme.surfaceVariant).border(1.dp, MaterialTheme.colorScheme.outline, box)
            .padding(start = 20.dp, top = 22.dp, end = 20.dp, bottom = 16.dp)) {
            Text(title, Modifier.parity("bookmarks.name-title").padding(bottom = 14.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = 16.sp, lineHeight = 22.sp,
                fontWeight = FontWeight.W600)
            Box(Modifier.fillMaxWidth().height(44.dp).clip(RoundedCornerShape(10.dp)).background(paletteColor(Palette.BG_ELEV_2))
                .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(10.dp)).padding(horizontal = 12.dp), contentAlignment = Alignment.CenterStart) {
                BasicTextField(typed, { typed = it }, Modifier.parity("bookmarks.name-input", Contract.label("bookmarks.name-input")).fillMaxWidth().focusRequester(focus), singleLine = true,
                    textStyle = TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp), cursorBrush = SolidColor(MaterialTheme.colorScheme.primary))
            }
            Row(Modifier.fillMaxWidth().padding(top = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                val button = RoundedCornerShape(12.dp)
                Box(Modifier.parity("bookmarks.name-cancel", Contract.label("bookmarks.name-cancel")).weight(1f).height(44.dp).clip(button).background(paletteColor(Palette.BG_ELEV_2))
                    .border(1.dp, MaterialTheme.colorScheme.outline, button).clickable(onClick = onCancel), contentAlignment = Alignment.Center) {
                    Text(Contract.label("bookmarks.name-cancel"), color = MaterialTheme.colorScheme.onSurface, fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.W600)
                }
                Box(Modifier.parity("bookmarks.name-save", Contract.label("bookmarks.name-save")).weight(1f).height(44.dp).clip(button).background(MaterialTheme.colorScheme.primary)
                    .clickable { onSave(typed.text) }, contentAlignment = Alignment.Center) {
                    Text(Contract.label("bookmarks.name-save"), color = MaterialTheme.colorScheme.onPrimary, fontSize = 15.sp, lineHeight = 21.sp, fontWeight = FontWeight.W600)
                }
            }
        }
    }
}
