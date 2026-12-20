package com.musicd.server.client

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Settings as the server answers and the page says it (item 76): the version, the account's devices, the API keys. */
class SettingsTest {
    @Test fun `the version at the list's foot`() {
        assertEquals("Mandarin v1.0 (Build 17)", SettingsLists.version(JSONObject("""{"current":"1.0.17"}""")))
        assertEquals("Mandarin v2", SettingsLists.version(JSONObject("""{"current":"2"}""")))
        assertNull(SettingsLists.version(JSONObject("{}")))
        assertNull(SettingsLists.version(null))
    }

    @Test fun `the devices signed in, each said as the page says it`() {
        val now = 10_000_000_000L
        val a = AccountDevices.parse(JSONObject("""{"username":"lewis","devices":[
            {"id":"1","name":"Pixel","kind":"android","current":true,"last_seen":$now},
            {"id":"2","name":"Firefox","kind":"browser","current":false,"last_seen":${now - 3 * 3600_000}}]}"""))
        assertEquals("Signed in as lewis", a.who)
        assertEquals("Android app · this device", a.devices[0].sub(now))
        assertEquals("Browser · 3 hours ago", a.devices[1].sub(now))
        assertEquals("active now", SignedInDevice.ago(now - 60_000, now))
        assertEquals("12 min ago", SignedInDevice.ago(now - 12 * 60_000, now))
        assertEquals("1 hour ago", SignedInDevice.ago(now - 60 * 60_000, now))
        assertEquals("3 days ago", SignedInDevice.ago(now - 72 * 3600_000, now))
        assertEquals("Signed in as ?", AccountDevices.parse(JSONObject("""{"username":null}""")).who)
    }

    @Test fun `a new password is tried only once it can be`() {
        assertEquals("Enter your current password.", AccountDevices.passwordProblem("", "longenough", "longenough"))
        assertEquals("Use at least 8 characters for the new password.", AccountDevices.passwordProblem("old", "short", "short"))
        assertEquals("The two new passwords don't match.", AccountDevices.passwordProblem("old", "longenough", "longenougH"))
        assertNull(AccountDevices.passwordProblem("old", "longenough", "longenough"))
    }

    @Test fun `the tiles in the owner's order, three to a row, and Settings' address`() {
        // Item 670, the owner's render: the library's first, then how Mandarin looks, then the rest; Setup's pages among them.
        assertEquals(listOf("Account", "Music Folders", "Services", "Audio Devices", "Library Scanner", "Export library", "Backup & restore", "Home Screen",
            "UI Settings", "Smart Picks", "Audio Time Machine", "Pitchfork", "Downloads", "Away from home", "Updates"), SettingsLists.TILES.map { it.title })
        assertEquals("five full rows of three", 0, SettingsLists.TILES.size % 3)
        assertEquals("no Setup of its own", false, SettingsLists.TILES.any { it.pane == "setup" })
        // What moved to Home's icons stays there (Listen later, History, Bookmarks, Qobuz, Tidal); no Shelf (items 622, 653).
        for (gone in listOf("later", "history", "bookmarks", "qobuz", "tidal", "shelfset", "sharecard")) assertEquals(gone, false, SettingsLists.TILES.any { it.pane == gone })
        assertEquals(setOf("export", "pitchfork"), SettingsLists.ACTIONS)
        assertTrue(SettingsLists.TILES.map { it.pane }.containsAll(SettingsLists.ACTIONS))
        // Three to a row on a phone either way up and on a tablet upright; five on a tablet on its side.
        assertEquals(3, SettingsLists.columns(412, 915))
        assertEquals(3, SettingsLists.columns(915, 412))
        assertEquals(3, SettingsLists.columns(800, 1280))
        assertEquals(5, SettingsLists.columns(1280, 800))
        assertEquals("settings/home", ShellRoute.settings())
        assertEquals("settings/metadata", ShellRoute.settings("metadata"))
    }

    @Test fun `the tiles rearranged, one dropped in its new place, the rest moving along, the order kept and read back`() {
        val panes = { l: List<SettingsRow> -> l.map { it.pane } }
        val all = panes(SettingsLists.TILES)
        // Never rearranged: the tiles as they come.
        assertEquals(all, panes(SettingsLists.ordered(emptyList())))
        // Updates dropped first: the rest move along one.
        val updatesFirst = SettingsLists.moved(SettingsLists.TILES, all.indexOf("system"), 0)
        assertEquals(listOf("system", "account", "folders"), panes(updatesFirst).take(3))
        assertEquals(all.size, updatesFirst.size)
        // Account dropped third: those it passes move back one.
        assertEquals(listOf("folders", "streaming", "account", "playback"), panes(SettingsLists.moved(SettingsLists.TILES, 0, 2)).take(4))
        // Out of range or nowhere to go: as it was.
        assertEquals(SettingsLists.TILES, SettingsLists.moved(SettingsLists.TILES, 0, 99))
        assertEquals(SettingsLists.TILES, SettingsLists.moved(SettingsLists.TILES, 3, 3))
        // Kept as text and read back the same.
        val kept = SettingsLists.orderText(updatesFirst)
        assertEquals(updatesFirst, SettingsLists.ordered(SettingsLists.orderOf(kept)))
        // A tile new since the order was kept goes where the tiles have it after those named; a pane gone is passed over.
        assertEquals(listOf("ui", "account"), panes(SettingsLists.ordered(listOf("ui", "gone", "account", "ui"))).take(2))
        assertEquals(all.size, SettingsLists.ordered(listOf("ui", "gone", "account")).size)
        assertEquals(listOf("ui", "account", "folders"), panes(SettingsLists.ordered(listOf("ui", "account"))).take(3))
        assertEquals(emptyList<String>(), SettingsLists.orderOf(null))
    }
}
