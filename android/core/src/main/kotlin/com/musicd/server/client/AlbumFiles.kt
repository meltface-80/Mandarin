package com.musicd.server.client

import org.json.JSONObject

/**
 * One of an album's Extra files (item 662, /api/album/files): a picture ([kind] "image") or a booklet ("pdf", its
 * [pages] drawn by the server), named by its file's name without the extension, in [folder] below the album's ("" for
 * the album's own). [show] is how a picture is best shown: "file", the picture as it is, or "jpeg", the server's JPEG.
 */
data class AlbumFile(val id: String, val kind: String, val name: String, val folder: String, val bytes: Long, val show: String, val pages: Int) {
    val booklet: Boolean get() = kind == "pdf"

    /** A booklet as the book button and the booklet's screen have it (the same id). */
    fun asBooklet(): Booklet = Booklet(id, name, pages)

    companion object {
        fun parse(j: JSONObject) = AlbumFile(j.optString("id", ""), j.optString("kind", "image"), j.optString("name", ""), j.optString("folder", ""),
            j.optLong("bytes", 0), j.optString("show", "file"), j.optInt("pages", 0))

        /** The listing, without anything nameless or of a kind this app doesn't know. */
        fun list(j: JSONObject): List<AlbumFile> {
            val a = j.optJSONArray("items") ?: return emptyList()
            return (0 until a.length()).mapNotNull { a.optJSONObject(it)?.let(::parse) }.filter { it.id.isNotEmpty() && (it.kind == "image" || it.kind == "pdf") }
        }
    }
}

/** How Extra is laid out and said (item 662, as Rouen's album-extra.md §4 and §5). */
object Extra {
    /** The grid's tiles across: three on a phone, four on a tablet (600dp and wider). */
    fun columns(widthDp: Int): Int = if (widthDp >= 600) 4 else 3

    /** The viewer's count at its foot: "3 of 12". */
    fun count(at: Int, of: Int): String = "${at + 1} of $of"

    /** What a slide says of a picture that can't be shown, neither as it is nor as the server's JPEG. */
    const val CANT_SHOW = "This picture can't be shown here"

    /** The URL paths of a file: its tile, its view and the file itself, in the order a picture is tried. */
    fun thumbPath(offset: Long, id: String) = "/api/album/file/thumb?offset=$offset&id=$id"
    fun viewPath(offset: Long, id: String) = "/api/album/file/view?offset=$offset&id=$id"
    fun viewPaths(offset: Long, f: AlbumFile): List<String> {
        val view = viewPath(offset, f.id)
        val file = "/api/album/file?offset=$offset&id=${f.id}"
        // The server's JPEG first: a phone isn't sent a 60 MB scan where a picture its own size will do.
        return listOf(view, file)
    }
}
