package com.musicd.server.client

/**
 * What the phone's player does once a track's own tries are spent (item 633). The first time, it waits for the
 * server, and starts the track again when the server answers (the server updating, the way to it lost). If that start
 * fails through its tries too, with the server answering, the track itself is the trouble (a file the server can't
 * read, say): it is skipped, rather than started again with every answer from the server, for ever. While the server
 * doesn't answer, it waits, however long. Main thread only.
 */
class TrackGiveUp {
    enum class Next { WAIT, SKIP }

    /** The track the player started again once the server answered; null when none is. */
    private var resumedFor: String? = null

    /** The server answered and the player starts [track] again. */
    fun resumed(track: String?) { resumedFor = track }

    /** The track playing played: its next trouble is new. */
    fun played() { resumedFor = null }

    /** [track]'s tries are spent: [Next.SKIP] when it was started again and the server answers now, else [Next.WAIT]. */
    fun spent(track: String?, serverAnswers: Boolean): Next =
        if (track != null && track == resumedFor && serverAnswers) { resumedFor = null; Next.SKIP } else Next.WAIT
}
