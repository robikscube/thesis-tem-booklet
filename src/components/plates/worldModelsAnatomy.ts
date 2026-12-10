import {
  depthOf,
  fitProjection,
  iso,
  pathOf,
  ring,
  segment,
  type Flat,
  type LineTone,
  type Point3,
  type Projection,
} from '../../lib/iso-kit';

export const VIEW_WIDTH = 520;
export const VIEW_HEIGHT = 320;
export const CYCLE_MS = 12000;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function bounds8(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): Point3[] {
  const out: Point3[] = [];
  for (const x of [x0, x1]) {
    for (const y of [y0, y1]) {
      for (const z of [z0, z1]) out.push([x, y, z]);
    }
  }
  return out;
}

// ==================== 01 · VIDEO GENERATIVE (2D FRAME ROLLOUT + DRIFT) ====================
export interface VideoFrameItem {
  key: string;
  outline: string;
  className: string;
  noiseDots: Flat[];
  interiorLines: Array<{ d: string; tone: LineTone; dashed?: boolean }>;
  driftShape?: string;
  patchLines?: string;
}

export interface VideoFramesScene {
  timeAxis: string;
  timeArrow: string;
  contextBracket: string;
  frames: VideoFrameItem[];
}

const VIDEO_PROJECTION: Projection = fitProjection(
  bounds8(-106, 108, -40, 40, -38, 34),
  VIEW_WIDTH,
  VIEW_HEIGHT,
  { pad: 24, azimuth: 56, elevation: 24 },
);

