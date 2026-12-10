/**
 * Archive plate viewer — one page-level controller for every archival photograph.
 *
 * Clicking an image in the Archive (`.archival-plate__stage`) or an image plate
 * in Band 03 (`.plate-stage__media`) brings the whole, uncropped photograph
 * forward on a dark ground. Click anywhere or press Escape to return.
 *
 * It is deliberately one element for the whole page (mounted from BaseLayout) so
 * the per-image markup stays untouched and nothing is duplicated per plate.
 */
const VIEW_ID = 'plate-viewer';

let activeTrigger: HTMLElement | null = null;

function ensureViewer(): HTMLElement | null {
  const existing = document.getElementById(VIEW_ID);
  if (existing) return existing;

  const viewer = document.createElement('div');
  viewer.id = VIEW_ID;
  viewer.className = 'plate-viewer';
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-label', 'Archival plate, brought forward');
  viewer.hidden = true;

  const figure = document.createElement('figure');
  figure.className = 'plate-viewer__figure';

  const image = document.createElement('img');
  image.className = 'plate-viewer__image';
  image.alt = '';
  image.decoding = 'async';

  const caption = document.createElement('figcaption');
  caption.className = 'plate-viewer__caption';

  figure.append(image, caption);
  viewer.append(figure);
  document.body.append(viewer);
  return viewer;
}

export function openPlateViewer(stage: HTMLElement): void {
  const viewer = ensureViewer();
  if (!viewer) return;

  const source = stage.querySelector<HTMLImageElement>('img');
  if (!source) return;

  const image = viewer.querySelector<HTMLImageElement>('.plate-viewer__image');
  const caption = viewer.querySelector<HTMLElement>('.plate-viewer__caption');
  if (!image || !caption) return;

  const figure = stage.closest<HTMLElement>('figure');
  const plateId = figure?.querySelector<HTMLElement>('.archival-plate__meta span')?.textContent?.trim();
  const year = figure?.querySelectorAll<HTMLElement>('.archival-plate__meta span')[1]?.textContent?.trim();
  const title = figure?.querySelector<HTMLElement>('.archival-plate__caption')?.childNodes[0]?.textContent?.trim();

  const resolvedSrc = source.currentSrc || source.getAttribute('src') || source.src;
  image.alt = source.alt || title || 'Archival plate';

  const parts = [plateId, year, title].filter((part): part is string => Boolean(part));
  const updateCaption = () => {
    const w = image.naturalWidth || source.naturalWidth;
    const h = image.naturalHeight || source.naturalHeight;
    const natural = w && h ? `${w} × ${h}` : '';
    caption.textContent = [...parts, natural].filter(Boolean).join(' · ');
  };

  image.onload = updateCaption;
  image.src = resolvedSrc;
  updateCaption();

  viewer.hidden = false;
  activeTrigger = stage;
  viewer.dataset.open = 'true';
}

export function openPlateViewerBySelector(selector: string): boolean {
  const target = document.querySelector<HTMLElement>(selector);
  if (!target) return false;
  const stage = target.matches('.archival-plate__stage, .plate-stage__media')
    ? target
    : target.querySelector<HTMLElement>('.archival-plate__stage, .plate-stage__media');
  if (!stage || !stage.querySelector('img')) return false;
  openPlateViewer(stage);
  return true;
}

export function closePlateViewer(): void {
  const viewer = document.getElementById(VIEW_ID);
  if (!viewer || viewer.hidden) return;
  viewer.hidden = true;
  delete viewer.dataset.open;
  const image = viewer.querySelector<HTMLImageElement>('.plate-viewer__image');
  image?.removeAttribute('src');
  activeTrigger?.classList.remove('is-zoomed');
  activeTrigger = null;
  document.dispatchEvent(new CustomEvent('plateviewer:close'));
}

export function initPlateViewer(): void {
  // Capture phase: the archive stages also carry the legacy 2x loupe toggle in
  // scrollController, so the viewer opens first and that toggle is suppressed.
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const open = document.getElementById(VIEW_ID);
      if (open && !open.hidden) {
        event.preventDefault();
        event.stopPropagation();
        closePlateViewer();
        return;
      }

      const stage = target.closest<HTMLElement>(
        '.archival-plate__stage, .plate-stage__media',
      );
      if (!stage || !stage.querySelector('img')) return;
      // Film tiles are links out to the film itself; leave the click to the browser.
      if (stage.classList.contains('archival-plate__stage--film')) return;

      event.preventDefault();
      event.stopPropagation();
      openPlateViewer(stage);
    },
    true,
  );

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closePlateViewer();
  });
}
