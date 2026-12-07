// @ts-check
/*
 * genre-short.js — a long genre's short name for the album page's facts line (bug list item 577): the line ends with the
 * main genre (item 566), and "Alternative & Indie" was cut there as "Alternative &…"; it reads "Alt. & Indie". Only the
 * facts line: the share card and About's chips keep the full name. The Android app's core GenreShort holds the same
 * table (test/genre-short.test.js holds the two).
 *   __genreShort.short(genre)  its short name, or the genre as it is (trimmed)
 *   __genreShort.table         { full name: short name }
 */
(() => {
  "use strict";
  /** @type {Record<string, string>} */
  const table = { "Alternative & Indie": "Alt. & Indie" };

  /**
   * The genre's short name for the facts line, or the genre as it is.
   * @param {string} genre
   * @returns {string}
   */
  function short(genre) {
    const g = String(genre || "").trim();
    return Object.prototype.hasOwnProperty.call(table, g) ? table[g] : g;
  }

  /** @type {any} */ (globalThis).__genreShort = Object.freeze({ short, table: Object.freeze({ ...table }) });
})();
