/**
 * Band 00 · Cover — native Diapolyekran 14 × 8 projection screen.
 *
 * This island reproduces the approved `the_third_map_diapolyekran_cover_preview`
 * prototype as a native React + canvas component: 112 physical slide-cubes,
 * two 3D faces each, aspect-preserving non-uniform image slicing, stepped pure
 * black shutters, illuminated white projector gates, staggered vertical image
 * corridors and a continuous lower horizon band.
 *
 * Hard rules enforced here:
 * - Zero image filters: every attached plate is drawn raw from its bitmap.
 * - No placeholder canvases: every plate in the cover manifest hydrates the
 *   screen; the count comes from COVER_IMAGES, never from a literal.
 * - No chrome on the frame: readout sits below the frame, outside the 14:8 box.
 * - Animation pauses whenever Band 00 leaves the viewport.
 * - Print always emits Cue 0 as a static frame.
 */

import React, { useEffect, useRef } from 'react';
import {
  COVER_CUES_PER_CYCLE,
  COVER_IMAGES,
  COVER_IMAGE_BY_ID,
  COVER_REFERENCE_WINDOWS,
  SCREEN_COLS,
  SCREEN_CUBE_COUNT,
  SCREEN_ROWS,
  buildCoverCueCycle,
  coverImageSrc,
  createCoverRng,
  randInt,
  type CoverCue,
  type CoverImageDef,
  type CoverImageId,
  type CoverTileState,
} from '../data/coverScreen';

const FLIP_MS = 360;
const CUBE_BUSY_MS = 400;
const CUE_INTERVAL_MS = 8500;
const MICRO_INTERVAL_MS = 2100;
const MAX_DPR = 2;
/** Hot cubes re-deal a new window/slice every N micro-flip ticks. */
const REVEAL_EVERY_MICROS = 3;

type FlipAxis = 'x' | 'y';

interface CubeRuntime {
  c: number;
  r: number;
  el: HTMLDivElement;
  inner: HTMLDivElement;
  faceBack: HTMLDivElement;
  canvasFront: HTMLCanvasElement;
  canvasBack: HTMLCanvasElement;
  showingBack: boolean;
  state: CoverTileState;
  busy: boolean;
}

interface Palette {
  cutout: string;
  ink: string;
  inkMuted: string;
}

interface DiapolyekranDebugApi {
  getCueIndex: () => number;
  getCueLabel: () => string;
  isPaused: () => boolean;
  isInView: () => boolean;
  getFrameCount: () => number;
  getLoadedImageCount: () => number;
  getCubeCount: () => number;
  applyCue: (index: number, instant?: boolean) => void;
  setPaused: (paused: boolean) => void;
  canvasSignature: () => number;
}

declare global {
  interface Window {
    __diapolyekran?: DiapolyekranDebugApi;
  }
}

function readPalette(el: HTMLElement): Palette {
  const computed = getComputedStyle(el);
  const read = (name: string, fallback: string): string => {
    const value = computed.getPropertyValue(name).trim();
    return value || fallback;
  };
  return {
    cutout: read('--cutout-bg', 'black'),
    ink: read('--ink', 'white'),
    inkMuted: read('--ink-muted', 'gray'),
  };
}

