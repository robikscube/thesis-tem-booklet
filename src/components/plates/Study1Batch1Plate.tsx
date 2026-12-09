import React, { useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';

interface Props {
  plate: PlateMeta;
}

const SEEDS = [
  { seed: '20261112', singleFam: 100.0, singleNew: 4.9, divFam: 31.4, divNew: 40.35, gain: '+35.4 pp' },
  { seed: '20261113', singleFam: 100.0, singleNew: 5.7, divFam: 99.8, divNew: 99.86, gain: '+94.2 pp' },
  { seed: '20261114', singleFam: 100.0, singleNew: 3.9, divFam: 98.3, divNew: 97.83, gain: '+93.9 pp' },
];

const PROBES = [
  { name: 'P1 · Memory Return (Main)', single: 4.84, diverse: 79.35 },
  { name: 'P2 · Unseen Shortcut', single: 4.6, diverse: 15.9 },
  { name: 'P3 · Multi-Step Probe', single: 5.5, diverse: 12.6 },
];

// Downsampled 11-point loss curves (0..10,000 updates) preserving exact endpoints & 6,223 boundary
const LOSS_X = [0, 1000, 2000, 3000, 4000, 5000, 6223, 7000, 8000, 9000, 10000];
const LOSS_SINGLE = [498, 72, 18, 12, 9, 7, 5, 4, 3, 2, 2];
const LOSS_DIV_12 = [496, 134, 62, 54, 41, 35, 31, 29, 26, 25, 24];
const LOSS_DIV_13 = [500, 142, 95, 76, 56, 46, 42, 36, 30, 27, 23];
const LOSS_DIV_14 = [500, 118, 60, 52, 43, 38, 34, 31, 28, 26, 23];

export default function Study1Batch1Plate({ plate }: Props) {
  const [chart, setChart] = useState<'main' | 'dumbbell' | 'loss' | 'probes'>('main');

  const pathFor = (vals: number[]) =>
    vals
      .map((v, i) => {
        const x = 64 + (LOSS_X[i] / 10000) * 760;
        const y = 240 - (Math.min(500, v) / 500) * 195;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div className="stage-panel" style={{ width: '100%' }}>
          <div className="stage-panel__head">
            <span>Study 1 Batch 1 Readout · Mode B (S=3 Pairs)</span>
            <span>Policy: reciprocal_return + log_precision</span>
          </div>

          {chart === 'main' && (
            <svg className="stage-svg" viewBox="0 0 860 320" role="img" aria-label="Familiar vs 36 unseen layouts bar comparison">
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = 260 - (pct / 100) * 210;
                return (
                  <g key={pct}>
                    <line x1={60} y1={y} x2={830} y2={y} stroke="var(--rule)" />
                    <text x={50} y={y + 4} textAnchor="end" fontSize={10} fill="var(--ink-muted)">{pct}%</text>
                  </g>
                );
              })}
              <line x1={60} y1={256} x2={830} y2={256} stroke="var(--accent-prearrival)" strokeDasharray="4 4" />
              <text x={826} y={248} textAnchor="end" fontSize={10} fill="var(--accent-prearrival)">scrambled control (~2%)</text>

              {SEEDS.map((s, idx) => {
                const gx = 105 + idx * 245;
                const bars = [
                  { label: '1f', v: s.singleFam, fill: 'var(--ink-muted)' },
                  { label: '1u', v: s.singleNew, fill: 'var(--accent-prearrival)' },
                  { label: '96f', v: s.divFam, fill: 'var(--ink)' },
                  { label: '96u', v: s.divNew, fill: 'var(--accent-observed)' },
                ];
                return (
                  <g key={s.seed}>
                    {bars.map((b, bi) => {
                      const h = (b.v / 100) * 210;
                      const x = gx + bi * 42;
                      return (
                        <g key={b.label}>
                          <rect x={x} y={260 - h} width={34} height={h} fill={b.fill} />
                          <text x={x + 17} y={253 - h} textAnchor="middle" fontSize={9.5} fill="var(--ink)">
                            {Math.round(b.v)}%
                          </text>
                        </g>
                      );
                    })}
                    <text x={gx + 76} y={284} textAnchor="middle" fontSize={11} fill="var(--ink)">Seed {s.seed}</text>
                    <text x={gx + 76} y={302} textAnchor="middle" fontSize={10.5} fill="var(--accent-observed)">{s.gain}</text>
                  </g>
                );
              })}
            </svg>
          )}

          {chart === 'dumbbell' && (
            <svg className="stage-svg" viewBox="0 0 860 280" role="img" aria-label="Paired seed transfer gain dumbbell plot">
              {[0, 25, 50, 75, 100].map((pct) => {
                const x = 140 + (pct / 100) * 620;
                return (
                  <g key={pct}>
                    <line x1={x} y1={32} x2={x} y2={220} stroke="var(--rule)" />
                    <text x={x} y={242} textAnchor="middle" fontSize={10} fill="var(--ink-muted)">{pct}%</text>
                  </g>
                );
              })}
              {[
                ...SEEDS.map((s) => ({ label: `Seed ${s.seed}`, a: s.singleNew, b: s.divNew, gain: s.gain })),
                { label: '3-Seed Mean', a: 4.84, b: 79.35, gain: '+74.5 pp' },
              ].map((r, i) => {
                const y = 62 + i * 44;
                const x1 = 140 + (r.a / 100) * 620;
                const x2 = 140 + (r.b / 100) * 620;
                return (
                  <g key={r.label}>
                    <text x={128} y={y + 4} textAnchor="end" fontSize={11} fill="var(--ink)">{r.label}</text>
                    <line x1={x1} y1={y} x2={x2} y2={y} stroke="var(--accent-observed)" strokeWidth={i === 3 ? 3.5 : 2} />
                    <circle cx={x1} cy={y} r={5} fill="var(--accent-prearrival)" />
                    <circle cx={x2} cy={y} r={5.5} fill="var(--accent-observed)" />
                    <text x={776} y={y + 4} fontSize={11} fill="var(--accent-observed)">{r.gain}</text>
                  </g>
                );
              })}
            </svg>
          )}

          {chart === 'loss' && (
            <svg className="stage-svg" viewBox="0 0 860 280" role="img" aria-label="Training loss across 10,000 updates">
              {[0, 100, 250, 500].map((v) => {
                const y = 240 - (v / 500) * 195;
                return (
                  <g key={v}>
                    <line x1={64} y1={y} x2={824} y2={y} stroke="var(--rule)" />
                    <text x={54} y={y + 4} textAnchor="end" fontSize={10} fill="var(--ink-muted)">{v}</text>
                  </g>
                );
              })}
              {[0, 2500, 5000, 7500, 10000].map((u) => {
                const x = 64 + (u / 10000) * 760;
                return <text key={u} x={x} y={262} textAnchor="middle" fontSize={10} fill="var(--ink-muted)">{u}</text>;
              })}
              <line
                x1={64 + (6223 / 10000) * 760}
                y1={36}
                x2={64 + (6223 / 10000) * 760}
                y2={240}
                stroke="var(--accent-prearrival)"
                strokeDasharray="3 4"
              />
              <text x={64 + (6223 / 10000) * 760 + 6} y={48} fontSize={10} fill="var(--accent-prearrival)">
                old crash (6,223) · 0 crashes now
              </text>
              <path d={pathFor(LOSS_SINGLE)} fill="none" stroke="var(--ink-muted)" strokeDasharray="4 3" strokeWidth={1.6} />
              <path d={pathFor(LOSS_DIV_12)} fill="none" stroke="var(--accent-prearrival)" strokeWidth={1.6} />
              <path d={pathFor(LOSS_DIV_13)} fill="none" stroke="var(--accent-observed)" strokeWidth={2} />
              <path d={pathFor(LOSS_DIV_14)} fill="none" stroke="var(--ink)" strokeWidth={1.6} />
            </svg>
          )}

          {chart === 'probes' && (
            <svg className="stage-svg" viewBox="0 0 860 260" role="img" aria-label="P1 vs P2 vs P3 unseen probes">
              {[0, 25, 50, 75, 100].map((pct) => {
                const x = 220 + (pct / 100) * 580;
                return (
                  <g key={pct}>
                    <line x1={x} y1={32} x2={x} y2={210} stroke="var(--rule)" />
                    <text x={x} y={232} textAnchor="middle" fontSize={10} fill="var(--ink-muted)">{pct}%</text>
                  </g>
                );
              })}
              {PROBES.map((p, idx) => {
                const y = 56 + idx * 54;
                const w1 = (p.single / 100) * 580;
                const w2 = (p.diverse / 100) * 580;
                return (
                  <g key={p.name}>
                    <text x={208} y={y + 15} textAnchor="end" fontSize={11} fill="var(--ink)">{p.name}</text>
                    <rect x={220} y={y} width={w1} height={10} fill="var(--ink-muted)" />
                    <text x={228 + w1} y={y + 9} fontSize={10} fill="var(--ink-muted)">{p.single}%</text>
                    <rect x={220} y={y + 14} width={w2} height={10} fill="var(--accent-observed)" />
                    <text x={228 + w2} y={y + 23} fontSize={10} fill="var(--accent-observed)">{p.diverse}%</text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Benchmark Readout</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={chart === 'main'} onClick={() => setChart('main')}>MAIN (P1)</button>
            <button type="button" className="ledger-btn" aria-pressed={chart === 'dumbbell'} onClick={() => setChart('dumbbell')}>DUMBBELL</button>
            <button type="button" className="ledger-btn" aria-pressed={chart === 'loss'} onClick={() => setChart('loss')}>LOSS 10K</button>
            <button type="button" className="ledger-btn" aria-pressed={chart === 'probes'} onClick={() => setChart('probes')}>P1/P2/P3</button>
          </div>
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>1-Map Mean</dt>
            <dd>4.84% (100% fam)</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>96-Map Mean</dt>
            <dd>79.35% (+74.50 pp)</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Sealed Final</dt>
            <dd>Closed (S=3 Uncal.)</dd>
          </div>
        </>
      }
    />
  );
}
