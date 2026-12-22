package com.musicd.server.client

import org.json.JSONObject
import java.net.URLEncoder

/**
 * The library's calls, typed (stage N1 of old/plan-android-native.md):
 * what the native screens will ask, each answer as its model (Library.kt).
 * [get] is the server's GET of a path, its answer as JSON; a [ServerClient]'s
 * by default, the recorded answers in the tests (LibraryTest).
 */
class LibraryClient(private val get: (String) -> JSONObject) {
    constructor(server: ServerClient) : this({ path -> server.getJson(path) })

    /**
     * A page of the library's albums, as the Library wall lists them: [count] from [offset], in the wall's [view]
     * (the page's query string: the sort and its direction, the focus; "" for the library as it is).
     */
    fun albums(offset: Int = 0, count: Int = 60, view: String = ""): AlbumPage =
        AlbumPage.parse(get("/api/library/albums" + (if (offset > 0) "?offset=$offset&count=$count" else "?count=$count") + (if (view.isEmpty()) "" else "&$view")))

    /** An album's page, by its [offset] (the id every list gives it). */
    fun album(offset: Long): Album = Album.parse(get("/api/album?offset=$offset"))

    /** What its page shows under its artists: date, label, score (the day looked up when only the year is known). */
    fun albumExtras(title: String, artist: String): AlbumExtras = AlbumExtras.parse(get("/api/album/extras?title=" + enc(title) + "&artist=" + enc(artist) + "&day=1"))

    fun artists(): ArtistPage = ArtistPage.parse(get("/api/artists"))

    /** A page of the Artists wall (item 130), as [ArtistsWall.path] asks for it. */
    fun artistsWall(path: String): ArtistPage = ArtistPage.parse(get(path))

    /** An artist's albums; [artist] as ArtistAct.of names one act of a name others share (item 330), that act's alone. */
    fun artistAlbums(artist: String): ArtistAlbums {
        val (name, act) = ArtistAct.parse(artist)
        return ArtistAlbums.parse(get("/api/artist-albums?artist=" + enc(name) + (if (act != null) "&artist_id=$act" else "")))
    }

    /** The album's booklets, the PDFs in its folder (only an album of your own files has any). */
    fun booklets(offset: Long): List<Booklet> = Booklet.list(get("/api/album/booklets?offset=$offset"))

    /** An album's Extra: every picture and booklet in its folders (item 662). */
    fun albumFiles(offset: Long): List<AlbumFile> = AlbumFile.list(get("/api/album/files?offset=$offset"))

    fun search(query: String): SearchResults = SearchResults.parse(get("/api/search?q=" + enc(query)))

    /** The search beyond the library (item 61): one [part] of it ("qobuz", "tidal", "pitchfork"), each asked on its own as the page asks. */
    fun searchExternal(query: String, part: String): ExternalSearch = ExternalSearch.parse(get("/api/search/external?q=" + enc(query) + "&parts=" + enc(part)))

    /** Home's rows in the owner's order, each on or off. */
    fun homeRows(): List<HomeRow> = HomeRows.parse(get("/api/settings/home-rows"))

    /** Recently played: the albums played in the last 30 days, the latest first. */
    fun recentlyPlayed(): AlbumRow = AlbumRow.parse(get("/api/home/history"))

    /** Not played: the albums not played for months. */
    fun notPlayed(): AlbumRow = AlbumRow.parse(get("/api/home/unplayed"))

    /** The Focus sheet's facets (item 52). */
    fun facets(): Facets = Facets.parse(get("/api/library/facets"))

    /** The walls Home links to (item 52): Favourites, Listen later, Recently played (the last 30 days, [count] at most), Not played in [months] ([count] at most). */
    /** The favourites, or Listen later: all of them, or the first [count] for a row (item 159: Home's rows took the whole list). */
    fun favourites(count: Int? = null): AlbumRow = AlbumRow.parse(get("/api/favourites" + (count?.let { "?count=$it" } ?: "")))
    fun listenLater(count: Int? = null): AlbumRow = AlbumRow.parse(get("/api/listen-later" + (count?.let { "?count=$it" } ?: "")))
    fun history(count: Int): AlbumRow = AlbumRow.parse(get("/api/home/history?count=$count"))
    /** Listening History (item 552, ListenHistory.kt): every track heard to its share, searched by [q] and sorted by [sort]. */
    fun listenHistory(q: String, sort: String): HistoryPage = HistoryPage.parse(get(ListenHistory.path(q, sort)))
    /** The stats page (item 681, ListenStats.kt): this year's ([ListenStats.YEAR]) or all of Listening History's. */
    fun stats(period: String): Stats = Stats.parse(get(ListenStats.path(period)))
    fun unplayed(months: Int, count: Int): Unplayed = Unplayed.parse(get("/api/home/unplayed?months=$months&count=$count"))
    /**
     * Random albums, [count] of them: the one set the server keeps (item 537), Home's row the head of the wall's, the same
     * until [refresh] (the wall's Refresh) asks for a new one, or it is a day old.
     */
    fun randomAlbums(count: Int, refresh: Boolean = false): AlbumRow =
        AlbumRow.parse(get("/api/random-albums?count=$count" + (if (refresh) "&refresh=1" else "")))

