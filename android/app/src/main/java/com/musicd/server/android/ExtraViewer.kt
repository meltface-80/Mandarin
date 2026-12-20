package com.musicd.server.android

import android.graphics.BitmapFactory
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.AlbumFile
import com.musicd.server.client.Booklet
import com.musicd.server.client.Contract
import com.musicd.server.client.Extra
import com.musicd.server.client.ServerClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Extra's viewer (item 662, docs/specs/screens.json, extra, as Rouen's album-extra.md §5): over the album page,
 * black, each file a slide as big as it fits, swiped left and right, "3 of 12" at the foot and ‹ at the top left to
 * close it (Back too). A picture is the tile's until its own has come: the server's JPEG of it, else the file itself;
 * pinch or a double tap zooms it, and a zoomed picture pans rather than turning to the next. A booklet's slide is its
 * symbol, its name and Open booklet ([onBooklet]); a picture that can't be shown either way says so.
 */
@Composable
internal fun ExtraViewer(offset: Long, files: List<AlbumFile>, start: Int, client: () -> ServerClient?, onBooklet: (Booklet) -> Unit, onClose: () -> Unit) {
    BackHandler(onBack = onClose)
    val pager = rememberPagerState(initialPage = start.coerceIn(0, maxOf(0, files.size - 1))) { files.size }
    var zoomed by remember { mutableStateOf(false) }
    val brass = MaterialTheme.colorScheme.primary
    Box(Modifier.parity("extra.viewer").fillMaxSize().background(Color.Black)) {
        HorizontalPager(pager, Modifier.fillMaxSize(), userScrollEnabled = !zoomed, beyondViewportPageCount = 1) { i ->
            val f = files[i]
            if (f.booklet) BookletSlide(f, onBooklet) else PictureSlide(offset, f, client) { on -> if (pager.currentPage == i) zoomed = on }
        }
        Box(Modifier.fillMaxSize().safeDrawingPadding()) {
            FilledIconButton(onClick = onClose, colors = IconButtonDefaults.filledIconButtonColors(containerColor = brass, contentColor = MaterialTheme.colorScheme.onPrimary),
                modifier = Modifier.parity("extra.close", Contract.label("extra.close")).padding(12.dp).size(40.dp).align(Alignment.TopStart)) {
                Icon(painterResource(R.drawable.np_back), contentDescription = null, modifier = Modifier.size(22.dp))
            }
            Text(Extra.count(pager.currentPage, files.size), Modifier.parity("extra.count").align(Alignment.BottomCenter).padding(bottom = 14.dp),
                color = Color.White.copy(alpha = 0.75f), fontSize = 13.sp, lineHeight = 18.sp)
        }
    }
}

/** A booklet's slide: its symbol, its name and Open booklet, the way to it from the viewer. */
@Composable
private fun BookletSlide(f: AlbumFile, onBooklet: (Booklet) -> Unit) {
    val brass = MaterialTheme.colorScheme.primary
    Column(Modifier.parity("extra.booklet").fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(painterResource(R.drawable.np_booklet), contentDescription = null, tint = brass, modifier = Modifier.size(64.dp))
        Text(f.name, color = Color.White, fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Button(onClick = { onBooklet(f.asBooklet()) }, colors = ButtonDefaults.buttonColors(containerColor = brass, contentColor = MaterialTheme.colorScheme.onPrimary),
            modifier = Modifier.parity("extra.open-booklet", Contract.label("extra.open-booklet"))) {
            Text(Contract.label("extra.open-booklet"), fontWeight = FontWeight.Bold)
        }
    }
}

/** A picture's slide: as big as it fits, its tile standing in until it comes; pinched or double tapped, zoomed ([onZoom]). */
@Composable
private fun PictureSlide(offset: Long, f: AlbumFile, client: () -> ServerClient?, onZoom: (Boolean) -> Unit) {
    val config = LocalConfiguration.current
    val density = LocalDensity.current
    // Drawn no bigger than twice the screen's long side (4096 at most): a phone's memory holds three slides at once.
    val most = remember(config.screenWidthDp, config.screenHeightDp) {
        with(density) { (maxOf(config.screenWidthDp, config.screenHeightDp).dp.toPx() * 2).toInt().coerceIn(1024, 4096) }
    }
    val tile = rememberImage(client()?.url(Extra.thumbPath(offset, f.id)), client)
    var full by remember(f.id) { mutableStateOf<ImageBitmap?>(null) }
    var failed by remember(f.id) { mutableStateOf(false) }
    LaunchedEffect(f.id) {
        val c = client() ?: return@LaunchedEffect
        full = withContext(Dispatchers.IO) { Extra.viewPaths(offset, f).firstNotNullOfOrNull { p -> runCatching { fitted(c.bytes(c.url(p)), most) }.getOrNull() } }
        failed = full == null
    }
    var scale by remember(f.id) { mutableFloatStateOf(1f) }
    var pan by remember(f.id) { mutableStateOf(Offset.Zero) }
    fun zoom(to: Float, by: Offset = Offset.Zero) {
        scale = to.coerceIn(1f, 5f)
        pan = if (scale == 1f) Offset.Zero else pan + by
        onZoom(scale > 1f)
    }
    val shown = full ?: tile
    Box(Modifier.parity("extra.picture", Contract.label("extra.picture", 0, f.name)).fillMaxSize()
        .pointerInput(f.id) { detectTapGestures(onDoubleTap = { zoom(if (scale > 1f) 1f else 2.5f) }) }
        .pointerInput(f.id) {
            // Two fingers zoom; one pans a zoomed picture. Unzoomed, one finger is left to the pager, which turns the slide.
            awaitEachGesture {
                awaitFirstDown(requireUnconsumed = false)
                do {
                    val event = awaitPointerEvent()
                    if (event.changes.count { it.pressed } >= 2 || scale > 1f) {
                        zoom(scale * event.calculateZoom(), event.calculatePan())
                        event.changes.forEach { if (it.positionChanged()) it.consume() }
                    }
                } while (event.changes.any { it.pressed })
            }
        }, contentAlignment = Alignment.Center) {
        if (shown != null) Image(shown, contentDescription = f.name, contentScale = ContentScale.Fit,
            modifier = Modifier.fillMaxSize().graphicsLayer { scaleX = scale; scaleY = scale; translationX = pan.x; translationY = pan.y })
        else if (failed) Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(painterResource(R.drawable.ex_picture), contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(56.dp))
            Text(f.name, color = Color.White, fontSize = 15.sp, textAlign = TextAlign.Center)
            Text(Extra.CANT_SHOW, Modifier.parity("extra.cant-show"), color = Color.White.copy(alpha = 0.7f), fontSize = 13.sp, textAlign = TextAlign.Center)
        }
    }
}

/* A picture decoded no bigger than [most] on its long side (halved as often as it takes), or null when it isn't one. */
private fun fitted(bytes: ByteArray, most: Int): ImageBitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > most) sample *= 2
    return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })?.asImageBitmap()
}
