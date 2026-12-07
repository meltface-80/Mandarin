package com.musicd.server.client

/**
 * Offline mode switched on by itself (bug list item 571, "offline like Mallard": Mallard's OfflineRules, its item 174).
 * The app offline because the server can't be reached ([lost]), and still not found three minutes after that
 * ([SWITCH_MS]), Offline mode is switched on, as from the side menu: the server is looked for no more, until the switch
 * is turned off. Only misses the app can trust count (Mallard's item 190): a look made off screen decides nothing, and
 * the three minutes start again from it; back on screen they start again too ([restart]). Pure, so it is tested
 * without a phone; ServerReach keeps one, on the main thread.
 */
class OfflineAuto {
    /** When the misses being counted began; -1 while nothing is counted (online, or Offline mode on). */
    private var since = -1L

    /** Offline at [now], the server not reached: the three minutes start, unless they already have. */
    fun lost(now: Long) { if (since < 0) since = now }

    /** Online again, or Offline mode switched (by hand or by this): nothing counted. */
    fun reset() { since = -1L }

    /** Back on screen at [now]: what went on off screen wasn't watched, so the three minutes start again from here. */
    fun restart(now: Long) { if (since >= 0) since = now }

    /**
     * A look for the server at [now] [answered] or not; [trusted] when the app was on screen to see it. True once: when
     * Offline mode is to be switched on, the server not found for [SWITCH_MS] of looks that could be trusted.
     */
    fun looked(answered: Boolean, now: Long, trusted: Boolean): Boolean {
        if (since < 0) return false
        if (answered) { reset(); return false }
        if (!trusted) { since = now; return false }
        if (now - since < SWITCH_MS) return false
        reset()
        return true
    }

    companion object {
        /** Mallard's: three minutes more of the server lost, after the app has gone offline. */
        const val SWITCH_MS = 180_000L
    }
}
