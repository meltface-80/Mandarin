package com.musicd.server.android

import androidx.compose.foundation.Image
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Album
import com.musicd.server.client.AlbumExtras
import com.musicd.server.client.GenreShort
import com.musicd.server.client.albumDate
import com.musicd.server.client.albumTitle
import com.musicd.server.client.AlbumVersion
import com.musicd.server.client.CatalogueVersion
import com.musicd.server.client.ArtistAct
import com.musicd.server.client.NavList
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.Failure
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.ServerClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import com.musicd.server.client.albumLength
import com.musicd.server.client.catalogueVersions

/*
 * An album's page on a phone held upright (item 349), as the page's album view at its width: the cover on top, centred;
 * under it the date, the rate, the length and the main genre on one centred line; the title across the page in Young Serif, the artists
 * under it; Play Now, Queue, the heart and ⋯; then its tabs, Tracks, Credits, About and, where it has them, Versions.
 * The album's genres, its label and its score are About's. A version chosen on Versions is shown in this page's place,
 * only its tracks, length and rate changing (AlbumScreen.kt): what is the album's own stays as it is.
 */

/** The tabs: Tracks, Discs for a box set (item 659), Credits, About, Versions where it has some, and Extra where it has pictures or booklets (item 662). */
internal val ALBUM_TABS = listOf("tracks", "discs", "credits", "about", "versions", "extra")

