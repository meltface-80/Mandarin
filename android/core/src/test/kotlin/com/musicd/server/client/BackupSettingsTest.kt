package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Settings → Backup & restore as the page says it (items 92, 553). */
class BackupSettingsTest {
    private val date = { ms: Long -> "D$ms" }

    @Test fun `a size as the page writes it`() {
        assertEquals("1 KB", BackupSettings.bytes(12))
        assertEquals("7 MB", BackupSettings.bytes(7_400_000))
        assertEquals("1.5 GB", BackupSettings.bytes(1_500_000_000))
    }

    @Test fun `the server's backups, newest first, each said as the page says it (item 553)`() {
        val info = JSONObject("""{"backups":[{"id":"a","kind":"auto","created":5,"version":"1.0.17","bytes":7000},
            {"id":"b","kind":"manual","created":9,"version":"1.0.16","bytes":2000000,"sealed":true,"label":"Kitchen"},
            {"id":"c","kind":"scheduled","created":7,"bytes":3000,"label":"Kitchen"}]}""")
        val all = BackupSettings.list(info)
        assertEquals(listOf("b", "c", "a"), all.map { it.id })
        assertEquals("Backup", BackupSettings.title(all[0]))
        assertEquals("Daily backup", BackupSettings.title(all[1]))
        assertEquals("Before restore", BackupSettings.title(all[2]))
        assertEquals("D9 · v1.0.16 · 2 MB · sealed · from Kitchen", BackupSettings.meta(all[0], date))
        assertEquals("D7 · v? · 3 KB", BackupSettings.meta(all[1], date))
        assertEquals(true, all[0].sealed)
        assertEquals("Delete the backup of D9?", BackupSettings.deleteQuestion(all[0], date))
        assertEquals("Restore the backup of D7? Everything it holds comes back for every device, and Mandarin restarts. A backup of how things are now is kept first.",
            BackupSettings.restoreQuestion(all[1], date))
        assertEquals("No backups yet.", BackupSettings.EMPTY)
        assertEquals(emptyList<BackupEntry>(), BackupSettings.list(null))
    }

    @Test fun `the daily schedule's folder and what is said once it is kept (item 553)`() {
        val on = JSONObject("""{"on":true,"at":"03:30","dir":"/mnt/music/backups","folder":"/mnt/music/backups","keep":7}""")
        assertEquals("/mnt/music/backups", BackupSettings.folder(on))
        assertEquals("Backs up every day at 03:30, into /mnt/music/backups.", BackupSettings.scheduled(on))
        val off = JSONObject("""{"on":false,"at":"03:00","dir":null,"folder":"/data/backups","keep":7}""")
        assertEquals("", BackupSettings.folder(off))
        assertEquals("", BackupSettings.folder(null))
        assertEquals("", BackupSettings.scheduled(off))
        assertEquals("", BackupSettings.scheduled(null))
    }

    @Test fun `what a backup made and a restore's answer say`() {
        assertEquals("Backed up: 7 KB, D3.", BackupSettings.backedUp(7000, 3, date))
        assertNull(BackupSettings.restoreSaid(JSONObject("""{"ok":false,"cancelled":true}""")))
        assertEquals("Wrong passphrase", BackupSettings.restoreSaid(JSONObject("""{"ok":false,"error":"Wrong passphrase"}""")))
        assertEquals(BackupSettings.CHOOSE_AGAIN, BackupSettings.restoreSaid(JSONObject("""{"ok":true,"app_result":{"choose_again":["local_folder"]}}""")))
        assertNull(BackupSettings.restoreSaid(JSONObject("""{"ok":true,"restarting":true}""")))
        // Item 410: the music folders kept, said, before the folders to choose again.
        val kept = "The backup's music folders (/music/1tb/Music) aren't on this computer: this one's (/data/Storage) kept."
        assertEquals(kept, BackupSettings.restoreSaid(JSONObject().put("ok", true).put("restarting", true).put("folders", kept)))
        assertEquals(kept + " " + BackupSettings.CHOOSE_AGAIN,
            BackupSettings.restoreSaid(JSONObject().put("ok", true).put("folders", kept).put("app_result", JSONObject("""{"choose_again":["local_folder"]}"""))))
    }

    @Test fun `the copies of the database kept before a restore or a switch of builds, among the backups (item 410)`() {
        val info = JSONObject("""{"backups":[{"id":"a","kind":"manual","created":5,"version":"1.3.2","bytes":7000}],
            "copies":[{"id":"before-restore-2026-11-14-003225","kind":"restore","created":9,"bytes":2000000,"parts":["database"]},
            {"id":"before-dev-2026-11-13-101010","kind":"dev","created":3,"bytes":5000,"parts":["database"]},
            {"id":"before-latest-2026-11-12-101010","kind":"latest","created":1,"bytes":5000,"parts":["database"]}]}""")
        val all = BackupSettings.list(info)
        assertEquals(listOf("before-restore-2026-11-14-003225", "a", "before-dev-2026-11-13-101010", "before-latest-2026-11-12-101010"), all.map { it.id })
        val copy = all[0]
        assertEquals(true, copy.isCopy)
        assertEquals("Before the restore of D9 · on the server", BackupSettings.title(copy, date))
        assertEquals("Before switching to development builds · on the server", BackupSettings.title(all[2], date))
        assertEquals("Before switching to the latest release · on the server", BackupSettings.title(all[3], date))
        assertEquals("Backup", BackupSettings.title(all[1], date))
        assertEquals("D9 · 2 MB", BackupSettings.meta(copy, date))
        assertEquals("The whole database only: no settings", BackupSettings.COPY_PARTS)
        assertEquals("Put back the database as it was on D9? It replaces everything Mandarin knows; your account and sign-ins stay, and Mandarin restarts.",
            BackupSettings.restoreQuestion(copy, date))
        assertEquals("Delete the copy of the database of D9 from the server?", BackupSettings.deleteQuestion(copy, date))
    }
}
