package com.musicd.server.android

import androidx.media3.common.Format
import androidx.media3.common.util.UnstableApi
import androidx.media3.common.util.Util
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.ForwardingAudioSink
import com.musicd.server.client.MadeLevels
import java.nio.ByteBuffer

/**
 * The outermost of the Bridge's sinks (item 741): a run of Mandarin's PCM let go of from one of its frames on
 * ([RunCuts]) hands nothing from that frame on to the sinks after it, and so to the DAC; what ExoPlayer read of it
 * past that frame is taken and dropped, and the run given after it goes on from there, gapless. Its frames are counted
 * from the run's start as they are handed on (its format's id names it, as for the volume: MadeLevels), a tenth of a
 * second at most at a time, each part timed from where it is in the buffer (ExoPlayer hands on up to 32 of the
 * extractor's tenths at once), so a cut finds no more than that handed on ahead of what the sinks after it hold. A run
 * of DSD (item 726: RawDsdExtractor, DsdRenderer) the same, by its own frames, a byte of each channel at an eighth of
 * its DSD rate (four of them to each 32-bit word the sinks are handed; each track begins on a whole word, and so does
 * every part). Anything else goes through untouched.
 */
@UnstableApi
class CutSink(inner: AudioSink, private val cuts: RunCuts = RunCuts.now) : ForwardingAudioSink(inner) {
    private var run = -1            // the run being handed on, one of Mandarin's PCM; else -1
    private var frameBytes = 0
    private var rate = 0
    private var pending: ByteBuffer? = null   // the buffer being handed on, given again until it is all taken
    private var start = 0                      // ... where it began, and its own limit
    private var end = 0
    private var part = 0                       // ... the part of it being handed on: from, to (-1: the next to be worked out)
    private var partEnd = -1

    override fun configure(inputFormat: Format, specifiedBufferSize: Int, outputChannels: IntArray?) {
        // The run its format's id names (as RawPcmExtractor names it), whatever its volume.
        val serial = inputFormat.id?.takeIf { it.startsWith(MadeLevels.RUN) }?.substring(MadeLevels.RUN.length)?.toIntOrNull() ?: -1
        if (serial != run) { run = serial; if (serial >= 0) cuts.begun(serial) }
        val dsd = DsdRenderer.isDsd(inputFormat)
        frameBytes = if (serial >= 0 && dsd) inputFormat.channelCount
            else if (serial >= 0 && Util.isEncodingLinearPcm(inputFormat.pcmEncoding)) Util.getPcmFrameSize(inputFormat.pcmEncoding, inputFormat.channelCount) else 0
        rate = if (dsd) DsdRenderer.dsdRate(inputFormat) / 8 else inputFormat.sampleRate
        pending = null
        super.configure(inputFormat, specifiedBufferSize, outputChannels)
    }

    override fun handleBuffer(buffer: ByteBuffer, presentationTimeUs: Long, encodedAccessUnitCount: Int): Boolean {
        if (run < 0 || frameBytes <= 0 || rate <= 0) return super.handleBuffer(buffer, presentationTimeUs, encodedAccessUnitCount)
        if (buffer !== pending) { pending = buffer; start = buffer.position(); end = buffer.limit(); partEnd = -1 }
        while (true) {
            if (partEnd < 0) {
                part = buffer.position()
                val n = cuts.take(run, minOf((end - part) / frameBytes, (rate / 10).coerceAtLeast(1)))
                if (n == 0) { buffer.position(end); pending = null; return true }   // all of it handed on, or the rest past the cut: dropped
                partEnd = part + n * frameBytes
            }
            buffer.limit(partEnd)
            val at = presentationTimeUs + (part - start).toLong() / frameBytes * 1_000_000L / rate
            val taken = try { super.handleBuffer(buffer, at, encodedAccessUnitCount) } finally { buffer.limit(end) }
            if (!taken) return false
            buffer.position(partEnd)
            partEnd = -1
        }
    }

    override fun flush() { pending = null; super.flush() }
    override fun reset() { pending = null; super.reset() }
}
