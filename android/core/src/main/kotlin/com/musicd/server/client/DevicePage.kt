package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

/** One of a device's capabilities as a chip: a rate (Hz), a depth or a DSD multiple, on or not, and where that came from. */
data class CapChip(val kind: String, val value: Int, val label: String, val on: Boolean, val source: String) {
    /** The mark after an on chip: ✓ confirmed, ✎ yours, ◆ known for the model or advertised. */
    val mark: String? get() = if (on) DevicePage.MARK[source] else null
    /** Not sent as DSD: drawn dashed. */
    val later: Boolean get() = source == "later"
}

/** A choice of a segmented control (Output's mode and depth): its value, its words, whether it can't be chosen now. */
data class SegChoice(val value: String, val label: String, val off: Boolean = false)

/**
 * A device's page in Settings → Audio Devices as the server answers it (GET /api/audio-devices/:id): the page's renderDetail
 * and renderLevelling (audio-devices.js, audio-devices-page.js; bug list item 89) in what they show and say. [j] is the
 * answer itself; the changes are PATCHes of it.
 */
class DevicePage(val j: JSONObject) {
    /** This page with [patch] laid over it (a switch tapped, item 200): shown at once, the server's own answer taking its place. */
    fun with(patch: JSONObject): DevicePage = DevicePage(JSONObject(j.toString()).apply { patch.keys().forEach { k -> put(k, patch.get(k)) } })

    val id: String get() = j.optString("id")
    val name: String get() = j.optString("name")
    val kind: String get() = j.optString("kind")
    val online: Boolean get() = j.optBoolean("online")
    val enabled: Boolean get() = j.optBoolean("enabled")
    val canToggle: Boolean get() = j.optBoolean("can_toggle")
    val editable: Boolean get() = j.optBoolean("editable")
    val renamed: Boolean get() = j.optBoolean("renamed")
    val networkName: String get() = j.optString("network_name")

    /** Under the name: its model (or the profile's) and maker, or what a phone is. */
    val desc: String get() = listOf(j.optString("model").ifEmpty { j.optJSONObject("profile")?.optString("label").orEmpty() }, j.optString("manufacturer"))
        .filter { it.isNotEmpty() }.joinToString(" · ").ifEmpty { if (kind == "phone") "A phone running the Mandarin app" else "" }

    val onNote: String get() = if (enabled) "Offered as a zone: in the zone picker and everywhere you play." else when (kind) {
        "upnp" -> "Not offered as a zone. A device found on the network stays off until you turn it on."
        "local" -> "Not offered as a zone. A sound device on this computer stays off until you turn it on."
        "slim" -> "Not offered as a zone. A Squeezelite player stays off until you turn it on."
        else -> "Not offered as a zone."
    }

    /** Random album radio, per zone: shown for a device on that plays. */
    val showRadio: Boolean get() = j.has("radio") && enabled && j.opt("playable") != false
    val radio: Boolean get() = j.optBoolean("radio")
    val radioNote: String get() = if (radio) "On. When this device’s queue ends, whole random albums keep coming — ones you haven’t played in the last two months." else "Off. When this device’s queue ends, it stops."

    /** A phone others at home may play to. */
    val showShared: Boolean get() = kind == "phone" && j.has("shared")
    val shared: Boolean get() = j.optBoolean("shared")
    val sharedNote: String get() = if (shared) "On. Your other devices at home can play here." else "Off. Only this phone plays to itself."

    /** The note under the name's field (a phone's is named on the phone): its network name, and a Sonos's own name kept. */
    val nameNote: String get() = if (kind == "phone") "Named in the app on the phone." else "On the network: $networkName"
    val sonosNameNote: String get() = if (kind == "sonos") " · A name for Mandarin only; the Sonos app keeps its own." else ""

