import PlateSpreadFrame, { type PlateMeta } from '../PlateSpreadFrame';

interface Props {
  plate: PlateMeta;
}

type P = { x: number; y: number };

const ORIGIN = { x: 600, y: 360 };
const ISO_X = 26;
const ISO_Y = 15;
const Z_SCALE = 70;

function iso(x: number, y: number, z = 0): P {
  return {
    x: ORIGIN.x + (x - y) * ISO_X,
    y: ORIGIN.y + (x + y) * ISO_Y - z * Z_SCALE,
  };
}

function poly(points: P[]): string {
  return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

function line(a: P, b: P, props: Record<string, unknown>) {
  return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...props} />;
}

const GRID_X = 12;
const GRID_Y = 8;
const SLAB_X = 14;
const SLAB_Y = 9;
const UPPER_Z = 3.2;

const cells: Array<{ i: number; j: number; pts: string; tone: number }> = [];
for (let j = 0; j < GRID_Y; j += 1) {
  for (let i = 0; i < GRID_X; i += 1) {
    const x0 = (i / GRID_X) * SLAB_X;
    const x1 = ((i + 1) / GRID_X) * SLAB_X;
    const y0 = (j / GRID_Y) * SLAB_Y;
    const y1 = ((j + 1) / GRID_Y) * SLAB_Y;
    const tone = (i * 7 + j * 11) % 23 === 0 ? 1 : 0;
    cells.push({
      i,
      j,
      pts: poly([iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)]),
      tone,
    });
  }
}

const binding = iso(6.2, 5.2, UPPER_Z);
const gLower = iso(4.1, 6.8, 0);
const xLower = iso(8.6, 3.4, 0);
const gThread = [iso(4.1, 6.8, 0), iso(4.1, 6.8, 1.15), iso(5.45, 5.9, 1.75), binding];
const xThread = [iso(8.6, 3.4, 0), iso(8.6, 3.4, 1.15), iso(7.2, 4.5, 1.75), binding];

const frameX = 10.7;
const frameY0 = 3.1;
const frameY1 = 6.4;
const postA = iso(frameX, frameY0, UPPER_Z);
const postB = iso(frameX, frameY1, UPPER_Z);
const postATop = iso(frameX, frameY0, 5.1);
const postBTop = iso(frameX, frameY1, 5.1);
const thresholdMid = iso(frameX, (frameY0 + frameY1) / 2, 4.1);
const fan = [2.4, 4.75, 7.1].map((y) => iso(14.2, y, 4.2));

