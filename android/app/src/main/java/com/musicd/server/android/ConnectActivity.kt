package com.musicd.server.android

import android.app.Activity
import android.content.Intent
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.musicd.server.client.ServerAddress
import com.musicd.server.client.ServerClient
import java.util.concurrent.Executors

/**
 * Which Mandarin server to use (bug list item 655): looked for as the screen opens, with nothing typed (ServerLook: the
 * server's answer to a broadcast, else the phone's network asked on Mandarin's port). One found, the phone connects to
 * it by itself; more, they are listed to pick from; none, Look again, or its address typed (Type its address instead:
 * the address, with its port where it isn't 3500, and an away address).
 */
class ConnectActivity : Activity() {

    private val main = Handler(Looper.getMainLooper())
    private val work = Executors.newSingleThreadExecutor()

    private lateinit var hostBox: EditText
    private lateinit var awayBox: EditText
    private lateinit var status: TextView
    private lateinit var found: LinearLayout
    private lateinit var again: Button
    private lateinit var typeIt: Button
    private lateinit var typed: LinearLayout
    private lateinit var connect: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        holdUprightOnPhones()
        val dp = resources.displayMetrics.density
        fun px(v: Int) = (v * dp).toInt()
        val wide = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(px(24), px(40), px(24), px(24))
        }
        fun label(text: String) = TextView(this).apply {
            this.text = text
            setTextColor(0xFFBFC7CE.toInt())
            textSize = 13f
            setPadding(0, px(18), 0, px(6))
        }

        col.addView(TextView(this).apply {
            text = "Mandarin"
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 26f
            typeface = Typeface.DEFAULT_BOLD
        })
        status = TextView(this).apply {
            setTextColor(0xFFBFC7CE.toInt())
            textSize = 15f
            setPadding(0, px(12), 0, px(8))
        }
        col.addView(status)

        found = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        col.addView(found)

        again = Button(this).apply {
            text = "Look again"
            setOnClickListener { lookAround() }
        }
        col.addView(again, LinearLayout.LayoutParams(wide).apply { topMargin = px(16) })

        typeIt = Button(this).apply {
            text = "Type its address instead"
            setOnClickListener { showTyped() }
        }
        col.addView(typeIt, LinearLayout.LayoutParams(wide).apply { topMargin = px(8) })

        typed = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; visibility = View.GONE }
        typed.addView(label("Address"))
        hostBox = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            hint = "e.g. 192.168.1.10, or 192.168.1.10:3500"
            setHintTextColor(0xFF6B737A.toInt())
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 18f
            imeOptions = EditorInfo.IME_ACTION_GO
            Store.server(this@ConnectActivity)?.let { setText(if (it.port == ServerAddress.DEFAULT_PORT) it.host else it.toString()) }
            setOnEditorActionListener { _, id, _ ->
                if (id == EditorInfo.IME_ACTION_GO) { go(); true } else false
            }
        }
        typed.addView(hostBox)

        typed.addView(label("Away from home (optional)"))
        awayBox = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            hint = "found by itself when the server has Tailscale"
            setHintTextColor(0xFF6B737A.toInt())
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 16f
            Store.awayTyped(this@ConnectActivity)?.let { setText(it) }
        }
        typed.addView(awayBox)
        typed.addView(TextView(this).apply {
            text = "The server's Tailscale address, e.g. 100.101.102.103 or musicd.tail1234.ts.net. " +
                "Off your Wi-Fi the app uses it, and only this phone plays."
            setTextColor(0xFF6B737A.toInt())
            textSize = 12f
        })
        connect = Button(this).apply {
            text = "Connect"
            setOnClickListener { go() }
        }
        typed.addView(connect, LinearLayout.LayoutParams(wide).apply { topMargin = px(24) })
        col.addView(typed)

        val scroll = ScrollView(this).apply {
            setBackgroundColor(0xFF17191C.toInt())
            isFillViewport = true
            addView(col)
        }
        Insets.pad(scroll)
        setContentView(scroll)
        lookAround()
    }

    override fun onDestroy() {
        work.shutdownNow()
        super.onDestroy()
    }

    private fun setBusy(busy: Boolean, message: String) {
        connect.isEnabled = !busy
        again.isEnabled = !busy
        status.text = message
    }

    /** A server picked by hand (typed, or tapped in the list): the look still out only lists what it finds (item 667). */
    private var picked = false

    private fun showTyped() {
        typed.visibility = View.VISIBLE
        typeIt.visibility = View.GONE
        hostBox.requestFocus()
    }

    /** Looked for with nothing typed: one found, connected to; more, listed; none, said, and the address offered. */
    private fun lookAround() {
        found.removeAllViews()
        if (Net.localIpv4().isEmpty()) {
            status.text = "This phone isn't on a Wi-Fi network. Join the Wi-Fi your Mandarin server is on, then Look again."
            return
        }
        // Only Look again waits for the look: Connect, with an address typed, goes at once (item 667).
        again.isEnabled = false
        status.text = "Looking for Mandarin on your Wi-Fi…"
        picked = false
        val last = Store.lastPort(this)
        work.execute {
            val list = ServerLook.look(last) { f -> main.post { addFound(f) } }
            main.post {
                if (isFinishing) return@post
                again.isEnabled = true
                if (picked) return@post
                when (list.size) {
                    0 -> { setBusy(false, "Mandarin wasn't found on this Wi-Fi. Check this phone is on the same network as the server and " +
                        "Mandarin is running, then Look again, or type its address."); showTyped() }
                    1 -> tryConnect(list[0].address, byHand = false)
                    else -> setBusy(false, "Found ${list.size} Mandarin servers. Pick yours.")
                }
            }
        }
    }

    private fun go() {
        val awayText = awayBox.text.toString().trim()
        val awayUrl = if (awayText.isEmpty()) null else {
            val u = if (awayText.contains("://")) awayText else {
                val a = try { ServerAddress.parse(awayText, "") } catch (e: IllegalArgumentException) { status.text = e.message; return }
                a.baseUrl
            }
            if (ServerAddress.fromUrl(u) == null) { status.text = "That away address doesn't look right"; return }
            u
        }
        Store.setAwayTyped(this, awayUrl)
        val address = try {
            ServerAddress.parse(hostBox.text.toString(), "")
        } catch (e: IllegalArgumentException) {
            status.text = e.message
            return
        }
        tryConnect(address)
    }

    private fun tryConnect(address: ServerAddress, byHand: Boolean = true) {
        if (byHand) picked = true
        setBusy(true, "Connecting to $address…")
        // On its own thread: the look may still be out on [work].
        Thread {
            val result = runCatching { ServerClient(address, 4000).health() }
            val id = if (result.isSuccess) ServerLook.idOf(address) else null
            main.post {
                if (isFinishing) return@post
                result.onSuccess { h ->
                    Store.chooseServer(this, address, id)
                    setBusy(false, "Connected — ${h.albums} albums.")
                    startActivity(Intent(this, MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK))
                    finish()
                }.onFailure { e ->
                    setBusy(false, "Couldn't reach Mandarin at $address.\n\n" +
                        (e.message ?: e.javaClass.simpleName) +
                        "\n\nCheck that Mandarin is running and this phone is on the same network.")
                }
            }
        }.start()
    }

    private fun addFound(f: ServerLook.Found) {
        if (isFinishing) return
        val key = f.address.toString()
        for (i in 0 until found.childCount) if ((found.getChildAt(i).tag as? String) == key) return
        found.addView(Button(this).apply {
            tag = key
            text = "${f.name} — $key"
            gravity = Gravity.CENTER
            setOnClickListener { tryConnect(f.address) }
        })
        found.visibility = View.VISIBLE
    }
}
