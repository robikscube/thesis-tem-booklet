# AGENTS.md — The Third Map research booklet

Canonical repository: **`C:\Users\robwa\Desktop\thesis-tem-booklet`**.

The pre-split copy at `C:\Users\robwa\Desktop\TEM-Spatial-Memory\booklet` is obsolete and
frozen (2026-12-09). Do not edit, build, serve or copy from it, and do not point a preview
server at it — this repository is the only one that receives changes.

## Read first

- `README.md` — bands, media layout (`§ Media layout`), content workflow, deployment.
- `STYLE_GUIDE.md` — the design system and the anti-drift rules; authoritative if anything here
  disagrees with it.

## Commands

| Command | Effect |
| --- | --- |
| `npm run dev` | Astro dev server on `http://localhost:4321` |
| `npm run build` | Media check → `astro check` → static build into `dist/` |
| `npm run verify` | `audit:drift` + full build — the gate before claiming work is done |
| `npm run check:media` | Verifies every media reference, folder ownership and the ledger |

`npm run audit:drift` fails on `border-radius`, shadows, gradients, a third font, or any
hardcoded hex outside `src/styles/tokens.css`. Keep every colour in that one file.

## Content rules

- A Band 01 period is `src/content/genealogy/{order}-{slug}.mdx`, typed by
  `src/content.config.ts`: period ID, specimen ledger, citations, archival plates. The `order`
  prefix is the zero-based position in the sequence, not the period number: period `04.0` lives
  in `03-moving-observers-architecture-machine.mdx`.
- Period IDs run sequentially, `01.0` … `08.0`. Genealogy plates are numbered in one
  continuous Band 01 series — `01.01` … `01.57` today — and every new plate continues that
  series. Never give a Genealogy plate a `03.NN` id (that prefix belongs to the Band 03 core
  plates) and never reuse a number.
- An archival filename's leading id is its plate number: plate `01.06` is
  `media/01-06/06_walter_tortoise_1950.jpg`, and a sub-plate carries its letter
  (`06a_walter_tortoise_film_1949.jpg`). A file in `media/library/` still takes the number of
  the genealogy plate it belongs to when Band 03 shows it too
  (`50_whittington_tem_2020.png`); only assets owned by no genealogy plate keep descriptive
  names (`seq_v1_poster.png`).
- Splitting a period inserts a new one: every later `order`, filename, period ID and plate
  number shifts, and the `citedBy` tokens in `src/data/bibliography.json` plus every
  `period-…` cross-link anchor must move in the same pass.
- Archival images live in `public/media/{plate-id}/` (single owner) or `public/media/library/`
  (shared). A plate may reference only its own folder or `library/`.
- A **sub-plate** (`01.06a`, `01.08b`, `01.12a`) is an addition that belongs at an existing
  point in the sequence: a second view of that item, or a related find that must not renumber
  its neighbours. It keeps the parent's folder (`media/01-06/`) and inherits its place in the
  grid.
- Every archival file needs an entry in `public/media/SOURCES.json` (author, year, title,
  credit, source URL, pixel size). If the source is genuinely unknown, say so in the entry —
  never invent a URL.
- Band 03 plate captions are capped at 80 words; Band 01 captions are not, but stay short.
- Text is MDX: `*italic*` for titles, backticks for plate references (`` `01.06a` ``).

## Verify before reporting

Run `npm run verify` and report its actual output. Do not describe a page as done because the
source looks right — confirm the built `dist/index.html` contains the new content.

### Windows note

This host's Astro/Vite build can fail with `spawn EPERM` (Vite shells out to `net use`) or
`EPERM` while deleting scratch files in the system temp folder. Build with the scratch folder
inside the repo instead of asking for wider OS access:

```powershell
$env:TEMP = "$PWD\.tmp-build"; $env:TMP = $env:TEMP
npm run build
```

If `astro build` stops on `EPERM ... dist\media`, clear `dist/` first and rebuild.

While `npm run dev` is running, do not create or delete scratch files in the repository — Vite
watches the whole tree, and deleting a just-created file it has picked up kills the server with
`EBUSY: resource busy or locked, watch ...`. Write screenshots, fetched HTML and temporary
scripts to a folder outside the repo (for example `%TEMP%\tem-booklet-dev`).
