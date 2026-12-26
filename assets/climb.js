/**
 * Hover and click details for a character level-climb graph.
 *
 * Each graph carries its milestones in a script.climb-data JSON block.
 * A card shows the fields that exist in that page's markup.
 * When a milestone has inGameDate, it is shown beside the real-time date.
 */
(function () {
  "use strict";

  var SCALE = 20;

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
  }

  function revealTip(tip) {
    if (!tip) return;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tip.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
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
