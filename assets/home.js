/**
 * Home landing: show the portrait hover frame only when a character already
 * has an origin comic. Detection runs at page load from each card's reader,
 * so a newly published tale needs no home-page edit.
 *
 * A tale counts as published when <slug>/index.html lists comic pages and the
 * first page image exists. Paths come from the reader, which covers the usual
 * pages/<slug>_p001.jpg files and older layouts such as ../images/baelfyre_p1.jpg.
 * Until a check finishes, the card keeps the default of no hover frame.
 */
(function () {
  "use strict";

  var CONCURRENCY = 8;
  var faces = document.querySelectorAll("body.home a.tale-face");
  if (!faces.length) return;

  function readerUrl(face) {
    var href = face.getAttribute("href") || "";
    var path = href.split("#")[0].split("?")[0];
    if (!path) return null;
    if (path.charAt(path.length - 1) !== "/") path += "/";
    return path + "index.html";
  }

  function firstPageSrc(html) {
    var taleAt = html.indexOf("window.TALE");
    if (taleAt === -1) return null;
    var pagesAt = html.indexOf("pages", taleAt);
    if (pagesAt === -1) return null;
    var match = html.slice(pagesAt).match(
      /["']?src["']?\s*:\s*["']([^"']+\.(?:jpe?g|png|webp|gif))["']/i
    );
    return match ? match[1] : null;
  }

  function resolveFromReader(readerHref, src) {
    return new URL(src, new URL(readerHref, window.location.href)).href;
  }

  function resourceExists(url) {
    return fetch(url, { method: "HEAD", cache: "no-cache" }).then(function (res) {
      if (res.ok) return true;
      if (res.status !== 405 && res.status !== 501) return false;
      return fetch(url, { method: "GET", cache: "no-cache" }).then(function (getRes) {
        return getRes.ok;
      });
    }).catch(function () {
      return false;
    });
  }

  function originExists(face) {
    var reader = readerUrl(face);
    if (!reader) return Promise.resolve(false);
    return fetch(reader, { cache: "no-cache" }).then(function (res) {
      if (!res.ok) return false;
      return res.text();
    }).then(function (html) {
      if (!html) return false;
      var src = firstPageSrc(html);
      if (!src) return false;
      return resourceExists(resolveFromReader(reader, src));
    }).catch(function () {
      return false;
    });
  }

  function markIfPublished(face) {
    return originExists(face).then(function (exists) {
      if (exists) face.classList.add("has-origin");
    });
  }

  var index = 0;
  function next() {
    if (index >= faces.length) return Promise.resolve();
    var face = faces[index];
    index += 1;
    return markIfPublished(face).then(next);
  }

  var workers = [];
  var workerCount = Math.min(CONCURRENCY, faces.length);
  for (var i = 0; i < workerCount; i += 1) {
    workers.push(next());
  }
  Promise.all(workers);
})();
