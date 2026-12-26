package com.musicd.server.android

import androidx.media3.common.C
import androidx.media3.common.Timeline
import androidx.media3.common.util.UnstableApi
import androidx.media3.common.util.Util
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.LoadControl
import androidx.media3.exoplayer.upstream.DefaultAllocator
import com.musicd.server.client.HeadStart

/**
 * The phone player's buffering, as it always was (up to [aheadMs] or [aheadBytes] held ahead, started on a second and a
 * half, three after a stall), with a head start for a Spotify track streamed away from home (bug list item 708,
 * [HeadStart]): the queue marks it "made" ([PhonePlayerService]'s items carry it in their extras), and [away] says
 * whether the phone is away now.
 */
@UnstableApi
internal class HeadStartLoadControl(aheadMs: Int, aheadBytes: Int, private val away: () -> Boolean) : DefaultLoadControl(
    DefaultAllocator(true, C.DEFAULT_BUFFER_SEGMENT_SIZE), aheadMs, aheadMs, 1_500, 3_000, aheadBytes, false,
    DefaultLoadControl.DEFAULT_BACK_BUFFER_DURATION_MS, DefaultLoadControl.DEFAULT_RETAIN_BACK_BUFFER_FROM_KEYFRAME
) {
    // Asked on the player's own thread only.
    private val window = Timeline.Window()
    private val period = Timeline.Period()

    override fun shouldStartPlayback(parameters: LoadControl.Parameters): Boolean {
        val item = parameters.timeline.takeUnless { it.isEmpty }?.let { t ->
            val at = t.getIndexOfPeriod(parameters.mediaPeriodId.periodUid)
            if (at == C.INDEX_UNSET) null else t.getWindow(t.getPeriod(at, period).windowIndex, window).mediaItem
        }
        val made = item?.mediaMetadata?.extras?.getBoolean("made") == true
        val streamed = item?.localConfiguration?.uri?.scheme?.startsWith("http") == true
        val need = HeadStart.needMs(made, streamed, made && streamed && away(), parameters.rebuffering)
            ?: return super.shouldStartPlayback(parameters)
        return Util.getPlayoutDurationForMediaDuration(parameters.bufferedDurationUs, parameters.playbackSpeed) >= need * 1000
    }
}
