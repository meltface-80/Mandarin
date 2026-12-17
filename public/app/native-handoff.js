/* ------------------------------------------------------------------ */
/*  What the page is asked to do by name, from outside its own script  */
/*  (album-embed.js): an artist's page opened, the page opened at one  */
/*  (/?go=artist&arg=…); the Shelf's room made the page's, quietly.    */
/*  Once the Android app's native screens' way back too; those went    */
/*  with its WebView (item 646). True when done.                       */
/* ------------------------------------------------------------------ */
window.__musicdNative = function (what, arg) {
  if (what === "artist") {
    if (!arg || !window.__showArtistAlbums) return false;
    window.__showArtistAlbums(arg, {});
    return true;
  }
  // A room chosen elsewhere (the Shelf's): the page's room too, without the page's question (the Shelf asked its own).
  if (what === "zone") {
    if (!zoneSel || !arg || ![...zoneSel.options].some(o => o.value === arg)) return false;
    if (zoneSel.value !== arg) {
      zoneSel.value = arg;
      window.__zoneFromApp = true;
      try { zoneSel.dispatchEvent(new Event("change")); } finally { window.__zoneFromApp = false; }
    }
    return true;
  }
  return false;
};