export function buildVideoFramesScene(u: number): VideoFramesScene {
  const P = VIDEO_PROJECTION;
  const norm = ((u % 1) + 1) % 1;
  const driftPhase = smoothstep(0.55, 0.82, norm) * (1 - smoothstep(0.94, 1.0, norm));
  const panShift = Math.sin(norm * Math.PI * 2) * 3.5;

  const xs = [-88, -53, -18, 17, 52, 87];
  const hw = 34;
  const hh = 27;

  const frames: VideoFrameItem[] = xs.map((x, idx) => {
    const corners: Point3[] = [
      [x, -hw, hh],
      [x, hw, hh],
      [x, hw, -hh],
      [x, -hw, -hh],
    ];
    const outline = pathOf(
      corners.map((pt) => iso(pt, P)),
      true,
    );

    const frameAt = (fy: number, fz: number): Flat => iso([x, fy, fz], P);

    // Back 2 frames (forgotten outside context window): dissolving stipple noise
    if (idx < 2) {
      const noiseDots: Flat[] = [];
      const count = idx === 0 ? 14 : 22;
      for (let d = 0; d < count; d += 1) {
        const py = (hash01(idx * 41 + d * 7 + Math.floor(norm * 12)) - 0.5) * (hw * 1.65);
        const pz = (hash01(idx * 67 + d * 13 + Math.floor(norm * 12)) - 0.5) * (hh * 1.65);
        noiseDots.push(frameAt(py, pz));
      }
      return {
        key: `vf-${idx}`,
        outline,
        className: 'wm-frame-plane--faint',
        noiseDots,
        interiorLines: [
          {
            d: pathOf([frameAt(-10, -16), frameAt(-10, 8), frameAt(10, 8), frameAt(10, -16)]),
            tone: 'faint',
            dashed: true,
          },
        ],
      };
    }

    // Middle 3 frames (inside sliding context window): coherent 1-point corridor + doorway
    const camY = (idx - 3) * 2.2 + panShift * 0.45;
    const archW = 10;
    const archH = 11;
    const archPts: Flat[] = [
      frameAt(camY - archW, -hh + 6),
      frameAt(camY - archW, archH - 4),
      frameAt(camY - archW * 0.6, archH + 3),
      frameAt(camY + archW * 0.6, archH + 3),
      frameAt(camY + archW, archH - 4),
      frameAt(camY + archW, -hh + 6),
    ];

    const interiorLines: Array<{ d: string; tone: LineTone; dashed?: boolean }> = [
      // Perspective ceiling/floor receding lines
      {
        d: pathOf([frameAt(-hw, hh), frameAt(camY - 17, 15)]),
        tone: 'faint',
      },
      {
        d: pathOf([frameAt(hw, hh), frameAt(camY + 17, 15)]),
        tone: 'faint',
      },
      {
        d: pathOf([frameAt(-hw, -hh), frameAt(camY - 17, -hh + 6)]),
        tone: 'faint',
      },
      {
        d: pathOf([frameAt(hw, -hh), frameAt(camY + 17, -hh + 6)]),
        tone: 'faint',
      },
      // Inner room back wall rectangle
      {
        d: pathOf(
          [
            frameAt(camY - 17, -hh + 6),
            frameAt(camY - 17, 15),
            frameAt(camY + 17, 15),
            frameAt(camY + 17, -hh + 6),
          ],
          true,
        ),
        tone: idx === 5 ? 'lo' : 'mid',
      },
    ];

    if (idx < 5) {
      interiorLines.push({
        d: pathOf(archPts, true),
        tone: 'hi',
      });
      return {
        key: `vf-${idx}`,
        outline,
        className: 'wm-frame-plane',
        noiseDots: [],
        interiorLines,
      };
    }

    // Active generated frame (t+1): ghost of true doorway + scarlet drifted/relocated doorway
    interiorLines.push({
      d: pathOf(archPts, true),
      tone: 'lo',
      dashed: true,
    });

    const shiftY = -10.5 * (0.45 + 0.55 * driftPhase);
    const shiftZ = 3.5 * driftPhase;
    const driftedDoor: Flat[] = [
      frameAt(camY + shiftY - 8, -hh + 6),
      frameAt(camY + shiftY - 8, archH - 2 + shiftZ),
      frameAt(camY + shiftY + 8, archH - 2 + shiftZ),
      frameAt(camY + shiftY + 8, -hh + 6),
    ];

    // Subtle pixel-patch rollout grid along leading edge
    const patchSegs: string[] = [];
    for (let r = 0; r < 4; r += 1) {
      const pz = -18 + r * 11;
      patchSegs.push(pathOf([frameAt(hw - 10, pz), frameAt(hw, pz)]));
    }
    for (let c = 0; c < 2; c += 1) {
      const py = hw - 10 + c * 5;
      patchSegs.push(pathOf([frameAt(py, -22), frameAt(py, 22)]));
    }

    return {
      key: `vf-${idx}`,
      outline,
      className: 'wm-frame-plane--alert',
      noiseDots: [],
      interiorLines,
      driftShape: pathOf(driftedDoor, true),
      patchLines: patchSegs.join(''),
    };
  });

  const timeAxis = segment([-102, 0, -36], [104, 0, -36], P);
  const timeArrow = pathOf(
    [iso([98, -4, -36], P), iso([104, 0, -36], P), iso([98, 4, -36], P)],
    false,
  );
  const contextBracket = pathOf(
    [
      iso([-26, 0, -33], P),
      iso([-26, 0, -36], P),
      iso([60, 0, -36], P),
      iso([60, 0, -33], P),
    ],
    false,
  );

  return { timeAxis, timeArrow, contextBracket, frames };
}

// ==================== 02 · 3D GAUSSIAN SPLATTING (SOFT COLORED BLOBS + ORBITING FRUSTUM) ====================
export interface SplatBlob {
  key: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  depth: number;
  colorGroup: 1 | 2 | 3 | 4 | 5;
}

export interface GaussianSplatScene {
  axes: string;
  axisTicks: string;
  blobs: SplatBlob[];
  frustumLines: string;
  frustumPlane: string;
  frustumApex: Flat;
}

const GS_PROJECTION: Projection = fitProjection(
  bounds8(-68, 68, -68, 68, -32, 44),
  VIEW_WIDTH,
  VIEW_HEIGHT,
  { pad: 24, azimuth: 42, elevation: 30 },
);

interface RawSplat3D {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rot: number;
  colorGroup: 1 | 2 | 3 | 4 | 5;
}

