package com.musicd.server.android

import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.cache.ContentMetadata
import androidx.media3.exoplayer.DecoderReuseEvaluation
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.analytics.AnalyticsListener
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.ForwardingAudioSink
import com.musicd.server.client.CachePlan
import com.musicd.server.client.OpusGain
import com.musicd.server.client.PcmWords
import com.musicd.server.client.PhonePathReport
import com.musicd.server.client.phonePath
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.util.concurrent.Executors

/*
 * The phone says what it received and how it plays it (bug list item 583), for the server to check and say in the
 * phone's signal path (item 582: PhoneHeard.cs, PhonePath.cs). For the track playing: its id and form (the server's
 * Opus, or the file as it is), the bytes on the phone, and once the whole file is here its SHA-256 (the stream cache's
 * pieces in order, or the downloaded file); the decoder Media3 chose and the PCM it gives out (seen by [Seen], around the app's DspSink); for
 * Opus the header gain the decoder applies (the app's libopus applies OpusHead's, OpusDecoder → opusInit; Android's
 * own decoder isn't known to, so none is said for it) and the chain's mark in what the phone holds; the volume
 * levelling and DSP of the app's; and where the samples go: the app's USB driver at its rate and depth, or Android's
 * audio. Said once as the track starts, and again when the whole file is on the phone, never twice the same.
 * Since item 585 the app's libopus doesn't apply the header's gain: the phone says where it went (in float to
 * Android's audio, or by the USB DAC's volume, its own or the software one, or nowhere with fixed volume) and how much
 * of it; and, to a USB DAC, how many samples were held at full scale this track (PcmWords.clipped), looked at again
 * every half minute while it plays there.
 */
@OptIn(UnstableApi::class)
internal object SignalReport {
    private val main = Handler(Looper.getMainLooper())
    private val work = Executors.newSingleThreadExecutor { r -> Thread(r, "signal-report").apply { isDaemon = true } }
    /** The PCM reaching the sink: what the decoder gives out (DspSink.configure). */
    @Volatile private var pcm: Format? = null
    private var decoder: String? = null
    private var input: Format? = null
    @Volatile private var said: String? = null
    private var looks = 0
    private var look: Runnable? = null
    private var clipBase = 0L
    private var shaMemo: Pair<String, Pair<String, Long>>? = null   // the last whole file's SHA-256 and length, by its name and size (the worker's)

    /** The decoder's output format, from [Seen]: any thread. */
    fun decoded(f: Format) {
        pcm = f
        main.post { soon(1_500) }
    }

    /**
     * Around the app's sink: the PCM each track reaches it in (what the decoder gives out) noted, everything passed on.
     * Here, not in DspSink, which Mandarin Bridge builds too (bridge/driver-files.txt) and which has no report to make.
     */
    @OptIn(UnstableApi::class)
    class Seen(inner: AudioSink) : ForwardingAudioSink(inner) {
        override fun configure(inputFormat: Format, specifiedBufferSize: Int, outputChannels: IntArray?) {
            decoded(inputFormat)
            super.configure(inputFormat, specifiedBufferSize, outputChannels)
        }
    }

