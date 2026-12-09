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

  // Smooth jump + cyan pulse on target plate ID
  const jumpToTarget = (targetId: string) => {
    const cleanId = targetId.replace(/^#/, '');
    const el = document.getElementById(cleanId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('is-jump-target');
    void el.offsetWidth;
    el.classList.add('is-jump-target');
    window.setTimeout(() => el.classList.remove('is-jump-target'), 1600);
  };

  document.addEventListener('click', (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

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

  updateRail();

  // Landing-page pass-through: Band 00 is the Diapolyekran screen and owns the
  // whole viewport, so the rail retreats to a hairline there and returns as soon
  // as the reader scrolls into the rest of the booklet.
  const bandCover = document.getElementById('band-00');

  if (bandCover) {
    const updateLandingMode = (): void => {
      const coverHeight = bandCover.getBoundingClientRect().height || window.innerHeight;
      root.classList.toggle('is-past-cover', window.scrollY > coverHeight * 0.35);
    };

    updateLandingMode();
    window.addEventListener('scroll', updateLandingMode, { passive: true });
  }
}
