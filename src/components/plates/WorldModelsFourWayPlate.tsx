import { useEffect, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import { useInViewport } from '../../lib/useInViewport';
import { Dots, Line, Wire } from '../iso/draw';
import {
  buildGaussianSplatScene,
  buildJepaManifoldScene,
  buildTemGraphScene,
  buildVideoFramesScene,
  CYCLE_MS,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './worldModelsAnatomy';

interface Props {
  plate: PlateMeta;
}

export default function WorldModelsFourWayPlate({ plate }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInViewport(stageRef);

  // Rest on Phase III pre-arrival / reveal contrast under reduced motion; loop continuously when visible.
  const [progress, setProgress] = useState<number>(0.68);
  const progressRef = useRef<number>(progress);
  progressRef.current = progress;

  useEffect(() => {
    if (!inView) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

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

  const video = buildVideoFramesScene(progress);
  const gsplat = buildGaussianSplatScene(progress);
  const jepa = buildJepaManifoldScene(progress);
  const tem = buildTemGraphScene(progress);

  return (
    <PlateSpreadFrame
      plate={plate}
      bare
      stage={
        <div ref={stageRef} className="wm-anatomy-grid">
          {/* Quadrant 01 · Video Generative: receding 2D pixel frame rollout + context drift */}
          <div className="wm-anatomy-cell">
            <svg
              className="iso-svg"
              viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
              role="img"
              aria-label="Video Generative: receding sequence of 2D frames from a finite context window showing unseen doorway drift"
              focusable="false"
            >
              <Line d={video.timeAxis} tone="lo" />
              <Line d={video.timeArrow} tone="lo" />
              <Line d={video.contextBracket} tone="hi" />
              {video.frames.map((fr) => (
                <g key={fr.key}>
                  <path className={fr.className} d={fr.outline} />
                  {fr.noiseDots.length > 0 && (
                    <Dots points={fr.noiseDots} size={0.85} tone="mid" />
                  )}
                  {fr.interiorLines.map((ln, idx) => (
                    <Line key={idx} d={ln.d} tone={ln.tone} dashed={ln.dashed} />
                  ))}
                  {fr.patchLines && <Line d={fr.patchLines} tone="faint" />}
                  {fr.driftShape && (
                    <path className="wm-drift-wash" d={fr.driftShape} />
                  )}
                </g>
              ))}
            </svg>
          </div>

          {/* Quadrant 02 · 3D Gaussian Splatting: soft colored anisotropic splats + orbiting frustum */}
          <div className="wm-anatomy-cell">
            <svg
              className="iso-svg"
              viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
              role="img"
              aria-label="3D Gaussian Splatting: frozen architectural interior volume of soft colored Gaussian splat blobs with an orbiting camera frustum"
              focusable="false"
            >
              <defs>
                <filter id="wm-gs-soft" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="2.6" />
                </filter>
              </defs>
              <Line d={gsplat.axes} tone="faint" />
              <Line d={gsplat.axisTicks} tone="lo" />
              <g filter="url(#wm-gs-soft)">
                {gsplat.blobs.map((b) => (
                  <ellipse
                    key={b.key}
                    className={`wm-gs-blob wm-gs-blob--${b.colorGroup}`}
                    cx={b.cx.toFixed(1)}
                    cy={b.cy.toFixed(1)}
                    rx={b.rx.toFixed(1)}
                    ry={b.ry.toFixed(1)}
                    transform={`rotate(${b.rot.toFixed(1)} ${b.cx.toFixed(1)} ${b.cy.toFixed(1)})`}
                  />
                ))}
              </g>
              <Line d={gsplat.frustumLines} tone="mid" dashed />
              <path className="wm-frame-plane" d={gsplat.frustumPlane} />
              <Dots points={[gsplat.frustumApex]} size={2.2} tone="hi" />
            </svg>
          </div>

          {/* Quadrant 03 · JEPA: 2D observation patch -> encoder funnel -> curved latent manifold prediction */}
          <div className="wm-anatomy-cell">
            <svg
              className="iso-svg"
              viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
              role="img"
              aria-label="JEPA: 2D pixel observation funneling through an encoder into a curved latent manifold with an action-conditioned predictive jump"
              focusable="false"
            >
              {/* Curved 3D latent manifold */}
              {jepa.manifoldQuads.map((q) => (
                <path key={q.key} className="wm-manifold-face" d={q.d} />
              ))}
              <Line d={jepa.manifoldCurves} tone="faint" />

              {/* Left 2D observation patch + encoder funnel */}
              <path className="wm-frame-plane" d={jepa.obsPatchOutline} />
              {jepa.obsActiveCells.map((d, idx) => (
                <path key={idx} className="wm-manifold-face" d={d} />
              ))}
              <Line d={jepa.obsGridLines} tone="lo" />
              <Line d={jepa.funnelRays} tone="lo" dashed />
              <path className="wm-encoder-prism" d={jepa.funnelBack} />
              <path className="wm-encoder-prism" d={jepa.funnelFront} />

              {/* Latent trajectory & predictive jump */}
              <Line d={jepa.latentTrail} tone="mid" />
              <Dots points={jepa.latentPoints} size={2.1} tone="mid" />
              {jepa.targetPulseRing && (
                <Line d={jepa.targetPulseRing} tone="observed" />
              )}
              {jepa.jumpArc && (
                <>
                  <Line d={jepa.jumpArc} tone="observed" />
                  <Dots
                    points={[jepa.jumpOrigin, jepa.jumpTarget]}
                    size={2.3}
                    tone="observed"
                  />
                </>
              )}
              <Dots points={[jepa.activePoint]} size={3.1} tone="hi" />
            </svg>
          </div>

          {/* Quadrant 04 · TEM: two-layer exploded factorized graph (g_t structural ring + M_t sensory cues) */}
          <div className="wm-anatomy-cell">
            <svg
              className="iso-svg"
              viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
              role="img"
              aria-label="TEM: two-layer factorized graph separating slow structural transitions g_t from fast room cue bindings M_t"
              focusable="false"
            >
              <defs>
                <filter id="wm-tem-blur" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="2.8" />
                </filter>
              </defs>

              {/* Corner vertical layer guides */}
              <Line d={tem.cornerGuides} tone="faint" dashed />

              {/* Lower stratum: g_t structural ring */}
              <path className="wm-tem-plane" d={tem.lowerPlane} />
              <Line d={tem.edgesBase} tone="lo" />
              <Line d={tem.edgesTraversed} tone="hi" />
              <Wire
                from={tem.returnEdge.from}
                to={tem.returnEdge.to}
                tone={tem.returnEdge.tone}
                dashed={tem.returnEdge.dashed}
                ends="none"
              />
              {tem.nodes.map((nd) => (
                <g key={nd.id}>
                  <Line d={nd.ringD} tone={nd.tone} />
                  <Dots points={[nd.dot]} size={1.8} tone={nd.tone} />
                </g>
              ))}
              <Dots points={[tem.walkerDot]} size={3.0} tone="hi" />

              {/* Vertical Hebbian binding threads M_t <-> g_t */}
              {tem.threads.map((th) => (
                <Wire
                  key={th.key}
                  from={th.from}
                  to={th.to}
                  tone={th.tone}
                  dashed={th.dashed}
                  size={1.4}
                />
              ))}

              {/* Upper stratum: M_t fast sensory cues */}
              <path className="wm-tem-plane" d={tem.upperPlane} />
              {tem.preArrivalHalo && (
                <g filter="url(#wm-tem-blur)">
                  <Line d={tem.preArrivalHalo} tone="prearrival" />
                </g>
              )}
              {tem.preArrivalHalo && (
                <Line d={tem.preArrivalHalo} tone="prearrival" dashed />
              )}
              {tem.cues.map((c) => (
                <Line key={c.key} d={c.d} tone={c.tone} />
              ))}
            </svg>
          </div>
        </div>
      }
    />
  );
}
