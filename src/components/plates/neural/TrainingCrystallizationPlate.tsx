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
const FOCUS = { x: 38, y: 108, w: 700, h: 432 };
const MINI = { x: 20, y: 612, w: 214, h: 82 };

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
        <g>
          <rect x={activePt.x - 5} y={activePt.y - 5} width="10" height="10" fill="var(--bg)" stroke="var(--accent-observed)" strokeWidth="1.6" />
          <text x={activePt.x + 9} y={activePt.y - 6} fontSize="7" fill="var(--accent-observed)" letterSpacing="0.5">
            t{String(active?.t ?? 0).padStart(2, '0')}
          </text>
        </g>
      )}
    </g>
  );
}

function MiniFrame({ cp, index }: { cp: CrystallizationCheckpoint; index: number }) {
  const x = 20 + index * 232;
  const points = miniPoints({ ...MINI, x });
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
        {cp.label}
      </text>
      <text x={x + MINI.w - 8} y={MINI.y + 14} textAnchor="end" fontSize="9" fill={cp.accuracy > 0.5 ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}>
        {pct(cp.accuracy, 1)}
      </text>
      <text x={x + 8} y={MINI.y + MINI.h - 7} fontSize="7.5" fill="var(--ink-muted)" letterSpacing="0.4">
        H {cp.mean_entropy.toFixed(2)} · M {cp.m_frob_end.toFixed(2)}
      </text>
    </g>
  );
}

