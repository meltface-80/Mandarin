package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

/*
 * Audio Time Machine, typed (bug list items 610 and 611): Home's tiles beside Random Album as the server says them today
 * (/api/time-machine), the album a tile chooses and why (/api/time-machine/pick), and Settings → Audio Time Machine
 * (/api/settings/time-machine), as the page has them (time-machine.js, time-machine-settings.js). The rules are the
 * server's (TimeMachine.cs).
 */

/** A tile as Home shows it today: its [id], whether it is [on], how many albums it has to choose from, its own name ("Turning 40"). */
data class TmTile(val id: String, val on: Boolean, val count: Int, val label: String?) {
    /** Its name on Home: the server's, else its own. */
    val name: String get() = label?.takeIf { it.isNotEmpty() } ?: TimeMachineTiles.NAMES[id] ?: id

    /** The count in its corner: On This Day's, Turning's and A Year Ago's while they have albums to choose from. */
    val counted: Boolean get() = id in TimeMachineTiles.COUNTED && count > 0
}

/** The album a tile chose ([album], none with [said] why) and why it was chosen ([line]: "Released 11 December 1973"). */
data class TmPick(val album: AlbumSummary?, val line: String, val said: String) {
    companion object {
        fun parse(j: JSONObject): TmPick = TmPick(j.optJSONObject("album")?.let(AlbumSummary::parse), j.optString("line"),
            j.optString("said").ifEmpty { "Nothing to choose from" })
    }
}

object TimeMachineTiles {
    const val PATH = "/api/time-machine"

    /** The tiles' own names, in the server's first order (TimeMachine.TileIds). */
    val NAMES = linkedMapOf("otd" to "On This Day", "turning" to "Turning", "drift" to "Time Drift", "ago" to "A Year Ago", "spin" to "Spin a Year")
    val COUNTED = setOf("otd", "turning", "ago")
    /** The tiles whose tap plays on (item 621: the server's Library.RunTiles); On This Day's offers one album. */
    val PLAYS_ON = setOf("spin", "drift", "ago", "turning")
    const val PLAY_PATH = "/api/time-machine/play"

    /** What POST [PLAY_PATH] is sent: tile [id] played on in [zone]. */
    fun playBody(id: String, zone: String): JSONObject = JSONObject().put("tile", id).put("zone_or_output_id", zone)

    /** The tiles in the owner's order, those the app knows. */
    fun parse(j: JSONObject?): List<TmTile> {
        val a = j?.optJSONArray("tiles") ?: return emptyList()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.filter { it.optString("id") in NAMES }.map {
            TmTile(it.optString("id"), it.optBoolean("on", true), it.optInt("count", 0), it.optString("label").takeIf { s -> s.isNotEmpty() })
        }
    }

    /** The tiles Home shows: those switched on. */
    fun shown(tiles: List<TmTile>): List<TmTile> = tiles.filter { it.on }

    /** Where [id]'s album is asked for. */
    fun pickPath(id: String): String = "/api/time-machine/pick?tile=" + id
}

/** A preset box of Settings → Audio Time Machine's (item 614): its name, none when it shows its number. */
data class TmPreset(val name: String?)

