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
  { name: 'Return', single: 4.84, diverse: 79.35 },
  { name: 'Shortcut', single: 4.6, diverse: 15.9 },
  { name: 'Multi-step', single: 5.5, diverse: 12.6 },
];

const LOSS_X = [0, 1000, 2000, 3000, 4000, 5000, 6223, 7000, 8000, 9000, 10000];
const LOSS_SINGLE = [498, 72, 18, 12, 9, 7, 5, 4, 3, 2, 2];
const LOSS_DIV_12 = [496, 134, 62, 54, 41, 35, 31, 29, 26, 25, 24];
const LOSS_DIV_13 = [500, 142, 95, 76, 56, 46, 42, 36, 30, 27, 23];
const LOSS_DIV_14 = [500, 118, 60, 52, 43, 38, 34, 31, 28, 26, 23];

const LOSS_TICKS: Array<{ u: number; label: string }> = [
  { u: 0, label: '0' },
  { u: 2500, label: '2.5k' },
  { u: 5000, label: '5k' },
  { u: 7500, label: '7.5k' },
  { u: 10000, label: '10k' },
];

const RECALL_KEY = [
  { label: '1F', fill: 'var(--ink-muted)' },
  { label: '1U', fill: 'var(--accent-prearrival)' },
  { label: '96F', fill: 'var(--ink)' },
  { label: '96U', fill: 'var(--accent-observed)' },
];

