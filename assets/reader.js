/**
 * 5th Age Tales comic reader.
 *
 * The character page sets window.TALE before this file loads:
 *
 *   window.TALE = {
 *     id: "baelfyre",
 *     name: "Baelfyre",
 *     title: "The Tale of Baelfyre",
 *     home: "../",          // optional, relative to the character page
 *     pages: [
 *       {
 *         subtitle: "Origin",
 *         dates: "22–27 Ches 1489",          // optional, shown with the subtitle
 *         src: "../images/baelfyre_p1.jpg",  // relative to the character page
 *         frames: "1–8",                     // optional
 *         width: 2200,                       // optional, stabilizes layout
 *         height: 4933
 *       }
 *     ]
 *   };
 *
 * The open page is read from ?page=2, then from #2 or #page-2.
 * Page 1 is the default. Choosing a page writes ?page=N (page 1 omits it).
 * On a character intro page, ?page=1 or #origin jumps to the origin comic.
 * Other hashes such as #level-climb are left in place.
 * The bar under the comic holds Previous, Next, the page count, the page
 * field, and the Fit width / Full size choice. Enter or Go opens that page.
 */
(function () {
  "use strict";

  var tale = window.TALE;
  var root = document.getElementById("reader");
  if (!root) return;

  if (!tale || !Array.isArray(tale.pages) || tale.pages.length === 0) {
    var failure = document.createElement("p");
    failure.className = "reader-error";
    failure.textContent = "This tale has no pages configured.";
    root.appendChild(failure);
    return;
  }

  var pages = tale.pages;
  var total = pages.length;
  var current = 0;
  var imageToken = 0;
  var ZOOM_KEY = "5th-age-tales-zoom";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (!attrs) return node;
    Object.keys(attrs).forEach(function (key) {
      var value = attrs[key];
      if (value == null || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else node.setAttribute(key, value === true ? "" : String(value));
    });
    return node;
  }

  function append(parent) {
    for (var i = 1; i < arguments.length; i += 1) {
      if (arguments[i]) parent.appendChild(arguments[i]);
    }
    return parent;
  }

  function safeHref(href) {
    if (typeof href !== "string" || /^\s*javascript:/i.test(href)) return "../";
    return href;
  }

  function clampPage(value) {
    var n = Number.parseInt(value, 10);
    if (!Number.isFinite(n) || n < 1 || n > total) return null;
    return n;
  }

  function currentHash() {
    try {
      return decodeURIComponent(window.location.hash.replace(/^#/, ""));
    } catch (error) {
      return window.location.hash.replace(/^#/, "");
    }
  }

  function isPageHash(hash) {
    return /^(?:page[-=])?\d+$/i.test(hash);
  }

  function readRequestedPage() {
    var params = new URLSearchParams(window.location.search);
    if (params.has("page")) {
      return clampPage(params.get("page")) || 1;
    }
    var hash = currentHash();
    if (!hash) return 1;
    var match = hash.match(/^(?:page[-=])?(\d+)$/i);
    if (!match) return 1;
    return clampPage(match[1]) || 1;
  }

  function urlFor(page, keepSectionHash) {
    var url = new URL(window.location.href);
    var hash = "";
    try {
      hash = decodeURIComponent((url.hash || "").replace(/^#/, ""));
    } catch (error) {
      hash = (url.hash || "").replace(/^#/, "");
    }
    if (!keepSectionHash || !hash || isPageHash(hash)) url.hash = "";
    if (page <= 1) url.searchParams.delete("page");
    else url.searchParams.set("page", String(page));
    return url;
  }

  function scrollToId(id) {
    var target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start"
    });
  }

  function revealDeepLink(search, hash) {
    var params = new URLSearchParams(search || "");
    var origin = document.getElementById("origin");
    var wantsOrigin = origin && (
      params.has("page") ||
      hash === "origin" ||
      hash === "page-1" ||
      hash === "page=1"
    );
    if (wantsOrigin) {
      scrollToId("origin");
      return;
    }
    if (hash && !isPageHash(hash)) scrollToId(hash);
  }

  function sameUrl(url) {
    return (
      url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      url.hash === window.location.hash
    );
  }

  function storedZoom() {
    try {
      return window.sessionStorage.getItem(ZOOM_KEY) === "full" ? "full" : "fit";
    } catch (error) {
      return "fit";
    }
  }

  var home = safeHref(tale.home || "../");

  var live = el("p", { class: "sr-only", "aria-live": "polite" });
  var topbarInner = el("div", { class: "topbar-inner" });
  append(
    topbarInner,
    el("a", { class: "brand", href: home, text: "5th Age Tales" }),
    el("span", { class: "crumb", "aria-hidden": "true", text: "/" }),
    el("span", { class: "crumb-current", text: tale.name || tale.title || "Tale" })
  );
  var topbar = el("header", { class: "topbar" });
  topbar.appendChild(topbarInner);

  var img = el("img", { id: "page-image", alt: "", decoding: "async" });
  var captionPage = el("span", { class: "cap-page" });
  var captionFrames = el("span", { class: "cap-frames" });
  var caption = el("figcaption");
  append(caption, captionPage, captionFrames);
  var zoomHint = el("p", { class: "zoom-hint", hidden: true, text: "Full resolution. Arrow keys pan this sheet and turn the page at the edge. Scrolling past the sheet reaches the page controls." });
  var errorNote = el("p", { class: "error-note", role: "alert", hidden: true });
  var stage = el("figure", { class: "stage is-fit", id: "comic", tabindex: "-1" });
  append(stage, zoomHint, img, caption, errorNote);

  function makeButton(className, label, accessibleName) {
    var button = el("button", { type: "button", class: className, "aria-label": accessibleName });
    button.textContent = label;
    return button;
  }

  function makePager(navLabel) {
    var prev = makeButton("prev", "← Previous", "Previous page");
    var next = makeButton("next", "Next →", "Next page");
    var count = el("p", { class: "count" });
    var jumpInput = el("input", {
      class: "jump-input",
      id: "page-jump",
      type: "number",
      name: "page",
      inputmode: "numeric",
      min: "1",
      max: String(total),
      step: "1",
      required: true,
      value: "1",
      autocomplete: "off",
      enterkeyhint: "go",
      "aria-describedby": "page-jump-total"
    });
    var jumpTotal = el("span", { class: "jump-total", id: "page-jump-total" });
    append(
      jumpTotal,
      el("span", { class: "sr-only", text: "of " }),
      el("span", { "aria-hidden": "true", text: "/ " }),
      document.createTextNode(String(total))
    );
    var jump = el("form", {
      class: "jump",
      method: "get",
      novalidate: true,
      "aria-label": "Go to page"
    });
    append(
      jump,
      el("label", { class: "jump-label", for: "page-jump", text: "Page" }),
      jumpInput,
      jumpTotal,
      el("button", { type: "submit", class: "jump-go", text: "Go", "aria-label": "Go to page" })
    );
    jumpInput.addEventListener("focus", function () {
      jumpInput.select();
    });
    jumpInput.addEventListener("input", function () {
      jumpInput.setCustomValidity("");
    });
    jump.addEventListener("submit", function (event) {
      event.preventDefault();
      var raw = jumpInput.value.trim();
      var parsed = Number.parseInt(raw, 10);
      var numeric = raw !== "" && /^\d+$/.test(raw) && Number.isFinite(parsed);
      if (jumpInput.validity.badInput || !numeric) {
        jumpInput.setCustomValidity(
          !jumpInput.validity.badInput && raw === ""
            ? "Enter a page number."
            : "Enter a page from 1 to " + total + "."
        );
        jumpInput.reportValidity();
        return;
      }
      var page = parsed;
      if (page < 1) page = 1;
      if (page > total) page = total;
      jumpInput.setCustomValidity("");
      jumpInput.value = String(page);
      if (page !== current) go(page);
    });
    var fit = el("button", { type: "button", class: "zoom-fit", text: "Fit width", "aria-pressed": "true" });
    var full = el("button", { type: "button", class: "zoom-full", text: "Full size", "aria-pressed": "false" });
    var zoom = el("div", { class: "zoom", role: "group", "aria-label": "Image size" });
    append(zoom, fit, full);
    fit.addEventListener("click", function () { applyZoom("fit"); });
    full.addEventListener("click", function () { applyZoom("full"); });
    prev.addEventListener("click", function () { go(current - 1); });
    next.addEventListener("click", function () { go(current + 1); });

    var nav = el("nav", {
      class: "pager",
      "aria-label": navLabel
    });
    append(nav, prev, count, next, zoom);
    nav.insertBefore(jump, next);
    return { nav: nav, prev: prev, next: next, count: count, jumpInput: jumpInput, fit: fit, full: full };
  }

  var pager = makePager("Page controls");

  var note = el("p", { class: "cite-note" });
  note.appendChild(document.createTextNode("Reference an edit as "));
  var plate = el("strong", { text: "Frame N" });
  note.appendChild(plate);
  note.appendChild(document.createTextNode(". Frame numbers are the small numerals in the corner of each panel. Left and right arrow keys turn the page. In full size they pan the sheet first, then turn the page at the edge."));

  var main = el("main", { class: "shell reader-shell" });
  append(main, stage, pager.nav, note);

  append(
    root,
    el("a", { class: "skip", href: "#comic", text: "Skip to comic" }),
    live,
    topbar,
    main
  );

  function applyZoom(mode) {
    var full = mode === "full";
    stage.classList.toggle("is-full", full);
    stage.classList.toggle("is-fit", !full);
    zoomHint.hidden = !full;
    if (full) stage.scrollTo(0, 0);
    pager.fit.setAttribute("aria-pressed", full ? "false" : "true");
    pager.full.setAttribute("aria-pressed", full ? "true" : "false");
    try {
      window.sessionStorage.setItem(ZOOM_KEY, full ? "full" : "fit");
    } catch (error) {
      /* Private mode can refuse storage; the toggle still works for this view. */
    }
    if (full && current) scrollToRead();
  }

  function scrollToRead() {
    stage.scrollTo(0, 0);
    try {
      stage.focus({ preventScroll: true });
    } catch (error) {
      stage.focus();
    }
    stage.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start"
    });
  }

  function panFullSize(direction) {
    if (!stage.classList.contains("is-full")) return false;
    var max = stage.scrollWidth - stage.clientWidth;
    if (max <= 2) return false;
    var step = Math.max(80, Math.round(stage.clientWidth * 0.4));
    if (direction < 0) {
      if (stage.scrollLeft <= 2) return false;
      stage.scrollLeft = Math.max(0, stage.scrollLeft - step);
      return true;
    }
    if (stage.scrollLeft >= max - 2) return false;
    stage.scrollLeft = Math.min(max, stage.scrollLeft + step);
    return true;
  }

  function pageDetail(page) {
    var parts = [];
    if (!page) return "";
    if (page.subtitle) parts.push(page.subtitle);
    if (page.dates) parts.push(page.dates);
    return parts.join(" · ");
  }

  function altFor(page, number) {
    var parts = [tale.title || tale.name || "Comic", "page " + number];
    if (page.subtitle) parts.push(page.subtitle);
    if (page.dates) parts.push(page.dates);
    if (page.frames) parts.push("frames " + page.frames);
    return parts.join(", ");
  }

  function setCount(node, number) {
    node.replaceChildren(
      document.createTextNode("Page "),
      el("strong", { text: String(number) }),
      document.createTextNode(" of " + total)
    );
  }

  function preload(index) {
    var page = pages[index];
    if (!page || !page.src) return;
    var probe = new Image();
    probe.src = page.src;
  }

  function showImage(page, number) {
    var token = ++imageToken;
    stage.classList.add("is-loading");
    stage.classList.remove("is-error");
    stage.setAttribute("aria-busy", "true");
    errorNote.hidden = true;
    errorNote.textContent = "";
    img.alt = altFor(page, number);
    if (page.width) img.width = page.width;
    if (page.height) img.height = page.height;

    function finish() {
      if (token !== imageToken) return;
      stage.classList.remove("is-loading");
      stage.classList.remove("is-error");
      stage.removeAttribute("aria-busy");
      errorNote.hidden = true;
      errorNote.textContent = "";
    }

    function fail() {
      if (token !== imageToken) return;
      stage.classList.remove("is-loading");
      stage.classList.add("is-error");
      stage.removeAttribute("aria-busy");
      errorNote.hidden = false;
      errorNote.textContent = "Could not load this page (" + page.src + ").";
    }

    var nextSrc = page.src;
    var sameSrc = img.getAttribute("src") === nextSrc;
    img.onload = function () { finish(); };
    img.onerror = function () { fail(); };
    if (!sameSrc) img.src = nextSrc;
    if (img.complete) {
      if (img.naturalWidth > 0) finish();
      else fail();
    }
  }

  function show(page, options) {
    var number = page < 1 || page > total ? 1 : page;
    var entry = pages[number - 1] || {};
    current = number;
    root.dataset.page = String(number);
    root.dataset.pages = String(total);
    root.dataset.subtitle = entry.subtitle || "";

    var detail = pageDetail(entry);
    captionPage.textContent = detail
      ? "Page " + number + " · " + detail
      : "Page " + number;
    captionFrames.textContent = entry.frames ? "Frames " + entry.frames : "";
    document.title = (detail ? detail + " · " : "") +
      (tale.title || tale.name || "Tale") + " — 5th Age Tales";

    pager.prev.disabled = number === 1;
    pager.next.disabled = number === total;
    setCount(pager.count, number);
    pager.jumpInput.setCustomValidity("");
    pager.jumpInput.value = String(number);

    live.textContent = "Page " + number + " of " + total +
      (detail ? ", " + detail : "");

    if (entry.src) showImage(entry, number);
    else {
      img.removeAttribute("src");
      stage.classList.add("is-error");
      errorNote.hidden = false;
      errorNote.textContent = "This page has no image path.";
    }

    preload(number - 2);
    preload(number);

    if (options.history === "push" || options.history === "replace") {
      var url = urlFor(number, options.keepSectionHash);
      if (!sameUrl(url)) {
        var state = { page: number };
        if (options.history === "push") history.pushState(state, "", url);
        else history.replaceState(state, "", url);
      }
    }

    if (options.scroll) scrollToRead();

    if (window.CaptionLinks && typeof window.CaptionLinks.refresh === "function") {
      window.CaptionLinks.refresh();
    }
  }

  function go(page) {
    if (page < 1 || page > total || page === current) return;
    show(page, { history: "push", scroll: true });
  }

  document.addEventListener("keydown", function (event) {
    if (event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    var target = event.target;
    var tag = target && target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (target && target.isContentEditable) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    var direction = event.key === "ArrowLeft" ? -1 : 1;
    if (panFullSize(direction)) {
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    var next = current + direction;
    if (next < 1 || next > total) return;
    event.preventDefault();
    go(next);
  });

  window.addEventListener("popstate", function () {
    show(readRequestedPage(), { history: "none", scroll: true });
  });

  applyZoom(storedZoom());

  var requestedSearch = window.location.search;
  var requestedHash = currentHash();
  var initial = readRequestedPage();
  var initialMode = sameUrl(urlFor(initial, true)) ? "none" : "replace";
  show(initial, { history: initialMode, scroll: false, keepSectionHash: true });
  revealDeepLink(requestedSearch, requestedHash);
})();
