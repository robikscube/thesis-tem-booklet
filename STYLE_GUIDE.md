# The Third Map — Web Booklet Style Guide & Agent Design Contract

**Version:** 1.0  
**Scope:** Single source of truth for all AI agents (Antigravity, Claude, Gemini) and human contributors building, authoring, or editing the *The Third Map* web-hosted research booklet.  
**Stack:** Astro (Static Output) + React + TypeScript + Three.js Islands + MDX + KaTeX  
**Deployment:** Pure static `dist/` compatible with Vercel and GitHub Pages.

---

## 1. Core Aesthetic & Architectural Metaphor
Treat the browser viewport as an **optical light-table and projection booth**, extending the physical *House 3* projection model onto the screen.

- **Primary References:** Josef Svoboda (*Polyekran* — multi-screen counterpoint in a black void), Joanie Lemercier (*Paper & Light* — austere monochrome structural linework), Forensic Architecture (dark investigative plate indexes), and Rem Koolhaas (*Elements of Architecture* — dense typological plate numbering).
- **Hard Anti-Patterns (Strictly Forbidden):**
  - **NO** generic dark-mode SaaS UI (no rounded cards, no drop shadows, no glassmorphism, no decorative gradients).
  - **NO** border-radius anywhere (`border-radius: 0px` globally, except semantic circular indicator dots).
  - **NO** pop-up modals, lightboxes, or nested inner scrollboxes.
  - **NO** raw, unstyled Python/Matplotlib/PDF screenshots pasted directly onto pages—every diagram must conform to the polarity, line-weight, and typography tokens below.

---

## 2. Dual-Polarity System (`data-theme`)
Polarity is **epistemic**, never decorative. It signals *who is looking* (machine optics vs. human archive).

| Polarity | Attribute | Ground | Primary Ink | Muted Ink | Architectural Hairline (`1px`) | Mandatory Use Cases |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Cold Optical Lab** *(Default)* | `data-theme="dark"` | `#0A0C0F` *(pure `#000000` strictly for unlit media/WebGL cutouts)* | `#E8ECF0` | `#7A828C` | `rgba(232, 236, 240, 0.12)` | Cover (`00`), Plate Index (`02`), Core Plate Spreads (`03`), TEM telemetry, Klüver/monochrome shaders, House 3 projection clips, dark-ground SVGs. |
| **White Booth** | `data-theme="light"` | `#F3F5F7` *(cool drafting paper)* | `#111317` | `#5A626E` | `rgba(17, 19, 23, 0.14)` | Chronological Genealogy (`01`), Apparatus & Bibliography (`04`), and selective `03` plates containing archival scans (Hillier tables, Evans door-matrix plans, Halprin *Motation*) or dense CAD linework that degrades when inverted. |

### Polarity Transition Rule
- Every major scroll band and individual Plate Spread declares `data-theme="dark"` or `data-theme="light"`.
- A single `IntersectionObserver` updates `document.documentElement.dataset.theme` as bands enter the viewport, cross-fading background and ink tokens over **`400ms ease`** while keeping the 12-column grid and persistent index rail locked in place.

---

## 3. Color Discipline (Semantic-Only Accents)
Typography, chrome, and structural linework remain strictly **monochrome**. Hue is reserved exclusively for the thesis's epistemic states:

| Epistemic State | Hex Token | CSS Variable | Usage |
| :--- | :--- | :--- | :--- |
| **Observed / Active / Verified** | `#00F5FF` *(Electric Cyan)* | `--accent-observed` | Active index rail indicator, verified novel-edge hits, active filter chip, brief flash on smooth-scroll jump targets. |
| **Pre-Arrival / Unvisited / Alert** | `#FF2E2E` *(Scarlet)* | `--accent-prearrival` | Unvisited thresholds, pre-reveal prediction states (`x_logits[2]`), error/miss markers. |
| **Retained / Decaying** | `#7A828C` *(Slate)* | `--accent-retained` | Faded Hebbian memory (`M_t`), secondary metadata, inactive cross-links. |
| **Inferred / Uncertain** | `#E8ECF0` @ `45%` *(or soft blur)* | `--accent-inferred` | Uncertain hypotheses; communicate uncertainty via opacity/blur, never rainbow scales. |

---

