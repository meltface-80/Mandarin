package com.musicd.server.android

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.HomeIcons
import com.musicd.server.client.HomeRow
import com.musicd.server.client.HomeRowsSettings
import com.musicd.server.client.HomeServices
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.WallPrefs

/*
 * Home's icons (item 657): each of the owner's rows an icon in a grid, two to a row on a phone, three on a tablet upright
 * and five on its side (core HomeIcons.columns), in Settings → Home Screen's order read left to right. An icon is its
 * grid's first four albums 2 × 2 (the Library's in its sort, Artists' their pictures, Bookmarks' each one's first, Smart
 * Picks' today's, Qobuz's and Tidal's the account's newest favourites, item 658; Stats' the last four albums played, item 681), its name under it; the genres a symbol of their own. Tapped, it opens its grid. A row that hides
 * itself when it has nothing (HomeKept.hidesWhenEmpty) has no icon then. The screens contract's `home`.
 */

/** One of Home's icons: its row's [id], its [name], the pictures its 2 × 2 shows ([covers]), else its [symbol], and what a tap opens. */
internal class HomeIcon(val id: String, val name: String, val covers: List<String>, val symbol: Int?, val onTap: () -> Unit)

/** What each of Home's icons opens: a row's grid by its id, and the screens of their own. */
internal class HomeIconTaps(val onWall: (String, String) -> Unit, val onLibrary: () -> Unit, val onPicks: () -> Unit, val onBookmarks: () -> Unit,
                            val onArtists: () -> Unit, val onGenres: () -> Unit, val onService: (String) -> Unit, val onHistory: () -> Unit,
                            val onStats: () -> Unit)

/** The icons of the owner's rows that are on, in their order, each with its pictures as last read (HomeKept). */
internal fun homeIcons(layout: List<HomeRow>, taps: HomeIconTaps): List<HomeIcon> {
    val out = ArrayList<HomeIcon>()
    for (row in layout) {
        if (!HomeKept.on(row)) continue
        // A Qobuz or Tidal section (item 568): its albums' covers, the album grid of them tapped.
        HomeServices.section(row)?.let { sec ->
            val albums = SectionsKept.albums[HomeServices.id(sec)].orEmpty()
            out += HomeIcon(row.id, HomeServices.iconName(sec), HomeIcons.covers(albums.mapIndexed { i, a -> HomeServices.summary(a, i).imageKey }), null) { taps.onWall(row.id, "") }
            continue
        }
        val name = HomeRowsSettings.TITLES[row.id] ?: continue
        when (row.id) {
            "picks" -> if (HomeKept.picks.isNotEmpty()) out += HomeIcon(row.id, name, HomeIcons.covers(HomeKept.picks.map { it.imageKey ?: it.image }), null, taps.onPicks)
            "bookmarks" -> if (BookmarksKept.tiles.isNotEmpty()) out += HomeIcon(row.id, name, HomeIcons.covers(BookmarksKept.tiles.map { it.covers.firstOrNull() }), null, taps.onBookmarks)
            "artists" -> out += HomeIcon(row.id, name, HomeIcons.covers(HomeKept.artists), null, taps.onArtists)
            "genres" -> out += HomeIcon(row.id, name, emptyList(), R.drawable.hm_genres, taps.onGenres)
            // Stats (item 681): the last four albums played (Recently played's), so they change; a chart's symbol until one is.
            // While the year in music made on 24 December waits, it is named for it, and opens it (item 683).
            "stats" -> {
                val played = HomeIcons.covers(HomeKept.rows["history"]?.albums.orEmpty().map { it.imageKey })
                out += HomeIcon(row.id, HomeKept.readyTitle ?: name, played, if (played.isEmpty()) R.drawable.hm_stats else null, taps.onStats)
            }
            // Qobuz and Tidal (item 658): the account's newest favourites, its browser's Favourites tapped; signed out, no icon (HomeKept.on).
            "qobuz", "tidal", "spotify" -> out += HomeIcon(row.id, name, HomeIcons.covers(HomeKept.serviceFavourites[row.id].orEmpty()), null) { taps.onService(row.id) }
            else -> {
                val kept = HomeKept.rows[row.id] ?: continue
                if (HomeKept.hidesWhenEmpty(row.id) && kept.albums.isEmpty()) continue
                // Recently played (item 671): Listening History, its search and sort, where its own grid was.
                val tap = when (row.id) { "library" -> taps.onLibrary; "history" -> taps.onHistory; else -> ({ taps.onWall(row.id, "") }) }
                out += HomeIcon(row.id, name, HomeIcons.covers(kept.albums.map { it.imageKey }), null, tap)
            }
        }
    }
    return out
}

