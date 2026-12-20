package com.musicd.server.android

import android.net.Uri
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.NowAlbum
import com.musicd.server.client.ServerClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/*
 * What the screens once handed to the page (public/app/native-handoff.js), the app's own since bug list item 111.
 */

/**
 * [what] handed on by a screen, [arg] its detail: the row's buttons ("nav"), the Library's view, the room chosen or
 * grouped, the share card's service, the update offer's Update or Later. What only told the page to catch up
 * ("library-changed", "reload", "page-pref") has nothing left to tell: each screen reads its own afresh.
 */
/** A hand-off's argument as logged: as it is, AppLog taking out what is the owner's alone (LogRedact, item 235). */
internal fun logArg(arg: String?): String = arg ?: ""

internal fun handOn(what: String, arg: String?) {
    AppLog.line("HAND", "$what ${logArg(arg)} (the app's own)")
    when (what) {
        "nav" -> NativeShell.nav?.let { navTap(it, arg.orEmpty()) }
        "library-view" -> NativeShell.keepLibraryView(arg.orEmpty())
        "zone", "group-settled" -> NativeShell.keepZone(arg)
        "update" -> UpdateNow.tap(arg == "now")
    }
}

/**
 * The album of what is playing in [zone] (Now playing's album tapped), as the page finds it (core NowAlbum): by the
 * playing track's own id, else [album] searched for in the library and matched by [artist]. Its offset, or null.
 */
/**
 * The genres of the album playing in [zone], as its page shows them (item 680): Now playing's share card's where the
 * server names none, a Qobuz or Tidal album's. None found: none.
 */
internal suspend fun nowAlbumGenres(client: () -> ServerClient?, zone: String, album: String, artist: String): List<String> {
    val offset = findNowAlbum(client, zone, album, artist) ?: return emptyList()
    val c = client() ?: return emptyList()
    return withContext(Dispatchers.IO) { runCatching { LibraryClient(c).album(offset).genres }.getOrNull().orEmpty() }
}

internal suspend fun findNowAlbum(client: () -> ServerClient?, zone: String, album: String, artist: String): Long? {
    val c = client() ?: return null
    return withContext(Dispatchers.IO) {
        runCatching { NowAlbum.playing(c.getJson("/api/album/now-playing?zone=" + Uri.encode(zone))) }.getOrNull()
            ?: album.takeIf { it.isNotEmpty() }?.let { a -> runCatching { NowAlbum.match(c.getJson(NowAlbum.searchPath(a)), a, artist) }.getOrNull() }
    }
}
