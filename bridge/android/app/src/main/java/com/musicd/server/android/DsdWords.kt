package com.musicd.server.android

/**
 * A run of DSD's bits in Mandarin's continuous stream (item 726: [RawDsdExtractor]) handed on as whole 32-bit words of
 * each channel (four of its bytes; DoP's frames two of them), each track made up on the server to a whole word, and
 * timed by its bytes a channel (eight of its bits each).
 */
object DsdWords {
    /** Of [pending] bytes, the most that may go on as whole words of each of [channels], no more than [allowed] where it is said. */
    fun whole(pending: Int, channels: Int, allowed: Long?): Int {
        val usable = if (allowed != null) minOf(pending.toLong(), allowed).toInt() else pending
        return usable - usable % (4 * channels)
    }

    /** The time of the sample that begins [frames] bytes a channel into a run at DSD rate [rate] (2822400 for DSD64). */
    fun timeUs(frames: Long, rate: Int): Long = frames * 8 * 1_000_000L / rate
}