const STATIC_SPLATS_3D: RawSplat3D[] = (() => {
  const out: RawSplat3D[] = [];

  // 1. Left architectural wall + arched doorway (warm terracotta 1 & ochre 4)
  for (let i = 0; i < 48; i += 1) {
    const y = -40 + hash01(i * 11.3) * 80;
    const z = -22 + hash01(i * 17.7) * 54;
    if (Math.abs(y - 4) < 11 && z < 8) continue;
    out.push({
      x: -40 + (hash01(i * 5.1) - 0.5) * 4,
      y,
      z,
      rx: 10 + hash01(i * 19.1) * 9,
      ry: 5.5 + hash01(i * 23.3) * 4.5,
      rot: -28 + (hash01(i * 31.7) - 0.5) * 35,
      colorGroup: i % 3 === 0 ? 4 : 1,
    });
  }

  // 2. Back-right wall + window aperture (cobalt blue 2 & sage teal 3)
  for (let i = 0; i < 48; i += 1) {
    const x = -38 + hash01(i * 13.7 + 200) * 80;
    const z = -22 + hash01(i * 29.3 + 200) * 54;
    if (x > -8 && x < 18 && z > -4 && z < 18) continue;
    out.push({
      x,
      y: -40 + (hash01(i * 7.3 + 200) - 0.5) * 4,
      z,
      rx: 10 + hash01(i * 37.1 + 200) * 9,
      ry: 5.5 + hash01(i * 41.9 + 200) * 4.5,
      rot: 26 + (hash01(i * 43.3 + 200) - 0.5) * 35,
      colorGroup: i % 3 === 0 ? 3 : 2,
    });
  }

  // 3. Ground floor splat field (sage teal 3, ochre 4, muted violet 5)
  for (let i = 0; i < 36; i += 1) {
    const x = -36 + hash01(i * 19.9 + 400) * 74;
    const y = -36 + hash01(i * 23.1 + 400) * 74;
    out.push({
      x,
      y,
      z: -24 + (hash01(i * 3.7 + 400) - 0.5) * 2.5,
      rx: 11 + hash01(i * 47.3 + 400) * 8,
      ry: 4.5 + hash01(i * 53.1 + 400) * 4,
      rot: (hash01(i * 59.9 + 400) - 0.5) * 50,
      colorGroup: i % 3 === 0 ? 5 : i % 2 === 0 ? 3 : 4,
    });
  }

  // 4. Central sculptural volume / threshold mass (1, 2, 4, 5)
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const r = 4 + hash01(i * 61.1 + 600) * 11;
    out.push({
      x: 8 + Math.cos(a) * r,
      y: 10 + Math.sin(a) * r,
      z: -14 + hash01(i * 67.3 + 600) * 26,
      rx: 8.5 + hash01(i * 71.7 + 600) * 6,
      ry: 5.5 + hash01(i * 73.9 + 600) * 4.5,
      rot: (hash01(i * 79.1 + 600) - 0.5) * 80,
      colorGroup: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
    });
  }

  return out;
})();

const PRECOMPUTED_SPLATS: SplatBlob[] = STATIC_SPLATS_3D.map((sp, idx) => {
  const [cx, cy] = iso([sp.x, sp.y, sp.z], GS_PROJECTION);
  return {
    key: `gsb-${idx}`,
    cx,
    cy,
    rx: sp.rx,
    ry: sp.ry,
    rot: sp.rot,
    depth: depthOf([sp.x, sp.y, sp.z], GS_PROJECTION),
    colorGroup: sp.colorGroup,
  };
}).sort((a, b) => a.depth - b.depth);

const GS_AXES = (() => {
  const P = GS_PROJECTION;
  const origin: Point3 = [-48, -48, -26];
  const axes =
    segment(origin, [58, -48, -26], P) +
    segment(origin, [-48, 58, -26], P) +
    segment(origin, [-48, -48, 44], P);

  const ticks: string[] = [];
  for (let s = -24; s <= 48; s += 24) {
    ticks.push(segment([s, -48, -26], [s, -44, -26], P));
    ticks.push(segment([-48, s, -26], [-44, s, -26], P));
  }
  for (let z = -2; z <= 38; z += 20) {
    ticks.push(segment([-48, -48, z], [-44, -48, z], P));
  }
  return { axes, axisTicks: ticks.join('') };
})();

