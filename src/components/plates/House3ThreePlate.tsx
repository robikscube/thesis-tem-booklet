import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import PlateSpreadFrame, { type PlateMeta } from './PlateSpreadFrame';
import StageLoopToggle from './StageLoopToggle';
import { readThemePalette, parseRgbTuple } from '../../lib/themeTokens';
import { useInViewport } from '../../lib/useInViewport';
import { useCanvasResize } from '../../lib/useCanvasResize';

interface Props {
  plate: PlateMeta;
}

const NODES_3D: Array<{ id: string; x: number; y: number; z: number }> = [
  { id: 'ext', x: -1.8, y: 0.0, z: 1.8 },
  { id: '1', x: -0.6, y: 0.4, z: 1.4 },
  { id: '4', x: -1.8, y: 0.4, z: 0.4 },
  { id: '5', x: 0.6, y: 0.4, z: 1.8 },
  { id: '2', x: 0.2, y: 1.05, z: 0.2 },
  { id: 'T', x: 1.3, y: 1.05, z: 0.5 },
  { id: '6', x: 1.5, y: 1.4, z: -1.0 },
  { id: '3', x: -0.4, y: 1.4, z: -1.3 },
  { id: 'a', x: -1.6, y: 1.4, z: -1.5 },
];

const EDGES_3D: Array<[string, string, 'walk' | 'vellum']> = [
  ['ext', '1', 'walk'],
  ['ext', '2', 'walk'],
  ['ext', '3', 'walk'],
  ['1', '4', 'walk'],
  ['1', '5', 'walk'],
  ['1', '2', 'vellum'],
  ['3', '2', 'vellum'],
  ['2', 'T', 'walk'],
  ['2', '6', 'walk'],
  ['6', '3', 'walk'],
  ['3', 'a', 'walk'],
];

