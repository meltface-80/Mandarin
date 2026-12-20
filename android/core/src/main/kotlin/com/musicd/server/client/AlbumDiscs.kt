package com.musicd.server.client

import org.json.JSONObject

/**
 * One disc of a box set (item 659, /api/album `box`, as Rouen's box-sets.md): its number, its own title where it has
 * one, how many tracks and how long, the folder it is in below the box's, and its cover among the box's Extra files.
 */
data class Disc(val n: Long, val title: String?, val tracks: Int, val length: Long, val folder: String?, val cover: String?) {
    /** Its name wherever it shows: its title, or "Disc 3" where it has none. */
    val label: String get() = title ?: "Disc $n"

    /** Under its name: "Disc 1 · 8 tracks · 35 min", minutes rounded down; the count alone while its length isn't known. */
    val line: String get() = "Disc $n · $tracks track" + (if (tracks == 1) "" else "s") + (if (length > 0) " · ${length / 60} min" else "")

    companion object {
        fun parse(j: JSONObject) = Disc(j.optLong("n", 1), j.optString("title", "").takeIf { it.isNotEmpty() && !j.isNull("title") },
            j.optInt("tracks", 0), j.optLong("length", 0), j.optString("folder", "").takeIf { it.isNotEmpty() && !j.isNull("folder") },
            j.optString("cover", "").takeIf { it.isNotEmpty() && !j.isNull("cover") })
    }
}

/** A box set's discs as its page uses them (item 659). */
object BoxSet {
    /** The places in the box's list of disc [n]'s tracks, in the box's order. */
    fun indices(a: Album, n: Long): List<Int> = a.tracks.indices.filter { (a.tracks[it].disc ?: 1L) == n }

    /** Each disc's tracks lie together and in disc order: the list is split by disc only then, else it stays one. */
    fun inOrder(a: Album): Boolean {
        val discs = a.tracks.map { it.disc ?: 1L }
        return a.box.size >= 2 && discs.zipWithNext().all { (x, y) -> x <= y }
    }

    /** Disc [d]'s own Extra: the files in its folder and the folders inside it; none where it has no folder. */
    fun files(files: List<AlbumFile>, d: Disc): List<AlbumFile> = d.folder?.let { f -> files.filter { it.folder == f || it.folder.startsWith("$f/") } }.orEmpty()

    /** The box's own Extra: what lies outside every disc's folder. */
    fun own(files: List<AlbumFile>, box: List<Disc>): List<AlbumFile> {
        val folders = box.mapNotNull { it.folder }
        return files.filter { f -> folders.none { f.folder == it || f.folder.startsWith("$it/") } }
    }

    /** A disc's page's note under the artist: "Disc 1 of Box of Fire". */
    fun of(d: Disc, box: String): String = "Disc ${d.n} of $box"

    /** A track's number on a box's list: its place on its own disc, from 1. */
    fun number(a: Album, i: Int): Int {
        val disc = a.tracks[i].disc ?: 1L
        return (0..i).count { (a.tracks[it].disc ?: 1L) == disc }
    }
}
