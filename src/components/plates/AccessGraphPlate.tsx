import React, { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import { useInViewport } from '../../lib/useInViewport';

interface Props {
  plate: PlateMeta;
}

const NODES: Array<[string, string, string]> = [
  ['X', 'Exterior', 'Outside'],
  ['01', 'Vestibule', 'Vest.'],
  ['02', 'Common room', 'Common'],
  ['03', 'Kitchen', 'Kitchen'],
  ['04', 'Main hall', 'Hall'],
  ['05', 'Living', 'Living'],
  ['06', 'Study', 'Study'],
  ['07', 'West gallery', 'West gal.'],
  ['08', 'East gallery', 'East gal.'],
  ['09', 'Corridor', 'Corridor'],
  ['10', 'Stair', 'Stair'],
  ['11', 'Service', 'Service'],
  ['12', 'Courtyard', 'Court'],
  ['13', 'Store', 'Store'],
  ['14', 'Office', 'Office'],
  ['15', 'Studio', 'Studio'],
  ['16', 'Garden gate', 'Gate'],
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

const CUES = ['--', 18, 7, 39, 2, 25, 11, 31, 14, 44, 6, 28, 12, 3, 35, 20, 41];
const LOOP = ['X', '01', '02', '05', '04', '01'];
const RING = new Set(['01|02', '02|05', '04|05', '01|04']);

const NAMES = Object.fromEntries(NODES.map((n) => [n[0], n[1]]));
const SHORT = Object.fromEntries(NODES.map((n) => [n[0], n[2]]));
const ADJ: Record<string, string[]> = Object.fromEntries(NODES.map((n) => [n[0], []]));
EDGES.forEach(([a, b]) => {
  ADJ[a].push(b);
  ADJ[b].push(a);
});

const POS: Record<string, [number, number]> = Object.fromEntries(
  Object.entries(GRID_CELLS).map(([id, [c, r]]) => [id, [110 + c * 116, 80 + r * 105]]),
);

const edgeKey = (a: string, b: string) => [a, b].sort().join('|');

function directionOf(from: string, to: string): string {
  const [a, b] = GRID_CELLS[from];
  const [c, d] = GRID_CELLS[to];
  const dx = c - a;
  const dy = d - b;
  return dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : 'N';
}

function bfs(root: string) {
  const depths: Record<string, number> = { [root]: 0 };
  const parents: Record<string, string> = {};
  const queue = [root];
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i];
    for (const v of ADJ[u]) {
      if (depths[v] === undefined) {
        depths[v] = depths[u] + 1;
        parents[v] = u;
        queue.push(v);
      }
    }
  }
  return { depths, parents };
}

function shortest(from: string, to: string): string[] {
  const res = bfs(from);
  if (res.depths[to] === undefined) return [];
  const path = [to];
  while (path[0] !== from) path.unshift(res.parents[path[0]]);
  return path;
}

