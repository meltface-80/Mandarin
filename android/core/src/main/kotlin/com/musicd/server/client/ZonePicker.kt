package com.musicd.server.client

/*
 * THE ZONE PICKER AND THE VOLUME SHEET IN MALLARD'S LOOK (bug list item 573, the owner: "Adopt the visual appearance of
 * the zone selector within Mallard and apply it to Mandarin … I want the volume slider for Mandarin to have visual
 * appearance similar to the new zone selector"). One set of numbers for the app's PlayOnMenu and VolumeSheet; the page's
 * public/zone-picker.css holds the same (test/zone-picker-numbers.test.js and ZonePickerTest read both). In dp, as the
 * page's px.
 *   The picker: 252 wide on Palette.PICKER_BG (the ground at .97) in the brass edge, corners of 14, 10 in; a section's
 *   title 11 in faint capitals; a boxed button's corners 10, its glyph 18 over its word at 11; a room 15, corners of 8.
 *   The sheet: the picker's ground, edge and corners; the speaker 22 and the level 18 in brass; a 6 track, a 22 thumb;
 *   − and + rings of 38, 16 apart; the scale's ends 14.
 */
object ZonePicker {
    const val WIDTH = 252
    const val CORNER = 14
    const val PADDING = 10
    const val TITLE_TEXT = 11
    const val BUTTON_CORNER = 10
    const val BUTTON_GLYPH = 18
    const val BUTTON_TEXT = 11
    const val BUTTON_GAP = 6
    const val ROOM_CORNER = 8
    const val ROOM_TEXT = 15

    const val SPEAKER = 22
    const val LEVEL_TEXT = 18
    const val TRACK = 6
    const val THUMB = 22
    const val STEP = 38
    const val STEP_GAP = 16
    const val SCALE_TEXT = 14

    /**
     * Where the thumb's centre sits on a track [width] wide for the level at [fraction] (0 to 1) of the scale: never
     * hanging off either end, as the page's range thumb doesn't. [thumb] is its side, in the same unit as [width].
     */
    fun thumbCentre(fraction: Double, width: Float, thumb: Float): Float =
        thumb / 2 + fraction.coerceIn(0.0, 1.0).toFloat() * (width - thumb).coerceAtLeast(0f)

    /** The fraction of the scale (0 to 1) under a finger at [x] on a track [width] wide: [thumbCentre]'s inverse. */
    fun fractionAt(x: Float, width: Float, thumb: Float): Double =
        if (width <= thumb) 0.0 else ((x - thumb / 2) / (width - thumb)).toDouble().coerceIn(0.0, 1.0)
}
