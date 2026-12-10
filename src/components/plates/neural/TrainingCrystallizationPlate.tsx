import { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from '../PlateSpreadFrame';
import { useInViewport } from '../../../lib/useInViewport';
import crystalData from '../../../data/neural-plates/training_crystallization.json';
import {
  pct,
  toBox,
  type CrystallizationCheckpoint,
  type Pt,
  type TrainingCrystallization,
} from './plateData';

interface Props {
  plate: PlateMeta;
}

const data = crystalData as unknown as TrainingCrystallization;
const FOCUS = { x: 100, y: 48, w: 1000, h: 492 };
const MINI = { x: 20, y: 598, w: 214, h: 96 };

function shortStepLabel(label: string): string {
  const num = Number(label.replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return label;
  return `${num / 1000}k`;
}

function nodeMap(): Map<number, Pt> {
  const map = new Map<number, Pt>();
  for (const node of data.graph.nodes) {
    map.set(node.id, toBox({ x: node.x, y: node.y }, FOCUS));
  }
  return map;
}

function miniPoints(box: { x: number; y: number; w: number; h: number }): Map<number, Pt> {
  const map = new Map<number, Pt>();
  for (const node of data.graph.nodes) {
    map.set(node.id, toBox({ x: node.x, y: node.y }, box));
  }
  return map;
}

function GraphThread({
  cp,
  frame,
  points,
  showMisses,
}: {
  cp: CrystallizationCheckpoint;
  frame: number;
  points: Map<number, Pt>;
  showMisses: boolean;
}) {
  const active = cp.steps[Math.min(frame, cp.steps.length - 1)];
  const activePt = active ? points.get(active.node) : undefined;
  const visited = new Map<number, number>();
  for (let i = 1; i <= Math.min(frame, cp.steps.length - 1); i += 1) {
    const s = cp.steps[i];
    visited.set(s.node, (visited.get(s.node) ?? 0) + 1);
  }
  return (
    <g>
      {cp.steps.slice(1, Math.min(frame, cp.steps.length - 1) + 1).map((s) => {
        const a = points.get(s.from);
        const b = points.get(s.to);
        if (!a || !b) return null;
        const color = s.scored
          ? s.hit
            ? 'var(--accent-observed)'
            : 'var(--accent-prearrival)'
          : 'var(--rule-strong)';
        return (
          <line
            key={`seg-${s.t}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={color}
            strokeWidth={s.scored ? 2 : 0.9}
            opacity={s.scored ? 0.95 : 0.55}
          />
        );
      })}

      {showMisses &&
        cp.steps
          .slice(1, Math.min(frame, cp.steps.length - 1) + 1)
          .filter((s) => s.scored && !s.hit && s.pred_node !== null)
          .map((s) => {
            const p = points.get(s.pred_node as number);
            if (!p) return null;
            return (
              <g key={`miss-${s.t}`} opacity="0.85">
                <line x1={p.x - 3} y1={p.y - 3} x2={p.x + 3} y2={p.y + 3} stroke="var(--accent-prearrival)" strokeWidth="1.2" />
                <line x1={p.x + 3} y1={p.y - 3} x2={p.x - 3} y2={p.y + 3} stroke="var(--accent-prearrival)" strokeWidth="1.2" />
              </g>
            );
          })}

      {[...visited.entries()].map(([node, count]) => {
        if (count < 2) return null;
        const p = points.get(node);
        if (!p) return null;
        return (
          <rect
            key={`loop-${node}`}
            x={p.x - 7}
            y={p.y - 7}
            width="14"
            height="14"
            fill="none"
            stroke="var(--accent-observed)"
            strokeWidth="1"
            opacity={0.6}
          />
        );
      })}

      {activePt && (
        <rect
          x={activePt.x - 5}
          y={activePt.y - 5}
          width="10"
          height="10"
          fill="var(--bg)"
          stroke="var(--accent-observed)"
          strokeWidth="1.6"
        />
      )}
    </g>
  );
}

function MiniFrame({ cp, index }: { cp: CrystallizationCheckpoint; index: number }) {
  const x = 20 + index * 232;
  const points = miniPoints({ x, y: MINI.y + 18, w: MINI.w, h: MINI.h - 24 });
  const frame = cp.steps.length - 1;
  return (
    <g>
      <rect x={x} y={MINI.y} width={MINI.w} height={MINI.h} fill="var(--bg)" stroke="var(--rule)" strokeWidth="0.9" />
      {data.graph.edges.map(([a, b]) => {
        const pa = points.get(a);
        const pb = points.get(b);
        if (!pa || !pb) return null;
        return <line key={`me-${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="var(--rule)" strokeWidth="0.5" />;
      })}
      <GraphThread cp={cp} frame={frame} points={points} showMisses={false} />
      <text x={x + 8} y={MINI.y + 14} fontSize="9" fill="var(--ink)" letterSpacing="0.6">
        {shortStepLabel(cp.label)}
      </text>
      <text x={x + MINI.w - 8} y={MINI.y + 14} textAnchor="end" fontSize="9" fill={cp.accuracy > 0.5 ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}>
        {pct(cp.accuracy, 1)}
      </text>
    </g>
  );
}

function PrintSheet() {
  const points = nodeMap();
  return (
    <div className="neural-print-only">
      <svg viewBox="0 0 1200 720" className="stage-svg" role="img" aria-label="Static filmstrip of five training checkpoints">
        <rect x="0" y="0" width="1200" height="720" fill="var(--bg)" />
        {data.graph.edges.map(([a, b]) => {
          const pa = points.get(a);
          const pb = points.get(b);
          if (!pa || !pb) return null;
          return <line key={`pe-${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="var(--rule)" strokeWidth="0.7" />;
        })}
        <GraphThread cp={data.checkpoints[data.checkpoints.length - 1]} frame={data.checkpoints[data.checkpoints.length - 1].steps.length - 1} points={points} showMisses />
        {data.checkpoints.map((cp, index) => (
          <MiniFrame key={`print-${cp.step}`} cp={cp} index={index} />
        ))}
      </svg>
    </div>
  );
}

export default function TrainingCrystallizationPlate({ plate }: Props) {
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInViewport(stageRef);
  const cp = data.checkpoints[index];
  const points = useMemo(() => nodeMap(), []);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setReducedMotion(true);
      setIndex(data.checkpoints.length - 1);
      setFrame(data.checkpoints[data.checkpoints.length - 1].steps.length - 1);
    }
  }, []);

  useEffect(() => {
    if (!inView || reducedMotion) return;
    const atEnd = frame >= cp.steps.length - 1;
    const id = window.setTimeout(
      () => {
        if (atEnd) {
          setIndex((i) => (i + 1) % data.checkpoints.length);
          setFrame(0);
        } else {
          setFrame((f) => f + 1);
        }
      },
      atEnd ? 1150 : 85,
    );
    return () => window.clearTimeout(id);
  }, [inView, reducedMotion, frame, cp.steps.length]);

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <>
          <div ref={stageRef} className="neural-interactive">
            <svg
              className="stage-svg"
              viewBox="0 0 1200 720"
              role="img"
              aria-labelledby="crystal-title crystal-desc"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <title id="crystal-title">One validation walk replayed through five training checkpoints</title>
              <desc id="crystal-desc">
                A fixed forty-seven step return is replayed at one thousand, two thousand five
                hundred, five thousand, seven thousand five hundred and ten thousand updates.
                Cyan segments are correct pre-arrival predictions on revisited rooms; scarlet
                segments are misses. The filmstrip shows all five checkpoints.
              </desc>

              <rect x={FOCUS.x - 24} y={FOCUS.y - 16} width={FOCUS.w + 48} height={FOCUS.h + 32} fill="none" stroke="var(--rule)" strokeWidth="0.8" />

              {data.graph.edges.map(([a, b]) => {
                const pa = points.get(a);
                const pb = points.get(b);
                if (!pa || !pb) return null;
                return <line key={`ge-${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="var(--rule)" strokeWidth="0.6" />;
              })}

              {data.graph.nodes.map((node) => {
                const p = points.get(node.id);
                if (!p) return null;
                return (
                  <rect
                    key={`gn-${node.id}`}
                    x={p.x - 2.5}
                    y={p.y - 2.5}
                    width="5"
                    height="5"
                    fill="var(--bg)"
                    stroke="var(--ink-muted)"
                    strokeWidth="0.8"
                  />
                );
              })}

              <GraphThread cp={cp} frame={Math.min(frame, cp.steps.length - 1)} points={points} showMisses />

              {data.checkpoints.map((item, i) => {
                const selected = i === index;
                const x = 20 + i * 232;
                return (
                  <g key={`strip-${item.step}`}>
                    <MiniFrame cp={item} index={i} />
                    <rect
                      x={x - 1}
                      y={MINI.y - 1}
                      width={MINI.w + 2}
                      height={MINI.h + 2}
                      fill="none"
                      stroke={selected ? 'var(--accent-observed)' : 'transparent'}
                      strokeWidth="1.4"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
          <PrintSheet />
        </>
      }
    />
  );
}