/** The date, the rate (its chip, hi-res in brass), the length and the main genre (item 566, as Mallard's; a long one by its short name, item 577), centred under the cover. */
@Composable
internal fun CentredFacts(a: Album, extras: AlbumExtras?) {
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    val date = albumDate(extras, a)
    val length = albumLength(a.tracks)
    Row(Modifier.parity("album.facts").fillMaxWidth().padding(top = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically) {
        val parts = mutableListOf<@Composable () -> Unit>()
        if (date.isNotEmpty()) parts += { Text(date, Modifier.parity("album.date"), color = dim, fontSize = 14.sp, lineHeight = 19.sp) }
        a.album.quality?.let { q ->
            parts += {
                val c = if (a.album.hires) MaterialTheme.colorScheme.secondary else dim
                val edge = if (a.album.hires) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline
                Text(q, Modifier.border(1.dp, edge, RoundedCornerShape(6.dp)).padding(horizontal = 7.dp, vertical = 1.dp), color = c, fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.W600)
            }
        }
        if (length.isNotEmpty()) parts += { Text(length, color = dim, fontSize = 14.sp, lineHeight = 19.sp) }
        a.genres.firstOrNull { it.isNotBlank() }?.let { g -> parts += { Text(GenreShort.of(g), Modifier.parity("album.genre-main"), color = dim, fontSize = 14.sp, lineHeight = 19.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) } }
        parts.forEachIndexed { i, part -> if (i > 0) Text("·", color = dim, fontSize = 14.sp); part() }
    }
}

/**
 * The head (item 349): the sleeve centred on top ([badges] on it), the date, rate and length centred under it, the title
 * across the page in Young Serif, the artists (a tap: their page) or a classical album's composers, and the notes; all of
 * it centred (item 539), on a phone and in a tablet's left column alike.
 */
@Composable
internal fun PhoneHead(a: Album, cover: ImageBitmap?, width: Dp, extras: AlbumExtras?, onPage: (String, String?) -> Unit,
                       badges: @Composable BoxScope.() -> Unit, onDisc: (NavList) -> Unit) {
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    Column(Modifier.fillMaxWidth()) {
        CentredCover(cover, a, width, badges)
        CentredFacts(a, extras)
        Text(albumTitle(a), Modifier.parity("album.title").fillMaxWidth().padding(top = 10.dp), fontFamily = youngSerif, fontSize = 30.sp, lineHeight = 34.sp,
            color = paletteColor(Palette.MODAL_TEXT), maxLines = 3, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        if (a.composers.isNotEmpty()) ComposerLines(a, onPage)
        else Row(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.Center) {
            (a.artists.ifEmpty { listOf(a.album.subtitle) }).forEachIndexed { i, name ->
                if (i > 0) Text(" · ", Modifier.parity("album.artist"), color = dim, fontSize = 17.sp)
                Text(name, Modifier.parity("album.artist", Contract.label("album.artist", 0, name)).clickable { onPage("artist", if (i == 0) ArtistAct.of(name, a.album.artistId) else name) },
                    color = MaterialTheme.colorScheme.secondary, fontSize = 17.sp, fontWeight = FontWeight.W600, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        HeadNotes(a, onDisc)
    }
}

/** The sleeve on top, centred, as wide as two thirds of the page and no wider than 300. */
@Composable
internal fun CentredCover(cover: ImageBitmap?, a: Album, width: Dp, badges: @Composable BoxScope.() -> Unit) {
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        val sleeve = RoundedCornerShape(10.dp)
        Box(Modifier.parity("album.cover").size(width).shadow(18.dp, sleeve).clip(sleeve).background(MaterialTheme.colorScheme.surfaceVariant)
            .border(1.dp, paletteColor(Palette.COVER_RING), sleeve)) {
            cover?.let { Image(it, contentDescription = a.album.title, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
            badges()
        }
    }
}

/** The tabs in their place in the page, under Play Now and Queue; HeldTabs holds them at the top as it scrolls (item 375). */
internal fun LazyListScope.phoneTabs(tab: String, versions: Int, scroll: ScrollState, extra: Boolean, discs: Boolean, onTab: (String) -> Unit) {
    item(key = TABS_KEY) { AlbumTabRow(tab, versions, scroll, extra, discs, onTab) }
}

private const val TABS_KEY = "album.tabs"

/** Where the line under the tabs is, in pixels from the list's top, while they are held there; null while they are in
    their place, scrolled down to or not yet reached. */
@Composable
internal fun rememberHeldTabs(list: LazyListState): State<Int?> {
    val seen = remember(list) { intArrayOf(-1, 0) }   // the tabs' place in the list and their height, as last laid out
    return remember(list) {
        derivedStateOf {
            val info = list.layoutInfo
            val t = info.visibleItemsInfo.firstOrNull { it.key == TABS_KEY }
            if (t != null) { seen[0] = t.index; seen[1] = t.size }
            when {
                t != null -> t.size.takeIf { t.offset <= info.viewportStartOffset && list.canScrollBackward }
                seen[0] >= 0 && list.firstVisibleItemIndex > seen[0] -> seen[1]
                else -> null
            }
        }
    }
}

/** The page cut off at the line under the tabs while they are held (item 375): what scrolls up past it isn't drawn, so
    the tracks never show through the tabs, and above the line, the whole width, is the page's own background and the
    cover's glow, not a bar painted over them. */
internal fun Modifier.clipUnderTabs(line: State<Int?>): Modifier = drawWithContent {
    val l = line.value
    if (l == null) drawContent() else clipRect(top = l.toFloat()) { this@drawWithContent.drawContent() }
}

/** The tabs held at the top of the page, over the line it is cut off at: the same row as in its place, scrolled sideways
    as it is, there only while held. */
@Composable
internal fun HeldTabs(line: State<Int?>, tab: String, versions: Int, scroll: ScrollState, extra: Boolean, discs: Boolean, onTab: (String) -> Unit) {
    if (line.value == null) return
    Box(Modifier.fillMaxWidth().padding(horizontal = 18.dp)) { AlbumTabRow(tab, versions, scroll, extra, discs, onTab) }
}

/** The tabs' row: its words tracked out, the one open in the text's colour over a brass bar; Versions with how many.
    Centred, with room at each side for Back at the corner (item 373), never a bar behind them; across the row a step
    sideways where a narrow phone hasn't room for them all. */
@Composable
internal fun AlbumTabRow(tab: String, versions: Int, scroll: ScrollState, extra: Boolean, discs: Boolean, onTab: (String) -> Unit) {
    val faint = paletteColor(Palette.TEXT_FAINT)
    val brass = MaterialTheme.colorScheme.primary
    Column(Modifier.fillMaxWidth()) {
        // The page's whole width (item 665): Tracks to Extra in a row on a phone, sideways only past that (Versions too).
        Row(Modifier.fillMaxWidth().horizontalScroll(scroll), horizontalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterHorizontally)) {
            ALBUM_TABS.forEachIndexed { i, t ->
                if (t == "versions" && versions < 2 || t == "extra" && !extra || t == "discs" && !discs) return@forEachIndexed
                val on = t == tab
                // As wide as its words, its bar under them as wide (item 355: a bar filling the row took the row, the tabs after it squeezed into a letter a line).
                Column(Modifier.parity("album.tab", Contract.label("album.tab", i)).width(IntrinsicSize.Max).clickable { onTab(t) }.padding(top = 12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(Contract.label("album.tab", i).uppercase(), color = if (on) paletteColor(Palette.MODAL_TEXT) else faint, fontSize = 13.sp,
                            fontWeight = FontWeight.Bold, letterSpacing = 0.06.em)
                        if (t == "versions") Text("$versions", Modifier.clip(RoundedCornerShape(999.dp)).background(paletteColor(Palette.ACCENT_SOFT)).padding(horizontal = 7.dp, vertical = 1.dp),
                            color = brass, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    }
                    Box(Modifier.padding(top = 10.dp).height(2.dp).fillMaxWidth().background(if (on) brass else androidx.compose.ui.graphics.Color.Transparent))
                }
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
    }
}

/** About's head: the album's genres (a tap: the genre's albums) and its score. */
internal fun LazyListScope.aboutHead(a: Album, extras: AlbumExtras?, onPage: (String, String?) -> Unit) {
    if (a.genres.isEmpty() && extras?.scoreText == null) return
    item {
        Column(Modifier.parity("album.about-facts").fillMaxWidth().padding(top = 18.dp)) {
            if (a.genres.isNotEmpty()) GenreChips(a.genres, "album", center = false, modifier = Modifier.fillMaxWidth()) { onPage("genre", it) }
            val e = extras ?: return@Column
            if (e.scoreText != null) Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                val dim = MaterialTheme.colorScheme.onSurfaceVariant
                e.scoreText?.let { Text(it + if (e.bestNewMusic) " BNM" else "", color = dim, fontSize = 14.sp, lineHeight = 19.sp) }
            }
        }
    }
}

/**
 * The Versions tab (item 349, as the page's): how many, then a row each, the main first: its cover, its edition, its
 * rate, its tracks, length and year, the main one's and the one open's tags; a tap shows it in this page's place
 * ([onOpen]); its ⋯ plays it ([onPlay]) or makes it the main version ([onMain]).
 */
internal fun LazyListScope.albumVersions(a: Album, catalogue: List<CatalogueVersion>, client: () -> ServerClient?, onOpen: (AlbumVersion) -> Unit, onPlay: (AlbumVersion) -> Unit,
                                         onMain: (AlbumVersion) -> Unit, onFav: (FavAsk) -> Unit) {
    // An album of one version has the tab where Qobuz or Tidal has it (item 555): its own row first, then theirs.
    val list = if (a.versions.size > 1) a.versions else listOf(AlbumVersion(a.album, "", true, true, from = CatalogueVersion.sourceName(a.album.source)))
    item {
        Row(Modifier.parity("album.versions").fillMaxWidth().padding(top = 16.dp, bottom = 6.dp), verticalAlignment = Alignment.Bottom) {
            Text(AlbumVersion.head(list.size + catalogue.size), Modifier.weight(1f), color = paletteColor(Palette.MODAL_TEXT), fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text(AlbumVersion.HEAD_NOTE, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp)
        }
    }
    itemsIndexed(list, key = { _, v -> "v" + v.album.offset }) { _, v -> VersionRow(v, client, onOpen, onPlay, onMain, onFav) }
    itemsIndexed(catalogue, key = { _, c -> "c" + c.service + c.id }) { _, c -> CatalogueRow(c, client, onFav) }
}

/** ⊕ or ⊖ asked for: [service]'s album [id] made a favourite or not ([on]); [from] its name; [version] the library's version taken off, if one. */
internal data class FavAsk(val service: String, val id: String, val on: Boolean, val from: String, val version: AlbumVersion? = null)

/** ⊕ or ⊖ (the page's .album-version-fav): [modifier] carrying its key and its tap. */
@Composable
private fun FavDisc(add: Boolean, modifier: Modifier) {
    Box(modifier.size(40.dp).clip(CircleShape).border(1.dp, MaterialTheme.colorScheme.outline, CircleShape), contentAlignment = Alignment.Center) {
        Text(if (add) "⊕" else "⊖", color = if (add) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 22.sp, lineHeight = 24.sp)
    }
}

/** The album on Qobuz or Tidal the library hasn't (item 555): its cover, name, where from, its facts; ⊕ (⊖ where a favourite already). */
@Composable
private fun CatalogueRow(c: CatalogueVersion, client: () -> ServerClient?, onFav: (FavAsk) -> Unit) {
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    Row(Modifier.parity("album.version-catalogue").fillMaxWidth().padding(vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        val art = rememberImage(c.image, client)
        Box(Modifier.size(88.dp).clip(RoundedCornerShape(7.dp)).background(paletteColor(Palette.BG_ELEV_2))) {
            art?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
        }
        Column(Modifier.weight(1f)) {
            Text(c.name, color = paletteColor(Palette.MODAL_TEXT), fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
            if (c.format.isNotEmpty()) Text(c.format, Modifier.padding(top = 4.dp), color = paletteColor(Palette.MODAL_TEXT), fontSize = 14.sp, fontWeight = FontWeight.W600)
            if (c.facts.isNotEmpty()) Text(c.facts, Modifier.padding(top = 3.dp), color = dim, fontSize = 13.sp)
        }
        if (c.favourite) FavDisc(false, Modifier.parity("album.version-remove", Contract.label("album.version-remove", 0, c.from)).clickable { onFav(FavAsk(c.service, c.id, false, c.from)) })
        else FavDisc(true, Modifier.parity("album.version-add", Contract.label("album.version-add", 0, c.from)).clickable { onFav(FavAsk(c.service, c.id, true, c.from)) })
    }
    HorizontalDivider(color = paletteColor(Palette.PANEL_HAIRLINE))
}

@Composable
private fun VersionRow(v: AlbumVersion, client: () -> ServerClient?, onOpen: (AlbumVersion) -> Unit, onPlay: (AlbumVersion) -> Unit, onMain: (AlbumVersion) -> Unit, onFav: (FavAsk) -> Unit) {
    val brass = MaterialTheme.colorScheme.primary
    val dim = MaterialTheme.colorScheme.onSurfaceVariant
    var menu by remember { mutableStateOf(false) }
    Row(Modifier.parity("album.version", Contract.label("album.version", 0, v.words)).fillMaxWidth()
        .let { if (v.current) it.background(paletteColor(Palette.ACCENT_SOFT)) else it }
        .clickable(enabled = !v.current) { onOpen(v) }.padding(vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        val art = rememberTileCover(v.album.imageKey, 240, client)
        Box(Modifier.size(88.dp).clip(RoundedCornerShape(7.dp)).background(paletteColor(Palette.BG_ELEV_2))) {
            art?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
        }
        Column(Modifier.weight(1f)) {
            Text(v.name, color = paletteColor(Palette.MODAL_TEXT), fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
            if (v.format.isNotEmpty()) Text(v.format, Modifier.padding(top = 4.dp), color = paletteColor(Palette.MODAL_TEXT), fontSize = 14.sp, fontWeight = FontWeight.W600)
            if (v.facts.isNotEmpty()) Text(v.facts, Modifier.padding(top = 3.dp), color = dim, fontSize = 13.sp)
            if (v.main || v.current) Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (v.main) Text(AlbumVersion.MAIN_TAG.uppercase(), Modifier.clip(RoundedCornerShape(999.dp)).background(brass).padding(horizontal = 8.dp, vertical = 2.dp),
                    color = MaterialTheme.colorScheme.onPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                if (v.current) Text(AlbumVersion.VIEWING_TAG.uppercase(), Modifier.border(1.dp, brass, RoundedCornerShape(999.dp)).padding(horizontal = 8.dp, vertical = 2.dp),
                    color = brass, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            }
        }
        // ⊖: a version from Qobuz or Tidal taken off your favourites there (item 555).
        val src = v.album.source
        val sid = v.album.serviceId
        if (src != null && src != "local" && sid != null) {
            val from = CatalogueVersion.sourceName(src)
            FavDisc(false, Modifier.parity("album.version-remove", Contract.label("album.version-remove", 0, from)).clickable { onFav(FavAsk(src, sid, false, from, v)) })
        }
        Box {
            Icon(painterResource(R.drawable.np_more), contentDescription = Contract.label("album.version-more"),
                modifier = Modifier.parity("album.version-more", Contract.label("album.version-more")).clickable { menu = true }.padding(4.dp).size(24.dp), tint = dim)
            DropdownMenu(expanded = menu, onDismissRequest = { menu = false }, containerColor = paletteColor(Palette.BG_ELEV_2)) {
                DropdownMenuItem(text = { Text(Contract.label("album.version-play")) }, modifier = Modifier.parity("album.version-play", Contract.label("album.version-play")),
                    onClick = { menu = false; onPlay(v) })
                if (!v.main) DropdownMenuItem(text = { Text(Contract.label("album.version-make-main")) }, modifier = Modifier.parity("album.version-make-main", Contract.label("album.version-make-main")),
                    onClick = { menu = false; onMain(v) })
            }
        }
    }
    HorizontalDivider(color = paletteColor(Palette.PANEL_HAIRLINE))
}

/**
 * Another version chosen to be shown ([shown]), or its versions changed ([refresh]): it alone read and handed over
 * ([onShown]), the rest of the page as it was, nothing else asked again; where it can't be read, what to say and the one
 * shown before ([onFailed]). Not a phone's own album, which has no versions.
 */
@Composable
internal fun VersionSwitch(album: Album?, shown: Long, refresh: Int, phone: Boolean, client: () -> ServerClient?, onShown: (Album) -> Unit, onFailed: (String, Long) -> Unit) {
    LaunchedEffect(shown, refresh) {
        val cur = album ?: return@LaunchedEffect
        if (phone || cur.album.offset == shown && refresh == 0) return@LaunchedEffect
        val c = client() ?: return@LaunchedEffect
        withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.album(shown) } }
            .onSuccess(onShown).onFailure { onFailed(Failure.said(it, "Couldn't load that version"), cur.album.offset) }
    }
}

/** The album on Qobuz and Tidal the library hasn't (item 555): its rows on the Versions tab, read again as [refresh] changes. */
@Composable
internal fun rememberCatalogue(offset: Long, shown: Long, refresh: Int, phone: Boolean, client: () -> ServerClient?): List<CatalogueVersion> {
    var catalogue by remember(offset) { mutableStateOf<List<CatalogueVersion>>(emptyList()) }
    LaunchedEffect(shown, refresh) {
        val c = client() ?: return@LaunchedEffect
        if (phone) return@LaunchedEffect   // the phone's own album has no versions
        catalogue = withContext(Dispatchers.IO) { runCatching { c.catalogueVersions(shown) }.getOrNull() } ?: emptyList()
    }
    return catalogue
}
