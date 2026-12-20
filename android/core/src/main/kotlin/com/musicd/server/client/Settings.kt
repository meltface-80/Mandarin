package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject

/*
 * Settings, typed (the group T of old/plan-android-native.md, T1; bug list item 76): its tiles (item 670), the server's version at the list's foot (settings.js's loadVersion), the devices signed in to the
 * account (settings-account.js). The API keys' page went in item 494: Mandarin carries its own, and Last.fm's went.
 */

/** A row of a Settings list: the page it opens ([pane], the page's own name for it) and its title. */
data class SettingsRow(val pane: String, val title: String)

object SettingsLists {
    /**
     * Settings' tiles, three to a row (item 670: the side menu and Settings made one screen, Setup's pages among the rest,
     * no Setup of its own): the library's first, then how Mandarin looks, then the rest. Export library and Pitchfork
     * ([ACTIONS]) aren't pages: a tap does them.
     */
    val TILES = listOf(SettingsRow("account", "Account"), SettingsRow("folders", "Music Folders"), SettingsRow("streaming", "Services"),
        SettingsRow("playback", "Audio Devices"), SettingsRow("identify", "Library Scanner"), SettingsRow("export", "Export library"),
        SettingsRow("backup", "Backup & restore"), SettingsRow("homescreen", "Home Screen"), SettingsRow("ui", "UI Settings"),
        SettingsRow("smartpicks", "Smart Picks"), SettingsRow("timemachine", "Audio Time Machine"), SettingsRow("pitchfork", "Pitchfork"),
        SettingsRow("downloads", "Downloads"), SettingsRow("away", "Away from home"), SettingsRow("system", "Updates"))

    /**
     * The tiles in the owner's order (item 674, a long press and a drag): the panes [saved] names first, in its order,
     * then any tile it doesn't name (one new since it was saved) where [tiles] has it; a pane no longer a tile is passed over.
     */
    fun ordered(saved: List<String>, tiles: List<SettingsRow> = TILES): List<SettingsRow> {
        val byPane = tiles.associateBy { it.pane }
        val first = saved.distinct().mapNotNull { byPane[it] }
        return first + tiles.filter { it !in first }
    }

    /** [list] with the one at [from] dropped at [to], those between moving along one to make room. */
    fun <T> moved(list: List<T>, from: Int, to: Int): List<T> {
        if (from !in list.indices || to !in list.indices || from == to) return list
        val out = list.toMutableList()
        out.add(to, out.removeAt(from))
        return out
    }

    /** An order as the phone keeps it ("account,folders,…"), and back. */
    fun orderText(order: List<SettingsRow>): String = order.joinToString(",") { it.pane }
    fun orderOf(text: String?): List<String> = text.orEmpty().split(',').map { it.trim() }.filter { it.isNotEmpty() }

    /** The tiles that do something rather than open a page of Settings. */
    val ACTIONS = setOf("export", "pitchfork")

    /** The tiles to a row: three, five on a tablet (its narrower side at least [TABLET_DP]) on its side. */
    fun columns(widthDp: Int, heightDp: Int): Int = if (widthDp > heightDp && minOf(widthDp, heightDp) >= TABLET_DP) 5 else 3

    /** A screen whose narrower side is this wide or more is a tablet's (Android's own line, sw600dp). */
    const val TABLET_DP = 600

    const val REPO = "https://github.com/meltface-80/Mandarin"

    /** The version at the list's foot, from /api/update/status: "Mandarin v1.0 (Build 17)"; null when there is none to say. */
    fun version(j: JSONObject?): String? {
        val current = j?.optString("current").orEmpty().takeIf { it.isNotEmpty() && !j!!.isNull("current") } ?: return null
        val parts = current.split(".")
        return if (parts.size >= 3) "Mandarin v${parts[0]}.${parts[1]} (Build ${parts[2]})" else "Mandarin v$current"
    }
}

/** A device signed in to the account: its name, an Android app's or a browser, this one or when it was last seen. */
data class SignedInDevice(val id: String, val name: String, val android: Boolean, val current: Boolean, val lastSeenMs: Long) {
    /** The line under its name: "Android app · this device", "Browser · 3 hours ago". */
    fun sub(nowMs: Long): String = (if (android) "Android app" else "Browser") + " · " + if (current) "this device" else ago(lastSeenMs, nowMs)

    companion object {
        /** How long ago, as the page says it: "active now", "12 min ago", "1 hour ago", "3 days ago". */
        fun ago(ms: Long, nowMs: Long): String {
            val m = Math.round((nowMs - ms) / 60000.0)
            if (m < 2) return "active now"
            if (m < 60) return "$m min ago"
            val h = Math.round(m / 60.0)
            if (h < 48) return h.toString() + if (h == 1L) " hour ago" else " hours ago"
            return "${Math.round(h / 24.0)} days ago"
        }
    }
}

/** Who is signed in, and the devices signed in to the account (/api/auth/devices). */
data class AccountDevices(val username: String, val devices: List<SignedInDevice>) {
    val who: String get() = "Signed in as " + username.ifEmpty { "?" }

    companion object {
        const val PATH = "/api/auth/devices"
        const val FAILED = "Couldn't load the account"

        fun parse(j: JSONObject): AccountDevices = AccountDevices(j.optString("username").takeIf { !j.isNull("username") }.orEmpty(),
            objs(j.optJSONArray("devices")).map {
                SignedInDevice(it.optString("id"), it.optString("name"), it.optString("kind") == "android", it.optBoolean("current"), it.optLong("last_seen"))
            })

        /** What Ask for a sign-in means, on ([open] false) or off (item 161), as the page says it (settings-account.js). */
        fun askNote(open: Boolean, hasAccount: Boolean): String = if (open)
            "Off: anything on your home network or your Tailscale network uses Mandarin without signing in. Anywhere else still can't. " +
                (if (hasAccount) "Switch it on to ask for the username and password again." else "Switching it on makes the account first.")
        else "Every device signs in with the username and password. Switch it off to use Mandarin without typing them: anything on your home network or your Tailscale network then comes straight in."

        /** Why a new password can't be set yet (null: it can be tried), as the page says it. */
        fun passwordProblem(current: String, new: String, again: String): String? = when {
            current.isEmpty() -> "Enter your current password."
            new.length < 8 -> "Use at least 8 characters for the new password."
            new != again -> "The two new passwords don't match."
            else -> null
        }
    }
}

private fun objs(a: JSONArray?): List<JSONObject> = if (a == null) emptyList() else (0 until a.length()).mapNotNull { a.optJSONObject(it) }
