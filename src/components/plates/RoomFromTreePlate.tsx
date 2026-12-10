import { useEffect, useMemo, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import StageLoopToggle from './StageLoopToggle';
import { parseRgbTuple, readThemePalette } from '../../lib/themeTokens';
import { useInViewport } from '../../lib/useInViewport';

interface Props {
  plate: PlateMeta;
}

interface Exit {
  to: number;
  threshold: boolean;
}

const G_PROTO = {
  depths: [0, 1, 2, 3, 3, 3, 2, 1, 2, 3, 3, 2, 3, 1, 2, 3, 3],
  edges: [
    { a: 0, b: 1, threshold: false }, { a: 0, b: 7, threshold: false }, { a: 0, b: 13, threshold: false },
    { a: 1, b: 2, threshold: false }, { a: 1, b: 6, threshold: false }, { a: 2, b: 3, threshold: false },
    { a: 2, b: 4, threshold: false }, { a: 2, b: 5, threshold: false }, { a: 3, b: 4, threshold: true },
    { a: 5, b: 9, threshold: true }, { a: 6, b: 8, threshold: true }, { a: 7, b: 8, threshold: false },
    { a: 7, b: 11, threshold: false }, { a: 7, b: 13, threshold: true }, { a: 8, b: 9, threshold: false },
    { a: 8, b: 10, threshold: false }, { a: 10, b: 12, threshold: true }, { a: 11, b: 12, threshold: false },
    { a: 11, b: 14, threshold: true }, { a: 13, b: 14, threshold: false }, { a: 14, b: 15, threshold: false },
    { a: 14, b: 16, threshold: false }, { a: 15, b: 16, threshold: true },
  ],
  adj: {
    0: [{ to: 1, threshold: false }, { to: 7, threshold: false }, { to: 13, threshold: false }],
    1: [{ to: 0, threshold: false }, { to: 2, threshold: false }, { to: 6, threshold: false }],
    2: [{ to: 1, threshold: false }, { to: 3, threshold: false }, { to: 4, threshold: false }, { to: 5, threshold: false }],
    3: [{ to: 2, threshold: false }, { to: 4, threshold: true }],
    4: [{ to: 2, threshold: false }, { to: 3, threshold: true }],
    5: [{ to: 2, threshold: false }, { to: 9, threshold: true }],
    6: [{ to: 1, threshold: false }, { to: 8, threshold: true }],
    7: [{ to: 0, threshold: false }, { to: 8, threshold: false }, { to: 11, threshold: false }, { to: 13, threshold: true }],
    8: [{ to: 7, threshold: false }, { to: 9, threshold: false }, { to: 10, threshold: false }, { to: 6, threshold: true }],
    9: [{ to: 8, threshold: false }, { to: 5, threshold: true }],
    10: [{ to: 8, threshold: false }, { to: 12, threshold: true }],
    11: [{ to: 7, threshold: false }, { to: 12, threshold: false }, { to: 14, threshold: true }],
    12: [{ to: 11, threshold: false }, { to: 10, threshold: true }],
    13: [{ to: 0, threshold: false }, { to: 14, threshold: false }, { to: 7, threshold: true }],
    14: [{ to: 13, threshold: false }, { to: 15, threshold: false }, { to: 16, threshold: false }, { to: 11, threshold: true }],
    15: [{ to: 14, threshold: false }, { to: 16, threshold: true }],
    16: [{ to: 14, threshold: false }, { to: 15, threshold: true }],
  } as Record<number, Exit[]>,
  glyphs: ['⊗', '▮', '▭', '▤', '◈', '∩', '⊤', '▥', '♣', '⊞', '▣', '▯', '◎', '♄', '◇', '∪', '≡'],
};

const N = G_PROTO.depths.length;
const P_DIM = 36;
const MOD_OF = Array.from({ length: P_DIM }, (_, i) => Math.floor(i / 12));

function computeArchGrid() {
  const layers = new Map<number, number[]>();
  G_PROTO.depths.forEach((d, i) => {
    const arr = layers.get(d) ?? [];
    arr.push(i);
    layers.set(d, arr);
  });
  const pos2d: Array<[number, number]> = new Array(N);
  for (const [d, nodes] of layers.entries()) {
    const n = nodes.length;
    nodes.forEach((id, idx) => {
      pos2d[id] = [(idx - (n - 1) / 2) * 1.45, d * 1.35];
    });
  }
  const iso = pos2d.map(([u, v]) => [380 + (u - v * 0.42) * 74, 408 - (v * 0.68 + u * 0.16) * 58] as [number, number]);
  const maxD = Math.max(...G_PROTO.depths);
  const tree: Array<[number, number]> = new Array(N);
  for (const [d, nodes] of layers.entries()) {
    const y = 192 - (d / maxD) * 168;
    const n = nodes.length;
    nodes.forEach((id, idx) => {
      tree[id] = [n === 1 ? 210 : 44 + (idx / (n - 1)) * 332, y];
    });
  }
  return { iso, tree };
}

const COORDS = computeArchGrid();

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCodes() {
  const rng = mulberry32(20261130);
  const rawG = Array.from({ length: N }, () => Array.from({ length: P_DIM }, () => rng() * 2 - 1));
  const diffuse = (arr: number[][], start: number, end: number, alpha: number) => {
    const next = arr.map((v) => v.slice());
    for (let u = 0; u < N; u++) {
      const nbrs = G_PROTO.adj[u].map((e) => e.to);
      for (let i = start; i < end; i++) {
        let avg = 0;
        for (const v of nbrs) avg += arr[v][i];
        avg /= nbrs.length;
        next[u][i] = (1 - alpha) * arr[u][i] + alpha * avg;
      }
    }
    return next;
  };
  let gCodes = diffuse(rawG, 0, 12, 0.55);
  gCodes = diffuse(gCodes, 0, 12, 0.45);
  gCodes = diffuse(gCodes, 12, 24, 0.28);
  gCodes = gCodes.map((vec) => {
    const norm = Math.hypot(...vec) || 1;
    return vec.map((v) => Math.max(-1, Math.min(1, (v / norm) * Math.sqrt(P_DIM) * 0.72)));
  });
  const xCodes = Array.from({ length: N }, () =>
    Array.from({ length: P_DIM }, () => {
      const u = rng();
      return u < 0.34 ? 0.95 : u < 0.68 ? -0.85 : 0;
    }),
  );
  return { gCodes, xCodes };
}

const CODES = buildCodes();
const zeroMatrix = () => Array.from({ length: P_DIM }, () => new Float32Array(P_DIM));
const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

function conjunctiveP(roomId: number, cueId: number) {
  const g = CODES.gCodes[roomId];
  const x = CODES.xCodes[cueId];
  const p = new Float32Array(P_DIM);
  for (let i = 0; i < P_DIM; i++) {
    const c = Math.max(-1, Math.min(1, g[i] * x[i] * 1.45));
    p[i] = c >= 0 ? c : 0.12 * c;
  }
  return p;
}

export default function RoomFromTreePlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hebbRef = useRef<HTMLCanvasElement | null>(null);
  const inView = useInViewport(stageRef);

  const [paused, setPaused] = useState(false);
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState<number[]>([0]);
  const [walked, setWalked] = useState<string[]>([]);
  const [memory, setMemory] = useState<Record<number, boolean>>({ 0: true });
  const [pendingExit, setPendingExit] = useState<Exit | null>(null);
  const [Mmat, setMmat] = useState(() => zeroMatrix());

  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const walkedSet = useMemo(() => new Set(walked), [walked]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPaused(true);
    }
  }, []);

  const resetWalk = () => {
    setCurrent(0);
    setVisited([0]);
    setWalked([]);
    setMemory({ 0: true });
    setPendingExit(null);
    setMmat(zeroMatrix());
  };

  useEffect(() => {
    if (paused || !inView) return;
    const isComplete = visited.length >= N && !pendingExit;
    const timer = window.setTimeout(
      () => {
        if (isComplete) {
          resetWalk();
          return;
        }
        if (pendingExit) {
          const ex = pendingExit;
          const pActual = conjunctiveP(ex.to, ex.to);
          const pHat = memory[ex.to] ? conjunctiveP(ex.to, ex.to) : new Float32Array(P_DIM);
          const nextM = Mmat.map((row) => new Float32Array(row));
          for (let r = 0; r < P_DIM; r++) {
            for (let c = 0; c < P_DIM; c++) {
              if (MOD_OF[r] > MOD_OF[c]) continue;
              const dw = 0.62 * (pActual[r] - pHat[r]) * pActual[c];
              nextM[r][c] = Math.max(-1, Math.min(1, 0.96 * nextM[r][c] + dw));
            }
          }
          setMmat(nextM);
          setWalked((w) => {
            const k = edgeKey(current, ex.to);
            return w.includes(k) ? w : [...w, k];
          });
          setVisited((v) => (v.includes(ex.to) ? v : [...v, ex.to]));
          setMemory((m) => ({ ...m, [ex.to]: true }));
          setCurrent(ex.to);
          setPendingExit(null);
          return;
        }
        const exits = G_PROTO.adj[current];
        const unvis = exits.filter((e) => !visitedSet.has(e.to));
        const pool = unvis.length ? unvis : exits;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        setPendingExit(pick);
      },
      isComplete ? 1800 : 720,
    );
    return () => window.clearTimeout(timer);
  }, [paused, inView, pendingExit, current, visitedSet, visited.length, Mmat, memory]);

  useEffect(() => {
    const canvas = hebbRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const palette = readThemePalette(canvas);
    const [bgR, bgG, bgB] = parseRgbTuple(palette.cutoutBg);
    const [obsR, obsG, obsB] = parseRgbTuple(palette.observed);
    const [preR, preG, preB] = parseRgbTuple(palette.prearrival);

    ctx.fillStyle = palette.cutoutBg;
    ctx.fillRect(0, 0, 224, 224);

    const cell = 6;
    const x0 = 4;
    const y0 = 4;
    for (let r = 0; r < P_DIM; r++) {
      for (let c = 0; c < P_DIM; c++) {
        if (MOD_OF[r] > MOD_OF[c]) continue;
        const v = Mmat[r][c];
        const mag = Math.min(1, Math.abs(v));
        if (mag < 0.03) {
          ctx.fillStyle = palette.rule;
        } else if (v > 0) {
          ctx.fillStyle = `rgb(${Math.round(bgR + mag * (obsR - bgR))},${Math.round(bgG + mag * (obsG - bgG))},${Math.round(bgB + mag * (obsB - bgB))})`;
        } else {
          ctx.fillStyle = `rgb(${Math.round(bgR + mag * (preR - bgR))},${Math.round(bgG + mag * (preG - bgG))},${Math.round(bgB + mag * (preB - bgB))})`;
        }
        ctx.fillRect(x0 + c * cell, y0 + r * cell, cell - 1, cell - 1);
      }
    }
    ctx.strokeStyle = palette.ruleStrong;
    ctx.strokeRect(x0, y0, P_DIM * cell, P_DIM * cell);
  }, [Mmat]);

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <div ref={stageRef} className="stage-dual-svg">
          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 760 470" role="img" aria-label="Isometric room assemblage from tree graph">
              {G_PROTO.edges.map((e, i) => {
                const k = edgeKey(e.a, e.b);
                const isW = walkedSet.has(k);
                const isP = pendingExit && edgeKey(current, pendingExit.to) === k;
                if (!isW && !isP) return null;
                const [x1, y1] = COORDS.iso[e.a];
                const [x2, y2] = COORDS.iso[e.b];
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isP && !isW ? 'var(--accent-prearrival)' : e.threshold ? 'var(--accent-observed)' : 'var(--ink)'}
                    strokeWidth={e.threshold ? 2.4 : 1.5}
                    strokeDasharray={isP && !isW ? '5 4' : undefined}
                  />
                );
              })}
              {COORDS.iso.map(([x, y], i) => {
                const seen = visitedSet.has(i);
                const isCur = i === current;
                const isPend = pendingExit?.to === i;
                if (!seen && !isPend) return null;
                return (
                  <g key={i}>
                    <polygon
                      points={`${x},${y - 18} ${x + 34},${y} ${x},${y + 18} ${x - 34},${y}`}
                      fill={isCur ? 'var(--accent-observed)' : 'var(--bg)'}
                      stroke={isPend ? 'var(--accent-prearrival)' : isCur ? 'var(--accent-observed)' : 'var(--ink)'}
                      strokeWidth={isCur || isPend ? 1.8 : 1.1}
                    />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fontSize={12}
                      fill={isCur ? 'var(--cutout-bg)' : 'var(--ink)'}
                    >
                      {memory[i] ? G_PROTO.glyphs[i] : '?'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="stage-panel">
            <svg className="stage-svg" viewBox="0 0 420 215" role="img" aria-label="Justified tree graph">
              {G_PROTO.edges.map((e, i) => {
                const k = edgeKey(e.a, e.b);
                const isW = walkedSet.has(k);
                const isP = pendingExit && edgeKey(current, pendingExit.to) === k;
                if (!isW && !isP) return null;
                const [x1, y1] = COORDS.tree[e.a];
                const [x2, y2] = COORDS.tree[e.b];
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isP && !isW ? 'var(--accent-prearrival)' : e.threshold ? 'var(--accent-observed)' : 'var(--ink)'}
                    strokeWidth={e.threshold ? 2.2 : 1.4}
                    strokeDasharray={isP && !isW ? '4 4' : undefined}
                  />
                );
              })}
              {COORDS.tree.map(([x, y], i) => {
                const seen = visitedSet.has(i);
                const isCur = i === current;
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r={isCur ? 6 : seen ? 4.2 : 2.8}
                    fill={isCur ? 'var(--accent-observed)' : 'var(--bg)'}
                    stroke={seen ? 'var(--ink)' : 'var(--rule-strong)'}
                    strokeWidth={1.2}
                  />
                );
              })}
            </svg>
            <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'center' }}>
              <canvas ref={hebbRef} width={224} height={224} style={{ width: '224px', height: '224px', imageRendering: 'pixelated' }} />
            </div>
          </div>

          <StageLoopToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
        </div>
      }
    />
  );
}