export function buildGaussianSplatScene(u: number): GaussianSplatScene {
  const P = GS_PROJECTION;
  const orbit = u * Math.PI * 2 + 0.65;
  const camR = 62;
  const camZ = 14 + Math.sin(orbit * 2) * 6;
  const apex3: Point3 = [Math.cos(orbit) * camR, Math.sin(orbit) * camR, camZ];
  const target3: Point3 = [0, 0, -2];

  // Construct frustum image plane perpendicular to view ray
  const dx = target3[0] - apex3[0];
  const dy = target3[1] - apex3[1];
  const dz = target3[2] - apex3[2];
  const dist = Math.hypot(dx, dy, dz) || 1;
  const fx = dx / dist;
  const fy = dy / dist;
  const fz = dz / dist;

  // Horizontal right vector (cross forward with +z)
  const rLen = Math.hypot(fy, -fx) || 1;
  const rx = fy / rLen;
  const ry = -fx / rLen;
  const ux = fy * 0 - fz * ry;
  const uy = fz * rx - fx * 0;
  const uz = fx * ry - fy * rx;

  const pDist = 20;
  const pw = 11;
  const ph = 7.5;
  const center3: Point3 = [apex3[0] + fx * pDist, apex3[1] + fy * pDist, apex3[2] + fz * pDist];
  const imgCorners3: Point3[] = [
    [center3[0] - rx * pw + ux * ph, center3[1] - ry * pw + uy * ph, center3[2] + uz * ph],
    [center3[0] + rx * pw + ux * ph, center3[1] + ry * pw + uy * ph, center3[2] + uz * ph],
    [center3[0] + rx * pw - ux * ph, center3[1] + ry * pw - uy * ph, center3[2] - uz * ph],
    [center3[0] - rx * pw - ux * ph, center3[1] - ry * pw - uy * ph, center3[2] - uz * ph],
  ];

  const apexFlat = iso(apex3, P);
  const cornersFlat = imgCorners3.map((pt) => iso(pt, P));
  const frustumPlane = pathOf(cornersFlat, true);
  const frustumLines = cornersFlat.map((c) => pathOf([apexFlat, c])).join('');

  return {
    axes: GS_AXES.axes,
    axisTicks: GS_AXES.axisTicks,
    blobs: PRECOMPUTED_SPLATS,
    frustumLines,
    frustumPlane,
    frustumApex: apexFlat,
  };
}

// ==================== 03 · JEPA (PIXEL PATCH -> ENCODER FUNNEL -> CURVED LATENT MANIFOLD) ====================
export interface ManifoldQuad {
  key: string;
  d: string;
  depth: number;
}

export interface JepaManifoldScene {
  obsPatchOutline: string;
  obsGridLines: string;
  obsActiveCells: string[];
  funnelRays: string;
  funnelFront: string;
  funnelBack: string;
  manifoldQuads: ManifoldQuad[];
  manifoldCurves: string;
  latentPoints: Flat[];
  latentTrail: string;
  activePoint: Flat;
  jumpArc: string;
  jumpOrigin: Flat;
  jumpTarget: Flat;
  targetPulseRing: string;
}

const JEPA_PROJECTION: Projection = fitProjection(
  bounds8(-106, 102, -46, 46, -28, 38),
  VIEW_WIDTH,
  VIEW_HEIGHT,
  { pad: 24, azimuth: 38, elevation: 28 },
);

function manifoldZ(mx: number, my: number): number {
  const nx = mx / 52;
  const ny = my / 44;
  return 11 * Math.sin(nx * 2.1 + 0.5) * Math.cos(ny * 2.0) - 4 * (nx * nx + ny * ny) * 0.4;
}

function manifoldPt(mx: number, my: number): Point3 {
  return [44 + mx, my, manifoldZ(mx, my)];
}

