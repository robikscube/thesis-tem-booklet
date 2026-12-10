import {
  PRESENTATION_JUMPS,
  QA_RESERVE_JUMPS,
  type PresentationJump,
  type PreviewSequenceFrame,
  type QaReserveJump,
} from '../data/presentationJumps';
import { withBase } from '../lib/paths';
import { closePlateViewer, openPlateViewerBySelector } from './plateViewer';

const CHANNEL_NAME = 'third-map-presenter-v1';
const STORAGE_KEY = 'third-map-presenter-state-v1';
const SCROLL_DURATION_MS = 580;

export interface PresenterPreviewFrameState {
  index: number;
  total: number;
  label: string;
}

export interface PresenterBroadcastState {
  type: 'STATE';
  active: boolean;
  stepIndex: number;
  activeReserveId: string | null;
  total: number;
  hudHidden: boolean;
  previewFrame: PresenterPreviewFrameState | null;
  timestamp: number;
}

export interface PresenterBroadcastCommand {
  type: 'COMMAND';
  action: 'NEXT' | 'PREV' | 'GOTO' | 'GOTO_RESERVE' | 'TOGGLE_ACTIVE';
  index?: number;
  reserveId?: string;
  cmdId?: string;
}

type ChannelMessage =
  | PresenterBroadcastState
  | PresenterBroadcastCommand
  | { type: 'REQUEST_STATE' };

