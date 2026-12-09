export interface Pt {
  x: number;
  y: number;
}

export interface GraphNode extends Pt {
  id: number;
  depth: number;
}

export interface GraphEdge {
  a: number;
  b: number;
  traversals: number;
  scored: number;
  hits: number;
  misses: number;
  cycle: boolean;
  status: 'loop' | 'break' | 'cycle' | 'base';
}

export interface PlateGraph {
  id: string;
  root: number;
  nodes: GraphNode[];
  edges: Array<[number, number]>;
  depths: number[];
  names: string[];
  viewBox: [number, number, number, number];
}

export interface LatentPanel {
  key: string;
  label: string;
  regime: string;
  geometric_class: string | null;
  validation_recall: number | null;
  source: string;
  coords: Array<[number, number]>;
  alignment_r2: number;
  mds_stress?: number;
  spearman_hop?: number;
  hit_rate: number | null;
  mean_p_true: number | null;
  target_hit?: boolean;
  target_p_true?: number;
  edges: GraphEdge[];
}

export interface LatentGeometry {
  graph: PlateGraph;
  assignment: number[];
  walk: { nodes: number[]; actions: number[]; cues: number[]; length: number; rooms_visited: number };
  panels: LatentPanel[];
}

export interface CrystallizationStep {
  t: number;
  node: number;
  from: number;
  to: number;
  action: number;
  true_cue: number;
  pred_cue: number;
  pred_node: number | null;
  p_true: number;
  entropy: number;
  hit: boolean;
  revisit: boolean;
  scored: boolean;
  m_frob: number;
  d_m_frob: number;
}

export interface CrystallizationCheckpoint {
  step: number;
  label: string;
  accuracy: number;
  mean_entropy: number;
  mean_p_true: number;
  m_frob_end: number;
  steps: CrystallizationStep[];
}

export interface TrainingCrystallization {
  model: {
    name: string;
    arm: string;
    seed: number;
    updates_retained: number[];
    earliest_retained_note: string;
  };
  graph: PlateGraph;
  walk: {
    query_id: string;
    nodes: number[];
    actions: number[];
    cues: number[];
    target_node: number;
    target_cue: number;
    origin_node: number;
    lag: number | null;
    length: number;
    split: string;
  };
  checkpoints: CrystallizationCheckpoint[];
}

export interface ThresholdHypothesis {
  cue: number;
  node: number | null;
  p: number;
}

export interface ThresholdArm {
  pred_cue: number;
  pred_node: number | null;
  p_max: number;
  p_true: number;
  entropy: number;
  hit: boolean;
  rank_true: number;
  top: ThresholdHypothesis[];
}

export interface ThresholdEntry {
  index: number;
  id: string;
  graph: PlateGraph;
  assignment: number[];
  path: {
    nodes: number[];
    actions: number[];
    origin_node: number;
    target_node: number;
    target_cue: number;
    lag: number | null;
    hop: number;
    length: number;
  };
  before: { single: ThresholdArm; diverse96: ThresholdArm };
  after: {
    revealed_cue: number;
    revealed_node: number;
    single_p_true_before: number;
    single_rank_before: number;
    diverse_p_true_before: number;
    diverse_rank_before: number;
    diverse_verified: boolean;
    single_verified: boolean;
  };
}

export interface ThresholdUncertainty {
  models: {
    single: { label: string; subtitle: string; validation_recall: number };
    diverse96: { label: string; subtitle: string; validation_recall: number };
  };
  thresholds: ThresholdEntry[];
}

export interface CheckpointRow {
  id: string;
  group: string;
  arm: string;
  family: string;
  graph_scale: string;
  updates: number | null;
  seed: number | null;
  validation_recall: number | null;
  recall_basis: string;
  geometric_class: string;
  class_index: number;
  stress_note: string;
  boundary: string;
  status: 'pass' | 'observed' | 'break' | 'baseline';
  n_actions: number | null;
  has_2d_coords: boolean;
}

export interface CheckpointMatrix {
  counts: { total: number; pass: number; observed: number; break: number; baseline: number };
  checkpoints: CheckpointRow[];
  legend: Record<string, string>;
}

export type Box = { x: number; y: number; w: number; h: number };

export function toBox(pt: Pt, box: Box, worldW = 100, worldH = 60): Pt {
  const scale = Math.min(box.w / worldW, box.h / worldH);
  const offsetX = box.x + (box.w - worldW * scale) / 2;
  const offsetY = box.y + (box.h - worldH * scale) / 2;
  return {
    x: offsetX + pt.x * scale,
    y: offsetY + pt.y * scale,
  };
}

export function shortClass(label: string): string {
  const idx = label.indexOf('.');
  return idx >= 0 ? label.slice(0, idx).trim() : label;
}

export function statusColor(status: string): string {
  if (status === 'loop') return 'var(--accent-observed)';
  if (status === 'break') return 'var(--accent-prearrival)';
  if (status === 'cycle') return 'var(--accent-retained)';
  return 'var(--rule-strong)';
}

export function pct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}
