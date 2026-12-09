# The Third Map — Research Booklet

Single-page research booklet for **The Third Map — Machine Memory and Space**
(ARCH 676 interim review dossier, Peter Guo-hua Fu School of Architecture, McGill University).

The booklet opens on a native **Diapolyekran 14 × 8 projection screen** — 112 flipping
cubes showing raw archival plates, stepped black shutters and illuminated projector
gates — followed by four continuous bands: Stepped Chronological Genealogy, Non-Linear
Plate Index, Core Plate Spreads, and Apparatus / Glossary / Bibliography.

Built with **Astro (static output) + React islands + MDX + KaTeX**. No server, no database.

## Requirements

- Node.js 20+ (developed on Node 24)
- npm 10+

## Getting started

```bash
npm install
npm run dev        # http://localhost:4321
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server with hot reload |
| `npm run build` | Media-check, type-check (`astro check`) and build the static site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run audit:drift` | Design-system audit (see below) |
| `npm run check:media` | Verifies every media reference resolves and the §7 layout holds |
| `npm run verify` | `audit:drift` plus a full build — the pre-commit gate |

## Design system

`STYLE_GUIDE.md` is the source of truth and is enforced automatically:

- **Dual polarity:** `data-theme="dark"` (Cold Optical Lab) and `data-theme="light"` (White Booth).
- **Two fonts only:** `IBM Plex Mono` + `Newsreader`, plus KaTeX for mathematics.
- **Hard bans:** no `border-radius`, no shadows, no gradients, no modals, no nested
  scrollbars, no raw `<iframe>`, no hardcoded hex outside `src/styles/tokens.css`.

`npm run audit:drift` fails if any of those rules are broken. Run it before committing;
it is cheap and catches most regressions.

## Project structure

```
src/
  components/          Astro + React components (Band00 cover, plates, index rail)
  content/
    genealogy/         Band 01 periods (MDX, typed by src/content.config.ts)
    plates/            Band 03 plate spreads (MDX, captions capped at 80 words)
  data/                Bibliography, apparatus, cover-screen manifest and cue generator
  layouts/             BaseLayout (fonts, tokens, page-level scripts)
  pages/index.astro    The single booklet page
  scripts/             Scroll controller, archive plate viewer
  styles/              tokens.css (all colour) and layout.css (all layout)
public/
  media/01-01…01-49/   Archival plates used by exactly one Genealogy plate
  media/03-02/         House 3 projection frames used by plate 03.02 alone
  media/03-11…03-15/   One SVG per neural plate
  media/library/       Shared files referenced by several plates (4 archival + 2 posters)
  media/cover/         14 plates used by the Diapolyekran cover screen (exception)
  media/SOURCES.json   Per-image attribution ledger (paths relative to public/media/)
  data/                Plate data consumed at runtime
```

## Media layout (`STYLE_GUIDE.md` §7)

Plate-owned media lives in `public/media/{plate-id}/`, with the plate ID written
with a dash instead of a dot (`01-26`, not `01.26`) to match the `plate-03-02`
anchor convention used elsewhere in the site. Three rules keep the tree honest:

1. **Single-use material is owned by its plate.** An archival image that only one
   Genealogy plate shows is filed under that plate ID:
   `media/01-04/04_walter_tortoise_1950.jpg`.
2. **Shared material lives in the common library.** If more than one plate needs
   a file, its origin moves to `media/library/` and *every* plate points there —
   no copies, and no plate reaching into another plate's folder. Today that is
   four archival plates reused as Band 03 thumbnails
   (`18_space_syntax_integration_1984.png`, `03_hillier_house3_fig6_1987.png`,
   `27_whittington_tem_2020.png`, `45_geirhos_shortcut_learning_2020.png`) and
   the two projection frames `03.02` shares with `03.01` and `03.10`
   (`seq_v1_poster.png`, `seq_v3_poster.png`). A plate can gain or lose a
   consumer without any file moving.
3. **One documented exception.** The fourteen Band 00 cover plates are unnumbered
   projection material (they have no `BB.NN` plate ID), so they stay in
   `public/media/cover/` and are addressed through `coverImageSrc()` in
   `src/data/coverScreen.ts`.

Cover plates are graded by delivered resolution, not by era: `MACRO` plates are
large and sliced across many cubes, while `MICRO` plates (`hilare-1977.png`,
`tortoise-plan.png`, `hughes-mobot.jpg`) are drawn whole at one small footprint,
because a coarse scan or a labelled diagram loses its subject as soon as it is
cut into thinner slices.

`SOURCES.json` sits at the media root instead of inside a plate folder because it
attributes all 49 archival files at once; its `file` fields are paths relative to
`public/media/`.

`npm run check:media` enforces the layout and the rules above:

- every `src:`/`thumbnail:`, every hardcoded poster path and every cover manifest
  entry must resolve to a real file;
- a plate may only reference its own folder or `media/library/` — reaching into
  another plate's folder is an error, so shared material must move to the library;
- the same filename may not exist in two folders (that is a copy, not a move);
- folders must match a real plate ID or be `library/`/`cover/`, and the ledger
  must agree with the tree;
- warnings flag files nothing references and library entries with one consumer.

The check is registered as a `media-guard` integration in `astro.config.mjs` and
runs on `astro:build:start`, so `astro build` on its own — including the GitHub
Pages workflow — fails on a broken reference just as `npm run build` does.

## Content workflow

- Add or edit a Band 01 period in `src/content/genealogy/*.mdx`; the frontmatter schema
  in `src/content.config.ts` validates the specimen ledger and archival plates.
- Add or edit a Band 03 plate in `src/content/plates/*.mdx`; captions are capped at 80 words.
- Images live under `public/media/{plate-id}/` (or `public/media/library/` when several
  plates share them) and are referenced from frontmatter as `media/01-04/<file>`;
  `withBase()` rewrites them for whichever `base` the site is
  deployed under.
- Click any archival photograph to bring the whole, uncropped plate forward; press `Esc`
  or click again to return.

## Deployment

The output is a plain static `dist/`, so anything that serves files works.

- **GitHub Pages:** `.github/workflows/deploy.yml` builds and publishes on every push to
  `main`. Under *Settings → Pages*, choose **GitHub Actions** as the source.
  `astro.config.mjs` derives `base` from the repository name automatically for
  `*.github.io/<repo>/` deployments.
- **Vercel / Netlify:** framework preset "Astro", build command `npm run build`,
  output directory `dist`.

## Image credits

Every archival image is third-party material reproduced here for research and teaching.
`public/media/SOURCES.json` records author, year, title, credit line, source URL and pixel
dimensions for each file; the plate captions in Band 01 repeat the essential credit. Cover
images in `public/media/cover/` are archival photographs used as projected material on the
cover screen.

If you reuse this repository, keep those attributions intact.

## Licence

No licence is granted for the archival images, which remain the property of their
respective rights holders. The booklet's own text and code are © Robin Wang.
