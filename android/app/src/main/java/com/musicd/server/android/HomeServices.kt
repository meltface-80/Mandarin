package com.musicd.server.android

import androidx.compose.runtime.mutableStateMapOf
import com.musicd.server.client.HomeSection
import com.musicd.server.client.HomeServices
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ServiceAlbum
import com.musicd.server.client.ServicePage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap

/*
 * Home's Qobuz and Tidal sections (item 568; Mallard's HomeScreen app rows, its items 270 to 274; the page's
 * home-services.js): a section held in its browser and added (HomeAddPop.kt) is a row of Home's layout, an icon under the
 * pill's name (item 657, HomeIcons.kt): the first four of the browser's own list 2 × 2, read again past ten minutes; tapped,
 * the album grid of all of them (ServiceWall.kt). The screens contract's `home`.
 */

/** Each section's albums as last read; kept while the app runs. */
internal object SectionsKept {
    val albums = mutableStateMapOf<String, List<ServiceAlbum>>()
    private val at = ConcurrentHashMap<String, Long>()

    /** Everything kept forgotten (the app gone offline, or back). */
    fun reset() { albums.clear(); at.clear() }

    /** The [sections] on Home read where stale; a passing failure keeps what is drawn, and asks again on the next visit. */
    suspend fun load(client: ServerClient, sections: List<HomeSection>) {
        for (s in sections) {
            val id = HomeServices.id(s)
            if (System.currentTimeMillis() - (at[id] ?: 0L) < HomeServices.FRESH_MS) continue
            at[id] = System.currentTimeMillis()
            val got = withContext(Dispatchers.IO) { runCatching { ServicePage.parse(s.service, client.getJson(HomeServices.path(s))).albums } }
            got.onSuccess { list ->
                val row = HomeServices.carousel(list)
                if (row != albums[id]) albums[id] = row
            }.onFailure { at.remove(id) }
        }
    }
}
