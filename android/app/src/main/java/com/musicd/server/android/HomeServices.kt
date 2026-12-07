package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.musicd.server.client.Contract
import com.musicd.server.client.HomeSection
import com.musicd.server.client.HomeServices
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ServiceAlbum
import com.musicd.server.client.ServicePage
import com.musicd.server.client.WallPrefs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap

/*
 * Home's Qobuz and Tidal sections (item 568; Mallard's HomeScreen app rows, its items 270 to 274; the page's
 * home-services.js): a section held in its browser and added (HomeAddPop.kt) is a row of Home's layout, a carousel like
 * the others under the pill's name: the first forty albums of the browser's own list as Home's own tiles (the service's
 * mark on each), read again past ten minutes; a tile opens its album's page, the title the album grid of all of them
 * (ServiceWall.kt). The screens contract's `home`.
 */

/** Each section's albums as last read, or its one line where it has none; kept while the app runs. */
internal object SectionsKept {
    val albums = mutableStateMapOf<String, List<ServiceAlbum>>()
    val notes = mutableStateMapOf<String, String>()
    private val at = ConcurrentHashMap<String, Long>()

    /** Everything kept forgotten (the app gone offline, or back). */
    fun reset() { albums.clear(); notes.clear(); at.clear() }

    /** The [sections] on Home read where stale; a passing failure keeps what is drawn, and asks again on the next visit. */
    suspend fun load(client: ServerClient, sections: List<HomeSection>) {
        for (s in sections) {
            val id = HomeServices.id(s)
            if (System.currentTimeMillis() - (at[id] ?: 0L) < HomeServices.FRESH_MS) continue
            at[id] = System.currentTimeMillis()
            if (albums[id].isNullOrEmpty()) notes[id] = "Loading…"
            val got = withContext(Dispatchers.IO) { runCatching { ServicePage.parse(s.service, client.getJson(HomeServices.path(s))).albums } }
            got.onSuccess { list ->
                val row = HomeServices.carousel(list)
                if (row != albums[id]) albums[id] = row
                if (row.isEmpty()) notes[id] = HomeServices.EMPTY else notes.remove(id)
            }.onFailure { e ->
                at.remove(id)
                if (albums[id].isNullOrEmpty()) { albums.remove(id); notes[id] = HomeServices.failure(s.service, e.message) }
            }
        }
    }
}

/** A section's row: its heading (the album grid of all its albums, [onTitle]), then its albums as Home's tiles, each opening its page ([onOpen]). */
@Composable
internal fun ServiceRow(sec: HomeSection, prefs: WallPrefs, coverPx: Int, client: () -> ServerClient?, onTitle: () -> Unit, onOpen: (ServiceAlbum) -> Unit) {
    val id = HomeServices.id(sec)
    Column {
        SectionTitle(Modifier.parity("home.service-title", Contract.label("home.service-title", 0, sec.title)).clickable(onClick = onTitle), sec.title, true)
        val list = SectionsKept.albums[id].orEmpty()
        if (list.isEmpty()) SectionsKept.notes[id]?.let { RowNote(it) }
        else Carousel(list, key = { it.id }) { i, a ->
            Box(Modifier.width((144 * prefs.tile).dp)) { AlbumTile(HomeServices.summary(a, i), prefs, coverPx, client, fourLines = true) { onOpen(a) } }
        }
        Spacer(Modifier.height(20.dp))
    }
}
