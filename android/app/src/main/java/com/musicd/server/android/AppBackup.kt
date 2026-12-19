package com.musicd.server.android

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Backup & restore in the app (v0.6.14; one whole backup on the server since item 553).
 *
 * The app's own settings ([export], [import]): downloads, USB DAC, this phone's
 * DSP and volume levelling, the music and download folders. Never the server's
 * address, the sign-in, or what the app keeps for itself (its play queue for
 * the server, download records). Back up now sends them with the backup the
 * server makes; a restore that hands them back has them applied here.
 *
 * And one of the server's backups saved to a file on this phone ([download]),
 * where you choose (Android's own "save as").
 */
object AppBackup {
    private const val TAG = "AppBackup"

    // prefs file → the keys a person sets (and nothing the app keeps for itself).
    private val KEYS = mapOf(
        "musicd" to listOf("dsp", "replaygain", "usb_direct", "usb_volume", "usb_fixed", "usb_dsd", "usb_limit",
            "away_engine", "zone", "local_folder", "download_folder", "download_sub",
            // The server's address away from home (learned, or typed on the Tailscale screen), v0.6.16.
            "away_learned", "away_typed"),
        "downloads" to listOf("quality", "wifi_only", "limit_gb", "location", "auto_picks", "auto_aotd", "auto_recent",
            "away_quality", "cache_wifi", "cache_mobile", "cache_gb")
    )
    // Saved Android folder grants: kept only while this install still holds them.
    private val FOLDER_KEYS = setOf("local_folder", "download_folder")

    fun export(c: Context): JSONObject {
        val out = JSONObject()
        for ((file, keys) in KEYS) {
            val all = c.getSharedPreferences(file, Context.MODE_PRIVATE).all
            val o = JSONObject()
            for (k in keys) {
                val v = all[k] ?: continue
                val t = when (v) { is Boolean -> "b"; is Int -> "i"; is Long -> "l"; is Float -> "f"; is String -> "s"; else -> continue }
                o.put(k, JSONObject().put("t", t).put("v", v))
            }
            out.put(file, o)
        }
        return JSONObject().put("format", 1).put("version", BuildConfig.VERSION_NAME).put("prefs", out)
    }

    /** The app's settings from a backup; what couldn't be put back, said. */
    fun import(c: Context, app: JSONObject): JSONObject {
        val prefs = app.optJSONObject("prefs") ?: return JSONObject().put("ok", false)
        val held = runCatching { c.contentResolver.persistedUriPermissions.map { it.uri.toString() }.toSet() }.getOrDefault(emptySet())
        val chooseAgain = JSONArray()
        for ((file, keys) in KEYS) {
            val o = prefs.optJSONObject(file) ?: continue
            val e = c.getSharedPreferences(file, Context.MODE_PRIVATE).edit()
            for (k in keys) {
                if (!o.has(k)) { if (k !in FOLDER_KEYS) e.remove(k); continue }
                val x = o.getJSONObject(k)
                if (k in FOLDER_KEYS) {
                    val uri = x.optString("v")
                    if (uri.startsWith("content:") && uri !in held) { chooseAgain.put(k); continue }
                }
                when (x.optString("t")) {
                    "b" -> e.putBoolean(k, x.getBoolean("v"))
                    "i" -> e.putInt(k, x.getInt("v"))
                    "l" -> e.putLong(k, x.getLong("v"))
                    "f" -> e.putFloat(k, x.getDouble("v").toFloat())
                    "s" -> e.putString(k, x.getString("v"))
                }
            }
            e.apply()
        }
        // This phone's DSP, as restored, goes to the server with the next hello.
        if (prefs.optJSONObject("musicd")?.has("dsp") == true) Store.setDspPending(c, true)
        return JSONObject().put("ok", true).put("choose_again", chooseAgain)
    }

    fun fileName(): String = "mandarin-backup-" + SimpleDateFormat("yyyy-MM-dd-HHmm", Locale.ROOT).format(Date()) + ".tar.gz"

    private fun connect(c: Context, path: String): HttpURLConnection {
        val base = Store.active(c)?.baseUrl ?: throw IOException("No server")
        val token = Store.token(c) ?: throw IOException("Not signed in")
        Away.notBeforeVpn(c)   // the sign-in only where the server is: away, not before Tailscale is up (item 632)
        return (URL(base + path).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 10 * 60_000   // a whole database takes a while
            setRequestProperty("Authorization", "Bearer $token")
            setRequestProperty("User-Agent", "MusicDAndroid/${BuildConfig.VERSION_NAME}")
        }
    }

    private fun errorOf(conn: HttpURLConnection): String =
        runCatching { JSONObject(conn.errorStream.bufferedReader().readText()).optString("error") }.getOrNull()
            ?.takeIf { it.isNotBlank() } ?: "The server said ${conn.responseCode}"

    /** One of the server's backups ([id]) saved into [uri] on this phone (the app's Settings → Backup & restore, item 92). */
    fun download(c: Context, id: String, uri: Uri): JSONObject {
        val conn = connect(c, "/api/backup/download/" + URLEncoder.encode(id, "UTF-8"))
        try {
            if (conn.responseCode != 200) return JSONObject().put("ok", false).put("error", errorOf(conn))
            var bytes = 0L
            val out = c.contentResolver.openOutputStream(uri, "wt") ?: throw IOException("Couldn't write the file")
            out.use { o -> conn.inputStream.use { i -> bytes = i.copyTo(o, 64 * 1024) } }
            return JSONObject().put("ok", true).put("bytes", bytes)
        } finally { conn.disconnect() }
    }
}
