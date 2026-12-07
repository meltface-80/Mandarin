// @ts-check
"use strict";
/*
 * words.js — a title's key for the MusicBrainz pack's text index (item 560b): its words, folded (accents off, any
 * case), each once, in order of their letters; so "The Wall", "wall, the" and "THE WALL!" are one key. The server
 * makes the same key of an album's title to find its releases in the pack (Identify/Pack.Search.cs, WordsKey), and a
 * test holds the two to the same answers (test/mbpack-words.test.js).
 */

/**
 * The key of a title: its words, folded and sorted, each once, joined by a space; "" where it has no word.
 * @param {unknown} title
 * @returns {string}
 */
function wordsKey(title) {
  const words = String(title == null ? "" : title)
    .normalize("NFKD").replace(/\p{M}+/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return [...new Set(words)].sort().join(" ");
}

module.exports = { wordsKey };
