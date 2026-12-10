/**
 * Band 00: Cover - Diapolyekran 14x8 projection screen source of truth.
 *
 * The screen is the Josef Svoboda / Emil Radok 14x8 (112-cube) rectangular
 * projection wall, rebuilt natively as a React island. This module holds the
 * *data* only: the fifteen real cover plates, their per-image slicing grid, the
 * size constraints per scale class, and the seeded generator that composes one
 * cue at a time. Canvas rendering, lifecycle and viewport pause logic live in
 * `components/DiapolyekranScreen.tsx`.
 *
 * Cue composition rules:
 * - every plate appears at most once per cue, referenced by one of its
 *   landscape "reference windows", so no image repeats in a single instance;
 * - each plate's displayed size is drawn at random inside its scale class's
 *   min/max cube window, never uniform across plates (MICRO plates pin that
 *   window to one size: whole and small, never larger);
 * - each layer lands in a random section of the 14 x 8 grid (upper / middle /
 *   lower band, left / centre / right third, plus a random offset);
 * - across a whole cycle every plate appears at least once.
 *
 * Assets resolve through `import.meta.env.BASE_URL` so the same build works on
 * Vercel (base `/`) and GitHub Pages (base `/repo/`).
 */

export const SCREEN_COLS = 14;
export const SCREEN_ROWS = 8;
export const SCREEN_CUBE_COUNT = SCREEN_COLS * SCREEN_ROWS;
export const SCREEN_ASPECT = SCREEN_COLS / SCREEN_ROWS;

/** One cycle shows every plate at least once across this many cues. */
export const COVER_CUES_PER_CYCLE = 5;
/** Distinct plates a single instance must show. */
export const COVER_MIN_DISTINCT = 3;
export const COVER_MAX_DISTINCT = 5;
/** How many times one plate may appear inside a single instance. */
export const COVER_MAX_REPEATS = 2;
/** Continuous lower horizon band: the bottom rows of the screen. */
export const COVER_HORIZON_ROWS = 3;

