import { useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from '../PlateSpreadFrame';
import thresholdData from '../../../data/neural-plates/threshold_uncertainty.json';
import {
  type Pt,
  type ThresholdEntry,
  type ThresholdUncertainty,
} from './plateData';

interface Props {
  plate: PlateMeta;
}

const data = thresholdData as unknown as ThresholdUncertainty;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function pointsFor(entry: ThresholdEntry, box: Box): Map<number, Pt> {
  const map = new Map<number, Pt>();
  const adjacency = new Map<number, number[]>();
  for (const node of entry.graph.nodes) adjacency.set(node.id, []);
  for (const [a, b] of entry.graph.edges) {
    adjacency.get(a)?.push(b);
    adjacency.get(b)?.push(a);
  }
  const levels: number[][] = [];
  const depth = new Map<number, number>();
  const queue: number[] = [entry.graph.root];
  depth.set(entry.graph.root, 0);
  while (queue.length) {
    const node = queue.shift() as number;
    const d = depth.get(node) ?? 0;
    levels[d] = levels[d] ?? [];
    levels[d].push(node);
    for (const next of adjacency.get(node) ?? []) {
      if (!depth.has(next)) {
        depth.set(next, d + 1);
        queue.push(next);
      }
    }
  }
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const maxR = Math.min(box.w, box.h) / 2 - 24;
  const maxDepth = Math.max(1, levels.length - 1);
  levels.forEach((nodes, d) => {
    nodes.forEach((node, i) => {
      const angle = -Math.PI / 2 + ((i + 0.5) / nodes.length) * Math.PI * 2 + d * 0.4;
      const radius = maxR * ((d + 0.55) / (maxDepth + 0.55));
      map.set(node, {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      });
    });
  });
  return map;
}

function SideGraph({
  entry,
  arm,
  phase,
  box,
  compact = false,
}: {
  entry: ThresholdEntry;
  arm: 'single' | 'diverse96';
  phase: 'before' | 'after';
  box: Box;
  compact?: boolean;
}) {
  const pts = pointsFor(entry, box);
  const armData = entry.before[arm];
  const origin = pts.get(entry.path.origin_node);
  const target = pts.get(entry.path.target_node);
  const dim = compact ? 0.8 : 1;
  const font = compact ? 6 : 8.5;

  const route = entry.path.nodes
    .map((node) => pts.get(node))
    .filter((p): p is Pt => Boolean(p))
    .map((p) => `${p.x},${p.y}`)
    .join(' ');

  const lastStart = Math.max(0, entry.path.nodes.length - 6);
  const recent = entry.path.nodes
    .slice(lastStart)
    .map((node) => pts.get(node))
    .filter((p): p is Pt => Boolean(p))
    .map((p) => `${p.x},${p.y}`)
    .join(' ');

  const hypothesis =
    arm === 'single'
      ? armData.pred_node !== null
        ? pts.get(armData.pred_node)
        : undefined
      : undefined;

  const halos =
    arm === 'diverse96'
      ? armData.top
          .filter((h) => h.node !== null && h.p >= 0.008)
          .slice(0, 5)
          .flatMap((h) => {
            const pt = pts.get(h.node as number);
            return pt ? [{ ...h, pt }] : [];
          })
      : [];
  const keyNodes = new Set<number>([
    entry.path.origin_node,
    entry.path.target_node,
    ...(armData.pred_node !== null ? [armData.pred_node] : []),
    ...halos.slice(0, 2).map((halo) => halo.node as number),
  ]);

  return (
    <g>
      <rect x={box.x - 10} y={box.y - 10} width={box.w + 20} height={box.h + 20} fill="var(--bg)" stroke="var(--rule)" strokeWidth="0.8" />
      <text x={box.x} y={box.y - 22} fontSize={compact ? 7.5 : 10} fill="var(--ink)" letterSpacing="1">
        {arm === 'single' ? '1-PLAN CONTROL · RIGID HALLUCINATION' : '96-PLAN TEM · FALLIBLE EXPECTATION'}
      </text>

      {/* evaluator ground-truth circulation, thin solid */}
      {entry.graph.edges.map(([a, b]) => {
        const pa = pts.get(a);
        const pb = pts.get(b);
        if (!pa || !pb) return null;
        return (
          <line
            key={`ge-${a}-${b}`}
            x1={pa.x}
            y1={pa.y}
            x2={pb.x}
            y2={pb.y}
            stroke="var(--ink-muted)"
            strokeWidth={0.7 * dim}
            opacity="0.35"
          />
        );
      })}

      {/* visited route, solid and heavier */}
      {route && <polyline points={route} fill="none" stroke="var(--ink)" strokeWidth={1.1 * dim} opacity="0.5" />}
      {recent && <polyline points={recent} fill="none" stroke="var(--ink)" strokeWidth={1.8 * dim} opacity="0.95" />}

      {/* room nodes */}
      {entry.graph.nodes.map((node) => {
        const p = pts.get(node.id);
        if (!p) return null;
        const isTarget = node.id === entry.path.target_node;
        return (
          <g key={`n-${node.id}`}>
            <rect
              x={p.x - 2.6 * dim}
              y={p.y - 2.6 * dim}
              width={5.2 * dim}
              height={5.2 * dim}
              fill="var(--bg)"
              stroke={isTarget ? 'var(--rule-strong)' : 'var(--ink-muted)'}
              strokeWidth={isTarget ? 1.3 * dim : 0.7 * dim}
            />
            {keyNodes.has(node.id) && (
              <text x={p.x + 5 * dim} y={p.y + 2 * dim} fontSize={font - 1.2} fill="var(--ink-muted)">
                {node.id}
              </text>
            )}
          </g>
        );
      })}

      {/* ground truth target outline */}
      {target && (
        <rect
          x={target.x - 8 * dim}
          y={target.y - 8 * dim}
          width={16 * dim}
          height={16 * dim}
          fill="none"
          stroke="var(--rule-strong)"
          strokeWidth={0.9 * dim}
          strokeDasharray={compact ? undefined : '2 2'}
        />
      )}
      {phase === 'before' && target && (
        <text x={target.x - 9 * dim} y={target.y + 15 * dim} textAnchor="end" fontSize={font - 1.5} fill="var(--ink-muted)" letterSpacing="0.5">
          GT
        </text>
      )}

      {phase === 'before' && arm === 'single' && hypothesis && (
        <g>
          <line
            x1={origin?.x ?? 0}
            y1={origin?.y ?? 0}
            x2={hypothesis.x}
            y2={hypothesis.y}
            stroke="var(--accent-prearrival)"
            strokeWidth={2.2 * dim}
            strokeDasharray="4 3"
          />
          <rect
            x={hypothesis.x - 7 * dim}
            y={hypothesis.y - 7 * dim}
            width={14 * dim}
            height={14 * dim}
            fill="var(--accent-prearrival)"
            fillOpacity="0.16"
            stroke="var(--accent-prearrival)"
            strokeWidth={1.6 * dim}
          />
          <line x1={hypothesis.x - 4} y1={hypothesis.y - 4} x2={hypothesis.x + 4} y2={hypothesis.y + 4} stroke="var(--accent-prearrival)" strokeWidth={1.2 * dim} />
          <line x1={hypothesis.x + 4} y1={hypothesis.y - 4} x2={hypothesis.x - 4} y2={hypothesis.y + 4} stroke="var(--accent-prearrival)" strokeWidth={1.2 * dim} />
          <text x={hypothesis.x} y={hypothesis.y - 13 * dim} textAnchor="middle" fontSize={font} fill="var(--accent-prearrival)" letterSpacing="0.6">
            p {armData.p_max.toFixed(3)}
          </text>
        </g>
      )}

      {phase === 'before' && arm === 'diverse96' && (
        <g>
          {halos.map((halo) => {
            const radius = (7 + 30 * Math.sqrt(halo.p)) * dim;
            const opacity = 0.2 + 0.8 * Math.min(1, halo.p / 0.55);
            return (
              <g key={`halo-${halo.cue}`}>
                <circle cx={halo.pt.x} cy={halo.pt.y} r={radius} fill="var(--accent-observed)" fillOpacity={0.035} stroke="var(--accent-observed)" strokeWidth={1.2 * dim} opacity={opacity} />
                {halo.p >= 0.05 && (
                  <text x={halo.pt.x + radius * 0.72} y={halo.pt.y - radius * 0.72} fontSize={font - 1} fill="var(--accent-observed)" opacity={opacity}>
                    {halo.p.toFixed(2)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}

      {phase === 'after' && target && (
        <g>
          <rect
            x={target.x - 8 * dim}
            y={target.y - 8 * dim}
            width={16 * dim}
            height={16 * dim}
            fill="var(--accent-observed)"
            fillOpacity={arm === 'diverse96' ? 0.2 : 0.08}
            stroke={arm === 'diverse96' ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}
            strokeWidth={1.8 * dim}
          />
          <text
            x={target.x + 11 * dim}
            y={target.y - 8 * dim}
            fontSize={font}
            fill={arm === 'diverse96' ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}
            letterSpacing="0.6"
          >
            {arm === 'diverse96' ? 'VERIFIED' : 'MISS'}
          </text>
          {arm === 'single' && hypothesis && (
            <g>
              <line x1={hypothesis.x - 4} y1={hypothesis.y - 4} x2={hypothesis.x + 4} y2={hypothesis.y + 4} stroke="var(--accent-prearrival)" strokeWidth={1.2 * dim} />
              <line x1={hypothesis.x + 4} y1={hypothesis.y - 4} x2={hypothesis.x - 4} y2={hypothesis.y + 4} stroke="var(--accent-prearrival)" strokeWidth={1.2 * dim} />
            </g>
          )}
        </g>
      )}

      {/* threshold origin marker */}
      {origin && (
        <g>
          <circle cx={origin.x} cy={origin.y} r={3.5 * dim} fill="var(--accent-prearrival)" />
          <text x={origin.x - 5 * dim} y={origin.y + 13 * dim} textAnchor="end" fontSize={font - 1.5} fill="var(--accent-prearrival)" letterSpacing="0.4">
            DOOR
          </text>
        </g>
      )}
    </g>
  );
}

function Readout({ entry, arm, phase }: { entry: ThresholdEntry; arm: 'single' | 'diverse96'; phase: 'before' | 'after' }) {
  const a = entry.before[arm];
  return (
    <g>
      <text x="0" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.7">
        TOP-1 p
      </text>
      <text x="52" y="0" fontSize="10" fill={arm === 'diverse96' ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}>
        {a.p_max.toFixed(3)}
      </text>
      <text x="105" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.7">
        p(TRUE)
      </text>
      <text x="158" y="0" fontSize="10" fill="var(--ink)">
        {phase === 'after' ? (arm === 'diverse96' ? a.p_true.toFixed(3) : a.p_true.toFixed(4)) : a.p_true.toFixed(3)}
      </text>
      <text x="215" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.7">
        H
      </text>
      <text x="230" y="0" fontSize="10" fill="var(--ink)">
        {a.entropy.toFixed(2)}
      </text>
      <text x="270" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.7">
        RANK
      </text>
      <text x="306" y="0" fontSize="10" fill="var(--ink)">
        {a.rank_true}
      </text>
    </g>
  );
}

function PrintSheet({ threshold }: { threshold: ThresholdEntry }) {
  const boxes: Array<{ box: Box; arm: 'single' | 'diverse96'; phase: 'before' | 'after'; label: string }> = [
    { box: { x: 28, y: 150, w: 540, h: 250 }, arm: 'single', phase: 'before', label: 'BEFORE DOOR' },
    { box: { x: 620, y: 150, w: 540, h: 250 }, arm: 'diverse96', phase: 'before', label: 'BEFORE DOOR' },
    { box: { x: 28, y: 440, w: 540, h: 250 }, arm: 'single', phase: 'after', label: 'AFTER ENTRY' },
    { box: { x: 620, y: 440, w: 540, h: 250 }, arm: 'diverse96', phase: 'after', label: 'AFTER ENTRY' },
  ];
  return (
    <div className="neural-print-only">
      <div className="neural-print__head">
        <span>PLATE 03.14 · HALLUCINATION VS INTUITION</span>
        <span>PRINTED THRESHOLD {String(threshold.index).padStart(2, '0')} · {threshold.graph.id}</span>
      </div>
      <svg viewBox="0 0 1200 720" className="stage-svg" role="img" aria-label="Static four-panel threshold comparison">
        <rect x="0" y="0" width="1200" height="720" fill="var(--bg)" />
        <text x="28" y="34" fontSize="10" fill="var(--ink-muted)" letterSpacing="1.4">
          SAME CLOSED DOORWAY · SAME PUBLIC TRANSCRIPT · SPLIT BEFORE / AFTER REVEAL
        </text>
        <text x="28" y="54" fontSize="9" fill="var(--ink-muted)" letterSpacing="1">
          THRESHOLD {String(threshold.index).padStart(2, '0')} · {threshold.path.origin_node} → {threshold.path.target_node} · LAG {threshold.path.lag} · HOP {threshold.path.hop}
        </text>
        {boxes.map((item) => (
          <g key={`${item.arm}-${item.phase}`}>
            <text x={item.box.x} y={item.box.y - 38} fontSize="8" fill="var(--ink-muted)" letterSpacing="1.2">
              {item.label}
            </text>
            <SideGraph entry={threshold} arm={item.arm} phase={item.phase} box={item.box} compact />
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function ThresholdUncertaintyPlate({ plate }: Props) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'before' | 'after'>('before');
  const entry = data.thresholds[index];

  const next = () => {
    setIndex((i) => (i + 1) % data.thresholds.length);
    setPhase('before');
  };

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <>
          <div className="neural-interactive">
            <svg
              className="stage-svg"
              viewBox="0 0 1200 760"
              role="img"
              aria-labelledby="threshold-title threshold-desc"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <title id="threshold-title">Pre-arrival probability at the same closed doorway</title>
              <desc id="threshold-desc">
                Split comparison of a one-plan control and a ninety-six-plan TEM at one unseen
                return threshold. Before entry, the control projects a single scarlet target while
                the ninety-six-plan model distributes proportional halos. After entry, the true
                room is revealed.
              </desc>

              <text x="28" y="30" fontSize="10" fill="var(--ink-muted)" letterSpacing="1.6">
                THRESHOLD {String(entry.index).padStart(2, '0')} / {String(data.thresholds.length).padStart(2, '0')} · {entry.graph.id} · LAG {entry.path.lag} · HOP {entry.path.hop}
              </text>
              <text x="28" y="48" fontSize="9" fill="var(--ink-muted)" letterSpacing="1">
                PRE-ARRIVAL x_logits[2] · ROOM LABELS ARE EVALUATOR-ONLY AND NEVER FED TO TEM
              </text>

              <SideGraph entry={entry} arm="single" phase={phase} box={{ x: 42, y: 150, w: 520, h: 340 }} />
              <SideGraph entry={entry} arm="diverse96" phase={phase} box={{ x: 638, y: 150, w: 520, h: 340 }} />

              <line x1="600" y1="120" x2="600" y2="540" stroke="var(--rule)" strokeWidth="0.9" />

              <g transform="translate(42 554)">
                <Readout entry={entry} arm="single" phase={phase} />
              </g>
              <g transform="translate(638 554)">
                <Readout entry={entry} arm="diverse96" phase={phase} />
              </g>

              <g transform="translate(42 596)">
                <rect x="0" y="0" width="1120" height="64" fill="none" stroke="var(--rule)" strokeWidth="0.8" />
                <text x="14" y="20" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">LINE WEIGHTS</text>
                <line x1="14" y1="34" x2="44" y2="34" stroke="var(--ink-muted)" strokeWidth="0.7" opacity="0.5" />
                <text x="52" y="37" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.6">EVALUATOR GROUND TRUTH · 1px SOLID</text>
                <line x1="310" y1="34" x2="340" y2="34" stroke="var(--ink)" strokeWidth="1.8" />
                <text x="348" y="37" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.6">VISITED ROUTE · SOLID</text>
                <line x1="560" y1="34" x2="590" y2="34" stroke="var(--accent-prearrival)" strokeWidth="1.4" strokeDasharray="4 3" />
                <text x="598" y="37" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.6">CONTROL HYPOTHESIS · DASHED TARGET</text>
                <circle cx="900" cy="34" r="8" fill="none" stroke="var(--accent-observed)" strokeWidth="1.2" opacity="0.7" />
                <text x="914" y="37" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.6">96-PLAN PRE-ARRIVAL HALO</text>
                <text x="14" y="54" fontSize="7.5" fill="var(--ink-muted)" letterSpacing="0.6">
                  HALO RADIUS AND OPACITY SCALE WITH REAL SOFTMAX PROBABILITY. NO POST-HOC SMOOTHING.
                </text>
              </g>
            </svg>
          </div>
          <PrintSheet threshold={entry} />
        </>
      }
      controls={
          <>
            <div className="ledger-group-label">Threshold state</div>
            <div className="ledger-btn-row">
              <button type="button" className="ledger-btn" aria-pressed={phase === 'before'} onClick={() => setPhase('before')}>
                Before door
              </button>
              <button type="button" className="ledger-btn" aria-pressed={phase === 'after'} onClick={() => setPhase('after')}>
                After entry
              </button>
            </div>
            <div className="ledger-btn-row">
              <button type="button" className="ledger-btn" onClick={next}>
                Next threshold →
              </button>
            </div>
            <dl className="ledger-kv">
              <div className="ledger-kv__row"><dt>Control top-1</dt><dd>{entry.before.single.p_max.toFixed(3)}</dd></div>
              <div className="ledger-kv__row"><dt>96-plan p(true)</dt><dd>{entry.before.diverse96.p_true.toFixed(3)}</dd></div>
              <div className="ledger-kv__row"><dt>Control rank</dt><dd>{entry.before.single.rank_true}</dd></div>
              <div className="ledger-kv__row"><dt>96-plan rank</dt><dd>{entry.before.diverse96.rank_true}</dd></div>
            </dl>
          </>
      }
    />
  );
}
