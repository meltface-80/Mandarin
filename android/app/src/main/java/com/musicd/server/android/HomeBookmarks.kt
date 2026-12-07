package com.musicd.server.android

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Bookmark
import com.musicd.server.client.Bookmarks
import com.musicd.server.client.Contract
import com.musicd.server.client.LibraryView
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.WallPrefs
import com.musicd.server.client.bookmarkCovers
import com.musicd.server.client.bookmarks
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap

/*
 * Home's Bookmarks row (item 567; Mallard's HomeRows, bug-list items 183, 203; the page's home-bookmarks.js): each of the
 * Library's bookmarks as a tile, a 2 × 2 of the first four albums its view shows in the tile's sleeve (one alone fills
 * it), its name and its way under it (core Bookmarks.tile). A tap opens the Library as the bookmark saved it; the title
 * opens the Bookmarks screen. Hidden while there are none; the first of the owner's rows. The screens contract's `home`.
 */

/** A bookmark as Home's row draws it: the bookmark, and the first four covers its view shows. */
internal class BookmarkTile(val bookmark: Bookmark, val covers: List<String>)

/** The bookmarks as last read, kept while the app runs; each view's covers kept five minutes, as the page's. */
internal object BookmarksKept {
    val tiles = mutableStateListOf<BookmarkTile>()
    private val covers = ConcurrentHashMap<String, List<String>>()
    @Volatile private var coversAt = 0L

    /** Everything kept forgotten (the app gone offline, or back). */
    fun reset() { tiles.clear(); covers.clear(); coversAt = 0 }

    /** The bookmarks read again, with their covers; the row as it was where the server doesn't answer. */
    suspend fun load(client: ServerClient) {
        val now = System.currentTimeMillis()
        if (now - coversAt > 5 * 60 * 1000L) { covers.clear(); coversAt = now }
        val got = withContext(Dispatchers.IO) {
            runCatching {
                client.bookmarks().map { b ->
                    val path = Bookmarks.coversPath(b.view)
                    BookmarkTile(b, covers[path] ?: runCatching { client.bookmarkCovers(b.view) }.getOrDefault(emptyList()).also { covers[path] = it })
                }
            }.getOrNull()
        } ?: return
        if (got.map { it.bookmark to it.covers } != tiles.map { it.bookmark to it.covers }) { tiles.clear(); tiles.addAll(got) }
    }
}

/**
 * A view's first four covers, 2 × 2 (the page's .marks-art; one alone fills it, none leaves the ground), [size] square
 * (none: the width it is given), [gap] between them.
 */
@Composable
internal fun MarkCovers(keys: List<String>, modifier: Modifier, client: () -> ServerClient?, size: Dp? = null, gap: Dp = 1.dp) {
    val box = (if (size != null) modifier.width(size) else modifier.fillMaxWidth()).aspectRatio(1f).clip(RoundedCornerShape(6.dp)).background(paletteColor(Palette.BG_ELEV_2))
    val n = if (keys.size == 1) 1 else 2
    Column(box, verticalArrangement = Arrangement.spacedBy(gap)) {
        for (r in 0 until n) Row(Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(gap)) {
            for (c in 0 until n) Box(Modifier.weight(1f).fillMaxSize()) {
                keys.getOrNull(r * 2 + c)?.let { k ->
                    key(k) { rememberCover(k, 240, client)?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) } }
                }
            }
        }
    }
}

/** Home's row: its heading (the Bookmarks screen), then each bookmark's tile; a tile tapped opens the Library on its view. */
@Composable
internal fun BookmarksRow(prefs: WallPrefs, client: () -> ServerClient?, onTitle: () -> Unit, onOpen: (LibraryView) -> Unit) {
    Column {
        SectionTitle(Modifier.parity("home.bookmarks-title", Contract.label("home.bookmarks-title")).clickable(onClick = onTitle), Bookmarks.TITLE, true)
        Carousel(BookmarksKept.tiles, key = { it.bookmark.id }) { _, t ->
            Column(Modifier.parity("home.bookmark", Contract.label("home.bookmark", 0, t.bookmark.name)).width((144 * prefs.tile).dp).clickable { onOpen(t.bookmark.view) }) {
                MarkCovers(t.covers, Modifier.parity("home.bookmark-art"), client, gap = 2.dp)
                Text(Bookmarks.tile(t.bookmark), Modifier.parity("home.bookmark-name").padding(top = 8.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = 13.sp, lineHeight = 17.sp,
                    fontWeight = FontWeight.W600, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        }
        Spacer(Modifier.height(20.dp))
    }
}
