package com.musicd.server.android

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicd.server.client.Contract
import com.musicd.server.client.GenreCard
import com.musicd.server.client.HomeIcons
import com.musicd.server.client.Palette
import com.musicd.server.client.ServerClient
import com.musicd.server.client.WallFilter
import com.musicd.server.client.WallPrefs

/*
 * Genres (item 657): Home's Genres icon opens it, the genre cards Home's rows had (Rock/Metal and Pop first where the
 * library has the parent, then the commonest, twelve at most; core GenreCard.build), as many to a row as Home's icons
 * (core HomeIcons.columns). A card tapped opens random albums of its genre (a group's, one of its sub-genres). Back to
 * Home; the mini player and the row along the foot under it. The screens contract's `genres`.
 */

/** The genres screen: [onGenre] a card's wall, by its filter as the route carries it. */
@Composable
internal fun GenresScreen(prefs: WallPrefs, zoneId: String, client: () -> ServerClient?, onBack: () -> Unit, onGenre: (String) -> Unit,
                          onNowPlaying: (String) -> Unit, onRoom: (String) -> Unit, onNav: (String) -> Unit, onPage: (String, String?) -> Unit) {
    var zone by remember(zoneId) { mutableStateOf(zoneId) }
    val room = followRoom(zone, client)
    val cols = homeColumns()
    // Read with Home's rows; opened before they answered (or read long ago), asked for here.
    LaunchedEffect(Unit) { client()?.let { HomeKept.loadGenres(it) } }
    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = WALL_PADDING) {
            item("head") { WallHead("Genres", prefs, null) }
            item("cards") {
                val cards = HomeKept.genres.toList()
                if (cards.isEmpty()) HomeKept.genresNote?.let {
                    Text(it, Modifier.parity("genres.empty").padding(vertical = 14.dp), color = paletteColor(Palette.TEXT_FAINT), fontSize = 13.sp, lineHeight = 18.sp)
                }
                else Column(Modifier.fillMaxWidth().padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    for (row in HomeIcons.rows(cards.withIndex().toList(), cols)) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        for ((i, card) in row) GenreCardView(card, i, { onGenre(WallFilter.routeQuery(card.filter())) }, Modifier.weight(1f))
                        repeat(cols - row.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
        }
        WallBack(onBack)
        Column(Modifier.align(Alignment.BottomCenter)) {
            MiniPlayer(zone, room, client, onOpen = { onNowPlaying(zone) }, onRoom = { id -> zone = id; onRoom(id) }, onPage = onPage)
            TouchNav("home", onTap = onNav)
        }
    }
}

/** The six earthy grounds of the genre cards and their discs (the hifi .home-genre-card:nth-child), in the page's order. */
private val GENRE_GROUNDS = listOf(0xFF3B2A22L to 0xFFC97B5AL, 0xFF26382FL to 0xFF7FA38AL, 0xFF3A3324L to 0xFFC9A45CL, 0xFF2A3140L to 0xFF7D8FB3L, 0xFF402A2CL to 0xFFB87A86L, 0xFF2F3A27L to 0xFF9FAE6BL)

/** A genre card (the page's renderHomeGenres): the name in the serif at the card's foot, a soft disc off its top right corner, each card the next of six grounds. */
@Composable
private fun GenreCardView(card: GenreCard, index: Int, onTap: () -> Unit, modifier: Modifier = Modifier) {
    val (ground, disc) = GENRE_GROUNDS[index % 6]
    val shape = RoundedCornerShape(12.dp)   // smaller (item 564): 56 tall, 15 sp, as the page's style.css and Mallard
    Box(modifier.parity("genres.genre", Contract.label("genres.genre", 0, card.label)).defaultMinSize(minHeight = 56.dp).clip(shape).background(paletteColor(ground))
        .border(1.dp, Color(0x1AEFE6D4), shape).clickable(onClick = onTap).drawBehind {
            drawCircle(paletteColor(disc).copy(alpha = 0.5f), 22.dp.toPx(), Offset(size.width + 10.dp.toPx(), 10.dp.toPx()))
        }.padding(12.dp), contentAlignment = Alignment.BottomStart) {
        Text(card.label, color = paletteColor(Palette.TEXT), fontFamily = youngSerif, fontWeight = FontWeight.W400, fontSize = 15.sp, lineHeight = 20.sp)
    }
}
