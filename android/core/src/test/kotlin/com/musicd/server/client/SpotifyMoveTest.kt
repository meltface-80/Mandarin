package com.musicd.server.client

import com.sun.net.httpserver.HttpServer
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.net.InetSocketAddress

/**
 * Spotify in one room at a time (bug list item 707): the server's "Spotify is playing in Lounge" (409, spotify_elsewhere)
 * reaches the screen with the room's name, the app asks whether to play it here instead, and Yes asks again with
 * move_spotify, every play of it, as the server wants; nothing else sent differently.
 */
class SpotifyMoveTest {
    private lateinit var http: HttpServer
    private val bodies = ArrayList<JSONObject>()

    @Before fun start() {
        http = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        http.createContext("/") { ex ->
            val body = JSONObject(String(ex.requestBody.readBytes()).ifEmpty { "{}" })
            bodies += body
            val (code, out) = when {
                ex.requestURI.path == "/api/play" && !body.optBoolean("move_spotify") ->
                    409 to JSONObject().put("error", "Spotify is playing in Lounge").put("spotify_elsewhere", "Lounge")
                ex.requestURI.path == "/api/play-track" -> 409 to JSONObject().put("error", "That track is no longer on the album")
                else -> 200 to JSONObject().put("ok", true)
            }
            val b = out.toString().toByteArray()
            ex.sendResponseHeaders(code, b.size.toLong())
            ex.responseBody.use { it.write(b) }
        }
        http.start()
    }

    @After fun stop() = http.stop(0)

    private fun client() = ServerClient(ServerAddress("127.0.0.1", http.address.port), token = "tok")

    @Test fun spotify_playing_in_another_room_is_asked_and_moved_on_yes() {
        val said = runCatching { client().playAlbum(7, "Spotify Album", "An Artist", "PHONE_2", "play_now") }.exceptionOrNull()
        assertEquals("Spotify is playing in Lounge", said?.message)
        assertEquals("Lounge", SpotifyMove.room(said))
        assertEquals("Spotify is playing in Lounge. Play it here instead?", SpotifyMove.question("Lounge"))
        assertFalse(bodies.last().has("move_spotify"))

        // Yes: asked again with move_spotify, the rest of it as it was.
        assertTrue(client().movingSpotify().playAlbum(7, "Spotify Album", "An Artist", "PHONE_2", "play_now").optBoolean("ok"))
        assertTrue(bodies.last().getBoolean("move_spotify"))
        assertEquals("PHONE_2", bodies.last().getString("zone_or_output_id"))
        assertEquals(7, bodies.last().getLong("offset"))
    }

    @Test fun any_other_refusal_is_said_as_ever_with_nothing_to_ask() {
        val said = runCatching { client().playTrack(7, 1, "Song", "Album", "Artist", "PHONE_2", "play_now") }.exceptionOrNull()
        assertEquals("That track is no longer on the album", said?.message)
        assertNull(SpotifyMove.room(said))
        assertNull(SpotifyMove.room(IllegalStateException("x")))
    }
}