    /** About's rows, each its name and value ([at]: a moment as the phone writes it). */
    fun about(at: (Long) -> String): List<Pair<String, String>> = listOf(
        "Model" to j.optString("model"), "Made by" to j.optString("manufacturer"), "Firmware" to j.optString("firmware"), "Address" to j.optString("ip"),
        "Device" to (if (kind == "local") j.optString("location") else ""), "Found by" to j.optString("found_by"),
        "Standard" to (if (kind == "upnp") (if (j.optBoolean("openhome")) "UPnP AV + OpenHome" else "UPnP AV / DLNA") else if (kind == "slim") "SlimProto (Squeezebox)" else ""),
        "Updates" to (if (kind == "upnp" && j.optBoolean("playable")) (if (j.optString("events") == "live") "Sent by the device (events)" else "Read every few seconds") else ""),
        "Last seen" to (if (online) "Now" else when_(j.optLong("last_seen"), at)), "First seen" to when_(j.optLong("first_seen"), at),
    ).filter { it.second.isNotEmpty() }

    /** What is wrong with it, said in red under About. */
    fun troubles(at: (Long) -> String): List<String> = buildList {
        if (kind == "upnp" && !j.optBoolean("playable")) add("This device offers no AVTransport service, so it cannot be played to.")
        else if (kind == "upnp" && j.opt("takes_flac") == false) add("This device doesn’t take FLAC, which is how Mandarin sends audio for now, so it isn’t offered as a zone yet.")
        j.optJSONObject("last_error")?.optString("message")?.takeIf { it.isNotEmpty() }?.let { add("Last trouble (" + when_(j.optJSONObject("last_error")!!.optLong("at"), at) + "): " + it) }
    }

    val rates: List<CapChip> get() = chips("rates", "rate") { o -> o.optInt("hz").let { it to rateWord(it) } }
    val bits: List<CapChip> get() = chips("bits", "bits") { o -> o.optInt("n").let { it to "$it-bit" } }
    val dsd: List<CapChip> get() = chips("dsd", "dsd") { o -> o.optInt("n").let { it to "DSD$it" } }
    val containers: List<String> get() = j.optJSONArray("containers").strings()
    val takesDsd: Boolean get() = "dsd" in containers
    /** Rates and depths can be tapped where the device is editable; DSD too where it takes DSD files. */
    fun chipEditable(c: CapChip) = editable && (c.kind != "dsd" || takesDsd)
    val formats: String get() = containers.joinToString(", ") { it.uppercase() }
    val legend: String get() = (if (editable) "Tap a rate or depth to change what Mandarin may send it. " else "") + "✓ confirmed by the device · ◆ known for this model · ✎ you set it."

    /** The notes under Capabilities, by kind, and the profile's own. */
    val capNotes: List<String> get() = buildList {
        if (kind == "upnp") add(if (takesDsd) "DSD files go to it as they are, at the DSD rates that are on; any other goes as PCM. If DSD doesn’t play, tap it off."
            else "It doesn’t say it takes DSD files, so DSD goes to it as PCM.")
        // A Squeezelite player (item 313): DSD as DSF, to the DAC as its own -D option says.
        if (kind == "slim") add(if (takesDsd) "DSD files go to it as DSF, at the DSD rates that are on; it sends them to the DAC as its own -D option says (DoP or native), or as PCM. Any other goes as PCM."
            else "It doesn’t say it plays DSD, so DSD goes to it as PCM.")
        if (kind == "sonos") add("Sonos plays up to 24-bit/48 kHz. Mandarin’s 24/48 rule applies; nothing to set here.")
        if (kind == "phone") add(if (showOutput) "Through its USB DAC the phone is sent what Output below says; away from home, Opus 256 kbps." else "At home the phone plays the file as it is; away from home, Opus 256 kbps.")
        if (kind == "local") add("Mandarin sends the rates that are on; ALSA converts its 32-bit samples to the depth the device takes. DSD goes as PCM.")
        j.optJSONObject("profile")?.optString("notes")?.takeIf { it.isNotEmpty() }?.let { add(it) }
    }

    /**
     * The change a chip tapped makes (PATCH {caps: {user: …}}): DSD may all go off (it then goes as PCM); a rate or a depth
     * must leave one on, else null.
     */
    fun tapped(c: CapChip): JSONObject? {
        val all = when (c.kind) { "rate" -> rates; "bits" -> bits; else -> dsd }
        val on = all.filter { if (it.value == c.value) !it.on else it.on }.map { it.value }
        if (on.isEmpty() && c.kind != "dsd") return null
        val key = when (c.kind) { "rate" -> "rates"; "bits" -> "bits"; else -> "dsd" }
        return JSONObject().put("caps", JSONObject().put("user", JSONObject().put(key, JSONArray(on))))
    }

