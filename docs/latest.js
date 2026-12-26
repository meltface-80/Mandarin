// @ts-check
/*
 * latest.js — the newest versions, from the releases themselves (item 626), so no page is edited when one comes out.
 *
 * GitHub's list of the repository's releases is asked once an hour at most (kept in localStorage, "mandarin-latest"):
 * the newest of each, by its tag, published and not a pre-release:
 *   server   vX.Y.Z                   Mandarin (the server, and the Android app, which has its version)
 *   os       mandarin-os-vX.Y.Z       Mandarin OS
 *   bridge   mandarin-bridge-vX.Y.Z   Mandarin Bridge
 *   pi       mandarin-bridge-pi-vX.Y.Z  Mandarin Bridge OS, the Raspberry Pi's card image (v1.4.0: a release of its own)
 * Then, on the page as written and again each time i18n.js puts it in another language (it sets <html data-lang>):
 *   - every Mandarin OS file and release named in a text or a link (mandarin-os-vX.Y.Z, mandarin-os-X.Y.Z-x64…) and
 *     every Bridge release (mandarin-bridge-vX.Y.Z, mandarin-bridge-pi-vX.Y.Z) is made the newest's;
 *   - an element marked data-latest="os" (or "server", "bridge", "pi") has each X.Y.Z in it (vX.Y.Z too) made that one's newest.
 * A version older than the one there is never put in (the page written later than the list was kept, say), and with
 * no answer from GitHub (offline, its hourly limit) the page keeps the versions it was written with.
 */
(function () {
  "use strict";
  var API = "https://api.github.com/repos/meltface-80/Mandarin/releases?per_page=100";
  var STORE = "mandarin-latest";
  var HOUR = 3600 * 1000;
  var V = "(\\d+\\.\\d+\\.\\d+)";
  /** Each kind's tag. */
  var TAGS = { server: new RegExp("^v" + V + "$"), os: new RegExp("^mandarin-os-v" + V + "$"), bridge: new RegExp("^mandarin-bridge-v" + V + "$"),
    pi: new RegExp("^mandarin-bridge-pi-v" + V + "$") };

  /** @param {string} a @param {string} b @returns {number} a's order against b's, as numbers */
  function cmp(a, b) {
    var x = a.split("."), y = b.split(".");
    for (var i = 0; i < 3; i++) { var d = Number(x[i]) - Number(y[i]); if (d) return d; }
    return 0;
  }

  /**
   * The newest of each kind in GitHub's list.
   * @param {{ tag_name?: string, draft?: boolean, prerelease?: boolean }[]} list
   * @returns {Record<string, string>}
   */
  function newest(list) {
    /** @type {Record<string, string>} */
    var o = {};
    (Array.isArray(list) ? list : []).forEach(function (r) {
      if (!r || r.draft || r.prerelease || typeof r.tag_name !== "string") return;
      Object.keys(TAGS).forEach(function (k) {
        var m = /** @type {string} */ (r.tag_name).match(/** @type {Record<string, RegExp>} */ (TAGS)[k]);
        if (m && (!o[k] || cmp(m[1], o[k]) > 0)) o[k] = m[1];
      });
    });
    return o;
  }

  /** The newest, kept for the hour or asked of GitHub. @returns {Promise<Record<string, string>>} */
  function versions() {
    try {
      var kept = JSON.parse(localStorage.getItem(STORE) || "null");
      if (kept && Date.now() - kept.at < HOUR && kept.v) return Promise.resolve(kept.v);
    } catch (e) { /* none kept */ }
    return fetch(API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (list) {
        var v = newest(list);
        if (Object.keys(v).length) { try { localStorage.setItem(STORE, JSON.stringify({ at: Date.now(), v: v })); } catch (e) { /* this page only */ } }
        return v;
      }, function () { return {}; });
  }

  /** @param {string} s @param {RegExp} re @param {string | undefined} now @param {(v: string) => string} put */
  function swap(s, re, now, put) {
    if (!now) return s;
    return s.replace(re, function (all, was) { return cmp(now, was) > 0 ? put(now) : all; });
  }

  /** A text or a link with every Mandarin OS file and release, and every Bridge release, made the newest's. @param {string} s @param {Record<string, string>} v */
  function named(s, v) {
    s = swap(s, new RegExp("mandarin-os-v" + V, "g"), v.os, function (n) { return "mandarin-os-v" + n; });
    s = swap(s, new RegExp("mandarin-os-" + V + "-x64", "g"), v.os, function (n) { return "mandarin-os-" + n + "-x64"; });
    s = swap(s, new RegExp("mandarin-bridge-pi-v" + V, "g"), v.pi, function (n) { return "mandarin-bridge-pi-v" + n; });
    return swap(s, new RegExp("mandarin-bridge-v" + V, "g"), v.bridge, function (n) { return "mandarin-bridge-v" + n; });
  }

  /** The page brought up to the newest. @param {Record<string, string>} v */
  function apply(v) {
    if (!v || !Object.keys(v).length) return;
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (var n = walk.nextNode(); n; n = walk.nextNode()) {
      var t = n.nodeValue || "";
      var mark = n.parentElement && n.parentElement.closest("[data-latest]");
      var kind = mark ? mark.getAttribute("data-latest") || "" : "";
      var u = named(t, v);
      // A version on its own (v1.3.15 too, and 0.1.21 at a sentence's end), not one inside a longer number.
      if (kind) u = u.replace(new RegExp("(^|[^\\d.])" + V + "(?!\\.?\\d)", "g"), function (all, before, was) {
        var now = v[kind];
        return now && cmp(now, was) > 0 ? before + now : all;
      });
      if (u !== t) n.nodeValue = u;
    }
    Array.prototype.slice.call(document.querySelectorAll("a[href]")).forEach(function (/** @type {HTMLAnchorElement} */ a) {
      var h = a.getAttribute("href") || "", u = named(h, v);
      if (u !== h) a.setAttribute("href", u);
    });
  }

  var got = versions();
  got.then(apply);
  // i18n.js writes each text again in the language chosen, then marks <html data-lang>: brought up to the newest again.
  new MutationObserver(function () { got.then(apply); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-lang"] });
})();
