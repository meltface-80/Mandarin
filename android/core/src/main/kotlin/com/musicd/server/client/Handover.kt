package com.musicd.server.client

import org.json.JSONObject

/*
 * The queue goes with the phone, home and away, as the owner sets it (bug list item 570, after Mallard's items 144, 166,
 * 219-221; the server's Playback/Handover.cs). Leaving home, the phone asks to TAKE the queue of the LAST ZONE THAT
 * PLAYED, playing or not: the server puts it on this phone's queue at the same track and place, with its repeat, NOT
 * PLAYING, and, only with Stop Transfer Zone Playing on, stops that zone and clears its queue. Coming home, it asks to
 * GIVE: a list taken or played on this trip goes to the Default Home Zone (else the last zone that played), at its
 * track, NOT playing, unless that zone is playing then (someone at home is listening: it is left to it, and the phone
 * says so, [stayed]); the phone stops, keeping its list and place. Each way can be switched off ([Prefs]); the server
 * keeps the switches, so the page and every phone share them.
 */
object Handover {
    const val TAKE = "/api/phone/take"
    const val GIVE = "/api/phone/give"
    /** The switches' address (GET; POST { out?, stopHome?, in?, homeRoom? }). */
    const val PREFS = "/api/settings/transfer"
    /** Away only counts as LEAVING home when the phone was on home Wi-Fi this recently (not the app opened already away). */
    const val LEFT_MS = 10 * 60_000L

    /**
     * Whether going away now is leaving home: the phone was seen on home Wi-Fi ([homeAt], 0 for never since the app
     * started) within [LEFT_MS]. Opened away, the phone never takes a zone's music: someone at home may be listening.
     */
    fun leaving(homeAt: Long, now: Long): Boolean = homeAt > 0 && now - homeAt in 0..LEFT_MS

    /** [TAKE]'s and [GIVE]'s body: [room] the zone this phone kept for home, the server's last resort; none, none named. */
    fun ask(room: String?): JSONObject = JSONObject().apply { room?.trim()?.takeIf { it.isNotEmpty() }?.let { put("room", it) } }

    /** Said when no zone took the list home, [why] the server's words ("Kitchen is playing"). */
    fun stayed(why: String): String = "${why.trim().trimEnd('.')}, so your queue stayed on This phone."

    /** The owner's switches: [homeRoom] "" is the last zone that played. */
    data class Prefs(val out: Boolean = true, val stopHome: Boolean = false, val back: Boolean = true, val homeRoom: String = "") {
        fun json(): JSONObject = JSONObject().put("out", out).put("stopHome", stopHome).put("in", back).put("homeRoom", homeRoom)

        companion object {
            fun parse(j: JSONObject): Prefs = Prefs(j.optBoolean("out", true), j.optBoolean("stopHome", false), j.optBoolean("in", true), j.optString("homeRoom", ""))
        }
    }

    /**
     * The Default Home Zone's choices: the last zone that played (""), then every zone ([zones]) but this phone's own
     * player [self]: another phone kept at home (the owner's FiiO R7, Mallard's item 220) is a zone like any other.
     */
    fun homeChoices(zones: List<Choice>, self: String?): List<Choice> =
        listOf(Choice("", WORDS.getValue("last"))) + zones.filter { it.value.isNotBlank() && !it.value.equals(self, ignoreCase = true) }

    /** The switches' words, under the devices in Settings → Audio Devices; the page's app/transfer-prefs.js says the same (test/transfer-words.test.js). */
    val WORDS: Map<String, String> = mapOf(
        "out" to "Transfer Queue (last playing zone)",
        "out.on" to "Leaving home, its queue waits on this phone for Play.",
        "out.off" to "Off: leaving home takes no zone's queue.",
        "stop" to "Stop Transfer Zone Playing",
        "stop.on" to "Yes: that zone then stops and its queue is cleared.",
        "stop.off" to "No: that zone plays on and keeps its queue.",
        "in" to "Away from Home Transfer Queue",
        "in.on" to "Home again, the queue waits in the home zone for Play.",
        "in.off" to "Off: home again, this phone stops and keeps its queue.",
        "home" to "Default Home Zone",
        "home.note" to "If that zone is playing, the queue stays on This phone.",
        "last" to "Last playing zone",
        "info" to "How a queue follows you. Leaving home's Wi-Fi, Mandarin takes the queue of the zone that played last, playing or not, onto This phone and waits for you to press Play. Coming home, This phone's queue goes back to a zone, again waiting for Play. The Mandarin server keeps these settings, so the web page and every phone share them.",
    )
}
