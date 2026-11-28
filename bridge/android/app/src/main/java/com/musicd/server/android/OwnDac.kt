package com.musicd.server.android

import android.content.Context
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * This device's own DAC (item 432): a music player's — a FiiO R7's ES9068AS, say — played when no DAC is on the USB
 * port. Each track goes to Android's output at its own rate, as 32-bit float (which carries a 16- or 24-bit sample
 * exactly), never resampled, mixed or scaled by the Bridge: the device's own volume sets the level. Whether Android
 * then passes it on untouched is the device's: a music player's firmware does (FiiO's bypasses Android's resampler
 * for every app), a phone's mixes it at its own rate, which is why it is on by itself only on a music player's.
 *
 * What it takes is what Android takes from an app here, asked of Android itself (192 kHz at most on a stock Android 10
 * or 11; a FiiO R7's takes 768 kHz). Mandarin is told the rates (/dac.json, as a USB DAC's are) and converts anything
 * above them itself, saying so; nothing is converted on the device. DSD isn't offered: Mandarin sends it as PCM.
 *
 * Taking a rate isn't playing at it (item 433): a FiiO R7's output stayed at 44.1 kHz whatever rate a track was given
 * at, Android resampling it. So whether the output follows is found ([probe]), and where it doesn't Mandarin is told
 * the one rate it runs at, and converts to it itself; what the DAC is fed is said as the output's rate, untouched only
 * where that is the track's own.
 *
 * Where the device's own DAC sits on a USB bridge inside and Android lists it as a USB audio device (UsbDac.own), it is
 * played as a DAC on the port is, by Mandarin's driver, Android left out altogether; this is for one that isn't.
 * [outputs] says which outputs Android has and what it says each takes: the evidence, on the Bridge's Settings and in
 * /dac.json, of how far a device goes.
 */
internal object OwnDac {
    /** Makers whose devices are music players, their own DAC the point of them. */
    private val PLAYER_MAKERS = listOf("fiio", "hiby", "ibasso", "shanling", "cayin", "astell", "iriver", "dreamus", "lotoo", "questyle", "hidizs")

    /** The PCM rates Mandarin knows (DacService's), as Android is asked about them. */
    private val RATES = listOf(44100, 48000, 88200, 96000, 176400, 192000, 352800, 384000, 705600, 768000)

    /** The depths Mandarin may send: float carries every one of them exactly. */
    val BITS = listOf(16, 24)

    /** Who made the chip, not the device: never the device's name (a FiiO R7 says its maker is QUALCOMM, item 433). */
    private val CHIP_MAKERS = listOf("qualcomm", "mediatek", "rockchip", "allwinner", "unisoc", "spreadtrum", "amlogic", "samsung semiconductor")

    /**
     * A music player by its maker, its brand, or the first word of its model (a FiiO R7 says QUALCOMM, "FiiO R7"): a
     * Sony only where it is a Walkman (NW-…), not an Xperia.
     */
    fun isPlayer(manufacturer: String, model: String, brand: String = ""): Boolean {
        val mo = model.trim()
        val names = listOf(manufacturer, brand, mo.substringBefore(' ')).map { it.trim().lowercase() }.filter { it.isNotEmpty() }
        if (names.any { it == "sony" }) return mo.uppercase().startsWith("NW-")
        return names.any { n -> PLAYER_MAKERS.any { n.startsWith(it) } }
    }

    /** "FiiO R7": the model, with its maker in front where the model doesn't name one already; a chip's maker never. */
    fun nameOf(manufacturer: String, model: String, brand: String = ""): String {
        val m = model.trim()
        val makers = listOf(brand, manufacturer).map { it.trim() }.filter { it.isNotEmpty() && CHIP_MAKERS.none { c -> it.lowercase().startsWith(c) } }.distinct()
        val ml = m.lowercase()
        val maker = makers.firstOrNull()?.replaceFirstChar { it.uppercase() }
        return when {
            m.isEmpty() -> maker ?: "This device"
            maker == null || makers.any { ml.startsWith(it.lowercase()) } || PLAYER_MAKERS.any { ml.startsWith(it) } -> m
            else -> "$maker $m"
        }
    }

    /** The Bridge's name before one is given (item 439): the device's, as [nameOf] says it, and "USB"; "FiiO R7 USB". */
    fun bridgeName(manufacturer: String, model: String, brand: String = ""): String = nameOf(manufacturer, model, brand) + " USB"

    /** What the Now Playing screen and Mandarin call it: "FiiO R7's own DAC". */
    fun name(): String = nameOf(Build.MANUFACTURER ?: "", Build.MODEL ?: "", Build.BRAND ?: "") + "'s own DAC"

