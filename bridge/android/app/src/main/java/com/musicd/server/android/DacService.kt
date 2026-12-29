package com.musicd.server.android

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.Renderer as Media3Renderer
import androidx.media3.exoplayer.audio.AudioRendererEventListener
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.exoplayer.audio.ForwardingAudioSink
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.exoplayer.upstream.LoadErrorHandlingPolicy
import androidx.media3.extractor.DefaultExtractorsFactory
import androidx.media3.extractor.Extractor
import androidx.media3.extractor.ExtractorsFactory
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.InetAddress

/**
 * The Bridge: this device as a SlimProto player of Mandarin's (Slim.kt, item 315; before, a UPnP MediaRenderer),
 * playing what it is sent through Mandarin's USB driver and nothing else.
 *
 * ExoPlayer plays each URI with Mandarin's sinks under it — [DspSink] turning
 * every decode into float (the DSP off, no gain: untouched), [UsbAudioSink]
 * packing it for the DAC at the track's own rate and depth, or passing DSD
 * to it natively or as DoP. Where Mandarin's app would fall back to
 * Android's mixer (no DAC on the port, a format it doesn't take), this one
 * refuses ([UsbOnly]): the track stops with ERROR_OCCURRED and a reason on
 * the screen, and plays on by itself when a DAC is plugged in.
 *
 * What the DAC takes, with what plays now, is at /dac.json, which Mandarin reads (its port is in the Bridge's
 * SlimProto hello); a DAC plugged in or taken out, Mandarin is told by a hello again.
 *
 * A foreground service from its start to its stop, holding the device awake
 * ([Awake]) the whole time.
 */
@OptIn(UnstableApi::class)
class DacService : Service() {

    companion object {
        private const val TAG = "DacService"
        const val ACTION_TOGGLE = "com.musicd.usbdac.action.TOGGLE"
        const val ACTION_STOP = "com.musicd.usbdac.action.STOP"
        private const val CHANNEL = "player"
        private const val NOTIFICATION_ID = 1
        private const val AHEAD_MS = 10 * 1000
        private const val AHEAD_BYTES = 48 * 1024 * 1024
        private const val RETRIES = 40
        /** What [UsbOrOwn] says when there is no USB stream to play into, nor the device's own DAC. */
        const val NO_USB = "USB only"
        /** What [UsbOrOwn] says of a rate Android doesn't take from an app here (above 192 kHz on Android 10). */
        const val NO_OWN_RATE = "Not at this rate"
        /** What [UsbOrOwn] says of a rate the HDMI output doesn't take (item 551). */
        const val NO_HDMI_RATE = "Not at this rate over HDMI"
        private val PCM_RATES = listOf(44100, 48000, 88200, 96000, 176400, 192000, 352800, 384000, 705600, 768000)
        /** The containers Mandarin sends renderers, and the usual others, as MIME types. */
        private val CONTAINERS = listOf("audio/flac", "audio/x-flac", "audio/wav", "audio/x-wav", "audio/wave", "audio/aiff", "audio/x-aiff",
            "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/opus")
        private val DSD_MIMES = listOf("audio/x-dsf", "audio/x-dff", "audio/dsd", "audio/x-dsd")

        /** The own DAC's test running: once at a time across the service's starts (0.3.18 ran two at once on an R7). */
        private val probing = java.util.concurrent.atomic.AtomicBoolean(false)

        /** The running Bridge, for the screen to read. */
        @Volatile var current: DacService? = null
            private set

        fun start(c: Context) {
            val i = Intent(c, DacService::class.java)
            runCatching { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i) }
                .onFailure { Log.w(TAG, "could not start the player", it) }
        }

