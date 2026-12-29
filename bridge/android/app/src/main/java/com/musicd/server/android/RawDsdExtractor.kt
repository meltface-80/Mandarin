package com.musicd.server.android

import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.util.UnstableApi
import androidx.media3.extractor.Extractor
import androidx.media3.extractor.ExtractorInput
import androidx.media3.extractor.ExtractorOutput
import androidx.media3.extractor.PositionHolder
import androidx.media3.extractor.SeekMap
import androidx.media3.extractor.TrackOutput
import com.musicd.server.client.MadeLevels

/**
 * DSD in Mandarin's continuous stream (item 726), as Roon sends DSD to its endpoints: a run of DSD's bits alone, out of
 * their files on the server, one track on into the next while they are of one rate, with no header to say what they
 * are; its address says it after "#dsd=" ([Slim] puts it there from the strm: "…/4.pcm?s=…#dsd=2822400:2", as
 * Mandarin Bridge for Linux hands its engine). They come in the shape [DsdExtractor] hands a DSF or DFF out in (the
 * channels' bytes in turn, the first bit of each its most significant), and go on as its samples do: to [DsdRenderer],
 * untouched, and so to the USB sink, which hands them to the DAC as native DSD or DoP. Each track is made up on the
 * server to a whole four bytes a channel, so the samples are whole 32-bit words of each channel, [DsdExtractor.CHUNK]
 * bytes at a time, timed from the bytes before them ([DsdWords]). The part after '#' never goes to the server. A run can't be
 * sought within; Mandarin makes it again. Its format's id names the run (MadeLevels.RUN and its serial), so [CutSink]
 * knows it; Mandarin makes no volume in DSD (the DAC's own). Let go of from one of its frames on (item 741: RunCuts; a
 * frame here a byte of each channel), it reads no further than that frame and ends there, so ExoPlayer goes on into
 * the run given after it.
 */
@UnstableApi
class RawDsdExtractor(private val rate: Int, private val channels: Int, private val serial: Int? = null) : Extractor {
    companion object {
        private val SAID = Regex("#dsd=([0-9]+):([1-8])$")

        /** The extractor for [uri]'s DSD, where its address says what it is; null for any other. */
        fun of(uri: Uri): RawDsdExtractor? {
            val m = SAID.find(uri.toString()) ?: return null
            val rate = m.groupValues[1].toIntOrNull()?.takeIf { it % (64 * 44100) == 0 || it % (64 * 48000) == 0 } ?: return null
            return RawDsdExtractor(rate, m.groupValues[2].toInt(), MadeLevels.serialIn(uri.toString()))
        }
    }

    private val target = DsdExtractor.CHUNK - DsdExtractor.CHUNK % (4 * channels)
    private lateinit var track: TrackOutput
    private var pending = 0
    private var frames = 0L   // bytes a channel handed out

    override fun sniff(input: ExtractorInput): Boolean = true

    override fun init(output: ExtractorOutput) {
        track = output.track(0, C.TRACK_TYPE_AUDIO)
        track.format(Format.Builder().setId(serial?.let { MadeLevels.RUN + it }).setSampleMimeType(DsdExtractor.MIME).setSampleRate(rate).setChannelCount(channels)
            .setAverageBitrate(rate * channels).setPeakBitrate(rate * channels).setMaxInputSize(target).build())
        output.endTracks()
        output.seekMap(SeekMap.Unseekable(C.TIME_UNSET))
    }

    override fun read(input: ExtractorInput, seekPosition: PositionHolder): Int {
        // Let go of from a frame on (item 741): the bytes it may still give past those given; null, all there are.
        val allowed = serial?.let { RunCuts.now.endOf(it) }?.let { ((it - frames) * channels).coerceAtLeast(0L) }
        val ask = if (allowed == null) target - pending else minOf((target - pending).toLong(), allowed - pending).toInt()
        val n = if (ask > 0) track.sampleData(input, ask, true) else C.RESULT_END_OF_INPUT
        val ended = n == C.RESULT_END_OF_INPUT || (allowed != null && pending + n >= allowed)
        if (n != C.RESULT_END_OF_INPUT) pending += n
        // Whole words only, a chunk at a time (all there is at the end, none past a cut); a part-word waits for the rest.
        val out = DsdWords.whole(pending, channels, allowed)
        if (out > 0 && (pending >= target || ended)) {
            track.sampleMetadata(DsdWords.timeUs(frames, rate), C.BUFFER_FLAG_KEY_FRAME, out, pending - out, null)
            frames += out / channels
            pending -= out
        }
        return if (ended) Extractor.RESULT_END_OF_INPUT else Extractor.RESULT_CONTINUE
    }

    override fun seek(position: Long, timeUs: Long) { pending = 0; frames = timeUs * rate / 8 / 1_000_000L }

    override fun release() {}
}
