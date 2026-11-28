package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

/*
 * Smart Picks' Why these picks and Tune (item 550), typed: what /api/smart-picks/why and /api/smart-picks/tune answer,
 * and the words the page's sheets say of them (app/smart-picks-why.js, smart-picks-tune.js), so the app's sheets
 * (PicksWhySheet.kt, PicksTuneSheet.kt) say the same.
 */

private fun <T> JSONArray?.all(parse: (Any?) -> T?): List<T> = if (this == null) emptyList() else (0 until length()).mapNotNull { parse(opt(it)) }
private fun JSONObject?.strings(): Map<String, String> = if (this == null) emptyMap() else keys().asSequence().associateWith { optString(it, "") }

/** A number as the page writes it (JavaScript's): 90, 1.2, 0.1. */
internal fun jsNum(d: Double): String = d.toString()   // TEMPORARY: broken on purpose to see PicksTuneTest fail in CI

/** [v] and [one] or [many] after it: "1 seed", "3 seeds". */
private fun count(v: Int, one: String, many: String) = "$v " + if (v == 1) one else many

/** One of the artists a build started from: what it scored on, as Why lists it. */
data class WhySeed(val name: String, val genre: String, val decade: String, val via: String, val score: Double, val albumPlays: Int, val recentPlays: Int,
                   val tracks: Int, val hub: Boolean, val albums: List<String>, val used: Boolean) {
    /** Its first line: the name, its decade, its score (none for one owned). */
    val head: String get() = name + (if (decade.isNotEmpty() && decade != "unknown") " · $decade" else "") + (if (via == "owned") "" else " · score " + jsNum(score))
    /** What it scored on, in words. */
    val parts: String get() {
        val p = mutableListOf<String>()
        when (via) {
            "owned" -> p += "among the artists you own most of (not enough listening yet)"
            "more" -> p += "you asked for more from this artist (Tune)"
            else -> {
                if (albumPlays > 0) p += count(albumPlays, "whole-album play", "whole-album plays") + " ($recentPlays in the last 90 days)"
                if (tracks > 0) p += count(tracks, "day", "days") + " of its tracks played on their own"
                if (hub) p += "reduced: widely played"
            }
        }
        if (!used) p += "not found on MusicBrainz, so not used"
        return p.joinToString("; ")
    }
    /** The heading it is listed under. */
    val group: String get() = when (via) { "owned" -> "Not enough listening yet"; "more" -> "More from (Tune)"; else -> genre.ifEmpty { "Other" } }

    companion object {
        fun parse(j: JSONObject) = WhySeed(j.optString("name", ""), j.optString("genre", ""), j.optString("decade", ""), j.optString("via", ""), j.optDouble("score", 0.0),
            j.optInt("albumPlays", 0), j.optInt("recentPlays", 0), j.optInt("tracks", 0), j.optBoolean("hub", false),
            j.optJSONArray("albums").all { (it as? JSONObject)?.optString("title", "")?.ifEmpty { null } }, j.optBoolean("used", true))
    }
}

/** The last build's Why these picks (GET /api/smart-picks/why); null before the first build. */
data class PicksWhy(val at: Long, val seeds: List<WhySeed>, val left: List<Pair<String, Double>>, val picks: Map<String, List<String>>, val tuned: List<String>,
                    val halfLifeDays: Double?, val track: Double, val hub: Double, val minShare: Double) {
    /** Its first words, [built] the time it was made as the phone writes it. */
    fun intro(built: String) = "Built $built. Smart Picks starts from these artists of yours, shared out by genre as you listen, and looks for artists near them on ListenBrainz."
    /** What Tune changed, said; null where it is As I listen. */
    val tunedWords: String? get() = if (tuned.isEmpty()) null else "Tuned: " + tuned.joinToString("; ") + "."
    /** The seeds under their headings, in the order they come. */
    val groups: List<Pair<String, List<WhySeed>>> get() = seeds.groupBy { it.group }.map { (g, l) -> g to l }
    fun groupHead(g: String, n: Int) = "$g · " + count(n, "seed", "seeds")
    val leftWords: String? get() = if (left.isEmpty()) null else "Next in line, not chosen today: " + left.joinToString(", ") { it.first + " (" + jsNum(it.second) + ")" }
    /** How a score is made, with the build's numbers. */
    val numbers: String get() = (if (halfLifeDays == null) "Every whole album played counts 1, however long ago (Listening window: All time); "
        else "A whole album played counts 0.5, and up to 1 when recent (half-life ${jsNum(halfLifeDays)} days); ") +
        "an album's plays are square-rooted, so one record played often doesn't drown out the rest. A track played on its own counts ${jsNum(track)} of an album play, " +
        "once a day, weighed by age the same way, and all of an artist's together count no more than its albums' plays would. " +
        "A widely played artist counts ${Math.round(hub * 100)}% of its score. A genre with ${Math.round(minShare * 100)}% of your listening has a seed at least."
    /** The artists of yours [artist]'s pick came from (as the server names them, matched as the page matches). */
    fun seedsOf(artist: String): List<String> = picks.entries.firstOrNull { it.key.trim().equals(artist.trim(), ignoreCase = true) }?.value ?: emptyList()

    companion object {
        const val PATH = "/api/smart-picks/why"
        const val NONE = "Why these picks appears after the next daily build."
        fun parse(answer: JSONObject): PicksWhy? {
            val w = answer.optJSONObject("why") ?: return null
            val k = w.optJSONObject("numbers") ?: JSONObject()
            return PicksWhy(w.optLong("at", 0), w.optJSONArray("seeds").all { (it as? JSONObject)?.let(WhySeed::parse) },
                w.optJSONArray("left").all { (it as? JSONObject)?.let { x -> x.optString("name", "") to x.optDouble("score", 0.0) } },
                w.optJSONArray("picks").all { (it as? JSONObject)?.let { p -> p.optString("artist", "") to p.optJSONArray("seeds").all { s -> s as? String } } }.toMap(),
                w.optJSONArray("tuned").all { it as? String },
                if (k.isNull("halfLifeDays") || !k.has("halfLifeDays")) null else k.optDouble("halfLifeDays"), k.optDouble("track", 0.1), k.optDouble("hub", 0.25), k.optDouble("minShare", 0.05))
        }
    }
}

