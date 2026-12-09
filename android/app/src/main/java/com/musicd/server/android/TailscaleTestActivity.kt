package com.musicd.server.android

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * MusicD's own Tailscale connection: sign the phone in to your tailnet once,
 * and away from home the app reaches the server through it (see [Away]).
 * "Test connection" checks each step of the way — joined, server answering,
 * seen as away, a track's first half-megabyte — with timings, each step a
 * line of Mandarin's one log too (item 425). A passing test keeps the address it used.
 *
 * Reached from Settings → System → Tailscale (app only), and from the setup
 * screen's Sign in to Tailscale away from home (item 607). Drawn in Mandarin's
 * own look (TailscaleScreen.kt).
 */
class TailscaleTestActivity : ComponentActivity() {

    private val main = Handler(Looper.getMainLooper())
    private val work = Executors.newSingleThreadExecutor()
    private val s = TailscaleState()
    private var authUrl: String? = null
    /** The engine's state at the last look, to see it become "Running". */
    private var lastState: String? = null
    private val lines = StringBuilder()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        holdUprightOnPhones()
        Store.awayAddress(this)?.let { s.target = "${it.host}:${it.port}" }
        setContent { MandarinTheme { TailscaleScreen(s, onBack = ::finish, onSignIn = ::signIn, onTest = ::test,
            onSignOut = { run("Sign out") { Store.setEngineJoined(this, false); TailscaleEngine.json("POST", "/logout") } }) } }