        fun stop(c: Context) { c.stopService(Intent(c, DacService::class.java)) }
    }

    internal val main = Handler(Looper.getMainLooper())
    lateinit var player: ExoPlayer
        private set
    lateinit var transport: Transport
        private set
    lateinit var slim: Slim
        private set
    private var http: HttpServer? = null
    @Volatile private var usbSink: UsbAudioSink? = null
    @Volatile private var ownSink: UsbOrOwn? = null
    @Volatile private var dopSink: OwnDopSink? = null
    @Volatile internal var running = false
    private var retries = 0
    /** Why the player can't play right now (no DAC, say); null while it can. */
    @Volatile var playerError: String? = null
        private set
    /** What the DAC is fed, recorded when Mandarin asks (/capture): the evidence for its bit-perfect check. */
    private val capture by lazy { Capture(File(cacheDir, "capture"), ::captureAbout) }
    /** The address the Bridge is at, or null off the network. */
    @Volatile var address: InetAddress? = null
        private set
    val ready: Boolean get() = ::player.isInitialized && ::transport.isInitialized && ::slim.isInitialized
    /** Playing through the USB driver right now: "rate/bits" the DAC is fed ("dsd64", "dop64"), else null. */
    fun usbNow(): String? = if (usbSink?.usb == true && UsbDriver.active) UsbDriver.describe() else null
    fun baseUrl(): String? = address?.let { "http://${it.hostAddress}:${Store.PORT}" }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        current = this
        running = true
        Awake.hold(this)
        Net.holdMulticast(this)
        channel()
        foreground(notification())
        UsbDac.listen(onUsb)
        UsbDac.start(this)
        // A receiver or TV on the HDMI port, or taken off it (item 551): Mandarin told afresh, as for a USB DAC.
        runCatching { getSystemService(android.media.AudioManager::class.java)?.registerAudioDeviceCallback(onOutputs, main) }
        buildPlayer()
        transport = Transport(main, player) { foreground(notification()); if (::slim.isInitialized) slim.changed() }
        player.addListener(transport.listener)
        slim = Slim(this, transport)
        startNetwork()
        probeOwn()
        main.postDelayed(heartbeat, 10_000)
        Log.i(TAG, "started")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (ready) when (intent?.action) {
            ACTION_TOGGLE -> if (player.isPlaying) player.pause() else if (transport.current != null) { if (player.playbackState == Player.STATE_IDLE) player.prepare(); player.play() }
            ACTION_STOP -> { stopSelf(); return START_NOT_STICKY }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        if (current === this) current = null
        running = false
        UsbDac.unlisten(onUsb)
        runCatching { getSystemService(android.media.AudioManager::class.java)?.unregisterAudioDeviceCallback(onOutputs) }
        main.removeCallbacksAndMessages(null)
        runCatching { if (::slim.isInitialized) slim.stop() }
        runCatching { http?.stop() }
        runCatching { player.release() }
        runCatching { capture.stop() }
        UsbDriver.close()
        OwnDac.dropFocus(this)
        Net.releaseMulticast()
        Awake.release()
        Log.i(TAG, "stopped")
        super.onDestroy()
    }

    // ------------------------------------------------------------ the player

    private fun buildPlayer() {
        val http = DefaultHttpDataSource.Factory()
            .setUserAgent("MandarinBridge/${BuildConfig.VERSION_NAME}")
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(5_000)
            .setReadTimeoutMs(8_000)
        // Mandarin's continuous PCM read with an hour's patience: it waits to be told the next track (item 322).
        val patient = DefaultHttpDataSource.Factory()
            .setUserAgent("MandarinBridge/${BuildConfig.VERSION_NAME}")
            .setConnectTimeoutMs(5_000)
            .setReadTimeoutMs(3_600_000)
        val usual = DefaultDataSource.Factory(this, http)
        val sources = DataSource.Factory { PatientDataSource(usual.createDataSource(), patient.createDataSource()) }
        // A transport for the stream Mandarin makes (item 724): 10 s held ahead of the DAC, no more (it was 5 minutes).
        val ahead = DefaultLoadControl.Builder()
            .setBufferDurationsMs(AHEAD_MS, AHEAD_MS, 1_500, 3_000)
            .setTargetBufferBytes(AHEAD_BYTES)
            .setPrioritizeTimeOverSizeThresholds(false)
            .build()
        val retrying = object : DefaultLoadErrorHandlingPolicy(RETRIES) {
            override fun getRetryDelayMsFor(info: LoadErrorHandlingPolicy.LoadErrorInfo): Long {
                val d = super.getRetryDelayMsFor(info)
                return if (d == C.TIME_UNSET) d else minOf(500L * info.errorCount, 2_000L)
            }
        }
        // Mandarin's sinks, as its app stacks them (PhonePlayerService), with UsbOnly where Android's track would be.
        val engine = DspEngine()
        val renderers = object : DefaultRenderersFactory(this) {
            override fun buildAudioSink(context: Context, enableFloatOutput: Boolean, enableAudioTrackPlaybackParams: Boolean): AudioSink =
                // A run's cut (item 741, CutSink) met first; then DSD as DoP to the device's own DAC (item 438), as float PCM on.
                CutSink(OwnDopSink(DspSink(UsbAudioSink(UsbOrOwn(DefaultAudioSink.Builder(context).setEnableFloatOutput(true)
                    // The device's own DAC played by the way its output followed (item 434, OwnDacWays).
                    .setAudioTrackProvider(OwnDacWays.provider()).build()).also { ownSink = it }, context).also { usbSink = it }, engine),
                    { r -> ownDopNow(r) }).also { dopSink = it })
            override fun buildAudioRenderers(context: Context, extensionRendererMode: Int, mediaCodecSelector: MediaCodecSelector,
                                             enableDecoderFallback: Boolean, audioSink: AudioSink, eventHandler: Handler,
                                             eventListener: AudioRendererEventListener, out: ArrayList<Media3Renderer>) {
                // DSD ahead of the rest: DsdExtractor's chunks to the USB sink as they are.
                out.add(DsdRenderer(eventHandler, eventListener, audioSink))
                super.buildAudioRenderers(context, extensionRendererMode, mediaCodecSelector, enableDecoderFallback, audioSink, eventHandler, eventListener, out)
            }
        }
            .setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_PREFER)
            .setEnableAudioFloatOutput(true)
        // DSF and DFF files are read by Mandarin's extractor; everything else by Media3's; Mandarin's continuous PCM
        // (item 322), its format on its address, by RawPcmExtractor; its DSD (item 726) by RawDsdExtractor.
        val extractors = object : ExtractorsFactory {
            override fun createExtractors(): Array<Extractor> = arrayOf<Extractor>(DsdExtractor()) + DefaultExtractorsFactory().createExtractors()
            override fun createExtractors(uri: android.net.Uri, responseHeaders: Map<String, List<String>>): Array<Extractor> =
                RawDsdExtractor.of(uri)?.let { arrayOf<Extractor>(it) } ?: RawPcmExtractor.of(uri)?.let { arrayOf<Extractor>(it) } ?: createExtractors()
        }
        player = ExoPlayer.Builder(this, renderers)
            .setLoadControl(ahead)
            .setMediaSourceFactory(DefaultMediaSourceFactory(this, extractors).setDataSourceFactory(sources).setLoadErrorHandlingPolicy(retrying))
            // No audio focus: the DAC is this device's only job, and nothing else's sound should pause it.
            .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), false)
            .setHandleAudioBecomingNoisy(false)
            .build()
        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) { if (isPlaying) { retries = 0; playerError = null } }
            override fun onPlayerError(error: PlaybackException) = afterError(error)
        })
    }

    /** Playing through this device's own DAC now (item 432, OwnDac.kt): it is on, no DAC is on the USB port, HDMI not chosen. */
    fun ownNow(): Boolean = UsbDac.device() == null && OwnDac.on(this) && !hdmiNow()

    /** Playing to a receiver or TV on the HDMI port now (item 551, Hdmi.kt): chosen under Play to, and there. */
    fun hdmiNow(): Boolean = Hdmi.on(this)

    /** Android's outputs changed (item 551): an HDMI sink came or went. */
    private val onOutputs = object : android.media.AudioDeviceCallback() {
        override fun onAudioDevicesAdded(added: Array<out android.media.AudioDeviceInfo>?) { if (added.orEmpty().any { Hdmi.isHdmi(it.type) }) usbChanged() }
        override fun onAudioDevicesRemoved(removed: Array<out android.media.AudioDeviceInfo>?) { if (removed.orEmpty().any { Hdmi.isHdmi(it.type) }) usbChanged() }
    }

    /**
     * Play to or Channels changed on Settings (item 551): Mandarin told afresh, and a track playing goes on from where it
     * is to the output now chosen.
     */
    fun playToChanged() {
        usbChanged()
        if (transport.current == null || !player.playWhenReady) return
        val pos = player.currentPosition
        player.stop(); player.seekTo(0, pos); playerError = null; retries = 0
        player.prepare(); player.playWhenReady = true
    }

    /** The own DAC's rates as Mandarin is told them (item 433/434): those the way played by reaches. */
    private fun ownRates(): List<Int> = OwnDac.advertised(OwnDac.rates, OwnDac.follows, OwnDac.probedRate, OwnDac.reached)

    /** DSD goes to the device's own DAC as DoP at [dopRate] (item 438): DoP on, the own DAC played, the rate reached. */
    fun ownDopNow(dopRate: Int): Boolean = ownNow() && Store.ownDop(this) && dopRate in ownRates()

    /**
     * What the device's own DAC is fed now, for Now Playing (main thread): the rate Android's output runs at, the track's
     * where Android resamples it to another (item 433), its depth as decoded (0 unsaid).
     */
    fun ownFeed(): NowPlaying.Feed? {
        // To HDMI (item 551): the track as it goes, its channels said ("5.1 · 24-bit / 96 kHz").
        if (hdmiNow()) ownSink?.playing?.let { h -> return NowPlaying.Feed(h.sampleRate, pcmBits(), channels = h.channelCount) }
        val f = ownSink?.playing?.takeIf { ownNow() } ?: return null
        // DSD as DoP (item 438): said as DSD, the way Now Playing says a USB DAC's DoP.
        dopSink?.multiple?.takeIf { it > 0 }?.let { m -> return NowPlaying.Feed(f.sampleRate, 24, dsd = m, dop = true) }
        val bits = pcmBits()
        val out = OwnDac.fedRate(f.sampleRate)
        return if (out > 0 && out != f.sampleRate) NowPlaying.Feed(out, bits, from = f.sampleRate) else NowPlaying.Feed(f.sampleRate, bits)
    }

    /** The track's depth as decoded (0 unsaid). */
    private fun pcmBits(): Int = when (player.audioFormat?.pcmEncoding) { C.ENCODING_PCM_16BIT -> 16; C.ENCODING_PCM_24BIT -> 24; C.ENCODING_PCM_32BIT, C.ENCODING_PCM_FLOAT -> 32; else -> 0 }

    /**
     * Whether Android's output follows a track's rate here, found once the device's own DAC is played (item 433): a
     * moment of silence, never while a track plays. Mandarin is then told what to send (a hello again).
     */
    private fun probeOwn() {
        if (!ownNow() || OwnDac.follows != null || (::player.isInitialized && player.isPlaying)) return
        // Once at a time: the start and a USB change both ask (0.3.17 tried twice at once on an R7).
        if (!probing.compareAndSet(false, true)) return
        Thread {
            // Audio focus first (item 435): a FiiO R7 lets the output follow by who holds it.
            Log.i(TAG, "own DAC: audio focus " + if (OwnDac.holdFocus(this)) "held" else "not granted")
            try { OwnDac.probe() } finally { probing.set(false) }
            for (t in OwnDac.tried) Log.i(TAG, "own DAC: ${t.way.words} at ${t.rate} Hz: " + (t.error ?: "Android's music output at ${t.output} Hz, FiiO's word ${t.fiio} Hz" + if (t.followed) ", followed" else ""))
            Log.i(TAG, "own DAC: " + (OwnDac.way?.let { "played by ${it.words}" } ?: "no way followed; the output stays at ${OwnDac.probedRate} Hz"))
            main.post { if (ready) { slim.rehello(); foreground(notification()) } }
        }.start()
    }

    /** Settings' Test again: whether the output follows, found afresh (not while a track plays). */
    fun probeOwnAgain(): Boolean {
        if (player.isPlaying) return false
        OwnDac.forget(); probeOwn(); return true
    }

    /**
     * Where Android's own track would be: nothing, but for this device's own DAC (item 432). Raw PCM is claimed, so a
     * track is decoded and reaches the USB sink as PCM; a coded format (FLAC itself) is not, so the decoder is never
     * bypassed. PCM the USB sink didn't take goes to Android's track only where the device's own DAC is played
     * ([ownNow]) at a rate Android takes from an app here, as float at the track's own rate, at full scale; anything
     * else (no DAC on the port, a rate it hasn't) is refused, so the track stops with a reason rather than playing
     * through a phone's mixer at its rate.
     */
    @UnstableApi
    private inner class UsbOrOwn(inner: AudioSink) : ForwardingAudioSink(inner) {
        /** What is going to the device's own DAC: the track's format as it was configured, null while nothing is. */
        @Volatile var playing: Format? = null
        override fun supportsFormat(format: Format) = format.sampleMimeType == MimeTypes.AUDIO_RAW
        override fun getFormatSupport(format: Format): Int =
            if (format.sampleMimeType == MimeTypes.AUDIO_RAW) AudioSink.SINK_FORMAT_SUPPORTED_WITH_TRANSCODING else AudioSink.SINK_FORMAT_UNSUPPORTED
        override fun configure(inputFormat: Format, specifiedBufferSize: Int, outputChannels: IntArray?) {
            playing = null
            // To the receiver or TV on the HDMI port (item 551): Android's output routed there, every channel as it is.
            val hdmi = if (hdmiNow()) Hdmi.find(this@DacService) else null
            if (hdmi != null) {
                if (inputFormat.sampleRate !in hdmi.rates) throw AudioSink.ConfigurationException(NO_HDMI_RATE, inputFormat)
                super.setPreferredDevice(hdmi.device)
                super.configure(inputFormat, specifiedBufferSize, outputChannels)
                super.setVolume(1f)
                playing = inputFormat
                return
            }
            super.setPreferredDevice(null)
            if (!ownNow()) throw AudioSink.ConfigurationException(NO_USB, inputFormat)
            if (inputFormat.sampleRate !in OwnDac.rates) throw AudioSink.ConfigurationException(NO_OWN_RATE, inputFormat)
            // Audio focus held as a track starts (item 435), taken back if another app had it since.
            OwnDac.holdFocus(this@DacService)
            super.configure(inputFormat, specifiedBufferSize, outputChannels)
            super.setVolume(1f)
            playing = inputFormat
        }
        // Full scale always: the device's own volume sets the level (a software volume would undo an MQA track).
        override fun setVolume(volume: Float) = super.setVolume(1f)
        override fun reset() { playing = null; super.reset() }
        override fun release() { playing = null; super.release() }
    }

    private fun afterError(error: PlaybackException) {
        Log.i(TAG, "playback stopped: ${error.errorCodeName}: ${error.cause?.message}")
        val causes = generateSequence<Throwable>(error) { it.cause }.toList()
        var format = false   // the track's format the DAC can't take: Mandarin may put back the Output that made it
        val why = when {
            // A DSD track the DAC couldn't be given as DSD: not a format for this DAC; the control point is told by the stop.
            causes.any { UsbAudioSink.DsdUnplayable.matches(it) } -> { format = true; "The DAC couldn't take this DSD: " + (causes.first { UsbAudioSink.DsdUnplayable.matches(it) }.message ?: "").removePrefix("DSD: ") }
            causes.any { it is AudioSink.ConfigurationException && it.message == NO_HDMI_RATE } ->
                { format = true; "${Hdmi.find(this)?.name ?: "HDMI"} doesn't take this rate" }
            causes.any { it is AudioSink.ConfigurationException && it.message == NO_OWN_RATE } ->
                { format = true; "${OwnDac.name()} takes up to ${OwnDac.khz(OwnDac.rates.maxOrNull() ?: 0)} kHz from an app" }
            causes.any { it is AudioSink.ConfigurationException && it.message == NO_USB } -> when {
                UsbDac.device() == null -> "No DAC on the USB port"
                UsbDac.info() == null -> "Allow the app to use the DAC"
                else -> { format = UsbDriver.lastError == null; UsbDriver.lastError ?: "The DAC doesn't take this track's format" }
            }
            else -> null
        }
        // The DAC gone or the network down are not the track's: Mandarin keeps the Output (Slim.kt's STMn error 1).
        if (why != null) { playerError = why; transport.failed(why, track = format); return }
        if (retries >= 4) { playerError = "Playback stopped: ${error.errorCodeName}"; transport.failed(playerError!!); return }
        // The network, most likely: tried again from where it was, a few times.
        val wasPlaying = player.playWhenReady
        retries++
        main.postDelayed({
            if (!running) return@postDelayed
            player.prepare()
            player.playWhenReady = wasPlaying
        }, 3000L * retries)
    }

    // ------------------------------------------------------------ the DAC

    private val onUsb: () -> Unit = { main.post { usbChanged() } }

    /**
     * The DAC came or went, or a USB setting changed: Mandarin told afresh what it takes (a hello again, Slim.kt),
     * and a track stopped for want of a DAC is started again from where it is.
     */
    fun usbChanged() {
        if (!ready) return
        slim.rehello()
        foreground(notification())
        // To HDMI (item 551): a track stopped for want of an output plays, whatever is on the USB port.
        if (hdmiNow()) { resume(); return }
        // No DAC on the port: a track playing to the USB DAC that went is stopped, never carried on through the device's own
        // output (item 432); one playing to the device's own DAC plays on, unless that was just switched off.
        if (UsbDac.device() == null) {
            val own = OwnDac.on(this)
            when {
                own && ownSink?.playing != null -> {}                        // playing to the device's own DAC: plays on
                own && usbSink?.usb != true -> { probeOwn(); resume() }       // just switched on: a track stopped for want of a DAC plays
                transport.current != null -> { player.stop(); UsbDriver.close() }   // the USB DAC went, or the own DAC was switched off
            }
            if (!own) OwnDac.dropFocus(this)
            return
        }
        if (UsbDac.info() == null) return
        resume()
    }

    /** A track stopped for want of a DAC started again from where it is, now there is one. */
    private fun resume() {
        if (transport.current == null || (playerError == null && player.playerError == null)) return
        val pos = player.currentPosition
        player.stop()
        player.seekTo(0, pos)
        playerError = null
        retries = 0
        player.prepare()
        player.playWhenReady = true
        transport.resumed()
    }

    /** The DAC as the Bridge advertises it: the PCM rates it takes, the depths, and the DSD it can be given the way the setting says. */
    class Caps(val rates: List<Int>, val bits: List<Int>, val dsd: List<Int>, val native: List<Int>, val dop: List<Int>)

    fun caps(): Caps? {
        // To HDMI (item 551): the rates the output takes, float carrying every depth; no DSD (Mandarin sends it as PCM).
        if (hdmiNow()) return Hdmi.find(this)?.takeIf { it.rates.isNotEmpty() }?.let { Caps(it.rates, OwnDac.BITS, emptyList(), emptyList(), emptyList()) }
        // No DAC on the USB port: this device's own, where it is played (item 432), as Android takes it from an app.
        // Where Android's output keeps one rate whatever a track's (item 433), that rate alone: Mandarin converts to it.
        // DoP on (item 438): the DSD multiples whose DoP rates it reaches, as DoP.
        if (UsbDac.device() == null) return if (OwnDac.on(this) && OwnDac.rates.isNotEmpty()) ownRates().let { r ->
            val dop = if (Store.ownDop(this)) OwnDop.multiples(r) else emptyList()
            Caps(r, OwnDac.BITS, dop, emptyList(), dop)
        } else null
        val info = UsbDac.info() ?: return null
        val rates = sortedSetOf<Int>()
        for (s in info.streams) if (s.pcm) { rates.addAll(s.rates); if (s.rates.isEmpty() && s.continuous == null) rates.addAll(info.clockRates) }
        for (s in info.streams) s.continuous?.let { c -> for (r in PCM_RATES) if (r in c[0]..c[1]) rates.add(r) }
        if (rates.isEmpty()) return null
        val bits = sortedSetOf<Int>(); for (s in info.streams) if (s.pcm) bits.add(s.bits)
        val (native, dop) = UsbDriver.dsdCaps(info)
        val dsd = when (Store.usbDsd(this)) { "pcm" -> emptyList(); "dop" -> dop; else -> (native + dop).distinct().sorted() }
        return Caps(rates.toList(), bits.toList(), dsd, native, dop)
    }

    /** ConnectionManager's Sink: what the DAC takes, as ProtocolInfo entries; the floor (44.1 and 48, 16-bit) with no DAC. */
    fun sink(): String {
        val c = caps()
        val entries = ArrayList<String>()
        val rates = c?.rates ?: listOf(44100, 48000)
        val deep = (c?.bits?.maxOrNull() ?: 16) >= 24
        for (r in rates) {
            entries.add("http-get:*:audio/L16;rate=$r;channels=2:*")
            if (deep) entries.add("http-get:*:audio/L24;rate=$r;channels=2:*")
        }
        for (m in CONTAINERS) entries.add("http-get:*:$m:*")
        if (c != null && c.dsd.isNotEmpty()) for (m in DSD_MIMES) entries.add("http-get:*:$m:*")
        return entries.joinToString(",")
    }

    /** /dac.json: the DAC, what it takes, and what it is being fed. */
    fun dacJson(): JSONObject {
        val c = caps()
        val d = UsbDac.device()
        val info = UsbDac.info()
        val o = JSONObject().put("model", Transport.MODEL).put("version", BuildConfig.VERSION_NAME).put("mandarin", BuildConfig.MANDARIN_VERSION)
            .put("name", Store.friendlyName(this)).put("udn", Store.udn(this))
        val dac = JSONObject().put("attached", d != null).put("permission", info != null)
        if (d != null) dac.put("device", d.productName ?: "USB audio device").put("manufacturer", d.manufacturerName ?: JSONObject.NULL).put("vendor_id", d.vendorId).put("product_id", d.productId)
        // A receiver or TV on the HDMI port (item 551): the channels Mandarin sends (Channels's, else what it says), its level its own.
        val hdmi = if (hdmiNow()) Hdmi.find(this) else null
        if (hdmi != null) dac.put("hdmi", true).put("device", hdmi.name).put("channels", Hdmi.channelsOf(this, hdmi))
            .put("hdmi_channels_said", hdmi.said).put("hdmi_channels", Store.hdmiChannels(this))
            .put("volume_control", false).put("fixed", true).put("output", "hdmi")
        // This device's own DAC (item 432): its volume the device's own, so Mandarin's is fixed; Android's output.
        else if (d == null && c != null) dac.put("own", true).put("device", OwnDac.name()).put("manufacturer", Build.MANUFACTURER ?: JSONObject.NULL)
            .put("volume_control", false).put("fixed", true).put("output", "android").put("android_outputs", OwnDac.outputs(this))
            .put("output_rate", OwnDac.outputRate()).put("follows", OwnDac.follows ?: JSONObject.NULL)
            .put("way", OwnDac.way?.key ?: JSONObject.NULL).put("focus", OwnDac.focusHeld).put("ways_tried", OwnDacWays.json(OwnDac.tried))
        if (info != null && hdmi == null) dac.put("uac", info.uac).put("speed", info.speed).put("volume_control", info.volumeControl).put("fixed", UsbDriver.fixed(this))
            .put("dsd_mode", Store.usbDsd(this))
        if (c != null) dac.put("rates", JSONArray(c.rates)).put("bits", JSONArray(takenBits(c.bits))).put("dac_bits", JSONArray(c.bits))
            .put("dsd", JSONArray(c.dsd)).put("dsd_native", JSONArray(c.native)).put("dsd_dop", JSONArray(c.dop))
        o.put("dac", dac)
        // Its volume settings, Mandarin's, as it was told them (item 727: MandarinVolume.kt).
        o.put("volume", MandarinVolume.json(this, info != null && hdmi == null))
        // A recording of what the DAC is fed, made when asked (Capture.kt): the server's bit-perfect check.
        o.put("capture", "/capture")
        o.put("capture_parts", true)   // a whole track recorded in parts, from the restart (item 286)
        // Which build it is, and that Mandarin can update it (POST /update, item 291): where that is.
        o.put("platform", "android").put("commit", BuildConfig.COMMIT).put("updates", true).put("update", Updater.json()).put("log", "/log")
        val s = UsbDriver.current
        val own = ownSink?.playing?.takeIf { ownNow() || hdmi != null }
        // To the device's own DAC: the rate Android's output runs at (item 433: what the DAC is fed), float words (32)
        // carrying the samples, never a software volume; untouched only where that is the track's own rate.
        val out = if (own != null && hdmi == null) OwnDac.fedRate(own.sampleRate) else 0
        val dopM = dopSink?.multiple ?: 0
        if (own != null) o.put("now", JSONObject().put("rate", if (out > 0) out else own.sampleRate).put("track_rate", own.sampleRate).put("bits", if (dopM > 0) 24 else 32)
            .put("kind", if (dopM > 0) "dop" else "pcm").put("dsd", dopM).put("transport", if (ready) transport.stateNow() else "STOPPED").put("volume", "fixed").put("level", 100)
            .put("untouched", if (out > 0) out == own.sampleRate else JSONObject.NULL).put("output", if (hdmi != null) "hdmi" else "android").put("channels", own.channelCount)
            .put("resampled_by", if (out > 0 && out != own.sampleRate) "android" else JSONObject.NULL))
        else o.put("now", if (s == null || !UsbDriver.active) JSONObject.NULL else JSONObject().put("rate", s.rate).put("bits", s.bits).put("kind", s.kind)
            .put("dsd", if (s.dsd) s.dsdMultiple else 0).put("transport", if (ready) transport.stateNow() else "STOPPED")
            // How the level is set and whether the samples reach the DAC untouched (item 287): the signal path says it as ours.
            // Made by Mandarin in the stream (item 727: MadeLevels), the DAC's own at its top: "server", at the slider's level.
            .put("volume", when { UsbDriver.made -> "server"; UsbDriver.fixed(this) -> "fixed"; s.info.volumeControl -> "dac"; else -> "software" })
            .put("level", if (UsbDriver.made) com.musicd.server.client.MadeLevels.percent() else UsbDriver.level())
            .put("untouched", if (UsbDriver.made) com.musicd.server.client.MadeLevels.percent() >= 100 else UsbDriver.softwareGain() == 1f)
            .put("stats", UsbDriver.stats() ?: JSONObject.NULL))
        return o
    }

    /**
     * The depths the Bridge takes (/dac.json's "bits", what Mandarin may send it): every one up to the DAC's widest
     * format, a shallower sample going to the DAC in that format. The DAC's own formats are "dac_bits".
     */
    private fun takenBits(dacBits: List<Int>): List<Int> {
        val widest = dacBits.maxOrNull() ?: return dacBits
        return (listOf(16, 24, 32).filter { it <= widest } + dacBits).distinct().sorted()
    }

    // ------------------------------------------------------------ the network


    private fun startNetwork() {
        address = Net.lanAddress()
        try {
            http = HttpServer(Store.PORT, ::route).also { it.start() }
        } catch (e: Exception) { Log.w(TAG, "http", e); playerError = "Couldn't open port ${Store.PORT}: ${e.message}" }
        slim.start()   // finds Mandarin and is played by it (Slim.kt)
    }

    private fun route(r: HttpServer.Request): HttpServer.Response {
        val path = r.path
        // Only JSON, and never from another site, may change it (item 352: Guard.kt).
        Guard.refused(r)?.let { return HttpServer.Response.text(403, JSONObject().put("error", it).toString(), "application/json") }
        when {
            path == "/dac.json" && r.method == "GET" -> return HttpServer.Response.text(200, dacJson().toString(2), "application/json")
            path == "/capture" || path.startsWith("/capture.") || path.startsWith("/capture/") -> return captureRoute(r, path)
            // Updated from Mandarin's Settings → Updates (item 291, Updater.kt): to the release {tag}.
            path == "/update" && r.method == "POST" -> {
                val tag = runCatching { JSONObject(String(r.body, Charsets.UTF_8)).optString("tag") }.getOrDefault("")
                val why = Updater.start(this, tag)
                return if (why == null) HttpServer.Response.text(202, Updater.json().toString(), "application/json")
                else HttpServer.Response.text(409, JSONObject().put("error", why).toString(), "application/json")
            }
            // Its volume settings, Mandarin's, told it (item 727: MandarinVolume.kt).
            path == "/api/volume" && r.method == "POST" -> {
                val why = MandarinVolume.set(this, String(r.body, Charsets.UTF_8), UsbDac.info() != null && !(hdmiNow() && Hdmi.find(this) != null))
                return if (why == null) HttpServer.Response.text(200, MandarinVolume.json(this, UsbDac.info() != null).toString(), "application/json")
                else HttpServer.Response.text(400, JSONObject().put("error", why).toString(), "application/json")
            }
            // Its log, for Mandarin's (items 291, 389: BridgeLog.kt).
            path == "/log" && r.method == "GET" -> return HttpServer.Response.text(200, BridgeLog.text(this), "text/plain; charset=utf-8")
            path == "/" && r.method == "GET" -> return HttpServer.Response.text(200, "${Store.friendlyName(this)} — ${Transport.MODEL} ${BuildConfig.VERSION_NAME}\n${transport.onMain { statusLine() }}\n\nA SlimProto player of Mandarin's; the DAC at /dac.json.\n", "text/plain; charset=\"utf-8\"")
        }
        return HttpServer.Response.text(404, "")
    }

    /** /capture (Capture.kt): start, ask, fetch, stop a recording of what the DAC is fed. */
    private fun captureRoute(r: HttpServer.Request, path: String): HttpServer.Response {
        val json = "application/json"
        return when {
            path == "/capture" && r.method == "POST" -> {
                if (UsbDac.info() == null) return HttpServer.Response.text(409, JSONObject().put("error", "no DAC on the port").toString(), json)
                val ask = runCatching { JSONObject(String(r.body, Charsets.UTF_8)) }.getOrDefault(JSONObject())
                if (!capture.start(ask.optInt("seconds", 30), ask.optInt("part", 0), ask.optBoolean("after_flush", false))) return HttpServer.Response.text(409, capture.status().put("error", "a capture is running").toString(), json)
                HttpServer.Response.text(202, capture.status().toString(), json)
            }
            path == "/capture" && r.method == "GET" -> HttpServer.Response.text(200, capture.status().toString(), json)
            path == "/capture" && r.method == "DELETE" -> { capture.stop(); HttpServer.Response.text(200, capture.status().toString(), json) }
            path == "/capture.wav" && r.method == "GET" && capture.wav.isFile -> HttpServer.Response.file(capture.wav, "audio/wav")
            path == "/capture.wav.json" && r.method == "GET" && capture.sidecar.isFile -> HttpServer.Response.file(capture.sidecar, json)
            // A recording in parts (item 286): part N, and once fetched, let go.
            else -> {
                val m = Regex("^/capture/(\\d+)(\\.wav(\\.json)?)?$").find(path) ?: return HttpServer.Response.text(404, "")
                val n = m.groupValues[1].toInt()
                when {
                    r.method == "GET" && m.groupValues[2] == ".wav" && capture.partWav(n).isFile -> HttpServer.Response.file(capture.partWav(n), "audio/wav")
                    r.method == "GET" && m.groupValues[2] == ".wav.json" && capture.partSidecar(n).isFile -> HttpServer.Response.file(capture.partSidecar(n), json)
                    r.method == "DELETE" && m.groupValues[2].isEmpty() && capture.drop(n) -> HttpServer.Response.text(200, capture.status().toString(), json)
                    else -> HttpServer.Response.text(404, "")
                }
            }
        }
    }

    /** What a capture says of where it was made, as it starts: the DAC, the DSD setting, the track and where in it. */
    private fun captureAbout(): JSONObject {
        val track = transport.onMain { JSONObject().put("uri", transport.current?.uri ?: JSONObject.NULL).put("position_ms", player.currentPosition) }
        return JSONObject().put("device", dacJson().optJSONObject("dac") ?: JSONObject()).put("dsd_setting", Store.usbDsd(this)).put("track", track)
    }

    // ------------------------------------------------------------ notification

    private val heartbeat = object : Runnable {
        override fun run() {
            foreground(notification())
            // The address may have come (Wi-Fi joined after the start) or changed: Mandarin is told in a hello again.
            val a = Net.lanAddress()
            if (a != null && a != address) { address = a; if (ready) slim.rehello() }
            if (running) main.postDelayed(this, 10_000)
        }
    }

    private fun channel() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, getString(R.string.channel_name), NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
    }

    private fun foreground(n: Notification) {
        runCatching {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
            else startForeground(NOTIFICATION_ID, n)
        }.onFailure { Log.w(TAG, "foreground", it) }
    }

    /** One line on what the Bridge is doing, for the notification and the screen. */
    fun statusLine(): String {
        val dac = UsbDac.info()?.name ?: if (ownNow()) OwnDac.name() else null
        return when {
            address == null -> "No network: Mandarin can't be reached"
            playerError != null -> playerError!!
            UsbDac.device() == null && !OwnDac.on(this) -> "No DAC on the USB port"
            UsbDac.device() != null && UsbDac.info() == null -> "Allow the app to use the DAC"
            !ready -> "Starting…"
            slim.server == null -> "Looking for Mandarin on the network…" + (dac?.let { " · $it" } ?: "")
            else -> when (transport.transportState()) {
                "PLAYING" -> "Playing" + (usbNow()?.let { " · USB $it" } ?: ownSink?.playing?.let { p -> OwnDac.fedRate(p.sampleRate).let { r -> if (r > 0 && r != p.sampleRate) " · ${OwnDac.khz(p.sampleRate)} → ${OwnDac.khz(r)} kHz (Android)" else " · ${OwnDac.khz(p.sampleRate)} kHz" } } ?: "") + (dac?.let { " · $it" } ?: "")
                "TRANSITIONING" -> "Loading…"
                "PAUSED_PLAYBACK" -> "Paused" + (dac?.let { " · $it" } ?: "")
                else -> "Ready" + (dac?.let { " · $it" } ?: "") + " · “${Store.friendlyName(this)}”, played by Mandarin at ${slim.server?.hostAddress}"
            }
        }
    }

    private fun notification(): Notification {
        if (!ready) return Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(getString(R.string.app_name)).setContentText("Starting…").setOngoing(true).build()
        val d = transport.current
        val title = d?.title?.takeIf { it.isNotBlank() } ?: getString(R.string.app_name)
        val sub = listOfNotNull(d?.artist?.takeIf { it.isNotBlank() }, d?.album?.takeIf { it.isNotBlank() }).joinToString(" — ")
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        fun act(action: String, label: String, code: Int): Notification.Action {
            val pi = PendingIntent.getService(this, code, Intent(this, DacService::class.java).setAction(action), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            return Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_notification), label, pi).build()
        }
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(title)
            .setContentText(if (sub.isNotEmpty()) "$sub · ${statusLine()}" else statusLine())
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(act(ACTION_TOGGLE, if (player.isPlaying) "Pause" else "Play", 1))
            .addAction(act(ACTION_STOP, "Stop the Bridge", 3))
            .build()
    }
}
