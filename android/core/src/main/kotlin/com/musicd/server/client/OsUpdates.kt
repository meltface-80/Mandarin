package com.musicd.server.client

import org.json.JSONObject

/**
 * Mandarin OS's row on Settings → Updates (item 589; the page's os-update.js): on a Mandarin OS box, its version and
 * its button, worded as the Bridges' rows (BridgeUpdates): Update available where a newer version was found (a tap asks
 * Mandarin OS to download it, write it and start again on it, POST /api/update/os/apply), Updating… and Restarting… while
 * it does, else Check for update (POST /api/update/os/check: Mandarin OS looks, and its answer is said for a few
 * seconds). At home or away. A Mandarin OS older than 0.1.19 can't be asked from here: Update by hand once, and why.
 */
object OsUpdates {
    const val UPDATING = "Updating…"
    const val RESTARTING = "Restarting…"
    const val RETRY = BridgeUpdates.RETRY
    const val BY_HAND = BridgeUpdates.BY_HAND
    const val ONCE = "Mandarin OS updates from here from 0.1.19: update it once from its system page at home"
    private val UNDER_WAY = setOf("preparing", "downloading", "checking", "writing", "installing")

    /** Its row from [j], the server's GET /api/update/os (or a check's answer's "os"); null where this isn't Mandarin OS. */
    fun row(j: JSONObject?): BridgeRow? {
        if (j == null || !j.optBoolean("os")) return null
        fun str(k: String) = if (j.isNull(k)) "" else j.optString(k)
        val state = str("state")
        val available = str("available")
        val error = str("error")
        val said = str("said").let { s -> if (j.isNull("progress") || s.isEmpty()) s else "$s (${j.optDouble("progress").toInt()}%)" }
        val words = when {
            !j.optBoolean("asks") -> BY_HAND
            state in UNDER_WAY -> UPDATING
            state == "restarting" -> RESTARTING
            state == "failed" && available.isNotEmpty() -> RETRY
            available.isNotEmpty() -> UpdateCheck.AVAILABLE
            error.isNotEmpty() -> UpdateCheck.FAILED
            else -> UpdateCheck.UP_TO_DATE
        }
        val settled = words == UpdateCheck.UP_TO_DATE || words == UpdateCheck.FAILED
        val why = when (words) {
            BY_HAND -> ONCE
            UPDATING, RESTARTING -> said
            RETRY, UpdateCheck.FAILED -> error
            else -> ""
        }
        return BridgeRow("mandarin-os", name(str("version")), if (settled) UpdateCheck.CHECK else words,
            words == UpdateCheck.AVAILABLE || words == RETRY, words == UPDATING || words == RESTARTING, if (settled) words else null,
            why.takeIf { it.isNotEmpty() })
    }

    /** What a check says, [answer] the server's to POST /api/update/os/check: its update, or how it stands; Check failed where it said nothing. */
    fun answer(answer: JSONObject?): String {
        val r = row(answer?.optJSONObject("os")) ?: return UpdateCheck.FAILED
        if (answer?.has("error") == true && !r.canUpdate) return UpdateCheck.FAILED
        return BridgeUpdates.answer(r)
    }

    /** Its name on its row, with its version. */
    fun name(version: String): String = "Mandarin OS" + if (version.isNotEmpty()) " v$version" else ""
}