    /** Output: for a renderer or a sound device of the server's. */
    // A phone's with a USB DAC in use (item 265): for the DAC, as a renderer's.
    val showOutput: Boolean get() = kind == "upnp" || kind == "local" || kind == "slim" || kind == "phone" && j.optJSONObject("output") != null
    private val output: JSONObject get() = j.optJSONObject("output") ?: JSONObject()
    /** Its Output as recipes (item 320), the one in use marked. */
    val recipes: List<DeviceRecipes.Recipe> get() = DeviceRecipes.of(j)
    val mode: String get() = output.optString("mode", "original")
    val outBits: String get() = output.opt("bits")?.toString() ?: "auto"
    val flac32: Boolean get() = output.optBoolean("flac32")
    val has32: Boolean get() = bits.any { it.value == 32 && it.on }
    val modes: List<SegChoice> get() = listOf(SegChoice("original", "Original"), SegChoice("x2", "×2"), SegChoice("x4", "×4"), SegChoice("max", "Max"))
    /**
     * The filters upsampling uses (items 248, 259, 298): for CD-rate sources, and for hi-res ones (null: the same), each
     * made as it plays (DeviceFilters.kt). Shown where it upsamples, or makes DSD from PCM.
     */
    val filter: String get() = output.optString("filter", "standard")
    val filterHires: String? get() = (output.opt("filter_hires") as? String)?.takeIf { it.isNotEmpty() && it != "same" }
    val showFilter: Boolean get() = mode != "original" || output.has("dsd_out")
    /** Its Phase (item 318), for both filters: "linear" by its absence, or "minimum". */
    val phase: String get() = if (output.optString("phase") == "minimum") "minimum" else "linear"
    val filterRows: List<DeviceFilters.Row> get() = DeviceFilters.rows(filter, filterHires)
    /** The notes under the filters; with PCM as DSD on, how fast it is made is said under PCM as DSD instead. */
    val filterNotes: List<String> get() = DeviceFilters.notes(dsdOut, filter, filterHires, making, phase == "minimum")
    /** The highest rate its owner allows (item 240), by 48 kHz's family; 0 for Auto. 44.1 kHz's is held to the rate that matches. */
    val maxRate: Int get() = output.optInt("max_rate", 0)
    private fun capFor(hz: Int): Int = if (maxRate == 0) Int.MAX_VALUE else if (hz % 44100 == 0) maxRate / 48000 * 44100 else maxRate
    private val caps: List<Int> get() {
        val top48 = rates.filter { it.on }.maxOfOrNull { if (it.value % 44100 == 0) it.value / 44100 * 48000 else it.value } ?: 0
        return listOf(96000, 192000, 384000, 768000).filter { it < top48 || it == maxRate }
    }
    val showMaxRate: Boolean get() = caps.isNotEmpty()
    val maxRateValue: String get() = if (maxRate == 0) "auto" else maxRate.toString()
    val maxRates: List<SegChoice> get() = listOf(SegChoice("auto", "Auto")) + caps.map { SegChoice(it.toString(), "${it / 1000}k") }
    val maxRateNote: String get() = if (maxRate == 0) "As high as the device takes."
        else "Nothing goes above ${maxRate / 1000} kHz (${rateWord(maxRate / 48000 * 44100)} kHz for music in 44.1’s family), upsampled or not."

