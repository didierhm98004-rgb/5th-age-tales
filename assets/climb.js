/**
 * Hover and click details for a character level-climb graph.
 *
 * Each graph carries its milestones in a script.climb-data JSON block:
 * date, level, class or campaign, XP, and the short note.
 */
(function () {
  "use strict";

  function formatXp(value) {
    if (value == null || value === "") return "\u2013";
    var number = Number(value);
    if (!Number.isFinite(number)) return "\u2013";
    return number.toLocaleString("en-US");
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
    var date = tip.querySelector(".climb-tip-date");
    var roleLabel = tip.querySelector(".climb-tip-role-label");
    var role = tip.querySelector(".climb-tip-role");
    var xp = tip.querySelector(".climb-tip-xp");
    var note = tip.querySelector(".climb-tip-note");
    if (level) level.textContent = "Level " + entry.level + (entry.inferred ? "*" : "");
    if (date) date.textContent = entry.date;
    if (roleLabel) roleLabel.textContent = entry.roleLabel;
    if (role) role.textContent = entry.role;
    if (xp) xp.textContent = formatXp(entry.xp);
    if (note) {
      note.hidden = !entry.note;
      note.textContent = entry.note || "";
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

    function select(mark, reveal) {
      if (!lookup[mark.getAttribute("data-n")]) return;
      state.selected = mark;
      state.hovered = null;
      render();
      if (reveal) revealTip(tip);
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

    var initial = root.querySelector(".climb-mark[data-initial]") || marks[marks.length - 1];
    if (initial) select(initial, false);
  }

  document.querySelectorAll(".level-climb").forEach(init);
})();
