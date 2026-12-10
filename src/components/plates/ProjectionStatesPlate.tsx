import { useEffect, useRef, useState } from 'react';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import StageLoopToggle from './StageLoopToggle';
import { withBase } from '../../lib/paths';
import { useInViewport } from '../../lib/useInViewport';

interface Props {
  plate: PlateMeta;
}

const POSTERS = [
  {
    id: 'v1-primary',
    src: 'media/library/seq_v1_poster.png',
    alt: 'House 3 projection sequence V1 primary frame',
  },
  {
    id: 'v1-prereveal',
    src: 'media/03-02/seq_v1_prereveal.png',
    alt: 'House 3 projection sequence V1 pre-reveal doorway pause frame',
  },
  {
    id: 'v2-alt',
    src: 'media/03-02/seq_v2_poster.png',
    alt: 'House 3 projection sequence V2 alternate walk frame',
  },
  {
    id: 'v3-var',
    src: 'media/library/seq_v3_poster.png',
    alt: 'House 3 projection sequence V3 variation frame',
  },
];

export default function ProjectionStatesPlate({ plate }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewport(wrapRef);
  const [idx, setIdx] = useState(1);
  const [paused, setPaused] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    if (!inView || paused || zoomed) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % POSTERS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [inView, paused, zoomed]);

  const active = POSTERS[idx]!;

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <div ref={wrapRef} style={{ width: '100%' }}>
          <div
            className={`plate-stage__media ${zoomed ? 'is-zoomed' : ''}`}
            onClick={() => setZoomed((z) => !z)}
            title="Click to toggle 2x optical zoom"
          >
            <img
              src={withBase(active.src)}
              alt={active.alt}
              className="plate-stage__image"
              loading="lazy"
            />
          </div>
          <StageLoopToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
        </div>
      }
    />
  );
}