function resolveCueGrid(cue: CoverCue): CoverTileState[] {
  const grid: CoverTileState[] = Array.from(
    { length: SCREEN_CUBE_COUNT },
    (): CoverTileState => ({ kind: 'BLACK' }),
  );

  // Paint order, last painted wins this cube:
  //   0 the centre anchor (supportOf === its own plate) is the backdrop,
  //   1 supporting glimpses of a plate,
  //   2 primary windows paint on top so they always read clearly.
  // The anchor must come first; otherwise overlapping primaries erase its cubes.
  const paintOrder = [...cue.layers].sort((a, b) => {
    const rank = (layer: (typeof cue.layers)[number]): number => {
      if (layer.supportOf === layer.imgId) return 0;
      if (layer.supportOf) return 1;
      return 2;
    };
    const aBack = rank(a);
    const bBack = rank(b);
    return aBack - bBack;
  });

  for (const layer of paintOrder) {
    const def = COVER_IMAGE_BY_ID[layer.imgId];
    if (!def) continue;

    for (let lr = 0; lr < layer.clipH; lr++) {
      for (let lc = 0; lc < layer.clipW; lc++) {
        const wc = layer.anchorCol + lc;
        const wr = layer.anchorRow + lr;
        if (wc < 0 || wc >= SCREEN_COLS || wr < 0 || wr >= SCREEN_ROWS) continue;

        // The plate's own slice grid is sampled around the layer's chosen
        // region, so each plate shows a different part of itself per cue.
        grid[wr * SCREEN_COLS + wc] = {
          kind: 'IMAGE',
          imgId: def.id,
          localCol: (layer.sliceCol + lc) % def.divCols,
          localRow: (layer.sliceRow + lr) % def.divRows,
        };
      }
    }
  }

  for (const [c, r] of cue.whiteCells) {
    if (c >= 0 && c < SCREEN_COLS && r >= 0 && r < SCREEN_ROWS) {
      grid[r * SCREEN_COLS + c] = { kind: 'WHITE' };
    }
  }

  for (const [c, r] of cue.blackCells) {
    if (c >= 0 && c < SCREEN_COLS && r >= 0 && r < SCREEN_ROWS) {
      grid[r * SCREEN_COLS + c] = { kind: 'BLACK' };
    }
  }

  return grid;
}

function statesEqual(a: CoverTileState, b: CoverTileState): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind !== 'IMAGE' || b.kind !== 'IMAGE') return true;
  return a.imgId === b.imgId && a.localCol === b.localCol && a.localRow === b.localRow;
}

