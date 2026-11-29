package com.musicd.server.android

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.Palette
import com.musicd.server.client.PicksWhy
import com.musicd.server.client.ServerClient
import com.musicd.server.client.picksWhy
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.text.DateFormat
import java.util.Date

/**
 * Why these picks (docs/specs/screens.json, picks-why; the page's app/smart-picks-why.js): the sheet up from the foot,
 * when the day's picks were made and from what, the artists of yours they started from by genre, each with what it
 * scored on, the artists next in line, and the numbers the scores are made with. Its words are core's [PicksWhy]'s.
 */
@Composable
internal fun PicksWhySheet(client: () -> ServerClient?, onClose: () -> Unit) {
    // Read afresh each time it opens: null while reading, then the answer (Why itself null before the first build).
    var read by remember { mutableStateOf<Result<PicksWhy?>?>(null) }
    LaunchedEffect(Unit) {
        val c = client()
        read = if (c == null) Result.failure(IllegalStateException("Mandarin could not be reached.")) else withContext(Dispatchers.IO) { runCatching { c.picksWhy() } }
    }
    val dim = paletteColor(Palette.TEXT_DIM)
    SheetPanel(onClose, head = {
        SheetTitle("Why these picks", Modifier.parity("picks-why.title"))
        SheetClose(Modifier.parity("picks-why.close", Contract.label("picks-why.close")).clip(CircleShape).clickable(onClick = onClose))
    }, foot = null) {
        val r = read
        val intro = @Composable { words: String -> Text(words, Modifier.parity("picks-why.intro").padding(bottom = 10.dp), color = dim, fontSize = 14.sp, lineHeight = 20.sp) }
        when {
            r == null -> intro("Reading…")
            r.isFailure -> intro("Couldn't read why these picks: " + (r.exceptionOrNull()?.message ?: "no answer"))
            r.getOrNull() == null -> intro(PicksWhy.NONE)
            else -> {
                val w = r.getOrNull()!!
                intro(w.intro(DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(w.at))))
                w.tunedWords?.let { Text(it, Modifier.parity("picks-why.tuned").padding(bottom = 10.dp), color = MaterialTheme.colorScheme.onSurface, fontSize = 14.sp, lineHeight = 20.sp) }
                for ((g, seeds) in w.groups) {
                    Text(w.groupHead(g, seeds.size), Modifier.parity("picks-why.genre").padding(top = 14.dp, bottom = 6.dp), color = MaterialTheme.colorScheme.onSurface,
                        fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.W700)
                    for (s in seeds) Column(Modifier.parity("picks-why.seed").padding(bottom = 10.dp)) {
                        Text(s.head, color = MaterialTheme.colorScheme.onSurface, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.W600)
                        Text(s.parts, color = dim, fontSize = 13.sp, lineHeight = 18.sp)
                        if (s.albums.isNotEmpty()) Text(s.albums.joinToString(", "), color = dim, fontSize = 13.sp, lineHeight = 18.sp)
                    }
                }
                w.leftWords?.let { Text(it, Modifier.parity("picks-why.left").padding(bottom = 10.dp), color = dim, fontSize = 14.sp, lineHeight = 20.sp) }
                Text(w.numbers, Modifier.parity("picks-why.numbers").padding(top = 14.dp), color = dim, fontSize = 12.sp, lineHeight = 17.sp)
            }
        }
    }
}
