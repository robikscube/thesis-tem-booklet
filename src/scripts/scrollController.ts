export function initBookletScrollController(): void {
  const root = document.documentElement;
  const bandReadout = document.querySelector<HTMLElement>('[data-rail-band]');
  const plateReadout = document.querySelector<HTMLElement>('[data-rail-plate]');
  const anchorLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-rail-anchor]'));

  const bandTargets = Array.from(document.querySelectorAll<HTMLElement>('[data-band]'));
  const polarityTargets = Array.from(document.querySelectorAll<HTMLElement>('[data-polarity]'));
  const plateTargets = Array.from(document.querySelectorAll<HTMLElement>('[data-plate-id]'));

  let activeBand = '00';
  let activePlate = '';

  const updateRail = () => {
    if (bandReadout) bandReadout.textContent = activeBand;
    if (plateReadout) plateReadout.textContent = activePlate || '—';
    for (const link of anchorLinks) {
      if (link.dataset.railAnchor === activeBand) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  };

  // Polarity observer: updates document.documentElement.dataset.theme (400ms ease)
  const polarityObserver = new IntersectionObserver(
    (entries) => {
      let best: IntersectionObserverEntry | null = null;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!best || entry.intersectionRatio > best.intersectionRatio) {
            best = entry;
          }
        }
      }
      if (best) {
        const polarity = (best.target as HTMLElement).dataset.polarity;
        if (polarity === 'dark' || polarity === 'light') {
          root.dataset.theme = polarity;
        }
      }
    },
    { rootMargin: '-38% 0px -38% 0px', threshold: [0, 0.2, 0.5] },
  );

  for (const el of polarityTargets) {
    polarityObserver.observe(el);
  }

  // Band observer
  const bandObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const band = (entry.target as HTMLElement).dataset.band;
          if (band) {
            activeBand = band;
            if (band !== '03' && band !== '01') activePlate = '';
            updateRail();
          }
        }
      }
    },
    { rootMargin: '-35% 0px -45% 0px', threshold: 0 },
  );

  for (const el of bandTargets) {
    bandObserver.observe(el);
  }

  // Active plate readout observer
  const plateObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const pid = (entry.target as HTMLElement).dataset.plateId;
          if (pid) {
            activePlate = pid;
            updateRail();
          }
        }
      }
    },
    { rootMargin: '-40% 0px -40% 0px', threshold: 0 },
  );

  for (const el of plateTargets) {
    plateObserver.observe(el);
  }

  // Band 04 bibliography: collapsed by default, opened by its section bar.
  const bibliographyPanel = document.querySelector<HTMLElement>('#bibliography-panel');
  const bibliographyToggle = document.querySelector<HTMLElement>('[data-bib-toggle]');

  const setBibliographyOpen = (open: boolean): void => {
    if (!bibliographyPanel || !bibliographyToggle) return;
    bibliographyPanel.hidden = !open;
    bibliographyToggle.setAttribute('aria-expanded', String(open));
  };

  /** Any jump into a `[bib-…]` entry has to reveal the panel first. */
  const openBibliography = (): void => {
    if (bibliographyPanel?.hidden) setBibliographyOpen(true);
  };

  const pulse = (el: HTMLElement): void => {
    el.classList.remove('is-jump-target');
    void el.offsetWidth;
    el.classList.add('is-jump-target');
    window.setTimeout(() => el.classList.remove('is-jump-target'), 1600);
  };

  const aimAt = (el: HTMLElement, behavior: ScrollBehavior): void => {
    window.scrollTo({
      top: Math.max(0, el.getBoundingClientRect().top + window.scrollY),
      behavior,
    });
  };

  // Smooth jump + cyan pulse on target plate ID
  const jumpToTarget = (targetId: string) => {
    const cleanId = targetId.replace(/^#/, '');
    const intoBibliography = cleanId.startsWith('bib-');
    if (intoBibliography) openBibliography();
    const el = document.getElementById(cleanId);
    if (!el) return;

    const jump = (): void => {
      aimAt(el, 'smooth');
      pulse(el);
      if (!intoBibliography) return;

      // A bibliography jump crosses the entire booklet: lazy media and the just
      // widened panel keep changing page height while the smooth scroll runs, so
      // one call can stop thousands of pixels short. Re-aim until it holds.
      const settle = (attempt: number): void => {
        window.setTimeout(() => {
          if (Math.abs(Math.round(el.getBoundingClientRect().top)) <= 4) return;
          aimAt(el, 'auto');
          if (attempt < 3) settle(attempt + 1);
        }, attempt === 0 ? 420 : 320);
      };
      settle(0);
    };

    // Opening the bibliography grows the page by ~2.6k px. Measure the target
    // after that layout lands, or the scroll aims at its collapsed position.
    if (intoBibliography) {
      window.requestAnimationFrame(() => window.requestAnimationFrame(jump));
    } else {
      jump();
    }
  };

  document.addEventListener('click', (ev) => {
    // Astro's dev HMR can re-run this module and bind the listener twice; one
    // click would then toggle twice and look like nothing happened.
    const handled = ev as MouseEvent & { __bookletHandled?: boolean };
    if (handled.__bookletHandled) return;
    handled.__bookletHandled = true;

    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const bibToggle = target.closest<HTMLElement>('[data-bib-toggle]');
    if (bibToggle) {
      ev.preventDefault();
      setBibliographyOpen(Boolean(bibliographyPanel?.hidden));
      return;
    }

    const jumpTrigger = target.closest<HTMLElement>('[data-jump-target]');
    if (jumpTrigger) {
      ev.preventDefault();
      const dest = jumpTrigger.dataset.jumpTarget;
      if (dest) jumpToTarget(dest);
      return;
    }

    // 2x optical loupe toggle on static image stages (no modal)
    const zoomStage = target.closest<HTMLElement>('[data-zoom-toggle]');
    if (zoomStage) {
      zoomStage.classList.toggle('is-zoomed');
    }
  });

  // A shared link straight to a source still lands with the panel open.
  if (window.location.hash.startsWith('#bib-')) openBibliography();

  updateRail();
}
