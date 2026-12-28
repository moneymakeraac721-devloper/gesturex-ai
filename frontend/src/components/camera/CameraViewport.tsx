import React, { useEffect, useRef } from 'react';
import { CameraOff, Play, Square, Pause, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { getCameraStreamUrl } from '../../services/config';
import { useGestureXStore } from '../../store/useGestureXStore';
import { drawHandsOnCanvas } from '../../utils/handDrawing';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface CameraViewportProps {
  mode?: 'raw' | 'annotated' | 'landmarks';
  compact?: boolean;
  showControls?: boolean;
}

export const CameraViewport: React.FC<CameraViewportProps> = ({
  mode = 'annotated',
  compact = false,
  showControls = true,
}) => {
  const { camera, token, paired, hands, currentGesture, fps, setCamera, setPairingModalOpen, addToast } =
    useGestureXStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isActive = camera?.state === 'active';
  const isPaused = camera?.state === 'paused';

  // Render crisp landmark vector canvas when stream is landmarks mode OR fallback when active
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawHandsOnCanvas(ctx, hands, canvas.width, canvas.height);
  }, [hands]);

  const handleStart = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      const res = await api.cameraStart();
      setCamera(res.camera);
      addToast({ kind: res.camera.model_status === 'ready' ? 'success' : 'warning', title: 'Camera Started', message: res.message });
    } catch (err) {
      addToast({ kind: 'error', title: 'Camera Error', message: err instanceof Error ? err.message : 'Unable to start webcam.' });
    }
  };

  const handleStop = async () => {
    try {
      const res = await api.cameraStop();
      setCamera(res.camera);
    } catch (err) {
      addToast({ kind: 'error', title: 'Stop Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const handlePauseToggle = async () => {
    try {
      const res = isPaused ? await api.cameraResume() : await api.cameraPause();
      setCamera(res.camera);
    } catch (err) {
      addToast({ kind: 'error', title: 'Camera Toggle Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const streamUrl = isActive || isPaused ? getCameraStreamUrl(mode, token) : '';

  return (
    <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-space-900">
      <div className={compact ? 'aspect-video relative' : 'aspect-video max-h-[540px] w-full relative'}>
        {(isActive || isPaused) && streamUrl ? (
          <img
            src={streamUrl}
            alt="GestureX Live Camera Feed"
            className="w-full h-full object-cover bg-space-950"
          />
        ) : (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center text-center bg-gradient-to-br from-space-900 to-space-950 ${
              compact ? 'p-3 pt-9' : 'p-6'
            }`}
          >
            <div
              className={`rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center ${
                compact ? 'h-8 w-8 mb-1.5' : 'h-14 w-14 mb-3'
              }`}
            >
              <CameraOff className={compact ? 'h-4 w-4 text-slate-400' : 'h-7 w-7 text-slate-400'} />
            </div>
            <p className={`font-display font-semibold text-white ${compact ? 'text-xs' : 'text-base'}`}>
              {camera?.state === 'error' ? 'Camera Unavailable' : 'Webcam Feed Inactive'}
            </p>
            {!compact && (
              <p className="text-xs text-slate-400 mt-1.5 max-w-sm">
                {camera?.error
                  ? camera.error
                  : paired
                    ? 'Start the camera to begin local MediaPipe 21-landmark hand tracking. No footage leaves your device.'
                    : 'Pair with your local Python engine first to access the webcam.'}
              </p>
            )}
            {compact && camera?.error && (
              <p className="text-[10px] text-red-300 mt-1 line-clamp-2">{camera.error}</p>
            )}
            {showControls && (
              <Button className={compact ? 'mt-2' : 'mt-4'} size="sm" onClick={handleStart}>
                <Play className="h-3.5 w-3.5" />
                {paired ? 'Start Camera' : 'Pair Engine'}
              </Button>
            )}
          </div>
        )}

        {/* Vector landmark overlay for ultra-crisp rendering on top of annotated/landmarks modes */}
        {(isActive || isPaused) && mode === 'landmarks' && (
          <canvas
            ref={canvasRef}
            width={640}
            height={480}
            className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
          />
        )}

        {/* Top status pills */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-2">
            <Badge tone={isActive ? 'green' : isPaused ? 'amber' : camera?.state === 'error' ? 'red' : 'slate'}>
              {isActive ? 'LIVE' : isPaused ? 'PAUSED' : camera?.state === 'error' ? 'ERROR' : 'STOPPED'}
            </Badge>
            {isActive && <Badge tone="cyan">{fps.toFixed(1)} FPS</Badge>}
            {isActive && <Badge tone="purple">{hands.length} Hand{hands.length === 1 ? '' : 's'}</Badge>}
          </div>
          {currentGesture.name !== 'none' && isActive && (
            <Badge tone={currentGesture.state === 'EXECUTED' ? 'green' : 'cyan'}>
              {currentGesture.name.toUpperCase()} ({Math.round(currentGesture.confidence * 100)}%)
            </Badge>
          )}
        </div>

        {/* Missing model warning banner */}
        {isActive && camera?.model_status === 'model_missing' && (
          <div className="absolute bottom-14 left-3 right-3 rounded-xl bg-amber-500/20 border border-amber-400/40 backdrop-blur px-3 py-2 flex items-center gap-2 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Raw preview only: MediaPipe <code className="font-mono">hand_landmarker.task</code> is missing. See{' '}
              <code>backend/models/README.md</code>.
            </span>
          </div>
        )}

        {/* Controls footer */}
        {showControls && (isActive || isPaused) && (
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
            <div className="text-[11px] font-mono text-slate-300 bg-black/60 backdrop-blur rounded-lg px-2.5 py-1 border border-white/10">
              {camera?.width}x{camera?.height} • {mode.toUpperCase()}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={handlePauseToggle}>
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {isPaused ? 'Resume' : 'Pause'}
              </Button>
              <Button size="sm" variant="danger" onClick={handleStop}>
                <Square className="h-3.5 w-3.5" />
                Stop
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
