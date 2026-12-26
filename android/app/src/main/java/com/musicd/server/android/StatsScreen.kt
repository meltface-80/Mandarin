package com.musicd.server.android

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Failure
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.ListenStats
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.StatAlbum
import com.musicd.server.client.StatGenre
import com.musicd.server.client.Stats
import java.time.ZoneId
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The period last shown, while the app runs: the screen opens on it again. */
private object StatsKept {
    var period = ListenStats.YEAR
}

/*
 * Stats (item 681): Home's Stats icon opens it. From Listening History, This year (from 1 January) or All time: Back,
 * the title and the two periods, since when the numbers count, then four figures on cards two to a row (minutes
 * listened, albums played, albums played end to end, genres), the most listened album large with its cover, minutes and
 * plays and the next nine under it (the ten most played end to end, item 682) (each tapped opens its album, a streamed one's has no page), and the parent genres'
 * shares of the minutes as bars with their icons. Report beside the title makes the year in music now, and the reports
 * kept are listed at the foot, each opening again (item 683, StatsReports.kt). The mini player and the row along the
 * foot under it all. The screens contract's `stats`.
 */

/** The stats screen: [onAlbum] an album's page, by its offset; [onReport] the year in music, a kept one by its id or one made now (0). */
@Composable
internal fun StatsScreen(zoneId: String, client: () -> ServerClient?, onBack: () -> Unit, onAlbum: (Long) -> Unit, onReport: (Long) -> Unit,
                         onNowPlaying: (String) -> Unit, onRoom: (String) -> Unit, onNav: (String) -> Unit, onPage: (String, String?) -> Unit) {
    var zone by remember(zoneId) { mutableStateOf(zoneId) }
    val room = followRoom(zone, client)
    var period by remember { mutableStateOf(StatsKept.period) }
    var stats by remember { mutableStateOf<Stats?>(null) }
    var said by remember { mutableStateOf<String?>(null) }
    var asks by remember { mutableIntStateOf(0) }
    var failed by remember { mutableStateOf(false) }
    BackHandler(onBack = onBack)
    AskAgain(failed) { asks++ }
    LaunchedEffect(period, asks) {
        val c = client() ?: return@LaunchedEffect
        val r = withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.stats(period) } }
        failed = r.exceptionOrNull()?.let { Failure.worthAgain(it) } == true
        r.onSuccess { stats = it; said = null }.onFailure { e -> stats = null; said = ListenStats.failed(Failure.said(e, "no answer")) }
    }
    Column(Modifier.fillMaxSize().background(paletteColor(Palette.BG))) {
        Row(Modifier.fillMaxWidth().padding(start = 20.dp, top = 12.dp, end = 18.dp, bottom = 2.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Box(Modifier.parity("stats.back", Contract.label("stats.back")).size(44.dp).clip(CircleShape).background(paletteColor(Palette.ACCENT)).clickable(onClick = onBack),
                contentAlignment = Alignment.Center) {
                Icon(painterResource(R.drawable.np_back), contentDescription = null, tint = paletteColor(Palette.ON_ACCENT), modifier = Modifier.size(20.dp))
            }
            Text("Stats", Modifier.parity("stats.title").weight(1f), color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 24.sp, lineHeight = 32.sp,
                letterSpacing = 0.01.em, maxLines = 1)
            ReportButton { onReport(0L) }
        }
        Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(start = 16.dp, top = 12.dp, end = 16.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Periods(period) { p -> period = p; StatsKept.period = p }
            val s = stats
            if (s == null) said?.let { Note(it) }
            else {
                Text(ListenStats.since(s, ZoneId.systemDefault(), Locale.getDefault()), Modifier.parity("stats.since"), color = paletteColor(Palette.TEXT_DIM),
                    fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600)
                Figures(s)
                if (s.topAlbums.isNotEmpty()) TopAlbums(s.topAlbums, client, onAlbum)
                if (s.genreShares.isNotEmpty()) GenreShares(s.genreShares)
            }
            PastReports(client, onReport)
        }
        MiniPlayer(zone, room, client, onOpen = { onNowPlaying(zone) }, onRoom = { id -> zone = id; onRoom(id) }, onPage = onPage)
        TouchNav("home", onTap = onNav)
    }
}

/** This year and All time side by side, the one shown filled in brass. */
@Composable
private fun Periods(period: String, onPick: (String) -> Unit) {
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(paletteColor(Palette.BG_ELEV)).border(1.dp, paletteColor(Palette.BORDER), RoundedCornerShape(12.dp))
        .padding(4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        for (p in ListenStats.PERIODS) {
            val on = p.value == period
            Box(Modifier.parity("stats.period", Contract.label("stats.period", 0, p.words)).weight(1f).height(38.dp).clip(RoundedCornerShape(9.dp))
                .background(paletteColor(if (on) Palette.ACCENT else Palette.BG_ELEV)).clickable { onPick(p.value) }, contentAlignment = Alignment.Center) {
                Text(p.words, color = paletteColor(if (on) Palette.ON_ACCENT else Palette.TEXT_DIM), fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600, maxLines = 1)
            }
        }
    }
}