/** Settings → Audio Time Machine as the server keeps it, with what the page says beside it. */
data class TmSettings(
    val tiles: List<Pair<String, Boolean>>, val from: Int?, val to: Int?, val leaveOut: List<String>, val services: Boolean, val widen: Boolean,
    val driftFrom: Int, val driftStep: String, val marks: List<Int>,
    /** The library's genres, most albums first, with how many each has. */
    val genres: List<Pair<String, Int>>,
    val daysKnown: Int, val daysTotal: Int,
    /** Where Time Drift's clock is: "March 1968". */
    val driftLine: String,
    /** The six presets (item 614), null where one holds nothing. */
    val presets: List<TmPreset?> = List(PRESETS) { null },
    /** The preset in use, 1–6: the one whose settings are these; none when they are no preset's. */
    val preset: Int? = null,
) {
    /** "3,412 of 3,980 albums know their release day". */
    val daysText: String get() = String.format(java.util.Locale.UK, "%,d of %,d albums know their release day", daysKnown, daysTotal)
    val driftNow: String get() = "Now at $driftLine"

    /** The genres' list (item 612): the library's, most albums first, then those left out the library hasn't. */
    val genreNames: List<String> get() = genres.map { it.first }.let { names -> names + leaveOut.filter { g -> names.none { it.equals(g, true) } } }

    /** The birthdays marked with [age] marked or not; none when it was the last (Turning needs one). */
    fun marksWith(age: Int): List<Int>? = if (age in marks) (marks - age).ifEmpty { null } else marks + age

    /** The tiles with [id] switched to [on]. */
    fun tilesWith(id: String, on: Boolean): List<Pair<String, Boolean>> = tiles.map { if (it.first == id) it.first to on else it }

    /** The tiles with [id] moved [step] places (−1 up, 1 down); as they were at either end. */
    fun tilesMoved(id: String, step: Int): List<Pair<String, Boolean>> {
        val at = tiles.indexOfFirst { it.first == id }
        val to = at + step
        if (at < 0 || to < 0 || to >= tiles.size) return tiles
        return tiles.toMutableList().also { val t = it.removeAt(at); it.add(to, t) }
    }

    companion object {
        const val NAME = "time-machine"
        val MARKS = listOf(5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75)
        val STEPS = listOf(Choice("1m", "1 month"), Choice("3m", "3 months"), Choice("1y", "1 year"))

        /** The years a list offers, newest first ([now] the year it is), with Any ("") first where [any]. */
        fun years(now: Int, any: Boolean): List<Choice> =
            (if (any) listOf(Choice("", "Any")) else emptyList()) + (now downTo 1900).map { Choice(it.toString(), it.toString()) }

        fun parse(j: JSONObject): TmSettings {
            val s = j.optJSONObject("settings") ?: JSONObject()
            val tiles = s.optJSONArray("tiles").objects().filter { it.optString("id") in TimeMachineTiles.NAMES }.map { it.optString("id") to it.optBoolean("on", true) }
            fun year(k: String): Int? = if (s.isNull(k) || !s.has(k)) null else s.optInt(k).takeIf { it > 0 }
            val days = j.optJSONObject("days")
            val boxes = j.optJSONArray("presets")
            val presets = (0 until PRESETS).map { i -> boxes?.optJSONObject(i)?.let { o -> TmPreset(if (o.isNull("name")) null else o.optString("name").ifEmpty { null }) } }
            return TmSettings(tiles, year("from"), year("to"), s.optJSONArray("leaveOut").texts(), s.optBoolean("services"), s.optBoolean("widen", true),
                s.optInt("driftFrom", 1965), s.optString("driftStep", "3m"), s.optJSONArray("marks").ints(),
                j.optJSONArray("genres").objects().map { it.optString("name") to it.optInt("albums") },
                days?.optInt("known") ?: 0, days?.optInt("total") ?: 0, j.optJSONObject("drift")?.optString("line").orEmpty(),
                presets, if (j.isNull("preset")) null else j.optInt("preset").takeIf { it in 1..PRESETS })
        }

        const val PRESETS = 6

        /** The setting a preset is saved and loaded by (POST /api/settings/time-machine/preset). */
        const val PRESET = "$NAME/preset"

        /** A preset box's words: its name, or its number ([i] from 0). */
        fun presetName(p: TmPreset?, i: Int): String = p?.name ?: (i + 1).toString()

        /** What is sent to load preset [slot] (1–6). */
        fun presetLoad(slot: Int): JSONObject = JSONObject().put("slot", slot)

        /** What is sent to keep the settings now in preset [slot] under [name] (blank: none, the box shows its number). */
        fun presetSave(slot: Int, name: String): JSONObject = JSONObject().put("slot", slot).put("save", true).put("name", name.trim())

        /** Whether [genre] is ticked, so let in, where [out] are the genres left out. */
        fun ticked(out: List<String>, genre: String): Boolean = out.none { it.equals(genre, true) }

        /** [out] with [genre] unticked (left out) or ticked again (let in). */
        fun tickedWith(out: List<String>, genre: String): List<String> =
            if (ticked(out, genre)) out + genre else out.filterNot { it.equals(genre, true) }

        /** The genres' dropdown's words for [out] of the genres [names]: All genres, All but 4, or None. */
        fun genresWords(names: List<String>, out: List<String>): String {
            val left = names.count { !ticked(out, it) }
            return if (left == 0) "All genres" else if (left >= names.size) "None" else "All but $left"
        }

        /** What is sent to change the tiles. */
        fun tilesBody(tiles: List<Pair<String, Boolean>>): JSONObject =
            JSONObject().put("tiles", JSONArray(tiles.map { JSONObject().put("id", it.first).put("on", it.second) }))

        /** What is sent to change one year ([key] "from" or "to"; none is Any). */
        fun yearBody(key: String, year: Int?): JSONObject = JSONObject().put(key, year ?: JSONObject.NULL)
    }
}

private fun JSONArray?.objects(): List<JSONObject> = if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it) }
private fun JSONArray?.texts(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }.filter { it.isNotEmpty() }
private fun JSONArray?.ints(): List<Int> = if (this == null) emptyList() else (0 until length()).map { optInt(it) }.filter { it > 0 }