declare global {
  interface Window {
    __thirdMapPresenterInit?: boolean;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function normalizePathname(path: string): string {
  const base = withBase('/');
  let p = path;
  if (base !== '/' && p.startsWith(base)) {
    p = `/${p.slice(base.length)}`;
  }
  p = p.replace(/\/index\.html$/, '/').replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable
  );
}

export function initPresenterController(): void {
  if (typeof window === 'undefined') return;
  if (window.__thirdMapPresenterInit) return;

  const toggleBtn = document.querySelector<HTMLButtonElement>('[data-present-toggle]');
  const counterEl = document.querySelector<HTMLElement>('[data-present-counter]');
  if (!toggleBtn || !counterEl) return;

  window.__thirdMapPresenterInit = true;

  const root = document.documentElement;
  const bandReadout = document.querySelector<HTMLElement>('[data-rail-band]');
  const plateReadout = document.querySelector<HTMLElement>('[data-rail-plate]');
  const anchorLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-rail-anchor]'));

  // Stamp data-present-step non-destructively onto live targets
  for (const jump of PRESENTATION_JUMPS) {
    if (normalizePathname(jump.route) !== normalizePathname(window.location.pathname)) continue;
    const el = document.querySelector<HTMLElement>(jump.selector);
    if (el && !el.dataset.presentStep) {
      el.dataset.presentStep = jump.index;
    }
  }

  let active = false;
  let stepIndex = 0;
  let activeReserveId: string | null = null;
  let hudHidden = false;
  let menuOpen = false;
  let activeScrollRaf = 0;
  let settleTimers: number[] = [];
  let previewTimer: number | null = null;
  let previewFrameState: PresenterPreviewFrameState | null = null;

  let menuBackdrop: HTMLDivElement | null = null;
  let menuDialog: HTMLElement | null = null;
  let notesWin: Window | null = null;

  const channel: BroadcastChannel | null =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

  const clearSettleTimers = (): void => {
    for (const id of settleTimers) window.clearTimeout(id);
    settleTimers = [];
  };

  const cancelScroll = (): void => {
    if (activeScrollRaf) {
      window.cancelAnimationFrame(activeScrollRaf);
      activeScrollRaf = 0;
    }
    clearSettleTimers();
  };

  const broadcastState = (): void => {
    const payload: PresenterBroadcastState = {
      type: 'STATE',
      active,
      stepIndex,
      activeReserveId,
      total: PRESENTATION_JUMPS.length,
      hudHidden,
      previewFrame: previewFrameState,
      timestamp: Date.now(),
    };
    channel?.postMessage(payload);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  };

  const stopPreviewSequence = ({ closeViewer = true }: { closeViewer?: boolean } = {}): void => {
    if (previewTimer !== null) {
      window.clearTimeout(previewTimer);
      previewTimer = null;
    }
    const hadPreview = previewFrameState !== null;
    previewFrameState = null;
    if (closeViewer) {
      closePlateViewer();
    }
    if (hadPreview) {
      broadcastState();
    }
  };

  const preloadPreviewFrames = (frames: PreviewSequenceFrame[]): void => {
    for (const frame of frames) {
      const fig = document.querySelector<HTMLElement>(frame.selector);
      const img = fig?.querySelector<HTMLImageElement>('img');
      const src = img?.currentSrc || img?.getAttribute('src');
      if (src) {
        const pre = new Image();
        pre.src = src;
      }
    }
  };

  const startPreviewSequence = (jump: PresentationJump): void => {
    const frames = jump.previewSequence ?? [];
    stopPreviewSequence({ closeViewer: false });
    if (frames.length === 0) return;

    preloadPreviewFrames(frames);

    // After the last frame the page can settle somewhere else: the viewer
    // closes and the stop becomes that landing target instead of an image.
    const land = (): void => {
      const landing = jump.landAfterPreview;
      if (!landing) return;
      stopPreviewSequence({ closeViewer: true });
      frameTarget(landing);
      broadcastState();
    };

    const showFrame = (idx: number): void => {
      const frame = frames[idx];
      if (!frame) return;
      openPlateViewerBySelector(frame.selector);
      previewFrameState = {
        index: idx,
        total: frames.length,
        label: frame.label,
      };
      broadcastState();

      if (!frame.durationMs) return;
      const isLast = idx + 1 >= frames.length;
      if (isLast && !jump.landAfterPreview) return;
      previewTimer = window.setTimeout(() => {
        previewTimer = null;
        if (isLast) land();
        else showFrame(idx + 1);
      }, frame.durationMs);
    };

    showFrame(0);
  };

  document.addEventListener('plateviewer:close', () => {
    if (previewTimer !== null || previewFrameState !== null) {
      stopPreviewSequence({ closeViewer: false });
    }
  });

  const syncUrl = (): void => {
    const url = new URL(window.location.href);
    const currentJump = PRESENTATION_JUMPS[stepIndex];
    if (active && currentJump) {
      url.searchParams.set('present', '1');
      url.searchParams.set('step', currentJump.index);
    } else {
      url.searchParams.delete('present');
      url.searchParams.delete('step');
    }
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    const prevUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== prevUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  };

  const syncUi = (): void => {
    if (active) {
      root.dataset.present = 'true';
    } else {
      delete root.dataset.present;
    }

    if (hudHidden) {
      root.dataset.presentHud = 'hidden';
    } else {
      delete root.dataset.presentHud;
    }

    toggleBtn.setAttribute('aria-pressed', String(active));
    toggleBtn.classList.toggle('is-active', active);
    toggleBtn.textContent = active ? '[LIVE]' : '[PRESENT]';

    const currentJump = PRESENTATION_JUMPS[stepIndex];
    if (active && !hudHidden && currentJump) {
      counterEl.hidden = false;
      counterEl.textContent = activeReserveId
        ? `${activeReserveId} · Q&A`
        : `${currentJump.index} / ${String(PRESENTATION_JUMPS.length).padStart(2, '0')}`;
    } else {
      counterEl.hidden = true;
    }

    if (menuDialog) {
      const items = menuDialog.querySelectorAll<HTMLButtonElement>('[data-menu-step]');
      items.forEach((btn) => {
        const idx = Number(btn.dataset.menuStep);
        const isCurrent = !activeReserveId && idx === stepIndex;
        btn.classList.toggle('is-current', isCurrent);
        btn.setAttribute('aria-current', isCurrent ? 'step' : 'false');
      });
      const reserveBtns = menuDialog.querySelectorAll<HTMLButtonElement>('[data-menu-reserve]');
      reserveBtns.forEach((btn) => {
        const isCurrent = activeReserveId === btn.dataset.menuReserve;
        btn.classList.toggle('is-current', isCurrent);
      });
    }
  };

  const syncTargetPolarityAndRail = (el: HTMLElement): void => {
    const polarityHost = el.closest<HTMLElement>('[data-polarity]');
    const polarity = polarityHost?.dataset.polarity;
    if (polarity === 'dark' || polarity === 'light') {
      root.dataset.theme = polarity;
    }

    const bandHost = el.closest<HTMLElement>('[data-band]');
    const band = bandHost?.dataset.band;
    if (band) {
      if (bandReadout) bandReadout.textContent = band;
      for (const link of anchorLinks) {
        if (link.dataset.railAnchor === band) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      }
    }

    const plateHost = el.closest<HTMLElement>('[data-plate-id]');
    const pid = plateHost?.dataset.plateId ?? '';
    if (plateReadout) {
      plateReadout.textContent = pid || '—';
    }
  };

  const wakeUpTarget = (el: HTMLElement): void => {
    window.dispatchEvent(new Event('resize'));
    const videos = el.querySelectorAll<HTMLVideoElement>('video');
    videos.forEach((video) => {
      if (video.paused) {
        video.play().catch(() => {
          /* autoplay may be blocked; ignore */
        });
      }
    });
  };

  const getTargetY = (el: HTMLElement, align: 'start' | 'center', offsetPx = 0): number => {
    const rect = el.getBoundingClientRect();
    const topChrome = window.innerWidth < 960 ? 48 : 0;
    const availH = window.innerHeight - topChrome;
    let targetTop: number;

    if (align === 'center' && rect.height < availH - 24) {
      targetTop = rect.top + window.scrollY - topChrome - (availH - rect.height) / 2;
    } else {
      targetTop = rect.top + window.scrollY - topChrome;
    }

    targetTop += offsetPx;
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return Math.max(0, Math.min(maxY, Math.round(targetTop)));
  };

  const frameTarget = (
    target: Pick<PresentationJump, 'route' | 'selector' | 'align' | 'offsetPx'>,
    {
      instant = false,
      keepViewerOpen = false,
    }: { instant?: boolean; keepViewerOpen?: boolean } = {},
  ): void => {
    const currentRoute = normalizePathname(window.location.pathname);
    const destRoute = normalizePathname(target.route);
    if (destRoute !== currentRoute) {
      const url = new URL(withBase(target.route), window.location.origin);
      url.searchParams.set('present', '1');
      const currentJump = PRESENTATION_JUMPS[stepIndex];
      if (currentJump) url.searchParams.set('step', currentJump.index);
      window.location.assign(url.toString());
      return;
    }

    const el = document.querySelector<HTMLElement>(target.selector);
    if (!el) return;

    if (!keepViewerOpen) {
      closePlateViewer();
    }
    cancelScroll();
    syncTargetPolarityAndRail(el);

    const reduceMotion =
      instant || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startY = window.scrollY;
    const initialDestY = getTargetY(el, target.align, target.offsetPx ?? 0);

    const scheduleSettle = (): void => {
      const checkAndResnap = () => {
        const expected = getTargetY(el, target.align, target.offsetPx ?? 0);
        if (Math.abs(window.scrollY - expected) > 6) {
          window.scrollTo({ top: expected, behavior: 'instant' });
        }
        syncTargetPolarityAndRail(el);
        wakeUpTarget(el);
      };
      settleTimers.push(window.setTimeout(checkAndResnap, 120));
      settleTimers.push(window.setTimeout(checkAndResnap, 340));
    };

    if (reduceMotion || Math.abs(initialDestY - startY) <= 2) {
      window.scrollTo({ top: initialDestY, behavior: 'instant' });
      wakeUpTarget(el);
      scheduleSettle();
      return;
    }

    const startTime = performance.now();
    const step = (now: number): void => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / SCROLL_DURATION_MS);
      const eased = easeInOutCubic(t);
      const liveDestY = getTargetY(el, target.align, target.offsetPx ?? 0);
      const y = Math.round(startY + (liveDestY - startY) * eased);
      window.scrollTo({ top: y, behavior: 'instant' });

      if (t < 1) {
        activeScrollRaf = window.requestAnimationFrame(step);
      } else {
        activeScrollRaf = 0;
        syncTargetPolarityAndRail(el);
        wakeUpTarget(el);
        scheduleSettle();
      }
    };

    activeScrollRaf = window.requestAnimationFrame(step);
  };

  const closeMenu = (): void => {
    menuOpen = false;
    if (menuBackdrop) menuBackdrop.hidden = true;
    if (menuDialog) menuDialog.hidden = true;
  };

  const goTo = (rawIndex: number, { instant = false }: { instant?: boolean } = {}): void => {
    const clamped = Math.max(0, Math.min(PRESENTATION_JUMPS.length - 1, rawIndex));
    stepIndex = clamped;
    activeReserveId = null;
    if (!active) active = true;
    closeMenu();
    const jump = PRESENTATION_JUMPS[clamped];
    const hasPreview = Boolean(jump?.previewSequence?.length);

    stopPreviewSequence({ closeViewer: !hasPreview });
    syncUi();
    syncUrl();
    broadcastState();

    if (jump) {
      if (hasPreview && jump.previewSequence) {
        frameTarget(jump, { instant: true, keepViewerOpen: true });
        startPreviewSequence(jump);
      } else {
        frameTarget(jump, { instant });
      }
    }
  };

  const goToReserve = (reserve: QaReserveJump): void => {
    activeReserveId = reserve.id;
    if (!active) active = true;
    closeMenu();
    stopPreviewSequence({ closeViewer: true });
    syncUi();
    syncUrl();
    broadcastState();
    frameTarget(reserve);
  };

  const next = (): void => {
    if (activeReserveId) {
      goTo(stepIndex);
      return;
    }
    if (stepIndex < PRESENTATION_JUMPS.length - 1) {
      goTo(stepIndex + 1);
    }
  };

  const prev = (): void => {
    if (activeReserveId) {
      goTo(stepIndex);
      return;
    }
    if (stepIndex > 0) {
      goTo(stepIndex - 1);
    }
  };

  const ensureMenu = (): void => {
    if (menuDialog && menuBackdrop) return;

    const backdrop = document.createElement('div');
    backdrop.className = 'presenter-menu__backdrop';
    backdrop.hidden = true;
    backdrop.addEventListener('click', () => closeMenu());

    const dialog = document.createElement('aside');
    dialog.id = 'presenter-menu';
    dialog.className = 'presenter-menu';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'false');
    dialog.setAttribute('aria-label', 'Presentation Quick-Jump Index');
    dialog.hidden = true;

    const header = document.createElement('div');
    header.className = 'presenter-menu__head';

    const title = document.createElement('span');
    title.className = 'presenter-menu__title';
    title.textContent = `PRESENTER QUICK-JUMP · ${PRESENTATION_JUMPS.length} STOPS + Q&A RESERVE`;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'presenter-menu__close';
    closeBtn.textContent = 'ESC · CLOSE';
    closeBtn.addEventListener('click', () => closeMenu());

    header.append(title, closeBtn);

    const grid = document.createElement('div');
    grid.className = 'presenter-menu__grid';

    PRESENTATION_JUMPS.forEach((jump, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'presenter-menu__item';
      btn.dataset.menuStep = String(idx);

      const num = document.createElement('span');
      num.className = 'presenter-menu__idx';
      num.textContent = jump.index;

      const body = document.createElement('span');
      body.className = 'presenter-menu__body';

      const lbl = document.createElement('strong');
      lbl.className = 'presenter-menu__label';
      lbl.textContent = jump.label;

      const cue = document.createElement('span');
      cue.className = 'presenter-menu__cue';
      cue.textContent = `${jump.part} · ${jump.cueNote}`;

      body.append(lbl, cue);
      btn.append(num, body);
      btn.addEventListener('click', () => goTo(idx));
      grid.append(btn);
    });

    const reserveSection = document.createElement('div');
    reserveSection.className = 'presenter-menu__reserve';

    const reserveTitle = document.createElement('div');
    reserveTitle.className = 'presenter-menu__reserve-title';
    reserveTitle.textContent = 'Q&A RESERVE PLATES (BAND 03)';

    const reserveRow = document.createElement('div');
    reserveRow.className = 'presenter-menu__reserve-row';

    QA_RESERVE_JUMPS.forEach((res) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'presenter-menu__reserve-btn';
      btn.dataset.menuReserve = res.id;
      btn.textContent = `${res.id} · ${res.label}`;
      btn.title = res.cueNote;
      btn.addEventListener('click', () => goToReserve(res));
      reserveRow.append(btn);
    });

    reserveSection.append(reserveTitle, reserveRow);

    const foot = document.createElement('div');
    foot.className = 'presenter-menu__foot';
    foot.textContent =
      'KEYS: →/SPACE NEXT · ← PREV · G INDEX · H COUNTER · N SPEAKER CONSOLE · F FULLSCREEN · HOME/END · P EXIT';

    dialog.append(header, grid, reserveSection, foot);
    document.body.append(backdrop, dialog);

    menuBackdrop = backdrop;
    menuDialog = dialog;
  };

  const toggleMenu = (): void => {
    if (menuOpen) {
      closeMenu();
      return;
    }
    ensureMenu();
    menuOpen = true;
    if (menuBackdrop) menuBackdrop.hidden = false;
    if (menuDialog) menuDialog.hidden = false;
    syncUi();
  };

  const toggleHud = (): void => {
    hudHidden = !hudHidden;
    syncUi();
    broadcastState();
  };

  const toggleFullscreen = (): void => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        /* ignore fullscreen rejection */
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        /* ignore fullscreen exit error */
      });
    }
  };

  const openNotesWindow = (): void => {
    const notesUrl = withBase('presenter-notes');
    if (notesWin && !notesWin.closed) {
      notesWin.focus();
      broadcastState();
      return;
    }
    notesWin = window.open(
      notesUrl,
      'third-map-presenter-notes',
      'width=980,height=740',
    );
    window.setTimeout(() => broadcastState(), 250);
  };

  const setActive = (nextActive: boolean, { jumpToCurrent = true }: { jumpToCurrent?: boolean } = {}): void => {
    active = nextActive;
    if (!active) {
      activeReserveId = null;
      hudHidden = false;
      closeMenu();
      cancelScroll();
      stopPreviewSequence({ closeViewer: true });
    }
    syncUi();
    syncUrl();
    broadcastState();
    if (active && jumpToCurrent) {
      const jump = PRESENTATION_JUMPS[stepIndex];
      if (jump) {
        if (jump.previewSequence?.length) {
          frameTarget(jump, { instant: true, keepViewerOpen: true });
          startPreviewSequence(jump);
        } else {
          frameTarget(jump);
        }
      }
    }
  };

  toggleBtn.addEventListener('click', () => {
    setActive(!active, { jumpToCurrent: true });
  });

  // Capture-phase keyboard handler: zero interference when OFF; overrides cover/canvas handlers when ON.
  window.addEventListener(
    'keydown',
    (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (isEditableTarget(event.target)) {
        if (active && menuOpen && event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation();
          closeMenu();
        }
        return;
      }

      if (event.key === 'p' || event.key === 'P') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setActive(!active, { jumpToCurrent: !active });
        return;
      }

      if (!active) return;

      if (event.key === 'Escape') {
        if (menuOpen) {
          event.preventDefault();
          event.stopImmediatePropagation();
          closeMenu();
        }
        return;
      }

      if (
        event.key === 'ArrowRight' ||
        event.key === 'PageDown' ||
        event.code === 'Space'
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        next();
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        event.stopImmediatePropagation();
        prev();
        return;
      }

      if (event.key === 'Home') {
        event.preventDefault();
        event.stopImmediatePropagation();
        goTo(0);
        return;
      }

      if (event.key === 'End') {
        event.preventDefault();
        event.stopImmediatePropagation();
        goTo(PRESENTATION_JUMPS.length - 1);
        return;
      }

      if (event.key === 'g' || event.key === 'G') {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleMenu();
        return;
      }

      if (event.key === 'h' || event.key === 'H') {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleHud();
        return;
      }

      if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleFullscreen();
        return;
      }

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        event.stopImmediatePropagation();
        openNotesWindow();
      }
    },
    { capture: true },
  );

  let lastCmdId = '';

  const handleCommand = (msg: ChannelMessage): void => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'REQUEST_STATE') {
      broadcastState();
      return;
    }
    if (msg.type !== 'COMMAND') return;
    if (msg.cmdId) {
      if (msg.cmdId === lastCmdId) return;
      lastCmdId = msg.cmdId;
    }

    if (msg.action === 'TOGGLE_ACTIVE') {
      setActive(!active, { jumpToCurrent: !active });
      return;
    }
    if (msg.action === 'NEXT') {
      if (!active) setActive(true, { jumpToCurrent: false });
      next();
      return;
    }
    if (msg.action === 'PREV') {
      if (!active) setActive(true, { jumpToCurrent: false });
      prev();
      return;
    }
    if (msg.action === 'GOTO' && typeof msg.index === 'number') {
      goTo(msg.index);
      return;
    }
    if (msg.action === 'GOTO_RESERVE' && typeof msg.reserveId === 'string') {
      const found = QA_RESERVE_JUMPS.find((r) => r.id === msg.reserveId);
      if (found) goToReserve(found);
    }
  };

  if (channel) {
    channel.addEventListener('message', (ev: MessageEvent<ChannelMessage>) => {
      handleCommand(ev.data);
    });
  } else {
    // Fallback cross-window command listener when BroadcastChannel is unavailable
    window.addEventListener('storage', (ev: StorageEvent) => {
      if (ev.key === `${STORAGE_KEY}-cmd` && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue) as ChannelMessage;
          handleCommand(parsed);
        } catch {
          // Ignore malformed payloads
        }
      }
    });
  }

  // Boot from URL parameters (?present=1&step=XX)
  const params = new URLSearchParams(window.location.search);
  if (params.get('present') === '1') {
    const stepParam = params.get('step');
    let bootIdx = 0;
    if (stepParam) {
      const foundIdx = PRESENTATION_JUMPS.findIndex(
        (j) => j.index === stepParam.padStart(2, '0'),
      );
      if (foundIdx >= 0) {
        bootIdx = foundIdx;
      } else {
        const num = Number(stepParam);
        if (Number.isFinite(num) && num >= 1 && num <= PRESENTATION_JUMPS.length) {
          bootIdx = num - 1;
        }
      }
    }
    active = true;
    stepIndex = bootIdx;
    syncUi();
    syncUrl();
    broadcastState();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const jump = PRESENTATION_JUMPS[stepIndex];
        if (jump) {
          if (jump.previewSequence?.length) {
            frameTarget(jump, { instant: true, keepViewerOpen: true });
            startPreviewSequence(jump);
          } else {
            frameTarget(jump, { instant: true });
          }
        }
      });
    });
  } else {
    syncUi();
  }
}