/** The four figures, two to a row: each a card, its number large over what it counts. */
@Composable
private fun Figures(s: Stats) {
    val locale = Locale.getDefault()
    val figures = listOf(
        ListenStats.figure(s.minutes, locale) to "Minutes listened",
        ListenStats.figure(s.albums.toLong(), locale) to "Albums played",
        ListenStats.figure(s.albumsThrough.toLong(), locale) to "Albums played end to end",
        ListenStats.figure(s.genres.toLong(), locale) to "Genres listened to")
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        for (row in figures.chunked(2)) Row(Modifier.fillMaxWidth().height(96.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            for ((n, what) in row) Column(Modifier.parity("stats.figure").weight(1f).fillMaxHeight().then(card()).padding(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically)) {
                Text(n, color = paletteColor(Palette.ACCENT_TEXT), fontFamily = youngSerif, fontSize = 28.sp, lineHeight = 34.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(what, color = paletteColor(Palette.TEXT_DIM), fontSize = 12.sp, lineHeight = 15.sp, fontWeight = FontWeight.W600, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

/** The most played album large, the next nine under it, each tapped opening its album (where the library has it; a streamed one's does nothing). */
@Composable
private fun TopAlbums(albums: List<StatAlbum>, client: () -> ServerClient?, onAlbum: (Long) -> Unit) {
    Heading("Most listened to album")
    val first = albums[0]
    Row(Modifier.parity("stats.top", Contract.label("stats.top", 0, first.title)).fillMaxWidth().then(card())
        .clickable(enabled = first.offset != null) { first.offset?.let(onAlbum) }.padding(12.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Cover(first.imageKey, 112, client)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(first.title, color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 19.sp, lineHeight = 24.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(first.artist, color = paletteColor(Palette.TEXT_DIM), fontSize = 14.sp, lineHeight = 19.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(ListenStats.duration(first.minutes) + " · " + ListenStats.plays(first.plays), color = paletteColor(Palette.ACCENT_TEXT), fontSize = 13.sp,
                lineHeight = 18.sp, fontWeight = FontWeight.W600, maxLines = 1)
        }
    }
    if (albums.size > 1) Column(Modifier.fillMaxWidth().then(card()).padding(horizontal = 12.dp, vertical = 4.dp)) {
        albums.drop(1).forEachIndexed { i, a ->
            Row(Modifier.parity("stats.album", Contract.label("stats.album", 0, a.title)).fillMaxWidth()
                .clickable(enabled = a.offset != null) { a.offset?.let(onAlbum) }.padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("${i + 2}", Modifier.size(width = 18.dp, height = 20.dp), color = paletteColor(Palette.TEXT_FAINT), fontSize = 14.sp, lineHeight = 20.sp,
                    fontWeight = FontWeight.W600)
                Cover(a.imageKey, 46, client)
                Column(Modifier.weight(1f)) {
                    Text(a.title, color = paletteColor(Palette.TEXT), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.W600, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(a.sub, color = paletteColor(Palette.TEXT_DIM), fontSize = 12.5.sp, lineHeight = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

/** The parent genres' shares of the minutes: each its icon, its name and percent, and a bar as long as its share. */
@Composable
private fun GenreShares(genres: List<StatGenre>) {
    Heading("Most listened to genres")
    Column(Modifier.fillMaxWidth().then(card()).padding(horizontal = 14.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        for (g in genres) Column(Modifier.parity("stats.genre").fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Icon(painterResource(FAMILY_ICONS[g.key] ?: R.drawable.hm_genres), contentDescription = null, tint = paletteColor(Palette.ACCENT), modifier = Modifier.size(18.dp))
                Text(g.title, Modifier.weight(1f), color = paletteColor(Palette.TEXT), fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.W600, maxLines = 1,
                    overflow = TextOverflow.Ellipsis)
                Text("${g.percent}%", color = paletteColor(Palette.TEXT_DIM), fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.W600, maxLines = 1)
            }
            Box(Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)).background(paletteColor(Palette.BG_ELEV_2))) {
                if (g.percent > 0) Box(Modifier.fillMaxWidth(g.percent / 100f).fillMaxHeight().clip(RoundedCornerShape(3.dp)).background(paletteColor(Palette.ACCENT)))
            }
        }
    }
}

/** A section's heading. */
@Composable
private fun Heading(words: String) {
    Text(words, Modifier.parity("stats.heading").padding(top = 6.dp), color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontSize = 18.sp, lineHeight = 24.sp, maxLines = 1)
}

/** What's said where the numbers would be: they couldn't be read. */
@Composable
private fun Note(words: String) {
    Text(words, Modifier.parity("stats.empty").padding(4.dp), color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp)
}

/** An album's cover, [size] square, rounded; the raised ground where it has none (a streamed album's). */
@Composable
private fun Cover(key: String?, size: Int, client: () -> ServerClient?) {
    val cover = rememberCover(key, if (size > 60) 300 else 120, client)
    Box(Modifier.size(size.dp).clip(RoundedCornerShape(8.dp)).background(paletteColor(Palette.BG_ELEV_2))) {
        cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
    }
}

/** A card, as Home's and Settings' are: the raised ground in a hairline frame, rounded. */
private fun card(): Modifier = Modifier.clip(RoundedCornerShape(12.dp)).background(paletteColor(Palette.BG_ELEV)).border(1.dp, paletteColor(Palette.BORDER), RoundedCornerShape(12.dp))