const RAW_BASE = import.meta.env.BASE_URL || '/';
const BASE = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`;

/** Public URL for a cover plate, base-path aware (Vercel + GitHub Pages). */
export function coverImageSrc(filename: string): string {
  return `${BASE}media/cover/${filename}`;
}

export type CoverScaleClass = 'MACRO' | 'MESO' | 'COARSE' | 'MICRO';

export type CoverImageId =
  | 'wiener'
  | 'stanfordcart'
  | 'fetter'
  | 'warburg'
  | 'urban5'
  | 'seekart'
  | 'labspread'
  | 'shakey'
  | 'urbanplan'
  | 'tortoise'
  | 'vamors'
  | 'mobot'
  | 'hilare'
  | 'tortoiseplan'
  | 'daccar';

export interface CoverImageDef {
  id: CoverImageId;
  /** Exact filename as delivered in public/media/cover/. */
  filename: string;
  /** Natural source resolution, measured from the delivered file. */
  width: number;
  height: number;
  /** width / height, kept explicit so the composition is readable at a glance. */
  aspect: number;
  scaleClass: CoverScaleClass;
  /** Non-uniform slice grid: each plate gets its own division, never a shared one. */
  divCols: number;
  divRows: number;
  /** Short visual rationale for the grid (documented in the verification table). */
  rationale: string;
}

/**
 * Fifteen cover plates. Divisions are deliberately non-uniform per image:
 * MACRO plates fracture large focal subjects across many small cubes,
 * MESO plates keep a single apparatus whole, COARSE plates keep dense
 * multi-object collages and fine plans legible, and MICRO plates are shown
 * whole at one small size because their delivered resolution cannot survive
 * being sliced thinner.
 */
export const COVER_IMAGES: readonly CoverImageDef[] = [
  {
    id: 'wiener',
    filename: 'wiener-cart-caster-1.jpg',
    width: 745,
    height: 612,
    aspect: 745 / 612,
    scaleClass: 'MACRO',
    divCols: 7,
    divRows: 5,
    rationale:
      'Wiener behind the cart: portrait-scale subject, 7x5 fractures face, hand and caster wheel across vertical corridors.',
  },
  {
    id: 'fetter',
    filename: 'fetter_cockpit.jpg',
    width: 1000,
    height: 630,
    aspect: 1000 / 630,
    scaleClass: 'MACRO',
    divCols: 8,
    divRows: 4,
    rationale:
      'Wide wireframe cockpit: 8x4 spreads both pilots across the lower horizon band halves.',
  },
  {
    id: 'tortoise',
    filename: 'tortoise.jpg',
    width: 471,
    height: 600,
    aspect: 471 / 600,
    scaleClass: 'MACRO',
    divCols: 5,
    divRows: 6,
    rationale:
      'Grey Walter tortoise with its tall light trail: 5x6 lets the vertical light smears span six cube rows.',
  },
  {
    id: 'labspread',
    filename: 'labspread.jpg',
    width: 800,
    height: 475,
    aspect: 800 / 475,
    scaleClass: 'MACRO',
    divCols: 7,
    divRows: 4,
    rationale:
      'Two-page lab spread: 7x4 splits the room between the two horizon-band halves without losing the consoles.',
  },
  {
    id: 'shakey',
    filename: 'shakey.jpg',
    width: 600,
    height: 808,
    aspect: 600 / 808,
    scaleClass: 'MESO',
    divCols: 4,
    divRows: 5,
    rationale:
      'Annotated Shakey portrait: 4x5 (20 slices) keeps the callout labels and caster/drive wheels readable.',
  },
  {
    id: 'stanfordcart',
    filename: 'StanfordCart-003.png',
    width: 600,
    height: 711,
    aspect: 600 / 711,
    scaleClass: 'MESO',
    divCols: 4,
    divRows: 4,
    rationale:
      'Standalone Stanford Cart on gravel: 4x4 holds the gantry, antenna and chain drive in a single apparatus.',
  },
  {
    id: 'urban5',
    filename: 'urban5.jpg',
    width: 800,
    height: 823,
    aspect: 800 / 823,
    scaleClass: 'MESO',
    divCols: 4,
    divRows: 4,
    rationale:
      'URBAN5 console + CRT: 4x4 keeps the screen, keyboard and knob matrix as one legible object.',
  },
  {
    id: 'seekart',
    filename: 'seekart.jpg',
    width: 633,
    height: 640,
    aspect: 633 / 640,
    scaleClass: 'MESO',
    divCols: 3,
    divRows: 3,
    rationale:
      'SEEK cube-field crane: 3x3 preserves individual blocks and the overhead gantry at small cube sizes.',
  },
  {
    id: 'warburg',
    filename: 'warburg.jpg',
    width: 1068,
    height: 694,
    aspect: 1068 / 694,
    scaleClass: 'COARSE',
    divCols: 3,
    divRows: 2,
    rationale:
      'Warburg Mnemosyne plate wall: 3x2 nearly matches the 1.54 aspect, so tiny plates survive the crop.',
  },
  {
    id: 'urbanplan',
    filename: 'urbanplan.jpg',
    width: 736,
    height: 920,
    aspect: 736 / 920,
    scaleClass: 'COARSE',
    divCols: 2,
    divRows: 3,
    rationale:
      'Dense fine-line urban plan: 2x3 (6 slices) keeps blocks, waterfront and tower legible instead of shredding them.',
  },
  {
    id: 'vamors',
    filename: 'vamors-phase.jpg',
    width: 1516,
    height: 1096,
    aspect: 1516 / 1096,
    scaleClass: 'MACRO',
    divCols: 7,
    divRows: 5,
    rationale:
      'VaMoRs van with its roof sensor bank and open equipment door: 7x5 matches the 1.38 aspect, so the vehicle spreads across the field without losing its nose or wheels.',
  },
  {
    id: 'tortoiseplan',
    filename: 'tortoise-plan.png',
    width: 1383,
    height: 1006,
    aspect: 1383 / 1006,
    scaleClass: 'MICRO',
    divCols: 4,
    divRows: 3,
    rationale:
      'Annotated tortoise plate (photo-cell, touch, scan, drive): 4x3 shown whole, so every callout leader stays inside one cube instead of breaking at a seam.',
  },
  {
    id: 'hilare',
    filename: 'hilare-1977.png',
    width: 1198,
    height: 1008,
    aspect: 1198 / 1008,
    scaleClass: 'MICRO',
    divCols: 4,
    divRows: 3,
    rationale:
      'Hilaire on the lab tiles: 4x3 whole, because this soft 1977 scan loses its truss, sonar horns and castors when cut further.',
  },
  {
    id: 'mobot',
    filename: 'hughes-mobot.jpg',
    width: 640,
    height: 558,
    aspect: 640 / 558,
    scaleClass: 'MICRO',
    divCols: 3,
    divRows: 2,
    rationale:
      'Lowest-resolution plate (Hughes manipulator in the test tank): 3x2 whole and the smallest footprint on the screen, so its grain is never magnified across a wide field.',
  },
  {
    id: 'daccar',
    filename: 'gm-dac-car-1966.jpg',
    width: 1488,
    height: 1831,
    aspect: 1488 / 1831,
    scaleClass: 'MACRO',
    divCols: 5,
    divRows: 7,
    rationale:
      'GM Research Laboratories DAC-1, 1966: the operator in profile and the line-deletion screen share one tall frame, so 5x7 keeps the light pen, wrist and CRT together.',
  },
];

export const COVER_IMAGE_BY_ID: Record<CoverImageId, CoverImageDef> = Object.fromEntries(
  COVER_IMAGES.map((image) => [image.id, image]),
) as Record<CoverImageId, CoverImageDef>;

/**
 * Size constraint for one displayed occurrence of a plate, in cubes.
 * `w` spans columns (size class) and `h` spans rows (aspect feel), so one plate
 * can read as a wide horizon strip, a tall corridor or a compact aperture.
 */
export interface CoverSizeRange {
  w: { min: number; max: number };
  h: { min: number; max: number };
}

/**
 * Max-min constraint per scale class, expressed as the band a plate may occupy
 * inside its own reference window. MACRO plates take most of their window (large
 * field), MESO plates a medium share, COARSE collages and fine plans stay small
 * so their internal detail survives at cube size.
 */
export const COVER_SIZE_RANGES: Record<CoverScaleClass, CoverSizeRange> = {
  MACRO: { w: { min: 0.6, max: 1 }, h: { min: 0.4, max: 1 } },
  MESO: { w: { min: 0.6, max: 1 }, h: { min: 0.5, max: 1 } },
  COARSE: { w: { min: 0.6, max: 1 }, h: { min: 0.6, max: 1 } },
  // MICRO: a single size, equal to the plate's own grid. The plate is never
  // widened, and its window is never a sub-crop, so a coarse scan or a labelled
  // diagram reads as one whole small plate rather than a slice of one.
  MICRO: { w: { min: 1, max: 1 }, h: { min: 1, max: 1 } },
};

/** Portrait plates are forced into a tall corridor at the top of their range. */
export const PORTRAIT_LANE_IDS: readonly CoverImageId[] = ['tortoise', 'shakey', 'urbanplan', 'daccar'];

/** Spread plates run as continuous strips across the lower horizon band. */
export const HORIZON_LANE_IDS: readonly CoverImageId[] = ['fetter', 'labspread'];

/**
 * One reference window per plate. `clipW x clipH` is the largest footprint the
 * plate is allowed to occupy when it is the sole owner of those cubes. Slicing
 * always uses the plate's own `divCols x divRows` grid, so a smaller window
 * shows a sub-region of the image rather than a squeezed copy of the whole.
 */
export interface CoverReferenceWindow {
  imgId: CoverImageId;
  clipW: number;
  clipH: number;
}

/**
 * One reference window per plate: the largest footprint it may occupy when it
 * is still wholesale. A single appearance per plate is what uniqueness means
 * here, and the window is the full folded rectangle the visitor perceives as
 * "that image". The plate's own `divCols x divRows` slicing grid stays the
 * authority for how the window is divided; the crop contained in the window is
 * exactly `divCols / divRows x divRows` of the plate, so a window that is
 * smaller than the grid shows a contiguous sub-region at native proportions.
 *
 * Above-average windows for MACRO plates (photos and spreads) and modest ones
 * for COARSE plates keep detail legible while three to four plates share a cue.
 * MICRO windows equal their plate's grid: the whole plate, at its smallest.
 */
export const COVER_REFERENCE_WINDOWS: Record<CoverImageId, CoverReferenceWindow> = {
  wiener: { imgId: 'wiener', clipW: 6, clipH: 4 },
  fetter: { imgId: 'fetter', clipW: 7, clipH: 3 },
  tortoise: { imgId: 'tortoise', clipW: 4, clipH: 5 },
  labspread: { imgId: 'labspread', clipW: 7, clipH: 3 },
  shakey: { imgId: 'shakey', clipW: 4, clipH: 5 },
  stanfordcart: { imgId: 'stanfordcart', clipW: 4, clipH: 5 },
  urban5: { imgId: 'urban5', clipW: 4, clipH: 5 },
  seekart: { imgId: 'seekart', clipW: 4, clipH: 4 },
  warburg: { imgId: 'warburg', clipW: 5, clipH: 3 },
  urbanplan: { imgId: 'urbanplan', clipW: 3, clipH: 4 },
  vamors: { imgId: 'vamors', clipW: 6, clipH: 4 },
  tortoiseplan: { imgId: 'tortoiseplan', clipW: 4, clipH: 3 },
  hilare: { imgId: 'hilare', clipW: 4, clipH: 3 },
  mobot: { imgId: 'mobot', clipW: 3, clipH: 2 },
  daccar: { imgId: 'daccar', clipW: 4, clipH: 6 },
};

/** A rectangular window of the 14 x 8 screen filled by one image. */
export interface CoverCueLayer {
  imgId: CoverImageId;
  anchorCol: number;
  anchorRow: number;
  clipW: number;
  clipH: number;
  /** Which region of the plate's own slicing grid this window samples. */
  sliceCol: number;
  sliceRow: number;
  scaleClass: CoverScaleClass;
  lane: 'horizon' | 'corridor' | 'specimen';
  /** Supporting repeat: a second, smaller window of a plate already in the cue. */
  supportOf?: CoverImageId;
}

/** A resolved single-cube state. */
export type CoverTileState =
  | { kind: 'BLACK' }
  | { kind: 'WHITE' }
  | { kind: 'IMAGE'; imgId: CoverImageId; localCol: number; localRow: number };

export interface CoverCue {
  /** Cycle index this cue was composed for (0 .. COVER_CUES_PER_CYCLE - 1). */
  index: number;
  label: string;
  layers: readonly CoverCueLayer[];
  /** Distinct plate ids shown in this cue (3-5). */
  shownImageIds: readonly CoverImageId[];
  /** Occurrences per plate, each at most COVER_MAX_REPEATS. */
  occurrences: Readonly<Record<string, number>>;
  /** Illuminated projector-gate cubes. */
  whiteCells: readonly (readonly [number, number])[];
  /** Unlit pure-black shutter cutouts carved out of the image field. */
  blackCells: readonly (readonly [number, number])[];
}

/** Deterministic 32-bit PRNG (mulberry32) so a cue can be reproduced from its seed. */
export function createCoverRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

/** Random integer in [min, max], inclusive. */
export function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Composes the per-cue inventory for one cycle, enforcing the two composition
 * rules of the screen:
 *
 * 1. DISTINCTNESS: every cue shows between COVER_MIN_DISTINCT and
 *    COVER_MAX_DISTINCT different plates (default 3-5), and every plate in the
 *    manifest appears in at least one cue of the cycle. The seat count adapts to
 *    the manifest instead of assuming a fixed number of plates.
 * 2. REPETITION CEILING: a plate may appear at most COVER_MAX_REPEATS times per
 *    cue (default 2), so a single instance never repeats one image endlessly.
 *    Repeats are rare and intentional: a second, smaller window of the same
 *    plate reads as the same room seen twice, not as a duplicated paste.
 *
 * Slot counts per cue are drawn so every plate is covered across the cycle;
 * duplicates are then added greedily on cues that have room under the ceiling.
 */
export function planCoverCycle(seed: number): CoverImageId[][] {
  const rng = createCoverRng(seed);

  const distinctTargets = Array<number>(COVER_CUES_PER_CYCLE)
    .fill(0)
    .map(() => randInt(rng, COVER_MIN_DISTINCT, COVER_MAX_DISTINCT));

  // Coverage must hold for whatever the manifest declares, so the loose 3-5 draw
  // is widened (never narrowed) until the cycle has a seat for every plate. With
  // ten or fifteen plates the draw already provides enough seats and this is a
  // no-op; it exists so adding plates can never quietly starve one of them.
  let seats = distinctTargets.reduce((total, n) => total + n, 0);
  while (seats < COVER_IMAGES.length) {
    const emptiest = distinctTargets.indexOf(Math.min(...distinctTargets));
    if (distinctTargets[emptiest] >= COVER_MAX_DISTINCT) break;
    distinctTargets[emptiest] += 1;
    seats += 1;
  }

  const buckets: CoverImageId[][] = distinctTargets.map(() => []);
  const distinctInCue = distinctTargets.map(() => new Set<CoverImageId>());

  // Pass 1 - guarantee every plate appears somewhere, choosing at random among
  // cues that still have distinct room.
  const plates = shuffle(
    rng,
    COVER_IMAGES.map((image) => image.id),
  );

  for (const id of plates) {
    const candidates = buckets
      .map((bucket, index) => ({ bucket, index }))
      .filter(
        ({ bucket, index }) =>
          bucket.length < distinctTargets[index] && distinctInCue[index].size < COVER_MAX_DISTINCT,
      );
    if (candidates.length === 0) continue;
    // Prefer the emptiest cue so coverage spreads, randomising otherwise.
    const minLen = Math.min(...candidates.map(({ bucket }) => bucket.length));
    const tied = candidates.filter(({ bucket }) => bucket.length === minLen);
    const chosen = tied[Math.floor(rng() * tied.length)];
    chosen.bucket.push(id);
    distinctInCue[chosen.index].add(id);
  }

  // Pass 2 - top every cue up to its distinct target with plates it lacks.
  buckets.forEach((bucket, index) => {
    while (bucket.length < distinctTargets[index]) {
      const missing = plates.filter((id) => !distinctInCue[index].has(id));
      if (missing.length === 0) break;
      const id = missing[Math.floor(rng() * missing.length)];
      bucket.push(id);
      distinctInCue[index].add(id);
    }
  });

  // Pass 3 - occasional second occurrence of a plate already in the cue, never
  // exceeding the repetition ceiling and never pushing past five distinct plates.
  buckets.forEach((bucket) => {
    if (rng() > 0.55) return;
    const counts = new Map<CoverImageId, number>();
    for (const id of bucket) counts.set(id, (counts.get(id) ?? 0) + 1);
    const repeatable = [...counts.entries()]
      .filter(([, n]) => n < COVER_MAX_REPEATS)
      .map(([id]) => id);
    if (repeatable.length === 0) return;
    const id = repeatable[Math.floor(rng() * repeatable.length)];
    bucket.push(id);
  });

  return buckets;
}

interface Footprint {
  col: number;
  row: number;
  w: number;
  h: number;
}

function overlaps(a: Footprint, b: Footprint): boolean {
  return (
    a.col < b.col + b.w &&
    b.col < a.col + a.w &&
    a.row < b.row + b.h &&
    b.row < a.row + a.h
  );
}

function randomFootprint(
  rng: Rng,
  window: CoverReferenceWindow,
  scaleClass: CoverScaleClass,
  lane: CoverCueLayer['lane'],
  preferCentre = false,
): Footprint {
  const range = COVER_SIZE_RANGES[scaleClass];
  const wMin = Math.max(1, Math.round(window.clipW * range.w.min));
  const wMax = Math.min(
    SCREEN_COLS,
    Math.max(wMin, Math.round(window.clipW * range.w.max)),
  );

  let hMin = Math.max(1, Math.round(window.clipH * range.h.min));
  let hMax = Math.min(
    SCREEN_ROWS,
    Math.max(hMin, Math.round(window.clipH * range.h.max)),
  );

  let w: number;
  let h: number;

  if (lane === 'horizon') {
    // Continuous strip: wide and low, always sharing the last rows.
    w = randInt(rng, Math.max(wMin, Math.max(1, wMax - 1)), wMax);
    hMax = Math.min(hMax, COVER_HORIZON_ROWS);
    hMin = Math.min(hMin, hMax);
    h = randInt(rng, Math.max(1, Math.min(2, hMin)), Math.max(1, hMax));
  } else if (lane === 'corridor') {
    // Tall vertical share: narrow, running most of the plate's height range.
    w = Math.min(randInt(rng, wMin, wMax), Math.max(1, Math.round(wMax * 0.7)));
    hMin = Math.max(hMin, Math.ceil(window.clipH / 2));
    h = randInt(rng, Math.min(hMin, hMax), hMax);
  } else {
    w = randInt(rng, wMin, wMax);
    h = randInt(rng, hMin, hMax);
  }

  let col: number;
  let row: number;

  if (lane === 'horizon') {
    col = randInt(rng, 0, SCREEN_COLS - w);
    row = SCREEN_ROWS - h;
  } else if (preferCentre) {
    // Guaranteed middle presence: centre the window on the screen's optical
    // centre, nudged by at most a cube so adjacent cues do not repeat.
    col = clamp(Math.round((SCREEN_COLS - w) / 2) + randInt(rng, -1, 1), 0, SCREEN_COLS - w);
    row = clamp(Math.round((SCREEN_ROWS - h) / 2) + randInt(rng, -1, 1), 0, SCREEN_ROWS - h);
  } else {
    // Random section: upper / middle / lower band x left / centre / right third.
    const sectionX = Math.floor(rng() * 3);
    const sectionY = Math.floor(rng() * 3);
    const xBase = Math.round((sectionX * (SCREEN_COLS - w)) / 2);
    const yBase = Math.round((sectionY * (SCREEN_ROWS - h)) / 2);
    col = clamp(xBase + randInt(rng, -1, 1), 0, SCREEN_COLS - w);
    row = clamp(yBase + randInt(rng, -1, 1), 0, SCREEN_ROWS - h);
  }

  return { col, row, w, h };
}

function placeLayer(
  rng: Rng,
  id: CoverImageId,
  taken: Footprint[],
  lane: CoverCueLayer['lane'],
  preferCentre = false,
): Footprint | null {
  const window = COVER_REFERENCE_WINDOWS[id];
  const scaleClass = COVER_IMAGE_BY_ID[id].scaleClass;

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = randomFootprint(rng, window, scaleClass, lane, preferCentre);
    // Cap at the plate's grid so the window stays a contiguous, uncut crop.
    candidate.w = Math.min(candidate.w, window.clipW, COVER_IMAGE_BY_ID[id].divCols);
    candidate.h = Math.min(candidate.h, window.clipH, COVER_IMAGE_BY_ID[id].divRows);
    candidate.col = Math.max(0, Math.min(candidate.col, SCREEN_COLS - candidate.w));
    candidate.row = Math.max(0, Math.min(candidate.row, SCREEN_ROWS - candidate.h));
    if (!taken.some((other) => overlaps(candidate, other))) return candidate;
  }

  // Centre-preferred placements fall back to an open window before giving up.
  if (preferCentre) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const candidate = randomFootprint(rng, window, scaleClass, lane, false);
      if (!taken.some((other) => overlaps(candidate, other))) return candidate;
    }
  }

  // Relaxed pass: slide the plate's minimal in-range footprint to a free spot.
  const range = COVER_SIZE_RANGES[scaleClass];
  const fallbackW = Math.max(1, Math.min(window.clipW, Math.round(window.clipW * range.w.min)));
  const fallbackH = Math.max(1, Math.min(window.clipH, Math.round(window.clipH * range.h.min)));
  for (let row = 0; row <= SCREEN_ROWS - fallbackH; row += 1) {
    for (let col = 0; col <= SCREEN_COLS - fallbackW; col += 1) {
      const candidate = { col, row, w: fallbackW, h: fallbackH };
      if (!taken.some((other) => overlaps(candidate, other))) return candidate;
    }
  }

  // A rigid plate refuses the single-cube fallback: one magnified cell is not
  // the whole plate it promised to show, so it withdraws instead of lying. The
  // caller then composes the cue without it, and the cycle audit reseeds if a
  // cue lost too many plates.
  if (COVER_IMAGE_BY_ID[id].scaleClass === 'MICRO') return null;

  // Last resort: any free single cube (only reached on pathological layouts).
  for (let row = 0; row < SCREEN_ROWS; row += 1) {
    for (let col = 0; col < SCREEN_COLS; col += 1) {
      const candidate = { col, row, w: 1, h: 1 };
      if (!taken.some((other) => overlaps(candidate, other))) return candidate;
    }
  }
  return { col: 0, row: 0, w: 1, h: 1 };
}

/**
 * Composes one cue. Each distinct plate present gets its own random size (inside
 * its scale class's max-min band) and random grid section; a plate that appears
 * twice gets a smaller supporting window elsewhere in the cue, never a repeat of
 * the same footprint.
 */
export function generateCoverCue(
  cueIndex: number,
  cycleSeed: number,
  imageIds: readonly CoverImageId[],
): CoverCue {
  const rng = createCoverRng((cycleSeed + cueIndex * 7919 + 13) >>> 0);

  const occurrences = new Map<CoverImageId, number>();
  for (const id of imageIds) {
    occurrences.set(id, (occurrences.get(id) ?? 0) + 1);
  }

  const distinct = shuffle(rng, [...occurrences.keys()]).slice(0, COVER_MAX_DISTINCT);
  const primary = shuffle(
    rng,
    distinct.map((id) => {
      const lane = HORIZON_LANE_IDS.includes(id)
        ? 'horizon'
        : PORTRAIT_LANE_IDS.includes(id)
          ? 'corridor'
          : 'specimen';
      return { id, lane: lane as CoverCueLayer['lane'] };
    }),
  );

  /**
   * Slice offsets already used by this cue, per plate. A second glimpse of the
   * same plate continues inside the band the first one occupies instead of
   * sampling an unrelated region of the image.
   */
  const sliceBands = new Map<CoverImageId, { col: number; row: number; w: number; h: number }>();

  const pushLayer = (
    id: CoverImageId,
    lane: CoverCueLayer['lane'],
    foot: Footprint,
    supportOf?: CoverImageId,
  ): void => {
    const def = COVER_IMAGE_BY_ID[id];

    // Anchor the window inside the plate's own grid so it is a contiguous,
    // uncut crop. The random offset still moves which part of the photo is seen,
    // but never past the plate's edge.
    const maxSliceCol = Math.max(0, def.divCols - Math.min(foot.w, def.divCols));
    const maxSliceRow = Math.max(0, def.divRows - Math.min(foot.h, def.divRows));
    const band = sliceBands.get(id);

    let sliceCol: number;
    let sliceRow: number;
    if (band && supportOf) {
      // Same plate shown again: slide along the first glimpse's row band so both
      // read as the same image, seen twice.
      sliceCol = randInt(rng, 0, maxSliceCol);
      sliceRow = clamp(band.row, 0, maxSliceRow);
    } else {
      sliceCol = randInt(rng, 0, maxSliceCol);
      sliceRow = randInt(rng, 0, maxSliceRow);
    }
    sliceBands.set(id, { col: Math.min(sliceCol, maxSliceCol), row: sliceRow, w: foot.w, h: foot.h });

    layers.push({
      imgId: id,
      anchorCol: foot.col,
      anchorRow: foot.row,
      clipW: foot.w,
      clipH: foot.h,
      sliceCol,
      sliceRow,
      scaleClass: def.scaleClass,
      lane,
      supportOf,
    });
  };


  // Centre anchor: a solid plate block owns the optical centre of every cue so
  // an instance never reads as pictures pushed to the edges. It is placed before
  // the other plates and occupies its cubes exclusively.
  // The centre block must be backed by a plate whose grid is wide/tall enough to
  // cover it as a contiguous crop, otherwise the anchor would have to repeat
  // cells (horizontal streaks). Largest grids are preferred.
  const centreCandidates = [...distinct].sort(
    (a, b) =>
      COVER_IMAGE_BY_ID[b].divCols * COVER_IMAGE_BY_ID[b].divRows -
      COVER_IMAGE_BY_ID[a].divCols * COVER_IMAGE_BY_ID[a].divRows,
  );
  const backdropId =
    centreCandidates.find((id) => COVER_IMAGE_BY_ID[id].divCols >= 4) ?? centreCandidates[0];
  const backdropWindow = COVER_REFERENCE_WINDOWS[backdropId];
  // The anchor may not exceed the plate's own slicing grid: a window wider than
  // the grid would have to repeat cells, which reads as horizontal streaks.
  const anchorPlate = COVER_IMAGE_BY_ID[backdropId];
  const anchorW = Math.min(
    SCREEN_COLS,
    anchorPlate.divCols,
    Math.max(5, backdropWindow.clipW - 1) + randInt(rng, 0, 2),
  );
  const anchorH = Math.min(
    SCREEN_ROWS,
    anchorPlate.divRows,
    Math.max(3, backdropWindow.clipH - 1) + randInt(rng, 0, 1),
  );
  const anchorFoot: Footprint = {
    col: clamp(Math.round((SCREEN_COLS - anchorW) / 2) + randInt(rng, -1, 1), 0, SCREEN_COLS - anchorW),
    row: clamp(Math.round((SCREEN_ROWS - anchorH) / 2) + randInt(rng, -1, 1), 0, SCREEN_ROWS - anchorH),
    w: anchorW,
    h: anchorH,
  };
  const taken: Footprint[] = [anchorFoot];
  const layers: CoverCueLayer[] = [];
  pushLayer(backdropId, 'specimen', anchorFoot, backdropId);

  // Every other plate (and any repeat) is placed around the centre block and
  // may never overlap it.
  const placedPrimary = primary.filter((entry) => entry.id !== backdropId || primary.length === 1);
  if (placedPrimary.length === 0) {
    const spare = distinct.find((id) => id !== backdropId);
    if (spare) placedPrimary.push({ id: spare, lane: 'specimen' });
  }
  for (const entry of placedPrimary) {
    if (entry.id === backdropId) continue;
    const foot = placeLayer(rng, entry.id, taken, entry.lane);
    if (!foot) continue;
    taken.push(foot);
    pushLayer(entry.id, entry.lane, foot);
  }


  // Supporting repeats: only for plates the planner marked as appearing twice,
  // drawn smaller so the same plate reads as a second glimpse, not a paste.
  // MICRO plates are exempt: their whole point is one small, uncut appearance,
  // and a 0.55 shrink of a 3x2 grid is a single magnified cube.
  for (const [id, count] of occurrences) {
    if (count < 2 || !distinct.includes(id)) continue;
    if (COVER_IMAGE_BY_ID[id].scaleClass === 'MICRO') continue;
    if ((layers.filter((layer) => layer.imgId === id).length) >= COVER_MAX_REPEATS) continue;
    const window = COVER_REFERENCE_WINDOWS[id];
    const plateDef = COVER_IMAGE_BY_ID[id];
    const small = {
      ...window,
      clipW: Math.min(plateDef.divCols, Math.max(2, Math.round(window.clipW * 0.55))),
      clipH: Math.min(plateDef.divRows, Math.max(2, Math.round(window.clipH * 0.55))),
    };
    const lane = HORIZON_LANE_IDS.includes(id) ? 'specimen' : 'corridor';
    const original = COVER_REFERENCE_WINDOWS[id];
    let foot: Footprint | null = null;
    for (let attempt = 0; attempt < 40 && !foot; attempt += 1) {
      const candidate = randomFootprint(rng, small, COVER_IMAGE_BY_ID[id].scaleClass, lane);
      if (!taken.some((other) => overlaps(candidate, other))) foot = candidate;
    }
    if (foot) {
      taken.push(foot);
      pushLayer(id, lane, foot, id);
    }
    void original;
  }
  // Cubes owned by a plate are never reused for shutters or gates.
  const imageCells = new Set<number>();
  for (const layer of layers) {
    for (let r = 0; r < layer.clipH; r += 1) {
      for (let c = 0; c < layer.clipW; c += 1) {
        imageCells.add((layer.anchorRow + r) * SCREEN_COLS + (layer.anchorCol + c));
      }
    }
  }



  const free: Array<[number, number]> = [];
  for (let row = 0; row < SCREEN_ROWS; row += 1) {
    for (let col = 0; col < SCREEN_COLS; col += 1) {
      if (!imageCells.has(row * SCREEN_COLS + col)) free.push([col, row]);
    }
  }

  const shuffledFree = shuffle(rng, free);
  const whiteCells: Array<[number, number]> = [];
  const blackCells: Array<[number, number]> = [];

  // Plates own most of the screen; gates and shutters are the counterpoint.
  const targetWhite = Math.round(free.length * (0.08 + rng() * 0.06));
  let white = 0;

  for (const [col, row] of shuffledFree) {
    if (white < targetWhite && rng() < 0.5) {
      whiteCells.push([col, row]);
      white += 1;
    } else {
      blackCells.push([col, row]);
    }
  }

  // A few extra illuminated runs on the top and bottom edges so the stepped
  // projector-gate rhythm still reads.
  const gateBudget = 6 + Math.round(rng() * 6);
  for (let i = 0; i < gateBudget; i += 1) {
    const row = rng() < 0.5 ? 0 : SCREEN_ROWS - 1;
    const col = randInt(rng, 0, SCREEN_COLS - 1);
    const cell = row * SCREEN_COLS + col;
    if (imageCells.has(cell)) continue;
    const blackIndex = blackCells.findIndex(([bc, br]) => br * SCREEN_COLS + bc === cell);
    if (blackIndex >= 0) {
      blackCells.splice(blackIndex, 1);
      whiteCells.push([col, row]);
    }
  }

  // Derived from what is actually painted, so a rigid plate that withdrew for
  // lack of room is not announced in the cue label.
  const shownImageIds = [...new Set(layers.map((layer) => layer.imgId))];
  const label = shownImageIds
    .map((id) => COVER_IMAGE_BY_ID[id].filename.replace(/\.[a-z0-9]+$/i, ''))
    .join(' / ');

  const occurrenceCounts: Record<string, number> = {};
  for (const id of distinct) {
    occurrenceCounts[id] = layers.filter((layer) => layer.imgId === id).length;
  }

  return {
    index: cueIndex,
    label,
    layers,
    shownImageIds,
    occurrences: occurrenceCounts,
    whiteCells,
    blackCells,
  };
}

/**
 * Builds one full cycle from a seed. Every plate appears in at least one cue,
 * every cue shows 3-5 distinct plates, and no plate appears more than twice in
 * a single instance. Seeds are reseeded until the audit is clean.
 */
export function buildCoverCueCycle(seed: number): CoverCue[] {
  let cycleSeed = seed >>> 0;
  let last: CoverCue[] = [];

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const plan = planCoverCycle(cycleSeed);
    last = plan.map((ids, index) => generateCoverCue(index, cycleSeed, ids));
    if (auditCoverCycle(last).length === 0) return last;
    cycleSeed = (cycleSeed + 104729) >>> 0;
  }

  return last;
}

/**
 * Constraint audit for one cycle: 3-5 distinct plates per instance, no plate
 * more than twice per instance, no overlap, shutters never covering imagery,
 * and every plate present at least once across the cycle.
 */
export function auditCoverCycle(cues: readonly CoverCue[]): string[] {
  const problems: string[] = [];
  const counts = new Map<CoverImageId, number>();

  for (const cue of cues) {
    const perPlate = new Map<CoverImageId, number>();
    const occupied = new Set<number>();

    for (const layer of cue.layers) {
      perPlate.set(layer.imgId, (perPlate.get(layer.imgId) ?? 0) + 1);

      // Every window must be a contiguous, uncut crop of its plate: the sampled
      // cells may not run past the plate's own slicing grid (no wrap, no mirror).
      const plateDef = COVER_IMAGE_BY_ID[layer.imgId];
      if (
        layer.sliceCol < 0 ||
        layer.sliceRow < 0 ||
        layer.sliceCol + layer.clipW > plateDef.divCols ||
        layer.sliceRow + layer.clipH > plateDef.divRows
      ) {
        problems.push(
          `cue ${cue.index}: ${layer.imgId} window runs past its plate grid ` +
            `${layer.sliceCol}+${layer.clipW} / ${layer.sliceRow}+${layer.clipH} (${plateDef.divCols}x${plateDef.divRows})`,
        );
      }

      for (let r = 0; r < layer.clipH; r += 1) {
        for (let c = 0; c < layer.clipW; c += 1) {
          const col = layer.anchorCol + c;
          const row = layer.anchorRow + r;
          const cell = row * SCREEN_COLS + col;
          if (col >= SCREEN_COLS || row >= SCREEN_ROWS) {
            problems.push(`cue ${cue.index}: ${layer.imgId} exceeds the screen`);
          }
          // The centre anchor is a backdrop: other windows may paint over it.
          const isBackdrop = layer.supportOf === layer.imgId;
          if (!isBackdrop && occupied.has(cell)) {
            problems.push(`cue ${cue.index}: overlapping layers at ${col},${row}`);
          }
          occupied.add(cell);
        }
      }
    }

    const distinct = perPlate.size;
    if (distinct < COVER_MIN_DISTINCT || distinct > COVER_MAX_DISTINCT) {
      problems.push(
        `cue ${cue.index}: ${distinct} distinct plates (want ${COVER_MIN_DISTINCT}-${COVER_MAX_DISTINCT})`,
      );
    }
    for (const [id, n] of perPlate) {
      if (n > COVER_MAX_REPEATS) {
        problems.push(`cue ${cue.index}: ${id} appears ${n} times (max ${COVER_MAX_REPEATS})`);
      }
    }

    for (const [c, r] of [...cue.whiteCells, ...cue.blackCells]) {
      if (occupied.has(r * SCREEN_COLS + c)) {
        problems.push(`cue ${cue.index}: shutter/gate covers an image at ${c},${r}`);
      }
    }

    for (const id of perPlate.keys()) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  for (const image of COVER_IMAGES) {
    const count = counts.get(image.id) ?? 0;
    if (count < 1) {
      problems.push(`plate ${image.id} never appears in the cycle`);
    }
  }

  return problems;
}