const JEPA_STATIC = (() => {
  const P = JEPA_PROJECTION;

  // 2D Pixel observation patch at left (x = -102, y in [-22, 22], z in [-22, 22])
  const ox = -102;
  const s = 21;
  const obsPatchOutline = pathOf(
    [
      iso([ox, -s, s], P),
      iso([ox, s, s], P),
      iso([ox, s, -s], P),
      iso([ox, -s, -s], P),
    ],
    true,
  );

  const gridSegs: string[] = [];
  for (let i = 1; i < 3; i += 1) {
    const t = -s + (i / 3) * (s * 2);
    gridSegs.push(segment([ox, t, -s], [ox, t, s], P));
    gridSegs.push(segment([ox, -s, t], [ox, s, t], P));
  }

  // Highlighted pixel cells inside the 3x3 patch
  const cell = (col: number, row: number): string => {
    const y0 = -s + (col / 3) * (s * 2);
    const y1 = -s + ((col + 1) / 3) * (s * 2);
    const z0 = -s + (row / 3) * (s * 2);
    const z1 = -s + ((row + 1) / 3) * (s * 2);
    return pathOf(
      [
        iso([ox, y0, z1], P),
        iso([ox, y1, z1], P),
        iso([ox, y1, z0], P),
        iso([ox, y0, z0], P),
      ],
      true,
    );
  };
  const obsActiveCells = [cell(0, 1), cell(1, 2), cell(2, 0)];

  // Tapering Encoder Funnel from x=-76 (14x14 aperture) -> x=-38 (3x3 bottleneck)
  const fA = 14;
  const fB = 3;
  const x0 = -76;
  const x1 = -38;
  const funnelRays =
    segment([ox, -s, s], [x0, -fA, fA], P) +
    segment([ox, s, s], [x0, fA, fA], P) +
    segment([ox, s, -s], [x0, fA, -fA], P) +
    segment([ox, -s, -s], [x0, -fA, -fA], P);

  const funnelBack = pathOf(
    [
      iso([x0, -fA, fA], P),
      iso([x0, fA, fA], P),
      iso([x0, fA, -fA], P),
      iso([x0, -fA, -fA], P),
    ],
    true,
  );

  // Two side faces of tapering encoder prism
  const funnelFront =
    pathOf(
      [
        iso([x0, -fA, fA], P),
        iso([x1, -fB, fB], P),
        iso([x1, fB, fB], P),
        iso([x0, fA, fA], P),
      ],
      true,
    ) +
    pathOf(
      [
        iso([x0, fA, fA], P),
        iso([x1, fB, fB], P),
        iso([x1, fB, -fB], P),
        iso([x0, fA, -fA], P),
      ],
      true,
    );

  // 7x7 curved 3D latent manifold surface (mx in [-54, 54], my in [-42, 42])
  const steps = 7;
  const xs = Array.from({ length: steps + 1 }, (_, i) => -54 + (i / steps) * 108);
  const ys = Array.from({ length: steps + 1 }, (_, j) => -42 + (j / steps) * 84);

  const manifoldQuads: ManifoldQuad[] = [];
  for (let i = 0; i < steps; i += 1) {
    for (let j = 0; j < steps; j += 1) {
      const p00 = manifoldPt(xs[i]!, ys[j]!);
      const p10 = manifoldPt(xs[i + 1]!, ys[j]!);
      const p11 = manifoldPt(xs[i + 1]!, ys[j + 1]!);
      const p01 = manifoldPt(xs[i]!, ys[j + 1]!);
      const cx = (p00[0] + p11[0]) * 0.5;
      const cy = (p00[1] + p11[1]) * 0.5;
      const cz = (p00[2] + p11[2]) * 0.5;
      manifoldQuads.push({
        key: `mq-${i}-${j}`,
        d: pathOf([iso(p00, P), iso(p10, P), iso(p11, P), iso(p01, P)], true),
        depth: depthOf([cx, cy, cz], P),
      });
    }
  }
  manifoldQuads.sort((a, b) => a.depth - b.depth);

  // Smooth curve lines along manifold
  const curveSegs: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const pts = ys.map((y) => iso(manifoldPt(xs[i]!, y), P));
    curveSegs.push(pathOf(pts));
  }
  for (let j = 0; j <= steps; j += 1) {
    const pts = xs.map((x) => iso(manifoldPt(x, ys[j]!), P));
    curveSegs.push(pathOf(pts));
  }

  // Abstract latent anchor coordinates on the curved surface
  const anchors: Array<[number, number]> = [
    [-34, 18],
    [-16, -22],
    [14, -24],
    [36, 6],
    [-12, 24],
  ];
  const latentPts3 = anchors.map(([mx, my]) => manifoldPt(mx, my));
  const latentPoints = latentPts3.map((pt) => iso(pt, P));

  // Wire from encoder bottleneck to latent entry point
  const entryConnect = pathOf([iso([x1, 0, 0], P), latentPoints[0]!]);

  return {
    obsPatchOutline,
    obsGridLines: gridSegs.join(''),
    obsActiveCells,
    funnelRays: funnelRays + entryConnect,
    funnelFront,
    funnelBack,
    manifoldQuads,
    manifoldCurves: curveSegs.join(''),
    latentPts3,
    latentPoints,
  };
})();