    private val making: String? get() = output.optString("making").takeIf { it.isNotEmpty() }
    /** DSD sent as PCM (item 241): its modulator's noise above the cut taken off; 0 for Off. */
    val dsdLowpass: Int get() = output.optInt("dsd_lowpass", 0)
    val dsdLowpassValue: String get() = if (dsdLowpass == 0) "off" else dsdLowpass.toString()
    val dsdLowpasses: List<SegChoice> get() = listOf(SegChoice("off", "Off"), SegChoice("50000", "50 kHz"), SegChoice("30000", "30 kHz"))
    val dsdLowpassNote: String get() = if (dsdLowpass != 0) "DSD this device is sent as PCM has the modulator’s noise above ${dsdLowpass / 1000} kHz taken off; below it, as recorded. DSD it takes as DSD goes as it is."
        else "DSD this device is sent as PCM keeps the modulator’s noise up to the top of the rate it goes at. DSD it takes as DSD goes as it is."
    /** PCM as DSD (items 243, 259): the multiple each track is made at as it plays; 0 for Off. Offered where the device takes DSD. */
    val dsdOut: Int get() = output.optInt("dsd_out", 0)
    val dsdOutValue: String get() = if (dsdOut == 0) "off" else dsdOut.toString()
    val showDsdOut: Boolean get() = dsd.any { it.on }
    val dsdOuts: List<SegChoice> get() = listOf(SegChoice("off", "Off")) + listOf(64, 128, 256).map { n -> SegChoice("$n", "DSD$n", off = dsd.none { it.value == n && it.on }) }
    val dsdOutNote: String get() = if (dsdOut != 0) "Each track of the library that isn’t DSD is made DSD$dsdOut as it plays, by the modulator below, and sent as a DSF while it is made; Qobuz and Tidal go as PCM."
        else "PCM goes to this device as PCM. Set, each track of the library that isn’t DSD is made DSD as it plays and sent as a DSF."
    val dsdOutLine: String? get() = if (dsdOut != 0) making else null
    /** Its modulator (item 303): the setting ("7w", "9"; null, the seventh order), its row and the one in use; shown with PCM as DSD on. */
    val dsdMod: String? get() = (output.opt("dsd_mod") as? String)?.takeIf { it.isNotEmpty() }
    /** Its dither (item 301): the setting ("ns3", "ns5"; null flat), the DAC's real bits (0: as sent); shown where Mandarin makes the PCM. */
    val dither: String? get() = (output.opt("dither") as? String)?.takeIf { it.isNotEmpty() }
    val realBits: Int get() = output.optInt("real_bits", 0)
    val realBitsValue: String get() = if (realBits > 0) realBits.toString() else "sent"
    val ditherRow: DeviceDither.Row? get() = if (mode != "original" && dsdOut == 0) DeviceDither.row(dither, realBits) else null
    /** Headroom when upsampling (item 348): "auto" or "off", offered where Mandarin upsamples or makes DSD; null where it doesn't. */
    val headroom: String? get() = if (mode != "original" || dsdOut != 0) (if (output.optString("headroom") == "off") "off" else "auto") else null
    val modRow: DeviceModulators.Row? get() = if (showDsdOut && dsdOut != 0) DeviceModulators.row(dsdMod, dsdOut) else null
    val depths: List<SegChoice> get() = listOf(SegChoice("auto", "Auto"), SegChoice("24", "24"), SegChoice("32", "32", off = !flac32))
    val outputInfo: String get() = "Original sends the file as stored wherever this device takes its rate, depth and format; above its ceiling, FLAC at the highest rate it takes. Upsampling stays in the file's family (44.1 → 88.2 → 176.4; 48 → 96 → 192), runs in 64-bit float, and goes out at " +
        (if (has32 && flac32) "24 or 32 bits" else "24 bits") + "."

    /** What a 16/44.1 file becomes with the mode set. */
    val example: String get() {
        val top = rates.filter { it.on && it.value % 44100 == 0 && it.value <= capFor(it.value) }.maxOfOrNull { it.value } ?: 0
        val rate = when (mode) { "x2" -> minOf(88200, if (top > 0) top else 44100); "x4" -> minOf(176400, if (top > 0) top else 44100); "max" -> if (top > 0) top else 44100; else -> 44100 }
        if (mode == "original" || rate <= 44100) return "A 16-bit/44.1 kHz file plays as it is."
        val b = if (has32 && flac32 && outBits == "32") 32 else 24   // Auto is 24 (item 308)
        return "A 16-bit/44.1 kHz file plays as $b-bit/${rateWord(rate)} kHz FLAC" + (if (rate == 176400) " (×4)" else if (rate == 88200) " (×2)" else "") + "."
    }

