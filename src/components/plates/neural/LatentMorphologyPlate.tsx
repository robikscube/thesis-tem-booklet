import PlateSpreadFrame, { type PlateMeta } from '../PlateSpreadFrame';
import latentData from '../../../data/neural-plates/latent_geometry.json';
import {
  pct,
  toBox,
  type LatentGeometry,
  type LatentPanel,
  type Pt,
} from './plateData';

interface Props {
  plate: PlateMeta;
}

const data = latentData as unknown as LatentGeometry;
const CELL_W = 288;
const PANEL_GAP = 6;
const GRAPH_BOX = { x: 20, y: 140, w: 250, h: 400 };

function edgeStroke(panel: LatentPanel, status: string): { stroke: string; dash?: string; width: number; opacity: number } {
  if (panel.key === 'evaluator') {
    return { stroke: 'var(--rule-strong)', width: 0.9, opacity: 0.9 };
  }
  if (status === 'loop') return { stroke: 'var(--accent-observed)', width: 1.5, opacity: 1 };
  if (status === 'break') return { stroke: 'var(--accent-prearrival)', width: 1.4, opacity: 1, dash: '4 3' };
  if (status === 'cycle') return { stroke: 'var(--accent-retained)', width: 0.7, opacity: 0.55, dash: '2 3' };
  return { stroke: 'var(--rule-strong)', width: 0.7, opacity: 0.6 };
}

function orthogonal(a: Pt, b: Pt): string {
  if (Math.abs(a.y - b.y) < 0.8) {
    return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  }
  const midX = (a.x + b.x) / 2;
  return `M ${a.x} ${a.y} L ${midX} ${a.y} L ${midX} ${b.y} L ${b.x} ${b.y}`;
}

