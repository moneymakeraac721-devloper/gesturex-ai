import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  Film,
  Hand,
  Info,
  Layers,
  Maximize2,
  Minimize2,
  Palette,
  PanelLeft,
  PanelRight,
  Power,
  PowerOff,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import { api } from '../services/api';
import { useGestureXStore } from '../store/useGestureXStore';
import { formatGestureLabel } from '../utils/format';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useModelLoader } from '../modules/ThreeDController/hooks/useModelLoader';
import { useModelTransform } from '../modules/ThreeDController/hooks/useModelTransform';
import { useGesture3D } from '../modules/ThreeDController/hooks/useGesture3D';
import { DEFAULT_3D_MAPPINGS } from '../modules/ThreeDController/utils/gestureMapping';
import type {
  CameraPreset,
  Gesture3DMappings,
  LightingSettingsState,
  MaterialSettingsState,
  ProjectionMode,
  QualityMode,
} from '../modules/ThreeDController/types';
import type { ModelViewerHandle } from '../modules/ThreeDController/components/ModelViewer';
import { ModelUploader } from '../modules/ThreeDController/components/ModelUploader';
import { ModelExplorer } from '../modules/ThreeDController/components/ModelExplorer';
import { MaterialEditor } from '../modules/ThreeDController/components/MaterialEditor';
import { AnimationController } from '../modules/ThreeDController/components/AnimationController';
import { ModelInfoPanel } from '../modules/ThreeDController/components/ModelInfoPanel';
import { GestureMonitor } from '../modules/ThreeDController/components/GestureMonitor';

const LazyModelViewer = lazy(() => import('../modules/ThreeDController/components/ModelViewer'));

const INITIAL_MATERIAL: MaterialSettingsState = {
  color: '#22d3ee',
  emissive: '#3b82f6',
  emissiveIntensity: 0.35,
  metalness: 0.72,
  roughness: 0.22,
  opacity: 1.0,
  transparent: false,
  wireframe: false,
  holographic: false,
};

const INITIAL_LIGHTING: LightingSettingsState = {
  ambientIntensity: 0.55,
  directionalIntensity: 1.8,
  pointCyanIntensity: 85,
  pointPurpleIntensity: 65,
  environmentPreset: 'city',
  backgroundColor: '#030712',
};

