// @ts-check
/*
 * desktop.js — Mandarin's page is for phones and tablets, laid out as the Android app's (item 616). A desktop, a
 * mouse that hovers, shows the Wall Display alone: the page and Shelf send it there before anything of theirs is
 * drawn, and /display answers with the page saying it is turned off where it is. Loaded first in each page's head.
 */
(function () {
  try {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) location.replace("/display");
  } catch (e) { /* no matchMedia: the page as it is */ }
})();