## 4. Typography System (Strict 2-Font Architecture)
Do **not** introduce a third sans-serif font. The shift between monospace and serif signals the shift between machine optics and human archival reading.

| Font Family | Role | Assigned Polarity / Context |
| :--- | :--- | :--- |
| **`IBM Plex Mono`** | Technical telemetry, plate IDs (`01.01`, `03.04`), persistent index rail, filter chips, 4-field specimen headers, and **all Cold Optical Lab (`dark`) titles & plate captions**. | `data-theme="dark"` + all UI chrome & metadata across both themes. |
| **`Newsreader`** *(Variable Optical Size)* | Long-form theory, historical context, Genealogy (`01`) headings & essays, Bibliography (`04`), and **all White Booth (`light`) text-heavy sections**. Use crisp italics for citations and foreign/theoretical terms (*salle commune*, *Motation*, *eidetic variation*). | `data-theme="light"` prose & editorial headings. |
| **KaTeX** | Mathematical & formal notation (`H`, `H*`, $M_t$, `x_logits[2]`, $H(\text{place} \mid \text{token})$). | Inline or display math in MDX. |

### Type Scale & Measure Rules
- **Plate IDs:** `0.75rem` (`12px`), `IBM Plex Mono`, uppercase, `letter-spacing: 0.08em`.
- **Dark Plate Captions:** `0.8125rem` (`13px`), `IBM Plex Mono`, `line-height: 1.55`.
- **White Booth Body Prose:** `1.0625rem` (`17px`), `Newsreader`, `line-height: 1.65`, max measure `62ch`.
- **Display / Section Titles:** `clamp(1.75rem, 3.2vw, 2.75rem)`, `line-height: 1.1`.

---

## 5. Grid & Continuous Vertical Scroll Architecture
The booklet is **one continuous downward-scrolling HTML document** anchored by a persistent navigation rail and a shared **12-column CSS grid** with exposed `1px` hairlines.

### Persistent Index Rail
- **Desktop:** Fixed left rail, `64px` wide, `1px` right hairline.
- **Mobile:** Fixed slim top bar (`48px` height), `1px` bottom hairline.
- **Contents:** Active Band (`00`–`04`), live active Plate ID (`03.02`), polarity indicator dot, quick-jump anchors (`00` Cover, `01` Genealogy, `03` Plates, `04` References — Band `02` is withdrawn, so the rail skips that number), and `Print / PDF` button.

### The Five Stacked Bands
1. **`00 · Cover & Abstract` (`dark`, `100vh`):** Full-bleed ambient backdrop (muted looping MP4 or SVG access-graph field), crisp `IBM Plex Mono` title/metadata and a concise abstract, with the index rail carrying the jump down to `01` (linear history).
2. **`01 · Stepped Chronological Genealogy, 1943–2026` (`light`):**
   - Uses `scroll-snap-type: y proximity` on desktop (soft snap, never trapping scroll).
   - **35% Sticky Left / 65% Scrolling Right:** Left column locks Period ID (`01.0`–`08.0`), date span, `Newsreader` title, and the standardized **4-field specimen ledger** in `IBM Plex Mono`:
     - `ADMITS` — what the apparatus lets in
     - `RETAINS` — what it carries forward
     - `OPERATES` — what it does with that state
     - `REFUSES` — what it cannot admit
   - Right column scrolls archival plates, clean HTML tables, and short `Newsreader` annotations.
3. **`02 · Non-Linear Plate Index` (`dark`) — withdrawn.** The band is no longer mounted in
   `src/pages/index.astro`; `src/components/Band02Index.tsx` and the `.band-index` styles are
   kept in the tree so it can be restored without rewriting it. The description below is the
   contract it must meet if it returns.
   - Filterable contact sheet of every numbered plate across the booklet.
   - Filters: **Category** (`Space Syntax`, `TEM`, `Cue Codex`, `Physical Model`, `Projection`) and **Epistemic State** (`Observed`, `Retained`, `Inferred`, `Unknown`).
   - Clicking any tile **smooth-scrolls directly** to that plate in Band `03` and pulses its Plate ID in `#00F5FF`.
