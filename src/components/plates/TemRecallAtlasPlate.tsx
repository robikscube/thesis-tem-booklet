import React, { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import { withBase } from '../../lib/paths';
import { parseRgbTuple, readThemePalette } from '../../lib/themeTokens';
import { useInViewport } from '../../lib/useInViewport';

interface RawStep {
  t: number;
  room: number;
  cue: number;
  act: number;
  pred: number;
  pprob: number;
  tprob: number;
  g_inf: string;
  p_inf: string;
  p_gen: string;
  M: string;
  M_norm: number;
}

interface RawAtlas {
  provenance: {
    model_id: string;
    checkpoint_sha256: string;
    updates: number;
    graph_id: string;
    first_target_step: number;
    revisit_lag: number;
  };
  dims: { g_sizes: number[]; p_sizes: number[] };
  graph: { depths: number[]; edges: Array<[number, number]> };
  steps: RawStep[];
  recall: {
    room: number;
    from_room: number;
    cue: number;
    pred: number;
    pprob: number;
    p_cos: number;
    sims: number[];
    top5: Array<{ cue: number; prob: number }>;
    g_gen: string;
    g_inf: string;
    p_gen: string;
    p_inf: string;
    M_pre: string;
    M_post: string;
  };
}

interface Props {
  plate: PlateMeta;
}

function decodeI8(b64: string): Float32Array {
  const bin = atob(b64);
  const out = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    let v = bin.charCodeAt(i);
    if (v > 127) v -= 256;
    out[i] = v / 127.0;
  }
  return out;
}

const P_GRID: Array<[number, number]> = [[20, 5], [20, 5], [16, 5], [12, 5], [12, 5]];
const G_GRID: Array<[number, number]> = [[10, 3], [10, 3], [8, 3], [6, 3], [6, 3]];

