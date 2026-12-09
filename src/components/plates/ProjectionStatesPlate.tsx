import React, { useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import { withBase } from '../../lib/paths';

interface Props {
  plate: PlateMeta;
}

const POSTERS = [
  {
    id: 'v1-primary',
    label: 'V1 Primary',
    src: 'media/library/seq_v1_poster.png',
    state: 'Active Cue Cycle (x_t)',
    alt: 'House 3 projection sequence V1 primary frame',
  },
  {
    id: 'v1-prereveal',
    label: 'Pre-Reveal',
    src: 'media/03-02/seq_v1_prereveal.png',
    state: '2.0 s Scarlet Pause (x_logits[2])',
    alt: 'House 3 projection sequence V1 pre-reveal doorway pause frame',
  },
  {
    id: 'v2-alt',
    label: 'V2 Alt Walk',
    src: 'media/03-02/seq_v2_poster.png',
    state: 'Alternate Route Decay (M_t)',
    alt: 'House 3 projection sequence V2 alternate walk frame',
  },
  {
    id: 'v3-var',
    label: 'V3 Variation',
    src: 'media/library/seq_v3_poster.png',
    state: 'Vellum Bleed Contrast (8.2x)',
    alt: 'House 3 projection sequence V3 variation frame',
  },
];

export default function ProjectionStatesPlate({ plate }: Props) {
  const [idx, setIdx] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const active = POSTERS[idx];

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div
          className={`plate-stage__media ${zoomed ? 'is-zoomed' : ''}`}
          onClick={() => setZoomed((z) => !z)}
          title="Click to toggle 2x optical zoom"
        >
          <img
            src={withBase(active.src)}
            alt={active.alt}
            className="plate-stage__image"
            loading="lazy"
          />
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Projection Frame</span>
          <div className="ledger-btn-row">
            {POSTERS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                className="ledger-btn"
                aria-pressed={i === idx}
                onClick={() => {
                  setIdx(i);
                  setZoomed(false);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>Frame</dt>
            <dd>{active.label}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Epistemic Light</dt>
            <dd>{active.state}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Loupe</dt>
            <dd>{zoomed ? '2x Active' : '1x (Click Image)'}</dd>
          </div>
        </>
      }
    />
  );
}
