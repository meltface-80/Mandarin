package com.musicd.server.android

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.pdf.PdfDocument
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaScannerConnection
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Log
import android.view.Surface
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.YearReports
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.File

/*
 * Your year in music exported (item 720), from the summary card's Export video and Export PDF (ReportCards.kt).
 * Export video films the report as it plays, from its first card to its last (seven cards of six seconds): the cards'
 * parts rising, the bars filling, the season's scenes moving, into an MP4 in Movies/Mandarin. Export PDF holds each card
 * until its parts have risen and makes it a page, into a PDF in Download/Mandarin. What is filmed or paged is the
 * report's own layer (ReportScreen.kt): not the phone's status bar, nor the controls, which are hidden meanwhile, nor
 * the word on how far it has got with its Stop, which lie over the layer.
 */

/** What's being exported. */
internal enum class ReportExportKind { VIDEO, PDF }

/** The report filmed into [file], [width]×[height] (YearReports.filmSize), H.264 in an MP4, as fast as frames are drawn. */
internal class ReportFilm(private val file: File, val width: Int, val height: Int) {
    private val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    private val surface: Surface
    private val muxer: MediaMuxer
    private val info = MediaCodec.BufferInfo()
    private var track = -1
    private var done = false

    init {
        val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
            setInteger(MediaFormat.KEY_BIT_RATE, 6_000_000)
            setInteger(MediaFormat.KEY_FRAME_RATE, 30)
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        }
        var input: Surface? = null
        var out: MediaMuxer? = null
        try {
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            input = codec.createInputSurface()
            codec.start()
            out = MediaMuxer(file.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        } catch (e: Exception) {
            runCatching { codec.stop() }
            codec.release()
            input?.release()
            throw e
        }
        surface = checkNotNull(input)
        muxer = checkNotNull(out)
    }

    /** [layer] as it stands now, a frame of the film; [density] the screen's. */
    fun frame(layer: GraphicsLayer, density: Density) {
        val c = surface.lockHardwareCanvas()
        try {
            c.drawColor(android.graphics.Color.BLACK)
            val w = layer.size.width.toFloat().coerceAtLeast(1f)
            val h = layer.size.height.toFloat().coerceAtLeast(1f)
            CanvasDrawScope().draw(density, LayoutDirection.Ltr, androidx.compose.ui.graphics.Canvas(c), Size(width.toFloat(), height.toFloat())) {
                scale(width / w, height / h, Offset.Zero) { drawLayer(layer) }
            }
        } finally { surface.unlockCanvasAndPost(c) }
        drain(false)
    }

    /** The film ended and written whole. */
    fun finish() {
        if (done) return
        done = true
        try {
            codec.signalEndOfInputStream()
            drain(true)
        } finally { close() }
    }

    /** The film stopped part way: nothing kept. */
    fun cancel() {
        if (done) return
        done = true
        runCatching { close() }
        file.delete()
    }

    private fun close() {
        runCatching { codec.stop() }
        codec.release()
        surface.release()
        if (track >= 0) runCatching { muxer.stop() }
        muxer.release()
    }

    // What the encoder has made written to the file; at the end, until it says it has made the last.
    private fun drain(end: Boolean) {
        var waits = 0
        while (true) {
            val i = codec.dequeueOutputBuffer(info, if (end) 10_000L else 0L)
            when {
                i == MediaCodec.INFO_TRY_AGAIN_LATER -> if (!end || ++waits > 300) return
                i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> { track = muxer.addTrack(codec.outputFormat); muxer.start() }
                i >= 0 -> {
                    val buf = codec.getOutputBuffer(i)
                    if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
                    if (buf != null && info.size > 0 && track >= 0) {
                        buf.position(info.offset)
                        buf.limit(info.offset + info.size)
                        muxer.writeSampleData(track, buf, info)
                    }
                    codec.releaseOutputBuffer(i, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
                }
            }
        }
    }
}

/** The report made pages into [file]: each card, as it stands once its parts have risen, a page 540 points wide. */
internal class ReportPages(private val file: File) {
    private val doc = PdfDocument()
    private var pages = 0

    /** [layer] as it stands now, the next page. */
    suspend fun page(layer: GraphicsLayer) {
        val shot = layer.toImageBitmap().asAndroidBitmap()
        val bitmap = if (shot.config == Bitmap.Config.HARDWARE) shot.copy(Bitmap.Config.ARGB_8888, false) else shot
        val w = 540
        val h = (540L * bitmap.height / bitmap.width.coerceAtLeast(1)).toInt().coerceAtLeast(1)
        val page = doc.startPage(PdfDocument.PageInfo.Builder(w, h, ++pages).create())
        page.canvas.drawBitmap(bitmap, null, Rect(0, 0, w, h), Paint(Paint.FILTER_BITMAP_FLAG))
        doc.finishPage(page)
        if (bitmap !== shot) bitmap.recycle()
    }

    /** The pages written. */
    fun finish() { try { file.outputStream().use { doc.writeTo(it) } } finally { doc.close() } }

