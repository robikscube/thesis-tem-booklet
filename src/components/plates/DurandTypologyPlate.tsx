import React, { useMemo, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import durandData from '../../data/durand-typology.json';

interface GraphItem {
  id: string;
  split: string;
  root: number;
  depths: number[];
  edges: number[][];
  maxDepth: number;
  nRooms: number;
  nPassages: number;
  nThresholds: number;
}

interface Props {
  plate: PlateMeta;
}

const DATA = durandData as { train: GraphItem[]; validation: GraphItem[] };

function shortId(id: string): string {
  return id.replace(/^multitopology-/, '').replace(/^study1-fresh-validation-/, 'val-');
}

function computeCoords(g: GraphItem, width: number, height: number, padX: number, padY: number) {
  const layers = new Map<number, number[]>();
  g.depths.forEach((d, i) => {
    const arr = layers.get(d) ?? [];
    arr.push(i);
    layers.set(d, arr);
  });
  const maxD = Math.max(1, g.maxDepth);
  const coords: Array<[number, number]> = new Array(g.depths.length);
  const spanY = height - padY * 2;
  const spanX = width - padX * 2;
  for (const [d, nodes] of layers.entries()) {
    const y = height - padY - (d / maxD) * spanY;
    const n = nodes.length;
    nodes.forEach((nodeId, idx) => {
      const x = n === 1 ? width / 2 : padX + (idx / (n - 1)) * spanX;
      coords[nodeId] = [x, y];
    });
  }
  return coords;
}

function MiniGraphSvg({ g, showTh }: { g: GraphItem; showTh: boolean }) {
  const w = 110;
  const h = 84;
  const coords = useMemo(() => computeCoords(g, w, h, 14, 12), [g]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ width: '100%', height: 'auto' }}>
      {g.edges.map(([a, b, isTh], i) => {
        const [x1, y1] = coords[a];
        const [x2, y2] = coords[b];
        const th = showTh && Boolean(isTh);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={th ? 'var(--accent-prearrival)' : 'var(--ink-muted)'}
            strokeWidth={th ? 1.7 : 0.9}
          />
        );
      })}
      {coords.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i === g.root ? 3.2 : 2.2}
          fill="var(--bg)"
          stroke={i === g.root ? 'var(--accent-observed)' : 'var(--ink)'}
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}

export default function DurandTypologyPlate({ plate }: Props) {
  const [filter, setFilter] = useState<'all' | 'single' | 'train' | 'val'>('all');
  const [showTh, setShowTh] = useState(true);
  const [selected, setSelected] = useState<{ g: GraphItem; label: string }>({
    g: DATA.train[0],
    label: 'I · Single',
  });

  const inspCoords = useMemo(() => computeCoords(selected.g, 560, 230, 56, 24), [selected.g]);
  const maxD = Math.max(1, selected.g.maxDepth);

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div style={{ width: '100%' }}>
          <div className="stage-panel" style={{ marginBottom: '16px' }}>
            <div className="stage-panel__head">
              <span>{selected.label} · {shortId(selected.g.id)}</span>
              <span>1 vs. 96 → 36 · +74.5 pp</span>
            </div>
            <svg className="stage-svg" viewBox="0 0 560 230" role="img" aria-label="Selected justified access graph">
              {Array.from({ length: selected.g.maxDepth + 1 }, (_, d) => {
                const y = 230 - 24 - (d / maxD) * (230 - 48);
                return (
                  <g key={d}>
                    <line x1={32} y1={y} x2={542} y2={y} stroke="var(--rule)" strokeDasharray="2 5" />
                    <text x={8} y={y + 4} fontSize={10} fill="var(--ink-muted)">d{d}</text>
                  </g>
                );
              })}
              {selected.g.edges.map(([a, b, isTh], i) => {
                const [x1, y1] = inspCoords[a];
                const [x2, y2] = inspCoords[b];
                const th = showTh && Boolean(isTh);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={th ? 'var(--accent-prearrival)' : 'var(--ink-muted)'}
                    strokeWidth={th ? 2.4 : 1.4}
                  />
                );
              })}
              {inspCoords.map(([x, y], i) => (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={i === selected.g.root ? 7 : 5.5}
                  fill="var(--bg)"
                  stroke={i === selected.g.root ? 'var(--accent-observed)' : 'var(--ink)'}
                  strokeWidth={1.5}
                />
              ))}
            </svg>
          </div>

          {(filter === 'all' || filter === 'single') && (
            <div style={{ marginBottom: '12px' }}>
              <div className="plate-category" style={{ marginBottom: '6px' }}>
                I · Single Control (100% Familiar → 4.8% Unseen)
              </div>
              <div className="durand-grid" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className="durand-cell"
                  aria-pressed={selected.g.id === DATA.train[0].id && selected.label === 'I · Single'}
                  onClick={() => setSelected({ g: DATA.train[0], label: 'I · Single' })}
                >
                  <MiniGraphSvg g={DATA.train[0]} showTh={showTh} />
                  <div className="durand-cell__meta">
                    <span>T00</span>
                    <span>d{DATA.train[0].maxDepth}</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {(filter === 'all' || filter === 'train') && (
            <div style={{ marginBottom: '12px' }}>
              <div className="plate-category" style={{ marginBottom: '6px' }}>
                II · Diverse-96 Training Cohort (96)
              </div>
              <div className="durand-grid" style={{ marginTop: 0 }}>
                {DATA.train.map((g, idx) => {
                  const lbl = `II · Training · ${idx + 1}/96`;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className="durand-cell"
                      aria-pressed={selected.g.id === g.id && selected.label === lbl}
                      onClick={() => setSelected({ g, label: lbl })}
                    >
                      <MiniGraphSvg g={g} showTh={showTh} />
                      <div className="durand-cell__meta">
                        <span>T{String(idx).padStart(2, '0')}</span>
                        <span>d{g.maxDepth}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(filter === 'all' || filter === 'val') && (
            <div>
              <div className="plate-category" style={{ marginBottom: '6px' }}>
                III · Held-Out Validation (36 · 79.35% Mean · Final 36 Sealed)
              </div>
              <div className="durand-grid" style={{ marginTop: 0 }}>
                {DATA.validation.map((g, idx) => {
                  const lbl = `III · Unseen · ${idx + 1}/36`;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className="durand-cell"
                      aria-pressed={selected.g.id === g.id && selected.label === lbl}
                      onClick={() => setSelected({ g, label: lbl })}
                    >
                      <MiniGraphSvg g={g} showTh={showTh} />
                      <div className="durand-cell__meta">
                        <span>V{String(idx).padStart(2, '0')}</span>
                        <span>d{g.maxDepth}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Cohort Split &amp; Edges</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>ALL (132)</button>
            <button type="button" className="ledger-btn" aria-pressed={filter === 'single'} onClick={() => setFilter('single')}>1</button>
            <button type="button" className="ledger-btn" aria-pressed={filter === 'train'} onClick={() => setFilter('train')}>96</button>
            <button type="button" className="ledger-btn" aria-pressed={filter === 'val'} onClick={() => setFilter('val')}>36</button>
            <button type="button" className="ledger-btn ledger-btn--alert" aria-pressed={showTh} onClick={() => setShowTh((v) => !v)}>THRESHOLDS</button>
          </div>
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>Selected</dt>
            <dd>{shortId(selected.g.id)}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Rooms / Edges</dt>
            <dd>{selected.g.nRooms} / {selected.g.nPassages}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Depth / Thresh</dt>
            <dd>d{selected.g.maxDepth} / {selected.g.nThresholds}</dd>
          </div>
        </>
      }
    />
  );
}