    /**
     * Watched from the player's start: [keyOf] a stream's name in the cache, [usb] the USB driver's "44100/24", [gain]
     * the levelling, [dsp] whether it runs, [back] where the USB sink gave an Opus header's gain back and how much.
     */
    fun watch(s: PhonePlayerService, player: ExoPlayer, keyOf: (String) -> String?, usb: () -> String?, gain: () -> Double?, dsp: () -> Boolean,
              back: () -> Pair<String, Double>?) {
        look = Runnable { look(s, player, keyOf, usb, gain, dsp, back) }
        player.addAnalyticsListener(object : AnalyticsListener {
            override fun onAudioDecoderInitialized(eventTime: AnalyticsListener.EventTime, decoderName: String, initializedTimestampMs: Long, initializationDurationMs: Long) {
                decoder = decoderName
                soon(1_500)
            }
            override fun onAudioInputFormatChanged(eventTime: AnalyticsListener.EventTime, format: Format, decoderReuseEvaluation: DecoderReuseEvaluation?) {
                input = format
                soon(1_500)
            }
        })
        player.addListener(object : Player.Listener {
            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                looks = 0
                clipBase = PcmWords.clipped
                soon(1_500)
            }
        })
    }

    private fun soon(ms: Long) {
        val r = look ?: return
        main.removeCallbacks(r)
        main.postDelayed(r, ms)
    }

    /* On the main thread: what the player says; then the files read and the report sent on the worker. */
    private fun look(s: PhonePlayerService, player: ExoPlayer, keyOf: (String) -> String?, usb: () -> String?, gain: () -> Double?, dsp: () -> Boolean,
                     back: () -> Pair<String, Double>?) {
        val item = player.currentMediaItem ?: return
        if (player.playbackState == Player.STATE_IDLE) return
        val uri = item.localConfiguration?.uri ?: return
        val file = uri.takeIf { it.scheme == "file" }?.path?.let(::File)
        val extras = item.mediaMetadata.extras
        val trackId = (if (file == null) CachePlan.trackIdOf(uri.toString()) else null)
            ?: extras?.takeIf { it.containsKey("track_id") }?.getLong("track_id") ?: return
        val key = if (file == null) keyOf(uri.toString()) ?: return else null
        val opus = if (file != null) file.name.endsWith(".opus", ignoreCase = true) else key!!.contains(":opus")
        val out = pcm
        val dec = decoder
        val head = input?.initializationData?.firstOrNull()
        val usbAt = PhonePathReport.usb(usb())
        val gainDb = gain()
        val dspOn = dsp()
        // The header's gain, where the app's libopus decodes it: in float to Android's audio, else as the USB sink gave it back.
        val headDb = if (opus && dec?.startsWith("libopus") == true) PhonePathReport.headerGainDb(head) else null
        val gainBack = headDb?.let { if (usbAt == null) OpusGain.FLOAT to it else back() }
        val clipped = if (usbAt != null) PcmWords.clipped - clipBase else 0L
        val n = ++looks
        work.execute {
            val held = runCatching { held(s, file, key) }.getOrNull() ?: return@execute
            val (bytes, whole, sha, start) = held
            val h = PhonePathReport.Heard(
                trackId = trackId, opus = opus, bytes = bytes, sha256 = sha,
                decoder = dec,
                pcm = out?.let { PhonePathReport.pcm(it.pcmEncoding, C.ENCODING_PCM_FLOAT, C.ENCODING_PCM_16BIT, C.ENCODING_PCM_24BIT, C.ENCODING_PCM_32BIT) },
                rate = out?.sampleRate?.takeIf { it > 0 } ?: 0,
                channels = out?.channelCount?.takeIf { it > 0 } ?: 0,
                // The gain the decoder applies: the app's libopus applies the header's; Android's own isn't known to.
                headerGainDb = headDb,
                made = if (opus && start != null) PhonePathReport.made(start) else null,
                gainDb = gainDb, usb = usbAt != null,
                outRate = usbAt?.first ?: out?.sampleRate?.takeIf { it > 0 } ?: 0,
                outBits = usbAt?.second ?: 0,
                dsp = dspOn,
                gainBy = gainBack?.first, gainBackDb = gainBack?.second, clipped = clipped,
            )
            val id = "$trackId|$opus|$sha|${h.decoder}|${h.pcm}|${h.usb}|${h.outRate}|${h.gainDb}|${h.dsp}|${h.gainBy}|${h.gainBackDb}|${h.clipped}"
            if (id != said) {
                val client = Store.client(s)
                if (client != null && !Store.offlineMode(s) && runCatching { client.phonePath(h) }.isSuccess) said = id
            }
            // Not all here yet, or playing to a USB DAC (its clips): looked at again, for ten minutes and half an hour at most.
            if ((!whole || usbAt != null) && n < 60) main.post { if (looks == n) soon(if (whole) 30_000 else 10_000) }
        }
    }

    private data class Held(val bytes: Long, val whole: Boolean, val sha: String?, val start: ByteArray?)

    /* What the phone holds of the track: its bytes, whether it is all here, its SHA-256 once it is, and its first 64 KB (an Opus file's tags). */
    private fun held(s: PhonePlayerService, file: File?, key: String?): Held? {
        if (file != null) {
            if (!file.isFile) return null
            val (sha, n) = sha256("${file.path}|${file.length()}|${file.lastModified()}") { sequenceOf({ FileInputStream(file) as InputStream }) }
            return Held(n, true, sha, first(sequenceOf({ FileInputStream(file) as InputStream })))
        }
        val sc = StreamCache.get(s)
        val len = ContentMetadata.getContentLength(sc.getContentMetadata(key!!))
        val have = sc.getCachedBytes(key, 0, if (len > 0) len else Long.MAX_VALUE).coerceAtLeast(0)
        val spans = sc.getCachedSpans(key).filter { it.isCached && it.file != null }.sortedBy { it.position }
        val parts = spans.asSequence().map { sp -> { FileInputStream(sp.file!!) as InputStream } }
        val start = runCatching { first(parts) }.getOrNull()
        val whole = len > 0 && have >= len
        if (!whole) return Held(have, false, null, start)
        val (sha, n) = sha256("$key|$len") { parts }
        // A piece gone between the look and the read: said again later, not said wrongly.
        return if (n == len) Held(n, true, sha, start) else Held(have, false, null, start)
    }

    /* The SHA-256 of a whole file, worked out once for [name]: the half-minute looks at a USB DAC's clips don't read it again. */
    private fun sha256(name: String, parts: () -> Sequence<() -> InputStream>): Pair<String, Long> =
        shaMemo?.takeIf { it.first == name }?.second ?: PhonePathReport.sha256(parts()).also { shaMemo = name to it }

    private fun first(parts: Sequence<() -> InputStream>): ByteArray {
        val buf = ByteArray(64 * 1024)
        var at = 0
        for (open in parts) {
            if (at >= buf.size) break
            open().use { s ->
                while (at < buf.size) {
                    val r = s.read(buf, at, buf.size - at)
                    if (r < 0) break
                    at += r
                }
            }
        }
        return buf.copyOf(at)
    }
}
