package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

/**
 * The phone as a player: what the server tells it to do, and what it reports
 * back. The server keeps the queue and sends commands (see the server's
 * lib/sonos/phones.js); the app plays them with Media3 and reports its state.
 */
object Phone {

    class Item(
        val url: String,
        val trackId: Long?,
        val title: String,
        val artist: String,
        val album: String,
        val artUrl: String?,
        val durationSeconds: Double,
        /** ReplayGain to apply, in dB (v0.6.0-RC5); null for none. */
        val gainDb: Double? = null,
        /** Made as it plays (a Spotify track, item 708): away, a head start held before it starts ([HeadStart]). */
        val made: Boolean = false
    )

    /** One command. Only the fields its [op] uses are set. */
    class Command(
        val seq: Long,
        val op: String,
        val items: List<Item> = emptyList(),
        val index: Int = 0,
        val at: Int = 0,
        val seconds: Double = 0.0,
        val play: Boolean = false,
        val value: Int = 0,
        val muted: Boolean = false,
        val shuffle: Boolean = false,
        val loop: String = "disabled",
        /** "dsp": the phone's DSP setting as saved on the server (Dsp.parse reads it). */
        val dsp: JSONObject? = null,
        /** "replaygain": the setting, for what the phone plays by itself (v0.6.0-RC5). */
        val replaygain: JSONObject? = null,
        /**
         * An "insert" meant for the list the phone holds itself (playing
         * downloads or its own music, v0.5.50): [at] counts that list's
         * tracks, and the app takes it even in local mode.
         */
        val local: Boolean = false
    )

    class Batch(val seq: Long, val commands: List<Command>)

    /**
     * [awayAddress]: where the server is away from home (Tailscale), if it knows.
     * [resume]: the queue the server still holds for this phone from before the
     * player was restarted — a "load" with play false, to pick up paused where
     * it stopped — or null when there was nothing.
     */
    class Hello(val zoneId: String, val seq: Long, val away: Boolean = false, val awayAddress: String? = null,
                val resume: Command? = null,
                /** The phone's DSP setting, as the server keeps it. */
                val dsp: JSONObject? = null,
                /** ReplayGain's setting (v0.6.0-RC5). */
                val replaygain: JSONObject? = null)

    /** What the player is doing, as the server wants to hear it. */
    class Report(
        val index: Int,
        val positionSeconds: Double,
        val durationSeconds: Double,
        val state: String,
        val shuffle: Boolean,
        val loop: String,
        val volume: Int,
        val muted: Boolean,
        /** How many steps the phone's volume really has (Android's music stream: often 15;
         *  the USB driver's: 100), so the server and the page step by one of them (v0.8.11). */
        val volumeSteps: Int = 100,
        /** How the track is being played: "opus" (the server's Opus 256, or an Opus download) or "original". */
        val format: String = "original",
        /** The DSP engine is changing the sound. */
        val dsp: Boolean = false,
        /** Playing through the app's USB driver: "rate/bits" the DAC is fed ("dsd64", "dop64" for DSD), else null. */
        val usb: String? = null,
        /** The USB DAC as a stream target while USB direct is on: {rates, bits, dsd}; null without one (Stage 9.3). */
        val usbCaps: JSONObject? = null,
        /** The player holds a list the server doesn't (the phone's own music, downloads it
         *  doesn't know): [localItems] carries it when it changed ([localRev] numbers it). */
        val local: Boolean = false,
        val localRev: Long = 0,
        val localItems: JSONArray? = null
    ) {
        fun toJson(): JSONObject = JSONObject()
            .put("index", index).put("position", positionSeconds).put("duration", durationSeconds)
            .put("state", state).put("shuffle", shuffle).put("loop", loop)
            .put("volume", volume).put("volume_steps", volumeSteps).put("muted", muted).put("format", format).put("dsp", dsp).put("usb", usb ?: JSONObject.NULL)
            .put("usb_caps", usbCaps ?: JSONObject.NULL)
            .apply { if (local) { put("local", true).put("local_rev", localRev); localItems?.let { put("local_items", it) } } }
    }

    fun parseItems(a: JSONArray?): List<Item> {
        if (a == null) return emptyList()
        return (0 until a.length()).map { i ->
            val o = a.getJSONObject(i)
            Item(
                url = o.getString("url"),
                trackId = if (o.isNull("track_id") || !o.has("track_id")) null else o.optLong("track_id"),
                title = o.optString("title", ""),
                artist = o.optString("artist", ""),
                album = o.optString("album", ""),
                artUrl = o.optString("art_url", "").takeIf { it.isNotEmpty() },
                durationSeconds = o.optDouble("duration", 0.0).let { if (it.isNaN()) 0.0 else it },
                gainDb = if (!o.has("gain_db") || o.isNull("gain_db")) null else o.optDouble("gain_db").takeIf { !it.isNaN() },
                made = o.optBoolean("made")
            )
        }
    }

    fun parseCommand(o: JSONObject) = Command(
        seq = o.optLong("seq"),
        op = o.optString("op"),
        items = parseItems(o.optJSONArray("items")),
        index = o.optInt("index", 0),
        at = o.optInt("at", 0),
        seconds = o.optDouble("seconds", 0.0).let { if (it.isNaN()) 0.0 else it },
        play = o.optBoolean("play", false),
        value = o.optInt("value", 0),
        muted = o.optBoolean("muted", false),
        shuffle = o.optBoolean("shuffle", false),
        loop = o.optString("loop", "disabled"),
        dsp = o.optJSONObject("dsp"),
        replaygain = o.optJSONObject("replaygain"),
        local = o.optBoolean("local", false)
    )

    fun parseBatch(o: JSONObject): Batch {
        val a = o.optJSONArray("commands") ?: JSONArray()
        return Batch(o.optLong("seq"), (0 until a.length()).map { parseCommand(a.getJSONObject(it)) })
    }
}

/** The phone-player calls, on a signed-in [ServerClient]. */
fun ServerClient.phoneHello(name: String, dsp: JSONObject? = null): Phone.Hello {
    val j = post("/api/phone/hello", JSONObject().put("name", name).apply { if (dsp != null) put("dsp", dsp) })
    return Phone.Hello(
        j.getString("zone_id"), j.optLong("seq"), j.optBoolean("away", false),
        j.optString("away_address", "").takeIf { it.isNotEmpty() && it != "null" },
        j.optJSONObject("resume")?.let { Phone.parseCommand(it) }?.takeIf { it.items.isNotEmpty() },
        j.optJSONObject("dsp"),
        j.optJSONObject("replaygain")
    )
}

/** Held open by the server for up to [waitMs] until there is something to do. */
fun ServerClient.phoneCommands(after: Long, waitMs: Int): Phone.Batch =
    Phone.parseBatch(getJson("/api/phone/commands?after=$after&wait=$waitMs", waitMs + 10_000))

fun ServerClient.phoneReport(report: Phone.Report) {
    post("/api/phone/state", report.toJson())
}
