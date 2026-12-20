package com.musicd.server.android

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.AlbumSummary
import com.musicd.server.client.Contract
import com.musicd.server.client.Failure
import com.musicd.server.client.HomeServices
import com.musicd.server.client.NavItem
import com.musicd.server.client.NavList
import com.musicd.server.client.ServerClient
import com.musicd.server.client.ServiceAlbum
import com.musicd.server.client.ServicePage
import com.musicd.server.client.WallPrefs
import com.musicd.server.client.openSectionAlbums
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/*
 * A Qobuz or Tidal section's wall (item 568; Mallard's HomeAppWall.kt, its item 270: "the title will be tappable and open
 * to an album grid, same style as other album grids. Same options available with long press and the overflow menu
 * options"; the page's home-service-wall.js): every album of the section (the whole list its browser shows, not only
 * the carousel's forty) in the walls' grid, under the pill's name, Back to Home. A tile opens its album's page (the
 * server making its rows first); a long press starts selecting, and the ⋯ with the count plays, plays next or queues the
 * picks; with none picked, the bar's ⋯ plays them all, adds them all to the queue, or starts selecting. Before any of
 * them go to the room the server makes them the library's rows (POST /api/home/services/open). A service's album isn't
 * the library's: no Listen later, no Merge here (its page has the service's favourite). The screens contract's `wall`.
 */

/** The wall of section [id] (a row of Home's, "svc:<service>:<tab>"). */
@Composable
internal fun ServiceWall(id: String, prefs: WallPrefs, zoneId: String, client: () -> ServerClient?, onBack: () -> Unit, onAlbum: (Long, String, NavList) -> Unit,
                         onNowPlaying: (String) -> Unit, onRoom: (String) -> Unit, onNav: (String) -> Unit, onPage: (String, String?) -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var zone by remember { mutableStateOf(zoneId) }
    val room = followRoom(zone, client)
    val sec = HomeKept.layout.firstNotNullOfOrNull { r -> HomeServices.section(r)?.takeIf { HomeServices.id(it) == id } }
    // What the carousel showed, at once, while the whole list is read.
    var albums by remember(id) { mutableStateOf(SectionsKept.albums[id].orEmpty()) }
    var loaded by remember(id) { mutableStateOf(false) }
    var banner by remember(id) { mutableStateOf<Pair<String, Boolean>?>(null) }
    var selecting by remember { mutableStateOf(false) }
    var picks by remember { mutableStateOf<List<AlbumSummary>>(emptyList()) }
    val (cols, coverPx) = wallColumns(prefs)
    fun toast(text: String) = Toast.makeText(context, text, Toast.LENGTH_SHORT).show()
    BackHandler { if (selecting) { selecting = false; picks = emptyList() } else onBack() }
    LaunchedEffect(id, sec) {
        val c = client() ?: return@LaunchedEffect
        if (sec == null) { banner = "That section isn’t on Home any more." to false; loaded = true; return@LaunchedEffect }
        withContext(Dispatchers.IO) { runCatching { ServicePage.parse(sec.service, c.getJson(HomeServices.path(sec))).albums } }
            .onSuccess { list -> albums = list; banner = if (list.isEmpty()) HomeServices.EMPTY to false else null }
            .onFailure { e -> if (albums.isEmpty()) banner = HomeServices.failure(sec.service, e.message) to true }
        loaded = true
    }
    val shown = albums.mapIndexed { i, a -> HomeServices.summary(a, i) }
    fun pick(i: Int) { val a = shown[i]; picks = if (picks.any { it.offset == a.offset }) picks.filter { it.offset != a.offset } else picks + a }
    // A tile: its album's page, the server making its rows first.
    fun open(i: Int) {
        if (selecting) { pick(i); return }
        val a: ServiceAlbum = albums.getOrNull(i) ?: return
        val c = client() ?: return
        scope.launch {
            withContext(Dispatchers.IO) { runCatching { c.serviceOpen(a.service, a.id) } }
                .onSuccess { onAlbum(it, zone, NavList(listOf(NavItem(it, a.title)), 0)) }.onFailure { toast(Failure.said(it, "Couldn't open that album")) }
        }
    }
    // The picks (or all of them, from the bar's ⋯) to the room: made the library's rows, then played or queued as any albums.
    fun act(what: String, chosen: List<AlbumSummary>) {
        if (what == "clear") { selecting = false; picks = emptyList(); return }
        val c = client() ?: return
        if (sec == null || chosen.isEmpty()) return
        if (zone.isEmpty()) { toast("Pick a zone first"); return }
        scope.launch {
            toast(withContext(Dispatchers.IO) { runCatching {
                val mine = chosen.mapNotNull { p -> albums.getOrNull(HomeServices.placeOf(p.offset))?.id }
                val made = HomeServices.resolved(chosen, albums, c.openSectionAlbums(sec.service, mine))
                if (made.isEmpty()) "Couldn’t open those albums" else selectAct(c, made, zone, room.zoneName, what)
            }.getOrElse { Failure.said(it, "Couldn't reach the server") } })
            selecting = false; picks = emptyList()
        }
    }
    val grid = rememberLazyGridState()
    val list = rememberLazyListState()
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        AlbumGrid(listOf(GridBlock(null, shown)), prefs, cols, coverPx, client, loaded || albums.isNotEmpty(), picks.map { it.offset }.toSet(), grid, list,
            onOpen = ::open, onLongPress = { i -> if (!selecting) { selecting = true; pick(i) } }) {
            WallHead(sec?.let(HomeServices::iconName) ?: "", prefs, banner)
        }
        WallBack(onBack)
        val corner = Modifier.align(Alignment.TopEnd).padding(end = 14.dp, top = 12.dp)
        if (picks.isNotEmpty()) AlbumSelectMenu(picks.size, { act(it, picks) }, corner, picks, later = false)
        else if (shown.isNotEmpty() && !selecting) SectionPageMenu(corner) { row -> if (row == "select") selecting = true else act(row, shown) }
        Column(Modifier.align(Alignment.BottomCenter)) {
            MiniPlayer(zone, room, client, onOpen = { onNowPlaying(zone) }, onRoom = { z -> zone = z; onRoom(z) }, onPage = onPage)
            if (selecting && picks.isEmpty()) SelectBar(onCancel = { selecting = false })
            else TouchNav("", onTap = onNav)
        }
    }
}

