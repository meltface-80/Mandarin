package com.musicd.server.client

import org.json.JSONObject

/*
 * A Qobuz or Tidal section on Home (item 568, owner: "Qobuz section - add to home screen (same for Tidal). Long press on
 * one of the section pills shows a popup asking to add to home screen as a carousel like all others, just like I added
 * to Mallard"; Mallard's HomeApps, its items 270 to 274). Holding a section pill in a service's browser offers Add to Home
 * (POST /api/home/services/add); the row ("svc:<service>:<tab>", its title the pill's name) goes to the top of the owner's
 * rows, kept by the server for every device. On Home its albums are a carousel (the first forty of the browser's own
 * list), a tile opening its album's page; its title opens the browser on the section. Settings → Home Screen lists it by
 * its name and service, moved and switched as the rest; switched off, the server forgets it. The page's home-services.js
 * is the same, word for word.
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

    /** A section's name in Settings → Home Screen: its title and its service, so two New Releases are told apart. */
    fun listed(title: String, service: String): String = title + " · " + ServiceBrowse.name(service)

    /** What Add to Home sends for the pill of [tab] in [service]'s browser. */
    fun addBody(service: String, tab: ServiceTab): JSONObject = JSONObject().put("service", service).put("tab", tab.id).put("title", tab.label.trim())

    /** The section's tab, as its browser asks for it. */
    fun tab(s: HomeSection): ServiceTab = ServiceTab(s.tab, s.title, if (s.tab == "new-releases") "new-releases" else "featured")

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