/** How many icons to a row on this screen, as it is held now. */
@Composable
internal fun homeColumns(): Int {
    val conf = LocalConfiguration.current
    return HomeIcons.columns(conf.smallestScreenWidthDp, conf.screenWidthDp > conf.screenHeightDp)
}

/** A row of the grid: its icons side by side, as wide as each other, the rest of a last row left empty. */
@Composable
internal fun HomeIconRow(icons: List<HomeIcon>, cols: Int, prefs: WallPrefs, client: () -> ServerClient?) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        for (icon in icons) HomeIconView(icon, prefs, client, Modifier.weight(1f))
        repeat(cols - icons.size) { Spacer(Modifier.weight(1f)) }
    }
}

/**
 * An icon, a card (item 666): on the raised ground in a hairline frame, rounded, its 2 × 2 (Bookmarks' MarkCovers) or
 * its symbol inset in it, then a hairline across and its name under that.
 */
@Composable
private fun HomeIconView(icon: HomeIcon, prefs: WallPrefs, client: () -> ServerClient?, modifier: Modifier) {
    val card = RoundedCornerShape(12.dp)
    Column(modifier.parity("home.icon", Contract.label("home.icon", 0, icon.name)).clip(card).background(paletteColor(Palette.BG_ELEV))
        .border(1.dp, paletteColor(Palette.BORDER), card).clickable(onClick = icon.onTap)) {
        Box(Modifier.fillMaxWidth().padding(10.dp)) {
            if (icon.symbol != null) {
                Box(Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(6.dp)).background(paletteColor(Palette.BG_ELEV_2)), contentAlignment = Alignment.Center) {
                    Icon(painterResource(icon.symbol), contentDescription = null, tint = MaterialTheme.colorScheme.secondary, modifier = Modifier.parity("home.icon-symbol").fillMaxSize(0.42f))
                }
            } else MarkCovers(icon.covers, Modifier.parity("home.icon-art"), client, gap = 2.dp)
        }
        HorizontalDivider(color = paletteColor(Palette.BORDER))
        Text(icon.name, Modifier.parity("home.icon-name").padding(horizontal = 12.dp, vertical = 10.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = (13 * prefs.text).sp,
            lineHeight = (17 * prefs.text).sp, fontWeight = FontWeight.W600, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/**
 * A view's first four covers, 2 × 2 (the page's .marks-art; one alone fills it, none leaves the ground), [size] square
 * (none: the width it is given), [gap] between them.
 */
@Composable
internal fun MarkCovers(keys: List<String>, modifier: Modifier, client: () -> ServerClient?, size: Dp? = null, gap: Dp = 1.dp) {
    val box = (if (size != null) modifier.width(size) else modifier.fillMaxWidth()).aspectRatio(1f).clip(RoundedCornerShape(6.dp)).background(paletteColor(Palette.BG_ELEV_2))
    val n = if (keys.size == 1) 1 else 2
    Column(box, verticalArrangement = Arrangement.spacedBy(gap)) {
        for (r in 0 until n) Row(Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(gap)) {
            for (c in 0 until n) Box(Modifier.weight(1f).fillMaxSize()) {
                keys.getOrNull(r * 2 + c)?.let { k ->
                    key(k) { rememberCover(k, 240, client)?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) } }
                }
            }
        }
    }
}
