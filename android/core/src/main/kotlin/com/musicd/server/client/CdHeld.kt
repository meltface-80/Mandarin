package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

private fun <T> JSONArray?.each(parse: (JSONObject) -> T): List<T> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it)?.let(parse) }

private fun JSONObject.text(key: String): String = if (isNull(key)) "" else optString(key)

/** A CD drive in the box (GET /api/cd): what it is, and what it is doing ("" when it is waiting for a CD). */
data class CdDrive(val device: String, val model: String, val doing: String)

/** A release of a held CD, found by its disc ID or searched for: what tells pressings apart, and the disc's tracks where known. */
data class HeldRelease(val mbid: String, val title: String, val artist: String, val date: String, val country: String, val label: String,
                       val catalog: String, val barcode: String, val format: String, val tracks: List<String>) {
    /** Its artist and title. */
    val name: String get() = listOf(artist, title).filter { it.isNotEmpty() }.joinToString(" — ")

    /** What tells it from the album's other releases: date, country, label, catalogue number, format, barcode. */
    val line: String get() = listOf(date, country, label, catalog, format, barcode).filter { it.isNotEmpty() }.joinToString(" · ")
}

/** A CD ripped and checked but held until chosen (CD-5): why, its CD-Text, the releases found, its tracks' CD-Text titles. */
data class HeldCd(val id: String, val why: String, val tracks: Int, val title: String, val performer: String, val found: List<HeldRelease>, val titles: List<String>) {
    /** What the disc calls itself, or that it doesn't say, with its number of tracks. */
    val name: String get() = (if (title.isEmpty() && performer.isEmpty()) "A CD with no names on it" else listOf(performer, title).filter { it.isNotEmpty() }.joinToString(" — ")) +
        " · $tracks track" + (if (tracks == 1) "" else "s")
}

/** The box's CD drives and the CDs held. */
data class CdState(val drives: List<CdDrive>, val held: List<HeldCd>)

/** Settings → Music folders' CD drive line and Held CDs, and the Held CDs screen (CD-5 of todo.md). */
object CdHeld {
    const val PATH = "/api/cd"
    const val SEARCH = "/api/cd/held/search"
    const val FILE = "/api/cd/held/file"
    const val DELETE = "/api/cd/held/delete"

    fun parse(j: JSONObject): CdState = CdState(j.optJSONArray("drives").each { CdDrive(it.text("device"), it.text("model"), it.text("doing")) }, held(j))

    /** The held CDs in an answer (GET /api/cd, or after filing or deleting one). */
    fun held(j: JSONObject): List<HeldCd> = j.optJSONArray("held").each { h ->
        val text = h.optJSONObject("cd_text") ?: JSONObject()
        HeldCd(h.text("id"), h.text("why"), h.optInt("tracks"), text.text("title"), text.text("performer"), releases(h.optJSONArray("found")),
            h.optJSONArray("files").each { it.text("title") })
    }

    /** The releases a search found (POST /api/cd/held/search). */
    fun found(j: JSONObject): List<HeldRelease> = releases(j.optJSONArray("found"))

    private fun releases(a: JSONArray?): List<HeldRelease> = a.each { r ->
        val tracks = r.optJSONArray("tracks")
        HeldRelease(r.text("mbid"), r.text("title"), r.text("artist"), r.text("date"), r.text("country"), r.text("label"), r.text("catalog"), r.text("barcode"),
            r.text("format"), if (tracks == null) emptyList() else (0 until tracks.length()).map { tracks.optString(it) })
    }

    /** The line under CD rips go to: what each drive is doing; none when the box has no drive. */
    fun doing(s: CdState): String = when {
        s.drives.isEmpty() -> "No CD drive is plugged in"
        else -> s.drives.joinToString("\n") { d -> (d.model.ifEmpty { "CD drive" }) + ": " + d.doing.ifEmpty { "waiting for a CD" } }
    }

    /** The row that opens the Held CDs screen. */
    fun heldRow(n: Int): String = "Held CDs ($n)"

    fun deleteQuestion(h: HeldCd): String = "Delete the rip of “${h.name}”?\n\nIts files are thrown away. Put the CD in again to rip it afresh."

    /** The body that files [id] as release [mbid], or by its CD-Text names ([mbid] null). */
    fun fileBody(id: String, mbid: String?): JSONObject = JSONObject().put("id", id).apply { if (mbid != null) put("mbid", mbid) else put("as_is", true) }

    fun searchBody(id: String, artist: String, album: String): JSONObject = JSONObject().put("id", id).put("artist", artist.trim()).put("album", album.trim())

    /** Said once a held CD is filed: where it went. */
    fun filed(folder: String): String = "Filed in $folder"

    /** A search can be made once the artist or the album is said. */
    fun canSearch(artist: String, album: String): Boolean = artist.isNotBlank() || album.isNotBlank()

    const val TITLE = "Held CDs"
    const val NONE = "No CDs are held. A CD MusicBrainz can’t name for sure is ripped, checked and held here for you to choose its album."
    const val FOUND = "Found by its disc ID"
    const val FILE_AS = "File as this"
    const val SEARCH_TITLE = "Search MusicBrainz"
    const val SEARCH_NOTE = "Only releases with a disc of this CD’s number of tracks are shown."
    const val NOTHING_FOUND = "Nothing found with that many tracks."
    const val AS_IS = "File with CD-Text names"
    const val DELETE_WORDS = "Delete the rip"
    const val DELETED = "The rip is deleted"
}
