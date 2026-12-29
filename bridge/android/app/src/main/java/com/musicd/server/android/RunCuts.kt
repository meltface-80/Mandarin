package com.musicd.server.android

/**
 * The cut (item 741): Mandarin's word (mcut) that the Bridge let go of a run of its PCM from one of its frames on. The
 * queue edited in a track's last seconds finds the first of the track that was to follow it already held (the Bridge
 * holds 10 s, item 724); Mandarin says where in the run the track heard ends and gives the new next as a run of its
 * own. Kept here for the two places a run's samples pass: [RawPcmExtractor], which reads no further than that frame
 * and ends the run there, so ExoPlayer goes on into the run given after it; and [CutSink], the outermost of the
 * sinks, which hands nothing from that frame on to the DAC, for what ExoPlayer had read past it before it was said.
 * Too late (a frame from it on already handed on, or [margin] frames ahead of it), it says so, and nothing changes:
 * Mandarin then plays what was to follow from its start.
 */
class RunCuts {
    private val cuts = LinkedHashMap<Int, Long>()    // a run, the frame it is let go from
    private val given = LinkedHashMap<Int, Long>()   // a run, its frames handed on to the DAC's sinks so far

    /** Run [run] let go of from its [frame] on; false where it is too late: within [margin] frames of what is handed on. */
    @Synchronized fun cut(run: Int, frame: Long, margin: Long = 0): Boolean {
        if (frame < 0 || (given[run] ?: 0L) + margin > frame) return false
        cuts[run] = frame
        trim(cuts)
        return true
    }

    /** The frame run [run] is let go from; null where it isn't. */
    @Synchronized fun endOf(run: Int): Long? = cuts[run]

    /** Of the next [frames] frames of run [run], those that may be handed on (the ones before its cut), counted as handed on. */
    @Synchronized fun take(run: Int, frames: Int): Int {
        val had = given[run] ?: 0L
        val n = cuts[run]?.let { (it - had).coerceIn(0L, frames.toLong()).toInt() } ?: frames
        given[run] = had + n
        trim(given)
        return n
    }

    /** Run [run] begun at the sinks: nothing of it handed on yet. */
    @Synchronized fun begun(run: Int) { given.remove(run) }

    private fun trim(m: LinkedHashMap<Int, Long>) { while (m.size > 8) m.remove(m.keys.first()) }

    companion object {
        /** The Bridge's own. */
        val now = RunCuts()
    }
}
