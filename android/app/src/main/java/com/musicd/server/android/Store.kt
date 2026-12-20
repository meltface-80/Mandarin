package com.musicd.server.android

import android.content.Context
import com.musicd.server.client.ReplayGain
import com.musicd.server.client.Route
import com.musicd.server.client.ServerAddress
import com.musicd.server.client.ServerClient

/**
 * What the app remembers: which server, this phone's sign-in to it, and the
 * last room. The sign-in token is kept per server, in the app's private
 * storage, and is dropped when the server changes.
 *
 * Away from home the same server is reached on its Tailscale address (see
 * [Away]); the sign-in is the same one, so it belongs to the home address.
 */
object Store {
    private const val PREFS = "musicd"
    private const val KEY_HOST = "host"
    private const val KEY_PORT = "port"
    private const val KEY_ZONE = "zone"
    private const val KEY_TOKEN = "token"
    private const val KEY_TOKEN_FOR = "token_for"
    private const val KEY_SETTINGS_KEPT = "settings_kept"
    private const val KEY_USER = "username"
    private const val KEY_AWAY_LEARNED = "away_learned"
    private const val KEY_AWAY_TYPED = "away_typed"
    private const val KEY_AWAY_NOW = "away_now"
    private const val KEY_DSP = "dsp"
    private const val KEY_LOCAL_FOLDER = "local_folder"

    fun server(context: Context): ServerAddress? {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val host = p.getString(KEY_HOST, null) ?: return null
        val port = p.getInt(KEY_PORT, ServerAddress.DEFAULT_PORT)
        return ServerAddress(host, port)
    }

    fun setServer(context: Context, address: ServerAddress) {
        // Another server: its id learnt afresh (item 158).
        if (server(context) != address) setServerId(context, null)
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(KEY_HOST, address.host)
            .putInt(KEY_PORT, address.port)
            .apply()
    }

    /**
     * The same server found at another address (item 667): its id and this phone's sign-in moved with it. [setServer]
     * alone forgot both, the sign-in being kept for one address, and the app went to its sign-in screen.
     */
    fun moveServer(context: Context, address: ServerAddress) {
        val token = token(context)
        val id = serverId(context)
        setServer(context, address)
        if (id != null) setServerId(context, id)
        if (token != null) setToken(context, token)
    }

    /**
     * The server picked on the connect screen and answering there (item 667): home, and the id it answers with now the
     * one kept. A kept id the server no longer answered with had the phone take its home server for another one, and go
     * away, to 127.0.0.1:34500, on its own Wi-Fi.
     */
    fun chooseServer(context: Context, address: ServerAddress, id: String?) {
        setServer(context, address)
        if (id != null) setServerId(context, id)
        setAway(context, false)
    }

    /** This phone's sign-in to the current server, or null. */
    fun token(context: Context): String? {
        val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val server = server(context)?.toString() ?: return null
        return if (p.getString(KEY_TOKEN_FOR, null) == server) p.getString(KEY_TOKEN, null) else null
    }

