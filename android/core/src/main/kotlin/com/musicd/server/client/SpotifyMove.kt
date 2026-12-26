package com.musicd.server.client

import org.json.JSONObject

/**
 * Spotify in one room at a time (bug list item 707, the server's Connect/SpotifyOneRoom.cs). Spotify makes one track at
 * a time for an account, so a Spotify track played in one room while another played Spotify took the making from it,
 * both cut short. The server says so (409, spotify_elsewhere: the room playing it); the app asks whether to play it here
 * instead, and Yes asks again with move_spotify, that room stopped.
 */
object SpotifyMove {
    /** The room playing Spotify where [e] is the server saying so, else null. */
    fun room(e: Throwable?): String? = (e as? ServerClient.ServerException)?.spotifyElsewhere

    /** What the app asks. */
    fun question(room: String): String = "Spotify is playing in $room. Play it here instead?"
}

/** [inner]'s requests with move_spotify in each body: Spotify playing in another room stopped for this play. */
internal class SpotifyMoving(private val inner: Transport) : Transport {
    override fun json(method: String, path: String, body: JSONObject?, timeout: Int): JSONObject =
        inner.json(method, path, body?.let { JSONObject(it.toString()).put("move_spotify", true) }, timeout)
    override fun bytes(path: String, timeout: Int): ByteArray = inner.bytes(path, timeout)
    override fun upload(path: String, bytes: ByteArray, type: String, timeout: Int): JSONObject = inner.upload(path, bytes, type, timeout)
}
