/**
 * Invisible name links over comic caption boxes.
 *
 * Each tale reader includes this file. It loads ../data/caption_links.json
 * (keyed by tale slug) and, for every page image currently on screen, places
 * absolutely positioned <a> elements over the named boxes.
 *
 * Boxes are stored in native pixels. Placement uses percentages of imgW/imgH
 * inside a position:relative wrapper sized to the rendered image, so the
 * overlays stay aligned at any responsive size or zoom.
 *
 * The shared reader calls CaptionLinks.refresh() from show(), which is the
 * single path for Previous/Next, the page field, arrow keys, ?page=, hashes,
 * and history navigation.
 */
(function () {
  "use strict";

  var DATA_URL = "../data/caption_links.json";
  var WRAP_CLASS = "caption-link-wrap";
  var LINK_CLASS = "caption-link";
  var STYLE_ID = "caption-link-styles";

  var taleLinks = null;
  var loadStarted = false;

  function taleSlug() {
    var tale = window.TALE;
    if (tale && typeof tale.id === "string" && tale.id) return tale.id;
    var path = window.location.pathname.replace(/\/+$/, "");
    var parts = path.split("/");
    var last = parts[parts.length - 1] || "";
    if (!last || /\.html?$/i.test(last)) last = parts[parts.length - 2] || "";
    return last;
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      "." + WRAP_CLASS + "{position:relative;display:block;line-height:0;}",
      ".stage.is-fit ." + WRAP_CLASS + "{width:100%;max-width:100%;}",
      ".stage.is-full ." + WRAP_CLASS + "{width:max-content;max-width:none;}",
      "." + LINK_CLASS + "{",
      "position:absolute;display:block;margin:0;padding:0;",
      "background:transparent;border:0;outline:none;",
      "color:transparent;text-decoration:none;cursor:pointer;",
      "z-index:2;-webkit-tap-highlight-color:transparent;",
      "}",
      "." + LINK_CLASS + ":focus{outline:none;}",
      "." + LINK_CLASS + ":focus-visible{",
      "outline:2px solid rgba(198,165,106,0.9);outline-offset:1px;",
      "}"
    ].join("");
    document.head.appendChild(style);
  }

  function normalizeSrc(src) {
    if (!src) return "";
    try {
      return decodeURIComponent(String(src).split("#")[0].split("?")[0]);
    } catch (error) {
      return String(src).split("#")[0].split("?")[0];
    }
  }

  function srcMatches(imgSrc, entryImage) {
    var a = normalizeSrc(imgSrc);
    var b = normalizeSrc(entryImage);
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.slice(-b.length - 1) === "/" + b) return true;
    if (b.slice(-a.length - 1) === "/" + a) return true;
    return false;
  }

  function pageNumberFor(img, images) {
    var tagged = parseInt(img.getAttribute("data-page") || "", 10);
    if (tagged > 0) return tagged;

    var src = img.getAttribute("src");
    var tale = window.TALE;
    if (tale && Array.isArray(tale.pages) && src) {
      for (var i = 0; i < tale.pages.length; i += 1) {
        if (tale.pages[i] && srcMatches(src, tale.pages[i].src)) return i + 1;
      }
    }

    if (images.length === 1) {
      var reader = document.getElementById("reader");
      var current = reader && parseInt(reader.dataset.page, 10);
      if (current > 0) return current;
      var params = new URLSearchParams(window.location.search);
      var requested = parseInt(params.get("page") || "", 10);
      if (requested > 0) return requested;
      return 1;
    }
    return null;
  }

  function pageImages() {
    var reader = document.getElementById("reader");
    var scope = reader || document;
    var nodes = scope.querySelectorAll("#page-image, .stage img, figure.stage img");
    var images = [];
    var seen = [];
    for (var i = 0; i < nodes.length; i += 1) {
      var img = nodes[i];
      if (seen.indexOf(img) !== -1) continue;
      if (!img.getAttribute("src")) continue;
      seen.push(img);
      images.push(img);
    }
    return images;
  }

  function wrapImage(img) {
    var parent = img.parentNode;
    if (parent && parent.classList && parent.classList.contains(WRAP_CLASS)) {
      return parent;
    }
    var wrap = document.createElement("div");
    wrap.className = WRAP_CLASS;
    parent.insertBefore(wrap, img);
    wrap.appendChild(img);
    if (!img.dataset.captionLinksBound) {
      img.dataset.captionLinksBound = "1";
      img.addEventListener("load", refresh);
    }
    return wrap;
  }

  function clearLinks(wrap) {
    var links = wrap.querySelectorAll("a." + LINK_CLASS);
    for (var i = 0; i < links.length; i += 1) {
      wrap.removeChild(links[i]);
    }
  }

  function entriesFor(img, pageNumber) {
    if (!taleLinks || !taleLinks.length) return [];
    var src = img.getAttribute("src");
    return taleLinks.filter(function (entry) {
      if (!entry) return false;
      var pageOk = pageNumber != null && Number(entry.page) === Number(pageNumber);
      var imageOk = entry.image && srcMatches(src, entry.image);
      return pageOk || imageOk;
    });
  }

  function placeLink(wrap, entry) {
    var box = entry.box;
    var imgW = Number(entry.imgW);
    var imgH = Number(entry.imgH);
    if (!box || box.length < 4 || !(imgW > 0) || !(imgH > 0)) return;
    var name = entry.name || "";
    var link = document.createElement("a");
    link.className = LINK_CLASS;
    link.href = entry.target || "#";
    link.title = name;
    link.setAttribute("aria-label", "Open the tale of " + name);
    link.style.left = (Number(box[0]) / imgW * 100) + "%";
    link.style.top = (Number(box[1]) / imgH * 100) + "%";
    link.style.width = (Number(box[2]) / imgW * 100) + "%";
    link.style.height = (Number(box[3]) / imgH * 100) + "%";
    link.addEventListener("click", function (event) {
      event.stopPropagation();
    });
    wrap.appendChild(link);
  }

  function refresh() {
    try {
      if (!taleLinks) return;
      var images = pageImages();
      if (!images.length) return;
      ensureStyles();
      for (var i = 0; i < images.length; i += 1) {
        var img = images[i];
        var wrap = wrapImage(img);
        clearLinks(wrap);
        var pageNumber = pageNumberFor(img, images);
        var matches = entriesFor(img, pageNumber);
        for (var j = 0; j < matches.length; j += 1) {
          placeLink(wrap, matches[j]);
        }
      }
    } catch (error) {
      /* Missing markup or a bad entry should not break the reader. */
    }
  }

  function load() {
    if (loadStarted) return;
    loadStarted = true;
    if (typeof fetch !== "function") return;
    fetch(DATA_URL)
      .then(function (response) {
        if (!response.ok) return null;
        return response.json();
      })
      .then(function (data) {
        if (!data || typeof data !== "object") return;
        var slug = taleSlug();
        var entries = data[slug];
        taleLinks = Array.isArray(entries) ? entries : [];
        refresh();
      })
      .catch(function () {
        taleLinks = [];
      });
  }

  window.CaptionLinks = {
    refresh: refresh
  };

  load();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refresh);
  } else {
    refresh();
  }
})();