export const ThreeDPlayground: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<ModelViewerHandle | null>(null);

  const {
    activeModule,
    camera,
    wsConnected,
    paired,
    fps,
    setActiveModule,
    setPairingModalOpen,
    addToast,
  } = useGestureXStore();

  const loader = useModelLoader(50);
  const transform = useModelTransform();

  const [leftTab, setLeftTab] = useState<'upload' | 'explorer' | 'material'>('upload');
  const [rightTab, setRightTab] = useState<'info' | 'gestures' | 'animation'>('info');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [material, setMaterial] = useState<MaterialSettingsState>(INITIAL_MATERIAL);
  const [materialRestoreSignal, setMaterialRestoreSignal] = useState(0);
  const [lighting, setLighting] = useState<LightingSettingsState>(INITIAL_LIGHTING);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [meshResetTick, setMeshResetTick] = useState(0);
  const [, setHierarchyRev] = useState(0);

  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [showBBox, setShowBBox] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('default');
  const [cameraResetTick, setCameraResetTick] = useState(0);
  const [projection, setProjection] = useState<ProjectionMode>('perspective');
  const [quality, setQuality] = useState<QualityMode>('balanced');

  const [mappings, setMappings] = useState<Gesture3DMappings>(DEFAULT_3D_MAPPINGS);
  const [gesturesEnabled, setGesturesEnabled] = useState(true);

  // Animation states
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [animLoop, setAnimLoop] = useState(true);
  const [animSpeed, setAnimSpeed] = useState(1.0);
  const [animStopTick, setAnimStopTick] = useState(0);
  const [animSeekTime, setAnimSeekTime] = useState<number | null>(null);
  const [animTime, setAnimTime] = useState(0);
  const [animDuration, setAnimDuration] = useState(0);

  const handleToggleWireframe = useCallback(() => {
    setMaterial((m) => ({ ...m, wireframe: !m.wireframe }));
    addToast({ kind: 'info', title: 'Wireframe Toggled', message: 'Triggered by two-finger gesture.' });
  }, [addToast]);

  const handleResetAll = useCallback(() => {
    transform.resetAll();
    setCameraPreset('default');
    setCameraResetTick((n) => n + 1);
  }, [transform]);

  const gesture3d = useGesture3D({
    targetRef: transform.targetRef,
    mappings,
    gesturesEnabled,
    onToggleWireframe: handleToggleWireframe,
    onResetModel: () => {
      handleResetAll();
      addToast({ kind: 'info', title: 'Model Transform Reset', message: 'Triggered by thumbs-up gesture.' });
    },
    onSyncHud: transform.syncFromRef,
  });

  const isModuleActive = activeModule === 'three_d_controller';

  const handleActivateToggle = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      if (isModuleActive) {
        await api.deactivateModule();
        setActiveModule(null);
      } else {
        await api.activateModule('three_d_controller');
        setActiveModule('three_d_controller');
        addToast({
          kind: 'success',
          title: '3D Studio 2.0 Activated',
          message: 'Use Open Palm (rotate), Pinch (grab/move), Two Hands (scale), Fist (freeze).',
        });
      }
    } catch (err) {
      addToast({ kind: 'error', title: 'Activation Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleScreenshot = () => {
    const dataUrl = viewerRef.current?.captureScreenshot();
    if (!dataUrl) {
      addToast({ kind: 'warning', title: 'Screenshot unavailable', message: 'WebGL buffer not ready yet.' });
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `gesturex-3d-${Date.now()}.png`;
    a.click();
    addToast({ kind: 'success', title: 'Screenshot Exported (PNG)' });
  };

  const handleRestoreMaterials = () => {
    setMaterial({ ...INITIAL_MATERIAL, holographic: false, wireframe: false });
    setMaterialRestoreSignal((n) => n + 1);
    addToast({ kind: 'info', title: 'Original materials restored' });
  };

  const handleUploadFile = async (file: File) => {
    const ok = await loader.loadFile(file);
    if (ok) {
      transform.resetAll();
      setSelectedUuid(null);
      setActiveClipIndex(0);
      setAnimSeekTime(null);
      addToast({ kind: 'success', title: '3D Model Loaded', message: file.name });
    }
  };

  return (
    <div
      ref={containerRef}
      className="flex flex-col h-[calc(100vh-5.5rem)] min-h-[680px] rounded-2xl overflow-hidden border border-cyan-400/20 bg-[#030712] shadow-2xl relative"
    >
      {/* Top JARVIS Studio Bar */}
      <div className="h-12 shrink-0 px-3 flex items-center justify-between gap-2 bg-[#060d1f]/90 backdrop-blur border-b border-cyan-400/20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setLeftOpen((o) => !o)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/5"
            title="Toggle left panel"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <span className="font-display font-bold text-sm tracking-wide text-white truncate">
            3D STUDIO <span className="text-cyan-400">2.0</span>
          </span>
          <Badge tone={wsConnected ? 'green' : 'slate'} className="hidden sm:inline-flex">
            {wsConnected ? 'ENGINE OK' : 'OFFLINE'}
          </Badge>
          <Badge tone={camera?.state === 'active' ? 'cyan' : 'slate'} className="hidden md:inline-flex">
            <Camera className="h-3 w-3" /> {camera?.state === 'active' ? `${fps.toFixed(0)} FPS` : 'CAM OFF'}
          </Badge>
        </div>

        <div className="hidden lg:flex items-center gap-1 bg-white/[0.03] border border-white/10 rounded-lg p-0.5">
          {(['default', 'front', 'back', 'top', 'side'] as CameraPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setCameraPreset(p);
                setCameraResetTick((n) => n + 1);
              }}
              className={`px-2 py-1 rounded text-[10px] font-mono uppercase transition ${
                cameraPreset === p ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={projection}
            onChange={(e) => setProjection(e.target.value as ProjectionMode)}
            className="hidden sm:block rounded-lg bg-slate-900 border border-white/10 px-2 py-1 text-[10px] text-slate-200"
            aria-label="Camera projection"
          >
            <option value="perspective">Persp</option>
            <option value="orthographic">Ortho</option>
          </select>
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as QualityMode)}
            className="hidden md:block rounded-lg bg-slate-900 border border-white/10 px-2 py-1 text-[10px] text-slate-200"
            aria-label="Render quality"
          >
            <option value="performance">Perf</option>
            <option value="balanced">Balanced</option>
            <option value="ultra">Ultra</option>
          </select>
          <Button
            size="sm"
            variant={gesturesEnabled ? 'outline' : 'secondary'}
            onClick={() => {
              setGesturesEnabled((prev) => {
                const next = !prev;
                addToast({
                  kind: 'info',
                  title: next ? 'Hand Gestures Enabled' : 'Hand Gestures Disabled',
                  message: next
                    ? '3D model now responds to hand gestures.'
                    : 'Mouse/touch orbit only — hand gestures ignored.',
                });
                return next;
              });
            }}
            className={`px-2.5 py-1 text-[11px] ${!gesturesEnabled ? 'border-slate-600 text-slate-400' : ''}`}
            title="Enable or disable hand gesture control for the 3D model"
          >
            <Hand className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{gesturesEnabled ? 'Gestures ON' : 'Gestures OFF'}</span>
          </Button>
          <Button
            size="sm"
            variant={isModuleActive ? 'danger' : 'primary'}
            onClick={handleActivateToggle}
            className="px-2.5 py-1 text-[11px]"
          >
            {isModuleActive ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isModuleActive ? 'Deactivate' : 'Activate'}</span>
          </Button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/5"
            title="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setRightOpen((o) => !o)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/5"
            title="Toggle right panel"
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Body */}
      <div className="flex-1 flex min-h-0 relative">
        {/* LEFT PANEL */}
        {leftOpen && (
          <motion.aside
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-64 lg:w-72 shrink-0 flex flex-col border-r border-cyan-400/15 bg-[#050b1a]/88 backdrop-blur-md z-10"
          >
            <div className="grid grid-cols-3 border-b border-white/10 text-[10px] font-semibold uppercase tracking-wider">
              {[
                { id: 'upload', label: 'Model', icon: UploadCloud },
                { id: 'explorer', label: 'Tree', icon: Layers },
                { id: 'material', label: 'Look', icon: Palette },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id as 'upload' | 'explorer' | 'material')}
                  className={`py-2.5 flex items-center justify-center gap-1 transition ${
                    leftTab === id
                      ? 'text-cyan-300 border-b-2 border-cyan-400 bg-cyan-500/10'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {leftTab === 'upload' && (
                <ModelUploader
                  bundle={loader.bundle}
                  loading={loader.loading}
                  progress={loader.progress}
                  error={loader.error}
                  warnings={loader.warnings}
                  library={loader.library}
                  onUploadFile={handleUploadFile}
                  onSelectBuiltin={(kind) => {
                    loader.loadBuiltin(kind);
                    transform.resetAll();
                    setSelectedUuid(null);
                  }}
                  onRemoveCurrent={() => {
                    loader.removeCurrentModel();
                    setSelectedUuid(null);
                  }}
                  onReloadLibrary={loader.reloadLibraryEntry}
                  onRemoveLibrary={loader.removeLibraryEntry}
                  onClearLibrary={loader.clearLibrary}
                />
              )}
              {leftTab === 'explorer' && (
                <ModelExplorer
                  bundle={loader.bundle}
                  selectedUuid={selectedUuid}
                  onSelectMesh={setSelectedUuid}
                  exploded={transform.exploded}
                  onExplodedChange={transform.setExploded}
                  onResetMeshTransform={() => setMeshResetTick((n) => n + 1)}
                  onHierarchyUpdated={() => setHierarchyRev((r) => r + 1)}
                />
              )}
              {leftTab === 'material' && (
                <MaterialEditor
                  material={material}
                  onChangeMaterial={setMaterial}
                  onRestoreOriginal={handleRestoreMaterials}
                  lighting={lighting}
                  onChangeLighting={setLighting}
                />
              )}
            </div>
          </motion.aside>
        )}

        {/* CENTER HOLOGRAPHIC VIEWPORT */}
        <div className="flex-1 relative min-w-0 bg-[#030712]">
          {/* Subtle holographic HUD corners & scanlines */}
          <div className="pointer-events-none absolute inset-0 holo-scanlines z-[1] opacity-40" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-cyan-400/10 to-transparent holo-sweep-bar z-[1]" />
          <div className="pointer-events-none absolute top-3 left-3 h-6 w-6 border-t-2 border-l-2 border-cyan-400/60 z-[2]" />
          <div className="pointer-events-none absolute top-3 right-3 h-6 w-6 border-t-2 border-r-2 border-cyan-400/60 z-[2]" />
          <div className="pointer-events-none absolute bottom-3 left-3 h-6 w-6 border-b-2 border-l-2 border-purple-400/60 z-[2]" />
          <div className="pointer-events-none absolute bottom-3 right-3 h-6 w-6 border-b-2 border-r-2 border-purple-400/60 z-[2]" />

          {/* Floating mode pill */}
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-[2] flex items-center gap-2">
            <Badge tone={!gesturesEnabled ? 'slate' : gesture3d.frozen ? 'amber' : isModuleActive ? 'cyan' : 'slate'}>
              {!gesturesEnabled
                ? 'GESTURES OFF • MOUSE/TOUCH ONLY'
                : gesture3d.frozen
                  ? 'FROZEN (FIST)'
                  : isModuleActive
                    ? `MODE: ${gesture3d.interactionMode.replace('_', ' ').toUpperCase()}`
                    : 'MOUSE ORBIT • ACTIVATE FOR GESTURES'}
            </Badge>
            {material.wireframe && <Badge tone="purple">WIREFRAME</Badge>}
            {material.holographic && <Badge tone="cyan">HOLOGRAM</Badge>}
          </div>

          <Suspense
            fallback={
              <div className="h-full w-full flex items-center justify-center text-sm font-mono text-cyan-300">
                INITIALIZING HOLOGRAPHIC ENGINE...
              </div>
            }
          >
            <LazyModelViewer
              ref={viewerRef}
              bundle={loader.bundle}
              targetRef={transform.targetRef}
              materialState={material}
              materialRestoreSignal={materialRestoreSignal}
              lighting={lighting}
              exploded={transform.exploded}
              selectedUuid={selectedUuid}
              onSelectMesh={setSelectedUuid}
              showGrid={showGrid}
              showAxes={showAxes}
              showBBox={showBBox}
              cameraPreset={cameraPreset}
              cameraResetTick={cameraResetTick}
              projection={projection}
              quality={quality}
              frozen={gesture3d.frozen}
              activeClipIndex={activeClipIndex}
              animPlaying={animPlaying}
              animLoop={animLoop}
              animSpeed={animSpeed}
              animStopTick={animStopTick}
              animSeekTime={animSeekTime}
              onAnimProgress={(cur, dur) => {
                setAnimTime(cur);
                setAnimDuration(dur);
              }}
              onMeshTransformResetTick={meshResetTick}
            />
          </Suspense>
        </div>

        {/* RIGHT PANEL */}
        {rightOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            className="w-64 lg:w-72 shrink-0 flex flex-col border-l border-cyan-400/15 bg-[#050b1a]/88 backdrop-blur-md z-10"
          >
            <div className="grid grid-cols-3 border-b border-white/10 text-[10px] font-semibold uppercase tracking-wider">
              {[
                { id: 'info', label: 'Info', icon: Info },
                { id: 'gestures', label: 'Hands', icon: Hand },
                { id: 'animation', label: 'Anim', icon: Film },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRightTab(id as 'info' | 'gestures' | 'animation')}
                  className={`py-2.5 flex items-center justify-center gap-1 transition ${
                    rightTab === id
                      ? 'text-cyan-300 border-b-2 border-cyan-400 bg-cyan-500/10'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {rightTab === 'info' && (
                <ModelInfoPanel
                  bundle={loader.bundle}
                  position={transform.position}
                  rotation={transform.rotation}
                  scale={transform.scale}
                  showGrid={showGrid}
                  showAxes={showAxes}
                  showBBox={showBBox}
                  onChangePosition={transform.applyPosition}
                  onChangeRotation={transform.applyRotation}
                  onChangeScale={transform.applyScale}
                  onToggleGrid={() => setShowGrid((g) => !g)}
                  onToggleAxes={() => setShowAxes((a) => !a)}
                  onToggleBBox={() => setShowBBox((b) => !b)}
                  onScreenshot={handleScreenshot}
                  onResetAll={handleResetAll}
                />
              )}
              {rightTab === 'gestures' && (
                <GestureMonitor
                  interactionMode={gesture3d.interactionMode}
                  frozen={gesture3d.frozen}
                  mappings={mappings}
                  onChangeMappings={setMappings}
                />
              )}
              {rightTab === 'animation' && (
                <AnimationController
                  bundle={loader.bundle}
                  activeClipIndex={activeClipIndex}
                  playing={animPlaying}
                  loop={animLoop}
                  speed={animSpeed}
                  currentTime={animTime}
                  duration={animDuration}
                  onSelectClip={setActiveClipIndex}
                  onTogglePlay={() => setAnimPlaying((p) => !p)}
                  onStop={() => {
                    setAnimPlaying(false);
                    setAnimTime(0);
                    setAnimStopTick((t) => t + 1);
                  }}
                  onToggleLoop={() => setAnimLoop((l) => !l)}
                  onSpeedChange={setAnimSpeed}
                  onSeek={(t) => {
                    setAnimSeekTime(t);
                    setAnimTime(t);
                  }}
                />
              )}
            </div>
          </motion.aside>
        )}
      </div>

      {/* Bottom Gesture Status HUD Bar */}
      <div className="h-10 shrink-0 px-4 flex items-center justify-between gap-4 bg-[#060d1f]/95 border-t border-cyan-400/20 text-[11px] font-mono text-slate-300">
        <div className="flex items-center gap-4 min-w-0 truncate">
          <span>
            GESTURE: <strong className="text-cyan-300">{formatGestureLabel(gesture3d.currentGesture.name)}</strong>
          </span>
          <span className="hidden sm:inline">
            HANDS: <strong className="text-white">{gesture3d.hands.length}</strong>
          </span>
          <span className="hidden md:inline">
            CONF: <strong className="text-purple-300">{Math.round(gesture3d.currentGesture.confidence * 100)}%</strong>
          </span>
          <span className="hidden lg:inline text-slate-400">
            PALM: Rotate • PINCH: Move • 2-HAND: Scale • FIST: Freeze • 2-FINGER: Wireframe • THUMBS UP: Reset
          </span>
        </div>
        <button
          type="button"
          onClick={handleResetAll}
          className="inline-flex items-center gap-1 text-cyan-300 hover:text-white shrink-0"
        >
          <RotateCcw className="h-3 w-3" /> Reset Model
        </button>
      </div>
    </div>
  );
};