    /** Stopped part way: nothing kept. */
    fun cancel() { runCatching { doc.close() }; file.delete() }
}

/**
 * The report filmed as it plays, from the first card (which the screen has just started again) until [ended] says
 * its last has had its six seconds, and a moment more; then saved as [name]. [said] how far it has got. Whether it was
 * saved: false if the phone couldn't film it or save it. Stopped (the coroutine cancelled), nothing is kept.
 */
internal suspend fun filmReport(context: Context, layer: GraphicsLayer, density: Density, name: String, ended: () -> Boolean, said: (String) -> Unit): Boolean {
    val file = ReportExports.scratch(context, name)
    val (w, h) = YearReports.filmSize(layer.size.width, layer.size.height)
    val film = withContext(Dispatchers.IO) { runCatching { ReportFilm(file, w, h) }.onFailure { Log.w("ReportExport", "no film", it) }.getOrNull() } ?: return false
    var whole = false
    try {
        val start = withFrameNanos { it }
        var last = 0L
        var stopAt = Long.MAX_VALUE
        while (true) {
            val now = withFrameNanos { it }
            if (stopAt == Long.MAX_VALUE && ended()) stopAt = now + 1_000_000_000L
            if (now >= stopAt) break
            // Thirty frames a second at most, however fast the screen draws.
            if (now - last < 33_000_000L) continue
            last = now
            film.frame(layer, density)
            said(YearReports.filming((now - start) / 1_000_000L))
        }
        withContext(Dispatchers.IO) { film.finish() }
        whole = true
    } catch (e: Exception) {
        if (e is CancellationException) throw e
        Log.w("ReportExport", "filming failed", e)
        return false
    } finally {
        if (!whole) film.cancel()
    }
    return withContext(Dispatchers.IO) { ReportExports.keep(context, file, name, ReportExportKind.VIDEO) }
}

/**
 * The report made pages: each card [show]n in turn and held until its parts have risen (YearReports.PAGE_MS), then
 * made a page; then saved as [name]. [said] which page. Whether it was saved. Stopped, nothing is kept.
 */
internal suspend fun pageReport(context: Context, layer: GraphicsLayer, name: String, show: (Int) -> Unit, said: (String) -> Unit): Boolean {
    val file = ReportExports.scratch(context, name)
    val pages = ReportPages(file)
    var whole = false
    try {
        for (i in YearReports.CARDS.indices) {
            show(i)
            said(YearReports.paging(i + 1))
            delay(YearReports.PAGE_MS)
            pages.page(layer)
        }
        withContext(Dispatchers.IO) { pages.finish() }
        whole = true
    } catch (e: Exception) {
        if (e is CancellationException) throw e
        Log.w("ReportExport", "pages failed", e)
        return false
    } finally {
        if (!whole) pages.cancel()
    }
    return withContext(Dispatchers.IO) { ReportExports.keep(context, file, name, ReportExportKind.PDF) }
}

internal object ReportExports {
    private const val TAG = "ReportExport"

    /** Where a film or PDF is made before it is saved: the cache's own folder, emptied each time. */
    fun scratch(context: Context, name: String): File {
        val dir = File(context.cacheDir, "report-export")
        dir.listFiles()?.forEach { it.delete() }
        dir.mkdirs()
        return File(dir, name)
    }

    /**
     * [file] saved as [name]: a film to Movies/Mandarin, a PDF to Download/Mandarin, where the phone's gallery and
     * Files show them. Android 10 on needs no permission for this; before that, the storage permission the app asks for.
     */
    fun keep(context: Context, file: File, name: String, kind: ReportExportKind): Boolean = try {
        val video = kind == ReportExportKind.VIDEO
        val mime = if (video) "video/mp4" else "application/pdf"
        val folder = if (video) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_DOWNLOADS
        if (Build.VERSION.SDK_INT >= 29) {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.RELATIVE_PATH, "$folder/Mandarin")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val r = context.contentResolver
            val where = if (video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Downloads.EXTERNAL_CONTENT_URI
            val uri = r.insert(where, values) ?: throw java.io.IOException("no place")
            try {
                r.openOutputStream(uri)?.use { out -> file.inputStream().use { it.copyTo(out) } } ?: throw java.io.IOException("no stream")
                r.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
            } catch (e: Exception) { r.delete(uri, null, null); throw e }
        } else {
            @Suppress("DEPRECATION")
            val dir = File(Environment.getExternalStoragePublicDirectory(folder), "Mandarin").apply { mkdirs() }
            val to = File(dir, name)
            file.copyTo(to, overwrite = true)
            MediaScannerConnection.scanFile(context, arrayOf(to.path), arrayOf(mime), null)
        }
        file.delete()
        true
    } catch (e: Exception) {
        Log.w(TAG, "keep failed", e)
        false
    }
}

/** How far the export has got ([words]), and Stop while it is under way ([stop] none once it is done), over the report's foot. */
@Composable
internal fun ReportExporting(words: String, stop: (() -> Unit)?, modifier: Modifier) {
    Row(modifier.navigationBarsPadding().padding(bottom = 24.dp).clip(RoundedCornerShape(24.dp)).background(Color(0xE6111111))
        .padding(start = 18.dp, end = 6.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(words, Modifier.parity("year-report.exporting").padding(vertical = 8.dp), color = Color.White, fontSize = 14.sp, lineHeight = 18.sp,
            fontWeight = FontWeight.W600, maxLines = 1)
        if (stop != null) Box(Modifier.parity("year-report.stop", Contract.label("year-report.stop")).clip(RoundedCornerShape(18.dp))
            .background(Color.White.copy(alpha = 0.16f)).clickable(onClick = stop).padding(horizontal = 14.dp, vertical = 8.dp)) {
            Text("Stop", color = Color.White, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W700, maxLines = 1)
        }
        else Box(Modifier.padding(end = 12.dp))
    }
}
