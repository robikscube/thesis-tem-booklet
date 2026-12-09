import React, { useMemo, useState } from 'react';
import { withBase } from '../lib/paths';

export interface IndexPlateItem {
  id: string;
  anchorId: string;
  title: string;
  category: 'Space Syntax' | 'TEM' | 'Cue Codex' | 'Physical Model' | 'Projection';
  epistemicState: 'Observed' | 'Retained' | 'Inferred' | 'Unknown';
  theme: 'dark' | 'light';
  mediaType: string;
  thumbnail?: string;
}

interface Props {
  plates: IndexPlateItem[];
}

const CATEGORIES = [
  'All',
  'Space Syntax',
  'TEM',
  'Cue Codex',
  'Physical Model',
  'Projection',
] as const;

const STATES = ['All', 'Observed', 'Retained', 'Inferred', 'Unknown'] as const;

function badgeClass(state: IndexPlateItem['epistemicState']): string {
  if (state === 'Observed') return 'epistemic-badge epistemic-badge--observed';
  if (state === 'Retained') return 'epistemic-badge epistemic-badge--retained';
  if (state === 'Inferred') return 'epistemic-badge epistemic-badge--inferred';
  return 'epistemic-badge epistemic-badge--unknown';
}

export default function Band02Index({ plates }: Props) {
  const [catFilter, setCatFilter] = useState<string>('All');
  const [stateFilter, setStateFilter] = useState<string>('All');

  const filtered = useMemo(
    () =>
      plates.filter(
        (p) =>
          (catFilter === 'All' || p.category === catFilter) &&
          (stateFilter === 'All' || p.epistemicState === stateFilter),
      ),
    [plates, catFilter, stateFilter],
  );

  const jumpToPlate = (anchorId: string) => {
    const el = document.getElementById(anchorId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('is-jump-target');
    void el.offsetWidth;
    el.classList.add('is-jump-target');
    window.setTimeout(() => el.classList.remove('is-jump-target'), 1600);
  };

  return (
    <section
      id="band-02"
      className="band-index"
      data-band="02"
      data-polarity="dark"
    >
      <header className="band-header band-header--mono">
        <span className="band-header__id">
          02 · Non-Linear Index ({filtered.length} / {plates.length})
        </span>
        <h2 className="band-header__title">Contact Sheet</h2>
      </header>

      <div className="index-controls" role="region" aria-label="Index filters">
        <div className="filter-group" role="group" aria-label="Category filter">
          <span className="filter-group__label">Category:</span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className="filter-chip"
              aria-pressed={catFilter === cat}
              onClick={() => setCatFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="filter-group" role="group" aria-label="Epistemic state filter">
          <span className="filter-group__label">Epistemic State:</span>
          {STATES.map((st) => (
            <button
              key={st}
              type="button"
              className="filter-chip"
              aria-pressed={stateFilter === st}
              onClick={() => setStateFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="contact-sheet">
        {filtered.map((plate) => (
          <button
            key={plate.id}
            type="button"
            className="contact-tile"
            onClick={() => jumpToPlate(plate.anchorId)}
          >
            <div className="contact-tile__head">
              <span className="contact-tile__id">{plate.id}</span>
              <span className={badgeClass(plate.epistemicState)}>
                <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
                  <circle cx="4" cy="4" r="3" fill="currentColor" />
                </svg>
                {plate.epistemicState}
              </span>
            </div>

            <div className="contact-tile__thumb">
              {plate.thumbnail ? (
                <img
                  src={withBase(plate.thumbnail)}
                  alt={plate.title}
                  loading="lazy"
                />
              ) : (
                <span className="plate-category">{plate.mediaType}</span>
              )}
            </div>

            <div className="contact-tile__title">{plate.title}</div>

            <div className="contact-tile__foot">
              <span>{plate.category}</span>
              <span>{plate.theme === 'light' ? 'Light' : 'Dark'}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
