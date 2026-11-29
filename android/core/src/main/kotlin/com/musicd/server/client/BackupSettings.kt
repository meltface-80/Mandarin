package com.musicd.server.client

import org.json.JSONObject

/**
 * A backup in Settings → Backup & restore's list (bug list item 92; one whole backup since item 553): one the server keeps
 * ([where] "server", its [id] and [kind]: "scheduled" a daily one, "manual" one made now, "auto" Before restore), as the
 * page's settings-backup.js lists them; or a copy of the database the server kept before a restore or a switch of builds
 * ([where] "copy", item 410: its [kind] restore, dev or latest; the database alone, no settings; backup-copies.js).
 */
data class BackupEntry(
    val where: String,
    val id: String,
    val kind: String,
    val created: Long,
    val version: String,
    val bytes: Long,
    /** Sealed with a passphrase (one made before item 553): a restore asks for it. */
    val sealed: Boolean,
    val label: String,
) {
    val isCopy: Boolean get() = where == "copy"
}

/** Settings → Backup & restore as the page says it (settings-backup.js). */
object BackupSettings {
    /** A size as the page writes it: GB to a tenth, MB whole, KB whole and 1 at least. */
    fun bytes(n: Long): String = when {
        n >= 1_000_000_000L -> String.format(java.util.Locale.ROOT, "%.1f GB", n / 1e9)
        n >= 1_000_000L -> "${Math.round(n / 1e6)} MB"
        else -> "${maxOf(1L, Math.round(n / 1e3))} KB"
    }

    /** Every backup the server keeps ([info]'s backups) and its copies of the database ([info]'s copies), newest first. */
    fun list(info: JSONObject?): List<BackupEntry> {
        val out = ArrayList<BackupEntry>()
        info?.optJSONArray("backups")?.let { a -> for (i in 0 until a.length()) a.optJSONObject(i)?.let { out += entry("server", it) } }
        info?.optJSONArray("copies")?.let { a -> for (i in 0 until a.length()) a.optJSONObject(i)?.let { out += entry("copy", it) } }
        return out.sortedByDescending { it.created }
    }

    private fun entry(where: String, j: JSONObject): BackupEntry =
        BackupEntry(where, j.optString("id"), j.optString("kind"), j.optLong("created"), j.optString("version"), j.optLong("bytes"), j.optBoolean("sealed"), j.optString("label"))

    /** What it is, in bold on its card; a copy of the database, what came after it ([date]: a moment as the phone writes it). */
    fun title(b: BackupEntry, date: (Long) -> String = { "" }): String = when {
        b.isCopy -> when (b.kind) {
            "restore" -> "Before the restore of " + date(b.created)
            "dev" -> "Before switching to development builds"
            "latest" -> "Before switching to the latest release"
            else -> "Before a change"
        } + " · on the server"
        b.kind == "auto" -> "Before restore"
        b.kind == "scheduled" -> "Daily backup"
        else -> "Backup"
    }

    /** When, what version, how big, sealed or not, and the device one made now came from ([date]: a moment as the phone writes it). */
    fun meta(b: BackupEntry, date: (Long) -> String): String {
        if (b.isCopy) return date(b.created) + " · " + bytes(b.bytes)
        val m = mutableListOf(date(b.created), "v" + b.version.ifEmpty { "?" }, bytes(b.bytes))
        if (b.sealed) m += "sealed"
        if (b.kind == "manual" && b.label.isNotEmpty()) m += "from " + b.label
        return m.filter { it.isNotEmpty() }.joinToString(" · ")
    }

    /** The question before a restore of [b]: everything it holds, or a copy's database. */
    fun restoreQuestion(b: BackupEntry, date: (Long) -> String): String =
        if (b.isCopy) "Put back the database as it was on " + date(b.created) + "? It replaces everything Mandarin knows; your account and sign-ins stay, and Mandarin restarts."
        else "Restore the backup of " + date(b.created) + "? Everything it holds comes back for every device, and Mandarin restarts. A backup of how things are now is kept first."

    /** The question before [b] is deleted. */
    fun deleteQuestion(b: BackupEntry, date: (Long) -> String): String =
        if (b.isCopy) "Delete the copy of the database of " + date(b.created) + " from the server?"
        else "Delete the backup of " + date(b.created) + "?"

    /** What is said once a backup is made. */
    fun backedUp(bytes: Long, created: Long, date: (Long) -> String): String = "Backed up: " + bytes(bytes) + ", " + date(created) + "."

    /** The folder chosen for the daily backups as its field holds it ([schedule]: the server's); none chosen, empty. */
    fun folder(schedule: JSONObject?): String = if (schedule == null || schedule.isNull("dir")) "" else schedule.optString("dir")

    /** What is said once the schedule is kept: when and where it backs up, or nothing once it is off. */
    fun scheduled(schedule: JSONObject?): String =
        if (schedule?.optBoolean("on") == true) "Backs up every day at " + schedule.optString("at") + ", into " + schedule.optString("folder") + "." else ""

    /**
     * A restore's answer, said: what went wrong (none when only cancelled), or the music folders kept (item 410: the
     * backup's not on this computer) and the folders to choose again (Android asks once an install).
     */
    fun restoreSaid(j: JSONObject): String? {
        if (!j.optBoolean("ok")) return if (j.optBoolean("cancelled")) null else j.optString("error").ifEmpty { "Restore failed" }
        val again = if ((j.optJSONObject("app_result")?.optJSONArray("choose_again")?.length() ?: 0) > 0) CHOOSE_AGAIN else null
        return listOfNotNull(j.optString("folders").ifEmpty { null }, again).joinToString(" ").ifEmpty { null }
    }

    const val EMPTY = "No backups yet."
    const val COPY_PARTS = "The whole database only: no settings"
    const val CHOOSE_AGAIN = "Choose the music and download folders again in Settings: Android asks once per install."
    const val SEALED = "Its passphrase (it was sealed with one)"
    const val BACKUP_INFO = "A backup is the whole of Mandarin: your settings, players, collection, the Qobuz and Tidal sign-ins and whether each one's library is shown, and the whole database, play history included. Off until you switch it on; then one is made each day at the time you set, and the last 7 are kept. Choose a folder on another drive (your music drive, say) so the backups outlast a reinstall. A backup holds the sign-ins as they are, so keep the folder as you would keep them."
    const val RESTORE_INFO = "Restoring puts back everything the backup holds, as it was when it was made, for every device. A backup of how things are now is kept first (Before restore), so a restore can be undone. Mandarin restarts afterwards and the app starts again. After a reinstall, choose the same folder again above and its backups are listed here. A backup from another computer whose music folders aren't on this one keeps this one's. The copies of the database kept before a restore or a switch of builds are listed too."
}
