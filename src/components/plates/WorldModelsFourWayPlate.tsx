import React, { useEffect, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import { useCanvasResize } from '../../lib/useCanvasResize';
import { useInViewport } from '../../lib/useInViewport';
import { parseRgbTuple, readThemePalette, type ThemePalette } from '../../lib/themeTokens';

interface Props {
  plate: PlateMeta;
}

type PhaseIndex = 0 | 1 | 2 | 3;

const CYCLE_MS = 14000;

const PHASES: Array<{
  idx: PhaseIndex;
  code: string;
  short: string;
  label: string;
  midpoint: number;
}> = [
  { idx: 0, code: 'I', short: 'I. ENTRY', label: 'I · ENTRY (ROOM A)', midpoint: 0.12 },
  { idx: 1, code: 'II', short: 'II. OCCLUDE', label: 'II · OCCLUDE (A → B → C)', midpoint: 0.37 },
  { idx: 2, code: 'III', short: 'III. RETURN', label: 'III · RETURN APPROACH (D → A)', midpoint: 0.67 },
  { idx: 3, code: 'IV', short: 'IV. REVEAL', label: 'IV · REVEAL (DOORWAY D → A)', midpoint: 0.87 },
];

interface Vec2 {
  x: number;
  y: number;
}

interface Waypoint {
  u: number;
  x: number;
  y: number;
  angle: number;
}

const WAYPOINTS: Waypoint[] = [
  { u: 0.0, x: 0.21, y: 0.75, angle: -0.55 },
  { u: 0.12, x: 0.31, y: 0.68, angle: -Math.PI * 0.5 },
  { u: 0.22, x: 0.31, y: 0.55, angle: -Math.PI * 0.5 },
  { u: 0.28, x: 0.31, y: 0.34, angle: 0.0 },
  { u: 0.42, x: 0.66, y: 0.32, angle: Math.PI * 0.5 },
  { u: 0.52, x: 0.69, y: 0.52, angle: Math.PI * 0.5 },
  { u: 0.59, x: 0.69, y: 0.68, angle: Math.PI },
  { u: 0.63, x: 0.56, y: 0.68, angle: Math.PI },
  { u: 0.75, x: 0.55, y: 0.68, angle: Math.PI },
  { u: 0.84, x: 0.36, y: 0.68, angle: Math.PI },
  { u: 0.94, x: 0.31, y: 0.68, angle: -Math.PI * 0.65 },
  { u: 1.0, x: 0.21, y: 0.75, angle: -0.55 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function sampleWalker(u: number): { x: number; y: number; angle: number; phase: PhaseIndex } {
  const norm = ((u % 1) + 1) % 1;
  const phase: PhaseIndex =
    norm < 0.25 ? 0 : norm < 0.5 ? 1 : norm < 0.75 ? 2 : 3;

  for (let i = 0; i < WAYPOINTS.length - 1; i += 1) {
    const w0 = WAYPOINTS[i];
    const w1 = WAYPOINTS[i + 1];
    if (norm >= w0.u && norm <= w1.u) {
      const span = Math.max(1e-5, w1.u - w0.u);
      const t = (norm - w0.u) / span;
      return {
        x: lerp(w0.x, w1.x, t),
        y: lerp(w0.y, w1.y, t),
        angle: lerpAngle(w0.angle, w1.angle, t),
        phase,
      };
    }
  }
  return { x: 0.21, y: 0.75, angle: -0.55, phase };
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

// Deterministic pseudo-random generator for stable grain & splat clouds.
function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

interface PlanBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

function toPx(box: PlanBox, nx: number, ny: number): Vec2 {
  return {
    x: box.x + nx * box.w,
    y: box.y + ny * box.h,
  };
}

// Wall segments in normalized [0, 1] x [0, 1] room-plan coordinates.
// Outer boundary: [0.12, 0.88] x [0.14, 0.86]
// Cross partitions at x=0.50, y=0.50 with 4 doorways (A-B, B-C, C-D, D-A).
const BASE_WALL_SEGMENTS: Array<[number, number, number, number]> = [
  // Outer box
  [0.12, 0.14, 0.88, 0.14],
  [0.88, 0.14, 0.88, 0.86],
  [0.88, 0.86, 0.12, 0.86],
  [0.12, 0.86, 0.12, 0.14],
  // Horizontal wall y=0.50 (A-B gap [0.26..0.36], C-D gap [0.64..0.74])
  [0.12, 0.5, 0.26, 0.5],
  [0.36, 0.5, 0.64, 0.5],
  [0.74, 0.5, 0.88, 0.5],
  // Vertical wall x=0.50 (B-C gap [0.27..0.37], D-A gap [0.63..0.73])
  [0.5, 0.14, 0.5, 0.27],
  [0.5, 0.37, 0.5, 0.63],
  [0.5, 0.73, 0.5, 0.86],
];

const ROOM_CENTERS: Record<'A' | 'B' | 'C' | 'D', Vec2> = {
  A: { x: 0.31, y: 0.68 },
  B: { x: 0.31, y: 0.32 },
  C: { x: 0.69, y: 0.32 },
  D: { x: 0.69, y: 0.68 },
};

function drawPlanWalls(
  ctx: CanvasRenderingContext2D,
  box: PlanBox,
  strokeStyle: string,
  lineWidth = 1.25,
  dashed = false,
): void {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(dashed ? [4, 4] : []);
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of BASE_WALL_SEGMENTS) {
    const p0 = toPx(box, x0, y0);
    const p1 = toPx(box, x1, y1);
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawRoomGlyph(
  ctx: CanvasRenderingContext2D,
  room: 'A' | 'B' | 'C' | 'D',
  center: Vec2,
  radius: number,
  strokeStyle: string,
  lineWidth = 1.3,
): void {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  if (room === 'A') {
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    ctx.moveTo(center.x - radius * 1.3, center.y);
    ctx.lineTo(center.x + radius * 1.3, center.y);
    ctx.moveTo(center.x, center.y - radius * 1.3);
    ctx.lineTo(center.x, center.y + radius * 1.3);
    ctx.stroke();
  } else if (room === 'B') {
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - radius);
    ctx.lineTo(center.x + radius * 0.92, center.y + radius * 0.8);
    ctx.lineTo(center.x - radius * 0.92, center.y + radius * 0.8);
    ctx.closePath();
    ctx.stroke();
  } else if (room === 'C') {
    ctx.strokeRect(center.x - radius * 0.82, center.y - radius * 0.82, radius * 1.64, radius * 1.64);
  } else {
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - radius);
    ctx.lineTo(center.x + radius, center.y);
    ctx.lineTo(center.x, center.y + radius);
    ctx.lineTo(center.x - radius, center.y);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWalker(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  angle: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -3.5);
  ctx.lineTo(-2.5, 0);
  ctx.lineTo(-4, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPanelFrame(
  ctx: CanvasRenderingContext2D,
  rect: PlanBox,
  code: string,
  title: string,
  subtitle: string,
  status: string,
  statusColor: string,
  palette: ThemePalette,
): PlanBox {
  const padX = 14;
  const headH = 30;
  const footH = 26;

  // Header divider
  ctx.save();
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rect.x, rect.y + headH);
  ctx.lineTo(rect.x + rect.w, rect.y + headH);
  ctx.moveTo(rect.x, rect.y + rect.h - footH);
  ctx.lineTo(rect.x + rect.w, rect.y + rect.h - footH);
  ctx.stroke();

  ctx.font = '500 10.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`${code} · ${title}`, rect.x + padX, rect.y + headH * 0.52);

  ctx.font = '400 9.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.inkMuted;
  ctx.textAlign = 'right';
  ctx.fillText(subtitle, rect.x + rect.w - padX, rect.y + headH * 0.52);

  // Footer status line
  ctx.textAlign = 'left';
  ctx.fillStyle = statusColor;
  ctx.font = '500 9.5px "IBM Plex Mono", monospace';
  ctx.fillText(status, rect.x + padX, rect.y + rect.h - footH * 0.48);
  ctx.restore();

  const innerW = Math.max(80, rect.w - padX * 2);
  const innerH = Math.max(80, rect.h - headH - footH - 12);
  const side = Math.min(innerW, innerH * 1.15);
  return {
    x: rect.x + (rect.w - side) * 0.5,
    y: rect.y + headH + 6 + (innerH - side * 0.86) * 0.5,
    w: side,
    h: side * 0.86,
  };
}

function drawVideoPanel(
  ctx: CanvasRenderingContext2D,
  rect: PlanBox,
  u: number,
  palette: ThemePalette,
  inkRgb: [number, number, number],
  retRgb: [number, number, number],
  preRgb: [number, number, number],
): void {
  const w = sampleWalker(u);
  const isDrift = w.phase === 3;
  const isOccluded = w.phase === 1 || w.phase === 2;
  const status = isDrift
    ? 'CONTEXT DRIFT // GEOMETRY REWRITTEN'
    : isOccluded
      ? 'ROOM A OUT OF FRAME // STATIC BUFFER DECAY'
      : 'LIVE SCANLINE ROLLOUT // FRAME-LOCAL VIEW';
  const statusColor = isDrift ? palette.prearrival : isOccluded ? palette.retained : palette.ink;

  const box = drawPanelFrame(
    ctx,
    rect,
    '01',
    'VIDEO GENERATIVE',
    'PIXEL ROLLOUT',
    status,
    statusColor,
    palette,
  );

  // Subtle base footprint
  drawPlanWalls(ctx, box, rgba(retRgb, 0.25), 1, false);

  const aLeft = toPx(box, 0.12, 0.5);
  const aTopRight = toPx(box, 0.5, 0.86);
  const aRect = {
    x: aLeft.x,
    y: aLeft.y,
    w: aTopRight.x - aLeft.x,
    h: aTopRight.y - aLeft.y,
  };

  // Room A state: sharp in Phase I, decaying static in II-III, drifted rewrite in IV.
  if (w.phase === 0) {
    drawRoomGlyph(ctx, 'A', toPx(box, ROOM_CENTERS.A.x, ROOM_CENTERS.A.y), box.w * 0.048, palette.ink, 1.4);
  } else if (isOccluded) {
    // Decaying static inside Room A
    const fade = w.phase === 1 ? 0.55 : 0.78;
    ctx.save();
    for (let i = 0; i < 64; i += 1) {
      const gx = aRect.x + 6 + hash01(i * 3.1 + Math.floor(u * 24)) * (aRect.w - 12);
      const gy = aRect.y + 6 + hash01(i * 7.7 + Math.floor(u * 24)) * (aRect.h - 12);
      const len = 3 + hash01(i * 5.3) * 10;
      ctx.fillStyle = rgba(retRgb, fade * (0.25 + hash01(i) * 0.5));
      ctx.fillRect(gx, gy, len, 1.2);
    }
    ctx.font = '400 8.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = palette.retained;
    ctx.fillText('STATIC // DECAY', aRect.x + 8, aRect.y + aRect.h - 10);
    ctx.restore();
  } else {
    // Phase IV: Context drift — original wall ghosted dashed, regenerated Room A shifted in scarlet.
    ctx.save();
    // Ghost of true doorway D->A and original Room A marker
    const gA = toPx(box, ROOM_CENTERS.A.x, ROOM_CENTERS.A.y);
    drawRoomGlyph(ctx, 'A', gA, box.w * 0.044, rgba(retRgb, 0.35), 1);

    // Regenerated shifted wall + relocated doorway in Scarlet
    ctx.strokeStyle = palette.prearrival;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    // Shifted inner partition cutting diagonally/skewed across Room A
    const p0 = toPx(box, 0.42, 0.5);
    const p1 = toPx(box, 0.42, 0.61);
    const p2 = toPx(box, 0.42, 0.71);
    const p3 = toPx(box, 0.42, 0.86);
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    // Shifted upper wall inside A
    const h0 = toPx(box, 0.12, 0.59);
    const h1 = toPx(box, 0.21, 0.59);
    const h2 = toPx(box, 0.29, 0.59);
    const h3 = toPx(box, 0.42, 0.59);
    ctx.moveTo(h0.x, h0.y);
    ctx.lineTo(h1.x, h1.y);
    ctx.moveTo(h2.x, h2.y);
    ctx.lineTo(h3.x, h3.y);
    ctx.stroke();

    // Hallucinated relocated object
    const shiftedCenter = toPx(box, 0.25, 0.74);
    ctx.fillStyle = rgba(preRgb, 0.16);
    ctx.fillRect(shiftedCenter.x - 10, shiftedCenter.y - 10, 20, 20);
    ctx.strokeRect(shiftedCenter.x - 10, shiftedCenter.y - 10, 20, 20);
    ctx.font = '500 8.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = palette.prearrival;
    ctx.fillText('DRIFTED', shiftedCenter.x - 18, shiftedCenter.y + 21);
    ctx.restore();
  }

  // Active scanline vision cone radiating from walker
  const pos = toPx(box, w.x, w.y);
  const coneRadius = box.w * 0.26;
  const fov = 0.62;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);
  ctx.arc(pos.x, pos.y, coneRadius, w.angle - fov, w.angle + fov);
  ctx.closePath();
  ctx.fillStyle = rgba(inkRgb, 0.08);
  ctx.fill();
  ctx.strokeStyle = rgba(inkRgb, 0.55);
  ctx.lineWidth = 1;
  ctx.stroke();

  // Horizontal scanlines clipped inside the cone
  ctx.clip();
  ctx.strokeStyle = rgba(inkRgb, 0.28);
  ctx.lineWidth = 0.8;
  for (let sy = pos.y - coneRadius; sy <= pos.y + coneRadius; sy += 4) {
    ctx.beginPath();
    ctx.moveTo(pos.x - coneRadius, sy);
    ctx.lineTo(pos.x + coneRadius, sy);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle room tags
  ctx.save();
  ctx.font = '400 9px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.inkMuted;
  for (const r of ['A', 'B', 'C', 'D'] as const) {
    const corner = toPx(
      box,
      r === 'A' || r === 'B' ? 0.14 : 0.82,
      r === 'B' || r === 'C' ? 0.2 : 0.82,
    );
    ctx.fillText(r, corner.x, corner.y);
  }
  ctx.restore();

  drawWalker(ctx, pos, w.angle, palette.ink);
}

interface Splat {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  rot: number;
  depth: number;
  alpha: number;
}

const GAUSSIAN_SPLATS: Splat[] = (() => {
  const out: Splat[] = [];
  for (let sIdx = 0; sIdx < BASE_WALL_SEGMENTS.length; sIdx += 1) {
    const [x0, y0, x1, y1] = BASE_WALL_SEGMENTS[sIdx];
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const count = Math.max(4, Math.round(dist * 34));
    const wallAngle = Math.atan2(y1 - y0, x1 - x0);
    for (let k = 0; k <= count; k += 1) {
      const t = k / count;
      const jitterX = (hash01(sIdx * 31 + k * 7) - 0.5) * 0.012;
      const jitterY = (hash01(sIdx * 47 + k * 11) - 0.5) * 0.012;
      const nx = lerp(x0, x1, t) + jitterX;
      const ny = lerp(y0, y1, t) + jitterY;
      out.push({
        nx,
        ny,
        rx: 3.8 + hash01(k * 13 + sIdx) * 3.4,
        ry: 1.5 + hash01(k * 19 + sIdx) * 1.4,
        rot: wallAngle + (hash01(k * 23) - 0.5) * 0.35,
        depth: ny + nx * 0.25,
        alpha: 0.24 + hash01(k * 29 + sIdx) * 0.45,
      });
    }
  }
  // Room A internal furniture/marker cluster as metric splats
  for (let i = 0; i < 18; i += 1) {
    const ang = (i / 18) * Math.PI * 2;
    const rad = 0.032 + hash01(i * 37) * 0.014;
    out.push({
      nx: ROOM_CENTERS.A.x + Math.cos(ang) * rad,
      ny: ROOM_CENTERS.A.y + Math.sin(ang) * rad,
      rx: 3.2,
      ry: 1.7,
      rot: ang + Math.PI * 0.5,
      depth: ROOM_CENTERS.A.y + 0.1,
      alpha: 0.5,
    });
  }
  return out.sort((a, b) => a.depth - b.depth);
})();

function draw3dgsPanel(
  ctx: CanvasRenderingContext2D,
  rect: PlanBox,
  u: number,
  palette: ThemePalette,
  inkRgb: [number, number, number],
  retRgb: [number, number, number],
): void {
  const w = sampleWalker(u);
  const status =
    w.phase >= 2
      ? 'STATIC SHELL // NO RELATIONAL EDGE'
      : 'CARTESIAN SPLATS // ZERO GRAPH TOPOLOGY';
  const box = drawPanelFrame(
    ctx,
    rect,
    '02',
    '3D GAUSSIAN SPLATTING',
    'METRIC SHELL',
    status,
    palette.retained,
    palette,
  );

  // Metric Cartesian ticks along outer frame
  ctx.save();
  ctx.strokeStyle = palette.ruleStrong;
  ctx.fillStyle = palette.inkMuted;
  ctx.font = '400 8px "IBM Plex Mono", monospace';
  ctx.lineWidth = 1;
  const ticks = [
    { n: 0.12, lbl: '0.0m' },
    { n: 0.5, lbl: '2.0m' },
    { n: 0.88, lbl: '4.0m' },
  ];
  const topY = box.y + box.h * 0.08;
  const leftX = box.x + box.w * 0.06;
  for (const tk of ticks) {
    const px = box.x + tk.n * box.w;
    ctx.beginPath();
    ctx.moveTo(px, topY);
    ctx.lineTo(px, topY + 5);
    ctx.stroke();
    ctx.fillText(tk.lbl, px - 10, topY - 4);

    const py = box.y + tk.n * box.h;
    ctx.beginPath();
    ctx.moveTo(leftX, py);
    ctx.lineTo(leftX + 5, py);
    ctx.stroke();
  }

  // Depth-sorted anisotropic Gaussian ellipses locked rigidly to coordinates
  for (const sp of GAUSSIAN_SPLATS) {
    const p = toPx(box, sp.nx, sp.ny);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(sp.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, sp.rx, sp.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(retRgb, sp.alpha * 0.25);
    ctx.fill();
    ctx.strokeStyle = rgba(inkRgb, sp.alpha * 0.72);
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.restore();
  }

  // Emphasize unparsed doorway gap D->A with metric bracket
  const gapTop = toPx(box, 0.5, 0.63);
  const gapBot = toPx(box, 0.5, 0.73);
  ctx.strokeStyle = palette.inkMuted;
  ctx.setLineDash([2, 2]);
  ctx.beginPath();
  ctx.moveTo(gapTop.x, gapTop.y);
  ctx.lineTo(gapBot.x, gapBot.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText('UNPARSED GAP', gapBot.x + 6, (gapTop.y + gapBot.y) * 0.5 + 3);
  ctx.restore();

  const pos = toPx(box, w.x, w.y);
  drawWalker(ctx, pos, w.angle, palette.ink);
}

function drawJepaPanel(
  ctx: CanvasRenderingContext2D,
  rect: PlanBox,
  u: number,
  palette: ThemePalette,
  inkRgb: [number, number, number],
  obsRgb: [number, number, number],
  retRgb: [number, number, number],
): void {
  const w = sampleWalker(u);
  const isJump = w.phase >= 2;
  const status = isJump
    ? 'LATENT HIT // OPAQUE STATE'
    : 'ENCODER SLIT // PIXEL DETAIL DISCARDED';
  const statusColor = isJump ? palette.observed : palette.retained;

  const box = drawPanelFrame(
    ctx,
    rect,
    '03',
    'JEPA',
    'LATENT PREDICTION',
    status,
    statusColor,
    palette,
  );

  // Full panel working area (wider than square plan)
  const area: PlanBox = {
    x: rect.x + 14,
    y: rect.y + 38,
    w: rect.w - 28,
    h: rect.h - 72,
  };

  // Left: miniature input plan + Encoder Slit
  const miniBox: PlanBox = {
    x: area.x + 2,
    y: area.y + area.h * 0.22,
    w: Math.min(82, area.w * 0.23),
    h: Math.min(72, area.h * 0.52),
  };
  drawPlanWalls(ctx, miniBox, rgba(retRgb, 0.6), 0.9, false);
  drawWalker(ctx, toPx(miniBox, w.x, w.y), w.angle, palette.inkMuted);

  const slitX = miniBox.x + miniBox.w + 16;
  ctx.save();
  ctx.strokeStyle = palette.ruleStrong;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(slitX, area.y + 8);
  ctx.lineTo(slitX, area.y + area.h - 8);
  ctx.stroke();

  // Slit funnel lines
  ctx.strokeStyle = palette.rule;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(miniBox.x + miniBox.w, miniBox.y);
  ctx.lineTo(slitX, area.y + area.h * 0.42);
  ctx.moveTo(miniBox.x + miniBox.w, miniBox.y + miniBox.h);
  ctx.lineTo(slitX, area.y + area.h * 0.58);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '500 8.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText('E_θ', slitX - 8, area.y + 6);

  // Right: High-dimensional latent vector manifold
  const manX = slitX + 16;
  const manW = area.x + area.w - manX;
  const manY = area.y + 6;
  const manH = area.h - 12;
  const cx = manX + manW * 0.52;
  const cy = manY + manH * 0.52;

  // Eigen-axes
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(manX + 8, cy + 28);
  ctx.lineTo(manX + manW - 8, cy - 28);
  ctx.moveTo(cx - 24, manY + 12);
  ctx.lineTo(cx + 24, manY + manH - 12);
  ctx.stroke();

  // Latent cluster nodes (non-planimetric embedding)
  const nodes: Record<'A' | 'B' | 'C' | 'D', Vec2> = {
    A: { x: manX + manW * 0.24, y: manY + manH * 0.66 },
    B: { x: manX + manW * 0.36, y: manY + manH * 0.25 },
    C: { x: manX + manW * 0.76, y: manY + manH * 0.3 },
    D: { x: manX + manW * 0.7, y: manY + manH * 0.72 },
  };

  // Faint scatter points in manifold
  for (let i = 0; i < 28; i += 1) {
    const px = manX + 10 + hash01(i * 11) * (manW - 20);
    const py = manY + 10 + hash01(i * 17) * (manH - 20);
    ctx.fillStyle = rgba(retRgb, 0.32);
    ctx.fillRect(px, py, 2, 2);
  }

  // Traversed latent path
  ctx.strokeStyle = palette.retained;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(nodes.A.x, nodes.A.y);
  if (w.phase >= 1) ctx.lineTo(nodes.B.x, nodes.B.y);
  if (w.phase >= 2) {
    ctx.lineTo(nodes.C.x, nodes.C.y);
    ctx.lineTo(nodes.D.x, nodes.D.y);
  }
  ctx.stroke();

  // Draw abstract latent vectors
  for (const k of ['A', 'B', 'C', 'D'] as const) {
    const n = nodes[k];
    ctx.strokeStyle = k === 'A' && w.phase >= 2 ? palette.observed : palette.retained;
    ctx.strokeRect(n.x - 4, n.y - 4, 8, 8);
    ctx.font = '400 8.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = palette.inkMuted;
    ctx.fillText(`z_${k.toLowerCase()}`, n.x + 7, n.y + 3);
  }

  // Phase III & IV: Action-conditioned cyan latent jump D -> A
  if (w.phase >= 2) {
    const ctrlX = (nodes.D.x + nodes.A.x) * 0.5;
    const ctrlY = Math.max(nodes.D.y, nodes.A.y) + 22;
    ctx.strokeStyle = palette.observed;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nodes.D.x, nodes.D.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, nodes.A.x + 6, nodes.A.y + 3);
    ctx.stroke();

    // Arrowhead at z_a
    ctx.fillStyle = palette.observed;
    ctx.beginPath();
    ctx.moveTo(nodes.A.x + 4, nodes.A.y + 3);
    ctx.lineTo(nodes.A.x + 12, nodes.A.y - 1);
    ctx.lineTo(nodes.A.x + 11, nodes.A.y + 7);
    ctx.closePath();
    ctx.fill();

    // Target halo
    ctx.strokeStyle = rgba(obsRgb, 0.55);
    ctx.beginPath();
    ctx.arc(nodes.A.x, nodes.A.y, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.observed;
    ctx.font = '500 8.5px "IBM Plex Mono", monospace';
    ctx.fillText('ẑ_{t+1} = f(z_t, a_t)', ctrlX - 38, ctrlY - 2);
  }

  // Active latent dot
  const activeNode =
    w.phase === 0 ? nodes.A : w.phase === 1 ? nodes.B : w.phase === 2 ? nodes.D : nodes.A;
  ctx.fillStyle = w.phase >= 2 ? palette.observed : palette.ink;
  ctx.fillRect(activeNode.x - 2.5, activeNode.y - 2.5, 5, 5);

  // Architectural illegibility marker
  const maskW = 104;
  const maskH = 18;
  const maskX = manX + manW - maskW;
  const maskY = manY;
  ctx.strokeStyle = palette.ruleStrong;
  ctx.strokeRect(maskX, maskY, maskW, maskH);
  ctx.fillStyle = rgba(inkRgb, 0.05);
  ctx.fillRect(maskX, maskY, maskW, maskH);
  ctx.font = '400 8px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText('PLAN DECODE: N/A', maskX + 6, maskY + 11.5);

  ctx.restore();
  void box;
}

function drawTemPanel(
  ctx: CanvasRenderingContext2D,
  rect: PlanBox,
  u: number,
  palette: ThemePalette,
  inkRgb: [number, number, number],
  obsRgb: [number, number, number],
  preRgb: [number, number, number],
  retRgb: [number, number, number],
): void {
  const w = sampleWalker(u);
  const isPreArrival = w.phase === 2;
  const isReveal = w.phase === 3;

  const status = isPreArrival
    ? 'PRE-REVEAL GUESS // x_logits[2] BEFORE CROSSING'
    : isReveal
      ? 'PRE-REVEAL MATCH // RELATIONAL PERSISTENCE'
      : 'FACTORIZED MEMORY // SLOW g_t + FAST M_t';
  const statusColor = isPreArrival
    ? palette.prearrival
    : isReveal
      ? palette.observed
      : palette.ink;

  const box = drawPanelFrame(
    ctx,
    rect,
    '04',
    'TEM · THE THIRD MAP',
    'RELATIONAL PERSISTENCE',
    status,
    statusColor,
    palette,
  );

  // Subtle wall reference in rule
  drawPlanWalls(ctx, box, rgba(retRgb, 0.25), 1, false);

  const gA = toPx(box, ROOM_CENTERS.A.x, ROOM_CENTERS.A.y);
  const gB = toPx(box, ROOM_CENTERS.B.x, ROOM_CENTERS.B.y);
  const gC = toPx(box, ROOM_CENTERS.C.x, ROOM_CENTERS.C.y);
  const gD = toPx(box, ROOM_CENTERS.D.x, ROOM_CENTERS.D.y);
  const thresholdDA = toPx(box, 0.5, 0.68);

  ctx.save();
  // Slow structural ring graph g_t (1px hairline ring)
  ctx.strokeStyle = palette.ruleStrong;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gA.x, gA.y);
  ctx.lineTo(gB.x, gB.y);
  ctx.lineTo(gC.x, gC.y);
  ctx.lineTo(gD.x, gD.y);
  ctx.stroke();

  // Traversed edges vs untraversed D->A return edge
  ctx.strokeStyle = isReveal ? palette.observed : rgba(inkRgb, 0.65);
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  if (w.phase >= 1) {
    ctx.moveTo(gA.x, gA.y);
    ctx.lineTo(gB.x, gB.y);
  }
  if (w.phase >= 2) {
    ctx.lineTo(gC.x, gC.y);
    ctx.lineTo(gD.x, gD.y);
  }
  ctx.stroke();

  // Untraversed D->A edge
  if (isPreArrival) {
    ctx.strokeStyle = palette.prearrival;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(gD.x, gD.y);
    ctx.lineTo(gA.x, gA.y);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (isReveal) {
    ctx.strokeStyle = palette.observed;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(gD.x, gD.y);
    ctx.lineTo(gA.x, gA.y);
    ctx.stroke();
  } else {
    ctx.strokeStyle = palette.rule;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(gD.x, gD.y);
    ctx.lineTo(gA.x, gA.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Fast episodic cue bindings M_t (unlabeled geometric room glyphs)
  const glyphR = box.w * 0.044;
  if (w.phase === 0) {
    drawRoomGlyph(ctx, 'A', gA, glyphR, palette.ink, 1.4);
  } else {
    // Retained in B, C, D as walker visits
    drawRoomGlyph(ctx, 'B', gB, glyphR, palette.retained, 1.2);
    if (w.phase >= 2) {
      drawRoomGlyph(ctx, 'C', gC, glyphR, palette.retained, 1.2);
      drawRoomGlyph(ctx, 'D', gD, glyphR, w.phase === 2 ? palette.ink : palette.retained, 1.3);
    }
  }

  // Phase II: retained M_t in A while occluded
  if (w.phase === 1) {
    drawRoomGlyph(ctx, 'A', gA, glyphR, rgba(retRgb, 0.55), 1.1);
  }

  // Phase III: Blurred pre-arrival recall halo (x_logits[2]) in Room A + Scarlet threshold dot
  if (isPreArrival) {
    const pulse = 0.5 + 0.5 * Math.sin(u * Math.PI * 16);
    for (let ring = 4; ring >= 1; ring -= 1) {
      ctx.beginPath();
      ctx.arc(gA.x, gA.y, glyphR * (1.2 + ring * 0.42), 0, Math.PI * 2);
      ctx.strokeStyle = rgba(preRgb, 0.08 + (4 - ring) * 0.07);
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    drawRoomGlyph(ctx, 'A', gA, glyphR, rgba(inkRgb, 0.45), 1.2);

    // Scarlet threshold dot at untraversed doorway D->A
    ctx.beginPath();
    ctx.arc(thresholdDA.x, thresholdDA.y, 4.5 + pulse * 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(preRgb, 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(thresholdDA.x, thresholdDA.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = palette.prearrival;
    ctx.fill();

    ctx.font = '500 8.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = palette.prearrival;
    ctx.fillText('x_logits[2]', gA.x - 28, gA.y + glyphR + 18);
  }

  // Phase IV: Snap razor-sharp to Electric Cyan on arrival
  if (isReveal) {
    ctx.beginPath();
    ctx.arc(gA.x, gA.y, glyphR * 1.55, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(obsRgb, 0.45);
    ctx.lineWidth = 1;
    ctx.stroke();
    drawRoomGlyph(ctx, 'A', gA, glyphR, palette.observed, 1.7);

    ctx.beginPath();
    ctx.arc(thresholdDA.x, thresholdDA.y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = palette.observed;
    ctx.fill();

    ctx.font = '500 8.5px "IBM Plex Mono", monospace';
    ctx.fillStyle = palette.observed;
    ctx.fillText('MATCH · g_t + M_t', gA.x - 36, gA.y + glyphR + 18);
  }

  // Labels g_t / M_t
  ctx.font = '400 8.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText('g_t RING', box.x + box.w * 0.14, box.y + box.h * 0.2);

  ctx.restore();
  drawWalker(ctx, toPx(box, w.x, w.y), w.angle, isReveal ? palette.observed : palette.ink);
}

export default function WorldModelsFourWayPlate({ plate }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useCanvasResize(wrapRef);
  const inView = useInViewport(wrapRef);

  const [progress, setProgress] = useState<number>(PHASES[2].midpoint);

  const progressRef = useRef<number>(progress);
  progressRef.current = progress;

  // The plate runs as a continuous loop whenever it is on screen; there is no
  // pause control, so the only gate is the viewport observer.
  useEffect(() => {
    if (!inView) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      const next = (progressRef.current + dt / CYCLE_MS) % 1;
      progressRef.current = next;
      setProgress(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView]);

  // Synchronous canvas render
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const w = Math.max(320, size.width);
    const h = Math.max(300, size.height);
    const dpr = size.dpr;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = readThemePalette(wrap);
    const inkRgb = parseRgbTuple(palette.ink);
    const obsRgb = parseRgbTuple(palette.observed);
    const preRgb = parseRgbTuple(palette.prearrival);
    const retRgb = parseRgbTuple(palette.retained);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    const halfW = w * 0.5;
    const halfH = h * 0.5;
    // 1px hairline cross-divider
    ctx.strokeStyle = palette.rule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(halfW) + 0.5, 0);
    ctx.lineTo(Math.round(halfW) + 0.5, h);
    ctx.moveTo(0, Math.round(halfH) + 0.5);
    ctx.lineTo(w, Math.round(halfH) + 0.5);
    ctx.stroke();

    drawVideoPanel(ctx, { x: 0, y: 0, w: halfW, h: halfH }, progress, palette, inkRgb, retRgb, preRgb);
    draw3dgsPanel(ctx, { x: halfW, y: 0, w: halfW, h: halfH }, progress, palette, inkRgb, retRgb);
    drawJepaPanel(ctx, { x: 0, y: halfH, w: halfW, h: halfH }, progress, palette, inkRgb, obsRgb, retRgb);
    drawTemPanel(ctx, { x: halfW, y: halfH, w: halfW, h: halfH }, progress, palette, inkRgb, obsRgb, preRgb, retRgb);

    ctx.restore();
  }, [size, progress]);

  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <div className="world-models-stage-shell">
          <div className="world-models-interactive stage-canvas-wrap world-models-stage" ref={wrapRef}>
            <canvas
              ref={canvasRef}
              className="world-models-canvas"
              aria-label="Synchronized four-panel comparison of Video Generative, 3D Gaussian Splatting, JEPA, and TEM across a 4-room return loop"
            />
          </div>

          {/* Static print fallback so Jury PDFs render Phase III/IV cleanly without a blank canvas */}
          <div className="world-models-print-only">
            <svg
              className="stage-svg"
              viewBox="0 0 960 580"
              role="img"
              aria-label="Static print view of Three Ways to Hold a Room at Phase III/IV return threshold"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              <rect x="0" y="0" width="960" height="580" fill="var(--bg)" stroke="var(--rule)" />
              <line x1="480" y1="0" x2="480" y2="580" stroke="var(--rule)" />
              <line x1="0" y1="290" x2="960" y2="290" stroke="var(--rule)" />

              {/* Quadrant 01 */}
              <text x="16" y="22" fill="var(--ink)" fontSize="11">01 · VIDEO GENERATIVE · PIXEL ROLLOUT</text>
              <rect x="140" y="60" width="200" height="170" fill="none" stroke="var(--rule-strong)" />
              <line x1="140" y1="145" x2="340" y2="145" stroke="var(--rule)" strokeDasharray="3 3" />
              <line x1="240" y1="60" x2="240" y2="230" stroke="var(--rule)" strokeDasharray="3 3" />
              <line x1="218" y1="145" x2="218" y2="230" stroke="var(--accent-prearrival)" strokeWidth="2" />
              <line x1="140" y1="165" x2="218" y2="165" stroke="var(--accent-prearrival)" strokeWidth="2" />
              <text x="16" y="272" fill="var(--accent-prearrival)" fontSize="10">CONTEXT DRIFT // GEOMETRY REWRITTEN</text>

              {/* Quadrant 02 */}
              <text x="496" y="22" fill="var(--ink)" fontSize="11">02 · 3D GAUSSIAN SPLATTING · METRIC SHELL</text>
              <rect x="620" y="60" width="200" height="170" fill="none" stroke="var(--ink)" strokeDasharray="2 4" />
              <line x1="620" y1="145" x2="820" y2="145" stroke="var(--ink-muted)" strokeDasharray="2 4" />
              <line x1="720" y1="60" x2="720" y2="230" stroke="var(--ink-muted)" strokeDasharray="2 4" />
              <text x="496" y="272" fill="var(--ink-muted)" fontSize="10">STATIC SHELL // NO RELATIONAL EDGE</text>

              {/* Quadrant 03 */}
              <text x="16" y="312" fill="var(--ink)" fontSize="11">03 · JEPA · LATENT PREDICTION</text>
              <rect x="44" y="385" width="76" height="66" fill="none" stroke="var(--ink-muted)" />
              <line x1="148" y1="340" x2="148" y2="520" stroke="var(--rule-strong)" />
              <rect x="210" y="458" width="10" height="10" fill="none" stroke="var(--accent-observed)" />
              <rect x="370" y="468" width="10" height="10" fill="none" stroke="var(--ink-muted)" />
              <path d="M 370 473 Q 290 515 224 468" fill="none" stroke="var(--accent-observed)" strokeWidth="1.6" />
              <text x="16" y="562" fill="var(--accent-observed)" fontSize="10">LATENT HIT // OPAQUE STATE</text>

              {/* Quadrant 04 */}
              <text x="496" y="312" fill="var(--ink)" fontSize="11">04 · TEM · THE THIRD MAP</text>
              <rect x="620" y="350" width="200" height="170" fill="none" stroke="var(--rule)" />
              <polyline points="670,480 670,395 770,395 770,480" fill="none" stroke="var(--ink)" strokeWidth="1.3" />
              <line x1="770" y1="480" x2="670" y2="480" stroke="var(--accent-prearrival)" strokeDasharray="4 3" strokeWidth="1.5" />
              <circle cx="720" cy="480" r="4" fill="var(--accent-prearrival)" />
              <circle cx="670" cy="480" r="18" fill="none" stroke="var(--accent-prearrival)" strokeWidth="1.4" opacity="0.55" />
              <circle cx="670" cy="480" r="9" fill="none" stroke="var(--accent-observed)" strokeWidth="1.6" />
              <text x="496" y="562" fill="var(--accent-observed)" fontSize="10">PRE-REVEAL MATCH // RELATIONAL PERSISTENCE</text>
            </svg>
          </div>
        </div>
      }

    />
  );
}
