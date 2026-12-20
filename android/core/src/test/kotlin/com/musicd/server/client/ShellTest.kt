package com.musicd.server.client

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ShellTest {
    @Test fun `one screen gives way to the next at once, with no fade between them`() {
        // Navigation's default cross-fade (700 ms) showed the screen left as a ghost over the one coming (bug list item 72).
        val src = File("../app/src/main/java/com/musicd/server/android/NativeShell.kt").readText()
        val host = src.substring(src.indexOf("NavHost(")).substringBefore(") {")
        for (t in listOf("enterTransition = { androidx.compose.animation.EnterTransition.None }", "exitTransition = { androidx.compose.animation.ExitTransition.None }",
            "popEnterTransition = { androidx.compose.animation.EnterTransition.None }", "popExitTransition = { androidx.compose.animation.ExitTransition.None }"))
            assertTrue(t, host.contains(t))
    }

    @Test fun `no route is the page's any more`() {
        // The shell starts on Home (item 111): the page's route, and the WebView under it, are gone.
        assertTrue(ShellRoute::class.java.declaredFields.none { it.name == "WEB" || it.name == "PATH" })
        val src = File("../app/src/main/java/com/musicd/server/android/NativeShell.kt").readText()
        assertTrue(src.contains("startDestination = ShellRoute.HOME"))
    }

    @Test fun `an album's route carries its offset and its room`() {
        assertEquals("album/42?zone=RINCON_X%20Y&lit=&nav=&at=-1", ShellRoute.album(42, "RINCON_X Y"))
        assertEquals("the page's button lit under it, and the list it came from", "album/42?zone=z&lit=home&nav=l1&at=2", ShellRoute.album(42, "z", "home", "l1", 2))
        assertEquals("album/{offset}?zone={zone}&lit={lit}&nav={nav}&at={at}", ShellRoute.ALBUM)
        assertEquals("booklet/42/b%201?name=Inlay%20%28scan%29&pages=3", ShellRoute.booklet(42, "b 1", "Inlay (scan)", 3))
        // A wall's route carries its filter (a genre's wall, item 57), Home the page's settings and room, Smart Picks the room.
        assertEquals("wall/genre?zone=z&filter=%26filter_type%3Dgenre%26filter_value%3DRock", ShellRoute.wall("genre", "z", "&filter_type=genre&filter_value=Rock"))
        assertEquals("wall/random?zone=z&filter=", ShellRoute.wall("random", "z"))
        assertEquals("home?prefs=%7B%7D&zone=z%201", ShellRoute.home("{}", "z 1"))
        assertEquals("picks?zone=z", ShellRoute.picks("z"))
    }

    /**
     * Every route of the shell's has a screen in the app's graph (NativeShell.kt): a route built and navigated to with
     * no destination for it brings the app down (bug list item 59: the booklet's, never declared, crashed the app on
     * every booklet tapped). Read from the source, as the app itself only compiles in CI.
     */
    @Test fun `every route of the shell's has a screen in the app's graph`() {
        // The graph is NativeShell.kt's, the later routes in ShellRoutes.kt (item 65).
        val src = listOf("NativeShell.kt", "ShellRoutes.kt").joinToString("\n") { f ->
            listOf("../app/src/main/java/com/musicd/server/android/$f", "../../android/app/src/main/java/com/musicd/server/android/$f",
                "android/app/src/main/java/com/musicd/server/android/$f").map { java.io.File(it) }.first { it.exists() }.readText()
        }
        val routes = ShellRoute::class.java.declaredFields.filter { it.type == String::class.java && java.lang.reflect.Modifier.isStatic(it.modifiers) }
            .map { it.name to (it.also { f -> f.isAccessible = true }.get(null) as String) }
            .filter { (_, v) -> v.contains("{") }   // a route pattern names its arguments; the rest are argument names
        assertTrue(routes.map { it.first }.containsAll(listOf("HOME", "NOW_PLAYING", "ALBUM", "LIBRARY", "WALL", "ARTIST", "BOOKLET")))
        for ((name, _) in routes) assertTrue("ShellRoute.$name has no composable(ShellRoute.$name …) in NativeShell.kt or ShellRoutes.kt", Regex("composable\\(\\s*ShellRoute\\.$name\\b").containsMatchIn(src))
    }

    private fun app(name: String) = File("../app/src/main/java/com/musicd/server/android/$name").readText()
    private fun body(src: String, head: String) = src.substringAfter(head).substringBefore("\n}\n")

    @Test fun `a screen chosen from Settings or the row opens over Home in one step, Home never drawn between (item 199)`() {
        // Before, every screen over Home was closed first and the one chosen opened after: Home showed for a moment.
        val tap = body(app("SettingsActions.kt"), "internal fun settingsTap(")
        assertFalse(tap, tap.contains("toHome(nav)"))
        assertTrue(tap.contains("overHome(nav, ShellRoute.pitchfork("))
        val routes = app("ShellRoutes.kt")
        val row = body(routes, "internal fun navTap(")
        assertTrue(row.contains("\"settings\" -> overHome(nav, ShellRoute.settings())"))
        assertTrue(row.contains("overHome(nav, ShellRoute.search("))
        // The Library and Artists are Home's icons, not the row's (item 656).
        assertFalse(row, row.contains("\"library\"") || row.contains("\"artists\""))
        assertTrue(body(routes, "internal fun overHome(").contains("nav.navigate(route) { popUpTo(ShellRoute.HOME) }"))
    }

    @Test fun `no screen is closed and then another opened in its place, two steps apart (item 199)`() {
        // An album from Now playing, from Pitchfork: one step each now.
        val twoSteps = Regex("""popBackStack\(\); *nav\.navigate""")
        File("../app/src/main/java/com/musicd/server/android").listFiles()!!.filter { it.name.endsWith(".kt") }
            .forEach { assertFalse(it.name, twoSteps.containsMatchIn(it.readText())) }
        assertTrue(body(app("ShellRoutes.kt"), "internal fun inPlace(").contains("popUpTo(here) { inclusive = true }"))
    }

    @Test fun `no side menu, Settings is one screen in its place (item 670)`() {
        assertFalse(File("../app/src/main/java/com/musicd/server/android/MenuDrawer.kt").exists())
        val shell = app("NativeShell.kt")
        assertFalse(shell, shell.contains("menuOpen") || shell.contains("MenuOver("))
        assertTrue("Restart and Shut down still asked over every screen", shell.contains("PowerOver(client)"))
        val row = app("TouchNav.kt")
        assertTrue(row.contains("onTap(\"settings\")"))
        assertFalse(row, row.contains("onTap(\"menu\")"))
    }
}