    /** The change a segment tapped makes (PATCH {output: {mode|filter|bits: …}}). */
    fun segment(name: String, v: String): JSONObject = JSONObject().put("output", JSONObject().put(name, if ((name == "bits" || name == "max_rate" || name == "dsd_lowpass" || name == "dsd_out") && v != "auto" && v != "off") v.toInt() else v))

    /** An album as one stream (item 300): shown where Mandarin makes what it plays, as the filters are. */
    val albumStream: Boolean get() = output.optBoolean("album_stream")
    val albumStreamNote: String get() = if (albumStream) "An album’s tracks go to this device as one stream, start to end: gapless however it joins files. Mandarin shows each track as it plays; the device’s own app shows the album as one. A skip starts the stream again at that track."
        else "Each track goes as a file of its own, the next handed over before it ends: gapless as far as this device joins them. Turn on where a device clicks, pauses or squeals between tracks."
    /** Its own player (item 306): where MPD was found beside it (null: none), whether it is played through (UPnP by its absence). */
    val mpd: String? get() = j.optString("mpd").takeIf { it.isNotEmpty() }
    val ownPlayer: Boolean get() = output.optString("player") == "mpd"
    val players: List<SegChoice> get() = listOf(SegChoice("upnp", "UPnP"), SegChoice("mpd", "Its own player"))
    val playerValue: String get() = if (ownPlayer) "mpd" else "upnp"
    val playerNote: String get() = if (ownPlayer) "Mandarin hands this device’s own player (MPD, found at $mpd) the queue, each track as Mandarin makes it, and it plays one into the next by itself: gapless, as it plays its own library. Mandarin follows where it is from what it says."
        else "Each track is handed over by UPnP, the next before it ends. This device also has its own player (MPD), which plays a queue one track into the next by itself."
    /** The change the switch makes: PATCH {output: {album_stream}}. */
    /** A Squeezelite player's Gapless (item 313): its note alone, it goes on into the next track from its own buffer. A Mandarin Bridge played continuous PCM has none (item 326). */
    val continuousPcm: Boolean get() = j.optBoolean("continuous_pcm")
    val slimGapless: Boolean get() = kind == "slim" && !continuousPcm
    val slimGaplessNote: String = "A Squeezelite player plays one track into the next from its own buffer: gapless as it is, nothing to set. Where the next track is at another rate, it pauses for as long as its -r option says (e.g. -r 44100-768000:500, half a second), so the DAC settles without a click."
    fun albumStreamPatch(on: Boolean): JSONObject = JSONObject().put("output", JSONObject().put("album_stream", on))
    /** This DAC decodes MQA (item 418): its MQA tracks sent untouched; its note and change are Mqa's. */
    val mqaDac: Boolean get() = output.optBoolean("mqa_dac")

    /** Its volume limit (item 691): any device whose volume Mandarin sets has one; null, none. */
    val canLimitVolume: Boolean get() = j.optBoolean("can_limit_volume")
    val volumeLimit: Int? get() = if (!j.has("volume_limit") || j.isNull("volume_limit")) null else j.optInt("volume_limit")
    /** Its start-up volume (item 711): a Squeezelite's or a Mandarin Bridge's whose volume isn't fixed; null, it starts where it was. */
    val canStartupVolume: Boolean get() = j.optBoolean("can_startup_volume")
    val startupVolume: Int? get() = if (!j.has("startup_volume") || j.isNull("startup_volume")) null else j.optInt("startup_volume")
    val limitNote: String get() = if (volumeLimit == null) "Turn on to keep this device from ever being set louder than a level you choose."
        else "Mandarin never sets it above $volumeLimit%: the slider stops there, and turned up past it with its own remote or app, it is set back."
    val canFixVolume: Boolean get() = j.optBoolean("can_fix_volume")
    val volumeFixed: Boolean get() = j.optBoolean("volume_fixed")
    val fixedNote: String get() = if (kind == "local") (if (volumeFixed) "The audio goes to the device at full level, untouched; set the volume on the DAC or amplifier. Mandarin shows no slider for it."
            else "Mandarin’s slider and mute scale the audio before it reaches the device; at 100% it is untouched. Turn on to set the volume on the DAC or amplifier instead.")
        else if (volumeFixed) "The volume is set on the device itself (its knob, or its line out on fixed), so Mandarin shows no slider for it."
        else "Mandarin’s slider and mute drive the device. Turn on if the device’s volume is fixed — a WiiM on fixed line out, a Poly feeding a Mojo."

