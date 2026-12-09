package com.musicd.server.android

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.musicd.server.client.Finder
import com.musicd.server.client.ServerAddress
import com.musicd.server.client.ServerClient
import java.util.concurrent.Executors

/**
 * Which MusicD Server to use, or none (Use offline, item 606).
 *
 * The port is the one thing a person reliably knows — it is in the address
 * they open Mandarin at — so that is the first box, filled in with the default. The address
 * is optional: leave it empty and the app looks for a server on that port
 * across this phone's network, and connects if it finds exactly one. Drawn in
 * Mandarin's own look (ConnectScreen.kt).
 */
class ConnectActivity : ComponentActivity() {

    private val main = Handler(Looper.getMainLooper())
    private val work = Executors.newSingleThreadExecutor()
    private val s = ConnectState()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        holdUprightOnPhones()
        s.port = Store.lastPort(this).toString()
        s.host = Store.server(this)?.host.orEmpty()
        s.away = Store.awayTyped(this).orEmpty()
        setContent { MandarinTheme { ConnectScreen(s, onConnect = ::go, onFound = ::tryConnect, onOffline = ::useOffline) } }
    }

    override fun onDestroy() {
        work.shutdownNow()
        super.onDestroy()
    }

    private fun setBusy(busy: Boolean, message: String) {
        s.busy = busy
        s.status = message
    }

    private fun go() {
        val port = try {
            ServerAddress.portOf(s.port.ifBlank { ServerAddress.DEFAULT_PORT.toString() })
        } catch (e: IllegalArgumentException) {
            s.status = e.message.orEmpty()
            return
        }
        val awayText = s.away.trim()
        val awayUrl = if (awayText.isEmpty()) null else {
            val u = if (awayText.contains("://")) awayText else {
                val a = try { ServerAddress.parse(awayText, "") } catch (e: IllegalArgumentException) { s.status = e.message.orEmpty(); return }
                val typedPort = awayText.substringBefore('/').let { if (it.startsWith("[")) it.substringAfter(']').startsWith(":") else it.count { c -> c == ':' } == 1 }
                ServerAddress(a.host, if (typedPort) a.port else port).baseUrl
            }
            if (ServerAddress.fromUrl(u) == null) { s.status = "That away address doesn't look right"; return }
            u
        }
        Store.setAwayTyped(this, awayUrl)
        s.found.clear()
        val hostText = s.host.trim()
        if (hostText.isNotEmpty()) {
            val address = try {
                ServerAddress.parse(hostText, port.toString())
            } catch (e: IllegalArgumentException) {
                s.status = e.message.orEmpty()
                return
            }
            tryConnect(address)
        } else {
            search(port)
        }
    }

    private fun useOffline() {
        Store.setOfflineMode(this, true)
        startActivity(Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    private fun tryConnect(address: ServerAddress) {
        setBusy(true, "Connecting to $address…")
        work.execute {
            val result = runCatching { ServerClient(address, 4000).health() }
            main.post {
                if (isFinishing) return@post
                result.onSuccess { h ->
                    Store.setServer(this, address)
                    Store.setOfflineMode(this, false)   // connected: to the server, not held offline (item 606)
                    setBusy(false, "Connected — ${h.albums} albums, ${h.rooms} Sonos rooms.")
                    startActivity(Intent(this, MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK))
                    finish()
                }.onFailure { e ->
                    setBusy(false, "Couldn't reach Mandarin at $address.\n\n" +
                        (e.message ?: e.javaClass.simpleName) +
                        "\n\nCheck the address and port, that Mandarin is running, and that this phone is on the same network.")
                }
            }
        }
    }

    private fun search(port: Int) {
        val mine = Net.localIpv4()
        if (mine.isEmpty()) {
            s.status = "This phone isn't on a local network. Join your Wi-Fi, or type the server's address."
            return
        }
        setBusy(true, "Looking for Mandarin on port $port…")
        work.execute {
            val hosts = mine.take(2).flatMap { runCatching { Finder.candidates(it) }.getOrDefault(emptyList()) }.distinct()
            val hits = Finder.find(hosts, onFound = { h -> main.post { addFound(ServerAddress(h, port)) } }) { h ->
                runCatching { ServerClient(ServerAddress(h, port), 900).health(); true }.getOrDefault(false)
            }
            main.post {
                if (isFinishing) return@post
                when (hits.size) {
                    0 -> setBusy(false, "No Mandarin server answered on port $port. Type its address instead.")
                    1 -> tryConnect(ServerAddress(hits[0], port))
                    else -> setBusy(false, "Found ${hits.size} servers — pick one.")
                }
            }
        }
    }

    private fun addFound(address: ServerAddress) {
        if (isFinishing || address in s.found) return
        s.found.add(address)
    }
}
