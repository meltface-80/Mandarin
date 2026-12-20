package com.musicd.server.client

import org.json.JSONObject

/*
 * A Qobuz or Tidal section on Home (item 568; Mallard's HomeApps, its items 270 to 274: "When on the carousel it'll act
 * like any other album carousel and the title will be tappable and open to an album grid, same style as other album
 * grids. Same options available with long press and the overflow menu options. The title of the carousel will be the
 * same as the Qobuz tab selected"). Holding a section pill in a service's browser offers Add to Home
 * (POST /api/home/services/add); the row ("svc:<service>:<tab>", its title the pill's name) goes to the top of Home and
 * of Settings → Home Screen, kept by the server for every device. On Home its albums are a carousel of Home's own tiles
 * (the first forty of the browser's own list), a tile opening its album's page; its title opens the album grid of all
 * of them (ServiceWall.kt), where they are chosen and played, or all played or queued from its ⋯: the server makes them
 * the library's rows first (POST /api/home/services/open). Settings → Home Screen lists it by the pill's name, the
 * service before it only where two share one; switched off, the server forgets it. The page's home-services.js and
 * home-service-wall.js are the same, word for word.
 */

/** A section on Home: the [service] ("qobuz" or "tidal"), its browser's [tab] id, and the [title] its pill had. */
data class HomeSection(val service: String, val tab: String, val title: String)

object HomeServices {
    /** The start of a section's row id. */
    const val PREFIX = "svc:"
    /** A carousel's albums (Mallard's forty). */
    const val ROW = 40
    /** A carousel is read again past ten minutes, as Mallard's. */
    const val FRESH_MS = 10 * 60 * 1000L
    /** What the popover's one button says. */
    const val ADD = "Add to Home"
    /** What a section with no albums says. */
    const val EMPTY = "No albums found."

    /** A section's row id. */
    fun id(s: HomeSection): String = PREFIX + s.service + ":" + s.tab

    /** Whether row [id] is a section's. */
    fun isSection(id: String): Boolean = id.startsWith(PREFIX)

    /** A section's name on its Home icon and its wall: its service before its pill's name ("Qobuz Favourites", item 666), unless the name says it. */
    fun iconName(s: HomeSection): String {
        val service = ServiceBrowse.name(s.service)
        return if (s.title.startsWith(service, ignoreCase = true)) s.title else "$service ${s.title}"
    }

    /** The section row [r] is, whole (its service one of the two, its tab and title said), or none. */
    fun section(r: HomeRow): HomeSection? {
        if (!isSection(r.id)) return null
        val parts = r.id.removePrefix(PREFIX).split(":", limit = 2)
        val title = r.title?.trim().orEmpty()
        if (parts.size != 2 || parts[0] !in setOf("qobuz", "tidal") || parts[1].isEmpty() || title.isEmpty()) return null
        return HomeSection(parts[0], parts[1], title)
    }

    /** What Add to Home says once asked: added, or there already ([was]). */
    fun added(title: String, was: Boolean): String = if (was) "“$title” is on Home already" else "“$title” added to Home"

    /**
     * Each section's name in Settings → Home Screen, by its row's id: the pill's name; where two share one (Qobuz's and
     * Tidal's New Releases), each with its service before it, as Mallard's "ListenBrainz New Releases".
     */
    fun names(rows: List<HomeRow>): Map<String, String> {
        val secs = rows.mapNotNull { section(it) }
        fun same(t: String) = t.trim().lowercase()
        return secs.associate { s -> id(s) to (if (secs.any { o -> o != s && same(o.title) == same(s.title) }) ServiceBrowse.name(s.service) + " " + s.title else s.title) }
    }

    /** Where a section's album stands among Home's and the walls' tiles: a place of its own, under the library's ([i], its place in the list). */
    fun offsetOf(i: Int): Long = -(1_000_000L + i)

    /** The place in its list of the album at [offset] ([offsetOf]'s other way). */
    fun placeOf(offset: Long): Int = (-offset - 1_000_000L).toInt()

    /** A section's album as a tile of Home's or a wall's: its title (with its version), its artist, its cover the service's own address, the service's mark. */
    fun summary(a: ServiceAlbum, i: Int): AlbumSummary =
        AlbumSummary(offsetOf(i), if (a.version.isEmpty()) a.title else a.title + " " + a.version, a.artist, a.image, null, null, null, a.service)

    /** The library's albums for the [picks] of a section's [albums] (by their places), as the server [opened] them; one it couldn't left out. */
    fun resolved(picks: List<AlbumSummary>, albums: List<ServiceAlbum>, opened: Map<String, Long>): List<AlbumSummary> = picks.mapNotNull { p ->
        val a = albums.getOrNull(placeOf(p.offset)) ?: return@mapNotNull null
        opened[a.id]?.let { p.copy(offset = it) }
    }

    /** The ⋯ of a section's wall: Play all, Add all to queue, Select albums (a service's albums carry no Listen later or Merge). */
    val PAGE = listOf("play_now", "queue", "select")

    /** What Add to Home sends for the pill of [tab] in [service]'s browser. */
    fun addBody(service: String, tab: ServiceTab): JSONObject = JSONObject().put("service", service).put("tab", tab.id).put("title", tab.label.trim())

    /** The section's tab, as its browser asks for it. */
    fun tab(s: HomeSection): ServiceTab = ServiceTab(s.tab, s.title, ServiceBrowse.kindOf(s.tab))

    /** Where a section's albums are read: the browser's own list. */
    fun path(s: HomeSection): String = ServiceBrowse.tabPath(s.service, tab(s))

    /** A carousel's albums: the list's first [ROW]. */
    fun carousel(albums: List<ServiceAlbum>): List<ServiceAlbum> = albums.take(ROW)

    /** What a section says where its albums can't be read: signed out, the browser's words; else that it couldn't. */
    fun failure(service: String, message: String?): String =
        if (message?.contains("not connected", ignoreCase = true) == true || message?.contains("not signed in", ignoreCase = true) == true)
            ServiceBrowse.failure(service, "not connected") else "Couldn’t load."
}

/** The section [tab] of [service]'s browser added to Home: the server's answer ({ ok, id, added, rows }). */
fun ServerClient.addHomeSection(service: String, tab: ServiceTab): JSONObject = post("/api/home/services/add", HomeServices.addBody(service, tab))

/** [ids] of [service]'s albums made the library's rows (POST /api/home/services/open): each one's offset by its id; one the service couldn't give, left out. */
fun ServerClient.openSectionAlbums(service: String, ids: List<String>): Map<String, Long> {
    val j = post("/api/home/services/open", JSONObject().put("service", service).put("album_ids", org.json.JSONArray(ids)))
    if (!j.optBoolean("ok", false)) throw java.io.IOException(j.optString("error").ifEmpty { "Couldn’t open those albums" })
    val out = LinkedHashMap<String, Long>()
    val arr = j.optJSONArray("albums") ?: org.json.JSONArray()
    for (i in 0 until arr.length()) arr.optJSONObject(i)?.let { out[it.optString("album_id")] = it.getLong("offset") }
    return out
}
