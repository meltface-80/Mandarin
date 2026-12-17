package com.musicd.server.client

/**
 * A value built from what is on disk (the phone's downloaded tracks, read from every album's album.json), dropped
 * at each change and built again when next asked. A build is kept only if no change came while it was being made
 * (item 647): the downloads' index, rebuilt in the background as a track finished downloading, could keep what the
 * albums held before that change, so a track already on the phone was fetched from the server again.
 */
class FreshIndex<T : Any> {
    private val lock = Any()
    private var value: T? = null
    private var drops = 0L

    /** Forgotten: the next [get] builds it again, and a build under way when this came isn't kept. */
    fun drop() { synchronized(lock) { value = null; drops++ } }

    /** Whether one is kept now. */
    val kept: Boolean get() = synchronized(lock) { value != null }

    /** The value kept, else one made now with [build]: kept only if nothing was dropped meanwhile, though used either way. */
    fun get(build: () -> T): T {
        val (have, at) = synchronized(lock) { value to drops }
        if (have != null) return have
        val made = build()
        synchronized(lock) { if (drops == at) value = made }
        return made
    }
}