export function buildJepaManifoldScene(u: number): JepaManifoldScene {
  const P = JEPA_PROJECTION;
  const norm = ((u % 1) + 1) % 1;
  const pts3 = JEPA_STATIC.latentPts3;

  // Walker glides smoothly through states 0 -> 1 -> 2 -> 3
  const glideT = clamp01(norm / 0.58);
  const segFloat = glideT * 3;
  const segIdx = Math.min(2, Math.floor(segFloat));
  const segFrac = segFloat - segIdx;
  const a3 = pts3[segIdx]!;
  const b3 = pts3[segIdx + 1]!;
  const active3: Point3 = [
    lerp(a3[0], b3[0], segFrac),
    lerp(a3[1], b3[1], segFrac),
    lerp(a3[2], b3[2], segFrac) + 1.2,
  ];
  const activePoint = iso(active3, P);

  const visitedTrailPts: Flat[] = [JEPA_STATIC.latentPoints[0]!];
  if (segFloat >= 0.01) {
    for (let i = 1; i <= segIdx; i += 1) visitedTrailPts.push(JEPA_STATIC.latentPoints[i]!);
    visitedTrailPts.push(activePoint);
  }

  // Predictive cyan parabolic jump arc from state 3 -> state 4
  const jumpProg = smoothstep(0.55, 0.85, norm);
  const s3 = pts3[3]!;
  const s4 = pts3[4]!;
  const arcPts: Flat[] = [];
  const arcSteps = 14;
  for (let i = 0; i <= arcSteps; i += 1) {
    const t = (i / arcSteps) * jumpProg;
    const lift = Math.sin(t * Math.PI) * 28;
    arcPts.push(
      iso(
        [lerp(s3[0], s4[0], t), lerp(s3[1], s4[1], t), lerp(s3[2], s4[2], t) + lift],
        P,
      ),
    );
  }

  const pulseR = 4 + 5 * smoothstep(0.74, 0.96, norm);
  const targetPulseRing =
    norm > 0.65 ? ring(s4[0], s4[1], pulseR, s4[2] + 0.8, P, 24) : '';

  return {
    obsPatchOutline: JEPA_STATIC.obsPatchOutline,
    obsGridLines: JEPA_STATIC.obsGridLines,
    obsActiveCells: JEPA_STATIC.obsActiveCells,
    funnelRays: JEPA_STATIC.funnelRays,
    funnelFront: JEPA_STATIC.funnelFront,
    funnelBack: JEPA_STATIC.funnelBack,
    manifoldQuads: JEPA_STATIC.manifoldQuads,
    manifoldCurves: JEPA_STATIC.manifoldCurves,
    latentPoints: JEPA_STATIC.latentPoints,
    latentTrail: pathOf(visitedTrailPts),
    activePoint,
    jumpArc: jumpProg > 0.02 ? pathOf(arcPts) : '',
    jumpOrigin: iso(s3, P),
    jumpTarget: iso(s4, P),
    targetPulseRing,
  };
}

// ==================== 04 · TEM (TWO-LAYER EXPLODED FACTORIZED GRAPH g_t / M_t) ====================
export interface TemGraphScene {
  lowerPlane: string;
  upperPlane: string;
  cornerGuides: string;
  edgesBase: string;
  edgesTraversed: string;
  returnEdge: { from: Flat; to: Flat; tone: LineTone; dashed: boolean };
  nodes: Array<{ id: 'A' | 'B' | 'C' | 'D'; ringD: string; dot: Flat; tone: LineTone }>;
  threads: Array<{
    key: string;
    from: Flat;
    to: Flat;
    tone: LineTone;
    dashed: boolean;
  }>;
  cues: Array<{
    key: string;
    d: string;
    tone: LineTone;
    fillAccent?: 'observed' | 'prearrival';
  }>;
  preArrivalHalo: string;
  walkerDot: Flat;
}

const TEM_PROJECTION: Projection = fitProjection(
  bounds8(-52, 52, -52, 52, -26, 36),
  VIEW_WIDTH,
  VIEW_HEIGHT,
  { pad: 24, azimuth: 42, elevation: 32 },
);

const TEM_COORDS: Record<'A' | 'B' | 'C' | 'D', [number, number]> = {
  B: [-24, -24],
  C: [24, -24],
  D: [24, 24],
  A: [-24, 24],
};

