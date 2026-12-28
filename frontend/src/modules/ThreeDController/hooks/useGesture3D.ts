import { useEffect, useRef, useState } from 'react';
import { useGestureXStore } from '../../../store/useGestureXStore';
import type { Gesture3DMappings, InteractionMode, Vec3 } from '../types';
import {
  DISCRETE_COOLDOWN_MS,
  ROTATE_SENSITIVITY_DEFAULT,
  SCALE_MAX,
  SCALE_MIN,
  TRANSLATE_SENSITIVITY_DEFAULT,
} from '../utils/gestureMapping';

interface UseGesture3DParams {
  targetRef: React.MutableRefObject<{ pos: Vec3; rot: Vec3; scale: number }>;
  mappings: Gesture3DMappings;
  gesturesEnabled: boolean;
  rotateSensitivity?: number;
  translateSensitivity?: number;
  onToggleWireframe: () => void;
  onResetModel: () => void;
  onSyncHud: () => void;
}

export function useGesture3D({
  targetRef,
  mappings,
  gesturesEnabled,
  rotateSensitivity = ROTATE_SENSITIVITY_DEFAULT,
  translateSensitivity = TRANSLATE_SENSITIVITY_DEFAULT,
  onToggleWireframe,
  onResetModel,
  onSyncHud,
}: UseGesture3DParams) {
  const activeModule = useGestureXStore((s) => s.activeModule);
  const lastModuleResult = useGestureXStore((s) => s.lastModuleResult);
  const currentGesture = useGestureXStore((s) => s.currentGesture);
  const hands = useGestureXStore((s) => s.hands);

  const [interactionMode, setInteractionMode] = useState<InteractionMode>('idle');
  const [frozen, setFrozen] = useState(false);

  const lastWireframeTs = useRef(0);
  const lastResetTs = useRef(0);
  const lastHudSyncTs = useRef(0);

  useEffect(() => {
    if (!gesturesEnabled || activeModule !== 'three_d_controller') {
      setInteractionMode('idle');
      setFrozen(false);
      return;
    }
    if (!lastModuleResult || lastModuleResult.module !== 'three_d_controller') return;

    const now = performance.now();
    const isFrozen = Boolean(lastModuleResult.frozen);

    if (isFrozen && mappings.fist === 'freeze') {
      setFrozen(true);
      setInteractionMode('freeze');
      return;
    }
    setFrozen(false);

    // One-shot discrete gestures with cooldown protection
    if (lastModuleResult.toggle_wireframe && now - lastWireframeTs.current > DISCRETE_COOLDOWN_MS) {
      if (mappings.two_fingers === 'toggle_wireframe') {
        lastWireframeTs.current = now;
        setInteractionMode('wireframe');
        onToggleWireframe();
        return;
      } else if (mappings.two_fingers === 'reset_model') {
        lastWireframeTs.current = now;
        setInteractionMode('reset');
        onResetModel();
        return;
      }
    }

    if (lastModuleResult.reset_model && now - lastResetTs.current > DISCRETE_COOLDOWN_MS) {
      if (mappings.thumbs_up === 'reset_model') {
        lastResetTs.current = now;
        setInteractionMode('reset');
        onResetModel();
        return;
      } else if (mappings.thumbs_up === 'toggle_wireframe') {
        lastResetTs.current = now;
        setInteractionMode('wireframe');
        onToggleWireframe();
        return;
      }
    }

    const rdx = Number(lastModuleResult.rotate_dx ?? 0);
    const rdy = Number(lastModuleResult.rotate_dy ?? 0);
    const tdx = Number(lastModuleResult.translate_dx ?? 0);
    const tdy = Number(lastModuleResult.translate_dy ?? 0);
    const scaleDelta = Number(lastModuleResult.scale_delta ?? 0);
    const handCount = Number(lastModuleResult.hand_count ?? hands.length);
    const mode = String(lastModuleResult.mode || 'idle');

    // Two-hand proportional scaling
    if (handCount >= 2 && mappings.two_hands === 'scale' && Math.abs(scaleDelta) > 0.001) {
      targetRef.current.scale = Math.max(
        SCALE_MIN,
        Math.min(SCALE_MAX, targetRef.current.scale + scaleDelta * 3.0),
      );
      setInteractionMode('scale');
    } else if (mode === 'grab_move' && mappings.pinch_index === 'grab_move') {
      targetRef.current.pos.x = Math.max(-4.5, Math.min(4.5, targetRef.current.pos.x + tdx * translateSensitivity));
      targetRef.current.pos.y = Math.max(-3.0, Math.min(3.5, targetRef.current.pos.y - tdy * translateSensitivity));
      setInteractionMode('grab_move');
    } else if (mode === 'grab_move' && mappings.pinch_index === 'rotate') {
      targetRef.current.rot.y += tdx * rotateSensitivity;
      targetRef.current.rot.x += tdy * rotateSensitivity;
      setInteractionMode('rotate');
    } else if (mode === 'rotate' && mappings.open_palm === 'rotate') {
      targetRef.current.rot.y += rdx * rotateSensitivity;
      targetRef.current.rot.x += rdy * rotateSensitivity;
      setInteractionMode('rotate');
    } else if (mode === 'rotate' && mappings.open_palm === 'grab_move') {
      targetRef.current.pos.x = Math.max(-4.5, Math.min(4.5, targetRef.current.pos.x + rdx * translateSensitivity));
      targetRef.current.pos.y = Math.max(-3.0, Math.min(3.5, targetRef.current.pos.y - rdy * translateSensitivity));
      setInteractionMode('grab_move');
    } else {
      setInteractionMode('idle');
    }

    if (now - lastHudSyncTs.current > 120) {
      lastHudSyncTs.current = now;
      onSyncHud();
    }
  }, [
    gesturesEnabled,
    activeModule,
    lastModuleResult,
    hands.length,
    mappings,
    rotateSensitivity,
    translateSensitivity,
    onToggleWireframe,
    onResetModel,
    onSyncHud,
    targetRef,
  ]);

  return {
    interactionMode,
    frozen,
    activeModule,
    currentGesture,
    hands,
  };
}
