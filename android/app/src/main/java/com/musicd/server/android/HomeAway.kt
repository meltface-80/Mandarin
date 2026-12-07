package com.musicd.server.android

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import com.musicd.server.client.Handover
import com.musicd.server.client.ServerClient
import java.util.concurrent.Executors

/*
 * The queue goes with the phone, home and away (bug list item 570, after Mallard's items 144 and 219-221; core
 * Handover.kt, the server's Playback/Handover.cs), as the owner sets it in Settings → Audio Devices (SettingsTransfer.kt).
 * Only the phone's network starts it: Away tells this as the phone leaves home or comes back. Leaving (and only when
 * the phone was on the home Wi-Fi a moment ago: opened already away, it takes nothing), the server is asked to put the
 * queue of the last zone that played on this phone, NOT PLAYING; coming home, to give the trip's list to the Default
 * Home Zone, NOT PLAYING, the phone stopped. What happens is the server's to decide, by the switches it keeps.
 */
internal object HomeAway {
    /** When the phone was last seen on the home Wi-Fi with the server answering there (Away's look). */
    @Volatile var homeAt = 0L
    @Volatile private var following = false
    /** The way last told: a second "away" (the way come up) is the same trip, not another. */
    @Volatile private var last: Boolean? = null
    private val work = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private const val TRIES = 24
    private const val AGAIN_MS = 5_000L

    /** Away's look at the way ([home]: on the home Wi-Fi, the server answering there): kept, and followed from now on. */
    fun look(c: Context, home: Boolean) {
        if (home) homeAt = System.currentTimeMillis()
        if (following) return
        following = true
        val app = c.applicationContext
        last = Store.isAway(app)
        Away.listen { away -> if (away != last) { last = away; work.execute { if (away) leave(app) else arrive(app) } } }
    }

    /** The room kept for home, the server's last resort: never this phone's own player. */
    private fun kept(c: Context): String? = Store.zone(c)?.takeIf { !it.equals(Store.phoneZone(c), ignoreCase = true) }

    /** Gone away: the last zone's queue asked for, as the way away comes up (a few tries); nothing when not just home. */
    private fun leave(c: Context) {
        if (Store.offlineMode(c)) return
        if (!Handover.leaving(homeAt, System.currentTimeMillis())) { AppLog.line("AWAY", "away, not just from home: no zone's queue taken"); return }
        homeAt = 0L
        val body = Handover.ask(kept(c))
        for (i in 0 until TRIES) {
            if (!Store.isAway(c)) return
            val j = runCatching { Store.client(c)?.post(Handover.TAKE, body, 30_000) }.getOrElse { e ->
                if (e is ServerClient.ServerException && e.status in 400..499) { AppLog.line("AWAY", "away: no zone's queue taken: ${e.message}"); return }
                null
            }
            if (j != null) {
                AppLog.line("AWAY", if (j.optBoolean("none")) "away: no zone's queue taken: ${j.optString("why")}"
                    else "away: ${j.optString("name")}'s queue (${j.optInt("count")} track(s)) on this phone, waiting for Play" + if (j.optBoolean("stopped")) "; the zone stopped and cleared" else "")
                return
            }
            Thread.sleep(AGAIN_MS)
        }
        AppLog.line("AWAY", "away: the server wasn't reached to take a zone's queue", anomaly = true)
    }

    /** Home again: the trip's list given to the home zone, or said to stay here when that zone is playing. */
    private fun arrive(c: Context) {
        if (Store.offlineMode(c)) return
        val body = Handover.ask(kept(c))
        for (i in 0 until TRIES / 4) {
            if (Store.isAway(c)) return
            val j = runCatching { Store.client(c)?.post(Handover.GIVE, body, 30_000) }.getOrElse { e ->
                if (e is ServerClient.ServerException && e.status in 400..499) {
                    AppLog.line("PHONE", "home: the phone's queue stayed on it: ${e.message}")
                    if (e.status == 409) main.post { Toast.makeText(c, Handover.stayed(e.message.orEmpty()), Toast.LENGTH_LONG).show() }
                    return
                }
                null
            }
            if (j != null) {
                AppLog.line("PHONE", if (j.optBoolean("none")) "home: ${j.optString("why")}; the phone's queue stays on it"
                    else "home: the phone's queue (${j.optInt("count")} track(s)) on ${j.optString("name")}, waiting for Play")
                return
            }
            Thread.sleep(AGAIN_MS)
        }
        AppLog.line("PHONE", "home: the server wasn't reached to give it the phone's queue", anomaly = true)
    }
}