const TEM_STATIC = (() => {
  const P = TEM_PROJECTION;
  const s = 48;
  const zLow = -22;
  const zHigh = 24;

  const planeAt = (z: number): string =>
    pathOf(
      [
        iso([-s, -s, z], P),
        iso([s, -s, z], P),
        iso([s, s, z], P),
        iso([-s, s, z], P),
      ],
      true,
    );

  const cornerGuides = [
    [-s, -s],
    [s, -s],
    [s, s],
    [-s, s],
  ]
    .map(([cx, cy]) => segment([cx!, cy!, zLow], [cx!, cy!, zHigh], P))
    .join('');

  // Geometric sensory cue token shapes on upper M_t plane (z = zHigh)
  const cuePath = (id: 'A' | 'B' | 'C' | 'D'): string => {
    const [cx, cy] = TEM_COORDS[id];
    if (id === 'A') {
      return (
        ring(cx, cy, 8, zHigh, P, 24) +
        pathOf([iso([cx - 10, cy, zHigh], P), iso([cx + 10, cy, zHigh], P)]) +
        pathOf([iso([cx, cy - 10, zHigh], P), iso([cx, cy + 10, zHigh], P)])
      );
    }
    if (id === 'B') {
      const pts = [0, 1, 2].map((i) => {
        const a = -Math.PI * 0.5 + (i * Math.PI * 2) / 3;
        return iso([cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, zHigh], P);
      });
      return pathOf(pts, true);
    }
    if (id === 'C') {
      const r = 7;
      return pathOf(
        [
          iso([cx - r, cy - r, zHigh], P),
          iso([cx + r, cy - r, zHigh], P),
          iso([cx + r, cy + r, zHigh], P),
          iso([cx - r, cy + r, zHigh], P),
        ],
        true,
      );
    }
    const r = 8.5;
    return pathOf(
      [
        iso([cx, cy - r, zHigh], P),
        iso([cx + r, cy, zHigh], P),
        iso([cx, cy + r, zHigh], P),
        iso([cx - r, cy, zHigh], P),
      ],
      true,
    );
  };

  return {
    lowerPlane: planeAt(zLow),
    upperPlane: planeAt(zHigh),
    cornerGuides,
    zLow,
    zHigh,
    cuePaths: {
      A: cuePath('A'),
      B: cuePath('B'),
      C: cuePath('C'),
      D: cuePath('D'),
    },
    preArrivalHalo:
      ring(TEM_COORDS.A[0], TEM_COORDS.A[1], 13, zHigh, P, 28) +
      ring(TEM_COORDS.A[0], TEM_COORDS.A[1], 18, zHigh, P, 28),
  };
})();

