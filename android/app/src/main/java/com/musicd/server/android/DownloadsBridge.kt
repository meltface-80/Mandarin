package com.musicd.server.android

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.util.Log
import android.widget.Toast
import com.musicd.server.client.CachePlan
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * The app's own screens' way to the phone's downloads (Settings → Downloads and its albums, an album's ⋯, Home's
 * Downloaded albums): read off the screen thread, each answer as JSON (core's DownloadSettings reads it). It began as
 * the page's bridge in the WebView (window.MusicdDownloads), which is gone (item 111); what only the page asked is gone
 * with it (item 648).
 *
 *   all()                     every album on the phone or on its way, newest first, and those away on a card that is out
 *   settings(), set(k, v)     the download settings, the places to save to, the space used; one changed
 *   cacheStatus(), clearCache()   the cache of tracks played on the phone
 *   chooseDownloadFolder(), forgetDownloadFolder(), allowAllFiles(), moveDownloads()   the download folder
 *   play(id), playLocal(key, index, kind)   a downloaded album, or the phone's own music, played on this phone
 *   download(id, title, artist), remove(id), retry(id), open()   from an album's ⋯ and the albums' list
 */
class DownloadsBridge(private val activity: Activity) {

    companion object {
        private val SETTINGS = Executors.newSingleThreadExecutor { r -> Thread(r, "downloads-settings").apply { isDaemon = true } }
    }

    fun all(): String {
        val a = JSONArray()
        for ((album, _) in DownloadAlbums.forPage(activity)) {
            a.put(JSONObject().put("id", album.id).put("state", album.state)
                .put("done", album.doneCount).put("total", album.tracks.size)
                .put("title", album.title).put("artist", album.artist).put("quality", album.quality)
                .put("bytes", album.totalBytes).put("auto", album.auto).put("error", album.error ?: "")
                .put("image_key", album.imageKey ?: ""))
        }
        // Albums in the music folder while its card is out: shown as away, not lost.
        val away = DownloadStore.awayAlbums(activity)
        for (i in 0 until away.length()) {
            val o = away.getJSONObject(i)
            a.put(JSONObject().put("id", o.optInt("id")).put("state", "away").put("done", o.optInt("total")).put("total", o.optInt("total"))
                .put("title", o.optString("title")).put("artist", o.optString("artist")).put("quality", o.optString("quality"))
                .put("bytes", o.optLong("bytes")).put("auto", false).put("error", "").put("image_key", o.optString("image_key")))
        }
        return a.toString()
    }

    /** Android's "all files" access: the system page where it is granted. */
    fun allowAllFiles() { activity.runOnUiThread { (activity as? MainActivity)?.openAllFilesAccess() } }

    /** The download folder (v0.5.41): Android's folder picker, on its own; and forgotten. */
    fun chooseDownloadFolder() { activity.runOnUiThread { (activity as? MainActivity)?.pickDownloadFolder() } }

    fun forgetDownloadFolder() { DownloadStore.forgetDownloadFolder(activity) }

    /** Every downloaded album moved to the place chosen under Save to. */
    fun moveDownloads() { DownloadStore.moveAll(activity, DownloadStore.settings(activity).location) }

    fun settings(): String {
        val s = DownloadStore.settings(activity)
        val places = JSONArray()
        for (p in DownloadStore.places(activity)) {
            places.put(JSONObject().put("id", p.id).put("label", p.label).put("free", p.freeBytes))
        }
        // The music folder as a place to save to (v0.5.27): chosen or not, and
        // whether the app may write there yet; albums elsewhere than the
        // chosen place, for "Move all here"; a move under way.
        val access = DownloadStore.folderAccess(activity)
        val target = DownloadStore.target(activity)
        val elsewhere = DownloadStore.albums(activity).count { (a, dir) -> a.state == "done" && dir.parentFile?.canonicalPath != target.dir.canonicalPath }
        val mv = DownloadStore.moving
        return JSONObject()
            .put("quality", s.quality).put("location", s.location).put("wifiOnly", s.wifiOnly)
            .put("limitGb", s.limitGb).put("autoPicks", s.autoPicks).put("autoAotd", s.autoAotd)
            .put("autoRecent", s.autoRecent).put("awayQuality", s.awayQuality).put("places", places)
            .put("offlineMode", Store.offlineMode(activity))
            .put("folder", JSONObject().put("access", access).put("name", DownloadStore.folderName(activity) ?: "")
                .put("path", DownloadStore.folderPath(activity)?.path ?: "").put("chosen", access != "none"))
            .put("elsewhere", elsewhere)
            .put("moving", if (mv == null) JSONObject.NULL else JSONObject().put("to", mv.to).put("done", mv.done).put("total", mv.total).put("error", mv.error ?: ""))
            .put("used", DownloadStore.usedBytesQuick(activity))
            .put("cacheWifi", s.cacheWifi).put("cacheMobile", s.cacheMobile).put("cacheGb", s.cacheGb)
            .put("cacheChoices", JSONObject()
                .put("wifi", JSONArray(CachePlan.WIFI_CHOICES)).put("mobile", JSONArray(CachePlan.MOBILE_CHOICES))
                .put("gb", JSONArray(CachePlan.SIZE_CHOICES_GB)))
            .toString()
    }

    /** The cache of tracks played on the phone: {"used", "ahead", "wanted", "metered"}. */
    fun cacheStatus(): String {
        val a = PhonePlayerService.ahead
        return JSONObject().put("used", StreamCache.usedBytes(activity))
            .put("ahead", a.cached).put("wanted", a.wanted).put("metered", a.metered)
            .toString()
    }

    /**
     * [work] done off the main thread, after every change asked before it, then [after] on the main thread (item 640):
     * Clear cache deletes up to gigabytes, Wi-Fi only reads every album's file and a smaller cache trims it, and the
     * app stood still while they did. One thread for them all, so two changes made quickly end as the last one asked.
     */
    fun inTurn(work: (DownloadsBridge) -> Unit, after: () -> Unit) = SETTINGS.execute {
        runCatching { work(this) }.onFailure { Log.w("Downloads", "a change to Downloads' settings failed: ${it.message}") }
        activity.runOnUiThread(after)
    }

    fun clearCache() {
        StreamCache.clear(activity)
        PhonePlayerService.current?.fetchAheadSoon()
    }

    fun set(key: String, value: String) {
        val c = activity
        when (key) {
            "offlineMode" -> {
                Store.setOfflineMode(c, value == "true")
                activity.runOnUiThread { (activity as? MainActivity)?.offlineModeChanged() }
            }
            "quality" -> DownloadStore.setQuality(c, if (value == DownloadStore.QUALITY_OPUS) value else DownloadStore.QUALITY_ORIGINAL)
            "location" -> DownloadStore.setLocation(c, value)
            "wifiOnly" -> {
                DownloadStore.setWifiOnly(c, value == "true")
                // Downloads already waiting take the new rule now (mobile data, or Wi-Fi only).
                for ((a, _) in DownloadStore.albums(c)) if (a.state != "done")
                    DownloadWorker.enqueue(c, a.id, a.quality, a.title, a.artist, a.auto)
                AutoDownloads.reschedule(c)
            }
            "awayQuality" -> DownloadStore.setAwayQuality(c, if (value == DownloadStore.QUALITY_ORIGINAL) value else DownloadStore.QUALITY_OPUS)
            "limitGb" -> DownloadStore.setLimitGb(c, value.toIntOrNull() ?: 0)
            "cacheWifi" -> { DownloadStore.setCacheWifi(c, value.toIntOrNull() ?: CachePlan.WIFI_DEFAULT); PhonePlayerService.current?.fetchAheadSoon() }
            "cacheMobile" -> { DownloadStore.setCacheMobile(c, value.toIntOrNull() ?: CachePlan.MOBILE_DEFAULT); PhonePlayerService.current?.fetchAheadSoon() }
            "cacheGb" -> {
                val gb = CachePlan.pick(value.toIntOrNull() ?: 0, CachePlan.SIZE_CHOICES_GB, CachePlan.SIZE_DEFAULT_GB)
                DownloadStore.setCacheGb(c, gb)
                StreamCache.setLimit(c, gb)
            }
            "autoPicks" -> { DownloadStore.setAutoPicks(c, value == "true"); AutoDownloads.runNow(c) }
            "autoAotd" -> { DownloadStore.setAutoAotd(c, value == "true"); AutoDownloads.runNow(c) }
            "autoRecent" -> { DownloadStore.setAutoRecent(c, value.toIntOrNull() ?: 0); AutoDownloads.runNow(c) }
        }
    }

    fun play(albumId: Int) {
        activity.startService(Intent(activity, PhonePlayerService::class.java)
            .setAction(PhonePlayerService.ACTION_PLAY_LOCAL)
            .putExtra(PhonePlayerService.EXTRA_ALBUM, albumId)
            .putExtra(PhonePlayerService.EXTRA_INDEX, 0))
    }

    /** The phone's own music (LocalMusic): an album, index −1 for the whole of it, else that track; kind play_now | queue | add_next | shuffle. */
    fun playLocal(key: String, index: Int, kind: String) {
        activity.startService(Intent(activity, PhonePlayerService::class.java)
            .setAction(PhonePlayerService.ACTION_PLAY_PHONE)
            .putExtra(PhonePlayerService.EXTRA_KEY, key)
            .putExtra(PhonePlayerService.EXTRA_INDEX, index)
            .putExtra(PhonePlayerService.EXTRA_KIND, kind))
    }

    fun download(albumId: Int, title: String, artist: String) {
        activity.runOnUiThread { askQuality(albumId, title, artist) }
    }

    fun remove(albumId: Int) {
        activity.runOnUiThread {
            val a = DownloadStore.album(activity, albumId) ?: return@runOnUiThread
            AlertDialog.Builder(activity)
                .setTitle("Remove from this phone?")
                .setMessage("${a.title} — ${a.artist}\n\nIt stays in your library on the server.")
                .setPositiveButton("Remove") { _, _ ->
                    DownloadStore.removeInBackground(activity, listOf(albumId)) {
                        activity.runOnUiThread { Toast.makeText(activity, "Removed from this phone", Toast.LENGTH_SHORT).show() }
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }
    }

    /** Settings → Downloads' albums, the app's own (item 110; the app's old Downloads screen before). */
    fun open() {
        activity.runOnUiThread { NativeShell.nav?.navigate(com.musicd.server.client.ShellRoute.settings("downloads-albums")) }
    }

    /** A download that failed, tried again as it was asked for (item 110; the app's old Downloads screen had it). */
    fun retry(albumId: Int) {
        val a = DownloadStore.album(activity, albumId) ?: return
        DownloadWorker.enqueue(activity, a.id, a.quality, a.title, a.artist, a.auto)
    }

    private fun askQuality(albumId: Int, title: String, artist: String) {
        val options = arrayOf("Original — the files as they are", "Opus 256 kbps — about a tenth of the size")
        val values = arrayOf(DownloadStore.QUALITY_ORIGINAL, DownloadStore.QUALITY_OPUS)
        var chosen = values.indexOf(DownloadStore.settings(activity).quality).coerceAtLeast(0)
        val s = DownloadStore.settings(activity)
        val where = DownloadStore.target(activity).label + if (s.wifiOnly) " · on Wi-Fi" else ""
        AlertDialog.Builder(activity)
            .setTitle("Download to this phone")
            .setSingleChoiceItems(options, chosen) { _, which -> chosen = which }
            .setPositiveButton("Download") { _, _ ->
                DownloadWorker.enqueue(activity, albumId, values[chosen], title, artist)
                Toast.makeText(activity, "Downloading $title — $where", Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton("Cancel", null)
            .show()
    }
}
