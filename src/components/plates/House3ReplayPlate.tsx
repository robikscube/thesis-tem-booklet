import React, { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import { withBase } from '../../lib/paths';
import { useInViewport } from '../../lib/useInViewport';

interface ReplayStep {
  node: number;
  action_from_previous_id: number;
  strict_return?: boolean;
  prediction?: { top1_sensor: number; top1_prob: number };
  observation: { sensor_id: number };
  score_after_reveal?: { correct_top1: boolean };
}

interface ReplayWorld {
  size: number;
  start_node: number;
  nodes: Array<{ id: number; x: number; y: number; source_label?: string }>;
  edges: Array<[number, number]>;
  replays: Array<{ name: string; steps: ReplayStep[] }>;
  summary: {
    eligible: number;
    correct: number;
    mean_nll: number;
    supplied_compass: { correct: number; predicted: number };
  };
}

interface ReplayTrace {
  checkpoint: { sha256: string };
  worlds: ReplayWorld[];
}

interface Props {
  plate: PlateMeta;
}

const ACTION_NAMES = ['stay', 'north', 'east', 'south', 'west'];

export default function House3ReplayPlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewport(stageRef, '200px 0px');

  const [trace, setTrace] = useState<ReplayTrace | null>(null);
  const [wi, setWi] = useState(0);
  const [ri, setRi] = useState(0);
  const [cur, setCur] = useState(0);
  const [queued, setQueued] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!inView || trace) return;
    let cancelled = false;
    fetch(withBase('data/house3-pilot-replay.json'))
      .then((r) => r.json())
      .then((json: ReplayTrace) => {
        if (!cancelled) setTrace(json);
      })
      .catch(() => {
        /* ignore fetch error */
      });
    return () => {
      cancelled = true;
    };
  }, [inView, trace]);

  const world = trace?.worlds[wi];
  const replay = world?.replays[ri];
  const steps = replay?.steps ?? [];

  useEffect(() => {
    if (!playing || !inView || steps.length === 0) {
      if (!inView && playing) setPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setQueued((q) => {
        if (q) {
          setCur((c) => {
            if (c + 1 >= steps.length) {
              setPlaying(false);
              return c;
            }
            return c + 1;
          });
          return false;
        }
        if (cur + 1 >= steps.length) {
          setPlaying(false);
          return false;
        }
        if (steps[cur + 1]?.strict_return) {
          setPlaying(false);
        }
        return true;
      });
    }, 620);
    return () => window.clearInterval(timer);
  }, [playing, inView, steps, cur]);

  const strictIdx = useMemo(
    () => steps.findIndex((s) => s.strict_return),
    [steps],
  );

  const stepForward = () => {
    if (cur + 1 >= steps.length) return;
    if (queued) {
      setCur((c) => c + 1);
      setQueued(false);
    } else {
      setQueued(true);
    }
  };

  const jumpToProbe = () => {
    setPlaying(false);
    setCur(strictIdx >= 0 ? Math.max(0, strictIdx - 1) : Math.max(0, steps.length - 1));
    setQueued(true);
  };

  const committed = steps.slice(0, cur + 1);
  const commEdges = new Set<string>();
  for (let i = 1; i < committed.length; i++) {
    const a = committed[i - 1].node;
    const b = committed[i].node;
    commEdges.add(a < b ? `${a}-${b}` : `${b}-${a}`);
  }

  const last = steps[cur];
  const target = queued ? steps[cur + 1] : last;
  const pred = target?.prediction;
  const currentNode = last?.node;
  const queuedNode = queued ? steps[cur + 1]?.node : undefined;

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div ref={stageRef} className="stage-panel" style={{ width: '100%' }}>
          <div className="stage-panel__head">
            <span>House 3 · Verified Replay ({world ? `${world.size}×${world.size}` : 'Loading'})</span>
            <span>Scripted Walk / TEM Predicts x_logits[2]</span>
          </div>

          <svg className="stage-svg" viewBox="0 0 360 320" role="img" aria-label="House 3 verified TEM replay map">
            {world &&
              (() => {
                const byId = new Map(world.nodes.map((n) => [n.id, n]));
                const px = (n: { x: number }) => ((n.x + 0.5) * 280) / world.size + 40;
                const py = (n: { y: number }) => ((n.y + 0.5) * 260) / world.size + 30;
                return (
                  <>
                    {world.edges.map(([a, b]) => {
                      const na = byId.get(a);
                      const nb = byId.get(b);
                      if (!na || !nb) return null;
                      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
                      const isQueuedEdge =
                        queued &&
                        ((currentNode === a && queuedNode === b) ||
                          (currentNode === b && queuedNode === a));
                      const walked = commEdges.has(key);
                      return (
                        <line
                          key={key}
                          x1={px(na)}
                          y1={py(na)}
                          x2={px(nb)}
                          y2={py(nb)}
                          stroke={
                            isQueuedEdge
                              ? 'var(--accent-prearrival)'
                              : walked
                                ? 'var(--accent-observed)'
                                : 'var(--rule-strong)'
                          }
                          strokeWidth={isQueuedEdge || walked ? 2.2 : 1.2}
                          strokeDasharray={isQueuedEdge ? '4 4' : undefined}
                        />
                      );
                    })}
                    {world.nodes.map((n) => {
                      const isCur = n.id === currentNode;
                      const isTarget = n.id === queuedNode;
                      return (
                        <g key={n.id}>
                          <circle
                            cx={px(n)}
                            cy={py(n)}
                            r={isCur ? 6 : 4.5}
                            fill={
                              isCur
                                ? 'var(--accent-observed)'
                                : isTarget
                                  ? 'var(--bg)'
                                  : 'var(--bg)'
                            }
                            stroke={
                              isTarget
                                ? 'var(--accent-prearrival)'
                                : isCur
                                  ? 'var(--accent-observed)'
                                  : 'var(--ink-muted)'
                            }
                            strokeWidth={isCur || isTarget ? 2 : 1.2}
                          />
                          {(n.source_label || n.id === world.start_node) && (
                            <text
                              x={px(n)}
                              y={py(n) - 9}
                              textAnchor="middle"
                              fontSize={8.5}
                              fill={isCur ? 'var(--accent-observed)' : 'var(--ink-muted)'}
                            >
                              {n.source_label || 'ext'}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </>
                );
              })()}
          </svg>
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">World Size &amp; Episode</span>
          <div className="ledger-btn-row">
            {(trace?.worlds ?? []).map((w, idx) => (
              <button
                key={w.size}
                type="button"
                className="ledger-btn"
                aria-pressed={idx === wi}
                onClick={() => {
                  setPlaying(false);
                  setWi(idx);
                  setRi(0);
                  setCur(0);
                  setQueued(false);
                }}
              >
                {w.size}×{w.size}
              </button>
            ))}
            {(world?.replays ?? []).map((r, idx) => (
              <button
                key={r.name}
                type="button"
                className="ledger-btn"
                aria-pressed={idx === ri}
                onClick={() => {
                  setPlaying(false);
                  setRi(idx);
                  setCur(0);
                  setQueued(false);
                }}
              >
                EP {r.name}
              </button>
            ))}
          </div>

          <span className="ledger-group-label">Playback Controls</span>
          <div className="ledger-btn-row">
            <button
              type="button"
              className="ledger-btn"
              aria-pressed={playing}
              disabled={!trace}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? 'PAUSE' : 'PLAY'}
            </button>
            <button type="button" className="ledger-btn" disabled={!trace} onClick={() => { setPlaying(false); stepForward(); }}>
              STEP
            </button>
            <button type="button" className="ledger-btn ledger-btn--alert" aria-pressed={queued && Boolean(target?.strict_return)} disabled={!trace} onClick={jumpToProbe}>
              PROBE
            </button>
            <button type="button" className="ledger-btn" disabled={!trace} onClick={() => { setPlaying(false); setCur(0); setQueued(false); }}>
              RESET
            </button>
          </div>
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>Step</dt>
            <dd>{cur} / {Math.max(0, steps.length - 1)}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Eligible</dt>
            <dd>{world ? `${world.summary.correct} / ${world.summary.eligible}` : '—'}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Action</dt>
            <dd>{target ? ACTION_NAMES[target.action_from_previous_id] || 'entrance' : '—'}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>x_logits[2]</dt>
            <dd>{pred ? `C${pred.top1_sensor} (${Math.round(pred.top1_prob * 100)}%)` : '—'}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Reveal</dt>
            <dd>
              {queued
                ? 'WITHHELD (PRE-ARRIVAL)'
                : last
                  ? `C${last.observation.sensor_id} ${last.score_after_reveal ? (last.score_after_reveal.correct_top1 ? '· HIT' : '· MISS') : ''}`
                  : '—'}
            </dd>
          </div>
        </>
      }
    />
  );
}