export default function House3ThreePlate({ plate }: Props) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inView = useInViewport(wrapRef, '80px 0px');
  const size = useCanvasResize(wrapRef);

  const [paused, setPaused] = useState(false);
  const [showCone, setShowCone] = useState(true);
  const yawRef = useRef(0.55);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const palette = readThemePalette(wrapRef.current);
    const [bgR, bgG, bgB] = parseRgbTuple(palette.cutoutBg);
    const [inkR, inkG, inkB] = parseRgbTuple(palette.ink);
    const [obsR, obsG, obsB] = parseRgbTuple(palette.observed);
    const [preR, preG, preB] = parseRgbTuple(palette.prearrival);
    const [retR, retG, retB] = parseRgbTuple(palette.retained);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(size.dpr);
    renderer.setSize(size.width, size.height, false);
    renderer.setClearColor(new THREE.Color(bgR / 255, bgG / 255, bgB / 255), 1);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, size.width / Math.max(1, size.height), 0.1, 50);

    const root = new THREE.Group();
    scene.add(root);

    const inkColor = new THREE.Color(inkR / 255, inkG / 255, inkB / 255);
    const obsColor = new THREE.Color(obsR / 255, obsG / 255, obsB / 255);
    const preColor = new THREE.Color(preR / 255, preG / 255, preB / 255);
    const retColor = new THREE.Color(retR / 255, retG / 255, retB / 255);

    const baseBox = new THREE.BoxGeometry(4.8, 0.04, 4.1);
    const baseEdges = new THREE.EdgesGeometry(baseBox);
    root.add(new THREE.LineSegments(baseEdges, new THREE.LineBasicMaterial({ color: retColor })));

    const tiers: Array<[number, number, number, number, number, number]> = [
      [-0.4, 0.2, 1.35, 3.0, 0.4, 0.9],
      [0.3, 0.525, 0.25, 2.8, 1.05, 1.0],
      [-0.1, 0.7, -1.2, 3.6, 1.4, 1.1],
    ];
    tiers.forEach(([px, py, pz, w, h, d]) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const edges = new THREE.EdgesGeometry(geo);
      const lines = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: inkColor }));
      lines.position.set(px, py, pz);
      root.add(lines);
    });

    const byId = new Map(NODES_3D.map((n) => [n.id, n]));
    const sphereGeo = new THREE.SphereGeometry(0.08, 10, 10);
    NODES_3D.forEach((n) => {
      const col = n.id === 'ext' ? obsColor : n.id === '3' ? preColor : inkColor;
      const m = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: col }));
      m.position.set(n.x, n.y + 0.08, n.z);
      root.add(m);
    });

    EDGES_3D.forEach(([a, b, kind]) => {
      const na = byId.get(a);
      const nb = byId.get(b);
      if (!na || !nb) return;
      const pts = [
        new THREE.Vector3(na.x, na.y + 0.08, na.z),
        new THREE.Vector3(nb.x, nb.y + 0.08, nb.z),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat =
        kind === 'vellum'
          ? new THREE.LineDashedMaterial({ color: preColor, dashSize: 0.14, gapSize: 0.1 })
          : new THREE.LineBasicMaterial({ color: obsColor });
      const line = new THREE.Line(geo, mat);
      if (kind === 'vellum') line.computeLineDistances();
      root.add(line);
    });

    const coneGroup = new THREE.Group();
    const projOrigin = new THREE.Vector3(0, 3.6, 3.8);
    const corners = [
      new THREE.Vector3(-2.1, 1.4, -1.7),
      new THREE.Vector3(2.1, 1.4, -1.7),
      new THREE.Vector3(2.1, 0.2, 1.9),
      new THREE.Vector3(-2.1, 0.2, 1.9),
    ];
    corners.forEach((c) => {
      const geo = new THREE.BufferGeometry().setFromPoints([projOrigin, c]);
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({ color: retColor, dashSize: 0.18, gapSize: 0.12 }),
      );
      line.computeLineDistances();
      coneGroup.add(line);
    });
    coneGroup.visible = showCone;
    root.add(coneGroup);

    let raf = 0;
    let last = performance.now();
    const pitch = 0.48;
    const dist = 6.4;

    const drawFrame = () => {
      const yaw = yawRef.current;
      camera.position.set(
        dist * Math.cos(pitch) * Math.sin(yaw),
        dist * Math.sin(pitch) + 0.6,
        dist * Math.cos(pitch) * Math.cos(yaw),
      );
      camera.lookAt(0, 0.7, 0);
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused) {
        yawRef.current += dt * 0.22;
      }
      drawFrame();
      if (inView && !paused) {
        raf = requestAnimationFrame(tick);
      }
    };

    drawFrame();
    if (inView && !paused) {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, [inView, paused, showCone, size.width, size.height, size.dpr]);

  return (
    <PlateSpreadFrame
      bare
      plate={plate}
      stage={
        <div ref={wrapRef} className="stage-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="stage-three-canvas"
            aria-label="House 3 three-tier wireframe cutaway and 35 degree projection cone"
          />
          <StageLoopToggle paused={paused} onToggle={() => setPaused((p) => !p)} />
          <svg
            className="stage-svg print-only-fallback"
            viewBox="0 0 720 420"
            role="img"
            aria-label="Static wireframe fallback of House 3 cutaway"
          >
            <rect x="70" y="60" width="580" height="300" fill="none" stroke="var(--rule-strong)" />
            <rect x="110" y="90" width="500" height="80" fill="none" stroke="var(--ink)" />
            <rect x="140" y="185" width="440" height="75" fill="none" stroke="var(--ink)" />
            <rect x="170" y="275" width="380" height="60" fill="none" stroke="var(--ink-muted)" />
            <line x1="360" y1="310" x2="290" y2="225" stroke="var(--accent-observed)" strokeWidth="2" />
            <line x1="290" y1="225" x2="430" y2="225" stroke="var(--accent-prearrival)" strokeDasharray="4 4" strokeWidth="2" />
            <line x1="430" y1="225" x2="360" y2="130" stroke="var(--accent-observed)" strokeWidth="2" />
          </svg>
        </div>
      }
      controls={
        <div className="ledger-btn-row">
          <button
            type="button"
            className="ledger-btn"
            aria-pressed={showCone}
            onClick={() => setShowCone((v) => !v)}
          >
            35° CONE
          </button>
        </div>
      }
    />
  );
}
