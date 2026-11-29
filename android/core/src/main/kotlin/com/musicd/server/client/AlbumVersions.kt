package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

/**
 * One version of an album as its page lists them (item 345, /api/album "versions"): the album, what tells it apart
 * ([label]: "2015 Remaster · 24/96", "Original · 16/44.1"), whether it is the main one (the one the lists show) and
 * whether it is the one open ([current]). Since item 349 a row of its own on the album's Versions tab: its edition alone
 * ([edition]: "2015 Remaster", "Original", "12 tracks"), its tracks, length and year. Since item 523 an album held in
 * several places (your files, Qobuz, Tidal) has them as its versions, each saying where it is from ([from]),
 * where they come from more than one.
 */
data class AlbumVersion(val album: AlbumSummary, val label: String, val main: Boolean, val current: Boolean,
                        val edition: String? = null, val tracks: Int? = null, val seconds: Int? = null, val releaseYear: Int? = null,
                        val from: String? = null) {
    /** Its words, as the page writes them: the label, " · Main" after the main one's. */
    val words: String get() = label.ifEmpty { album.title } + if (main) " · Main" else ""

    /** Its row's name: its edition, else the album's title. */
    val name: String get() = edition?.takeIf { it.isNotEmpty() } ?: album.title

    /** Its row's format: where it is from first (item 523), "24-bit / 96 kHz" from "24/96"; the quality as it is where it isn't bits over a rate; its MQA after it (item 418). */
    val format: String get() = listOf(from.orEmpty(), rate, album.mqa?.label.orEmpty()).filter { it.isNotEmpty() }.joinToString(" · ")

    private val rate: String get() {
        val q = album.quality ?: return ""
        val m = Regex("""^(\d+)/([\d.]+)$""").find(q) ?: return q
        return "${m.groupValues[1]}-bit / ${m.groupValues[2]} kHz"
    }

    /** Its row's facts: "12 tracks · 43:45 · 2015", each where known. */
    val facts: String get() = listOfNotNull(
        tracks?.let { if (it == 1) "1 track" else "$it tracks" },
        seconds?.takeIf { it > 0 }?.let { s -> if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60) },
        (releaseYear ?: album.year)?.toString(),
    ).joinToString(" · ")

    companion object {
        fun parse(j: JSONObject) = AlbumVersion(AlbumSummary.parse(j), j.optString("label", "").takeIf { !j.isNull("label") }.orEmpty(),
            j.optBoolean("main", false), j.optBoolean("current", false),
            edition = j.optString("edition", "").takeIf { !j.isNull("edition") && it.isNotEmpty() },
            tracks = j.optInt("tracks", 0).takeIf { j.has("tracks") && !j.isNull("tracks") && it > 0 },
            seconds = j.optInt("seconds", 0).takeIf { j.has("seconds") && !j.isNull("seconds") && it > 0 },
            releaseYear = j.optInt("release_year", 0).takeIf { j.has("release_year") && !j.isNull("release_year") && it > 0 },
            from = j.optString("from", "").takeIf { !j.isNull("from") && it.isNotEmpty() })

        /** An album page's versions ([a]: its "versions"), each saying where it is from only where they come from more than one place. */
        fun list(a: JSONArray?): List<AlbumVersion> {
            val all = (0 until (a?.length() ?: 0)).mapNotNull { a?.optJSONObject(it) }.map(::parse)
            return if (all.mapNotNull { it.from }.distinct().size > 1) all else all.map { it.copy(from = null) }
        }

        /** The tile's line under the artist ("2 versions"); null for an album of one. */
        fun mark(a: AlbumSummary): String? = a.versions?.takeIf { it > 1 }?.let { "$it versions" }

        /** The head over an album page's versions ("2 versions"). */
        fun head(n: Int): String = "$n versions"

        /** Under it: what the list is for. */
        const val HEAD_NOTE = "The library shows the main one"

        /** The Credits tab where none are known (item 349). */
        const val NO_CREDITS = "No credits known for this album yet"

        /** A version's own tags: the main one, the one open. */
        const val MAIN_TAG = "Main"
        const val VIEWING_TAG = "Viewing"

        /** Make main's words, as the page says them: to do, under way, done, and when it couldn't be saved. */
        const val MAKE_MAIN = "Make this the main version"
        const val SAVING = "Saving…"
        const val IS_MAIN = "The main version"
        const val FAILED = "Couldn't save that — try again"
    }
}

/**
 * The album on Qobuz or Tidal that the library hasn't (item 555, GET /api/album/versions/catalogue): its row under the
 * library's versions, ⊕ adding it to that service's favourites (⊖ where it is one already, the library not showing it).
 */
data class CatalogueVersion(val service: String, val from: String, val id: String, val title: String, val version: String, val year: String,
                            val tracks: Int?, val seconds: Int?, val quality: String?, val image: String?, val favourite: Boolean) {
    private val asVersion get() = AlbumVersion(AlbumSummary(0, title, "", null, quality, null, null, null), "", false, false,
        tracks = tracks, seconds = seconds, releaseYear = year.toIntOrNull(), from = from)
    /** Its row's name: its version's words, else its title. */
    val name: String get() = version.ifEmpty { title }
    /** Where it is from and its rate: "Qobuz · 24-bit / 96 kHz". */
    val format: String get() = asVersion.format
    /** "12 tracks · 43:45 · 2005", each where known. */
    val facts: String get() = asVersion.facts

    companion object {
        fun parse(j: JSONObject) = CatalogueVersion(j.optString("service", ""), j.optString("from", ""), j.optString("id", ""), j.optString("title", ""),
            j.optString("version", "").takeIf { !j.isNull("version") }.orEmpty(), j.optString("year", "").takeIf { !j.isNull("year") }.orEmpty(),
            j.optInt("tracks", 0).takeIf { it > 0 }, j.optInt("seconds", 0).takeIf { it > 0 },
            j.optString("quality", "").takeIf { !j.isNull("quality") && it.isNotEmpty() }, j.optString("image", "").takeIf { !j.isNull("image") && it.isNotEmpty() },
            j.optBoolean("favourite", false))
        fun list(j: JSONObject): List<CatalogueVersion> = j.optJSONArray("versions").let { a -> (0 until (a?.length() ?: 0)).mapNotNull { a?.optJSONObject(it) }.map(::parse) }

        /** ⊕'s and ⊖'s words ([from]: "Qobuz"), aloud; and what is said once done. */
        fun addWords(from: String) = "Add to $from favourites"
        fun removeWords(from: String) = "Remove from $from favourites"
        fun added(from: String) = "Added to your $from favourites"
        fun removed(from: String) = "Taken off your $from favourites"
        /** Where a library version is from, as its row says it. */
        fun sourceName(source: String?): String = when (source) { null, "", "local" -> "Your files"; "qobuz" -> "Qobuz"; "tidal" -> "Tidal"; else -> source }
    }
}

/** The album's versions on Qobuz and Tidal the library hasn't ([offset]: the album shown). */
fun ServerClient.catalogueVersions(offset: Long): List<CatalogueVersion> = CatalogueVersion.list(getJson("/api/album/versions/catalogue?offset=$offset"))
