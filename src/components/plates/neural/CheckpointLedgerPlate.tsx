import PlateSpreadFrame, { type PlateMeta } from '../PlateSpreadFrame';
import matrixData from '../../../data/neural-plates/checkpoint_matrix.json';
import { pct, type CheckpointMatrix, type CheckpointRow } from './plateData';

interface Props {
  plate: PlateMeta;
}

const data = matrixData as unknown as CheckpointMatrix;

function statusColor(status: CheckpointRow['status']): string {
  if (status === 'pass') return 'var(--accent-observed)';
  if (status === 'break') return 'var(--accent-prearrival)';
  if (status === 'baseline') return 'var(--accent-retained)';
  return 'var(--ink)';
}

function classShort(label: string): string {
  if (label.startsWith('2.')) return '2 · EMBEDDED';
  if (label.startsWith('3.')) return '3 · NON-METRIC';
  if (label.startsWith('4.')) return '4 · COLLAGE';
  return label.toUpperCase();
}

function regimeShort(row: CheckpointRow): string {
  if (row.family === 'house3_grid') return row.graph_scale.startsWith('4') ? 'HOUSE 3' : 'HOUSE 3';
  if (row.family === 'native_access_closures') return 'NATIVE';
  if (row.arm === 'diverse96') return 'DIVERSE-96';
  if (row.arm === 'single') return '1-PLAN';
  return 'PILOT';
}

function updates(value: number | null): string {
  if (value === null) return '—';
  if (value >= 10000) return '10K';
  if (value >= 1000) return `${value / 1000}K`;
  return String(value);
}

const ROW_H = 34;
const TOP = 180;

export default function CheckpointLedgerPlate({ plate }: Props) {
  const rows = data.checkpoints;
  const totalH = TOP + rows.length * ROW_H;

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <svg
          className="stage-svg"
          viewBox="0 0 1200 980"
          role="img"
          aria-labelledby="ledger-title ledger-desc"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <title id="ledger-title">Complete audited checkpoint ledger</title>
          <desc id="ledger-desc">
            Twenty-one audited TEM checkpoints indexed by run, regime, layout scale, updates,
            seed, validation recall, geometric class and stress boundary. Cyan glyphs mark passing
            structural transfer, scarlet marks breakdown regimes, slate marks short baselines.
          </desc>

          <text x="30" y="42" fontFamily="var(--font-serif)" fontSize="26" fill="var(--ink)">
            The Experiment Index
          </text>
          <text x="30" y="64" fontSize="9" fill="var(--ink-muted)" letterSpacing="1.3">
            COMPLETE AUDITED CHECKPOINT LEDGER · {data.counts.total} RUNS · VALIDATION SPLITS ONLY
          </text>
          <text x="1170" y="42" textAnchor="end" fontSize="9" fill="var(--ink-muted)" letterSpacing="1.2">
            {data.counts.pass} PASS · {data.counts.observed} OBSERVED · {data.counts.break} BREAK · {data.counts.baseline} BASELINE
          </text>
          <text x="1170" y="60" textAnchor="end" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">
            GEOMETRIC CLASS AUDIT · 2026-12-08
          </text>

          <line x1="30" y1="92" x2="1170" y2="92" stroke="var(--rule-strong)" strokeWidth="1" />

          <text x="30" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">NO.</text>
          <text x="58" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">RUN ID</text>
          <text x="310" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">REGIME</text>
          <text x="402" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">GRAPH SCALE</text>
          <text x="502" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">UPD</text>
          <text x="548" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">SEED</text>
          <text x="604" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">RECALL</text>
          <text x="664" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">TRANSFER</text>
          <text x="738" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">GEOMETRIC CLASS</text>
          <text x="834" y="112" fontSize="8" fill="var(--ink-muted)" letterSpacing="1">STRESS TEST / DEPTH BOUNDARY</text>

          <line x1="30" y1="122" x2="1170" y2="122" stroke="var(--rule)" strokeWidth="0.8" />
          <line x1="30" y1={TOP - 6} x2="1170" y2={TOP - 6} stroke="var(--rule-strong)" strokeWidth="0.8" />

          {rows.map((row, i) => {
            const y = TOP + i * ROW_H;
            const color = statusColor(row.status);
            const barW = row.validation_recall === null ? 0 : Math.max(1, row.validation_recall * 40);
            const boundary = row.boundary.length > 92 ? `${row.boundary.slice(0, 91)}…` : row.boundary;
            return (
              <g key={row.id}>
                <rect x="30" y={y - 12} width="2" height="24" fill={color} />
                <text x="30" y={y + 3} fontSize="8.5" fill="var(--ink-muted)">{String(i + 1).padStart(2, '0')}</text>
                <text x="58" y={y + 3} fontSize="9" fill="var(--ink)">{row.id}</text>
                <text x="310" y={y + 3} fontSize="8.5" fill="var(--ink-muted)">{regimeShort(row)}</text>
                <text x="402" y={y + 3} fontSize="8.5" fill="var(--ink-muted)">{row.graph_scale.replace(' rooms', 'R')}</text>
                <text x="502" y={y + 3} fontSize="9" fill="var(--ink)">{updates(row.updates)}</text>
                <text x="548" y={y + 3} fontSize="9" fill="var(--ink-muted)">{row.seed ?? '—'}</text>
                <text x="604" y={y + 3} fontSize="9" fill={color}>{pct(row.validation_recall)}</text>

                <line x1="666" y1={y - 1} x2="706" y2={y - 1} stroke="var(--rule)" strokeWidth="0.8" />
                <rect x="666" y={y - 6} width={barW} height="5" fill={color} />
                <line x1="666" y1={y - 3.5} x2="706" y2={y - 3.5} stroke="var(--rule)" strokeWidth="0.5" />
                <circle cx={666 + barW} cy={y - 3.5} r="1.8" fill={color} />

                <text x="738" y={y + 3} fontSize="8" fill={color} letterSpacing="0.5">{classShort(row.geometric_class)}</text>
                <text x="834" y={y - 2} fontSize="8" fill="var(--ink)">{row.stress_note}</text>
                <text x="834" y={y + 9} fontSize="7" fill="var(--ink-muted)">{boundary}</text>
                <line x1="30" y1={y + 16} x2="1170" y2={y + 16} stroke="var(--rule)" strokeWidth="0.5" />
              </g>
            );
          })}

          <line x1="30" y1={totalH} x2="1170" y2={totalH} stroke="var(--rule-strong)" strokeWidth="1" />

          <g transform={`translate(30 ${totalH + 24})`}>
            <rect x="0" y="-7" width="22" height="4" fill="var(--accent-observed)" />
            <text x="30" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.8">{data.legend.pass}</text>
            <rect x="250" y="-7" width="22" height="4" fill="var(--ink)" />
            <text x="280" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.8">{data.legend.observed}</text>
            <rect x="500" y="-7" width="22" height="4" fill="var(--accent-prearrival)" />
            <text x="530" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.8">{data.legend.break}</text>
            <rect x="720" y="-7" width="22" height="4" fill="var(--accent-retained)" />
            <text x="750" y="0" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.8">{data.legend.baseline}</text>
          </g>
          <text x="30" y={totalH + 48} fontSize="7.5" fill="var(--ink-muted)" letterSpacing="0.7">
            RECALL BASIS: VALIDATION P1 FOR STUDY 1 / IN-SCALE STRICT-NOVEL FOR HOUSE 3 / VALIDATION CLOSURE FOR NATIVE. NO SEALED TEST SPLIT WAS READ.
          </text>
        </svg>
      }
    />
  );
}
