# GestureX AI — Performance Report

**Audit Date**: 2026-12-28  
**Hardware / Runtime**: Windows 11 (64-bit), Python 3.13.14, MediaPipe 1.0.0 (CPU XNNPACK delegate), Node v26.7.0.

## Measured Backend Computer Vision Benchmark (Synthetic Blank Frames)
> Note: Benchmarks below ran inside the sandbox using warmed synthetic frames (`np.zeros`) with no physical webcam attached. Actual laptop FPS with real video frames and hands in view will vary depending on CPU speed, lighting, and webcam USB throughput.

| Workload | Resolution | Scale | Measured FPS | Avg Frame Time |
|----------|------------|-------|--------------|----------------|
| MediaPipe Model Load | — | — | — | **725.8 ms** (one-time) |
| `480p_balanced` | 640×480 | 1.00 | **16.8 FPS** | **59.5 ms/frame** |
| `480p_performance` | 640×480 | 0.75 | **17.5 FPS** | **57.2 ms/frame** |
| `720p_balanced` | 1280×720 | 1.00 | **17.8 FPS** | **56.3 ms/frame** |
| Backend Process RSS Memory | — | — | — | **171.0 MB** |

## Optimizations Verified in Code
- **Single Shared Capture Thread**: Modules never open competing `cv2.VideoCapture` handles.
- **Throttled WebSocket Broadcasts**: `tracking_update` throttled to ~25 Hz (immediate flush on `EXECUTED` state).
- **Per-Mode JPEG Preview Cache**: Fixed BUG-001 so `raw`, `annotated`, and `landmarks` caches never evict each other prematurely.
- **COM Call Throttling**: Fixed BUG-006 so `VolumeController` queries Windows Core Audio at most every 80 ms instead of every frame.
- **Lazy-Loaded 3D Scene**: `ThreeDScene` is code-split via `React.lazy()` and `Suspense`, keeping initial dashboard bundle lean.

## Production Frontend Bundle Sizes (`vite build`)
| Chunk | Raw Size | Gzipped |
|-------|----------|---------|
| `index.html` | 1.14 kB | 0.56 kB |
| `index.css` | 36.33 kB | 7.00 kB |
| `ThreeDScene.js` (lazy) | 2.74 kB | 1.36 kB |
| `motion.js` | 122.96 kB | 40.63 kB |
| `index.js` | 213.93 kB | 56.94 kB |
| `charts.js` (Recharts) | 559.77 kB | 157.27 kB |
| `three.js` (R3F + Drei) | 841.02 kB | 226.64 kB |

## Not Measured Here (Requires Live Desktop Browser + Webcam)
- Live camera capture startup latency, glassmorphism GPU composite FPS, and real multi-hour memory leak soak test with active webcam & WebGL canvas.
