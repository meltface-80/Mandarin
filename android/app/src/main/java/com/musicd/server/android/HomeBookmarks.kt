package com.musicd.server.android

import androidx.compose.runtime.mutableStateListOf
import com.musicd.server.client.Bookmark
import com.musicd.server.client.Bookmarks
import com.musicd.server.client.ServerClient
import com.musicd.server.client.bookmarkCovers
import com.musicd.server.client.bookmarks
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap

/*
 * The Library's bookmarks as Home keeps them (item 567; Mallard's HomeRows, bug-list items 183, 203): each bookmark with
 * the first four albums its view shows, a 2 × 2 of them (MarkCovers, HomeIcons.kt) on the Bookmarks screen, and the first of each on
 * Home's Bookmarks icon (item 657, HomeIcons.kt), which opens the Bookmarks screen. The screens contract's `home`.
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
