import type { ReactNode } from 'react';
import {
  pathOf,
  type AccentState,
  type Flat,
  type LineTone,
  type SolidPaths,
  type Tone,
} from '../../lib/iso-kit';

interface SolidProps {
  paths: SolidPaths;
  tone?: Tone;
  crease?: Tone | 'none';
  lit?: boolean;
  accent?: AccentState;
  flat?: boolean;
  className?: string;
  inner?: ReactNode;
  children?: ReactNode;
}

export function Solid({
  paths,
  tone = 'hi',
  crease = 'faint',
  lit = false,
  accent,
  flat = false,
  className,
  inner,
  children,
}: SolidProps) {
  return (
    <g
      className={className ? `iso-solid ${className}` : 'iso-solid'}
      data-lit={lit ? '' : undefined}
      data-accent={accent}
      data-seamless={paths.seamless ? '' : undefined}
    >
      <path className="iso-fill" d={paths.fill} />
      {flat
        ? null
        : paths.shades.map((d, shade) =>
            d ? <path key={shade} className="iso-shade" data-shade={shade} d={d} /> : null,
          )}
      {flat ? null : <path className="iso-top" d={paths.top} />}
      {crease === 'none' || !paths.crease ? null : (
        <path className="iso-line iso-crease" data-tone={crease} d={paths.crease} />
      )}
      {crease === 'none' || !paths.bevel ? null : (
        <path className="iso-line iso-bevel" data-tone={crease} d={paths.bevel} />
      )}
      {inner}
      <path className="iso-line iso-edge" data-tone={tone} d={paths.outline} />
      {children}
    </g>
  );
}

interface LineProps {
  d: string;
  tone?: LineTone;
  dotted?: boolean;
  dashed?: boolean;
  flow?: boolean;
  className?: string;
  free?: boolean | 'start' | 'end';
}

export function Line({
  d,
  tone = 'lo',
  dotted = false,
  dashed = false,
  flow = false,
  className,
  free,
}: LineProps) {
  if (!d) return null;
  return (
    <path
      className={className ? `iso-line ${className}` : 'iso-line'}
      data-tone={tone}
      data-dotted={dotted ? '' : undefined}
      data-dashed={dashed ? '' : undefined}
      data-flow={flow ? '' : undefined}
      data-free={free === true ? '' : free || undefined}
      d={d}
    />
  );
}

interface WireProps {
  from: Flat;
  to: Flat;
  via?: Flat[];
  tone?: LineTone;
  dotted?: boolean;
  dashed?: boolean;
  flow?: boolean;
  ends?: 'both' | 'from' | 'to' | 'none';
  size?: number;
}

const tenth = (value: number): number => Math.round(value * 10) / 10;

export function Wire({
  from,
  to,
  via = [],
  tone = 'lo',
  dotted = false,
  dashed = false,
  flow = false,
  ends = 'both',
  size = 1.2,
}: WireProps) {
  return (
    <g className="iso-wire" data-tone={tone}>
      <Line
        d={pathOf([from, ...via, to])}
        tone={tone}
        dotted={dotted}
        dashed={dashed}
        flow={flow}
      />
      {ends === 'both' || ends === 'from' ? (
        <circle className="iso-wire-end" cx={tenth(from[0])} cy={tenth(from[1])} r={size} />
      ) : null}
      {ends === 'both' || ends === 'to' ? (
        <circle className="iso-wire-end" cx={tenth(to[0])} cy={tenth(to[1])} r={size} />
      ) : null}
    </g>
  );
}

export function Dots({
  points,
  size = 0.5,
  tone = 'mid',
  pulse = false,
}: {
  points: Array<Flat | [number, number, number]>;
  size?: number;
  tone?: LineTone;
  pulse?: boolean;
}) {
  return (
    <g className="iso-dots" data-tone={tone}>
      {points.map(([x, y, alpha], index) => (
        <circle
          key={index}
          cx={tenth(x)}
          cy={tenth(y)}
          r={size}
          fillOpacity={alpha !== undefined && alpha < 1 ? Math.max(0, alpha) : undefined}
          data-pulse={pulse ? '' : undefined}
          style={
            pulse
              ? ({ '--pulse-at': `${(index * 137) % 1600}ms` } as React.CSSProperties)
              : undefined
          }
        />
      ))}
    </g>
  );
}

export function FaceText({
  transform,
  children,
  size = 3,
  tone = 'mid',
  anchor = 'start',
}: {
  transform: string;
  children: ReactNode;
  size?: number;
  tone?: LineTone;
  anchor?: 'start' | 'middle' | 'end';
}) {
  return (
    <text
      className="iso-face-text"
      data-tone={tone}
      transform={transform}
      fontSize={size}
      textAnchor={anchor}
    >
      {children}
    </text>
  );
}
