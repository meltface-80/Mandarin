// @ts-check
/* The page's core: text made safe for the page (item 645), one helper each for every part. */

/**
 * Text as HTML shows it: & < > " and ' written as entities, so what a title or a tag says can't become markup, in
 * an element's text or in an attribute however it is quoted. Nothing (null, undefined) is no text.
 * @param {unknown} s
 * @returns {string}
 */
function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/**
 * A link from a service (a review, a write-up, a sign-in page) set on [a] only when it is a web address, http or
 * https; anything else (a javascript: one, say) leaves [a] no address, its words shown and nothing to follow.
 * @param {HTMLAnchorElement} a
 * @param {unknown} url
 * @returns {boolean} whether the link was set
 */
function setWebLink(a, url) {
  let ok = false;
  try { ok = typeof url === "string" && /^https?:$/.test(new URL(url).protocol); } catch (e) { /* not an address */ }
  if (ok) a.href = /** @type {string} */ (url);
  else a.removeAttribute("href");
  return ok;
}
