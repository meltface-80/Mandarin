package com.musicd.server.android

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Album
import com.musicd.server.client.AlbumExtras
import com.musicd.server.client.Contract
import com.musicd.server.client.Disc
import com.musicd.server.client.Extra
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.Palette
import com.musicd.server.client.Review
import com.musicd.server.client.ServerClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * A box set's discs on its page (item 659, docs/specs/screens.json, album, as Rouen's box-sets.md §3 and §4): how the
 * list of tracks is split ([discs], all of them; [only], a disc's page's own), and what each disc's line does: its
 * cover opens the disc's page ([onOpen]), its round button plays it ([onPlay]).
 */
internal class BoxView(val offset: Long, val discs: List<Disc>, val only: Disc?, val onOpen: (Disc) -> Unit, val onPlay: (Disc) -> Unit)

/** A disc's cover: the picture in its folder named cover, front or folder ([Disc.cover]), else the box's own. */
@Composable
internal fun rememberDiscCover(offset: Long, d: Disc?, a: Album, size: Int, client: () -> ServerClient?): ImageBitmap? {
    val own = rememberImage(d?.cover?.let { id -> client()?.url(if (size > 480) Extra.viewPath(offset, id) else Extra.thumbPath(offset, id)) }, client)
    val box = rememberCover(a.album.imageKey, if (size > 480) 640 else 160, client)
    return own ?: box
}

/**
 * The line before a disc's tracks on the box's list, as Roon draws it: the disc's cover (a tap: the disc's page),
 * its name over "Disc 1 · 8 tracks · 35 min", and a round button playing the disc from its first track.
 */
@Composable
internal fun DiscLine(a: Album, d: Disc, box: BoxView, client: () -> ServerClient?) {
    val brass = MaterialTheme.colorScheme.primary
    Column(Modifier.parity("album.disc-line").fillMaxWidth().padding(top = 14.dp)) {
        Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            val cover = rememberDiscCover(box.offset, d, a, 160, client)
            Box(Modifier.parity("album.disc-cover", Contract.label("album.disc-cover", 0, d.label)).size(48.dp).clip(RoundedCornerShape(4.dp))
                .background(paletteColor(Palette.ACCENT_SOFT)).clickable { box.onOpen(d) }) {
                cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
            }
            Column(Modifier.weight(1f)) {
                Text(d.label, color = paletteColor(Palette.MODAL_TEXT), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(d.line, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, lineHeight = 17.sp)
            }
            Box(Modifier.parity("album.disc-play", Contract.label("album.disc-play", 0, d.label)).size(36.dp).clip(CircleShape).background(brass)
                .clickable { box.onPlay(d) }, contentAlignment = Alignment.Center) {
                Icon(painterResource(R.drawable.np_play), contentDescription = null, tint = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(18.dp))
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
    }
}

/**
 * The Discs tab (a phone or a tablet held upright) or section (a tablet held sideways): a row a disc, in disc order, its
 * cover, its name and "Disc 1 · 10 tracks · 41 min"; the disc open marked; a tap opens the disc's page ([onOpen]).
 */
internal fun LazyListScope.albumDiscs(a: Album, offset: Long, open: Disc?, client: () -> ServerClient?, head: Boolean, onOpen: (Disc) -> Unit) {
    if (head) tracksHead("Discs")
    for (d in a.box) item {
        val on = open?.n == d.n
        Row(Modifier.parity("album.disc", Contract.label("album.disc", 0, d.label)).fillMaxWidth().clip(RoundedCornerShape(10.dp))
            .background(if (on) paletteColor(Palette.ACCENT_SOFT) else androidx.compose.ui.graphics.Color.Transparent)
            .clickable { onOpen(d) }.padding(horizontal = 4.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            val cover = rememberDiscCover(offset, d, a, 160, client)
            Box(Modifier.size(56.dp).clip(RoundedCornerShape(4.dp)).background(paletteColor(Palette.ACCENT_SOFT))) {
                cover?.let { Image(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize()) }
            }
            Column(Modifier.weight(1f)) {
                Text(d.label, color = paletteColor(Palette.MODAL_TEXT), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(d.line, color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, lineHeight = 17.sp)
            }
        }
    }
}

/** A disc's page's head: the disc's name for the album's, and "From {box} · disc 1 of 13" under it; the box's own as it is. */
internal fun discHead(a: Album, open: Disc?): Album =
    open?.let { d -> a.copy(album = a.album.copy(title = d.label, baseTitle = null, box = com.musicd.server.client.Box(a.album.title, d.n.toInt(), a.box.size)), versionYear = null) } ?: a

/**
 * A disc's page's review (as Rouen's box-sets.md §4.1): the album the disc is, found by its title and the box's artist,
 * else the box's ([extras]); a disc with no title of its own, the box's.
 */
@Composable
internal fun rememberDiscReview(open: Disc?, album: Album?, extras: AlbumExtras?, client: () -> ServerClient?): Review? {
    var own by remember(open) { mutableStateOf<AlbumExtras?>(null) }
    LaunchedEffect(open) {
        val title = open?.title ?: return@LaunchedEffect
        val a = album ?: return@LaunchedEffect
        val c = client() ?: return@LaunchedEffect
        own = withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.albumExtras(title, a.album.subtitle) }.getOrNull() }
    }
    return (if (open != null) own?.review else null) ?: extras?.review
}
