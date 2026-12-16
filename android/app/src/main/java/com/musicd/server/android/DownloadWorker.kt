package com.musicd.server.android

import android.content.Context
import android.util.Log
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.musicd.server.client.DownloadDirs
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Downloads one album: its details, its cover, then each track in turn.
 *
 * Run by WorkManager, so it waits for the network the settings ask for (Wi-Fi
 * only, by default), survives the app being closed, and is retried after a
 * failure. Each track goes to a .part file first and resumes from where it
 * stopped; only a complete file takes the track's real name.
 */
class DownloadWorker(context: Context, params: WorkerParameters) : Worker(context, params) {

    companion object {
        private const val TAG = "Downloads"
        /** Tries before a download gives up (WorkManager spaces them out, doubling: a few hours in all). */
        private const val MAX_TRIES = 12
        private const val KEY_ALBUM = "album"
        private const val KEY_QUALITY = "quality"
        private const val NOTIFICATION_ID = 7400

        private fun workName(id: Int) = "album-$id"

        /**
         * Queue an album. [title]/[artist] show in the list until the details
         * arrive. [auto]: for automatic downloads — an album you download
         * yourself is yours to keep, even if automatic downloads had it first.
         */
        fun enqueue(c: Context, id: Int, quality: String, title: String, artist: String, auto: Boolean = false) {
            val dir = DownloadStore.dirOf(c, id) ?: File(DownloadStore.target(c).dir, id.toString())
            val existing = DownloadStore.load(dir)
            if (existing == null || existing.quality != quality) {
                if (existing != null) dir.deleteRecursively()
                DownloadStore.save(dir, DownloadStore.Album(
                    id, title, artist, null, quality, null, "queued", null, emptyList(), System.currentTimeMillis(), auto
                ))
            } else {
                if (!auto) existing.auto = false
                if (existing.state != "done") { existing.state = "queued"; existing.error = null }
                DownloadStore.save(dir, existing)
                if (existing.state == "done") return
            }
            val s = DownloadStore.settings(c)
            val req = OneTimeWorkRequest.Builder(DownloadWorker::class.java)
                .setInputData(Data.Builder().putInt(KEY_ALBUM, id).putString(KEY_QUALITY, quality).build())
                .setConstraints(Constraints.Builder()
                    .setRequiredNetworkType(if (s.wifiOnly) NetworkType.UNMETERED else NetworkType.CONNECTED)
                    .build())
                .setBackoffCriteria(BackoffPolicy.LINEAR, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(c).enqueueUniqueWork(workName(id), ExistingWorkPolicy.REPLACE, req)
        }

        fun cancel(c: Context, id: Int) {
            WorkManager.getInstance(c).cancelUniqueWork(workName(id))
        }
    }

    private class Stop(message: String) : Exception(message)

    /** The album was removed while it downloaded (item 191). */
    private class Removed : Exception("removed")

    /** [a] written only while the album is still on the phone: one removed meanwhile is never brought back ([Removed]). */
    private fun keep(dir: File, a: DownloadStore.Album) { if (!DownloadDirs.whileKept(dir) { DownloadStore.save(dir, a) }) throw Removed() }

    private fun foregroundInfo(c: Context, title: String): androidx.work.ForegroundInfo {
        val nm = c.getSystemService(android.app.NotificationManager::class.java)
        nm.createNotificationChannel(android.app.NotificationChannel("downloads", "Downloads", android.app.NotificationManager.IMPORTANCE_LOW).apply { setShowBadge(false) })
        val n = android.app.Notification.Builder(c, "downloads")
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("Downloading to this phone")
            .setContentText(title)
            .setOngoing(true)
            .build()
        return if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.Q)
            androidx.work.ForegroundInfo(NOTIFICATION_ID, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else androidx.work.ForegroundInfo(NOTIFICATION_ID, n)
    }

    override fun doWork(): Result {
        val c = applicationContext
        val id = inputData.getInt(KEY_ALBUM, 0)
        val quality = inputData.getString(KEY_QUALITY) ?: DownloadStore.QUALITY_ORIGINAL
        val dir = DownloadStore.dirOf(c, id) ?: return Result.success()     // removed meanwhile
        // Offline mode: waits (tried again later) rather than reaching for the server.
        if (Store.offlineMode(c)) return Result.retry()
        Away.awaitWay(c); Away.ensureRoute(c)                         // home or away looked at first (item 158), then Tailscale up
        val server = Store.active(c) ?: return Result.retry()      // home, or Tailscale away
        val token = Store.token(c) ?: return Result.retry()
        var album = DownloadStore.load(dir) ?: return Result.success()
        // In the foreground, with a notification: Android stops quiet background
        // work after ten minutes, which cut big albums into stop-and-wait pieces.
        // (Refused when started from the background on newer Android: it then
        // carries on as before.)
        runCatching { setForegroundAsync(foregroundInfo(c, album.title)).get() }
            .onFailure { Log.i(TAG, "downloading without a notification: ${it.message}") }
        return try {
            if (album.tracks.isEmpty()) album = fetchDetails(server.baseUrl, token, id, quality, album, dir)
            album.state = "downloading"; album.error = null
            keep(dir, album)

            // Room for it, within the limit and on the disk.
            val remaining = album.tracks.filter { !it.done }.sumOf { it.size }
            val limit = DownloadStore.settings(c).limitGb.toLong() * 1024L * 1024L * 1024L
            if (limit > 0 && DownloadStore.usedBytes(c) + remaining > limit) {
                throw Stop("Over the ${DownloadStore.settings(c).limitGb} GB limit — remove something or raise the limit")
            }
            if (dir.usableSpace < remaining + 50L * 1024 * 1024) throw Stop("Not enough free space")

            val cover = File(dir, "cover.jpg")
            if (!cover.exists()) runCatching { fetch(server.baseUrl, token, artPath(album), cover) }

            for (t in album.tracks) {
                if (isStopped) return Result.retry()
                if (t.done && File(dir, t.fileName()).exists()) continue
                val path = "/api/download/t${t.id}?quality=$quality"
                // Opus is made by the server: a fresh start rather than the rest of a
                // file that may have been made again since (two halves of two encodes).
                fetch(server.baseUrl, token, path, File(dir, t.fileName()), resume = quality != DownloadStore.QUALITY_OPUS, size = t.size)
                t.done = true
                keep(dir, album)
            }
            // Its page, for the app's offline copy of MusicD.
            if (File(dir, "album.json").exists()) OfflineSite.savePage(c, id, dir)
            album.state = "done"
            keep(dir, album)
            Result.success()
        } catch (e: Removed) {
            // Nothing written back, nothing tried again; a page saved as it went, gone with it.
            if (!File(dir, "album.json").exists()) dir.deleteRecursively()
            Result.success()
        } catch (e: Stop) {
            album.state = "failed"; album.error = e.message
            DownloadDirs.whileKept(dir) { DownloadStore.save(dir, album) }
            Result.failure()
        } catch (e: Exception) {
            // Not for ever (item 158): after a dozen tries, spaced further and further apart, it's said and left.
            val last = runAttemptCount >= MAX_TRIES
            Log.i(TAG, "album $id: ${e.message} — " + if (last) "giving up" else "will try again")
            album.state = if (last) "failed" else "waiting"; album.error = e.message
            // Stopped because it was removed (item 191): left gone.
            if (!DownloadDirs.whileKept(dir) { DownloadStore.save(dir, album) }) return Result.success()
            if (last) Result.failure() else Result.retry()
        }
    }

    private var artUrl: String? = null
    private fun artPath(a: DownloadStore.Album) =
        artUrl?.let { Store.localize(applicationContext, it) } ?: "/api/image/${a.imageKey}?size=1200"

    private fun fetchDetails(base: String, token: String, id: Int, quality: String, old: DownloadStore.Album, dir: File): DownloadStore.Album {
        val c = open("$base/api/download/album?offset=$id&quality=$quality", token)
        try {
            if (c.responseCode == 404) throw Stop("That album is no longer in the library")
            if (c.responseCode != 200) throw IOException("HTTP ${c.responseCode}")
            val j = JSONObject(c.inputStream.bufferedReader().readText())
            artUrl = j.optString("art_url").takeIf { it.isNotEmpty() }
            val ts = j.getJSONArray("tracks")
            val a = DownloadStore.Album(
                id, j.optString("title", old.title), j.optString("artist", old.artist),
                if (j.isNull("year")) null else j.optInt("year"), quality,
                j.optString("image_key").takeIf { it.isNotEmpty() }, "downloading", null,
                (0 until ts.length()).map { i ->
                    val t = ts.getJSONObject(i)
                    DownloadStore.Track(
                        t.getLong("id"), t.optString("title"), t.optString("artist"), t.optInt("disc_no", 1),
                        if (t.isNull("track_no")) null else t.optInt("track_no"),
                        t.optDouble("duration", 0.0), t.optString("ext", "flac"), t.optLong("size"), false,
                        t.optJSONObject("replaygain")
                    )
                },
                old.addedAt,
                old.auto
            )
            keep(dir, a)
            return a
        } finally {
            c.disconnect()
        }
    }

    /**
     * GET to [dest] via a .part file, resuming a partial one ([resume]). Only
     * a file of the length the server said is kept: a connection cut short no
     * longer leaves a short track marked as downloaded (v0.5.57).
     */
    private fun fetch(base: String, token: String, pathOrUrl: String, dest: File, resume: Boolean = true, size: Long = -1) {
        val part = File(dest.parentFile, dest.name + ".part")
        if (!resume) part.delete()
        val have = if (part.exists()) part.length() else 0L
        val url = if (pathOrUrl.startsWith("http")) pathOrUrl else base + pathOrUrl
        val c = open(url, token)
        if (have > 0) c.setRequestProperty("Range", "bytes=$have-")
        try {
            val code = c.responseCode
            if (code == 404) throw Stop("A track is no longer in the library — remove this album and download it again")
            if (code == 401) throw Stop("This phone was signed out of Mandarin — sign in again, then download it again")
            // The part already whole, or longer than the track is now (item 158: asked again and again, for ever): started afresh.
            if (code == 416) { part.delete(); throw IOException("HTTP 416") }
            if (code != 200 && code != 206) throw IOException("HTTP $code")
            // The rest of a file that has changed since the part began (another size): started afresh, never two joined.
            val total = c.getHeaderField("Content-Range")?.substringAfterLast('/')?.toLongOrNull()
            if (code == 206 && size > 0 && total != null && total != size) { part.delete(); throw IOException("the track changed on the server") }
            val append = code == 206 && have > 0
            val expected = c.contentLengthLong   // -1 when the server doesn't say
            var got = 0L
            c.inputStream.use { input ->
                FileOutputStream(part, append).use { out ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        if (isStopped) throw IOException("stopped")
                        val n = input.read(buf)
                        if (n < 0) break
                        out.write(buf, 0, n)
                        got += n
                    }
                }
            }
            // Cut short: what came is kept to resume from (or dropped, not resuming), never taken as the track.
            if (expected >= 0 && got != expected) throw IOException("cut short (${got} of ${expected} bytes)")
            if (!part.renameTo(dest)) throw IOException("couldn't save ${dest.name}")
        } finally {
            c.disconnect()
        }
    }

    private fun open(url: String, token: String): HttpURLConnection {
        // The sign-in sent only where the server is (item 632): away, not before Tailscale is up. Refused, it is a
        // failed try, tried again as one.
        Away.notBeforeVpn(applicationContext)
        return (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 120_000   // a conversion on the server can take a while
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("User-Agent", "MusicDAndroid/${BuildConfig.VERSION_NAME}")
        }
    }
}
