package com.musicd.server.android

import android.content.Context
import com.musicd.server.client.ServerClient
import org.json.JSONObject

/** Plays made with no server (offline, downloads), sent once there is one: the phone's player, as it reaches the server. */
internal object OfflinePlays {
    fun send(c: Context, client: ServerClient) {
        val plays = DownloadStore.pendingPlays(c)
        if (plays.length() == 0) return
        runCatching {
            client.post("/api/phone/plays", JSONObject().put("plays", plays))
            DownloadStore.clearPlays(c, plays.length())
        }
    }
}
