import React from 'react';

export interface PlateMeta {
  id: string;
  anchorId: string;
  title: string;
  category: string;
  epistemicState: 'Observed' | 'Retained' | 'Inferred' | 'Unknown';
  theme: 'dark' | 'light';
  caption: string;
  citations: string[];
  crossLinks: Array<{ targetId: string; label: string }>;
  provenance?: string;
}

interface Props {
  plate: PlateMeta;
  stage: React.ReactNode;
  controls?: React.ReactNode;
  telemetry?: React.ReactNode;
  /** Drop the id/badge row, the category line and the provenance note. */
  bare?: boolean;
}

function badgeClass(state: PlateMeta['epistemicState']): string {
  if (state === 'Observed') return 'epistemic-badge epistemic-badge--observed';
  if (state === 'Retained') return 'epistemic-badge epistemic-badge--retained';
  if (state === 'Inferred') return 'epistemic-badge epistemic-badge--inferred';
  return 'epistemic-badge epistemic-badge--unknown';
}

export default function PlateSpreadFrame({
  plate,
  stage,
  controls,
  telemetry,
  bare = false,
}: Props) {
  return (
    <article
      id={plate.anchorId}
      className="plate-spread"
      data-polarity={plate.theme}
      data-plate-id={plate.id}
    >
      <div className="plate-stage">{stage}</div>

      <aside className="plate-ledger">
        <div className="plate-ledger__top">
          {!bare && (
            <>
              <div className="plate-ledger__meta">
                <span className="plate-id">{plate.id}</span>
                <span className={badgeClass(plate.epistemicState)}>
                  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
                    <circle cx="4" cy="4" r="3" fill="currentColor" />
                  </svg>
                  {plate.epistemicState}
                </span>
              </div>

              <div className="plate-category">{plate.category}</div>
            </>
          )}
          <h3 className="plate-title">{plate.title}</h3>
          <p className="plate-caption">{plate.caption}</p>

          {controls && <div className="ledger-controls">{controls}</div>}
          {telemetry && <dl className="ledger-kv">{telemetry}</dl>}
        </div>

        {!bare && (
          <div className="plate-ledger__bottom">
            {plate.crossLinks.length > 0 && (
              <div className="chip-row" aria-label="Cross references">
                {plate.crossLinks.map((lnk) => (
                  <a
                    key={lnk.targetId}
                    href={`#${lnk.targetId}`}
                    className="ref-chip"
                    data-jump-target={lnk.targetId}
                  >
                    → {lnk.label}
                  </a>
                ))}
              </div>
            )}

            {plate.citations.length > 0 && (
              <div className="chip-row" aria-label="Citations">
                {plate.citations.map((key) => (
                  <a
                    key={key}
                    href={`#bib-${key}`}
                    className="ref-chip"
                    data-jump-target={`bib-${key}`}
                  >
                    {key}
                  </a>
                ))}
              </div>
            )}

            {plate.provenance && (
              <div className="plate-provenance">{plate.provenance}</div>
            )}
          </div>
        )}
      </aside>
    </article>
  );
}