export default function DiapolyekranScreen(): React.ReactElement {
  const screenRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const screenEl = screenRef.current;
    if (!screenEl) return;

    screenEl.replaceChildren();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers = new Set<number>();
    const bitmaps = new Map<CoverImageId, HTMLImageElement>();
    const cubes: CubeRuntime[] = [];
    const owners = new Array<CoverImageId | null>(SCREEN_CUBE_COUNT).fill(null);

    /** One randomized cycle: every plate appears exactly once across its cues. */
    const cycleSeed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    const cycle: CoverCue[] = buildCoverCueCycle(cycleSeed);
    const rng = createCoverRng(cycleSeed ^ 0x5bd1e995);
    const usedWindows = new Map<CoverImageId, Set<string>>();
    let cueRevision = 0;
    let palette = readPalette(screenEl);
    let cueIndex = 0;
    let paused = false;
    let inView = false;
    let documentHidden = document.hidden;
    let frameCount = 0;
    let loadedImageCount = 0;
    let cueTimer: number | null = null;
    let microTimer: number | null = null;
    let intervalsRunning = false;
    let printing = false;
    let printSnapshot: number | null = null;

    const later = (fn: () => void, delay: number): void => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, delay);
      timers.add(id);
    };

    const activeCanvas = (cube: CubeRuntime): HTMLCanvasElement =>
      cube.showingBack ? cube.canvasBack : cube.canvasFront;

    /* ------------------------------------------------------------------ */
    /* Rendering: raw, undistorted, non-uniform cover-crop slices          */
    /* ------------------------------------------------------------------ */

    const drawTile = (canvas: HTMLCanvasElement, state: CoverTileState): void => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(40, Math.round((rect.width || 64) * dpr));
      const ch = Math.max(40, Math.round((rect.height || 64) * dpr));

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);

      if (state.kind === 'BLACK') {
        ctx.fillStyle = palette.cutout;
        ctx.fillRect(0, 0, cw, ch);
        return;
      }

      if (state.kind === 'WHITE') {
        // Illuminated projector gate: a single glass-cube light falloff, not page decoration.
        const grad = ctx.createRadialGradient(
          cw * 0.5,
          ch * 0.48,
          Math.max(1, cw * 0.08),
          cw * 0.5,
          ch * 0.5,
          Math.max(2, cw * 0.78),
        );
        grad.addColorStop(0, palette.ink);
        grad.addColorStop(0.76, palette.ink);
        grad.addColorStop(1, palette.inkMuted);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, ch);
        return;
      }

      const def = COVER_IMAGE_BY_ID[state.imgId];
      const src = bitmaps.get(state.imgId);
      if (!def || !src || !src.naturalWidth || !src.naturalHeight) {
        ctx.fillStyle = palette.cutout;
        ctx.fillRect(0, 0, cw, ch);
        return;
      }

      const natW = src.naturalWidth;
      const natH = src.naturalHeight;
      const divCols = Math.max(1, def.divCols);
      const divRows = Math.max(1, def.divRows);

      // Aspect-preserving cover crop across the whole divCols × divRows footprint.
      const imgAspect = natW / natH;
      const blockAspect = divCols / divRows;
      let cropW: number;
      let cropH: number;
      let cropX0: number;
      let cropY0: number;

      if (imgAspect > blockAspect) {
        cropH = natH;
        cropW = natH * blockAspect;
        cropX0 = (natW - cropW) * 0.5;
        cropY0 = 0;
      } else {
        cropW = natW;
        cropH = natW / blockAspect;
        cropX0 = 0;
        cropY0 = (natH - cropH) * 0.5;
      }

      // Clamp rather than wrap: a cube may only sample a real cell of the plate.
      // Wrapping made a window's edge jump from the right edge of an image back to
      // its left edge, which read as a cut + mirrored seam between clusters.
      const lc = Math.min(divCols - 1, Math.max(0, state.localCol));
      const lr = Math.min(divRows - 1, Math.max(0, state.localRow));

      const sx = cropX0 + (lc / divCols) * cropW;
      const sy = cropY0 + (lr / divRows) * cropH;
      const sw = cropW / divCols;
      const sh = cropH / divRows;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, sx, sy, sw, sh, 0, 0, cw, ch);
    };

    const redrawAll = (): void => {
      palette = readPalette(screenEl);
      for (const cube of cubes) {
        drawTile(activeCanvas(cube), cube.state);
      }
    };

    /* ------------------------------------------------------------------ */
    /* Flip mechanics                                                      */
    /* ------------------------------------------------------------------ */

    const flipCube = (
      cube: CubeRuntime,
      nextState: CoverTileState,
      instant: boolean,
      axis: FlipAxis,
    ): void => {
      if (instant) {
        cube.state = nextState;
        drawTile(activeCanvas(cube), nextState);
        return;
      }

      cube.busy = true;
      const useBack = !cube.showingBack;
      const hiddenCanvas = useBack ? cube.canvasBack : cube.canvasFront;

      cube.faceBack.classList.toggle('back-y', axis === 'y');
      cube.faceBack.classList.toggle('back-x', axis === 'x');

      drawTile(hiddenCanvas, nextState);

      cube.showingBack = useBack;
      cube.state = nextState;
      cube.inner.classList.remove('flipped-y', 'flipped-x');
      if (useBack) {
        cube.inner.classList.add(axis === 'x' ? 'flipped-x' : 'flipped-y');
      }

      later(() => {
        cube.busy = false;
      }, CUBE_BUSY_MS);
    };

    /** No visible chrome: cue and pause state stay in data attributes only. */
    const updateReadout = (): void => {
      screenEl.dataset.cue = String(cueIndex);
      screenEl.dataset.paused = String(paused);
    };

    const applyCue = (nextIndex: number, instant = false): void => {
      cueIndex = ((nextIndex % cycle.length) + cycle.length) % cycle.length;
      frameCount += 1;
      cueRevision += 1;
      updateReadout();
      owners.fill(null);

      const targetGrid = resolveCueGrid(cycle[cueIndex]);
      for (let i = 0; i < SCREEN_CUBE_COUNT; i += 1) {
        const tile = targetGrid[i];
        owners[i] = tile.kind === 'IMAGE' ? tile.imgId : null;
      }

      const useInstant = instant || reducedMotion;

      for (const cube of cubes) {
        const nextState = targetGrid[cube.r * SCREEN_COLS + cube.c];
        if (nextState === undefined) continue;
        if (!useInstant && statesEqual(cube.state, nextState)) continue;

        const delay = useInstant
          ? 0
          : cube.c * 42 + cube.r * 22 + rng() * 190;
        const axis: FlipAxis = (cube.c + cube.r) % 3 === 0 ? 'x' : 'y';
        const run = (): void => flipCube(cube, nextState, useInstant, axis);

        if (delay > 0) later(run, delay);
        else run();
      }
    };

    /**
     * Micro-flips only ever reveal windows of the plate that currently owns a
     * cube, so a single instance never shows an image twice.
     */
    const randomTileStateFor = (
      id: CoverImageId,
      allowRepeat: boolean,
    ): CoverTileState | null => {
      const def = COVER_IMAGE_BY_ID[id];
      const window = COVER_REFERENCE_WINDOWS[id];
      const used = usedWindows.get(id) ?? new Set<string>();
      usedWindows.set(id, used);

      const maxW = Math.max(1, Math.min(window.clipW, SCREEN_COLS));
      const maxH = Math.max(1, Math.min(window.clipH, SCREEN_ROWS));
      const roll = rng();
      const targetW = Math.max(1, Math.round(maxW * (0.4 + roll * 0.6)));
      const targetH = Math.max(1, Math.round(maxH * (0.4 + rng() * 0.6)));

      for (let attempt = 0; attempt < 14; attempt += 1) {
        const third = attempt % 3;
        const key = `${targetW}x${targetH}@${Math.floor(rng() * 9)}`;
        const step = Math.max(1, Math.min(def.divCols, def.divRows) >> 1);
        const localCol = randInt(rng, 0, Math.max(0, Math.min(targetW, def.divCols) - 1));
        const localRow = randInt(rng, 0, Math.max(0, Math.min(targetH, def.divRows) - 1));
        const cell = localRow * 64 + localCol + third * step;
        const unique = `${cell}:${targetW}x${targetH}:${cueRevision}`;
        if (!allowRepeat && used.has(unique)) continue;
        used.add(unique);
        return { kind: 'IMAGE', imgId: id, localCol, localRow };
      }

      return {
        kind: 'IMAGE',
        imgId: id,
        localCol: randInt(rng, 0, def.divCols - 1),
        localRow: randInt(rng, 0, def.divRows - 1),
      };
    };

    let microTicks = 0;

    const runMicroFlips = (): void => {
      if (!cubes.length) return;
      microTicks += 1;
      const allowRepeat = microTicks % REVEAL_EVERY_MICROS === 0;
      if (allowRepeat) usedWindows.clear();

      const count = rng() > 0.62 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const cube = cubes[Math.floor(rng() * cubes.length)];
        if (!cube || cube.busy) continue;
        const owner = owners[cube.r * SCREEN_COLS + cube.c];
        const roll = rng();
        const nextState =
          owner && roll > 0.22
            ? randomTileStateFor(owner, allowRepeat)
            : roll < 0.5
              ? ({ kind: 'WHITE' } as const)
              : ({ kind: 'BLACK' } as const);
        if (!nextState) continue;
        const axis: FlipAxis = rng() > 0.5 ? 'y' : 'x';
        const delay = k * 140;
        if (delay > 0) later(() => flipCube(cube, nextState, false, axis), delay);
        else flipCube(cube, nextState, false, axis);
      }
      frameCount += 1;
    };

    /* ------------------------------------------------------------------ */
    /* Lifecycle: intervals are only live while Band 00 is visible         */
    /* ------------------------------------------------------------------ */

    const stopIntervals = (): void => {
      if (cueTimer !== null) {
        window.clearInterval(cueTimer);
        cueTimer = null;
      }
      if (microTimer !== null) {
        window.clearInterval(microTimer);
        microTimer = null;
      }
      intervalsRunning = false;
    };

    const startIntervals = (): void => {
      if (intervalsRunning) return;
      cueTimer = window.setInterval(() => applyCue(cueIndex + 1, false), CUE_INTERVAL_MS);
      if (!reducedMotion) {
        microTimer = window.setInterval(runMicroFlips, MICRO_INTERVAL_MS);
      }
      intervalsRunning = true;
    };

    const syncIntervals = (): void => {
      const shouldRun = inView && !paused && !documentHidden && !printing;
      if (shouldRun && !intervalsRunning) startIntervals();
      else if (!shouldRun && intervalsRunning) stopIntervals();
    };

    const setPaused = (next: boolean): void => {
      paused = next;
      updateReadout();
      syncIntervals();
    };

    /* ------------------------------------------------------------------ */
    /* DOM construction: 112 cubes × 2 faces                               */
    /* ------------------------------------------------------------------ */

    const buildScreen = (): void => {
      const fragment = document.createDocumentFragment();

      for (let r = 0; r < SCREEN_ROWS; r++) {
        for (let c = 0; c < SCREEN_COLS; c++) {
          const el = document.createElement('div');
          el.className = 'cube';
          el.dataset.cubeIndex = String(cubes.length);
          el.setAttribute('aria-hidden', 'true');

          const inner = document.createElement('div');
          inner.className = 'cube-inner';

          const faceFront = document.createElement('div');
          faceFront.className = 'cube-face';
          const canvasFront = document.createElement('canvas');
          faceFront.appendChild(canvasFront);

          const faceBack = document.createElement('div');
          faceBack.className = 'cube-face back-y';
          const canvasBack = document.createElement('canvas');
          faceBack.appendChild(canvasBack);

          inner.appendChild(faceFront);
          inner.appendChild(faceBack);
          el.appendChild(inner);
          fragment.appendChild(el);

          cubes.push({
            c,
            r,
            el,
            inner,
            faceBack,
            canvasFront,
            canvasBack,
            showingBack: false,
            state: { kind: 'BLACK' },
            busy: false,
          });
        }
      }

      screenEl.appendChild(fragment);
    };

    /* ------------------------------------------------------------------ */
    /* Bitmap hydration: real plates only, raw pixels, no filters          */
    /* ------------------------------------------------------------------ */

    const registerBitmap = (def: CoverImageDef, img: HTMLImageElement): void => {
      if (bitmaps.has(def.id)) return;
      if (!img.naturalWidth || !img.naturalHeight) return;
      bitmaps.set(def.id, img);
      loadedImageCount += 1;
      redrawAll();
    };

    const loadBitmap = (def: CoverImageDef): void => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => registerBitmap(def, img);
      img.onerror = () => {
        // A failed plate stays as pure black shutter; it is never faked.
      };
      img.src = coverImageSrc(def.filename);
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => registerBitmap(def, img))
          .catch(() => {
            if (img.complete) registerBitmap(def, img);
          });
      }
    };

    /* ------------------------------------------------------------------ */
    /* Interaction + observers                                             */
    /* ------------------------------------------------------------------ */

    const handleCubeClick = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      const cubeEl = target?.closest<HTMLElement>('[data-cube-index]');
      if (!cubeEl) return;
      const cube = cubes[Number(cubeEl.dataset.cubeIndex)];
      if (!cube || cube.busy) return;
      const owner = owners[cube.r * SCREEN_COLS + cube.c];
      const nextState = owner
        ? randomTileStateFor(owner, false)
        : rng() < 0.5
          ? ({ kind: 'WHITE' } as const)
          : ({ kind: 'BLACK' } as const);
      if (!nextState) return;
      flipCube(cube, nextState, false, 'y');
    };

    const handleKeydown = (event: KeyboardEvent): void => {
      if (!inView) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
          return;
        }
      }

      if (event.code === 'Space') {
        event.preventDefault();
        setPaused(!paused);
      } else if (event.code === 'ArrowRight') {
        event.preventDefault();
        applyCue(cueIndex + 1, false);
      }
    };

    const handleVisibility = (): void => {
      documentHidden = document.hidden;
      syncIntervals();
    };

    /** Fires for real printing and for print-media emulation; idempotent. */
    const enterPrint = (): void => {
      if (printSnapshot !== null) return;
      printSnapshot = cueIndex;
      printing = true;
      applyCue(0, true);
      syncIntervals();
    };

    const leavePrint = (): void => {
      if (printSnapshot === null) return;
      const restore = printSnapshot;
      printSnapshot = null;
      printing = false;
      applyCue(restore, true);
      syncIntervals();
    };

    const handleBeforePrint = (): void => enterPrint();
    const handleAfterPrint = (): void => leavePrint();
    const printMediaQuery = window.matchMedia('print');
    const handlePrintMediaChange = (event: MediaQueryListEvent): void => {
      if (event.matches) enterPrint();
      else leavePrint();
    };

    buildScreen();
    applyCue(0, true);
    for (const def of COVER_IMAGES) loadBitmap(def);

    const bandEl =
      screenEl.closest<HTMLElement>('[data-band="00"]') ?? screenEl;

    const viewObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target !== bandEl) continue;
          inView = entry.isIntersecting;
          screenEl.dataset.inView = String(inView);
          syncIntervals();
        }
      },
      { threshold: 0.01 },
    );
    viewObserver.observe(bandEl);

    let resizeFrame = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(() => {
        resizeFrame = 0;
        redrawAll();
      });
    });
    resizeObserver.observe(screenEl);

    screenEl.addEventListener('click', handleCubeClick);
    window.addEventListener('keydown', handleKeydown);
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    printMediaQuery.addEventListener('change', handlePrintMediaChange);
    document.addEventListener('visibilitychange', handleVisibility);

    const canvasSignature = (): number => {
      let signature = 0;
      for (let i = 0; i < cubes.length; i += 7) {
        const canvas = activeCanvas(cubes[i]);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        try {
          const data = ctx.getImageData(0, 0, Math.max(1, canvas.width), Math.max(1, canvas.height)).data;
          for (let p = 0; p < data.length; p += 997) {
            signature = (signature * 31 + data[p]) >>> 0;
          }
        } catch {
          // Tainted canvas cannot occur for same-origin plates; keep the probe safe.
        }
      }
      return signature;
    };

    window.__diapolyekran = {
      getCueIndex: () => cueIndex,
      getCueLabel: () => cycle[cueIndex].label,
      isPaused: () => paused,
      isInView: () => inView,
      getFrameCount: () => frameCount,
      getLoadedImageCount: () => loadedImageCount,
      getCubeCount: () => cubes.length,
      applyCue: (index, instant = true) => applyCue(index, instant),
      setPaused,
      canvasSignature,
    };

    updateReadout();

    return () => {
      stopIntervals();
      viewObserver.disconnect();
      resizeObserver.disconnect();
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      screenEl.removeEventListener('click', handleCubeClick);
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      printMediaQuery.removeEventListener('change', handlePrintMediaChange);
      document.removeEventListener('visibilitychange', handleVisibility);
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      bitmaps.clear();
      screenEl.replaceChildren();
      delete window.__diapolyekran;
    };
  }, []);

  return (
    <div className="diapolyekran-wrap">
      <div
        ref={screenRef}
        className="diapolyekran-screen"
        data-diapolyekran-screen="14x8"
        role="img"
        aria-label="Diapolyekran projection screen: fourteen by eight cubes, one hundred and twelve flip tiles showing raw archival plates, black shutters and white projector gates"
      />
    </div>
  );
}