    /** Volume levelling, where the server offers it: Off, Track, Album or Auto, then the target and the unknown's adjustment. */
    val levelling: JSONObject? get() = j.optJSONObject("levelling")
    val levelMode: String get() = levelling?.optString("mode", "off") ?: "off"
    val levelInfo: String get() = "ReplayGain. Track plays every track at the same level. Album plays every record at the same level, its quiet and loud songs as they were made. Auto is Album while a record plays in order and Track when tracks from different records follow one another — a shuffle, radio. Gains come from the files’ ReplayGain tags, or from Measure ReplayGain (Settings → Library Scanner); a track’s peak keeps it from being turned up into clipping. " +
        (if (kind == "phone") "The app applies the gain itself, to streams and downloads alike." else "The gain goes into the stream: each track is sent as FLAC with it applied. Off sends every file as it is.") +
        " A change is heard straight away, from where the music is."

    val dsp: JSONObject? get() = j.optJSONObject("dsp")
    /** DSP: on a renderer, a sound device of the server's, or a phone, where the server sends it. */
    val showDsp: Boolean get() = (kind == "upnp" || kind == "local" || kind == "slim" || kind == "phone") && dsp != null
    val dspOn: Boolean get() = dsp?.optBoolean("enabled") == true
    /** One impulse response of a device's room correction (items 252, 258): its name, its facts as the page says them, and its rate. */
    data class IrRow(val name: String, val meta: String, val rate: Int)
    /** Room correction: the responses loaded for a renderer or a sound device here, one a rate (one kept as item 252 kept it, a set of one). */
    val convolutions: List<JSONObject> get() = dsp?.optJSONArray("convolution")?.let { a -> (0 until a.length()).mapNotNull { a.optJSONObject(it) } }
        ?: listOfNotNull(dsp?.optJSONObject("convolution"))
    val showRoomCorrection: Boolean get() = showDsp && kind != "phone"
    val irRows: List<IrRow> get() = convolutions.map { c ->
        IrRow(c.optString("name").ifEmpty { "Impulse response" },
            "${rateWord(c.optInt("rate"))} kHz · ${if (c.optInt("channels") == 2) "2 channels" else "1 channel"} · ${jsNum(c.optDouble("seconds"))} s · lifts at most ${dbWord(c.optDouble("peak_db"))}",
            c.optInt("rate"))
    }
    val irLoad: String get() = if (convolutions.isNotEmpty()) "Load another…" else "Load a response…"
    val dspInfo: String get() = if (kind == "phone") "The app runs the headphone profile and the bands on everything this phone plays — the server's stream, Opus away from home, downloads — in 64-bit float, out through Bluetooth, USB or the speaker as float."
        else "Every track is decoded to 64-bit float, the headroom taken, upsampled if set, the bands run, then dithered to " + (if (flac32 && has32 && outBits != "24") "32" else "24") + " bits. Off, the device gets the file as stored (or the conversion the Output settings ask for)."
    val dspNote: String get() = if (dspOn) "On. A headphone profile and up to ten bands, on everything it plays." else if (kind == "phone") "Off. The app plays what it is given as it is." else "Off. The device gets the file as stored."

    /** Forget: for one not on the network (or not connected, a sound device of the server's). */
    val forgetName: String get() = if (kind == "local") "Not connected" else "Not on the network"