        work.execute {
            step("Start engine") {
                TailscaleEngine.ensureRunning(this)
                TailscaleEngine.json("POST", "/start", JSONObject().put("Hostname", "musicd-phone").toString(), 30_000)
            }
        }
        refresh.run()
    }

    override fun onDestroy() {
        main.removeCallbacks(refresh)
        work.shutdownNow()
        super.onDestroy()
    }

    // ------------------------------------------------------------ state

    private val refresh = object : Runnable {
        override fun run() {
            work.execute {
                val st = runCatching { TailscaleEngine.json("GET", "/status", timeoutMs = 4000) }.getOrNull()
                main.post { show(st) }
            }
            main.postDelayed(this, 2000)
        }
    }

    private fun show(st: JSONObject?) {
        if (isFinishing) return
        if (st == null) { s.state = "Engine: not running"; return }
        val now = st.optString("state", "?")
        // Just signed in (or approved): the app looks again for its way to the
        // server now, rather than at the next change of network (v0.8.11) —
        // before, it could be connected here and still offline everywhere else.
        if (now == "Running" && lastState != null && lastState != "Running") Away.recheck(this, soon = true)
        lastState = now
        authUrl = st.optString("auth_url").takeIf { it.isNotEmpty() }
        val ips = st.optJSONArray("ips")?.let { a -> (0 until a.length()).joinToString(", ") { a.getString(it) } } ?: ""
        s.state = buildString {
            append("Tailscale: ").append(when (now) {
                "Running" -> "connected"
                "NeedsLogin" -> "needs you to sign in"
                "NeedsMachineAuth" -> "waiting for approval in the Tailscale admin console"
                "Starting" -> "starting…"
                "Stopped" -> "stopped"
                else -> now
            })
            if (ips.isNotEmpty()) append("\nThis phone: ").append(ips)
            st.optString("dns_name").takeIf { it.isNotEmpty() }?.let { append("\nName: ").append(it.trimEnd('.')) }
            st.optString("forward").takeIf { it.isNotEmpty() }?.let { append("\nForwarding ").append(it).append(" → ").append(st.optString("target")) }
            if (now == "Running" && st.has("online") && !st.optBoolean("online", true)) append("\nNot online on the tailnet (the tunnel may be stale — Test connection rebinds it)")
            st.optJSONArray("health")?.let { a -> if (a.length() > 0) append("\nTailscale warns: ").append((0 until a.length()).joinToString("; ") { a.getString(it) }) }
            st.optString("error").takeIf { it.isNotEmpty() }?.let { append("\nError: ").append(it) }
            append("\nEngine ").append(st.optString("version"))
        }
        s.running = now == "Running"
    }

    private fun signIn() {
        val link = authUrl
        if (link != null) { open(link); return }
        work.execute {
            val st = step("Ask for a sign-in link") { TailscaleEngine.json("POST", "/login", timeoutMs = 20_000) }
            val url = st?.optString("auth_url")?.takeIf { it.isNotEmpty() }
            main.post { if (url != null) open(url) else { s.note = "No sign-in link yet — try again in a moment." } }
        }
    }

    private fun open(url: String) {
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
            .onFailure { s.note = "Couldn't open the sign-in page." }
    }

    // ------------------------------------------------------------ the test

    private fun test() {
        val t = s.target.trim().removePrefix("http://").removePrefix("https://").trimEnd('/')
        if (!t.contains(':')) { s.note = "Give the address with its port, e.g. 100.101.102.103:3500."; return }
        s.note = ""
        val token = Store.token(this)
        work.execute {
            say("—— Test connection to $t ——")
            val fw = step("Open the loopback port") { TailscaleEngine.json("POST", "/forward?target=$t&port=${TailscaleEngine.PORT}") } ?: return@execute
            val addr = fw.optString("addr").takeIf { it.isNotEmpty() } ?: return@execute say("FAIL: no port (${fw})")
            val base = "http://$addr"
            val probe = step("Probe the server directly") { TailscaleEngine.json("GET", "/probe", timeoutMs = 10_000) }
            if (probe?.optBoolean("ok") != true) return@execute say("FAIL: the server didn't answer over Tailscale")
            step("Health through the port") { JSONObject(get("$base/api/health", null)) }
            val auth = step("Signed in, and seen as away?") { JSONObject(get("$base/api/auth/status", token)) }
            if (auth?.optBoolean("signed_in") != true) say("NOTE: not signed in to Mandarin through Tailscale")
            if (auth?.optBoolean("away") != true) say("NOTE: the server doesn't see this phone as away")
            val lib = step("Library") { JSONObject(get("$base/api/library/albums?sort=album&count=1", token)) }
            val album = lib?.optJSONArray("albums")?.optJSONObject(0)?.optInt("offset") ?: return@execute say("FAIL: no albums")
            val detail = step("An album") { JSONObject(get("$base/api/download/album?offset=$album&quality=original", token)) }
            val path = detail?.optJSONArray("tracks")?.optJSONObject(0)?.optString("path") ?: return@execute say("FAIL: no track")
            step("First 512 KB of a track") {
                val t0 = System.nanoTime()
                val c = URL(base + path).openConnection() as HttpURLConnection
                c.setRequestProperty("Authorization", "Bearer $token")
                c.setRequestProperty("Range", "bytes=0-524287")
                c.connectTimeout = 10_000; c.readTimeout = 60_000
                val n = c.inputStream.use { it.readBytes().size }
                val code = c.responseCode
                c.disconnect()
                val secs = (System.nanoTime() - t0) / 1e9
                JSONObject().put("http", code).put("bytes", n).put("kB_per_s", (n / 1024.0 / secs).toInt())
            }
            say("PASS — everything answered over Mandarin's own Tailscale connection.")
            // Keep the address that worked, for away from home.
            val known = Store.awayAddress(this)
            if (known == null || "${known.host}:${known.port}" != t) Store.setAwayTyped(this, "http://$t")
            Away.recheck(this)
        }
    }

    private fun get(url: String, token: String?): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 10_000; c.readTimeout = 20_000
        if (token != null) c.setRequestProperty("Authorization", "Bearer $token")
        try {
            val code = c.responseCode
            val body = (if (code >= 400) c.errorStream else c.inputStream)?.bufferedReader()?.readText() ?: ""
            if (code >= 400) throw IllegalStateException("HTTP $code $body")
            return body
        } finally {
            c.disconnect()
        }
    }

    /** One timed step, logged. Returns its result, or null if it failed. */
    private fun step(name: String, f: () -> JSONObject): JSONObject? {
        val t0 = System.nanoTime()
        return try {
            val r = f()
            val ms = (System.nanoTime() - t0) / 1_000_000
            val status = r.optInt("_status", 200)
            r.remove("_status")
            val ok = status < 400
            say("${if (ok) "ok  " else "FAIL"} $name — ${ms} ms  ${r.toString().take(300)}")
            if (ok) r else null
        } catch (e: Exception) {
            say("FAIL $name — ${e.javaClass.simpleName}: ${e.message}")
            null
        }
    }

    private fun run(name: String, f: () -> JSONObject) { work.execute { step(name, f) } }

    private fun say(s: String) {
        AppLog.line("TAILSCALE", s)   // each step in Mandarin's one log too (item 425)
        synchronized(lines) { lines.append(s).append('\n') }
        main.post { this@TailscaleTestActivity.s.log = synchronized(lines) { lines.toString() } }
    }
}