export default function TwoSpeedBrainPlate({ plate }: Props) {
  return (
    <PlateSpreadFrame
      plate={plate}
      stage={
        <svg
          className="stage-svg"
          viewBox="0 0 1200 760"
          role="img"
          aria-labelledby="two-speed-title two-speed-desc"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          <title id="two-speed-title">Exploded section of slow structural grammar and fast episodic memory</title>
          <desc id="two-speed-desc">
            Two offset isometric planes. The lower plane is a dense frozen grid of ninety-six
            layouts. The upper plane is wiped at each threshold; cyan threads bind abstract
            location and sensory cue, while scarlet dashed vectors project pre-arrival hypotheses.
          </desc>

          <defs>
            <pattern id="wipeHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="7" stroke="var(--rule)" strokeWidth="0.7" />
            </pattern>
          </defs>

          <text x="52" y="54" fill="var(--ink-muted)" fontSize="10.5" letterSpacing="1.6">
            SECTION A–A · EXPLODED TWO-STRATA MODEL
          </text>
          <text x="52" y="74" fill="var(--ink-muted)" fontSize="9.5" letterSpacing="1.2">
            NOT A NEURAL DIAGRAM · ARCHITECTURAL PROJECTION OF FROZEN WEIGHTS AND FAST STATE
          </text>

          {/* lower slab body */}
          <polygon
            points={poly([
              iso(0, 0, 0),
              iso(SLAB_X, 0, 0),
              iso(SLAB_X, 0, -0.26),
              iso(0, 0, -0.26),
            ])}
            fill="var(--surface-subtle)"
            stroke="var(--rule)"
            strokeWidth="0.8"
          />
          <polygon
            points={poly([
              iso(SLAB_X, 0, 0),
              iso(SLAB_X, SLAB_Y, 0),
              iso(SLAB_X, SLAB_Y, -0.26),
              iso(SLAB_X, 0, -0.26),
            ])}
            fill="var(--surface-subtle)"
            stroke="var(--rule)"
            strokeWidth="0.8"
          />
          <polygon
            points={poly([iso(0, 0, 0), iso(SLAB_X, 0, 0), iso(SLAB_X, SLAB_Y, 0), iso(0, SLAB_Y, 0)])}
            fill="var(--bg)"
            stroke="var(--rule-strong)"
            strokeWidth="1"
          />

          {cells.map((cell) => (
            <polygon
              key={`c-${cell.i}-${cell.j}`}
              points={cell.pts}
              fill={cell.tone ? 'var(--ink-muted)' : 'transparent'}
              fillOpacity={cell.tone ? 0.22 : 0}
              stroke="var(--rule)"
              strokeWidth="0.75"
            />
          ))}

          {/* structural spine lines */}
          {[2, 4, 6, 8, 10, 12].map((x) => (
            <g key={`sx-${x}`}>
              {line(iso(x, 0, 0.01), iso(x, SLAB_Y, 0.01), {
                stroke: 'var(--rule-strong)',
                strokeWidth: 0.7,
                opacity: 0.7,
              })}
            </g>
          ))}
          {[2, 4, 6, 8].map((y) => (
            <g key={`sy-${y}`}>
              {line(iso(0, y, 0.01), iso(SLAB_X, y, 0.01), {
                stroke: 'var(--rule-strong)',
                strokeWidth: 0.7,
                opacity: 0.7,
              })}
            </g>
          ))}

          <text x="52" y="498" fontSize="11" fill="var(--ink)" letterSpacing="1.4">
            W · SLOW STRUCTURAL GRAMMAR
          </text>
          <text x="52" y="516" fontSize="9" fill="var(--ink-muted)" letterSpacing="1">
            96 LAYOUTS COMPRESSED · FROZEN AT INFERENCE
          </text>
          <line x1="300" y1="506" x2={iso(1.2, 7.4).x} y2={iso(1.2, 7.4).y} stroke="var(--rule-strong)" strokeWidth="0.8" />
          <text x="910" y="706" fontSize="9" fill="var(--ink-muted)" letterSpacing="1.1">
            96 × 23 EDGE GRAMMAR
          </text>
          <line x1="906" y1="700" x2={iso(11.2, 1.2).x} y2={iso(11.2, 1.2).y} stroke="var(--rule-strong)" strokeWidth="0.8" />

          {/* exploded gap dimension */}
          <line x1="318" y1={iso(0, 0, 0).y} x2="318" y2={iso(0, 0, UPPER_Z).y} stroke="var(--rule-strong)" strokeWidth="0.8" />
          <line x1="310" y1={iso(0, 0, 0).y} x2="326" y2={iso(0, 0, 0).y} stroke="var(--rule-strong)" strokeWidth="0.8" />
          <line x1="310" y1={iso(0, 0, UPPER_Z).y} x2="326" y2={iso(0, 0, UPPER_Z).y} stroke="var(--rule-strong)" strokeWidth="0.8" />
          <text
            x="302"
            y={(iso(0, 0, 0).y + iso(0, 0, UPPER_Z).y) / 2}
            fontSize="9"
            fill="var(--ink-muted)"
            letterSpacing="1"
            transform={`rotate(-90 302 ${(iso(0, 0, 0).y + iso(0, 0, UPPER_Z).y) / 2})`}
            textAnchor="middle"
          >
            M_t RESET · EVERY ENTRY
          </text>

          {/* upper thin plane */}
          <polygon
            points={poly([iso(0, 0, UPPER_Z), iso(10, 0, UPPER_Z), iso(10, SLAB_Y, UPPER_Z), iso(0, SLAB_Y, UPPER_Z)])}
            fill="var(--surface-subtle)"
            stroke="var(--rule-strong)"
            strokeWidth="1.1"
          />
          <polygon
            points={poly([iso(0.3, 0.4, UPPER_Z), iso(9.7, 0.4, UPPER_Z), iso(9.7, 8.6, UPPER_Z), iso(0.3, 8.6, UPPER_Z)])}
            fill="url(#wipeHatch)"
            opacity="0.32"
          />
          {[2, 4, 6, 8].map((x) => (
            <g key={`ux-${x}`}>
              {line(iso(x, 0, UPPER_Z), iso(x, 0.22, UPPER_Z), { stroke: 'var(--rule-strong)', strokeWidth: 0.8 })}
            </g>
          ))}
          {[2, 4, 6, 8].map((y) => (
            <g key={`uy-${y}`}>
              {line(iso(0, y, UPPER_Z), iso(0.22, y, UPPER_Z), { stroke: 'var(--rule-strong)', strokeWidth: 0.8 })}
            </g>
          ))}

          <text x="330" y="240" fontSize="11" fill="var(--ink)" letterSpacing="1.4">
            M_t · FAST EPISODIC MEMORY
          </text>
          <text x="330" y="257" fontSize="9" fill="var(--ink-muted)" letterSpacing="1">
            THIN PLANE · WIPED BLANK AT EACH THRESHOLD
          </text>
          <line x1="520" y1="248" x2={iso(1.0, 1.0, UPPER_Z).x} y2={iso(1.0, 1.0, UPPER_Z).y} stroke="var(--rule-strong)" strokeWidth="0.8" />

          {/* cyan binding threads */}
          <polyline
            points={poly(gThread)}
            fill="none"
            stroke="var(--accent-observed)"
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />
          <polyline
            points={poly(xThread)}
            fill="none"
            stroke="var(--accent-observed)"
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />
          <rect x={gLower.x - 3} y={gLower.y - 3} width="6" height="6" fill="var(--accent-observed)" />
          <rect x={xLower.x - 3} y={xLower.y - 3} width="6" height="6" fill="var(--accent-observed)" />
          <rect x={binding.x - 4.5} y={binding.y - 4.5} width="9" height="9" fill="var(--bg)" stroke="var(--accent-observed)" strokeWidth="1.4" />
          <text x={gLower.x - 10} y={gLower.y + 18} textAnchor="end" fontSize="9.5" fill="var(--accent-observed)" letterSpacing="0.6">
            g_t · ABSTRACT LOCATION
          </text>
          <text x={xLower.x + 8} y={xLower.y + 16} fontSize="9.5" fill="var(--accent-observed)" letterSpacing="0.6">
            x_t · UNLABELED CUE
          </text>
          <text x={binding.x + 10} y={binding.y - 8} fontSize="9" fill="var(--accent-observed)" letterSpacing="0.8">
            HEBBIAN BINDING
          </text>

          {/* threshold frame */}
          {line(postA, postATop, { stroke: 'var(--rule-strong)', strokeWidth: 1.4 })}
          {line(postB, postBTop, { stroke: 'var(--rule-strong)', strokeWidth: 1.4 })}
          {line(postATop, postBTop, { stroke: 'var(--rule-strong)', strokeWidth: 1.4 })}
          {line(iso(frameX, frameY0, UPPER_Z), iso(frameX, frameY0, UPPER_Z - 0.16), {
            stroke: 'var(--accent-prearrival)',
            strokeWidth: 2,
          })}
          {line(iso(frameX, frameY1, UPPER_Z), iso(frameX, frameY1, UPPER_Z - 0.16), {
            stroke: 'var(--accent-prearrival)',
            strokeWidth: 2,
          })}
          <text x={thresholdMid.x - 4} y={postATop.y - 12} fontSize="9.5" fill="var(--accent-prearrival)" letterSpacing="1.1" textAnchor="middle">
            THRESHOLD
          </text>

          {/* pre-arrival projections */}
          {fan.map((target, idx) => (
            <g key={`fan-${idx}`}>
              <line
                x1={iso(9.6, 4.75, UPPER_Z).x}
                y1={iso(9.6, 4.75, UPPER_Z).y}
                x2={target.x}
                y2={target.y}
                stroke="var(--accent-prearrival)"
                strokeWidth="1.1"
                strokeDasharray="5 5"
              />
              <rect x={target.x - 4} y={target.y - 4} width="8" height="8" fill="none" stroke="var(--accent-prearrival)" strokeWidth="1.1" />
            </g>
          ))}
          <text x="1020" y="196" fontSize="9.5" fill="var(--accent-prearrival)" letterSpacing="1" textAnchor="end">
            PRE-ARRIVAL VECTORS
          </text>
          <text x="1020" y="211" fontSize="8.5" fill="var(--ink-muted)" letterSpacing="0.8" textAnchor="end">
            UNVISITED · UNVERIFIED
          </text>
          <line x1="930" y1="200" x2={thresholdMid.x + 14} y2={thresholdMid.y - 20} stroke="var(--accent-prearrival)" strokeWidth="0.8" strokeDasharray="3 4" />

          {/* lower annotation leader */}
          <line x1="200" y1="600" x2={iso(2.2, 7.4).x} y2={iso(2.2, 7.4).y} stroke="var(--rule-strong)" strokeWidth="0.8" />
          <text x="52" y="592" fontSize="10" fill="var(--ink)" letterSpacing="1.3">
            LOWER STRATUM
          </text>
          <text x="52" y="608" fontSize="9" fill="var(--ink-muted)" letterSpacing="0.9">
            SHARED ACROSS ALL BUILDINGS
          </text>
          <text x="52" y="623" fontSize="9" fill="var(--ink-muted)" letterSpacing="0.9">
            DOES NOT CHANGE AT TEST TIME
          </text>

          {/* legend */}
          <g transform="translate(52 672)">
            <line x1="0" y1="0" x2="28" y2="0" stroke="var(--accent-observed)" strokeWidth="1.5" />
            <text x="38" y="3.5" fontSize="9" fill="var(--ink-muted)" letterSpacing="0.8">OBSERVED / LOCKED LOOP</text>
            <line x1="250" y1="0" x2="278" y2="0" stroke="var(--accent-prearrival)" strokeWidth="1.1" strokeDasharray="5 5" />
            <text x="288" y="3.5" fontSize="9" fill="var(--ink-muted)" letterSpacing="0.8">PRE-ARRIVAL / UNVERIFIED</text>
            <line x1="500" y1="0" x2="528" y2="0" stroke="var(--accent-retained)" strokeWidth="1" />
            <text x="538" y="3.5" fontSize="9" fill="var(--ink-muted)" letterSpacing="0.8">RETAINED / UNACTIVATED</text>
          </g>
        </svg>
      }
    />
  );
}
