package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

private fun <T> JSONArray?.items(parse: (JSONObject) -> T): List<T> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it)?.let(parse) }

/** One of the server's music folders (GET /api/library/folders), and what the page says of it. */
data class MusicFolder(val name: String, val path: String, val exists: Boolean, val readable: Boolean, val tracks: Int, val hint: String?) {
    /** Not there, or not readable: said in red. */
    val bad: Boolean get() = !exists || !readable

    /** How many tracks it has (in the phone's way of writing numbers), or that it isn't there or can't be read. */
    fun state(locale: Locale = Locale.getDefault()): String = when {
        !exists -> "Not there — its albums are kept"
        !readable -> "Can’t be read — its albums are kept"
        else -> NumberFormat.getIntegerInstance(locale).format(tracks) + " tracks"
    }
}

/** A drive or share the server sees ([waiting]: not mounted yet). */
data class Mount(val path: String, val waiting: Boolean)

/** Where the box's ripped CDs go (CD-4): the folder, whether it was chosen (else the storage drive's), and why it can't be used now. */
data class CdRips(val to: String, val chosen: Boolean, val ready: Boolean, val why: String?) {
    /** What is said under the folder: the storage drive's or chosen, or why a disc put in now is ejected unread. */
    val state: String get() = when {
        !ready -> why ?: "Can’t be used now — a CD put in is ejected unripped"
        chosen -> "Chosen"
        else -> "The storage drive in the box"
    }
}

/** The server's folders: [scanning] while it reads them; [cdRips] where the server rips CDs (Mandarin OS). */
data class MusicFolders(val folders: List<MusicFolder>, val scanning: Boolean, val mounts: List<Mount>, val cdRips: CdRips? = null) {
    /** Remove is offered only where there is another folder to keep. */
    val removable: Boolean get() = folders.size > 1
}

/** One folder of the server's, browsed for one to add (GET /api/library/browse): where it is, the one above, the folders in it. */
data class Browsed(val path: String, val parent: String?, val dirs: List<Pair<String, String>>, val hint: String?)

/** The phone's own folder of music (the app's LocalMusic), as the block under the server's folders shows it. */
data class LocalFolder(val name: String, val albums: Int, val tracks: Int, val scanning: Boolean, val scannedAt: Long, val available: Boolean, val error: String?)

/**
 * Settings → Music Folders (the page's settings-folders.js and android-downloads.js localFolderBlock; bug list item 88): the
 * server's folders, choosing one to add, and the phone's own, in the page's words.
 */
object FolderSettings {
    const val PATH = "/api/library/folders"
    fun parse(j: JSONObject): MusicFolders = MusicFolders(
        j.optJSONArray("folders").items { f ->
            MusicFolder(f.optString("name").ifEmpty { f.optString("path") }, f.optString("path"), f.optBoolean("exists", true), f.optBoolean("readable", true),
                f.optInt("tracks"), f.optString("hint").takeIf { it.isNotEmpty() && it != "null" })
        },
        j.optBoolean("scanning"),
        j.optJSONArray("mounts").items { m -> Mount(m.optString("path"), m.optBoolean("waiting")) },
        cdRips(j))

    private fun cdRips(j: JSONObject): CdRips? = j.optJSONObject("cd_rips")?.let { r ->
        CdRips(r.optString("to"), r.optBoolean("chosen"), r.optBoolean("ready", true), r.optString("why").takeIf { it.isNotEmpty() && !r.isNull("why") })
    }

    /** The folders after an add or a remove ([j]: the server's answer), what it doesn't say kept from [was] (the page's Object.assign). */
    fun after(was: MusicFolders, j: JSONObject): MusicFolders = MusicFolders(
        if (j.has("folders")) parse(j).folders else was.folders,
        if (j.has("scanning")) j.optBoolean("scanning") else was.scanning, was.mounts,
        if (j.has("cd_rips")) cdRips(j) else was.cdRips)

    fun browsed(j: JSONObject): Browsed = Browsed(j.optString("path", "/"), j.optString("parent").takeIf { !j.isNull("parent") && it.isNotEmpty() },
        j.optJSONArray("dirs").items { d -> d.optString("name") to d.optString("path") }, j.optString("hint").takeIf { it.isNotEmpty() && it != "null" })

    /** The folder in the library that [path] is, or is inside; none when it can be added. */
    fun inside(folders: MusicFolders?, path: String): String? =
        folders?.folders?.map { it.path }?.firstOrNull { path == it || path.startsWith("$it/") }

    /** The add button's words: the folder's last name, or its path at the top. */
    fun chooseWords(path: String): String = "Add “" + (path.split("/").lastOrNull { it.isNotEmpty() } ?: path) + "”"

    /** The button that sends CD rips to the folder browsed: its last name, or its path at the top. */
    fun ripsWords(path: String): String = "Rip CDs to “" + (path.split("/").lastOrNull { it.isNotEmpty() } ?: path) + "”"

    /** What is said under the folders (its bold parts true): any folder will do. */
    fun note(): List<Pair<String, Boolean>> =
        listOf("Any folder on the machine the server runs on. A folder that’s missing for a while (a drive asleep, a share that dropped) keeps its albums." to false)

    fun removeQuestion(f: MusicFolder, locale: Locale = Locale.getDefault()): String =
        "Remove “${f.name}” from the library?\n\nIts ${NumberFormat.getIntegerInstance(locale).format(f.tracks)} tracks and their albums leave Mandarin. The files themselves aren’t touched."

    fun removed(f: MusicFolder, j: JSONObject, locale: Locale = Locale.getDefault()): String =
        "Removed “${f.name}” — ${NumberFormat.getIntegerInstance(locale).format(j.optInt("removed"))} tracks"

    /** What is said of the phone's folder under its name ([at]: a moment, milliseconds, as the phone writes it). */
    fun localState(l: LocalFolder, at: (Long) -> String): String = when {
        l.scanning -> "Reading the folder…"
        !l.available -> "Not reachable right now — its card may be out"
        else -> "${l.albums} album" + (if (l.albums == 1) "" else "s") + " · ${l.tracks} track" + (if (l.tracks == 1) "" else "s") + " · read " + (if (l.scannedAt > 0) at(l.scannedAt) else "never")
    }

    const val CD_RIPS = "CD rips go to"
    const val CD_RIPS_PATH = "/api/library/cd-rips"
    const val CD_RIPS_NOTE = "An audio CD put in the box’s drive is ripped here, each album in a folder of its own. With no storage drive and no folder chosen, a CD is ejected unripped."
    const val CD_RIPS_DEFAULT = "Use the storage drive"
    const val CD_RIPS_SET = "CD rips go there now"
    const val SCANNING = "Reading your music… new albums appear as they’re found."
    const val ADDED = "Added — reading its music now"
    const val NO_FOLDERS = "No folders in here."
    const val PLACES = "Mounted drives and shares"
    const val TAG = "In the library"
    const val UNREACHABLE = "Couldn’t ask the server."
    const val LOCAL_INFO = "Music bought on this phone (a Qobuz purchase, say) in a folder of your choosing. Mandarin reads its tags and covers, shows it on Home as “Music on device”, and plays it here through the phone’s DSP. The folder is read again by itself when it changes, when the app comes back, and every few minutes. Forget stops Mandarin reading it; nothing in it is touched."
    const val LOCAL_NONE_NOTE = "Music already on the phone, in a folder you choose."
    const val FORGET_QUESTION = "Forget this folder?\n\nMandarin stops reading it. Nothing in it is deleted."
}
