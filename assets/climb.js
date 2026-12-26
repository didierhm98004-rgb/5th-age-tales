/**
 * Hover and click details for a character level-climb graph.
 *
 * Each graph carries its milestones in a script.climb-data JSON block.
 * A card shows the fields that exist in that page's markup.
 * When a milestone has inGameDate, it is shown beside the real-time date.
 * Dedicated climb pages also get a month-by-month X axis and, when recorded,
 * an always-visible HP Rolls table for every level.
 */
(function () {
  "use strict";

  var SCALE = 20;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var MONTHS = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
  };
  var MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTH_LETTER = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  var PLOT_LEFT = 60;
  var PLOT_RIGHT = 1196;
  var AXIS_Y = 556;
  var VIEW_WIDTH = 1280;
  var VIEW_HEIGHT = 668;
  var VIEW_PAD_X = 42;

  function formatXp(value) {
    if (value == null || value === "") return "\u2013";
    var number = Number(value);
    if (!Number.isFinite(number)) return "\u2013";
    return number.toLocaleString("en-US");
  }

  function formatWhen(entry) {
    var real = entry.date || "";
    var game = entry.inGameDate;
    if (typeof game !== "string" || !game.trim()) return real;
    return real + " \u00b7 " + game.trim();
  }

  function paintBar(bar, classes, width) {
    bar.replaceChildren();
    if (!classes || !classes.length) return;
    var parts = classes.filter(function (part) { return part.levels > 0; });
    bar.setAttribute("aria-label", parts.map(function (part) {
      return part.name + " " + part.levels;
    }).join(", "));
    bar.style.width = width + "px";
    parts.forEach(function (part) {
      var seg = document.createElement("span");
      seg.className = "climb-splitseg";
      seg.style.width = ((width * part.levels) / SCALE) + "px";
      seg.style.background = part.color;
      bar.appendChild(seg);
    });
  }

  function paintMix(mix, classes) {
    mix.replaceChildren();
    if (!classes) return;
    classes.forEach(function (part, index) {
      if (!part.levels) return;
      if (index > 0 && mix.childNodes.length) mix.appendChild(document.createTextNode("  "));
      var swatch = document.createElement("span");
      swatch.className = "climb-swatch";
      swatch.style.background = part.color;
      swatch.setAttribute("aria-hidden", "true");
      mix.appendChild(swatch);
      mix.appendChild(document.createTextNode(part.name + " " + part.levels));
    });
  }

  function formatHpRoll(roll) {
    var className = roll.class ? " (" + roll.class + ")" : "";
    var text = "Level " + roll.level + className + ": " + roll.die + " = " + roll.roll;
    if (roll.gained != null && roll.gained !== "") {
      text += ", HP gained " + roll.gained;
    }
    if (roll.date) text += ", " + roll.date;
    return text;
  }

  function fillHpList(list, rolls) {
    list.replaceChildren();
    rolls.forEach(function (roll) {
      var item = document.createElement("li");
      item.textContent = formatHpRoll(roll);
      list.appendChild(item);
    });
  }

  function paintHpBlock(block, rolls) {
    if (!block) return;
    var list = block.querySelector("ul");
    if (!list || !rolls || !rolls.length) {
      block.hidden = true;
      if (list) list.replaceChildren();
      return;
    }
    fillHpList(list, rolls);
    block.hidden = false;
  }

  function paintHpRolls(tip, entry) {
    paintHpBlock(tip.querySelector(".climb-tip-hp"), entry.hpRolls);
    paintHpBlock(tip.querySelector(".climb-tip-hp-earlier"), entry.earlierHpRolls);
  }

  function paint(root, marks, lookup, state) {
    var tip = root.querySelector(".climb-tip");
    var current = state.hovered || state.selected;
    marks.forEach(function (mark) {
      mark.classList.toggle("is-on", mark === state.selected);
      mark.classList.toggle("is-hot", mark === state.hovered);
      mark.setAttribute("aria-pressed", mark === state.selected ? "true" : "false");
    });
    if (!tip) return;
    if (!current) {
      tip.hidden = true;
      return;
    }
    var entry = lookup[current.getAttribute("data-n")];
    if (!entry) {
      tip.hidden = true;
      return;
    }
    var level = tip.querySelector(".climb-tip-level");
    var split = tip.querySelector(".climb-tip-split");
    var bar = tip.querySelector(".climb-splitbar");
    var mix = tip.querySelector(".climb-tip-mix-label");
    var date = tip.querySelector(".climb-tip-date");
    var roleLabel = tip.querySelector(".climb-tip-role-label");
    var role = tip.querySelector(".climb-tip-role");
    var xp = tip.querySelector(".climb-tip-xp");
    var gained = tip.querySelector(".climb-tip-gained");
    var training = tip.querySelector(".climb-tip-training");
    var source = tip.querySelector(".climb-tip-source");
    var note = tip.querySelector(".climb-tip-note");
    if (level) level.textContent = "Level " + entry.level + (entry.inferred ? "*" : "");
    if (split) split.textContent = entry.classSplit || "";
    if (bar) paintBar(bar, entry.classes, 200);
    if (mix) paintMix(mix, entry.classes);
    if (date) date.textContent = formatWhen(entry);
    if (roleLabel) roleLabel.textContent = entry.roleLabel;
    if (role) role.textContent = entry.role;
    if (xp) xp.textContent = formatXp(entry.xp);
    if (gained) gained.textContent = entry.gained || "";
    if (training) training.textContent = entry.training || "";
    if (source) {
      var row = source.closest("div");
      if (entry.link) {
        source.href = entry.link;
        if (row) row.hidden = false;
      } else if (row) {
        row.hidden = true;
      }
    }
    paintHpRolls(tip, entry);
    if (note) {
      note.hidden = !entry.note;
      note.textContent = entry.note || "";
    }
    var prev = tip.querySelector(".climb-tip-prev");
    var next = tip.querySelector(".climb-tip-next");
    if (prev && next) {
      var index = marks.indexOf(state.selected);
      prev.disabled = index <= 0;
      next.disabled = index < 0 || index >= marks.length - 1;
    }
    tip.hidden = false;
    highlightHpRows(root, entry.level);
  }

  function revealTip(tip) {
    if (!tip) return;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tip.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }

  function utcDate(year, month, day) {
    return Date.UTC(year, month, day);
  }

  function parseClimbDate(text) {
    if (!text) return null;
    var match = String(text).match(/(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})/);
    if (!match) return null;
    var month = MONTHS[match[2].slice(0, 3).toLowerCase()];
    if (month == null) return null;
    return utcDate(Number(match[3]), month, Number(match[1]));
  }

  function yearOf(time) {
    return new Date(time).getUTCFullYear();
  }

  function monthOf(time) {
    return new Date(time).getUTCMonth();
  }

  function addMonths(time, count) {
    var date = new Date(time);
    return utcDate(date.getUTCFullYear(), date.getUTCMonth() + count, 1);
  }

  function monthStart(time) {
    var date = new Date(time);
    return utcDate(date.getUTCFullYear(), date.getUTCMonth(), 1);
  }

  function svgNumber(node, name) {
    var value = parseFloat(node.getAttribute(name));
    return Number.isFinite(value) ? value : null;
  }

  function yearTicks(svg) {
    var ticks = [];
    svg.querySelectorAll("text").forEach(function (node) {
      var y = svgNumber(node, "y");
      var label = (node.textContent || "").trim();
      if (y == null || y < 572 || y > 584) return;
      if (!/^\d{4}$/.test(label)) return;
      var x = svgNumber(node, "x");
      if (x == null) return;
      ticks.push({ time: utcDate(Number(label), 0, 1), x: x, year: Number(label) });
    });
    ticks.sort(function (a, b) { return a.time - b.time; });
    return ticks;
  }

  function hideLegacyAxisLabels(svg) {
    svg.querySelectorAll("text").forEach(function (node) {
      var y = svgNumber(node, "y");
      var label = (node.textContent || "").trim();
      if (y == null || y < 572 || y > 584) return;
      if (/^\d{4}$/.test(label) || parseClimbDate(label)) {
        node.setAttribute("visibility", "hidden");
      }
    });
    svg.querySelectorAll("line").forEach(function (node) {
      var x1 = svgNumber(node, "x1");
      var x2 = svgNumber(node, "x2");
      var y1 = svgNumber(node, "y1");
      var y2 = svgNumber(node, "y2");
      if (x1 == null || x2 == null || y1 == null || y2 == null) return;
      if (Math.abs(x1 - x2) > 0.2) return;
      if (Math.abs(y1 - AXIS_Y) < 1.2 && y2 > AXIS_Y && y2 < AXIS_Y + 10) {
        node.setAttribute("visibility", "hidden");
      }
    });
  }

  function milestonePoints(entries, marks) {
    var byN = {};
    marks.forEach(function (mark) {
      var ring = mark.querySelector(".climb-ring") || mark.querySelector("circle");
      if (!ring) return;
      var x = svgNumber(ring, "cx");
      if (x == null) return;
      byN[mark.getAttribute("data-n")] = x;
    });
    var points = [];
    entries.forEach(function (entry) {
      var time = parseClimbDate(entry.date);
      var x = byN[String(entry.n)];
      if (time == null || x == null) return;
      points.push({ time: time, x: x });
    });
    points.sort(function (a, b) { return a.time - b.time || a.x - b.x; });
    return points;
  }

  function interpolate(a, b, time) {
    var span = b.time - a.time;
    if (!span) return a.x;
    return a.x + (b.x - a.x) * ((time - a.time) / span);
  }

  function makeScale(ticks, points) {
    if (ticks.length >= 2) {
      return function (time) {
        if (time <= ticks[0].time) return interpolate(ticks[0], ticks[1], time);
        if (time >= ticks[ticks.length - 1].time) {
          return interpolate(ticks[ticks.length - 2], ticks[ticks.length - 1], time);
        }
        for (var i = 0; i < ticks.length - 1; i += 1) {
          if (time >= ticks[i].time && time <= ticks[i + 1].time) {
            return interpolate(ticks[i], ticks[i + 1], time);
          }
        }
        return ticks[ticks.length - 1].x;
      };
    }
    if (ticks.length === 1 && points.length >= 2) {
      var first = points[0];
      var last = points[points.length - 1];
      var predicted = interpolate(first, last, ticks[0].time);
      if (Math.abs(predicted - ticks[0].x) <= 8) {
        return function (time) { return interpolate(first, last, time); };
      }
      var far = Math.abs(first.time - ticks[0].time) > Math.abs(last.time - ticks[0].time) ? first : last;
      return function (time) { return interpolate(ticks[0], far, time); };
    }
    if (points.length >= 2) {
      var start = points[0];
      var end = points[points.length - 1];
      return function (time) { return interpolate(start, end, time); };
    }
    return null;
  }

  function invertScale(scale, x) {
    var low = utcDate(2010, 0, 1);
    var high = utcDate(2032, 0, 1);
    for (var i = 0; i < 40; i += 1) {
      var mid = (low + high) / 2;
      if (scale(mid) < x) low = mid;
      else high = mid;
    }
    return (low + high) / 2;
  }

  function svgEl(name, attrs) {
    var node = document.createElementNS(SVG_NS, name);
    Object.keys(attrs).forEach(function (key) {
      node.setAttribute(key, attrs[key]);
    });
    return node;
  }

  function extendCanvas(svg) {
    var paddedWidth = VIEW_WIDTH + VIEW_PAD_X * 2;
    svg.setAttribute("viewBox", (-VIEW_PAD_X) + " 0 " + paddedWidth + " " + VIEW_HEIGHT);
    svg.style.aspectRatio = paddedWidth + " / " + VIEW_HEIGHT;
    var background = svg.querySelector("rect");
    if (background && svgNumber(background, "width") === VIEW_WIDTH) {
      background.setAttribute("x", String(-VIEW_PAD_X));
      background.setAttribute("width", String(paddedWidth));
      background.setAttribute("height", String(VIEW_HEIGHT));
    }
    svg.querySelectorAll("text").forEach(function (node) {
      var label = (node.textContent || "").trim();
      if (label.indexOf("REAL-WORLD POST DATE") === 0) {
        node.setAttribute("y", "652");
      }
    });
  }

  function labelMode(monthCount, pxPerMonth) {
    if (monthCount <= 8 && pxPerMonth >= 48) return "full";
    if (monthCount <= 18 && pxPerMonth >= 28) return "short";
    if (pxPerMonth >= 16) return "rotate";
    return "compact";
  }

  function monthLabel(mode, time, isFirst) {
    var month = monthOf(time);
    var year = yearOf(time);
    var shortYear = "'" + String(year).slice(-2);
    if (mode === "compact") {
      return month === 0 || isFirst ? shortYear : MONTH_LETTER[month];
    }
    if (mode === "full") {
      return MONTH_SHORT[month] + " " + shortYear;
    }
    if (month === 0 || isFirst) return MONTH_SHORT[month] + " " + shortYear;
    return MONTH_SHORT[month];
  }

  function paintMonthAxis(root, entries, marks) {
    var svg = root.querySelector(".climb-scroll svg");
    if (!svg || svg.dataset.months === "true") return;
    var ticks = yearTicks(svg);
    var points = milestonePoints(entries, marks);
    var scale = makeScale(ticks, points);
    hideLegacyAxisLabels(svg);
    extendCanvas(svg);

    var months = [];
    if (!scale && points.length === 1) {
      months.push({ time: monthStart(points[0].time), x: points[0].x });
    } else if (scale) {
      var start = monthStart(invertScale(scale, PLOT_LEFT));
      var end = monthStart(invertScale(scale, PLOT_RIGHT));
      if (points.length) {
        start = Math.min(start, monthStart(points[0].time));
        end = Math.max(end, monthStart(points[points.length - 1].time));
      }
      for (var time = start; time <= end; time = addMonths(time, 1)) {
        var x = scale(time);
        var next = scale(addMonths(time, 1));
        if (next < PLOT_LEFT - 1 || x > PLOT_RIGHT + 1) continue;
        months.push({ time: time, x: Math.max(PLOT_LEFT, Math.min(PLOT_RIGHT, x)) });
      }
    }
    if (!months.length) return;

    var pxPerMonth = months.length > 1
      ? Math.abs(months[months.length - 1].x - months[0].x) / (months.length - 1)
      : 80;
    var mode = labelMode(months.length, pxPerMonth);
    if (months.length > 20 || pxPerMonth < 24) {
      var paddedWidth = VIEW_WIDTH + VIEW_PAD_X * 2;
      var width = Math.max(1080, Math.ceil(months.length * 28 * paddedWidth / (PLOT_RIGHT - PLOT_LEFT)));
      svg.classList.add("is-wide-months");
      svg.style.setProperty("--climb-svg-width", width + "px");
      svg.style.width = width + "px";
      svg.style.maxWidth = "none";
      pxPerMonth = months.length > 1
        ? (width * (PLOT_RIGHT - PLOT_LEFT) / VIEW_WIDTH) / (months.length - 1)
        : 80;
      mode = labelMode(months.length, pxPerMonth);
    }

    var group = svgEl("g", {
      class: "climb-months",
      "aria-hidden": "true"
    });
    months.forEach(function (month, index) {
      var january = monthOf(month.time) === 0;
      var first = index === 0;
      var tick = svgEl("line", {
        x1: month.x.toFixed(1),
        y1: String(AXIS_Y),
        x2: month.x.toFixed(1),
        y2: january || first ? "566" : "562",
        stroke: january || first ? "#E8E3D8" : "#A39C8E",
        "stroke-width": january || first ? "1.1" : "0.7"
      });
      group.appendChild(tick);

      var label = svgEl("text", {
        x: month.x.toFixed(1),
        y: mode === "rotate" || mode === "compact" ? "574" : "580",
        fill: january || first ? "#E8E3D8" : "#A39C8E",
        "font-size": mode === "compact" ? "10" : "11",
        "font-weight": january || first ? "700" : "500",
        "text-anchor": mode === "rotate" || mode === "compact" ? "end" : "middle"
      });
      label.textContent = monthLabel(mode, month.time, first);
      if (mode === "rotate" || mode === "compact") {
        label.setAttribute("transform", "rotate(-65 " + month.x.toFixed(1) + " 574)");
      }
      group.appendChild(label);
    });
    svg.appendChild(group);
    svg.dataset.months = "true";

    var hint = root.querySelector(".climb-scroll-hint");
    if (hint && svg.classList.contains("is-wide-months")) {
      hint.textContent = "Scroll sideways to see every month.";
    }
  }

  function readHpRolls(root) {
    var node = root.querySelector("script.climb-hp-roll-data");
    if (!node) return [];
    try {
      var rolls = JSON.parse(node.textContent);
      return Array.isArray(rolls) ? rolls : [];
    } catch (error) {
      return [];
    }
  }

  function dash(value) {
    if (value == null || value === "") return "\u2013";
    return String(value);
  }

  function highlightHpRows(root, level) {
    root.querySelectorAll(".climb-hp-rolls-table tbody tr").forEach(function (row) {
      var match = Number(row.getAttribute("data-level")) === Number(level);
      row.classList.toggle("is-on", match);
    });
  }

  function renderHpRolls(root, entries, marks, selectLevel) {
    var rolls = readHpRolls(root);
    if (!rolls.length) return;
    var plate = root.querySelector(".climb-plate");
    if (!plate || plate.querySelector(".climb-hp-rolls")) return;

    var section = document.createElement("section");
    section.className = "climb-hp-rolls";
    var headingId = (root.getAttribute("aria-labelledby") || "climb") + "-hp-rolls";
    section.setAttribute("aria-labelledby", headingId);

    var heading = document.createElement("h2");
    heading.className = "climb-hp-rolls-title";
    heading.id = headingId;
    heading.textContent = "HP Rolls";
    section.appendChild(heading);

    var wrap = document.createElement("div");
    wrap.className = "climb-table-wrap";
    var table = document.createElement("table");
    table.className = "climb-table climb-hp-rolls-table";
    var thead = document.createElement("thead");
    var headRow = document.createElement("tr");
    ["Level", "Class", "Die roll", "HP gained", "Date"].forEach(function (label) {
      var th = document.createElement("th");
      th.scope = "col";
      th.textContent = label;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement("tbody");
    var levelsOnGraph = {};
    entries.forEach(function (entry) {
      levelsOnGraph[String(entry.level)] = true;
    });
    rolls.forEach(function (roll) {
      var row = document.createElement("tr");
      row.setAttribute("data-level", String(roll.level));
      var plotted = !!levelsOnGraph[String(roll.level)];
      if (plotted) {
        row.tabIndex = 0;
        row.setAttribute("role", "button");
        row.setAttribute("aria-label", "Show level " + roll.level + " on the climb graph");
      }
      [roll.level, dash(roll.class), (roll.die || "\u2013") + " = " + dash(roll.roll), dash(roll.gained), dash(roll.date)].forEach(function (value) {
        var cell = document.createElement("td");
        cell.textContent = String(value);
        row.appendChild(cell);
      });
      if (plotted) {
        row.addEventListener("click", function () { selectLevel(roll.level); });
        row.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectLevel(roll.level);
          }
        });
      }
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    section.appendChild(wrap);
    plate.appendChild(section);
  }

  function init(root) {
    if (root.dataset.bound === "true") return;
    var dataNode = root.querySelector("script.climb-data");
    var tip = root.querySelector(".climb-tip");
    if (!dataNode) return;
    var entries;
    try {
      entries = JSON.parse(dataNode.textContent);
    } catch (error) {
      return;
    }
    if (!Array.isArray(entries)) return;
    root.dataset.bound = "true";

    var lookup = {};
    entries.forEach(function (entry) {
      lookup[String(entry.n)] = entry;
    });

    var marks = Array.prototype.slice.call(root.querySelectorAll(".climb-mark"));
    var state = { hovered: null, selected: null };

    function render() {
      paint(root, marks, lookup, state);
    }

    function scrollMarkIntoView(mark) {
      var scroller = root.querySelector(".climb-scroll");
      if (!scroller || !mark) return;
      var markBox = mark.getBoundingClientRect();
      var box = scroller.getBoundingClientRect();
      var pad = 24;
      if (markBox.left >= box.left + pad && markBox.right <= box.right - pad) return;
      var delta = (markBox.left + markBox.width / 2) - (box.left + box.width / 2);
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scroller.scrollBy({ left: delta, behavior: reduce ? "auto" : "smooth" });
    }

    function select(mark, reveal) {
      if (!lookup[mark.getAttribute("data-n")]) return;
      state.selected = mark;
      state.hovered = null;
      render();
      if (reveal) revealTip(tip);
      return mark;
    }

    function selectLevel(level) {
      var match = marks.filter(function (mark) {
        var entry = lookup[mark.getAttribute("data-n")];
        return entry && Number(entry.level) === Number(level);
      })[0];
      if (!match) return;
      scrollMarkIntoView(select(match, true));
      match.focus();
    }

    paintMonthAxis(root, entries, marks);
    renderHpRolls(root, entries, marks, selectLevel);

    marks.forEach(function (mark, index) {
      mark.addEventListener("pointerenter", function (event) {
        if (event.pointerType && event.pointerType !== "mouse") return;
        state.hovered = mark;
        render();
      });
      mark.addEventListener("pointerleave", function (event) {
        if (event.pointerType && event.pointerType !== "mouse") return;
        if (state.hovered === mark) state.hovered = null;
        render();
      });
      mark.addEventListener("focus", function () {
        state.hovered = mark;
        render();
      });
      mark.addEventListener("blur", function () {
        if (state.hovered === mark) state.hovered = null;
        render();
      });
      mark.addEventListener("click", function () {
        select(mark, true);
      });
      mark.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          select(mark, true);
          return;
        }
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        event.stopPropagation();
        var step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
        var next = marks[index + step];
        if (next) next.focus();
      });
    });

    if (tip) {
      var prev = tip.querySelector(".climb-tip-prev");
      var next = tip.querySelector(".climb-tip-next");
      if (prev) {
        prev.addEventListener("click", function () {
          var index = marks.indexOf(state.selected);
          if (index > 0) scrollMarkIntoView(select(marks[index - 1], true));
        });
      }
      if (next) {
        next.addEventListener("click", function () {
          var index = marks.indexOf(state.selected);
          if (index >= 0 && index < marks.length - 1) scrollMarkIntoView(select(marks[index + 1], true));
        });
      }
    }

    var initial = root.querySelector(".climb-mark[data-initial]") || marks[marks.length - 1];
    if (initial) select(initial, false);
  }

  document.querySelectorAll(".level-climb").forEach(init);

  function currentHash() {
    try {
      return decodeURIComponent(window.location.hash.replace(/^#/, ""));
    } catch (error) {
      return window.location.hash.replace(/^#/, "");
    }
  }

  function scrollToId(id) {
    var target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: "start" });
  }

  var params = new URLSearchParams(window.location.search);
  var hash = currentHash();
  if (params.has("page") && document.getElementById("origin")) {
    scrollToId("origin");
  } else if (hash) {
    scrollToId(hash);
  }
})();