4. **`03 · Core Plate Spreads` (`dark` default, per-plate override to `light`):**
   - Each spread occupies `min-height: 92vh`, separated by a `1px` horizontal hairline.
   - Strict **75% Media Stage / 25% Monospace Ledger** split on desktop (stacks vertically on mobile).
   - **Ledger (25%):** Plate ID, title, epistemic state badge, concise caption (**hard cap: ≤ 80 words** so it never overflows or requires an inner scrollbar), citation keys, and clickable cross-link chips (`→ 01.B`, `→ 03.05`).
5. **`04 · References & Bibliography` (`light`):**
   The technical glossary and the interim-boundaries table are withdrawn from the current
   build; their copy stays in `src/data/apparatus.json` so they can be restored.
   The band opens with the **Spatial Intuition plate** (`src/components/plates/SpatialIntuitionPlate.astro`),
   ported from the author's standalone `plate_spatial_intuition.html`: four scrolling sections,
   canvas diagrams and a pause control, with its styles component-scoped so the plate's palette
   cannot leak into the booklet.
   - 2-column Swiss grid in `Newsreader` with `IBM Plex Mono` keys and automatic clickable back-links to every Plate ID citing that source.

---

## 6. Media, Diagram & Performance Rules
Every plate in Band `03` declares one of four polymorphic `mediaType` values in its MDX frontmatter:
1. **`image`:** Borderless high-res PNG/WebP/JPG. Click toggles a `2×` optical loupe/zoom.
2. **`svg`:** Inline architectural vector diagram inheriting current-theme stroke tokens (`currentColor` + semantic accents).
3. **`video`:** Muted looping MP4/WebM (`H.264`, `playsinline`, `preload="metadata"`). Must auto-play **only** when in viewport via `IntersectionObserver` and pause immediately when scrolled off-screen.
4. **`three`:** Lazy-mounted React + Three.js island (`client:visible`). Must halt its `requestAnimationFrame` loop when scrolled out of the viewport to hold 60fps across the continuous scroll.

---

## 7. Content Schema & Naming Conventions
All research content lives in typed Astro Content Collections—agents must **never** hardcode plates into layout components.
- **Plate IDs:** `BB.NN` format (`01.01` for the first Genealogy plate; `03.04` for Core Plate 4).
  Genealogy plates form one continuous `01.NN` series and never take the `03.NN` prefix, which
  is reserved for Band 03. A Genealogy plate added after publication takes a lowercase suffix
  (`01.06a`, `01.12a`) — either a second view of the numbered item or a related find that
  belongs at that point in the sequence — and files under the parent's folder (`media/01-06/`),
  so the numbered plates that follow never have to be renumbered.
- **Film plates:** a Genealogy plate may carry `videoUrl`. Its still is the poster and the whole
  tile links out to the film in a new tab (`target="_blank" rel="noopener"`). Never embed a raw
  `<iframe>` and never mirror the video into `public/media/`; only the poster frame is stored.
- **File Paths:**
  - `src/content/genealogy/{order}-{slug}.mdx`
  - `src/content/plates/{id}-{slug}.mdx`
  - `src/data/bibliography.json`
  - `public/media/{plate-id}/...`

---

## 8. Print / Jury PDF Rules (`@media print`)
- Hide the persistent index rail, Band `02` filter controls, and interactive UI buttons.
- Force landscape page orientation (`@page { size: landscape; margin: 12mm; }`).
- Apply `break-after: page` to every Genealogy period and every Band `03` Plate Spread so native browser Print-to-PDF exports a clean, presentation-ready exhibition booklet.

---

## 9. Agent Pre-Flight & Verification Checklist
Before marking any task complete, every agent must verify:
- [ ] Zero `border-radius > 0px`, zero drop shadows, zero modal popups, zero nested inner scrollbars.
- [ ] Every dark-theme plate uses `IBM Plex Mono`; every light-theme essay/genealogy section uses `Newsreader`.
- [ ] All color accents map strictly to `--accent-observed` (`#00F5FF`), `--accent-prearrival` (`#FF2E2E`), or `--accent-retained` (`#7A828C`).
- [ ] All Band `03` plate captions are **≤ 80 words** and fit cleanly inside the 25% ledger column.
- [ ] Videos and Three.js islands pause/unmount off-screen via `IntersectionObserver`.
- [ ] `npm run build` succeeds with zero TypeScript or Astro schema errors and outputs a clean static `dist/`.
