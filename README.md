# 5th Age Tales

Static character-comic reader. No build step and no dependencies. GitHub Pages serves this repository from the root.

## GitHub Pages

1. Open **Settings → Pages**.
2. Branch: **main**.
3. Folder: **/ (root)**.

`.nojekyll` is in the repository root so Pages does not run Jekyll.

Published URL: `https://didierhm98004-rgb.github.io/5th-age-tales/`

Every link and image path is relative, so the same files work under that project subpath and from a local static server. From the repository root:

```bash
python3 -m http.server
```

## Read

- `/` — landing page. Each character is a compact card: the portrait or name opens that tale on page 1 (`?page=1`), and the mini graph opens the level climb
- `/<character>/` — that character's comic reader, opening on page 1. Share a page with `?page=2`
- `/<character>/climb/` — that character's level climb, with milestone date, class, XP, and note
- `/baelfyre/` — The Tale of Baelfyre, 249 pages, frames 1–1893, opening on page 1. Share a page with `?page=2`
- `/baelfyre/climb/` — Baelfyre's level climb, with milestone date, class, XP, and note
- `/ember/` — The Tale of Ember, opening on page 1
- `/ember/climb/` — Ember's level climb, with milestone date, campaign, XP, and note

Cite a panel as `Frame N`. The frame number is the small numeral in the corner of each panel. **Full size** shows the page at full resolution so those numerals can be read.

## Add a page

1. Save the image as `images/<codename>_p<N>.jpg`, for example `images/baelfyre_p4.jpg`.
2. Append one object to `window.TALE.pages` in that character's `index.html`:

```js
{
  subtitle: "Chapter title",
  src: "../images/baelfyre_p4.jpg",
  frames: "24–31",
  width: 2200,
  height: 4753
}
```

`src` is relative to the character folder. Previous, Next, the page count, and the page-number field all come from this list.

## Add a character

1. Copy `ember/` to a new folder, for example `mira/`.
2. Replace `window.TALE` in `mira/index.html`, and add the images under `images/` or `mira/pages/`.
3. Add a card on `index.html`. The portrait and name link to page 1 (`./mira/?page=1`). If the character has a level climb, add `mira/climb/index.html` and link the mini graph to `./mira/climb/#level-climb`.
