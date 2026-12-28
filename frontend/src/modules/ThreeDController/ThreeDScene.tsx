import React, { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float, Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useGestureXStore } from '../../store/useGestureXStore';

export type ShapeKind = 'torus' | 'cube' | 'sphere' | 'icosahedron';

interface SceneProps {
  shape: ShapeKind;
  resetSignal: number;
  wireframe: boolean;
}

const GestureMesh: React.FC<SceneProps> = ({ shape, resetSignal, wireframe }) => {
  const meshRef = useRef<THREE.Mesh | null>(null);
  const targetRot = useRef({ x: 0.3, y: 0.4 });
  const targetScale = useRef(1.0);
  const lastModuleResult = useGestureXStore((s) => s.lastModuleResult);
  const activeModule = useGestureXStore((s) => s.activeModule);

  useEffect(() => {
    targetRot.current = { x: 0.3, y: 0.4 };
    targetScale.current = 1.0;
  }, [resetSignal]);

  useEffect(() => {
    if (activeModule !== 'three_d_controller') return;
    if (!lastModuleResult || lastModuleResult.module !== 'three_d_controller') return;
    if (lastModuleResult.frozen) return;

    const dx = Number(lastModuleResult.rotate_dx ?? 0);
    const dy = Number(lastModuleResult.rotate_dy ?? 0);
    const scaleDelta = Number(lastModuleResult.scale_delta ?? 0);
    const zoomDelta = Number(lastModuleResult.zoom_delta ?? 0);

    targetRot.current.y += dx * 8.0;
    targetRot.current.x += dy * 8.0;
    targetScale.current = THREE.MathUtils.clamp(targetScale.current + scaleDelta * 2.5 - zoomDelta * 0.8, 0.45, 2.4);
  }, [lastModuleResult, activeModule]);

  useFrame((_, delta) => {
    const m = meshRef.current;
    if (!m) return;
    const t = Math.min(1, delta * 7);
    if (activeModule !== 'three_d_controller') {
      targetRot.current.y += delta * 0.25;
    }
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, targetRot.current.x, t);
    m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, targetRot.current.y, t);
    const nextScale = THREE.MathUtils.lerp(m.scale.x, targetScale.current, t);
    m.scale.setScalar(nextScale);
  });

  return (
    <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.35}>
      <mesh ref={meshRef} castShadow>
        {shape === 'cube' && <boxGeometry args={[1.8, 1.8, 1.8]} />}
        {shape === 'sphere' && <sphereGeometry args={[1.25, 48, 48]} />}
        {shape === 'torus' && <torusKnotGeometry args={[0.95, 0.32, 160, 32]} />}
        {shape === 'icosahedron' && <icosahedronGeometry args={[1.35, 1]} />}
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#4f46e5"
          emissiveIntensity={0.35}
          metalness={0.65}
          roughness={0.22}
          wireframe={wireframe}
        />
      </mesh>
    </Float>
  );
};

export const ThreeDScene: React.FC<SceneProps> = (props) => {
  const [contextLost, setContextLost] = React.useState(false);

  if (contextLost) {
    return (
      <div className="h-[460px] w-full rounded-2xl border border-amber-400/30 bg-[#050814] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-amber-200">WebGL rendering context was lost.</p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="mt-3 rounded-xl bg-slate-800 px-4 py-2 text-xs text-white hover:bg-slate-700"
        >
          Restore 3D Viewport
        </button>
      </div>
    );
  }

  return (
    <div className="h-[460px] w-full rounded-2xl overflow-hidden border border-white/10 bg-[#050814]">
      <Canvas
        camera={{ position: [0, 1.2, 5.2], fov: 45 }}
        shadows
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <color attach="background" args={['#050814']} />
        <ambientLight intensity={0.45} />
        <pointLight position={[6, 6, 6]} intensity={90} color="#22d3ee" />
        <pointLight position={[-6, -2, 4]} intensity={70} color="#a855f7" />
        <GestureMesh {...props} />
        <Grid position={[0, -2.0, 0]} infiniteGrid cellColor="#1e293b" sectionColor="#334155" fadeDistance={22} />
        <ContactShadows position={[0, -1.98, 0]} opacity={0.4} scale={12} blur={2.4} />
        <OrbitControls enableDamping />
      </Canvas>
    </div>
  );
};

export default ThreeDScene;