function PrintSheet() {
  const points = nodeMap();
  return (
    <div className="neural-print-only">
      <div className="neural-print__head">
        <span>PLATE 03.13 · TRAINING AS CRYSTALLIZATION</span>
        <span>STATIC PRINT FALLBACK · ALL RETAINED MILESTONES</span>
      </div>
      <svg viewBox="0 0 1200 760" className="stage-svg" role="img" aria-label="Static filmstrip of five training checkpoints">
        <rect x="0" y="0" width="1200" height="760" fill="var(--bg)" />
        {data.graph.edges.map(([a, b]) => {
          const pa = points.get(a);
          const pb = points.get(b);
          if (!pa || !pb) return null;
          return <line key={`pe-${a}-${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="var(--rule)" strokeWidth="0.7" />;
        })}
        <GraphThread cp={data.checkpoints[data.checkpoints.length - 1]} frame={data.checkpoints[data.checkpoints.length - 1].steps.length - 1} points={points} showMisses />
        <text x={FOCUS.x} y={FOCUS.y - 16} fontSize="10" fill="var(--ink-muted)" letterSpacing="1.2">
          FINAL CHECKPOINT 10,000 · FULL RETURN PATH
        </text>
        {data.checkpoints.map((cp, index) => (
          <MiniFrame key={`print-${cp.step}`} cp={cp} index={index} />
        ))}
      </svg>
    </div>
  );
}

export default function TrainingCrystallizationPlate({ plate }: Props) {
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState(data.checkpoints[0].steps.length - 1);
  const [playing, setPlaying] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInViewport(stageRef);
  const cp = data.checkpoints[index];
  const points = useMemo(() => nodeMap(), []);

  useEffect(() => {
    if (!inView) setPlaying(false);
  }, [inView]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setFrame((f) => f + 1), 90);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (frame < cp.steps.length) return;
    setIndex((i) => (i + 1) % data.checkpoints.length);
    setFrame(0);
  }, [frame, cp.steps.length]);

  const select = (next: number) => {
    setIndex(next);
    setFrame(data.checkpoints[next].steps.length - 1);
    setPlaying(false);
  };

  const active = cp.steps[Math.min(frame, cp.steps.length - 1)];
  const scored = cp.steps.filter((s) => s.scored);
  const scoredHits = scored.filter((s) => s.hit).length;

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <>
          <div ref={stageRef} className="neural-interactive">
            <svg
              className="stage-svg"
              viewBox="0 0 1200 760"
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

              <text x="38" y="34" fontSize="10" fill="var(--ink-muted)" letterSpacing="1.6">
                FIXED VALIDATION RETURN · {data.walk.query_id.split(':').slice(-1)[0]} · LAG {data.walk.lag} · {data.walk.length} STEPS
              </text>
              <text x="38" y="52" fontSize="9" fill="var(--ink-muted)" letterSpacing="1">
                THE WALK, CUES AND GRAPH NEVER CHANGE · ONLY THE FROZEN CHECKPOINT DOES
              </text>

              <text x="38" y="82" fontSize="9.5" fill="var(--ink)" letterSpacing="1.2">
                CHECKPOINT {cp.label} · FRAME {String(active?.t ?? 0).padStart(2, '0')} / {String(cp.steps.length - 1).padStart(2, '0')}
              </text>

              <rect x={FOCUS.x - 12} y={FOCUS.y - 10} width={FOCUS.w + 24} height={FOCUS.h + 20} fill="none" stroke="var(--rule)" strokeWidth="0.8" />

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
                  <g key={`gn-${node.id}`}>
                    <rect x={p.x - 2.5} y={p.y - 2.5} width="5" height="5" fill="var(--bg)" stroke="var(--ink-muted)" strokeWidth="0.8" />
                    <text x={p.x + 6} y={p.y + 2.5} fontSize="6.5" fill="var(--ink-muted)">{node.id}</text>
                  </g>
                );
              })}

              <GraphThread cp={cp} frame={Math.min(frame, cp.steps.length - 1)} points={points} showMisses />

              {/* docked-in-ledger-style readout, inside stage but not a control */}
              <g transform="translate(780 108)">
                <rect x="0" y="0" width="384" height="432" fill="none" stroke="var(--rule)" strokeWidth="0.9" />
                <text x="16" y="26" fontSize="9" fill="var(--ink-muted)" letterSpacing="1.2">CHECKPOINT READOUT</text>
                <text x="16" y="58" fontSize="26" fill="var(--ink)">{pct(cp.accuracy, 1)}</text>
                <text x="16" y="74" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.8">ALL-STEP PRE-ARRIVAL HITS</text>

                <text x="16" y="112" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">SCORED REVISITS</text>
                <text x="368" y="112" textAnchor="end" fontSize="11" fill="var(--ink)">{scoredHits} / {scored.length}</text>

                <text x="16" y="136" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">MEAN ENTROPY</text>
                <text x="368" y="136" textAnchor="end" fontSize="11" fill="var(--ink)">{cp.mean_entropy.toFixed(3)}</text>

                <text x="16" y="160" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">MEAN p(TRUE CUE)</text>
                <text x="368" y="160" textAnchor="end" fontSize="11" fill="var(--ink)">{cp.mean_p_true.toFixed(3)}</text>

                <line x1="16" y1="178" x2="368" y2="178" stroke="var(--rule)" strokeWidth="0.8" />

                <text x="16" y="198" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">ACTIVE STEP</text>
                <text x="368" y="198" textAnchor="end" fontSize="11" fill="var(--ink)">t{String(active?.t ?? 0).padStart(2, '0')}</text>

                <text x="16" y="222" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">ARRIVAL ROOM</text>
                <text x="368" y="222" textAnchor="end" fontSize="11" fill="var(--ink)">{String(active?.node ?? 0).padStart(2, '0')}</text>

                <text x="16" y="246" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">TRUE CUE / PREDICTED</text>
                <text x="368" y="246" textAnchor="end" fontSize="11" fill={active?.hit ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}>
                  {active?.true_cue ?? '—'} / {active?.pred_cue ?? '—'}
                </text>

                <text x="16" y="270" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">p(TRUE)</text>
                <text x="368" y="270" textAnchor="end" fontSize="11" fill="var(--ink)">{active?.p_true.toFixed(4) ?? '—'}</text>

                <text x="16" y="294" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">Δ‖M_t‖F ON STEP</text>
                <text x="368" y="294" textAnchor="end" fontSize="11" fill="var(--ink)">{active?.d_m_frob.toFixed(4) ?? '—'}</text>

                <line x1="16" y1="312" x2="368" y2="312" stroke="var(--rule)" strokeWidth="0.8" />

                <text x="16" y="332" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">CYAN · CORRECT RETURN LOOP</text>
                <text x="16" y="350" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">SCARLET · MISSED PREDICTION</text>
                <text x="16" y="368" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">SLATE · UNSCORED FIRST VISIT</text>
                <text x="16" y="392" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.6">M_t IS RESET BEFORE EVERY REPLAY.</text>
                <text x="16" y="406" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.6">W IS FROZEN ACROSS ALL FIVE FRAMES.</text>
              </g>

              <text x="38" y="592" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="1">
                CONTACT FILMSTRIP · RETAINED MILESTONES (EARLIEST SAVED = 1,000 UPDATES)
              </text>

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
      controls={
          <>
            <div className="ledger-group-label">Checkpoint · updates</div>
            <div className="ledger-btn-row">
              {data.checkpoints.map((item, i) => (
                <button
                  key={`btn-${item.step}`}
                  type="button"
                  className="ledger-btn"
                  aria-pressed={i === index}
                  onClick={() => select(i)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="ledger-btn-row">
              <button
                type="button"
                className="ledger-btn"
                aria-pressed={playing}
                onClick={() => {
                  if (!playing && frame >= cp.steps.length - 1) setFrame(0);
                  setPlaying((p) => !p);
                }}
              >
                {playing ? 'Pause' : 'Play'} step-through
              </button>
              <button
                type="button"
                className="ledger-btn"
                onClick={() => {
                  setPlaying(false);
                  setFrame((f) => Math.max(1, f - 1));
                }}
              >
                ← Step
              </button>
              <button
                type="button"
                className="ledger-btn"
                onClick={() => {
                  setPlaying(false);
                  setFrame((f) => Math.min(cp.steps.length - 1, f + 1));
                }}
              >
                Step →
              </button>
            </div>
            <dl className="ledger-kv">
              <div className="ledger-kv__row"><dt>Run</dt><dd>{data.model.name}</dd></div>
              <div className="ledger-kv__row"><dt>Milestones</dt><dd>{data.model.updates_retained.length}</dd></div>
              <div className="ledger-kv__row"><dt>Final accuracy</dt><dd>{pct(data.checkpoints[data.checkpoints.length - 1].accuracy)}</dd></div>
            </dl>
          </>
      }
    />
  );
}