    /** An artist's biography, one of their albums naming them ([album]); null when there is none. */
    fun artistBio(artist: String, album: String): ArtistBio? = ArtistBio.parse(get("/api/artist-bio?artist=" + enc(artist) + "&album=" + enc(album)))
    /** Who an act is (bug list item 131): picture, facts, members or bands, albums credited on. */
    fun artistAbout(artist: String): ArtistAbout {
        // [artist] as ArtistAct.of names it: one act of a shared name is looked up as that act (item 340).
        val (name, act) = ArtistAct.parse(artist)
        return ArtistAbout.parse(get("/api/artist?name=" + enc(name) + (if (act != null) "&artist_id=$act" else "")))
    }
    /** An act's similar acts for its page (bug list item 137), and for an album's page, its lead artist's (item 494). */
    fun artistSimilar(artist: String): ArtistSimilar = ArtistSimilar.parse(get("/api/artist/similar?name=" + enc(artist)))
    /** An act's similar albums for the foot of its page (item 140) and an album's: the library's by the acts Deezer relates. */
    fun artistSimilarAlbums(artist: String): SimilarAlbums = SimilarAlbums.parse(get("/api/artist/similar-albums?name=" + enc(artist)))
    /** Who played, sang, wrote and made an album (bug list item 132), by its offset. */
    fun albumCredits(offset: Long): AlbumCredits = AlbumCredits.parse(get("/api/album/credits?offset=$offset"))

    fun albumOfTheDay(): AlbumOfTheDay = AlbumOfTheDay.parse(get("/api/home/album-of-the-day?keep=1"))

    /** Home's other rows (item 57): today's Smart Picks. */
    fun smartPicks(): SmartPicks = SmartPicks.parse(get("/api/smart-picks"))
    /** Smart Picks' Why these picks (null before the first build) and its Tune as kept (item 550, PicksTune.kt). */
    fun picksWhy(): PicksWhy? = PicksWhy.parse(get(PicksWhy.PATH))
    fun picksTune(): TuneView = TuneView.parse(get(TuneView.PATH))
    /** The Genres screen's families with albums, in its order (item 673). */
    fun parentGenres(): List<ParentGenre> = ParentGenre.list(get("/api/filters/parents"))

    /** Random Album's choice, to be offered (Play now, Play next, Queue). */
    fun pickUnheard(): PickedAlbum = PickedAlbum.parse(get("/api/pick-unheard"))
    /** Audio Time Machine's tiles today (item 611), in the owner's order; a tile's album, and why it was chosen; its settings. */
    fun timeMachine(): List<TmTile> = TimeMachineTiles.parse(get(TimeMachineTiles.PATH))
    fun timeMachinePick(id: String): TmPick = TmPick.parse(get(TimeMachineTiles.pickPath(id)))
    fun timeMachineSettings(): TmSettings = TmSettings.parse(get("/api/settings/" + TmSettings.NAME))
    /** Random albums narrowed by [filter] (a genre's wall from Browse by genre), [count] of them; [total] in the answer is the pool's. */
    fun randomAlbums(count: Int, filter: WallFilter): AlbumRow = AlbumRow.parse(get("/api/random-albums?count=$count" + filter.query()))

    // A space as %20, as a browser's address has it ("+" means a space only in a form's body).

    /** Pitchfork's Latest Reviews or Best New Music (item 70), and the library's album a review is of. */
    fun pitchforkReviews(type: String): List<PitchforkHit> = PitchforkHit.list(get("/api/pitchfork/reviews?type=" + enc(type)))
    fun pitchforkMatch(r: PitchforkHit): Long? = PitchforkHit.match(get("/api/pitchfork/review?url=" + enc(r.url) + "&album=" + enc(r.album) + "&artist=" + enc(r.artist)))

    /** The share card (item 75): what it says (the extras, [fast]: the server's cache alone, no lookups). */
    fun shareCard(title: String, artist: String, fast: Boolean): CardFields =
        CardFields.parse(get("/api/album/extras?title=" + enc(title) + "&artist=" + enc(artist) + if (fast) "&fast=1" else ""))

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8").replace("+", "%20")
}