/** The bar's ⋯ on a section's wall: Play all, Add all to queue, Select albums ([onRow] with play_now, queue or select). */
@Composable
private fun SectionPageMenu(modifier: Modifier, onRow: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box(modifier) {
        FilledIconButton(onClick = { open = !open }, colors = barDisc(), modifier = Modifier.parity("wall.page-menu", Contract.label("wall.page-menu")).size(40.dp)) {
            Icon(painterResource(R.drawable.np_more), contentDescription = null, modifier = Modifier.size(20.dp))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            DropdownMenuItem(text = { Text(Contract.label("wall.play-all"), fontSize = 15.sp) }, onClick = { open = false; onRow(HomeServices.PAGE[0]) },
                modifier = Modifier.parity("wall.play-all", Contract.label("wall.play-all")))
            DropdownMenuItem(text = { Text(Contract.label("wall.queue-all"), fontSize = 15.sp) }, onClick = { open = false; onRow(HomeServices.PAGE[1]) },
                modifier = Modifier.parity("wall.queue-all", Contract.label("wall.queue-all")))
            DropdownMenuItem(text = { Text(Contract.label("wall.select-albums"), fontSize = 15.sp) }, onClick = { open = false; onRow(HomeServices.PAGE[2]) },
                modifier = Modifier.parity("wall.select-albums", Contract.label("wall.select-albums")))
        }
    }
}
