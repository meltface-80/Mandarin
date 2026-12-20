package com.musicd.server.client

/**
 * Finding Mandarin on the home network with nothing typed (bug list item 655). The phone asks by a UDP broadcast to
 * port 3483, as a Squeezelite player or a Mandarin Bridge does (SlimProto's discovery, 'e'); Mandarin answers it
 * already ('E', then tags of four letters, a byte of length and the value: NAME, JSON its HTTP port, VERS, UUID
 * "mandarin": server/Mandarin.Server/Renderers/Slim/SlimFrames.cs). Lyrion Music Server answers the same question with
 * its own UUID, and is passed over. Where nothing answers (a server in Docker without the host's network, SlimProto
 * off) the phone's /24 is asked for /api/health on Mandarin's port instead ([Finder]).
 */
object ServerSearch {
    /** SlimProto's discovery port, which every Mandarin server answers on. */
    const val PORT = 3483

    /** The UUID Mandarin answers with. */
    const val MANDARIN = "mandarin"

    /** The question: 'e', then the tags whose values are wanted, each ended by a nought. */
    fun request(): ByteArray = ("e" + listOf("NAME", "JSON", "VERS", "UUID").joinToString("") { it + "\u0000" }).toByteArray(Charsets.US_ASCII)

    /** One server's answer: its [name], the [port] it is used on, its [version]. */
    data class Answer(val name: String, val port: Int, val version: String?)

    /** An answer read ([bytes], [length] of them), or null where it isn't Mandarin's (or isn't an answer). */
    fun parse(bytes: ByteArray, length: Int = bytes.size): Answer? {
        if (length < 1 || bytes[0] != 'E'.code.toByte()) return null
        val tags = HashMap<String, String>()
        var i = 1
        while (i + 5 <= length) {
            val tag = String(bytes, i, 4, Charsets.US_ASCII)
            val n = bytes[i + 4].toInt() and 0xFF
            if (i + 5 + n > length) return null
            tags[tag] = String(bytes, i + 5, n, Charsets.UTF_8)
            i += 5 + n
        }
        if (tags["UUID"] != MANDARIN) return null
        val port = tags["JSON"]?.toIntOrNull()?.takeIf { it in 1..65535 } ?: return null
        return Answer(tags["NAME"].orEmpty().ifEmpty { "Mandarin" }, port, tags["VERS"])
    }

    /**
     * Which of the servers [found] to use, each with its id as it says it (/api/ping): the one whose id is [kept] (this
     * phone's own server, its address changed), else the only one where nothing is kept yet; null where it can't be told.
     */
    fun choose(found: List<Pair<ServerAddress, String?>>, kept: String?): ServerAddress? {
        if (kept != null) return found.firstOrNull { it.second == kept }?.first
        return found.singleOrNull()?.first
    }

    /**
     * Where this phone's own server has moved to, if it has (item 667): only the one answering with the id kept, and only
     * at an address other than [was]. With no id kept there is nothing to tell it by, so the phone stays where it is
     * rather than follow whichever server answered; the phone's sign-in goes with the move (Store.moveServer).
     */
    fun moveTo(was: ServerAddress, kept: String?, found: List<Pair<ServerAddress, String?>>): ServerAddress? {
        if (kept == null) return null
        return found.firstOrNull { it.second == kept }?.first?.takeIf { it != was }
    }
}