function ModuleStripCanvas({
  sizes,
  grids,
  vec,
  highlightVec,
}: {
  sizes: number[];
  grids: Array<[number, number]>;
  vec: Float32Array | null;
  highlightVec?: Float32Array | null;
}) {
  const refs = useRef<Array<HTMLCanvasElement | null>>([]);

  useEffect(() => {
    if (!vec) return;
    const palette = readThemePalette(refs.current[0]);
    const [bgR, bgG, bgB] = parseRgbTuple(palette.cutoutBg);
    const [fgR, fgG, fgB] = parseRgbTuple(palette.ink);
    const [obsR, obsG, obsB] = parseRgbTuple(palette.observed);

    let off = 0;
    for (let m = 0; m < sizes.length; m++) {
      const c = refs.current[m];
      if (!c) {
        off += sizes[m];
        continue;
      }
      const ctx = c.getContext('2d');
      if (!ctx) continue;
      const len = sizes[m];
      const img = ctx.createImageData(c.width, c.height);
      for (let i = 0; i < len; i++) {
        const v = Math.abs(vec[off + i]);
        let lum = Math.pow(Math.min(1, v * 1.35), 0.72);
        let useObs = false;
        if (highlightVec) {
          const prod = Math.max(0, vec[off + i] * highlightVec[off + i]);
          const res = Math.pow(Math.min(1, prod * 3.0), 0.6);
          if (res > 0.35) useObs = true;
          lum = Math.min(1, lum * 0.45 + res * 0.75);
        }
        const tr = useObs ? obsR : fgR;
        const tg = useObs ? obsG : fgG;
        const tb = useObs ? obsB : fgB;
        const px = i * 4;
        img.data[px] = Math.round(bgR + lum * (tr - bgR));
        img.data[px + 1] = Math.round(bgG + lum * (tg - bgG));
        img.data[px + 2] = Math.round(bgB + lum * (tb - bgB));
        img.data[px + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      off += len;
    }
  }, [sizes, vec, highlightVec]);

  return (
    <div className="atlas-modules-row">
      {grids.map(([w, h], idx) => (
        <canvas
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          width={w}
          height={h}
          className="atlas-mod-canvas"
        />
      ))}
    </div>
  );
}

export default function TemRecallAtlasPlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hebbRef = useRef<HTMLCanvasElement | null>(null);
  const resRef = useRef<HTMLCanvasElement | null>(null);
  const inView = useInViewport(stageRef, '200px 0px');

  const [raw, setRaw] = useState<RawAtlas | null>(null);
  const [currentT, setCurrentT] = useState(47);
  const [revealed, setRevealed] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!inView || raw) return;
    let cancelled = false;
    fetch(withBase('data/tem-recall-atlas.json'))
      .then((r) => r.json())
      .then((json: RawAtlas) => {
        if (!cancelled) {
          setRaw(json);
          setCurrentT(json.steps.length);
        }
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [inView, raw]);

  const decoded = useMemo(() => {
    if (!raw) return null;
    return {
      steps: raw.steps.map((s) => ({
        ...s,
        g_inf_arr: decodeI8(s.g_inf),
        p_inf_arr: decodeI8(s.p_inf),
        p_gen_arr: decodeI8(s.p_gen),
        M_arr: decodeI8(s.M),
      })),
      recall: {
        ...raw.recall,
        g_gen_arr: decodeI8(raw.recall.g_gen),
        g_inf_arr: decodeI8(raw.recall.g_inf),
        p_gen_arr: decodeI8(raw.recall.p_gen),
        p_inf_arr: decodeI8(raw.recall.p_inf),
        M_pre_arr: decodeI8(raw.recall.M_pre),
        M_post_arr: decodeI8(raw.recall.M_post),
      },
    };
  }, [raw]);

  const totalSteps = decoded ? decoded.steps.length : 47;
  const isRecall = currentT >= totalSteps;

  useEffect(() => {
    if (!playing || !inView || !decoded) {
      if (!inView && playing) setPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setCurrentT((t) => {
        if (t >= decoded.steps.length) {
          setPlaying(false);
          return t;
        }
        return t + 1;
      });
    }, 240);
    return () => window.clearInterval(timer);
  }, [playing, inView, decoded]);

  // Draw Hebbian 40x40 canvas
  useEffect(() => {
    const c = hebbRef.current;
    if (!c || !decoded) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const M_arr = isRecall
      ? revealed
        ? decoded.recall.M_post_arr
        : decoded.recall.M_pre_arr
      : decoded.steps[currentT].M_arr;

    const palette = readThemePalette(c);
    const [bgR, bgG, bgB] = parseRgbTuple(palette.cutoutBg);
    const [fgR, fgG, fgB] = parseRgbTuple(palette.ink);

    const img = ctx.createImageData(40, 40);
    const bounds = new Set([10, 20, 28, 34]);
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const v = Math.abs(M_arr[y * 40 + x]);
        let lum = Math.pow(Math.min(1, v * 1.45), 0.75);
        if (bounds.has(x) || bounds.has(y)) lum = Math.max(lum, 0.12);
        const px = (y * 40 + x) * 4;
        img.data[px] = Math.round(bgR + lum * (fgR - bgR));
        img.data[px + 1] = Math.round(bgG + lum * (fgG - bgG));
        img.data[px + 2] = Math.round(bgB + lum * (fgB - bgB));
        img.data[px + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [decoded, currentT, isRecall, revealed]);

  // Draw resonance sparkline
  useEffect(() => {
    const c = resRef.current;
    if (!c || !decoded || !raw) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const palette = readThemePalette(c);
    const W = c.width;
    const H = c.height;
    ctx.fillStyle = palette.cutoutBg;
    ctx.fillRect(0, 0, W, H);

    const sims = decoded.recall.sims;
    const maxS = Math.max(...sims, 0.01);
    const padL = 8;
    const padR = 8;
    const padT = 8;
    const padB = 12;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const total = decoded.steps.length + 1;
    const barW = Math.max(4, plotW / total - 3);

    for (let i = 0; i < sims.length; i++) {
      const x = padL + (i / (total - 1)) * (plotW - barW);
      const bh = Math.max(2, (Math.max(0, sims[i]) / maxS) * plotH);
      const isPeak = i === raw.provenance.first_target_step;
      const isCur = i === currentT;
      ctx.fillStyle = isCur
        ? palette.observed
        : isPeak
          ? palette.prearrival
          : palette.retained;
      ctx.fillRect(Math.round(x), Math.round(H - padB - bh), Math.round(barW), Math.round(bh));
    }
  }, [decoded, raw, currentT]);

  const posCoords = useMemo(() => {
    if (!raw) return [];
    const depths = raw.graph.depths;
    const byDepth = new Map<number, number[]>();
    depths.forEach((d, i) => {
      const arr = byDepth.get(d) ?? [];
      arr.push(i);
      byDepth.set(d, arr);
    });
    const maxD = Math.max(1, ...depths);
    const out: Array<[number, number]> = new Array(depths.length);
    for (let d = 0; d <= maxD; d++) {
      const row = byDepth.get(d) ?? [];
      const y = 240 - 24 - (d / maxD) * 188;
      row.forEach((n, idx) => {
        const x = row.length === 1 ? 240 : 40 + (idx / (row.length - 1)) * 400;
        out[n] = [x, y];
      });
    }
    return out;
  }, [raw]);

  const encVec = decoded && raw ? decoded.steps[raw.provenance.first_target_step].p_inf_arr : null;
  const topP = decoded
    ? isRecall
      ? revealed
        ? decoded.recall.p_inf_arr
        : decoded.recall.p_gen_arr
      : decoded.steps[currentT].p_inf_arr
    : null;
  const botP = decoded
    ? isRecall
      ? encVec
      : decoded.recall.p_gen_arr
    : null;
  const topG = decoded
    ? isRecall
      ? revealed
        ? decoded.recall.g_inf_arr
        : decoded.recall.g_gen_arr
      : decoded.steps[currentT].g_inf_arr
    : null;

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div ref={stageRef} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="stage-dual-svg">
            <div className="stage-panel">
              <div className="stage-panel__head">
                <span>Unseen Access Topology (val-000)</span>
                <span>{isRecall ? (revealed ? 'VERIFIED HIT' : 'PRE-ARRIVAL') : `STEP ${currentT}`}</span>
              </div>
              <svg className="stage-svg" viewBox="0 0 480 260" role="img" aria-label="Unseen validation graph val-000 walk">
                {raw &&
                  (() => {
                    const maxStep = Math.min(currentT, raw.steps.length - 1);
                    const visited = new Set<number>();
                    const walked = new Set<string>();
                    for (let i = 0; i <= maxStep; i++) {
                      visited.add(raw.steps[i].room);
                      if (i > 0) {
                        const a = raw.steps[i - 1].room;
                        const b = raw.steps[i].room;
                        walked.add(a < b ? `${a}-${b}` : `${b}-${a}`);
                      }
                    }
                    const curRoom = isRecall
                      ? revealed
                        ? raw.recall.room
                        : raw.recall.from_room
                      : raw.steps[currentT].room;

                    return (
                      <>
                        {raw.graph.edges.map(([u, v]) => {
                          const key = u < v ? `${u}-${v}` : `${v}-${u}`;
                          const [x1, y1] = posCoords[u];
                          const [x2, y2] = posCoords[v];
                          const isFocal =
                            (u === raw.recall.from_room && v === raw.recall.room) ||
                            (v === raw.recall.from_room && u === raw.recall.room);
                          const isW = walked.has(key);
                          return (
                            <line
                              key={key}
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke={
                                isRecall && isFocal
                                  ? revealed
                                    ? 'var(--accent-observed)'
                                    : 'var(--accent-prearrival)'
                                  : isW
                                    ? 'var(--ink)'
                                    : 'var(--rule-strong)'
                              }
                              strokeWidth={isRecall && isFocal ? 2.2 : isW ? 1.4 : 1}
                              strokeDasharray={isRecall && isFocal && !revealed ? '5 4' : undefined}
                            />
                          );
                        })}
                        {posCoords.map(([x, y], i) => {
                          const isCur = i === curRoom;
                          const isTarget = isRecall && i === raw.recall.room && !revealed;
                          const isVis = visited.has(i);
                          return (
                            <g key={i}>
                              <circle
                                cx={x}
                                cy={y}
                                r={isCur ? 6.5 : isTarget ? 5.5 : 4}
                                fill={isCur ? 'var(--accent-observed)' : 'var(--bg)'}
                                stroke={
                                  isTarget
                                    ? 'var(--accent-prearrival)'
                                    : isCur
                                      ? 'var(--accent-observed)'
                                      : isVis
                                        ? 'var(--ink)'
                                        : 'var(--ink-muted)'
                                }
                                strokeWidth={1.4}
                              />
                              <text
                                x={x}
                                y={y - 10}
                                textAnchor="middle"
                                fontSize={8}
                                fill={isTarget ? 'var(--accent-prearrival)' : isCur ? 'var(--accent-observed)' : 'var(--ink-muted)'}
                              >
                                {i === 0 ? 'EXT' : `R${i}`}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
              </svg>
            </div>

            <div className="stage-panel">
              <div className="stage-panel__head">
                <span>Neural Memory Clusters (400 p · 120 g)</span>
                <span>5 Scales</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div className="plate-category">
                  {isRecall ? (revealed ? 'p_inf (Arrival)' : 'p_gen (Recalled Before Arrival)') : 'p_inf (Live)'}
                </div>
                <ModuleStripCanvas
                  sizes={raw?.dims.p_sizes ?? [100, 100, 80, 60, 60]}
                  grids={P_GRID}
                  vec={topP}
                  highlightVec={isRecall && !revealed ? encVec : null}
                />
                <div className="plate-category">Stored Encounter (t=3 · Room 12)</div>
                <ModuleStripCanvas
                  sizes={raw?.dims.p_sizes ?? [100, 100, 80, 60, 60]}
                  grids={P_GRID}
                  vec={botP}
                />
                <div className="plate-category">Structural Code g (120 units)</div>
                <ModuleStripCanvas
                  sizes={raw?.dims.g_sizes ?? [30, 30, 24, 18, 18]}
                  grids={G_GRID}
                  vec={topG}
                />

                <div className="atlas-hebb-row">
                  <canvas ref={hebbRef} width={40} height={40} className="atlas-hebb-canvas" />
                  <div>
                    <div className="plate-category" style={{ marginBottom: '6px' }}>
                      Top Pre-Arrival Cue Beliefs
                    </div>
                    {decoded &&
                      (isRecall
                        ? decoded.recall.top5.map((item, idx) => (
                            <div key={item.cue} className="belief-bar-row">
                              <span>CUE {String(item.cue).padStart(2, '0')}</span>
                              <div className="belief-bar-track">
                                <div
                                  className="belief-bar-fill"
                                  style={{
                                    width: `${Math.max(2, item.prob * 100)}%`,
                                    backgroundColor:
                                      idx === 0 ? 'var(--accent-observed)' : 'var(--ink-muted)',
                                  }}
                                />
                              </div>
                              <span>{(item.prob * 100).toFixed(1)}%</span>
                            </div>
                          ))
                        : (
                          <div className="belief-bar-row">
                            <span>CUE {String(decoded.steps[currentT].pred).padStart(2, '0')}</span>
                            <div className="belief-bar-track">
                              <div
                                className="belief-bar-fill"
                                style={{ width: `${Math.max(2, decoded.steps[currentT].pprob * 100)}%` }}
                              />
                            </div>
                            <span>{(decoded.steps[currentT].pprob * 100).toFixed(1)}%</span>
                          </div>
                        ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="stage-panel">
            <div className="stage-panel__head">
              <span>Memory Resonance Across Walk (43-Step Delay)</span>
              <span>t = {currentT} / {totalSteps}</span>
            </div>
            <canvas
              ref={resRef}
              width={900}
              height={54}
              className="atlas-res-canvas"
              onClick={(e) => {
                if (!decoded) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setPlaying(false);
                setRevealed(false);
                setCurrentT(Math.round(frac * decoded.steps.length));
              }}
            />
          </div>
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Walk Playback &amp; Scrubber</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={playing} disabled={!decoded} onClick={() => { if (currentT >= totalSteps) { setCurrentT(0); setRevealed(false); } setPlaying((p) => !p); }}>
              {playing ? 'PAUSE' : 'PLAY'}
            </button>
            <button type="button" className="ledger-btn" disabled={!decoded} onClick={() => { setPlaying(false); if (currentT < totalSteps) { setCurrentT((t) => t + 1); setRevealed(false); } else setRevealed((r) => !r); }}>
              STEP
            </button>
            <button type="button" className="ledger-btn" aria-pressed={currentT === 3} disabled={!decoded} onClick={() => { setPlaying(false); setCurrentT(3); setRevealed(false); }}>
              t=3
            </button>
            <button type="button" className="ledger-btn" aria-pressed={isRecall && !revealed} disabled={!decoded} onClick={() => { setPlaying(false); setCurrentT(totalSteps); setRevealed(false); }}>
              t=47
            </button>
            <button type="button" className="ledger-btn ledger-btn--alert" aria-pressed={revealed} disabled={!decoded} onClick={() => { setPlaying(false); setCurrentT(totalSteps); setRevealed((r) => !r); }}>
              REVEAL
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={totalSteps}
            value={currentT}
            disabled={!decoded}
            className="ledger-scrubber"
            aria-label="Walk step scrubber"
            onChange={(e) => {
              setPlaying(false);
              setRevealed(false);
              setCurrentT(Number(e.target.value));
            }}
          />
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>Room</dt>
            <dd>
              {raw
                ? isRecall
                  ? revealed
                    ? `R${raw.recall.room} (Arrived)`
                    : `R${raw.recall.from_room} → R${raw.recall.room}`
                  : raw.steps[currentT].room === 0
                    ? 'EXT'
                    : `R${raw.steps[currentT].room}`
                : '—'}
            </dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Pre-Arrival</dt>
            <dd>
              {raw
                ? isRecall
                  ? `C${String(raw.recall.pred).padStart(2, '0')} (${(raw.recall.pprob * 100).toFixed(1)}%)`
                  : `C${String(raw.steps[currentT].pred).padStart(2, '0')} (${(raw.steps[currentT].pprob * 100).toFixed(1)}%)`
                : '—'}
            </dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Observed</dt>
            <dd>
              {raw
                ? isRecall
                  ? revealed
                    ? `C${String(raw.recall.cue).padStart(2, '0')} (MATCH)`
                    : 'HIDDEN'
                  : `C${String(raw.steps[currentT].cue).padStart(2, '0')}`
                : '—'}
            </dd>
          </div>
        </>
      }
    />
  );
}
