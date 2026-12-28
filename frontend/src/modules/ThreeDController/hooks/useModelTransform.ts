import { useCallback, useRef, useState } from 'react';
import type { Vec3 } from '../types';
import { SCALE_MAX, SCALE_MIN } from '../utils/gestureMapping';

export function useModelTransform() {
  const [position, setPosition] = useState<Vec3>({ x: 0, y: 0, z: 0 });
  const [rotation, setRotation] = useState<Vec3>({ x: 0, y: 0, z: 0 });
  const [scale, setScale] = useState<number>(1.0);
  const [exploded, setExploded] = useState<number>(0);

  // High-frequency targets mutated inside gesture loop without spamming React re-renders
  const targetRef = useRef({
    pos: { x: 0, y: 0, z: 0 },
    rot: { x: 0, y: 0, z: 0 },
    scale: 1.0,
  });

  const applyPosition = useCallback((next: Vec3) => {
    targetRef.current.pos = { ...next };
    setPosition({ ...next });
  }, []);

  const applyRotation = useCallback((next: Vec3) => {
    targetRef.current.rot = { ...next };
    setRotation({ ...next });
  }, []);

  const applyScale = useCallback((next: number) => {
    const clamped = Math.max(SCALE_MIN, Math.min(SCALE_MAX, Number(next.toFixed(3))));
    targetRef.current.scale = clamped;
    setScale(clamped);
  }, []);

  const resetAll = useCallback(() => {
    targetRef.current = {
      pos: { x: 0, y: 0, z: 0 },
      rot: { x: 0, y: 0, z: 0 },
      scale: 1.0,
    };
    setPosition({ x: 0, y: 0, z: 0 });
    setRotation({ x: 0, y: 0, z: 0 });
    setScale(1.0);
    setExploded(0);
  }, []);

  const syncFromRef = useCallback(() => {
    setPosition({
      x: Number(targetRef.current.pos.x.toFixed(2)),
      y: Number(targetRef.current.pos.y.toFixed(2)),
      z: Number(targetRef.current.pos.z.toFixed(2)),
    });
    setRotation({
      x: Number(targetRef.current.rot.x.toFixed(2)),
      y: Number(targetRef.current.rot.y.toFixed(2)),
      z: Number(targetRef.current.rot.z.toFixed(2)),
    });
    setScale(Number(targetRef.current.scale.toFixed(2)));
  }, []);

  return {
    position,
    rotation,
    scale,
    exploded,
    targetRef,
    setExploded,
    applyPosition,
    applyRotation,
    applyScale,
    resetAll,
    syncFromRef,
  };
}