    fun username(context: Context): String? =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_USER, null)

    fun setToken(context: Context, token: String?, username: String? = null) {
        val e = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        if (token == null) { e.remove(KEY_TOKEN).remove(KEY_TOKEN_FOR); com.musicd.server.client.SettingsKept.forget() }
        else e.putString(KEY_TOKEN, token).putString(KEY_TOKEN_FOR, server(context)?.toString())
        if (username != null) e.putString(KEY_USER, username)
        e.apply()
    }

    /** The phone's DSP setting as the server last sent it (JSON), kept so it applies offline too. */
    fun dsp(context: Context): String? = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_DSP, null)
    /** The DSP setting was changed offline and the server hasn't had it yet. */
    fun dspPending(context: Context): Boolean = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("dsp_pending", false)
    fun setDspPending(context: Context, on: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("dsp_pending", on).apply()
    }

    fun setDsp(context: Context, json: String?) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply { if (json == null) remove(KEY_DSP) else putString(KEY_DSP, json) }.apply()
    }

    /** ReplayGain's setting as the server last sent it (v0.6.0-RC5), for what the phone plays by itself. */
    fun replayGain(context: Context): ReplayGain.Setting =
        ReplayGain.Setting.parse(prefs(context).getString("replaygain", null)?.let { runCatching { org.json.JSONObject(it) }.getOrNull() })
    fun setReplayGain(context: Context, s: ReplayGain.Setting) { prefs(context).edit().putString("replaygain", s.toJson().toString()).apply() }

    /** The folder of music files on the phone (a document tree URI), chosen in Settings → Downloads. */
    /** USB direct (Stage 9): play through the app's own USB driver when a DAC is on the port. */
    /**
     * Offline mode (v0.5.58): the app as if there were no connection — only the
     * music on the phone (its folder and downloads) shows, and nothing is asked
     * of the server — even when it could be reached.
     */
    fun offlineMode(context: Context): Boolean = prefs(context).getBoolean("offline_mode", false)
    fun setOfflineMode(context: Context, on: Boolean) { prefs(context).edit().putBoolean("offline_mode", on).apply() }

    /** Settings' tiles in the owner's order (item 674, core SettingsLists.orderText), null until rearranged. */
    fun settingsOrder(context: Context): String? = prefs(context).getString("settings_order", null)
    fun setSettingsOrder(context: Context, order: String) { prefs(context).edit().putString("settings_order", order).apply() }

    /** The side menu as last seen (core Menu.keep, item 122), for it to open the same. */
    fun menuKept(context: Context): String? = prefs(context).getString("menu_kept", null)
    fun setMenuKept(context: Context, kept: String) { prefs(context).edit().putString("menu_kept", kept).apply() }

    /** Native Home (bug list item 57, a preview): the same switch's neighbour in UI Settings. */
    /** The UI Settings as the page last handed them with Home (JSON), for the native Home drawn before the page has said (item 64). */
    fun homePrefs(context: Context): String? = prefs(context).getString("home_prefs", null)
    fun setHomePrefs(context: Context, json: String) { prefs(context).edit().putString("home_prefs", json).apply() }
    /** Music on device's view (its Sort and Focus, item 57), as JSON (LocalView), kept as the page keeps its own. */

    fun localView(context: Context): String? = prefs(context).getString("local_view", null)
    fun setLocalView(context: Context, json: String) { prefs(context).edit().putString("local_view", json).apply() }

    fun usbDirect(context: Context): Boolean = prefs(context).getBoolean("usb_direct", false)
    fun setUsbDirect(context: Context, on: Boolean) { prefs(context).edit().putBoolean("usb_direct", on).apply() }
    /** The DAC's USB volume as the slider set it since direct went on (0–100), or -1 (forgotten): the driver then starts low. */
    fun usbVolume(context: Context): Int = prefs(context).getInt("usb_volume", -1)
    fun setUsbVolume(context: Context, pct: Int) { prefs(context).edit().putInt("usb_volume", if (pct < 0) -1 else pct.coerceIn(0, 100)).apply() }
    /**
     * Fixed volume with USB direct: the DAC at full, the amplifier's knob for
     * the level. Unset, it follows the DAC: fixed for one with no USB volume
     * control, the slider for one with (the DragonFly).
     */
    fun usbFixed(context: Context, default: Boolean): Boolean =
        prefs(context).let { if (it.contains("usb_fixed")) it.getBoolean("usb_fixed", default) else default }
    fun setUsbFixed(context: Context, on: Boolean) { prefs(context).edit().putBoolean("usb_fixed", on).apply() }
    /**
     * How DSD goes to the DAC (Stage 9.3): "native" (its DSD alternate
     * setting, bytes in time order), "native_le" (the same, each 32-bit word
     * the other way round — for a DAC that plays noise with the first),
     * "dop" (DSD over PCM), or "pcm" (converted on the server, as before).
     */
    fun usbDsd(context: Context): String = prefs(context).getString("usb_dsd", "native") ?: "native"
    fun setUsbDsd(context: Context, mode: String) { prefs(context).edit().putString("usb_dsd", if (mode in listOf("native", "native_le", "dop", "pcm")) mode else "native").apply() }
    /** The USB audio device to play through, by UsbDac.key (vendor:product), where there is more than one (a FiiO R7's own DAC is one); null for the driver's own choice. */
    fun usbDevice(context: Context): String? = prefs(context).getString("usb_device", null)
    fun setUsbDevice(context: Context, key: String?) { prefs(context).edit().apply { if (key.isNullOrBlank()) remove("usb_device") else putString("usb_device", key) }.apply() }
    /** The most the USB volume may be set to (0–100), so a DAC on headphones can never be driven to full. */
    fun usbLimit(context: Context): Int = prefs(context).getInt("usb_limit", 80).coerceIn(1, 100)
    fun setUsbLimit(context: Context, pct: Int) { prefs(context).edit().putInt("usb_limit", pct.coerceIn(1, 100)).apply() }

    /**
     * The folder downloads are saved into (a document tree URI), chosen on its
     * own in Settings → Downloads (v0.5.41) — nothing to do with the music
     * folder above. [downloadSub]: a sub-folder inside it ("Mandarin" for a
     * location carried over from before, when downloads lived in the music
     * folder's Mandarin folder; "" for one chosen since).
     */
    fun downloadFolder(context: Context): String? = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("download_folder", null)
    fun downloadSub(context: Context): String = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("download_sub", "") ?: ""
    fun setDownloadFolder(context: Context, uri: String?, sub: String = "") {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply {
            if (uri == null) { remove("download_folder"); remove("download_sub") } else { putString("download_folder", uri); putString("download_sub", sub) }
        }.apply()
    }
    fun localFolder(context: Context): String? = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_LOCAL_FOLDER, null)
    fun setLocalFolder(context: Context, uri: String?) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply { if (uri == null) remove(KEY_LOCAL_FOLDER) else putString(KEY_LOCAL_FOLDER, uri) }.apply()
    }

    fun lastPort(context: Context): Int =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt(KEY_PORT, ServerAddress.DEFAULT_PORT)

    fun zone(context: Context): String? =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_ZONE, null)

    /** The room the screens play in now (item 119): the one kept, or away this phone's, the only one the server offers there. */
    fun playRoom(context: Context): String =
        Route.room(isAway(context), zone(context), prefs(context).getString("phone_zone", null))

    fun setZone(context: Context, zoneId: String?) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_ZONE, zoneId).apply()
    }

    // ------------------------------------------------------------ away

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** The server's Tailscale address: typed on the connect screen, else as the server said. */
    fun awayAddress(context: Context): ServerAddress? {
        val p = prefs(context)
        val s = p.getString(KEY_AWAY_TYPED, null) ?: p.getString(KEY_AWAY_LEARNED, null) ?: return null
        return ServerAddress.fromUrl(s)
    }

    fun awayTyped(context: Context): String? = prefs(context).getString(KEY_AWAY_TYPED, null)

    fun setAwayTyped(context: Context, url: String?) {
        prefs(context).edit().apply { if (url.isNullOrBlank()) remove(KEY_AWAY_TYPED) else putString(KEY_AWAY_TYPED, url) }.apply()
    }

    fun setAwayLearned(context: Context, url: String?) {
        if (url == prefs(context).getString(KEY_AWAY_LEARNED, null)) return
        prefs(context).edit().apply { if (url.isNullOrBlank()) remove(KEY_AWAY_LEARNED) else putString(KEY_AWAY_LEARNED, url) }.apply()
    }

    /** Away from home right now (and there's an away address to use). */
    fun isAway(context: Context): Boolean =
        prefs(context).getBoolean(KEY_AWAY_NOW, false) && (awayAddress(context) != null || viaEngine(context))

    /** This phone's server's id (GET /api/ping's), kept once it took the phone's sign-in (item 158); null until then. */
    fun serverId(context: Context): String? = prefs(context).getString("server_id", null)

    fun setServerId(context: Context, id: String?) {
        // Another server's settings never shown as this one's (item 198).
        if (id != serverId(context)) com.musicd.server.client.SettingsKept.forget()
        prefs(context).edit().apply { if (id == null) remove("server_id") else putString("server_id", id) }.apply()
    }

    /** This phone has joined MusicD's own Tailscale here (item 157: remembered beside the engine's own state, which was found missing). */
    fun engineJoined(context: Context): Boolean = prefs(context).getBoolean("engine_joined", false)

    fun setEngineJoined(context: Context, on: Boolean) {
        if (engineJoined(context) != on) prefs(context).edit().putBoolean("engine_joined", on).apply()
    }

    /** Away through the app's own Tailscale connection (127.0.0.1:34500), not the Tailscale app. */
    fun viaEngine(context: Context): Boolean = prefs(context).getBoolean("away_engine", false)

    fun setViaEngine(context: Context, on: Boolean) {
        if (viaEngine(context) != on) prefs(context).edit().putBoolean("away_engine", on).apply()
    }

    /** Where the server is away from home: the app's own connection, or its Tailscale address. */
    fun awayBase(context: Context): ServerAddress? =
        if (viaEngine(context)) ServerAddress("127.0.0.1", TailscaleEngine.PORT) else awayAddress(context)

    fun setAway(context: Context, away: Boolean) {
        prefs(context).edit().putBoolean(KEY_AWAY_NOW, away).apply()
    }

    /** The address to use now: home, or the Tailscale one away. */
    fun active(context: Context): ServerAddress? =
        if (isAway(context)) awayBase(context) else server(context)

    /** Would a track starting now be played as the server's Opus (away, with Opus chosen)? */
    fun wantsOpus(context: Context): Boolean =
        isAway(context) && DownloadStore.settings(context).awayQuality == DownloadStore.QUALITY_OPUS

    /**
     * A server address (stream, cover) moved to the address in use now.
     * [opus]: the format a track is held to (it started that way); null — as a
     * track starting now would be.
     */
    fun localize(context: Context, url: String, opus: Boolean? = null): String {
        val home = server(context)?.baseUrl ?: return url
        // Every address away moved (item 404: a track queued over the engine went on through it at home).
        val (away, others) = com.musicd.server.client.Route.awayBases(viaEngine(context), ServerAddress("127.0.0.1", TailscaleEngine.PORT).baseUrl, awayAddress(context)?.baseUrl)
        return com.musicd.server.client.Route.rewrite(url, home, away, isAway(context),
            opus = opus ?: (DownloadStore.settings(context).awayQuality == DownloadStore.QUALITY_OPUS),
            keepOpus = opus == true, others = others)
    }

    /** This phone's zone id on the server ("PHONE_…"), as its last hello said. */
    fun phoneZone(context: Context): String =
        prefs(context).getString("phone_zone", null) ?: "PHONE_offline"

    fun setPhoneZone(context: Context, zoneId: String) {
        if (prefs(context).getString("phone_zone", null) != zoneId) prefs(context).edit().putString("phone_zone", zoneId).apply()
    }

    /**
     * The native screens' client (item 109): the server's ([client]) online; offline, the phone's own answers to the same
     * requests (OfflineApi's, through a LocalTransport), so every screen asks the same way whether the server is there or not.
     * The services keep [client]: what they ask is the server's alone.
     */
    fun screenClient(context: Context): ServerClient? {
        // Away, what a screen sends for a room is sent for this phone's, the one room there (item 487, AwayRoom).
        val app = context.applicationContext
        if (!OfflineNow.on) return client(context) { com.musicd.server.client.AwayRoom(it) { if (NativeShell.away.value) awayRoom(app) else null } }
        val c = context.applicationContext
        return ServerClient(server(c) ?: ServerAddress("phone", 0), token = token(c),
            transport = AppLog.net(com.musicd.server.client.LocalTransport { m, p, q, b -> OfflineApi.answers(c).answer(m, p, q, b) }, "phone"))
    }

    /** This phone's room while away from home, the one room the server offers there (item 487); null at home, or before the server has named it. */
    fun awayRoom(context: Context): String? {
        if (!isAway(context)) return null
        return prefs(context).getString("phone_zone", null)?.takeIf { it.isNotEmpty() }
    }

    /** A client for the server, signed in — null until both are known. The server's gate shutting on this phone signs it in again (item 111). */
    fun client(context: Context): ServerClient? = client(context) { it }

    /** [client], its requests through [over] on their way (the screens': [screenClient]). */
    private fun client(context: Context, over: (com.musicd.server.client.Transport) -> com.musicd.server.client.Transport): ServerClient? {
        val address = active(context) ?: return null
        val token = token(context) ?: return null
        // Every request logged, while logging is on (item 121); each asked on the way to the server as it is when asked, once
        // this run's first look at it has been made (item 157: a start with last run's way asked an address the phone had left).
        val app = context.applicationContext
        // Settings' reads kept as the server answers them, on the phone for this server (item 198).
        com.musicd.server.client.SettingsKept.attach({ serverId(app) }, { prefs(app).getString(KEY_SETTINGS_KEPT, null) },
            { prefs(app).edit().putString(KEY_SETTINGS_KEPT, it).apply() })
        return ServerClient(address, token = token,
            // The gate shut signs the phone out only on its own server (item 158: another Mandarin at the home address did).
            transport = over(com.musicd.server.client.KeptTransport(AppLog.server({ active(app)?.baseUrl ?: address.baseUrl }, token, { Away.awaitWay(app); Away.notBeforeVpn(app) }) { if (Away.stillOurs(app)) MainActivity.gateShut() else Away.recheck(app) })))
    }
}
