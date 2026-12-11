package com.musicd.server.client

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Audio Time Machine, typed (bug list item 611): Home's tiles and Settings → Audio Time Machine read as the C# server
 * answers on the suite's own library (test/golden/android-api.json, recorded by AndroidApiTests), and what the
 * settings page sends and says.
 */
class TimeMachineTest {
    private val golden: JSONObject by lazy {
        val f = listOf("../../test/golden/android-api.json", "../test/golden/android-api.json", "test/golden/android-api.json")
            .map { File(it) }.first { it.exists() }
        JSONObject(f.readText())
    }

    private fun answer(name: String): JSONObject = golden.getJSONObject(name).getJSONObject("answer")

    @Test fun `Home's tiles, in the server's order, each named`() {
        assertEquals(TimeMachineTiles.PATH, golden.getJSONObject("time_machine").getString("path"))
        val tiles = TimeMachineTiles.parse(answer("time_machine"))
        assertEquals(listOf("otd", "turning", "drift", "ago", "spin"), tiles.map { it.id })
        assertTrue("all on as first set", tiles.all { it.on })
        assertEquals(listOf("On This Day", "Turning", "Time Drift", "A Year Ago", "Spin a Year"), tiles.map { it.name })
        // The suite's library has three years (1997, 2020, and the box with none): Spin a Year chooses from two, and shows no count.
        val spin = tiles.single { it.id == "spin" }
        assertEquals(2, spin.count)
        assertFalse(spin.counted)
        assertTrue("no album has its day: nothing to count", tiles.none { it.counted })
    }

    @Test fun `a tile switched off isn't shown, one the app doesn't know is left out`() {
        val tiles = TimeMachineTiles.parse(JSONObject("""{"tiles":[{"id":"otd","on":false,"count":3},{"id":"turning","on":true,"count":2,"label":"Turning 40"},{"id":"later","on":true}]}"""))
        assertEquals(listOf("otd", "turning"), tiles.map { it.id })
        assertEquals(listOf("turning"), TimeMachineTiles.shown(tiles).map { it.id })
        assertEquals("Turning 40", tiles[1].name)
        assertTrue(tiles[1].counted)
        assertEquals("/api/time-machine/pick?tile=ago", TimeMachineTiles.pickPath("ago"))
    }

    @Test fun `a tile's pick, and none with why`() {
        val p = TmPick.parse(JSONObject("""{"tile":"otd","album":{"offset":3,"title":"Album One","subtitle":"Artist A"},"line":"Released 11 December 1973"}"""))
        assertEquals("Album One", p.album!!.title)
        assertEquals("Released 11 December 1973", p.line)
        val none = TmPick.parse(JSONObject("""{"tile":"otd","album":null,"said":"No album came out on 11 December in any year"}"""))
        assertNull(none.album)
        assertEquals("No album came out on 11 December in any year", none.said)
    }

    @Test fun `the settings as the server keeps them first, and what the page says of them`() {
        assertEquals("/api/settings/" + TmSettings.NAME, golden.getJSONObject("time_machine_settings").getString("path"))
        val s = TmSettings.parse(answer("time_machine_settings"))
        assertEquals(listOf("otd", "turning", "drift", "ago", "spin"), s.tiles.map { it.first })
        assertNull(s.from); assertNull(s.to)
        assertEquals(listOf("Christmas", "Holiday", "Spoken Word", "Comedy"), s.leaveOut)
        assertFalse(s.services); assertTrue(s.widen)
        assertEquals(1965, s.driftFrom); assertEquals("3m", s.driftStep)
        assertEquals(listOf(10, 25, 40, 50), s.marks)
        assertEquals("Now at January 1965", s.driftNow)
        assertEquals("0 of 3 albums know their release day", s.daysText)
        // The library's genres first, then those left out it hasn't, those unticked (item 612).
        val names = s.genreNames
        assertTrue(TmSettings.ticked(s.leaveOut, "Rock"))
        assertEquals(listOf("Christmas", "Holiday", "Spoken Word", "Comedy"), names.filterNot { TmSettings.ticked(s.leaveOut, it) })
        assertEquals(names.size, names.distinctBy { it.lowercase() }.size)
        assertEquals("All but 4", TmSettings.genresWords(names, s.leaveOut))
        assertEquals("All genres", TmSettings.genresWords(names, emptyList()))
        assertEquals("None", TmSettings.genresWords(names, names))
    }

    @Test fun `the six presets, their words, and what loading and saving one sends`() {
        val s = TmSettings.parse(answer("time_machine_settings"))
        assertEquals(List(6) { null }, s.presets)
        assertNull(s.preset)
        val j = answer("time_machine_settings").put("presets", JSONArray("""[null, {"name": "Nineties"}, null, null, {"name": null}, null]""")).put("preset", 2)
        val p = TmSettings.parse(j)
        assertEquals(listOf("1", "Nineties", "3", "4", "5", "6"), p.presets.mapIndexed { i, b -> TmSettings.presetName(b, i) })
        assertEquals(listOf(false, true, false, false, true, false), p.presets.map { it != null })
        assertEquals(2, p.preset)
        assertNull(TmSettings.parse(j.put("preset", 9)).preset)
        assertEquals("/api/settings/time-machine/preset", "/api/settings/" + TmSettings.PRESET)
        assertEquals("""{"slot":3}""", TmSettings.presetLoad(3).toString())
        val save = TmSettings.presetSave(5, " Eighties ")
        assertEquals(listOf(5, true, "Eighties"), listOf(save.getInt("slot"), save.getBoolean("save"), save.getString("name")))
    }

    @Test fun `what a change sends`() {
        val s = TmSettings.parse(answer("time_machine_settings"))
        // A genre ticked is let in, unticked left out; the dropdown's Save sends what is left out.
        assertEquals(listOf("Holiday", "Spoken Word", "Comedy"), TmSettings.tickedWith(s.leaveOut, "christmas"))
        assertEquals(listOf("Christmas", "Holiday", "Spoken Word", "Comedy", "Jazz"), TmSettings.tickedWith(s.leaveOut, "Jazz"))
        assertEquals(listOf(10, 25, 50), s.marksWith(40))
        assertEquals(listOf(10, 25, 40, 50, 60), s.marksWith(60))
        assertNull("Turning keeps one birthday", s.copy(marks = listOf(40)).marksWith(40))
        assertEquals(listOf("turning", "otd", "drift", "ago", "spin"), s.tilesMoved("otd", 1).map { it.first })
        assertEquals("as it was at the top", s.tiles, s.tilesMoved("otd", -1))
        assertEquals(false, s.tilesWith("drift", false).single { it.first == "drift" }.second)
        assertEquals("""{"tiles":[{"id":"otd","on":true}]}""", TmSettings.tilesBody(listOf("otd" to true)).toString())
        assertTrue(TmSettings.yearBody("from", null).isNull("from"))
        assertEquals(1970, TmSettings.yearBody("to", 1970).getInt("to"))
        assertEquals(listOf("", "2026", "2025"), TmSettings.years(2026, any = true).take(3).map { it.value })
        assertEquals("1900", TmSettings.years(2026, any = false).last().value)
    }
}