    /** Played through when no DAC is on the USB port: as set, else on by itself on a music player's. */
    fun on(c: Context): Boolean = Store.ownDac(c) ?: isPlayer(Build.MANUFACTURER ?: "", Build.MODEL ?: "", Build.BRAND ?: "")

    @Volatile private var focus: android.media.AudioFocusRequest? = null

    /** Whether the Bridge holds Android's audio focus now (item 435): said in Settings and /dac.json. */
    @Volatile var focusHeld = false
        private set

    /**
     * Android's audio focus taken for music (item 435), as a music app takes it when it plays. A FiiO R7 lets the
     * output follow a track's rate by who holds it: after a restart no way followed (updateParams=0), and while its
     * record of the media app was USB Audio Player Pro (isIgnoreMediaFocusProcess) every track's rate was followed.
     * The Bridge plays on whatever another app does with focus, as it always has: losing it changes nothing but this.
     */
    fun holdFocus(c: Context): Boolean {
        if (focusHeld) return true
        val am = c.getSystemService(AudioManager::class.java) ?: return false
        val req = android.media.AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA)
                .setContentType(android.media.AudioAttributes.CONTENT_TYPE_MUSIC).build())
            .setWillPauseWhenDucked(false).setAcceptsDelayedFocusGain(false)
            .setOnAudioFocusChangeListener { change -> focusHeld = change == AudioManager.AUDIOFOCUS_GAIN }
            .build()
        focusHeld = runCatching { am.requestAudioFocus(req) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED }.getOrDefault(false)
        focus = req
        return focusHeld
    }

    /** Audio focus given back (the Bridge stopping, or its own DAC switched off). */
    fun dropFocus(c: Context) {
        focus?.let { f -> runCatching { c.getSystemService(AudioManager::class.java)?.abandonAudioFocusRequest(f) } }
        focus = null; focusHeld = false
    }

    /** The rate Android's output for music runs at now: what the DAC is fed, whatever rate a track was given at. */
    fun outputRate(): Int = runCatching { AudioTrack.getNativeOutputSampleRate(AudioManager.STREAM_MUSIC) }.getOrDefault(0)

    @Volatile private var fedAt = 0L
    @Volatile private var fedFor = 0
    @Volatile private var fedWas = 0

    /**
     * The rate the DAC is fed for a track at [rate] (item 434): FiiO's own word on its output where said, else Android's
     * music output's (a direct output isn't that one); read at most every five seconds.
     */
    fun fedRate(rate: Int): Int {
        val now = android.os.SystemClock.elapsedRealtime()
        if (rate == fedFor && now - fedAt < 5000) return fedWas
        val f = OwnDacWays.saidRate(OwnDacWays.said(), rate).takeIf { it > 0 } ?: outputRate()
        fedFor = rate; fedAt = now; fedWas = f
        return f
    }

    /**
     * Whether Android's output follows a track's rate here (item 433), found once: a moment of silence played at
     * [rate] and the output's rate read while it plays. A FiiO R7 asked its own rate for every track and kept 44.1 kHz.
     */
    @Volatile var follows: Boolean? = null
        private set

    /** The output's rate while the silent track played (0 untried): said in Settings. */
    @Volatile var probedRate = 0
        private set

    /** The way the output followed, played by (item 434, OwnDacWays): null where none did, or untried. */
    @Volatile var way: OwnDacWays.Way? = null
        private set

    /** Every way tried, with what the output did: said in Settings and /dac.json. */
    @Volatile var tried: List<OwnDacWays.Tried> = emptyList()
        private set

    /**
     * [follows] found (item 434): every way an app may ask for a track tried with a moment of silence, the first float
     * way the output followed kept to play by; where none did, the rate the output stays at. Not while music plays.
     */
    fun probe() {
        val stuck = outputRate()
        val t = OwnDacWays.tryAll(rates)
        val w = OwnDacWays.chosen(t)
        // The way that followed, tried at every rate taken (UAPP's stopped at 192 kHz on an R7): those it reaches.
        // None followed: the first way at each rate above 192 kHz Android takes, which Android sends to a direct output
        // where there is one (its audio policy mixes nothing above 192 kHz).
        val each = if (w != null) rates.map { r -> OwnDacWays.attempt(w, r).also { Thread.sleep(150) } }
            else rates.filter { it > 192000 }.map { r -> OwnDacWays.attempt(OwnDacWays.WAYS[0], r).also { Thread.sleep(150) } }
        tried = t + each
        way = w
        reached = (each.filter { it.followed }.map { it.rate } + listOf(stuck).filter { it > 0 }).distinct().sorted()
        follows = if (t.all { it.error != null }) null else w != null
        probedRate = if (w != null) 0 else stuck
    }

    /** The rates the way played by reached the DAC at (item 434), the output's own among them; empty untried. */
    @Volatile var reached: List<Int> = emptyList()
        private set

    /** Found afresh at the next [probe] (Settings' Test again). */
    fun forget() { follows = null; probedRate = 0; way = null; tried = emptyList(); reached = emptyList() }

    /** The output followed a track at [asked] when it ran at that rate while it played. */
    fun followed(asked: Int, output: Int): Boolean = output == asked

    /**
     * What Mandarin is told this DAC takes (item 433): every rate Android takes where its output follows a track's
     * rate; where it doesn't, the one rate the output runs at, so Mandarin converts to it itself (better than Android's
     * resampler) and says so; where it is unknown, every rate, as before.
     */
    fun advertised(taken: List<Int>, follows: Boolean?, output: Int, reached: List<Int> = emptyList()): List<Int> = when {
        // Stays at one rate: that, and any rate above 192 kHz that reached the DAC all the same (item 434).
        follows == false && output > 0 -> (listOf(output) + reached.filter { it in taken }).distinct().sorted()
        // Followed (item 434): the rates the way reached the DAC at, Mandarin converting any other to the nearest.
        follows == true && reached.isNotEmpty() -> reached.filter { it in taken }.ifEmpty { taken }
        else -> taken
    }

    /** "44.1", "192": a rate in kHz as Mandarin writes it. */
    fun khz(rate: Int): String = if (rate % 1000 == 0) (rate / 1000).toString() else String.format(java.util.Locale.ROOT, "%.1f", rate / 1000.0)

    /** What an output is, in words, by Android's type for it. */
    fun kind(type: Int): String = when (type) {
        AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "speaker"
        AudioDeviceInfo.TYPE_BUILTIN_EARPIECE -> "earpiece"
        AudioDeviceInfo.TYPE_WIRED_HEADPHONES -> "headphones"
        AudioDeviceInfo.TYPE_WIRED_HEADSET -> "headset"
        AudioDeviceInfo.TYPE_LINE_ANALOG -> "line out"
        AudioDeviceInfo.TYPE_LINE_DIGITAL -> "digital out"
        AudioDeviceInfo.TYPE_AUX_LINE -> "aux line"
        AudioDeviceInfo.TYPE_USB_DEVICE -> "USB device"
        AudioDeviceInfo.TYPE_USB_HEADSET -> "USB headset"
        AudioDeviceInfo.TYPE_USB_ACCESSORY -> "USB accessory"
        AudioDeviceInfo.TYPE_HDMI -> "HDMI"
        AudioDeviceInfo.TYPE_HDMI_ARC -> "HDMI ARC"
        29 -> "HDMI eARC"   // TYPE_HDMI_EARC (Android 12)
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> "Bluetooth"
        AudioDeviceInfo.TYPE_TELEPHONY -> "telephony"
        else -> "type $type"
    }

    /** Android's outputs here, each with the rates and encodings it says it takes (none said: any). */
    fun outputs(c: Context): JSONArray {
        val a = JSONArray()
        val am = c.getSystemService(AudioManager::class.java) ?: return a
        for (d in runCatching { am.getDevices(AudioManager.GET_DEVICES_OUTPUTS) }.getOrDefault(emptyArray())) {
            if (d.type == AudioDeviceInfo.TYPE_TELEPHONY || d.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) continue
            a.put(JSONObject().put("kind", kind(d.type)).put("name", d.productName?.toString() ?: "")
                .put("rates", JSONArray(d.sampleRates.sorted())).put("encodings", JSONArray(d.encodings.map(::encoding))))
        }
        return a
    }

    private fun encoding(e: Int): String = when (e) {
        AudioFormat.ENCODING_PCM_16BIT -> "pcm16"
        AudioFormat.ENCODING_PCM_FLOAT -> "float"
        AudioFormat.ENCODING_PCM_8BIT -> "pcm8"
        21 -> "pcm24"     // ENCODING_PCM_24BIT_PACKED (Android 12)
        22 -> "pcm32"     // ENCODING_PCM_32BIT (Android 12)
        else -> "enc$e"
    }

    /** The rates [takes] says yes to, in order; one it throws on, no. */
    fun ratesTaken(all: List<Int>, takes: (Int) -> Boolean): List<Int> = all.filter { runCatching { takes(it) }.getOrDefault(false) }

    /** The rates Android takes from an app on this device, stereo float: asked once. */
    val rates: List<Int> by lazy {
        ratesTaken(RATES) { r -> AudioTrack.getMinBufferSize(r, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT) > 0 }
    }
}