export default function Study1Batch1Plate({ plate }: Props) {
  const pathFor = (vals: number[]) =>
    vals
      .map((v, i) => {
        const x = 46 + (LOSS_X[i] / 10000) * 412;
        const y = 226 - (Math.min(500, v) / 500) * 180;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <div className="stage-dual-svg">
          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 480 270" role="img" aria-label="Familiar vs 36 unseen layouts bar comparison">
              <text x={14} y={18} fontSize={9.5} letterSpacing="0.08em" fill="var(--ink-muted)">RECALL</text>
              {RECALL_KEY.map((k, idx) => {
                const kx = 330 + idx * 36;
                return (
                  <g key={k.label}>
                    <rect x={kx} y={11} width={6} height={6} fill={k.fill} />
                    <text x={kx + 9} y={17} fontSize={8.5} fill="var(--ink-muted)">{k.label}</text>
                  </g>
                );
              })}
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = 230 - (pct / 100) * 178;
                return (
                  <g key={pct}>
                    <line x1={44} y1={y} x2={464} y2={y} stroke="var(--rule)" />
                    <text x={38} y={y + 3.5} textAnchor="end" fontSize={9} fill="var(--ink-muted)">{pct}%</text>
                  </g>
                );
              })}
              <line x1={44} y1={223} x2={464} y2={223} stroke="var(--accent-prearrival)" strokeDasharray="4 4" />

              {SEEDS.map((s, idx) => {
                const gx = 62 + idx * 138;
                const bars = [
                  { label: '1f', v: s.singleFam, fill: 'var(--ink-muted)' },
                  { label: '1u', v: s.singleNew, fill: 'var(--accent-prearrival)' },
                  { label: '96f', v: s.divFam, fill: 'var(--ink)' },
                  { label: '96u', v: s.divNew, fill: 'var(--accent-observed)' },
                ];
                return (
                  <g key={s.seed}>
                    {bars.map((b, bi) => {
                      const h = (b.v / 100) * 178;
                      const x = gx + bi * 26;
                      return (
                        <g key={b.label}>
                          <rect x={x} y={230 - h} width={22} height={h} fill={b.fill} />
                          <text x={x + 11} y={Math.max(46, 224 - h)} textAnchor="middle" fontSize={8.5} fill="var(--ink)">
                            {Math.round(b.v)}%
                          </text>
                        </g>
                      );
                    })}
                    <text x={gx + 50} y={252} textAnchor="middle" fontSize={9.5} fill="var(--accent-observed)">{s.gain}</text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 480 270" role="img" aria-label="Paired seed transfer gain dumbbell plot">
              <text x={14} y={18} fontSize={9.5} letterSpacing="0.08em" fill="var(--ink-muted)">TRANSFER GAIN</text>
              {[0, 25, 50, 75, 100].map((pct) => {
                const x = 74 + (pct / 100) * 318;
                return (
                  <g key={pct}>
                    <line x1={x} y1={42} x2={x} y2={226} stroke="var(--rule)" />
                    <text x={x} y={246} textAnchor="middle" fontSize={9} fill="var(--ink-muted)">{pct}%</text>
                  </g>
                );
              })}
              {[
                ...SEEDS.map((s, idx) => ({ label: `Run ${idx + 1}`, a: s.singleNew, b: s.divNew, gain: s.gain })),
                { label: 'Mean', a: 4.84, b: 79.35, gain: '+74.5 pp' },
              ].map((r, i) => {
                const y = 66 + i * 44;
                const x1 = 74 + (r.a / 100) * 318;
                const x2 = 74 + (r.b / 100) * 318;
                return (
                  <g key={r.label}>
                    <text x={64} y={y + 4} textAnchor="end" fontSize={10} fill="var(--ink)">{r.label}</text>
                    <line x1={x1} y1={y} x2={x2} y2={y} stroke="var(--accent-observed)" strokeWidth={i === 3 ? 3.2 : 2} />
                    <circle cx={x1} cy={y} r={4.5} fill="var(--accent-prearrival)" />
                    <circle cx={x2} cy={y} r={5} fill="var(--accent-observed)" />
                    <text x={404} y={y + 4} fontSize={10} fill="var(--accent-observed)">{r.gain}</text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 480 270" role="img" aria-label="Training loss across 10,000 updates">
              <text x={14} y={18} fontSize={9.5} letterSpacing="0.08em" fill="var(--ink-muted)">TRAINING LOSS</text>
              {[0, 100, 250, 500].map((v) => {
                const y = 226 - (v / 500) * 180;
                return (
                  <g key={v}>
                    <line x1={46} y1={y} x2={458} y2={y} stroke="var(--rule)" />
                    <text x={40} y={y + 3.5} textAnchor="end" fontSize={9} fill="var(--ink-muted)">{v}</text>
                  </g>
                );
              })}
              {LOSS_TICKS.map((t) => {
                const x = 46 + (t.u / 10000) * 412;
                return <text key={t.u} x={x} y={246} textAnchor="middle" fontSize={9} fill="var(--ink-muted)">{t.label}</text>;
              })}
              <path d={pathFor(LOSS_SINGLE)} fill="none" stroke="var(--ink-muted)" strokeDasharray="4 3" strokeWidth={1.6} />
              <path d={pathFor(LOSS_DIV_12)} fill="none" stroke="var(--accent-prearrival)" strokeWidth={1.6} />
              <path d={pathFor(LOSS_DIV_13)} fill="none" stroke="var(--accent-observed)" strokeWidth={2} />
              <path d={pathFor(LOSS_DIV_14)} fill="none" stroke="var(--ink)" strokeWidth={1.6} />
            </svg>
          </div>

          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 480 270" role="img" aria-label="Unseen probe comparison">
              <text x={14} y={18} fontSize={9.5} letterSpacing="0.08em" fill="var(--ink-muted)">UNSEEN PROBES</text>
              {[0, 25, 50, 75, 100].map((pct) => {
                const x = 96 + (pct / 100) * 324;
                return (
                  <g key={pct}>
                    <line x1={x} y1={42} x2={x} y2={226} stroke="var(--rule)" />
                    <text x={x} y={246} textAnchor="middle" fontSize={9} fill="var(--ink-muted)">{pct}%</text>
                  </g>
                );
              })}
              {PROBES.map((p, idx) => {
                const y = 64 + idx * 54;
                const w1 = (p.single / 100) * 324;
                const w2 = (p.diverse / 100) * 324;
                return (
                  <g key={p.name}>
                    <text x={86} y={y + 15} textAnchor="end" fontSize={10} fill="var(--ink)">{p.name}</text>
                    <rect x={96} y={y} width={w1} height={10} fill="var(--ink-muted)" />
                    <text x={102 + w1} y={y + 9} fontSize={9.5} fill="var(--ink-muted)">{p.single}%</text>
                    <rect x={96} y={y + 14} width={w2} height={10} fill="var(--accent-observed)" />
                    <text x={102 + w2} y={y + 23} fontSize={9.5} fill="var(--accent-observed)">{p.diverse}%</text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      }
    />
  );
}
