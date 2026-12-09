import React, { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import durandData from '../../data/durand-typology.json';
import { readThemePalette } from '../../lib/themeTokens';

interface GraphItem {
  id: string;
  root: number;
  depths: number[];
  edges: number[][];
  maxDepth: number;
}

interface Props {
  plate: PlateMeta;
}

const GRAPHS = (durandData as { train: GraphItem[] }).train;

function nodeOrder(g: GraphItem, depthOrder: boolean): number[] {
  const ids = Array.from({ length: g.depths.length }, (_, i) => i);
  if (!depthOrder) return ids;
  return ids.sort((a, b) => g.depths[a] - g.depths[b] || a - b);
}

function MatrixCanvas({
  g,
  depthOrder,
  highlightTh,
  widthPx,
}: {
  g: GraphItem;
  depthOrder: boolean;
  highlightTh: boolean;
  widthPx?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const n = g.depths.length;
    if (canvas.width !== n || canvas.height !== n) {
      canvas.width = n;
      canvas.height = n;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemePalette(canvas);
    const order = nodeOrder(g, depthOrder);
    const pos = new Array<number>(n);
    order.forEach((id, idx) => {
      pos[id] = idx;
    });

    ctx.fillStyle = palette.cutoutBg;
    ctx.fillRect(0, 0, n, n);

    ctx.fillStyle = palette.ruleStrong;
    for (let i = 0; i < n; i++) ctx.fillRect(i, i, 1, 1);

    for (const [a, b, isTh] of g.edges) {
      const i = pos[a];
      const j = pos[b];
      if (highlightTh && isTh) {
        ctx.fillStyle = palette.prearrival;
      } else if (highlightTh) {
        ctx.fillStyle = palette.retained;
      } else {
        ctx.fillStyle = palette.ink;
      }
      ctx.fillRect(i, j, 1, 1);
      ctx.fillRect(j, i, 1, 1);
    }
  }, [g, depthOrder, highlightTh]);

  return (
    <canvas
      ref={ref}
      width={17}
      height={17}
      style={
        widthPx
          ? { width: `${widthPx}px`, height: `${widthPx}px`, imageRendering: 'pixelated', border: '1px solid var(--rule)' }
          : undefined
      }
    />
  );
}

export default function AdjacencyMatrixPlate({ plate }: Props) {
  const [depthOrder, setDepthOrder] = useState(true);
  const [highlightTh, setHighlightTh] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const selectedGraph = GRAPHS[selectedIdx];

  const svgCoords = useMemo(() => {
    const w = 440;
    const h = 190;
    const padX = 36;
    const padY = 20;
    const layers = new Map<number, number[]>();
    selectedGraph.depths.forEach((d, i) => {
      const arr = layers.get(d) ?? [];
      arr.push(i);
      layers.set(d, arr);
    });
    const maxD = Math.max(1, selectedGraph.maxDepth);
    const coords: Array<[number, number]> = new Array(selectedGraph.depths.length);
    for (const [d, nodes] of layers.entries()) {
      const y = h - padY - (d / maxD) * (h - padY * 2);
      const n = nodes.length;
      nodes.forEach((id, idx) => {
        const x = n === 1 ? w / 2 : padX + (idx / (n - 1)) * (w - padX * 2);
        coords[id] = [x, y];
      });
    }
    return coords;
  }, [selectedGraph]);

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div style={{ width: '100%' }}>
          {showInspector && (
            <div className="stage-panel" style={{ marginBottom: '16px' }}>
              <div className="stage-panel__head">
                <span>T{String(selectedIdx).padStart(2, '0')} · 17×17 Symmetric Adjacency</span>
                <span>{depthOrder ? 'Depth-Ordered' : 'Node-ID Ordered'}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center' }}>
                <MatrixCanvas
                  g={selectedGraph}
                  depthOrder={depthOrder}
                  highlightTh={highlightTh}
                  widthPx={170}
                />
                <svg className="stage-svg" viewBox="0 0 440 190" style={{ flex: '1 1 300px', maxWidth: '460px' }}>
                  {Array.from({ length: selectedGraph.maxDepth + 1 }, (_, d) => {
                    const maxD = Math.max(1, selectedGraph.maxDepth);
                    const y = 190 - 20 - (d / maxD) * 150;
                    return (
                      <line key={d} x1={12} y1={y} x2={428} y2={y} stroke="var(--rule)" strokeDasharray="2 5" />
                    );
                  })}
                  {selectedGraph.edges.map(([a, b, isTh], i) => {
                    const [x1, y1] = svgCoords[a];
                    const [x2, y2] = svgCoords[b];
                    const th = highlightTh && Boolean(isTh);
                    return (
                      <line
                        key={i}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={th ? 'var(--accent-prearrival)' : 'var(--ink-muted)'}
                        strokeWidth={th ? 1.9 : 1.1}
                      />
                    );
                  })}
                  {svgCoords.map(([x, y], i) => (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r={i === selectedGraph.root ? 5 : 3.5}
                      fill="var(--bg)"
                      stroke={i === selectedGraph.root ? 'var(--accent-observed)' : 'var(--ink)'}
                      strokeWidth={1.2}
                    />
                  ))}
                </svg>
              </div>
            </div>
          )}

          <div className="matrix-grid-96">
            {GRAPHS.map((g, idx) => (
              <button
                key={g.id}
                type="button"
                className="matrix-cell"
                aria-pressed={idx === selectedIdx}
                onClick={() => {
                  setSelectedIdx(idx);
                  setShowInspector(true);
                }}
              >
                <MatrixCanvas g={g} depthOrder={depthOrder} highlightTh={highlightTh} />
                <span>T{String(idx).padStart(2, '0')}</span>
              </button>
            ))}
          </div>
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Matrix Ordering &amp; Display</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={depthOrder} onClick={() => setDepthOrder((v) => !v)}>DEPTH ORDER</button>
            <button type="button" className="ledger-btn ledger-btn--alert" aria-pressed={highlightTh} onClick={() => setHighlightTh((v) => !v)}>THRESHOLDS</button>
            <button type="button" className="ledger-btn" aria-pressed={showInspector} onClick={() => setShowInspector((v) => !v)}>INSPECTOR</button>
          </div>
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>Active Cell</dt>
            <dd>T{String(selectedIdx).padStart(2, '0')}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Max Depth</dt>
            <dd>d{selectedGraph.maxDepth}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Edges</dt>
            <dd>23 (7 thresholds)</dd>
          </div>
        </>
      }
    />
  );
}
