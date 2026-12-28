import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  CameraPreset,
  LightingSettingsState,
  LoadedModelBundle,
  MaterialSettingsState,
  ProjectionMode,
  QualityMode,
  Vec3,
} from '../types';
import { HolographicEnvironment } from './HolographicEnvironment';

export interface ModelViewerHandle {
  captureScreenshot: () => string | null;
}

interface ModelViewerProps {
  bundle: LoadedModelBundle | null;
  targetRef: React.MutableRefObject<{ pos: Vec3; rot: Vec3; scale: number }>;
  materialState: MaterialSettingsState;
  materialRestoreSignal: number;
  lighting: LightingSettingsState;
  exploded: number;
  selectedUuid: string | null;
  onSelectMesh: (uuid: string | null) => void;
  showGrid: boolean;
  showAxes: boolean;
  showBBox: boolean;
  cameraPreset: CameraPreset;
  cameraResetTick: number;
  projection: ProjectionMode;
  quality: QualityMode;
  frozen: boolean;
  // Animation props
  activeClipIndex: number;
  animPlaying: boolean;
  animLoop: boolean;
  animSpeed: number;
  animStopTick: number;
  animSeekTime: number | null;
  onAnimProgress: (current: number, duration: number) => void;
  onMeshTransformResetTick: number;
}

interface InnerSceneProps extends ModelViewerProps {
  onBindGl: (gl: THREE.WebGLRenderer) => void;
}

const InnerScene: React.FC<InnerSceneProps> = ({
  bundle,
  targetRef,
  materialState,
  materialRestoreSignal,
  lighting,
  exploded,
  selectedUuid,
  onSelectMesh,
  showGrid,
  showAxes,
  showBBox,
  cameraPreset,
  cameraResetTick,
  quality,
  frozen,
  activeClipIndex,
  animPlaying,
  animLoop,
  animSpeed,
  animStopTick,
  animSeekTime,
  onAnimProgress,
  onMeshTransformResetTick,
  onBindGl,
}) => {
  const { gl, camera } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const lastReportRef = useRef(0);
  const bboxHelperRef = useRef<THREE.Box3Helper | null>(null);

  useEffect(() => {
    onBindGl(gl);
  }, [gl, onBindGl]);

  // Camera presets
  useEffect(() => {
    const presetMap: Record<CameraPreset, [number, number, number]> = {
      default: [0, 1.35, 5.4],
      front: [0, 0.2, 5.4],
      back: [0, 0.2, -5.4],
      top: [0, 6.2, 0.01],
      side: [5.4, 0.2, 0],
    };
    const [x, y, z] = presetMap[cameraPreset];
    camera.position.set(x, y, z);
    camera.lookAt(0, 0, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [cameraPreset, cameraResetTick, camera]);

  // AnimationMixer lifecycle
  useEffect(() => {
    if (!bundle || bundle.animations.length === 0) {
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      actionRef.current = null;
      return;
    }
    const mixer = new THREE.AnimationMixer(bundle.object);
    mixerRef.current = mixer;
    const clip = bundle.animations[Math.min(activeClipIndex, bundle.animations.length - 1)];
    const action = mixer.clipAction(clip);
    action.setLoop(animLoop ? THREE.LoopRepeat : THREE.LoopOnce, animLoop ? Infinity : 1);
    action.clampWhenFinished = !animLoop;
    action.play();
    action.paused = !animPlaying;
    actionRef.current = action;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(bundle.object);
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [bundle, activeClipIndex]);

  useEffect(() => {
    if (actionRef.current) {
      actionRef.current.paused = !animPlaying;
      actionRef.current.timeScale = animSpeed;
      actionRef.current.setLoop(animLoop ? THREE.LoopRepeat : THREE.LoopOnce, animLoop ? Infinity : 1);
    }
  }, [animPlaying, animSpeed, animLoop]);

  useEffect(() => {
    if (actionRef.current) {
      actionRef.current.stop();
      actionRef.current.reset();
      actionRef.current.play();
      actionRef.current.paused = true;
    }
  }, [animStopTick]);

  useEffect(() => {
    if (actionRef.current && animSeekTime !== null) {
      actionRef.current.time = animSeekTime;
      mixerRef.current?.update(0);
    }
  }, [animSeekTime]);

  // Apply material edits safely on cloned per-mesh materials
  useEffect(() => {
    if (!bundle) return;
    bundle.object.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const isSelected = selectedUuid === mesh.uuid;
      mats.forEach((m) => {
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = materialState.wireframe;
        }
        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          if (materialState.holographic) {
            m.color.set('#22d3ee');
            m.emissive.set('#0284c7');
            m.emissiveIntensity = 0.85;
            m.transparent = true;
            m.opacity = 0.58;
            m.metalness = 0.2;
            m.roughness = 0.15;
          } else {
            m.color.set(materialState.color);
            m.emissive.set(isSelected ? '#a855f7' : materialState.emissive);
            m.emissiveIntensity = isSelected ? Math.max(0.55, materialState.emissiveIntensity) : materialState.emissiveIntensity;
            m.metalness = materialState.metalness;
            m.roughness = materialState.roughness;
            m.transparent = materialState.transparent || materialState.opacity < 0.99;
            m.opacity = materialState.opacity;
          }
          m.needsUpdate = true;
        }
      });
    });
  }, [bundle, materialState, selectedUuid]);

  // Restore original cloned material snapshots
  useEffect(() => {
    if (!bundle || materialRestoreSignal === 0) return;
    bundle.object.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const snap = bundle.meshSnapshots.get(obj.uuid);
      if (!snap) return;
      const mesh = obj as THREE.Mesh;
      mesh.material = Array.isArray(snap.material) ? snap.material.map((m) => m.clone()) : snap.material.clone();
    });
  }, [bundle, materialRestoreSignal]);

  // Exploded view radial offset
  useEffect(() => {
    if (!bundle || bundle.metadata.meshCount < 2) return;
    bundle.object.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const snap = bundle.meshSnapshots.get(obj.uuid);
      if (!snap) return;
      obj.position.copy(snap.position).addScaledVector(snap.explodedDir, exploded * 1.4);
    });
  }, [bundle, exploded, onMeshTransformResetTick]);

  // Reset single mesh transform
  useEffect(() => {
    if (!bundle || onMeshTransformResetTick === 0 || !selectedUuid) return;
    const obj = bundle.object.getObjectByProperty('uuid', selectedUuid);
    const snap = bundle.meshSnapshots.get(selectedUuid);
    if (obj && snap) {
      obj.position.copy(snap.position);
      obj.rotation.copy(snap.rotation);
      obj.scale.copy(snap.scale);
    }
  }, [bundle, onMeshTransformResetTick, selectedUuid]);

  // Bounding box visual helper
  useEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    if (bboxHelperRef.current) {
      grp.remove(bboxHelperRef.current);
      bboxHelperRef.current.dispose();
      bboxHelperRef.current = null;
    }
    if (showBBox && bundle) {
      const box = new THREE.Box3().setFromObject(bundle.object);
      if (!box.isEmpty()) {
        const helper = new THREE.Box3Helper(box, new THREE.Color('#22d3ee'));
        bboxHelperRef.current = helper;
        grp.add(helper);
      }
    }
    return () => {
      if (bboxHelperRef.current && grp) {
        grp.remove(bboxHelperRef.current);
        bboxHelperRef.current.dispose();
        bboxHelperRef.current = null;
      }
    };
  }, [showBBox, bundle]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (grp && !frozen) {
      const lerpFactor = Math.min(1, delta * 9);
      grp.position.x = THREE.MathUtils.lerp(grp.position.x, targetRef.current.pos.x, lerpFactor);
      grp.position.y = THREE.MathUtils.lerp(grp.position.y, targetRef.current.pos.y, lerpFactor);
      grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetRef.current.pos.z, lerpFactor);
      grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, targetRef.current.rot.x, lerpFactor);
      grp.rotation.y = THREE.MathUtils.lerp(grp.rotation.y, targetRef.current.rot.y, lerpFactor);
      grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, targetRef.current.rot.z, lerpFactor);
      const nextScale = THREE.MathUtils.lerp(grp.scale.x, targetRef.current.scale, lerpFactor);
      grp.scale.setScalar(nextScale);
    }

    if (mixerRef.current && animPlaying) {
      mixerRef.current.update(delta);
      const now = performance.now();
      if (actionRef.current && now - lastReportRef.current > 120) {
        lastReportRef.current = now;
        const dur = actionRef.current.getClip().duration || 0;
        onAnimProgress(actionRef.current.time, dur);
      }
    }
  });

  return (
    <>
      <HolographicEnvironment
        lighting={lighting}
        showGrid={showGrid}
        showAxes={showAxes}
        quality={quality}
      />

      <group ref={groupRef}>
        {bundle && (
          <primitive
            object={bundle.object}
            onClick={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
              e.stopPropagation();
              onSelectMesh(e.object.uuid);
            }}
          />
        )}
      </group>

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI * 0.92}
      />
    </>
  );
};

