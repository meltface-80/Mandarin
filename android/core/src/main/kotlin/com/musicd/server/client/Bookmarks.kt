package com.musicd.server.client

import org.json.JSONObject

/*
 * The Library's BOOKMARKS (item 567; Mallard's core Bookmarks.kt and Marks.kt): a bookmark saves the Library's view (its
 * Focus and its Sort) under a name and opens it again in one tap. The server keeps them for every device (/api/bookmarks;
 * BookmarkRoutes.cs); the page's public/app/bookmarks.js says each the same way, word for word.
 */

/** A bookmark: its [name] and the Library [view] it opens. */
data class Bookmark(val id: String, val name: String, val view: LibraryView)

object Bookmarks {
    const val TITLE = "Bookmarks"
    const val ADD = "Bookmark this view"
    const val EMPTY = "No bookmarks yet. Set the Library's Focus and Sort, then bookmark it here to come back to it in one tap."
    const val NAME_TITLE = "Name this bookmark"
    const val RENAME_TITLE = "Rename this bookmark"
    /** How many covers a bookmark's 2 × 2 shows. */
    const val COVERS = 4

    /** The server's list, in the order they were made; one with no name passed over. */
    fun parse(j: JSONObject): List<Bookmark> {
        val a = j.optJSONArray("bookmarks") ?: return emptyList()
        return (0 until a.length()).mapNotNull { i ->
            val b = a.optJSONObject(i) ?: return@mapNotNull null
            val name = b.optString("name").trim().takeIf { it.isNotEmpty() } ?: return@mapNotNull null
            Bookmark(b.optString("id"), name, LibraryView.ofJson(b.optJSONObject("view") ?: JSONObject()))
        }
    }

    /** What a view says in a line (the page's bookmarkSummary): its sort and way, and how many Focus choices it holds ("Release date ↓ · 3 in Focus"). */
    fun summary(v: LibraryView): String {
        val o = v.sortOption
        val n = v.focusCount
        return o.label + (if (!o.hasDir) "" else if (v.dir == "desc") " ↓" else " ↑") + if (n > 0) " · $n in Focus" else ""
    }

    /** A Home tile's name (the page's bookmarkTileName): the name and its way, ↑ or ↓; none for a random one, nor when the name says it already. */
    fun tile(b: Bookmark): String {
        val name = b.name.trim()
        return if (b.view.sort == "random" || name.contains('↑') || name.contains('↓')) name else name + if (b.view.dir == "desc") " ↓" else " ↑"
    }

    /** "Bookmarked “Jazz by date”", once kept. */
    fun kept(name: String): String = "Bookmarked “$name”"

    /** What Delete asks first. */
    fun deleteAsk(name: String): String = "Delete the bookmark “$name”? The albums stay where they are."

    /** What's said where the list can't be read. */
    fun failed(why: String): String = "Couldn't read your bookmarks: $why"

    /** What Save sends: [id] renames that one in its place; a name the list has already is saved over. Never the name filter. */
    fun body(name: String, view: LibraryView, id: String? = null): JSONObject =
        JSONObject().put("name", name).put("view", view.copy(prefix = "").json()).apply { if (id != null) put("id", id) }

    /** What a bookmark's 2 × 2 asks: the first albums of its [view], from the Library wall itself (what a tap opens). */
    fun coversPath(view: LibraryView): String = "/api/library/albums?offset=0&count=$COVERS&" + view.copy(prefix = "").query()

    /** The covers of a page: the first four albums that have one. */
    fun coversOf(page: AlbumPage): List<String> = page.albums.mapNotNull { it.imageKey?.takeIf(String::isNotEmpty) }.take(COVERS)
}

fun ServerClient.bookmarks(): List<Bookmark> = Bookmarks.parse(getJson("/api/bookmarks"))
fun ServerClient.saveBookmark(body: JSONObject): JSONObject = post("/api/bookmarks", body)
fun ServerClient.deleteBookmark(id: String): JSONObject = post("/api/bookmarks/delete", JSONObject().put("id", id))
fun ServerClient.bookmarkCovers(view: LibraryView): List<String> = Bookmarks.coversOf(AlbumPage.parse(getJson(Bookmarks.coversPath(view))))