/** A Tune: the Listening window and Adventure (0–4), each genre's and decade's level, the artists More from and Never start from. */
data class TuneDraft(val window: Int, val adventure: Int, val genres: Map<String, String>, val decades: Map<String, String>, val more: List<String>, val never: List<String>) {
    /** [group] ("genres" or "decades") with [key] at [level] ("as" takes it off). */
    fun level(group: String, key: String, level: String): TuneDraft {
        val m = (if (group == "genres") genres else decades).toMutableMap()
        if (level == "as") m.remove(key) else m[key] = level
        return if (group == "genres") copy(genres = m) else copy(decades = m)
    }
    fun levelOf(group: String, key: String): String = (if (group == "genres") genres else decades)[key] ?: "as"
    fun json(): JSONObject = JSONObject().put("window", window).put("adventure", adventure).put("genres", JSONObject(genres)).put("decades", JSONObject(decades))
        .put("more", JSONArray(more)).put("never", JSONArray(never))

    companion object {
        /** As I listen: 3 months, Far, nothing set (tune.js defaultTune). */
        val DEFAULT = TuneDraft(2, 4, emptyMap(), emptyMap(), emptyList(), emptyList())
        val LEVELS = listOf("never" to "Never", "less" to "Less", "as" to "As I listen", "more" to "More")
        fun parse(j: JSONObject?) = if (j == null) DEFAULT else TuneDraft(j.optInt("window", 2), j.optInt("adventure", 4), j.optJSONObject("genres").strings(),
            j.optJSONObject("decades").strings(), j.optJSONArray("more").all { it as? String }, j.optJSONArray("never").all { it as? String })
    }
}

/** Tune as the sheet reads it (GET /api/smart-picks/tune): the Tune kept, your genres and decades with their shares, the stops' words. */
data class TuneView(val tune: TuneDraft, val genres: List<Pair<String, Double>>, val decades: List<Pair<String, Double>>, val windows: List<String>,
                    val adventures: List<String>, val states: Map<String, String>, val note: String?) {
    /** [group]'s rows: those of your listening, then any set in [draft] no longer among them. */
    fun items(group: String, draft: TuneDraft): List<Pair<String, Double>> {
        val listed = if (group == "genres") genres else decades
        val set = (if (group == "genres") draft.genres else draft.decades).keys.filter { k -> listed.none { it.first == k } }
        return listed + set.map { it to 0.0 }
    }

    companion object {
        const val PATH = "/api/smart-picks/tune"
        const val INTRO = "Where Smart Picks starts from, and how far it goes. Left at 3 months, Far and “As I listen”, it works as it does untuned."
        const val RESET = "Back to “As I listen”. Save to keep it."
        private fun shares(a: JSONArray?) = a.all { (it as? JSONObject)?.let { x -> x.optString("name", "") to x.optDouble("share", 0.0) } }
        fun parse(j: JSONObject) = TuneView(TuneDraft.parse(j.optJSONObject("tune")), shares(j.optJSONArray("genres")), shares(j.optJSONArray("decades")),
            j.optJSONArray("windows").all { it as? String }, j.optJSONArray("adventures").all { it as? String },
            j.optJSONObject("states").strings(), if (j.has("note") && !j.isNull("note")) j.optString("note") else null)
        /** A genre's or decade's row: its name and its part of your listening. */
        fun itemWords(name: String, share: Double) = name + if (share > 0) " " + Math.round(share * 100) + "%" else ""
        /** A pick's own Tune's first words. */
        fun pickIntro(artist: String, seeds: List<String>) = "$artist was suggested because you play " + seeds.joinToString(" and ") + ". Each change rebuilds today's picks."
        const val PICK_NONE = "Where this pick came from is kept from the next build on. Rebuild today's picks, or use All Tune settings."
    }
}

/** The last build's Why. */
fun ServerClient.picksWhy(): PicksWhy? = PicksWhy.parse(getJson(PicksWhy.PATH))
/** Tune as kept; with [names] (a pick's starting artists), each one's state. */
fun ServerClient.picksTune(names: List<String> = emptyList()): TuneView =
    TuneView.parse(getJson(TuneView.PATH + if (names.isEmpty()) "" else "?names=" + java.net.URLEncoder.encode(JSONArray(names).toString(), "UTF-8").replace("+", "%20")))
/** [draft] kept, today's picks made again (shown, never added): the view after, with what the server said. */
fun ServerClient.saveTune(draft: TuneDraft): TuneView = TuneView.parse(post(TuneView.PATH, JSONObject().put("tune", draft.json())))
/** One artist moved ([as]: more, never or none), [names] said back with their states. */
fun ServerClient.tuneArtist(name: String, `as`: String, names: List<String>): TuneView =
    TuneView.parse(post(TuneView.PATH + "/artist", JSONObject().put("name", name).put("as", `as`).put("names", JSONArray(names))))