export const ModelViewer = React.forwardRef<ModelViewerHandle, ModelViewerProps>((props, ref) => {
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useImperativeHandle(ref, () => ({
    captureScreenshot: () => {
      try {
        return glRef.current ? glRef.current.domElement.toDataURL('image/png') : null;
      } catch {
        return null;
      }
    },
  }));

  if (contextLost) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center bg-[#040814] text-center p-6">
        <p className="font-display text-base font-semibold text-amber-300">WebGL Context Lost</p>
        <p className="text-xs text-slate-400 mt-1">GPU resources were interrupted. Click below to restore the holographic stage.</p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="mt-4 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-4 py-2 text-xs text-cyan-200 hover:bg-cyan-500/30"
        >
          Restore Viewport
        </button>
      </div>
    );
  }

  return (
    <Canvas
      shadows={props.quality !== 'performance'}
      dpr={props.quality === 'performance' ? 1 : props.quality === 'ultra' ? [1, 2] : [1, 1.5]}
      gl={{ preserveDrawingBuffer: true, antialias: props.quality !== 'performance' }}
      onPointerMissed={() => props.onSelectMesh(null)}
      onCreated={({ gl }) => {
        glRef.current = gl;
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setContextLost(true);
        });
      }}
    >
      {props.projection === 'orthographic' ? (
        <OrthographicCamera makeDefault position={[0, 1.4, 6]} zoom={95} />
      ) : (
        <PerspectiveCamera makeDefault position={[0, 1.35, 5.4]} fov={45} />
      )}
      <InnerScene
        {...props}
        onBindGl={(gl) => {
          glRef.current = gl;
        }}
      />
    </Canvas>
  );
});

ModelViewer.displayName = 'ModelViewer';
export default ModelViewer;