export default function AccessGraphPlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewport(stageRef);

  const [labels, setLabels] = useState<'names' | 'cues'>('names');
  const [root, setRoot] = useState<'X' | '02' | '09'>('X');
  const [mode, setMode] = useState<'walk' | 'route'>('walk');
  const [current, setCurrent] = useState('X');
  const [history, setHistory] = useState<string[]>(['X']);
  const [visited, setVisited] = useState<string[]>(['X']);
  const [walked, setWalked] = useState<string[]>([]);
  const [showRing, setShowRing] = useState(false);
  const [route, setRoute] = useState<string[] | null>(null);
  const [replayQueue, setReplayQueue] = useState<string[] | null>(null);
  const [message, setMessage] = useState('Select connected node');

  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const walkedSet = useMemo(() => new Set(walked), [walked]);
  const depthInfo = useMemo(() => bfs(root).depths, [root]);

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

  const moveTo = (id: string) => {
    setCurrent((prev) => {
      if (!ADJ[prev].includes(id)) return prev;
      const act = directionOf(prev, id);
      setVisited((v) => (v.includes(id) ? v : [...v, id]));
      setWalked((w) => {
        const k = edgeKey(prev, id);
        return w.includes(k) ? w : [...w, k];
      });
      setHistory((h) => [...h, id]);
      setRoute(null);
      setMessage(`${act} / ${NAMES[id]} · untrained`);
      return id;
    });
  };

  useEffect(() => {
    if (!replayQueue || !inView) return;
    if (replayQueue.length === 0) {
      setReplayQueue(null);
      setMessage('Return by new edge / scripted');
      return;
    }
    const timer = window.setTimeout(() => {
      const [next, ...rest] = replayQueue;
      moveTo(next);
      setReplayQueue(rest);
    }, 520);
    return () => window.clearTimeout(timer);
  }, [replayQueue, inView]);

  const startReplay = (path: string[]) => {
    if (path.length < 2) return;
    setCurrent(path[0]);
    setVisited([path[0]]);
    setWalked([]);
    setHistory([path[0]]);
    setRoute(null);
    setMessage('Scripted path / no TEM inference');
    setReplayQueue(path.slice(1));
  };

  const handleChoose = (id: string) => {
    if (replayQueue) return;
    if (mode === 'route') {
      const r = shortest(current, id);
      setRoute(r);
      setMessage(r.length > 1 ? `Route: ${r.join(' → ')} (BFS / not TEM)` : 'Select another destination');
      return;
    }
    if (!ADJ[current].includes(id)) {
      setMessage(id === current ? 'Already at node' : `No direct passage to ${NAMES[id]}`);
      return;
    }
    moveTo(id);
  };

  const edgeStroke = (a: string, b: string) => {
    const k = edgeKey(a, b);
    if (route && route.some((v, i) => i > 0 && edgeKey(route[i - 1], v) === k)) {
      return { stroke: 'var(--accent-prearrival)', width: 2.2, dash: '4 4' };
    }
    if (walkedSet.has(k)) {
      return { stroke: 'var(--accent-observed)', width: 2.2, dash: '' };
    }
    if (showRing && RING.has(k)) {
      return { stroke: 'var(--accent-prearrival)', width: 1.8, dash: '3 5' };
    }
    return { stroke: 'var(--rule-strong)', width: 1.2, dash: '' };
  };

  const resetAll = () => {
    setReplayQueue(null);
    setCurrent('X');
    setHistory(['X']);
    setVisited(['X']);
    setWalked([]);
    setRoute(null);
    setMessage('Walk reset · reference graph visible');
  };

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div ref={stageRef} className="stage-dual-svg">
          <div className="stage-panel">
            <div className="stage-panel__head">
              <span>Grid / Nodes</span>
              <span>N / E / S / W Only</span>
            </div>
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
                    strokeDasharray={st.dash || undefined}
                  />
                );
              })}
              {NODES.map(([id, , short], idx) => {
                const [x, y] = POS[id];
                const here = id === current;
                const seen = visitedSet.has(id);
                const labelText = labels === 'names' ? short : `c${String(CUES[idx]).padStart(2, '0')}`;
                const stroke = here ? 'var(--accent-observed)' : seen ? 'var(--ink)' : 'var(--ink-muted)';
                const fill = here ? 'var(--accent-observed)' : seen ? 'var(--surface-subtle)' : 'var(--bg)';
                return (
                  <g
                    key={id}
                    onClick={() => handleChoose(id)}
                    style={{ cursor: 'pointer' }}
                  >
                    {id === 'X' ? (
                      <circle cx={x} cy={y} r={18} fill={fill} stroke={stroke} strokeWidth={1.4} />
                    ) : (
                      <rect x={x - 38} y={y - 24} width={76} height={48} fill={fill} stroke={stroke} strokeWidth={1.2} />
                    )}
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize={10}
                      fill={here ? 'var(--cutout-bg)' : 'var(--ink)'}
                    >
                      {id === 'X' ? '×' : labelText}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="stage-panel">
            <div className="stage-panel__head">
              <span>Graph / Depth</span>
              <span>From {NAMES[root]}</span>
            </div>
            <svg className="stage-svg" viewBox="0 0 600 600" role="img" aria-label="Justified topological depth graph">
              {Array.from({ length: maxDepth + 1 }, (_, d) => {
                const y = 532 - (maxDepth ? (d / maxDepth) * 430 : 0);
                return (
                  <g key={d}>
                    <line x1={28} y1={y} x2={575} y2={y} stroke="var(--rule)" strokeDasharray="3 6" />
                    <text x={10} y={y + 4} fontSize={10} fill="var(--ink-muted)">
                      D{d}
                    </text>
                  </g>
                );
              })}
              {EDGES.map(([a, b]) => {
                const pa = justifiedLoc[a];
                const pb = justifiedLoc[b];
                const same = depthInfo[a] === depthInfo[b];
                const mid = (pa[0] + pb[0]) / 2;
                const dPath = same
                  ? `M${pa[0]} ${pa[1]} Q${mid} ${pa[1] - 38} ${pb[0]} ${pb[1]}`
                  : `M${pa[0]} ${pa[1]} L${pb[0]} ${pb[1]}`;
                const st = edgeStroke(a, b);
                return (
                  <path
                    key={`${a}-${b}`}
                    d={dPath}
                    fill="none"
                    stroke={st.stroke}
                    strokeWidth={st.width}
                    strokeDasharray={st.dash || undefined}
                  />
                );
              })}
              {NODES.map(([id, , short]) => {
                const [x, y] = justifiedLoc[id];
                const here = id === current;
                const seen = visitedSet.has(id);
                return (
                  <g key={id} onClick={() => handleChoose(id)} style={{ cursor: 'pointer' }}>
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
                    <text x={x} y={y - 21} textAnchor="middle" fontSize={8.5} fill="var(--ink-muted)">
                      {short}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      }
      controls={
        <>
          <span className="ledger-group-label">Labels &amp; Origin</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={labels === 'names'} onClick={() => setLabels('names')}>ROOMS</button>
            <button type="button" className="ledger-btn" aria-pressed={labels === 'cues'} onClick={() => setLabels('cues')}>CUES</button>
            <button type="button" className="ledger-btn" aria-pressed={root === 'X'} onClick={() => setRoot('X')}>EXT</button>
            <button type="button" className="ledger-btn" aria-pressed={root === '02'} onClick={() => setRoot('02')}>COMMON</button>
            <button type="button" className="ledger-btn" aria-pressed={root === '09'} onClick={() => setRoot('09')}>CORRIDOR</button>
          </div>

          <span className="ledger-group-label">Controller Mode &amp; Actions</span>
          <div className="ledger-btn-row">
            <button type="button" className="ledger-btn" aria-pressed={mode === 'walk'} onClick={() => { setMode('walk'); setRoute(null); }}>WALK</button>
            <button type="button" className="ledger-btn" aria-pressed={mode === 'route'} onClick={() => { setMode('route'); setRoute(null); }}>ROUTE (BFS)</button>
            <button type="button" className="ledger-btn" onClick={() => startReplay(LOOP)} disabled={Boolean(replayQueue)}>REPLAY LOOP</button>
            <button type="button" className="ledger-btn" aria-pressed={showRing} onClick={() => setShowRing((v) => !v)}>LOOP EDGE</button>
            <button type="button" className="ledger-btn" onClick={() => route && startReplay(route)} disabled={!route || route.length < 2 || Boolean(replayQueue)}>FOLLOW</button>
            <button type="button" className="ledger-btn" onClick={resetAll}>RESET</button>
          </div>

          <span className="ledger-group-label">Legal Exits from {NAMES[current]}</span>
          <div className="ledger-btn-row">
            {ADJ[current].slice().sort().map((nid) => (
              <button
                key={nid}
                type="button"
                className="ledger-btn"
                disabled={Boolean(replayQueue)}
                onClick={() => handleChoose(nid)}
              >
                {directionOf(current, nid)}:{nid}
              </button>
            ))}
          </div>
        </>
      }
      telemetry={
        <>
          <div className="ledger-kv__row">
            <dt>At</dt>
            <dd>{NAMES[current]} (D{depthInfo[current]})</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Visited</dt>
            <dd>{visited.length} / {NODES.length}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Status</dt>
            <dd>{message}</dd>
          </div>
          <div className="ledger-kv__row">
            <dt>Trace</dt>
            <dd>{history.slice(-8).join('→')}</dd>
          </div>
        </>
      }
    />
  );
}
