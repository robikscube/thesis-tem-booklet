import { useMemo, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import durandData from '../../data/durand-typology.json';

interface GraphItem {
  id: string;
  split: string;
  root: number;
  depths: number[];
  edges: number[][];
  maxDepth: number;
}

interface Props {
  plate: PlateMeta;
}

const DATA = durandData as { train: GraphItem[]; validation: GraphItem[] };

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
  const [showTh, setShowTh] = useState(true);
  const [selected, setSelected] = useState<{ g: GraphItem; tag: string }>({
    g: DATA.train[0],
    tag: 'single',
  });

  const inspCoords = useMemo(() => computeCoords(selected.g, 560, 230, 56, 24), [selected.g]);
  const maxD = Math.max(1, selected.g.maxDepth);

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <div style={{ width: '100%' }}>
          <div className="stage-panel" style={{ marginBottom: '16px' }}>
            <svg className="stage-svg" viewBox="0 0 560 230" role="img" aria-label="Selected justified access graph">
              {Array.from({ length: selected.g.maxDepth + 1 }, (_, d) => {
                const y = 230 - 24 - (d / maxD) * (230 - 48);
                return (
                  <line key={d} x1={32} y1={y} x2={542} y2={y} stroke="var(--rule)" strokeDasharray="2 5" />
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

          <div style={{ marginBottom: '12px' }}>
            <div className="plate-category" style={{ marginBottom: '6px' }}>1</div>
            <div className="durand-grid" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="durand-cell"
                aria-pressed={selected.tag === 'single'}
                onClick={() => setSelected({ g: DATA.train[0], tag: 'single' })}
              >
                <MiniGraphSvg g={DATA.train[0]} showTh={showTh} />
              </button>
            </div>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <div className="plate-category" style={{ marginBottom: '6px' }}>96</div>
            <div className="durand-grid" style={{ marginTop: 0 }}>
              {DATA.train.map((g, idx) => {
                const tag = `t-${idx}`;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className="durand-cell"
                    aria-pressed={selected.tag === tag}
                    onClick={() => setSelected({ g, tag })}
                  >
                    <MiniGraphSvg g={g} showTh={showTh} />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="plate-category" style={{ marginBottom: '6px' }}>36</div>
            <div className="durand-grid" style={{ marginTop: 0 }}>
              {DATA.validation.map((g, idx) => {
                const tag = `v-${idx}`;
                return (
                  <button
                    key={g.id}
                    type="button"
                    className="durand-cell"
                    aria-pressed={selected.tag === tag}
                    onClick={() => setSelected({ g, tag })}
                  >
                    <MiniGraphSvg g={g} showTh={showTh} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      }
      controls={
        <div className="ledger-btn-row">
          <button
            type="button"
            className="ledger-btn ledger-btn--alert"
            aria-pressed={showTh}
            onClick={() => setShowTh((v) => !v)}
          >
            THRESHOLDS
          </button>
        </div>
      }
    />
  );
}