    private fun chips(key: String, kind: String, read: (JSONObject) -> Pair<Int, String>): List<CapChip> {
        val a = j.optJSONArray(key) ?: return emptyList()
        return (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { o -> read(o).let { (v, w) -> CapChip(kind, v, w, o.optBoolean("on"), o.optString("source")) } }
    }

    companion object {
        val MARK = mapOf("verified" to "✓", "user" to "✎", "profile" to "◆", "advertised" to "◆")
        const val SHARED_INFO = "At home, your other devices list this phone as a player while the Mandarin app is running on it, and can play to it and change its volume. Away from home it plays for itself only."
        const val TARGET_INFO = "How loud every track is brought to. −14 LUFS is about the level streaming services play at; lower numbers play quieter and leave more room for loud peaks."
        const val UNKNOWN_INFO = "For a track with no ReplayGain tags that hasn’t been measured: a fixed change instead, so it doesn’t jump out louder than the levelled tracks around it."
        const val FORGET_NOTE = "Its name and settings go. If it turns up again it starts afresh."
        val LEVEL_MODES = listOf(Choice("off", "Off"), Choice("track", "Track"), Choice("album", "Album"), Choice("auto", "Auto"))
        /** −14 to −25 LUFS, −14 the default. */
        val TARGETS = (-14 downTo -25).map { Choice("$it", "$it LUFS" + if (it == -14) " (Default)" else "") }
        /** 0 to −12 dB, −5 the default. */
        val UNKNOWNS = (0 downTo -12).map { Choice("$it", "$it dB" + if (it == -5) " (Default)" else "") }

        /** A rate in kHz as the page writes it: 44.1, 48, 176.4. */
        fun rateWord(hz: Int): String = (hz / 1000.0).let { if (it == Math.floor(it)) it.toLong().toString() else it.toString() }
        /** A number as the page writes it (String(n)): 1, not 1.0. */
        fun jsNum(v: Double): String = if (v == Math.floor(v) && !v.isInfinite()) v.toLong().toString() else v.toString()
        /** dB as the page's fmtDb: its sign (a true minus), one decimal. */
        fun dbWord(v: Double): String = (if (v > 0) "+" else if (v < 0) "−" else "") + String.format(java.util.Locale.ROOT, "%.1f", Math.abs(v)) + " dB"
        /** What a set of responses does (item 258), as the page says it. */
        const val IR_SET_NOTE = "One a rate: a track runs through the one made at its rate, else the nearest of its family (44.1 kHz's or 48 kHz's), resampled. Load several WAVs at once, or a zip of them."
        /** Room correction's words with none loaded. */
        const val IR_NONE = "None. An impulse response (a WAV from REW, Dirac or a headphone measurement) corrects the room or the headphones; it runs on everything this device plays, before the bands."
        private fun when_(ms: Long, at: (Long) -> String) = if (ms > 0) at(ms) else "—"
        private fun JSONArray?.strings(): List<String> = if (this == null) emptyList() else (0 until length()).map { optString(it) }
        fun forgetAsk(name: String) = "Forget “$name”?\n\nIts name and settings go. If it turns up again it starts afresh."
        fun levelSaid(mode: String) = "Volume levelling: " + (LEVEL_MODES.firstOrNull { it.value == mode }?.words ?: "")
        /** The limit a new one starts at, and the limit at [frac] of its track: 10 to 95 in fives. */
        const val LIMIT_START = 75
        fun limitAt(frac: Float): Int = 10 + Math.round(frac.coerceIn(0f, 1f) * 17) * 5
        fun limitFrac(limit: Int): Float = ((limit.coerceIn(10, 95) - 10) / 85f)
        /** The change: PATCH {volume_limit}, null for none. */
        fun limitPatch(limit: Int?): JSONObject = JSONObject().put("volume_limit", limit ?: JSONObject.NULL)
        /** The start-up volume at [frac] of its track: 5 to 100 in fives (item 711); where it sits; its change, PATCH {startup_volume}. */
        fun startupAt(frac: Float): Int = 5 + Math.round(frac.coerceIn(0f, 1f) * 19) * 5
        fun startupFrac(v: Int): Float = ((v.coerceIn(5, 100) - 5) / 95f)
        fun startupPatch(v: Int): JSONObject = JSONObject().put("startup_volume", v)
        fun startupSaid(v: Int) = "Start-up volume: $v%"
        fun limitSaid(limit: Int?) = if (limit == null) "No volume limit" else "Volume limit: $limit%"
        fun radioSaid(name: String, on: Boolean) = if (on) "Random album radio is on for $name" else "Random album radio is off for $name"
        fun sharedSaid(name: String, on: Boolean) = if (on) "Your other devices can play to $name" else "Only $name plays to itself now"
    }
}
