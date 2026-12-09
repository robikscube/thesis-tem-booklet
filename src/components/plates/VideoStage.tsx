import React, { useEffect, useRef } from 'react';
import { withBase } from '../../lib/paths';
import { useInViewport } from '../../lib/useInViewport';

interface Props {
  src: string;
  poster?: string;
}

export default function VideoStage({ src, poster }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const inView = useInViewport(videoRef, '40px 0px');

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (inView) {
      vid.play().catch(() => {
        /* ignore autoplay rejection */
      });
    } else {
      vid.pause();
    }
  }, [inView]);

  return (
    <div className="stage-canvas-wrap">
      <video
        ref={videoRef}
        src={withBase(src)}
        poster={poster ? withBase(poster) : undefined}
        muted
        loop
        playsInline
        preload="metadata"
        style={{ width: '100%', height: 'auto', maxHeight: '78vh' }}
      />
    </div>
  );
}
