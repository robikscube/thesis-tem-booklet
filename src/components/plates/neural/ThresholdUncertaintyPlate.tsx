import { useEffect, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from '../PlateSpreadFrame';
import StageLoopToggle from '../StageLoopToggle';
import { useInViewport } from '../../../lib/useInViewport';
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

  return (
    <g>
      <rect x={box.x - 10} y={box.y - 10} width={box.w + 20} height={box.h + 20} fill="var(--bg)" stroke="var(--rule)" strokeWidth="0.8" />
      <text x={box.x} y={box.y - 22} fontSize={compact ? 7.5 : 10} fill="var(--ink)" letterSpacing="1">
        {arm === 'single' ? '1-PLAN CONTROL' : '96-PLAN TEM'}
      </text>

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

      {route && <polyline points={route} fill="none" stroke="var(--ink)" strokeWidth={1.1 * dim} opacity="0.5" />}
      {recent && <polyline points={recent} fill="none" stroke="var(--ink)" strokeWidth={1.8 * dim} opacity="0.95" />}

      {entry.graph.nodes.map((node) => {
        const p = pts.get(node.id);
        if (!p) return null;
        const isTarget = node.id === entry.path.target_node;
        return (
          <rect
            key={`n-${node.id}`}
            x={p.x - 2.6 * dim}
            y={p.y - 2.6 * dim}
            width={5.2 * dim}
            height={5.2 * dim}
            fill="var(--bg)"
            stroke={isTarget ? 'var(--rule-strong)' : 'var(--ink-muted)'}
            strokeWidth={isTarget ? 1.3 * dim : 0.7 * dim}
          />
        );
      })}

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
        </g>
      )}

      {phase === 'before' && arm === 'diverse96' && (
        <g>
          {halos.map((halo) => {
            const radius = (7 + 30 * Math.sqrt(halo.p)) * dim;
            const opacity = 0.2 + 0.8 * Math.min(1, halo.p / 0.55);
            return (
              <circle
                key={`halo-${halo.cue}`}
                cx={halo.pt.x}
                cy={halo.pt.y}
                r={radius}
                fill="var(--accent-observed)"
                fillOpacity={0.035}
                stroke="var(--accent-observed)"
                strokeWidth={1.2 * dim}
                opacity={opacity}
              />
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
          {arm === 'single' && hypothesis && (
            <g>
              <line x1={hypothesis.x - 4} y1={hypothesis.y - 4} x2={hypothesis.x + 4} y2={hypothesis.y + 4} stroke="var(--accent-prearrival)" strokeWidth={1.2 * dim} />
              <line x1={hypothesis.x + 4} y1={hypothesis.y - 4} x2={hypothesis.x - 4} y2={hypothesis.y + 4} stroke="var(--accent-prearrival)" strokeWidth={1.2 * dim} />
            </g>
          )}
        </g>
      )}

      {origin && (
        <circle cx={origin.x} cy={origin.y} r={3.5 * dim} fill="var(--accent-prearrival)" />
      )}
    </g>
  );
}

function PrintSheet({ threshold }: { threshold: ThresholdEntry }) {
  const boxes: Array<{ box: Box; arm: 'single' | 'diverse96'; phase: 'before' | 'after' }> = [
    { box: { x: 28, y: 80, w: 540, h: 270 }, arm: 'single', phase: 'before' },
    { box: { x: 620, y: 80, w: 540, h: 270 }, arm: 'diverse96', phase: 'before' },
    { box: { x: 28, y: 400, w: 540, h: 270 }, arm: 'single', phase: 'after' },
    { box: { x: 620, y: 400, w: 540, h: 270 }, arm: 'diverse96', phase: 'after' },
  ];
  return (
    <div className="neural-print-only">
      <svg viewBox="0 0 1200 720" className="stage-svg" role="img" aria-label="Static four-panel threshold comparison">
        <rect x="0" y="0" width="1200" height="720" fill="var(--bg)" />
        {boxes.map((item) => (
          <SideGraph
            key={`${item.arm}-${item.phase}`}
            entry={threshold}
            arm={item.arm}
            phase={item.phase}
            box={item.box}
            compact
          />
        ))}
      </svg>
    </div>
  );
}

export default function ThresholdUncertaintyPlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewport(stageRef);

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<'before' | 'after'>('before');
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    if (!inView || paused) return;
    const timer = window.setTimeout(
      () => {
        if (phase === 'before') {
          setPhase('after');
        } else {
          setPhase('before');
          setIndex((i) => (i + 1) % data.thresholds.length);
        }
      },
      phase === 'before' ? 2800 : 2200,
    );
    return () => window.clearTimeout(timer);
  }, [inView, paused, phase, index]);

  const entry = data.thresholds[index]!;

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <>
          <div ref={stageRef} className="neural-interactive">
            <svg
              className="stage-svg"
              viewBox="0 0 1200 620"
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

              <SideGraph entry={entry} arm="single" phase={phase} box={{ x: 42, y: 76, w: 520, h: 480 }} />
              <SideGraph entry={entry} arm="diverse96" phase={phase} box={{ x: 638, y: 76, w: 520, h: 480 }} />

              <line x1="600" y1="56" x2="600" y2="576" stroke="var(--rule)" strokeWidth="0.9" />
            </svg>
            <StageLoopToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
          </div>
          <PrintSheet threshold={entry} />
        </>
      }
    />
  );
}
