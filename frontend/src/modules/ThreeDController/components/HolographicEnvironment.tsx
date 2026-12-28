import React, { useMemo } from 'react';
import { ContactShadows, Environment, Grid } from '@react-three/drei';
import * as THREE from 'three';
import type { LightingSettingsState, QualityMode } from '../types';

interface EnvProps {
  lighting: LightingSettingsState;
  showGrid: boolean;
  showAxes: boolean;
  quality: QualityMode;
}

export const HolographicEnvironment: React.FC<EnvProps> = ({
  lighting,
  showGrid,
  showAxes,
  quality,
}) => {
  const particlePositions = useMemo(() => {
    const count = quality === 'performance' ? 80 : quality === 'ultra' ? 320 : 180;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 4.2 + ((i * 73) % 100) * 0.08;
      const theta = ((i * 137.5) * Math.PI) / 180;
      arr[i * 3] = Math.cos(theta) * r;
      arr[i * 3 + 1] = -1.8 + ((i * 29) % 100) * 0.065;
      arr[i * 3 + 2] = Math.sin(theta) * r;
    }
    return arr;
  }, [quality]);

  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    return g;
  }, [particlePositions]);

  React.useEffect(() => {
    return () => geom.dispose();
  }, [geom]);

  return (
    <>
      <color attach="background" args={[lighting.backgroundColor]} />
      <fog attach="fog" args={[lighting.backgroundColor, 10, 28]} />

      <ambientLight intensity={lighting.ambientIntensity} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={lighting.directionalIntensity}
        castShadow={quality !== 'performance'}
        color="#e0f2fe"
      />
      <pointLight position={[6, 4, 6]} intensity={lighting.pointCyanIntensity} color="#22d3ee" />
      <pointLight position={[-6, 1, 5]} intensity={lighting.pointPurpleIntensity} color="#a855f7" />
      <pointLight position={[0, -1.2, -5]} intensity={25} color="#3b82f6" />

      {lighting.environmentPreset !== 'none' && (
        <Environment preset={lighting.environmentPreset} />
      )}

      {/* JARVIS holographic concentric pedestal rings */}
      <group position={[0, -1.85, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 1.72, 96]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <ringGeometry args={[2.35, 2.38, 96]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[3.15, 3.17, 96]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {showGrid && (
        <Grid
          position={[0, -1.86, 0]}
          infiniteGrid
          cellSize={0.5}
          sectionSize={2.0}
          cellColor="#0f2942"
          sectionColor="#1d4ed8"
          fadeDistance={24}
          fadeStrength={1.6}
        />
      )}

      {showAxes && <axesHelper args={[3.2]} position={[0, -1.84, 0]} />}

      {quality !== 'performance' && (
        <ContactShadows position={[0, -1.84, 0]} opacity={0.45} scale={12} blur={2.4} far={5} />
      )}

      {/* Ambient holographic dust particles */}
      <points geometry={geom}>
        <pointsMaterial color="#38bdf8" size={0.045} transparent opacity={0.55} sizeAttenuation />
      </points>
    </>
  );
};
