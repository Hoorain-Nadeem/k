import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';

// Hero object: the asset's QR identity as a 3D tile. It tilts toward the pointer and
// turns/grows with `scrollRef.progress` as the page dives into it.
const N = 21;

function QrTile({ scrollRef }) {
  const g = useRef(); const mesh = useRef();
  const cells = useMemo(() => {
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const out = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const corner = (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
      if (corner) {
        const lx = x < 7 ? x : x - (N - 7), ly = y < 7 ? y : y - (N - 7);
        if (lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4)) out.push({ x, y, f: true, h: 0.5 });
      } else if (rnd() > 0.5) out.push({ x, y, f: false, h: 0.15 + rnd() * 0.45 });
    }
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = new THREE.Object3D(); const c = new THREE.Color();
    cells.forEach((q, i) => {
      m.position.set(q.x - N / 2 + 0.5, N / 2 - q.y - 0.5, q.h / 2); m.scale.set(0.88, 0.88, q.h); m.updateMatrix();
      mesh.current.setMatrixAt(i, m.matrix); mesh.current.setColorAt(i, c.set(q.f ? '#f4bb3c' : '#2dbeaf'));
    });
    mesh.current.instanceMatrix.needsUpdate = true; mesh.current.instanceColor.needsUpdate = true;
  }, [cells]);
  useFrame((state, dt) => {
    const p = scrollRef?.current?.progress || 0;
    const { x, y } = state.pointer;
    g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, x * 0.5 - 0.3 + p * 1.2, 3, dt);
    g.current.rotation.x = THREE.MathUtils.damp(g.current.rotation.x, -y * 0.3 + 0.1, 3, dt);
    g.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.25;
    g.current.scale.setScalar(0.24 * (1 + p * 0.5));
  });
  return (
    <group ref={g} scale={0.24}>
      <mesh position={[0, 0, -0.1]}><boxGeometry args={[N + 1.2, N + 1.2, 0.2]} /><meshStandardMaterial color="#0f1a22" roughness={0.7} /></mesh>
      <instancedMesh ref={mesh} args={[null, null, cells.length]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.4} metalness={0.1} /></instancedMesh>
    </group>
  );
}

// Orbiting rings = the "scan" motion around the asset's identity
function Orbits() {
  const a = useRef(); const b = useRef();
  useFrame((s) => { const t = s.clock.elapsedTime; a.current.rotation.z = t * 0.25; b.current.rotation.z = -t * 0.18; });
  return (
    <>
      <mesh ref={a} rotation={[1.1, 0.2, 0]}><torusGeometry args={[3.7, 0.015, 8, 96]} /><meshBasicMaterial color="#2dbeaf" transparent opacity={0.6} /></mesh>
      <mesh ref={b} rotation={[0.4, 1.0, 0]}><torusGeometry args={[4.2, 0.012, 8, 96]} /><meshBasicMaterial color="#f4bb3c" transparent opacity={0.45} /></mesh>
    </>
  );
}

export default function ThreeScene({ scrollRef, still = false, lite = false }) {
  const [gone, setGone] = useState(false);
  // Stop rendering once the page has dived past the hero.
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setGone((scrollRef?.current?.progress || 0) >= 1), 250);
    return () => clearInterval(id);
  }, [scrollRef, still]);

  return (
    <Canvas dpr={[1, 1.6]} frameloop={still ? 'demand' : gone ? 'never' : 'always'} camera={{ fov: 42, position: [0, 0, 9] }} gl={{ alpha: true, antialias: !lite }}>
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 8]} intensity={1.4} />
      <QrTile scrollRef={scrollRef} />
      <Orbits />
      {!still && <Sparkles count={lite ? 25 : 55} scale={[9, 7, 4]} size={2.2} speed={0.3} color="#2dbeaf" />}
    </Canvas>
  );
}