export function buildTemGraphScene(u: number): TemGraphScene {
  const P = TEM_PROJECTION;
  const norm = ((u % 1) + 1) % 1;
  const { zLow, zHigh } = TEM_STATIC;

  // Walker moves along A -> B -> C -> D (0..0.58), pauses before D->A (0.58..0.76), crosses D->A (0.76..1.0)
  const pathPts: Array<[number, number]> = [
    TEM_COORDS.A,
    TEM_COORDS.B,
    TEM_COORDS.C,
    TEM_COORDS.D,
    TEM_COORDS.A,
  ];

  let wx = TEM_COORDS.A[0];
  let wy = TEM_COORDS.A[1];
  if (norm < 0.58) {
    const s = (norm / 0.58) * 3;
    const i = Math.min(2, Math.floor(s));
    const f = s - i;
    wx = lerp(pathPts[i]![0], pathPts[i + 1]![0], f);
    wy = lerp(pathPts[i]![1], pathPts[i + 1]![1], f);
  } else if (norm < 0.76) {
    wx = lerp(TEM_COORDS.D[0], TEM_COORDS.A[0], 0.22);
    wy = TEM_COORDS.D[1];
  } else {
    const f = smoothstep(0.76, 0.92, norm);
    wx = lerp(lerp(TEM_COORDS.D[0], TEM_COORDS.A[0], 0.22), TEM_COORDS.A[0], f);
    wy = TEM_COORDS.A[1];
  }

  const visitedB = norm >= 0.18;
  const visitedC = norm >= 0.37;
  const visitedD = norm >= 0.55;
  const isPreArrival = norm >= 0.58 && norm < 0.76;
  const isMatch = norm >= 0.76 && norm < 0.97;

  const edgesBase =
    segment([TEM_COORDS.A[0], TEM_COORDS.A[1], zLow], [TEM_COORDS.B[0], TEM_COORDS.B[1], zLow], P) +
    segment([TEM_COORDS.B[0], TEM_COORDS.B[1], zLow], [TEM_COORDS.C[0], TEM_COORDS.C[1], zLow], P) +
    segment([TEM_COORDS.C[0], TEM_COORDS.C[1], zLow], [TEM_COORDS.D[0], TEM_COORDS.D[1], zLow], P);

  const travSegs: string[] = [];
  if (norm > 0.02) {
    travSegs.push(
      segment(
        [TEM_COORDS.A[0], TEM_COORDS.A[1], zLow],
        visitedB ? [TEM_COORDS.B[0], TEM_COORDS.B[1], zLow] : [wx, wy, zLow],
        P,
      ),
    );
  }
  if (visitedB) {
    travSegs.push(
      segment(
        [TEM_COORDS.B[0], TEM_COORDS.B[1], zLow],
        visitedC ? [TEM_COORDS.C[0], TEM_COORDS.C[1], zLow] : [wx, wy, zLow],
        P,
      ),
    );
  }
  if (visitedC) {
    travSegs.push(
      segment(
        [TEM_COORDS.C[0], TEM_COORDS.C[1], zLow],
        visitedD ? [TEM_COORDS.D[0], TEM_COORDS.D[1], zLow] : [wx, wy, zLow],
        P,
      ),
    );
  }

  const order: Array<'B' | 'C' | 'A' | 'D'> = ['B', 'C', 'A', 'D'];
  const nodes = order.map((id) => {
    const [nx, ny] = TEM_COORDS[id];
    const active =
      (id === 'A' && (norm < 0.15 || isMatch)) ||
      (id === 'B' && visitedB && !visitedC) ||
      (id === 'C' && visitedC && !visitedD) ||
      (id === 'D' && visitedD && !isMatch);
    const tone: LineTone =
      id === 'A' && isMatch
        ? 'observed'
        : id === 'A' && isPreArrival
          ? 'prearrival'
          : active
            ? 'hi'
            : 'mid';
    return {
      id,
      ringD: ring(nx, ny, 5.5, zLow, P, 20),
      dot: iso([nx, ny, zLow], P),
      tone,
    };
  });

  const threads = order.map((id) => {
    const [nx, ny] = TEM_COORDS[id];
    const bound =
      id === 'A'
        ? true
        : id === 'B'
          ? visitedB
          : id === 'C'
            ? visitedC
            : visitedD;
    const tone: LineTone =
      id === 'A' && isMatch
        ? 'observed'
        : id === 'A' && isPreArrival
          ? 'prearrival'
          : bound
            ? 'mid'
            : 'faint';
    return {
      key: `tem-th-${id}`,
      from: iso([nx, ny, zLow], P),
      to: iso([nx, ny, zHigh], P),
      tone,
      dashed: !bound || (id === 'A' && isPreArrival),
    };
  });

  const cues = order.map((id) => {
    const bound =
      id === 'A'
        ? true
        : id === 'B'
          ? visitedB
          : id === 'C'
            ? visitedC
            : visitedD;
    const tone: LineTone =
      id === 'A' && isMatch
        ? 'observed'
        : id === 'A' && isPreArrival
          ? 'prearrival'
          : bound
            ? 'hi'
            : 'faint';
    const fillAccent: 'observed' | 'prearrival' | undefined =
      id === 'A' && isMatch
        ? 'observed'
        : id === 'A' && isPreArrival
          ? 'prearrival'
          : undefined;
    return {
      key: `tem-cue-${id}`,
      d: TEM_STATIC.cuePaths[id],
      tone,
      fillAccent,
    };
  });

  return {
    lowerPlane: TEM_STATIC.lowerPlane,
    upperPlane: TEM_STATIC.upperPlane,
    cornerGuides: TEM_STATIC.cornerGuides,
    edgesBase,
    edgesTraversed: travSegs.join(''),
    returnEdge: {
      from: iso([TEM_COORDS.D[0], TEM_COORDS.D[1], zLow], P),
      to: iso([TEM_COORDS.A[0], TEM_COORDS.A[1], zLow], P),
      tone: isMatch ? 'observed' : isPreArrival ? 'prearrival' : 'lo',
      dashed: !isMatch,
    },
    nodes,
    threads,
    cues,
    preArrivalHalo: isPreArrival ? TEM_STATIC.preArrivalHalo : '',
    walkerDot: iso([wx, wy, zLow + 1], P),
  };
}
