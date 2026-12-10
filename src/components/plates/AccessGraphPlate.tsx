import { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import StageLoopToggle from './StageLoopToggle';
import { useInViewport } from '../../lib/useInViewport';

interface Props {
  plate: PlateMeta;
}

interface WalkStop {
  node: string;
  dwellMs: number;
  moveMs: number;
}

interface TimelineSegment extends WalkStop {
  dwellStart: number;
  moveStart: number;
  segEnd: number;
}

interface WalkState {
  stopIdx: number;
  fromNode: string;
  toNode: string | null;
  moving: boolean;
  moveProgress: number;
  dwellProgress: number;
  isPreReturnBeat: boolean;
  isComplete: boolean;
}

const NODES: Array<[string, string]> = [
  ['X', 'Exterior'],
  ['01', 'Vestibule'],
  ['02', 'Common'],
  ['03', 'Kitchen'],
  ['04', 'Hall'],
  ['05', 'Living'],
  ['06', 'Study'],
  ['07', 'West'],
  ['08', 'East'],
  ['09', 'Corridor'],
  ['10', 'Stair'],
  ['11', 'Service'],
  ['12', 'Court'],
  ['13', 'Store'],
  ['14', 'Office'],
  ['15', 'Studio'],
  ['16', 'Gate'],
];

const EDGES: Array<[string, string]> = [
  ['X', '01'], ['01', '02'], ['01', '04'], ['02', '03'], ['02', '05'], ['03', '11'],
  ['04', '05'], ['04', '09'], ['05', '06'], ['05', '08'], ['06', '09'], ['06', '10'],
  ['07', '09'], ['07', '10'], ['08', '12'], ['08', '15'], ['10', '13'], ['13', '14'],
  ['14', '16'], ['15', '16'], ['16', '12'], ['12', '11'], ['13', '15'],
];

const GRID_CELLS: Record<string, [number, number]> = {
  '07': [0, 0], '10': [1, 0], '13': [2, 0], '14': [3, 0],
  '09': [0, 1], '06': [1, 1], '15': [2, 1], '16': [3, 1],
  '04': [0, 2], '05': [1, 2], '08': [2, 2], '12': [3, 2],
  '01': [0, 3], '02': [1, 3], '03': [2, 3], '11': [3, 3],
  X: [0, 4],
};

const WALK_PLAN: WalkStop[] = [
  { node: 'X',  dwellMs: 520,  moveMs: 460 },
  { node: '01', dwellMs: 340,  moveMs: 440 },
  { node: '02', dwellMs: 320,  moveMs: 460 },
  { node: '05', dwellMs: 460,  moveMs: 460 },
  { node: '08', dwellMs: 360,  moveMs: 450 },
  { node: '12', dwellMs: 310,  moveMs: 470 },
  { node: '16', dwellMs: 350,  moveMs: 480 },
  { node: '15', dwellMs: 380,  moveMs: 470 },
  { node: '13', dwellMs: 340,  moveMs: 520 },
  { node: '14', dwellMs: 700,  moveMs: 480 },
  { node: '13', dwellMs: 260,  moveMs: 430 },
  { node: '10', dwellMs: 300,  moveMs: 440 },
  { node: '07', dwellMs: 380,  moveMs: 460 },
  { node: '09', dwellMs: 300,  moveMs: 460 },
  { node: '06', dwellMs: 380,  moveMs: 480 },
  { node: '05', dwellMs: 420,  moveMs: 480 },
  { node: '04', dwellMs: 640,  moveMs: 560 },
  { node: '01', dwellMs: 2200, moveMs: 0 },
];

const RING = new Set(['01|02', '02|05', '04|05', '01|04']);

const ADJ: Record<string, string[]> = Object.fromEntries(NODES.map((n) => [n[0], []]));
EDGES.forEach(([a, b]) => {
  ADJ[a].push(b);
  ADJ[b].push(a);
});

const POS: Record<string, [number, number]> = Object.fromEntries(
  Object.entries(GRID_CELLS).map(([id, [c, r]]) => [id, [110 + c * 116, 80 + r * 105]]),
);

const { SEGMENTS, TOTAL_MS } = (() => {
  const segs: TimelineSegment[] = [];
  let cursor = 0;
  for (const stop of WALK_PLAN) {
    const dwellStart = cursor;
    const moveStart = cursor + stop.dwellMs;
    const segEnd = moveStart + stop.moveMs;
    segs.push({ ...stop, dwellStart, moveStart, segEnd });
    cursor = segEnd;
  }
  return { SEGMENTS: segs, TOTAL_MS: cursor };
})();

const edgeKey = (a: string, b: string) => [a, b].sort().join('|');

function easeInOutCubic(u: number): number {
  const t = Math.max(0, Math.min(1, u));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerpPoint(a: [number, number], b: [number, number], t: number): [number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function evaluateWalk(timeMs: number): WalkState {
  const clamped = Math.max(0, Math.min(TOTAL_MS - 0.001, timeMs));
  for (let i = 0; i < SEGMENTS.length; i += 1) {
    const seg = SEGMENTS[i]!;
    if (clamped < seg.segEnd || i === SEGMENTS.length - 1) {
      const nextStop = WALK_PLAN[i + 1] ?? null;
      const inMove = seg.moveMs > 0 && clamped >= seg.moveStart && nextStop !== null;
      const moveProgress = inMove
        ? easeInOutCubic((clamped - seg.moveStart) / seg.moveMs)
        : 0;
      const dwellProgress = inMove
        ? 1
        : Math.max(0, Math.min(1, (clamped - seg.dwellStart) / Math.max(1, seg.dwellMs)));
      return {
        stopIdx: i,
        fromNode: seg.node,
        toNode: nextStop ? nextStop.node : null,
        moving: inMove,
        moveProgress,
        dwellProgress,
        isPreReturnBeat: !inMove && i === WALK_PLAN.length - 2,
        isComplete: i === WALK_PLAN.length - 1,
      };
    }
  }
  return {
    stopIdx: WALK_PLAN.length - 1,
    fromNode: WALK_PLAN[WALK_PLAN.length - 1]!.node,
    toNode: null,
    moving: false,
    moveProgress: 0,
    dwellProgress: 1,
    isPreReturnBeat: false,
    isComplete: true,
  };
}

function bfs(root: string) {
  const depths: Record<string, number> = { [root]: 0 };
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i];
    for (const v of ADJ[u]) {
      if (depths[v] === undefined) {
        depths[v] = depths[u] + 1;
        queue.push(v);
      }
    }
  }
  return depths;
}

export default function AccessGraphPlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewport(stageRef);

  const [simTimeMs, setSimTimeMs] = useState(TOTAL_MS - 1);
  const [paused, setPaused] = useState(false);
  const [showRing, setShowRing] = useState(true);
  const hasStartedRef = useRef(false);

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

    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      setSimTimeMs(0);
    }

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;
      setSimTimeMs((prev) => (prev + dt) % TOTAL_MS);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, paused]);

  const depthInfo = useMemo(() => bfs('X'), []);
  const maxDepth = useMemo(() => Math.max(...Object.values(depthInfo)), [depthInfo]);

  const justifiedLoc = useMemo(() => {
    const levels: Record<number, string[]> = {};
    NODES.forEach(([id]) => {
      const d = depthInfo[id];
      if (!levels[d]) levels[d] = [];
      levels[d].push(id);
    });
    const loc: Record<string, [number, number]> = {};
    Object.entries(levels).forEach(([lvl, ids]) => {
      const y = 532 - (maxDepth ? (Number(lvl) / maxDepth) * 430 : 0);
      ids
        .slice()
        .sort()
        .forEach((id, i) => {
          loc[id] = [55 + ((i + 1) * 492) / (ids.length + 1), y];
        });
    });
    return loc;
  }, [depthInfo, maxDepth]);

  const depthEdgePath = (a: string, b: string) => {
    const pa = justifiedLoc[a];
    const pb = justifiedLoc[b];
    if (depthInfo[a] === depthInfo[b]) {
      const midX = (pa[0] + pb[0]) / 2;
      return `M${pa[0]} ${pa[1]} Q${midX} ${pa[1] - 38} ${pb[0]} ${pb[1]}`;
    }
    return `M${pa[0]} ${pa[1]} L${pb[0]} ${pb[1]}`;
  };

  const depthEdgePoint = (a: string, b: string, t: number): [number, number] => {
    const pa = justifiedLoc[a];
    const pb = justifiedLoc[b];
    if (depthInfo[a] === depthInfo[b]) {
      const cx = (pa[0] + pb[0]) / 2;
      const cy = pa[1] - 38;
      const mt = 1 - t;
      return [
        mt * mt * pa[0] + 2 * mt * t * cx + t * t * pb[0],
        mt * mt * pa[1] + 2 * mt * t * cy + t * t * pb[1],
      ];
    }
    return lerpPoint(pa, pb, t);
  };

  const walk = useMemo(() => evaluateWalk(simTimeMs), [simTimeMs]);

  const visitedSet = useMemo(() => {
    const out = new Set<string>();
    for (let i = 0; i <= walk.stopIdx; i += 1) {
      out.add(WALK_PLAN[i]!.node);
    }
    if (walk.moving && walk.toNode && walk.moveProgress >= 0.92) {
      out.add(walk.toNode);
    }
    return out;
  }, [walk.stopIdx, walk.moving, walk.toNode, walk.moveProgress]);

  const walkedSet = useMemo(() => {
    const out = new Set<string>();
    for (let i = 1; i <= walk.stopIdx; i += 1) {
      out.add(edgeKey(WALK_PLAN[i - 1]!.node, WALK_PLAN[i]!.node));
    }
    return out;
  }, [walk.stopIdx]);

  const edgeStroke = (a: string, b: string) => {
    const k = edgeKey(a, b);
    if (walkedSet.has(k)) {
      return { stroke: 'var(--accent-observed)', width: 1.9, opacity: 0.78, dash: '' };
    }
    if (walk.isPreReturnBeat && k === '01|04') {
      return { stroke: 'var(--accent-prearrival)', width: 2.3, opacity: 1, dash: '4 4' };
    }
    if (showRing && RING.has(k)) {
      return { stroke: 'var(--accent-prearrival)', width: 1.8, opacity: 1, dash: '3 5' };
    }
    return { stroke: 'var(--rule-strong)', width: 1.15, opacity: 1, dash: '' };
  };

  const gridAgentPos = useMemo(() => {
    if (!walk.moving || !walk.toNode) return null;
    return lerpPoint(POS[walk.fromNode], POS[walk.toNode], walk.moveProgress);
  }, [walk.moving, walk.fromNode, walk.toNode, walk.moveProgress]);

  const treeAgentPos = useMemo(() => {
    if (!walk.moving || !walk.toNode) return null;
    return depthEdgePoint(walk.fromNode, walk.toNode, walk.moveProgress);
  }, [walk.moving, walk.fromNode, walk.toNode, walk.moveProgress, justifiedLoc, depthInfo]);

  const activeNode = !walk.moving ? walk.fromNode : null;
  const dwellStroke = walk.isPreReturnBeat ? 'var(--accent-prearrival)' : 'var(--accent-observed)';
  const dwellOpacity = 0.6 - 0.35 * walk.dwellProgress;

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <div ref={stageRef} className="stage-dual-svg">
          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 600 600" role="img" aria-label="17-node cardinal grid access graph">
              {EDGES.map(([a, b]) => {
                const st = edgeStroke(a, b);
                return (
                  <line
                    key={`${a}-${b}`}
                    x1={POS[a][0]}
                    y1={POS[a][1]}
                    x2={POS[b][0]}
                    y2={POS[b][1]}
                    stroke={st.stroke}
                    strokeWidth={st.width}
                    strokeOpacity={st.opacity}
                    strokeDasharray={st.dash || undefined}
                  />
                );
              })}

              {walk.moving && walk.toNode && gridAgentPos && (
                <line
                  x1={POS[walk.fromNode][0]}
                  y1={POS[walk.fromNode][1]}
                  x2={gridAgentPos[0]}
                  y2={gridAgentPos[1]}
                  stroke="var(--accent-observed)"
                  strokeWidth={2.6}
                />
              )}

              {NODES.map(([id]) => {
                const [x, y] = POS[id];
                const here = id === activeNode;
                const seen = visitedSet.has(id);
                const stroke = here ? 'var(--accent-observed)' : seen ? 'var(--ink)' : 'var(--ink-muted)';
                const fill = here ? 'var(--accent-observed)' : seen ? 'var(--surface-subtle)' : 'var(--bg)';
                return (
                  <g key={id}>
                    {here &&
                      (id === 'X' ? (
                        <circle
                          cx={x}
                          cy={y}
                          r={22 + 2.5 * walk.dwellProgress}
                          fill="none"
                          stroke={dwellStroke}
                          strokeWidth={1.1}
                          strokeOpacity={dwellOpacity}
                        />
                      ) : (
                        <rect
                          x={x - 36}
                          y={y - 24}
                          width={72}
                          height={48}
                          fill="none"
                          stroke={dwellStroke}
                          strokeWidth={1.1}
                          strokeOpacity={dwellOpacity}
                        />
                      ))}
                    {id === 'X' ? (
                      <circle cx={x} cy={y} r={18} fill={fill} stroke={stroke} strokeWidth={1.4} />
                    ) : (
                      <rect x={x - 32} y={y - 20} width={64} height={40} fill={fill} stroke={stroke} strokeWidth={1.2} />
                    )}
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize={10}
                      fill={here ? 'var(--cutout-bg)' : 'var(--ink)'}
                    >
                      {id === 'X' ? '×' : id}
                    </text>
                  </g>
                );
              })}

              {gridAgentPos && (
                <g>
                  <circle
                    cx={gridAgentPos[0]}
                    cy={gridAgentPos[1]}
                    r={8}
                    fill="none"
                    stroke="var(--accent-observed)"
                    strokeWidth={1.1}
                    strokeOpacity={0.55}
                  />
                  <circle cx={gridAgentPos[0]} cy={gridAgentPos[1]} r={4.5} fill="var(--accent-observed)" />
                </g>
              )}
            </svg>
          </div>

          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 600 600" role="img" aria-label="Justified topological depth graph">
              {Array.from({ length: maxDepth + 1 }, (_, d) => {
                const y = 532 - (maxDepth ? (d / maxDepth) * 430 : 0);
                return (
                  <line key={d} x1={28} y1={y} x2={575} y2={y} stroke="var(--rule)" strokeDasharray="3 6" />
                );
              })}

              {EDGES.map(([a, b]) => {
                const st = edgeStroke(a, b);
                return (
                  <path
                    key={`${a}-${b}`}
                    d={depthEdgePath(a, b)}
                    fill="none"
                    stroke={st.stroke}
                    strokeWidth={st.width}
                    strokeOpacity={st.opacity}
                    strokeDasharray={st.dash || undefined}
                  />
                );
              })}

              {walk.moving && walk.toNode && (
                <path
                  d={depthEdgePath(walk.fromNode, walk.toNode)}
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={1 - walk.moveProgress}
                  fill="none"
                  stroke="var(--accent-observed)"
                  strokeWidth={2.6}
                />
              )}

              {NODES.map(([id]) => {
                const [x, y] = justifiedLoc[id];
                const here = id === activeNode;
                const seen = visitedSet.has(id);
                return (
                  <g key={id}>
                    {here && (
                      <circle
                        cx={x}
                        cy={y}
                        r={(id === 'X' ? 21 : 19) + 3 * walk.dwellProgress}
                        fill="none"
                        stroke={dwellStroke}
                        strokeWidth={1.1}
                        strokeOpacity={dwellOpacity}
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={id === 'X' ? 17 : 15}
                      fill={here ? 'var(--accent-observed)' : seen ? 'var(--surface-subtle)' : 'var(--bg)'}
                      stroke={here ? 'var(--accent-observed)' : seen ? 'var(--ink)' : 'var(--ink-muted)'}
                      strokeWidth={1.3}
                    />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize={10}
                      fill={here ? 'var(--cutout-bg)' : 'var(--ink)'}
                    >
                      {id === 'X' ? '×' : id}
                    </text>
                  </g>
                );
              })}

              {treeAgentPos && (
                <g>
                  <circle
                    cx={treeAgentPos[0]}
                    cy={treeAgentPos[1]}
                    r={8}
                    fill="none"
                    stroke="var(--accent-observed)"
                    strokeWidth={1.1}
                    strokeOpacity={0.55}
                  />
                  <circle cx={treeAgentPos[0]} cy={treeAgentPos[1]} r={4.5} fill="var(--accent-observed)" />
                </g>
              )}
            </svg>
          </div>

          <StageLoopToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
        </div>
      }
      controls={
        <div className="ledger-btn-row">
          <button
            type="button"
            className="ledger-btn ledger-btn--alert"
            aria-pressed={showRing}
            onClick={() => setShowRing((v) => !v)}
          >
            THRESHOLDS
          </button>
        </div>
      }
    />
  );
}
