package com.musicd.server.android

import android.content.Context
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.ForwardingAudioSink
import com.musicd.server.client.MadeLevels
import com.musicd.server.client.OpusGain
import com.musicd.server.client.PcmWords
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * The audio sink that plays through the app's USB driver (Stage 9.2).
 *
 * Sits under the DSP sink, so what arrives is float: the decoder's samples
 * untouched when the DSP is off (a 16- or 24-bit sample is exact in float),
 * or the DSP's output. With USB direct on and a DAC on the port that takes
 * the track's rate, the stream is opened on the DAC and every buffer is
 * packed to its depth and written to the driver; the position comes from the
 * frames the DAC has taken. Otherwise — switch off, no DAC, a rate it doesn't
 * take, the DAC gone mid-track — the buffers go to Android's track as before.
 *
 * DSD (Stage 9.3) arrives from DsdRenderer as 32-bit words of DSD bits, and
 * goes to the DAC natively — its DSD alternate setting, four (or two) bytes
 * of each channel in time order per slot — or as DoP, two bytes of DSD in
 * each 24-bit PCM sample under the alternating 0x05/0xFA marker, at a
 * sixteenth of the DSD rate. A DSD track the DAC can't be given is an error
 * the player sees ([DsdUnplayable]); the service then has the server send
 * it as PCM.
 *
 * Where a track goes on into one of another format (16/44.1 then 24/96, PCM then DSD), the stream is opened again at
 * the new one and given half a second of silence first (item 322), so the DAC settles at its new rate on nothing and
 * the music's first moment is heard whole, with no click as it locks: zeros, DSD's idle pattern, or DoP's under its
 * alternating markers. The position leaves the silence out.
 *
 * An Opus file's header gain (item 585: the server's +3 dB) comes with the format, not on the samples: given back here
 * by the volume, never past full scale (OpusGain). A DAC with its own volume has it raised by the gain as the track
 * reaches the DAC (the frames before it played first); one without, the software gain takes it on, as far as ×1.
 * With fixed volume it isn't given back. A sample still over full scale is held at it, and counted (PcmWords.clipped).
 *
 * A run whose volume Mandarin made in it (Mandarin Bridge for Android, item 727: MadeLevels; its format's id names it)
 * is handed to the DAC as it comes, the DAC's own volume at its top from when it reaches the DAC, as an Opus gain is
 * given; what the Bridge holds of it made at a level the slider has since moved from is scaled by the difference,
 * frame by frame from where Mandarin said, so a move is heard at once.
 */
@UnstableApi
class UsbAudioSink(private val inner: AudioSink, private val context: Context) : ForwardingAudioSink(inner) {

    /** A DSD track the DAC can't be given: a ConfigurationException the service recognises by its message. */
    object DsdUnplayable {
        fun make(why: String, f: Format) = AudioSink.ConfigurationException("DSD: $why", f)
        fun matches(t: Throwable) = t is AudioSink.ConfigurationException && t.message?.startsWith("DSD:") == true
    }

    @Volatile var usb = false
        private set
    /**
     * Whether the player is playing. ExoPlayer says play() once, when the
     * renderer starts, not again when the sink is configured for the next
     * track — so a stream opened then must be started here, as Android's own
     * sink restarts its track. Without this the ring filled and nothing played.
     */
    private var playing = false
    private var rate = 0            // the stream's rate on the DAC (frames per second it is fed)
    private var channels = 0
    private var subslot = 0
    private var mode = "pcm"        // pcm, dsd (native, time order), dsd_le (words reversed), dop
    private var dopMarker = 0x05
    private var startUs = 0L
    private var startSet = false
    private var playedAtStart = 0L
    private var drained = false
    private var out: ByteBuffer = ByteBuffer.allocateDirect(0)
    private var outFor: ByteBuffer? = null
    private var outPos = 0

    private var words = false       // PCM carried as 32-bit words (DspSink, takesWords), not as float
    private var settle: ByteBuffer? = null   // the silence still to go ahead of the music, at a change of format
    private var afterSilence = 0L            // the frames the DAC has taken once that silence is played
    @Volatile private var owed = 0.0         // the Opus header's gain of the stream being packed (item 585), in dB
    private var dacOwed = 0.0                // ... for the DAC's own volume, once it has taken [dacAt] frames
    private var dacAt = -1L
    private var madeRun = -1                 // the run being packed, where Mandarin made its volume (item 727); else -1
    private var madeFrames = 0L              // ... the frames of it packed
    private var madeOwed = false             // ... for the DAC's own volume (at its top), once it has taken [dacAt] frames

    private fun wantUsb(f: Format): Boolean =
        Store.usbDirect(context) && UsbDac.device() != null && f.sampleMimeType == MimeTypes.AUDIO_RAW &&
            (f.pcmEncoding == C.ENCODING_PCM_FLOAT || f.pcmEncoding == C.ENCODING_PCM_32BIT) &&
            f.channelCount == 2 && UsbDriver.streamFor(UsbDac.info(), f.sampleRate) != null

    /**
     * Would this PCM go to the DAC? Then DspSink carries it as left-justified 32-bit words (PcmWords), not as float,
     * so a 32-bit sample (an upsampled stream) reaches a 32-bit slot as it is: float holds 24 bits.
     */
    fun takesWords(f: Format): Boolean = wantUsb(f.buildUpon().setPcmEncoding(C.ENCODING_PCM_32BIT).build())

    override fun supportsFormat(format: Format): Boolean = getFormatSupport(format) != AudioSink.SINK_FORMAT_UNSUPPORTED
    override fun getFormatSupport(format: Format): Int = when {
        DsdRenderer.isDsd(format) -> if (dsdPlan(format) != null) AudioSink.SINK_FORMAT_SUPPORTED_DIRECTLY else AudioSink.SINK_FORMAT_UNSUPPORTED
        wantUsb(format) -> AudioSink.SINK_FORMAT_SUPPORTED_DIRECTLY
        else -> inner.getFormatSupport(format)
    }

    /** How this DSD format would go to the DAC: (mode, stream rate), or null when it can't. */
    private fun dsdPlan(f: Format): Pair<String, Int>? {
        if (!Store.usbDirect(context) || UsbDac.device() == null || f.channelCount != 2) return null
        val info = UsbDac.info() ?: return null
        val hz = DsdRenderer.dsdRate(f)
        val setting = Store.usbDsd(context)
        if (setting == "pcm") return null
        if (setting != "dop") {
            val s = UsbDriver.streamFor(info, hz / 32, true)
            if (s != null && s.subslot == 4) return Pair(if (setting == "native_le") "dsd_le" else "dsd", hz / 32)
            val s16 = UsbDriver.streamFor(info, hz / 16, true)
            if (s16 != null && s16.subslot == 2) return Pair(if (setting == "native_le") "dsd_le" else "dsd", hz / 16)
        }
        val p = UsbDriver.streamFor(info, hz / 16)
        if (p != null && p.bits >= 24) return Pair("dop", hz / 16)
        return null
    }

    override fun configure(inputFormat: Format, specifiedBufferSize: Int, outputChannels: IntArray?) {
        if (DsdRenderer.isDsd(inputFormat)) {
            val plan = dsdPlan(inputFormat) ?: run {
                if (usb) { UsbDriver.close(); usb = false }
                throw DsdUnplayable.make(if (!Store.usbDirect(context)) "USB direct is off" else if (UsbDac.device() == null) "no DAC on the port" else "the DAC doesn't take DSD${DsdExtractor.multiple(DsdRenderer.dsdRate(inputFormat))}", inputFormat)
            }
            val kind = if (plan.first == "dop") "dop" else "dsd"
            // The next track as the one playing (item 304): its stream kept, nothing of the last dropped, the DoP marker going on.
            owed = 0.0; dacAt = -1; madeRun = -1; madeOwed = false
            if (UsbDriver.owedDb != 0.0) UsbDriver.owe(0.0)
            if (mode == plan.first && keeps(kind, plan.second)) { drained = false; return }
            val probe = UsbDriver.streamFor(UsbDac.info(), plan.second, kind == "dsd") ?: throw DsdUnplayable.make("no stream", inputFormat)
            val sil = silence(kind, probe.channels * probe.subslot, probe.subslot)
            val change = usb
            UsbDriver.made = false   // DSD at the DAC's own volume
            if (!UsbDriver.open(context, plan.second, kind, sil)) {
                usb = false
                throw DsdUnplayable.make(UsbDriver.lastError ?: "the stream couldn't be opened", inputFormat)
            }
            usb = true; mode = plan.first; rate = plan.second; channels = 2
            subslot = UsbDriver.current?.subslot ?: 4
            dopMarker = 0x05
            startSet = false; drained = false; outFor = null
            if (change) settleWith(sil)
            if (playing) UsbDriver.play()
            return
        }
        if (wantUsb(inputFormat) && mode == "pcm" && keeps("pcm", inputFormat.sampleRate)) {
            // The next track at the rate playing (item 304): its stream kept, as Android's own sink keeps its track.
            words = inputFormat.pcmEncoding == C.ENCODING_PCM_32BIT
            drained = false
            // The DAC's volume takes the new track's gain as its first frame is heard: what is in the ring before it first.
            owed = OpusGain.db(inputFormat.initializationData.firstOrNull())
            dacOwed = owed; madeOwed = madeBy(inputFormat); dacAt = UsbDriver.played() + UsbDriver.pending()
            return
        }
        val change = usb
        owed = if (wantUsb(inputFormat)) OpusGain.db(inputFormat.initializationData.firstOrNull()) else 0.0
        UsbDriver.owedDb = owed; dacAt = -1   // set before the open, which sets the DAC's volume ahead of the first note
        if (wantUsb(inputFormat)) { madeOwed = madeBy(inputFormat); UsbDriver.made = madeOwed }
        if (wantUsb(inputFormat) && UsbDriver.open(context, inputFormat.sampleRate)) {
            usb = true; mode = "pcm"; words = inputFormat.pcmEncoding == C.ENCODING_PCM_32BIT
            rate = inputFormat.sampleRate; channels = inputFormat.channelCount
            subslot = UsbDriver.current?.subslot ?: 3
            startSet = false; drained = false; outFor = null
            if (change) settleWith(ByteArray(channels * subslot))
            if (playing) UsbDriver.play()
            // Android's track is left unconfigured: nothing goes to it.
            return
        }
        if (usb) { UsbDriver.close(); usb = false }
        inner.configure(inputFormat, specifiedBufferSize, outputChannels)
    }

    /** Whether [f] is a run Mandarin made its volume in: it is then [madeRun], counted from its start where it is new. */
    private fun madeBy(f: Format): Boolean {
        val serial = MadeLevels.serialOf(f.id) ?: -1
        if (serial != madeRun) { madeRun = serial; madeFrames = 0 }
        return serial >= 0
    }

    /**
     * Whether the stream open on the DAC is the one a track of [kind] at [rate] would open (item 304): the same DAC, its
     * rate and kind, alive. A track after another of the same kind goes on in it: opened again, the DAC was let go and
     * taken back between the two (35 ms on a FiiO R7, the DAC locking again to DSD256), the last of the track before
     * still in the ring dropped, and DoP's marker begun again on 0x05 whatever the last frame's was.
     */
    private fun keeps(kind: String, rate: Int): Boolean {
        val c = UsbDriver.current ?: return false
        return usb && c.kind == kind && c.rate == rate && c.device == UsbDac.device() && !UsbDriver.dead()
    }

    /**
     * Half a second of [frames] (a frame or two of silence, DoP's two under both markers, so it ends on 0xFA and the
     * music's first frame carries 0x05) to go to the DAC, just opened at a new format, ahead of the music.
     */
    private fun settleWith(frames: ByteArray) {
        val per = (channels * subslot).coerceAtLeast(1)
        val count = (rate / 2) / (frames.size / per) * (frames.size / per)
        val b = ByteBuffer.allocateDirect(count * per)
        while (b.remaining() >= frames.size) b.put(frames)
        b.flip()
        settle = b
        afterSilence = UsbDriver.played() + count
    }

    /** What the engine sends with nothing to play: DSD silence (0x69), or DoP frames of it under both markers. */
    private fun silence(kind: String, frameBytes: Int, slot: Int): ByteArray {
        if (kind == "dsd") return ByteArray(frameBytes) { 0x69 }
        val b = ByteArray(frameBytes * 2)
        var k = 0
        for (marker in intArrayOf(0x05, 0xFA)) for (ch in 0 until 2) {
            if (slot == 4) b[k++] = 0
            b[k++] = 0x69; b[k++] = 0x69; b[k++] = marker.toByte()
        }
        return b
    }

    override fun handleBuffer(buffer: ByteBuffer, presentationTimeUs: Long, encodedAccessUnitCount: Int): Boolean {
        if (!usb) return inner.handleBuffer(buffer, presentationTimeUs, encodedAccessUnitCount)
        if (UsbDriver.dead() || !UsbDriver.active) throw AudioSink.WriteException(-1, Format.Builder().setSampleRate(rate).build(), true)
        // The silence a change of format is given first, as the ring has room for it.
        settle?.let { sil ->
            val n = UsbDriver.write(sil, sil.position(), sil.remaining())
            if (n < 0) throw AudioSink.WriteException(n, Format.Builder().setSampleRate(rate).build(), true)
            sil.position(sil.position() + n)
            if (sil.hasRemaining()) return false
            settle = null
        }
        due()
        if (!startSet) { startUs = presentationTimeUs; playedAtStart = maxOf(UsbDriver.played(), afterSilence); startSet = true; if (playing) UsbDriver.play() }
        // The same buffer comes back until it is taken: packed once, written as the ring has room.
        if (outFor !== buffer) { if (mode == "pcm") pack(buffer) else packDsd(buffer); outFor = buffer; outPos = 0 }
        val n = UsbDriver.write(out, outPos, out.limit() - outPos)
        if (n < 0) throw AudioSink.WriteException(n, Format.Builder().setSampleRate(rate).build(), true)
        outPos += n
        if (outPos >= out.limit()) { buffer.position(buffer.limit()); outFor = null; return true }
        return false
    }

    private fun room(need: Int) {
        if (out.capacity() < need) out = ByteBuffer.allocateDirect(need).order(ByteOrder.LITTLE_ENDIAN)
        out.clear()
    }

    /**
     * The samples packed to the DAC's subslot, little-endian, left-justified (PcmWords): 32-bit words as they come, or
     * float as words at × 2³¹ — the scale DspSink made them with, so a 16- or 24-bit sample is its own word again.
     */
    private fun pack(buffer: ByteBuffer) {
        val samples = buffer.remaining() / 4
        room(samples * subslot)
        val src = buffer.duplicate().order(if (words) ByteOrder.LITTLE_ENDIAN else ByteOrder.nativeOrder())
        // 1 (the usual: a DAC with its own volume control, or fixed volume) leaves the samples untouched; a software
        // volume takes the Opus header's gain on, as far as ×1. A run Mandarin made its volume in: what the slider asks
        // over what it was made at, from frame to frame (exactly 1, untouched, where they are the same).
        val run = madeRun
        val slider = UsbDriver.softwareGain().toDouble()
        var gain = if (run >= 0) 1.0 else if (owed != 0.0 && UsbDriver.softwareVolume) OpusGain.software(slider, owed) else slider
        val ch = channels.coerceAtLeast(1)
        var until = Long.MAX_VALUE
        if (run >= 0) MadeLevels.gainAt(run, madeFrames).let { gain = it.first; until = it.second }
        for (i in 0 until samples) {
            if (run >= 0 && i % ch == 0 && madeFrames + i / ch >= until) MadeLevels.gainAt(run, madeFrames + i / ch).let { gain = it.first; until = it.second }
            val w = if (words) PcmWords.scaled(src.getInt(), gain) else PcmWords.of(src.getFloat().toDouble() * gain)
            PcmWords.put(out, w, subslot)
        }
        if (run >= 0) madeFrames += samples / ch
        out.flip()
    }

    /**
     * DSD from the renderer — the channels' bytes interleaved, each byte's
     * MSB the oldest bit — packed for the DAC:
     *   dsd     32-bit slots: L0 L1 L2 L3 R0 R1 R2 R3 (time order; 16-bit slots: L0 L1 R0 R1)
     *   dsd_le  the same words reversed: L3 L2 L1 L0 R3 R2 R1 R0
     *   dop     24-bit PCM frames (in the DAC's slot, left-justified): marker, L0, L1 — then R —
     *           the marker 0x05 on one frame and 0xFA on the next, two DSD bytes a frame.
     */
    private fun packDsd(buffer: ByteBuffer) {
        val src = buffer.duplicate()
        val n = src.remaining() - src.remaining() % 8
        when (mode) {
            "dop" -> {
                room(n / 4 * subslot)
                var i = 0
                while (i < n) {
                    // Four bytes a channel in: two DoP frames out.
                    for (half in 0 until 2) {
                        for (ch in 0 until 2) {
                            val b0 = src.get(src.position() + i + ch + half * 4)
                            val b1 = src.get(src.position() + i + ch + half * 4 + 2)
                            if (subslot == 4) out.put(0.toByte())
                            out.put(b1); out.put(b0); out.put(dopMarker.toByte())
                        }
                        dopMarker = if (dopMarker == 0x05) 0xFA else 0x05
                    }
                    i += 8
                }
            }
            else -> {
                val le = mode == "dsd_le"
                if (subslot == 2) {
                    room(n)
                    var i = 0
                    while (i < n) {
                        for (half in 0 until 2) for (ch in 0 until 2) {
                            val a = src.get(src.position() + i + ch + half * 4); val b = src.get(src.position() + i + ch + half * 4 + 2)
                            if (le) { out.put(b); out.put(a) } else { out.put(a); out.put(b) }
                        }
                        i += 8
                    }
                } else {
                    room(n)
                    var i = 0
                    while (i < n) {
                        for (ch in 0 until 2) {
                            if (le) for (k in 3 downTo 0) out.put(src.get(src.position() + i + ch + k * 2))
                            else for (k in 0 until 4) out.put(src.get(src.position() + i + ch + k * 2))
                        }
                        i += 8
                    }
                }
            }
        }
        out.flip()
    }

    /** The DAC's own volume given the Opus gain of the track reaching it, once the frames ahead of it are played. */
    private fun due() {
        if (dacAt >= 0 && UsbDriver.played() >= dacAt) {
            dacAt = -1
            if (UsbDriver.owedDb != dacOwed) UsbDriver.owe(dacOwed)
            if (UsbDriver.made != madeOwed) UsbDriver.heardMade(madeOwed)
        }
    }

    /**
     * Where the Opus header's gain of the track playing went, and how much of it (item 585), for the signal path:
     * [OpusGain.DAC], [OpusGain.SOFTWARE] or [OpusGain.NONE] (fixed volume); null when not playing to the DAC.
     */
    fun gainBack(): Pair<String, Double>? {
        if (!usb || mode != "pcm") return null
        return when {
            UsbDriver.hasVolume && !UsbDriver.fixed() -> OpusGain.DAC to UsbDriver.givenDb
            UsbDriver.softwareVolume -> UsbDriver.softwareGain().toDouble().let { g -> OpusGain.SOFTWARE to OpusGain.given(g, OpusGain.software(g, owed)) }
            else -> OpusGain.NONE to 0.0
        }
    }

    override fun play() { playing = true; if (usb) UsbDriver.play() else inner.play() }
    override fun pause() { playing = false; if (usb) UsbDriver.pause() else inner.pause() }
    override fun handleDiscontinuity() { if (usb) startSet = false else inner.handleDiscontinuity() }
    override fun playToEndOfStream() { if (usb) { UsbDriver.drain(); drained = true } else inner.playToEndOfStream() }
    override fun isEnded(): Boolean = if (usb) drained && UsbDriver.pending() == 0L else inner.isEnded()
    override fun hasPendingData(): Boolean = if (usb) UsbDriver.pending() > 0 else inner.hasPendingData()
    override fun getCurrentPositionUs(sourceEnded: Boolean): Long {
        if (!usb) return inner.getCurrentPositionUs(sourceEnded)
        if (!startSet || rate <= 0) return AudioSink.CURRENT_POSITION_NOT_SET
        // Frames the DAC has taken at the stream's own rate: with DoP that is twice the renderer's frames.
        due()
        val played = (UsbDriver.played() - playedAtStart).coerceAtLeast(0)
        return startUs + played * 1_000_000L / rate
    }
    override fun setVolume(volume: Float) { if (!usb) inner.setVolume(volume) }
    override fun flush() { if (dacAt >= 0) { dacAt = 0; due() }; if (usb) { UsbDriver.flush(); startSet = false; drained = false; outFor = null; settle = null; afterSilence = 0 } else inner.flush() }
    override fun reset() { if (dacAt >= 0) { dacAt = 0; due() }; if (usb) { UsbDriver.flush(); startSet = false; drained = false; outFor = null; settle = null; afterSilence = 0 } else inner.reset() }
    override fun release() { if (usb) { UsbDriver.close(); usb = false }; inner.release() }
}