function Panel({ panel, index, total }: { panel: LatentPanel; index: number; total: number }) {
  const x0 = 16 + index * (CELL_W + PANEL_GAP);
  const graph = data.graph;
  const box = { x: x0 + 24, y: GRAPH_BOX.y, w: GRAPH_BOX.w, h: GRAPH_BOX.h };
  const pos = (id: number): Pt => {
    const c = panel.coords[id];
    return toBox({ x: c[1], y: c[0] }, box, 60, 100);
  };
  const statusById = new Map<string, string>();
  for (const e of panel.edges) statusById.set(`${Math.min(e.a, e.b)}-${Math.max(e.a, e.b)}`, e.status);

  const returnOrigin = data.walk.nodes[data.walk.nodes.length - 2];
  const returnTarget = data.walk.nodes[data.walk.nodes.length - 1];
  const targetPos = pos(returnTarget);
  const returnHit = panel.target_hit;

  return (
    <g>
      <rect
        x={x0}
        y={54}
        width={CELL_W}
        height={700}
        fill="var(--bg)"
        stroke="var(--rule)"
        strokeWidth="1"
      />
      <text x={x0 + 14} y={78} fontSize="9" fill="var(--ink-muted)" letterSpacing="1.4">
        {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </text>
      <text x={x0 + CELL_W - 14} y={78} textAnchor="end" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="1">
        {panel.key === 'evaluator' ? 'EVALUATOR ONLY' : 'FROZEN CHECKPOINT'}
      </text>
      <text x={x0 + 14} y={104} fontSize="11" fill="var(--ink)" letterSpacing="0.7">
        {panel.label}
      </text>
      <text x={x0 + 14} y={122} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.5">
        {panel.geometric_class ? panel.geometric_class.toUpperCase() : 'AUTHORED ACCESS GRAPH · 17 ROOMS'}
      </text>

      <rect x={GRAPH_BOX.x + x0 - 14} y={GRAPH_BOX.y - 10} width={CELL_W - 12} height={GRAPH_BOX.h + 18} fill="none" stroke="var(--rule)" strokeWidth="0.7" />

      {/* edges */}
      {graph.edges.map(([a, b]) => {
        const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
        const status = statusById.get(key) ?? 'base';
        const style = edgeStroke(panel, status);
        const pa = pos(a);
        const pb = pos(b);
        const d = panel.key === 'evaluator' ? orthogonal(pa, pb) : `M ${pa.x} ${pa.y} L ${pb.x} ${pb.y}`;
        return (
          <path
            key={`e-${a}-${b}`}
            d={d}
            fill="none"
            stroke={style.stroke}
            strokeWidth={style.width}
            strokeDasharray={style.dash}
            opacity={style.opacity}
          />
        );
      })}

      {/* nodes */}
      {graph.nodes.map((node) => {
        const p = pos(node.id);
        const isTarget = node.id === returnTarget;
        const isOrigin = node.id === returnOrigin;
        if (panel.key === 'evaluator') {
          return (
            <g key={`n-${node.id}`}>
              <rect x={p.x - 11} y={p.y - 7} width="22" height="14" fill="var(--bg)" stroke={isTarget ? 'var(--ink)' : 'var(--rule-strong)'} strokeWidth={isTarget ? 1.4 : 0.9} />
              <text x={p.x} y={p.y + 3} textAnchor="middle" fontSize="7.5" fill="var(--ink)">
                {String(node.id).padStart(2, '0')}
              </text>
              <text x={p.x} y={p.y + 18} textAnchor="middle" fontSize="6" fill="var(--ink-muted)">
                {data.assignment[node.id]}
              </text>
            </g>
          );
        }
        const ringColor = isTarget
          ? returnHit
            ? 'var(--accent-observed)'
            : 'var(--accent-prearrival)'
          : isOrigin
            ? 'var(--ink)'
            : 'var(--ink-muted)';
        return (
          <g key={`n-${node.id}`}>
            {isTarget && (
              <rect
                x={p.x - 8}
                y={p.y - 8}
                width="16"
                height="16"
                fill="none"
                stroke={ringColor}
                strokeWidth="1.4"
              />
            )}
            <rect x={p.x - 3.2} y={p.y - 3.2} width="6.4" height="6.4" fill="var(--bg)" stroke={ringColor} strokeWidth="1" />
            <text x={p.x + 7} y={p.y + 3} fontSize="6.8" fill="var(--ink-muted)">
              {node.id}
            </text>
          </g>
        );
      })}

      {returnTarget !== undefined && (
        <text x={targetPos.x} y={targetPos.y - 13} textAnchor="middle" fontSize="6.5" fill={returnHit ? 'var(--accent-observed)' : 'var(--accent-prearrival)'} letterSpacing="0.6">
          RETURN
        </text>
      )}

      {/* footer metrics */}
      <line x1={x0 + 14} y1={568} x2={x0 + CELL_W - 14} y2={568} stroke="var(--rule)" strokeWidth="0.8" />
      {panel.key === 'evaluator' ? (
        <>
          <text x={x0 + 14} y={590} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">17 ROOMS · 23 LINKS</text>
          <text x={x0 + 14} y={607} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">DEPTH 0–3 · SCHEMATIC PLAN</text>
          <text x={x0 + 14} y={624} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">ROOM IDs + EVALUATOR CUE</text>
          <text x={x0 + 14} y={654} fontSize="8" fill="var(--ink-muted)" letterSpacing="0.5">CIRCULATION SHOWN AS</text>
          <text x={x0 + 14} y={668} fontSize="8" fill="var(--ink-muted)" letterSpacing="0.5">ORTHOGONAL CORRIDORS</text>
        </>
      ) : (
        <>
          <text x={x0 + 14} y={590} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">VALIDATION RECALL</text>
          <text x={x0 + CELL_W - 14} y={590} textAnchor="end" fontSize="11" fill="var(--ink)">{pct(panel.validation_recall)}</text>
          <text x={x0 + 14} y={607} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">MDS → PLAN R²</text>
          <text x={x0 + CELL_W - 14} y={607} textAnchor="end" fontSize="11" fill={panel.alignment_r2 >= 0.4 ? 'var(--accent-observed)' : 'var(--ink)'}>{panel.alignment_r2.toFixed(3)}</text>
          <text x={x0 + 14} y={624} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">HOP ρ</text>
          <text x={x0 + CELL_W - 14} y={624} textAnchor="end" fontSize="11" fill="var(--ink)">{panel.spearman_hop?.toFixed(3) ?? '—'}</text>
          <text x={x0 + 14} y={641} fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.7">FINAL RETURN p</text>
          <text x={x0 + CELL_W - 14} y={641} textAnchor="end" fontSize="11" fill={returnHit ? 'var(--accent-observed)' : 'var(--accent-prearrival)'}>
            {panel.target_p_true?.toFixed(3) ?? '—'}
          </text>
          <text x={x0 + 14} y={666} fontSize="7.5" fill="var(--ink-muted)" letterSpacing="0.5">
            MDS STRESS {panel.mds_stress?.toFixed(3) ?? '—'} · ALL-STEP HITS {pct(panel.hit_rate)}
          </text>
        </>
      )}
    </g>
  );
}

export default function LatentMorphologyPlate({ plate }: Props) {
  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <svg
          className="stage-svg"
          viewBox="0 0 1200 820"
          role="img"
          aria-labelledby="latent-title latent-desc"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <title id="latent-title">Evaluator plan and three latent projections of the same rooms</title>
          <desc id="latent-desc">
            Four equal columns show one evaluator access plan followed by three real g_t MDS
            projections from frozen TEM checkpoints. The same seventeen room IDs and twenty-three
            circulation edges appear in every panel.
          </desc>

          <text x="16" y="26" fontSize="10" fill="var(--ink-muted)" letterSpacing="1.6">
            MORPHOLOGICAL STRIP · ONE UNSEEN 17-ROOM PLAN · SAME WALK · SAME CUES
          </text>
          <text x="16" y="44" fontSize="9" fill="var(--ink-muted)" letterSpacing="1">
            VERIFIED LOOP EDGES (CYAN) · BROKEN OR AMBIGUOUS FOLDS (SCARLET) · UNACTIVATED GEOMETRY (SLATE)
          </text>

          {data.panels.map((panel, index) => (
            <Panel key={panel.key} panel={panel} index={index} total={data.panels.length} />
          ))}

          <g transform="translate(16 786)">
            <line x1="0" y1="0" x2="26" y2="0" stroke="var(--accent-observed)" strokeWidth="1.5" />
            <text x="34" y="3.5" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">VERIFIED RETURN LOOP</text>
            <line x1="235" y1="0" x2="261" y2="0" stroke="var(--accent-prearrival)" strokeWidth="1.4" strokeDasharray="4 3" />
            <text x="269" y="3.5" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">BROKEN / AMBIGUOUS FOLD</text>
            <line x1="500" y1="0" x2="526" y2="0" stroke="var(--accent-retained)" strokeWidth="0.8" strokeDasharray="2 3" />
            <text x="534" y="3.5" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">CYCLE NOT CLOSED ON THIS WALK</text>
            <line x1="790" y1="0" x2="816" y2="0" stroke="var(--rule-strong)" strokeWidth="0.9" />
            <text x="824" y="3.5" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8">TREE EDGE / UNSCORED FIRST VISIT</text>
          </g>
          <text x="1184" y="806" textAnchor="end" fontSize="8" fill="var(--ink-muted)" letterSpacing="0.8">
            {data.graph.id} · {data.walk.length} STEPS · {data.walk.rooms_visited} ROOMS
          </text>
        </svg>
      }
    />
  );
}
