package com.musicd.server.android

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonColors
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Album
import com.musicd.server.client.AlbumFile
import com.musicd.server.client.Contract
import com.musicd.server.client.Extra
import com.musicd.server.client.LibraryClient
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * An album's Extra (item 662, docs/specs/screens.json, album, as Rouen's album-extra.md §4): every picture and booklet
 * in its folders. On a phone or a tablet held upright, the EXTRA tab, last, a grid of square tiles, three across on a
 * phone and four on a tablet, each the picture (or the booklet's symbol) over its name; on a tablet held sideways, a
 * button at the top right corner. A tile, or the button, opens the viewer (ExtraViewer.kt). Nothing to show, no tab and
 * no button: an album streamed, the phone's own, or one whose folders hold no picture and no booklet.
 */
@Composable
internal fun rememberAlbumFiles(offset: Long, a: Album?, phone: String?, client: () -> ServerClient?): List<AlbumFile> {
    var files by remember(offset) { mutableStateOf<List<AlbumFile>>(emptyList()) }
    val local = a != null && phone == null && (a.album.source == null || a.album.source == "local")
    LaunchedEffect(offset, local) {
        if (!local) return@LaunchedEffect
        val c = client() ?: return@LaunchedEffect
        files = withContext(Dispatchers.IO) { runCatching { LibraryClient { c.getJson(it) }.albumFiles(offset) }.getOrNull().orEmpty() }
    }
    return files
}

/** The tab's grid: [columns] tiles a row, the last row's room kept. A tap opens the viewer at that file ([onOpen]). */
internal fun LazyListScope.extraGrid(offset: Long, files: List<AlbumFile>, columns: Int, client: () -> ServerClient?, onOpen: (Int) -> Unit) {
    item { Spacer(Modifier.height(16.dp)) }
    files.indices.chunked(columns).forEach { row ->
        item {
            Row(Modifier.fillMaxWidth().padding(bottom = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                for (i in row) ExtraTile(offset, files[i], client, Modifier.weight(1f)) { onOpen(i) }
                repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

/** A tile: the picture, cut to a square; a booklet's symbol, or a picture's that can't be shown small; its name under it. */
@Composable
private fun ExtraTile(offset: Long, f: AlbumFile, client: () -> ServerClient?, modifier: Modifier, onOpen: () -> Unit) {
    val brass = MaterialTheme.colorScheme.primary
    Column(modifier.parity("album.extra-tile", Contract.label("album.extra-tile", 0, f.name)).clickable(onClick = onOpen)) {
        Box(Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(4.dp)).background(paletteColor(Palette.ACCENT_SOFT)), contentAlignment = Alignment.Center) {
            val image = if (f.booklet) null else rememberImage(client()?.url(Extra.thumbPath(offset, f.id)), client)
            if (image != null) Image(image, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
            else Icon(painterResource(if (f.booklet) R.drawable.np_booklet else R.drawable.ex_picture), contentDescription = null, tint = brass, modifier = Modifier.size(36.dp))
        }
        Text(f.name, Modifier.padding(top = 6.dp), color = MaterialTheme.colorScheme.onSurfaceVariant, fontSize = 12.sp, lineHeight = 16.sp,
            maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** A tablet held sideways: Extra's button at the top right corner, as Back's at the left, opening the viewer at its first. */
@Composable
internal fun ExtraButton(colors: IconButtonColors, onClick: () -> Unit) {
    FilledIconButton(onClick = onClick, colors = colors, modifier = Modifier.parity("album.extra-button", Contract.label("album.extra-button")).size(40.dp)) {
        Icon(painterResource(R.drawable.ex_picture), contentDescription = null, modifier = Modifier.size(20.dp))
    }
}
