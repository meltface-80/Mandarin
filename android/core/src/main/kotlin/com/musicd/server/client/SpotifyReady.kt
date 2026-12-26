package com.musicd.server.client

import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * A Spotify album's page opened (bug list item 713): the server told, so it makes the album's first track there and
 * then, and Play starts it at once, as a Qobuz track starts. Spotify gives no file, only its player's sound, seconds
 * after its player has started; made as the page opens, those seconds pass while the page is read. The server makes
 * nothing while a room plays Spotify, nor where Spotify Connect isn't set up.
 */
object SpotifyReady {
    const val PATH = "/api/spotify/ready"

    /** What is sent for [a]'s page opened: its offset, for a Spotify album; null for any other. */
    fun body(a: AlbumSummary): JSONObject? = if (a.source == "spotify") JSONObject().put("offset", a.offset) else null

    /**
     * [a]'s page opened: the server told by [post], on a thread of its own so the page never waits for it; nothing
     * sent for an album not Spotify's. Its answer and any failure are left unsaid: the play works as before without it.
     */
    fun opened(a: AlbumSummary, post: (String, JSONObject) -> Unit) {
        val b = body(a) ?: return
        thread(isDaemon = true, name = "spotify-ready") { runCatching { post(PATH, b) } }
    }
}
