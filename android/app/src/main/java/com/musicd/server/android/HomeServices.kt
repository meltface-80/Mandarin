package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.AlbumSummary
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
 * the others under the pill's name: the first forty albums of the browser's own list, read again past ten minutes; a tile
 * opens its album's page, the title the browser on that section. The screens contract's `home`.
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

/** A section's row: its heading (the browser on the section, [onTitle]), then its albums, each opening its page ([onOpen]). */
@Composable
internal fun ServiceRow(sec: HomeSection, prefs: WallPrefs, onTitle: () -> Unit, onOpen: (ServiceAlbum) -> Unit) {
    val id = HomeServices.id(sec)
    Column {
        SectionTitle(Modifier.parity("home.service-title", Contract.label("home.service-title", 0, sec.title)).clickable(onClick = onTitle), sec.title, true)
        val list = SectionsKept.albums[id].orEmpty()
        if (list.isEmpty()) SectionsKept.notes[id]?.let { RowNote(it) }
        else Carousel(list, key = { it.id }) { _, a -> ServiceHomeTile(a, prefs) { onOpen(a) } }
        Spacer(Modifier.height(20.dp))
    }
}

/** A service's album as one of Home's tiles (no favourite on it: its page has that): the cover with the service's mark, the title, the artist. */
@Composable
private fun ServiceHomeTile(a: ServiceAlbum, prefs: WallPrefs, onOpen: () -> Unit) {
    Column(Modifier.parity("home.album", Contract.label("home.album", if (a.artist.isEmpty()) 1 else 0, a.title, a.artist)).width((144 * prefs.tile).dp).clickable(onClick = onOpen)) {
        val summary = AlbumSummary(0, a.title, a.artist, a.image, null, null, null, a.service)
        TileArt(summary, rememberWebImage(a.image), false, Modifier.fillMaxWidth().aspectRatio(1f), today = null, dl = null)
        val title = (12 * prefs.text).sp; val titleLine = (15 * prefs.text).sp
        val artist = (10.5 * prefs.text).sp; val artistLine = (13.65 * prefs.text).sp
        Text(if (a.version.isEmpty()) a.title else a.title + " " + a.version, Modifier.parity("home.album-title").padding(top = 11.dp).lineBox(title, titleLine),
            color = MaterialTheme.colorScheme.onSurface, fontSize = title, lineHeight = titleLine, fontWeight = FontWeight.W600, maxLines = 2, overflow = TextOverflow.Ellipsis)
        if (a.artist.isNotEmpty()) Text(a.artist, Modifier.parity("home.album-artist").padding(top = 1.dp).lineBox(artist, artistLine), color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontSize = artist, lineHeight = artistLine, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
