import React, { useEffect, useState } from 'react';
import { Save, Sliders, Wand2 } from 'lucide-react';
import { api } from '../services/api';
import { useGestureXStore } from '../store/useGestureXStore';
import { MODULE_CATALOG } from '../types/modules';
import type { ModuleId } from '../types/protocol';
import { formatGestureLabel } from '../utils/format';
import { CameraViewport } from '../components/camera/CameraViewport';
import { FingerStatusBar } from '../components/gestures/FingerStatusBar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export const GestureLab: React.FC = () => {
  const { hands, currentGesture, paired, settings, setSettings, addToast, setPairingModalOpen } = useGestureXStore();
  const [selectedModule, setSelectedModule] = useState<ModuleId>('presentation');
  const [confidence, setConfidence] = useState(0.65);
  const [holdMs, setHoldMs] = useState(280);
  const [cooldownMs, setCooldownMs] = useState(650);
  const [calibrationStep, setCalibrationStep] = useState(0);
  const [mappings, setMappings] = useState<Record<string, string>>({});

  useEffect(() => {
    if (settings) {
      setConfidence(settings.recognition.gesture_confidence_threshold);
      setHoldMs(settings.recognition.hold_duration_ms);
      setCooldownMs(settings.recognition.cooldown_ms);
      setMappings(settings.gesture_mappings[selectedModule] || {});
    }
  }, [settings, selectedModule]);

  const calibrationPrompts = [
    { target: 'open_palm', label: 'Hold Open Palm (5 fingers extended)' },
    { target: 'fist', label: 'Hold Closed Fist' },
    { target: 'one_finger', label: 'Hold Index Finger Up' },
    { target: 'pinch_index', label: 'Hold Thumb + Index Pinch' },
  ];

  const currentPrompt = calibrationPrompts[calibrationStep];
  const matchedCalibration = currentPrompt && currentGesture.name === currentPrompt.target && currentGesture.confidence >= confidence;

  useEffect(() => {
    if (matchedCalibration && calibrationStep < calibrationPrompts.length) {
      const id = window.setTimeout(() => {
        setCalibrationStep((s) => Math.min(calibrationPrompts.length, s + 1));
      }, 900);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [matchedCalibration, calibrationStep]);

  const handleSave = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      await api.configureGestures({
        module_id: selectedModule,
        mappings,
        hold_duration_ms: holdMs,
        cooldown_ms: cooldownMs,
        confidence_threshold: confidence,
      });
      const updated = await api.getSettings();
      setSettings(updated);
      addToast({ kind: 'success', title: 'Gesture Settings Saved', message: 'Engine recognition thresholds updated.' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Save Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Gesture Lab</h1>
          <p className="text-sm text-slate-400 mt-1">
            Test hand gestures, tune thresholds, run the calibration wizard, and customize module mappings.
          </p>
        </div>
        <Button onClick={handleSave}>
          <Save className="h-4 w-4" /> Save Configuration
        </Button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-5">
          <CameraViewport compact mode="annotated" />
          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold text-white">Live Classification</span>
              <Badge tone={currentGesture.state === 'EXECUTED' ? 'green' : 'cyan'}>
                {formatGestureLabel(currentGesture.name)} • {currentGesture.state}
              </Badge>
            </div>
            <FingerStatusBar hand={hands[0]} />
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white/5 p-3">
                <div className="text-slate-400">Confidence</div>
                <div className="font-mono text-lg text-white">{Math.round(currentGesture.confidence * 100)}%</div>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <div className="text-slate-400">Hold Duration</div>
                <div className="font-mono text-lg text-white">{Math.round(currentGesture.hold_duration_ms)} ms</div>
              </div>
            </div>
          </GlassCard>
        </div>

        <div className="space-y-5">
          <GlassCard>
            <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-4">
              <Sliders className="h-4 w-4 text-cyan-400" /> Recognition Thresholds
            </h2>
            <div className="space-y-4 text-sm">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Confidence Threshold</span>
                  <span className="font-mono text-cyan-300">{Math.round(confidence * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={0.95}
                  step={0.05}
                  value={confidence}
                  onChange={(e) => setConfidence(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Hold Duration (stability gate)</span>
                  <span className="font-mono text-cyan-300">{holdMs} ms</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={1200}
                  step={20}
                  value={holdMs}
                  onChange={(e) => setHoldMs(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Cooldown (duplicate prevention)</span>
                  <span className="font-mono text-cyan-300">{cooldownMs} ms</span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={2500}
                  step={50}
                  value={cooldownMs}
                  onChange={(e) => setCooldownMs(Number(e.target.value))}
                  className="w-full accent-purple-400"
                />
              </div>
            </div>
          </GlassCard>

          <GlassCard>
            <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-3">
              <Wand2 className="h-4 w-4 text-purple-400" /> Calibration Wizard
            </h2>
            {calibrationStep < calibrationPrompts.length ? (
              <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                <div className="text-xs text-slate-400 font-mono">
                  STEP {calibrationStep + 1} OF {calibrationPrompts.length}
                </div>
                <p className="text-base font-semibold text-white mt-1">{currentPrompt.label}</p>
                <p className="text-xs mt-2 text-slate-400">
                  {matchedCalibration ? 'Matched! Advancing...' : 'Waiting for matching live gesture...'}
                </p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setCalibrationStep((s) => s + 1)}>
                    Skip
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 p-4 flex items-center justify-between">
                <span className="text-sm text-emerald-200 font-medium">Calibration check complete!</span>
                <Button size="sm" variant="secondary" onClick={() => setCalibrationStep(0)}>
                  Restart
                </Button>
              </div>
            )}
          </GlassCard>

          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold text-white text-sm">Custom Gesture Mappings</h2>
              <select
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value as ModuleId)}
                className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              >
                {MODULE_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {Object.entries(mappings).map(([gesture, action]) => (
                <div key={gesture} className="grid grid-cols-2 gap-2 items-center text-xs">
                  <span className="font-mono text-cyan-300">{gesture}</span>
                  <input
                    value={action}
                    onChange={(e) => setMappings((prev) => ({ ...prev, [gesture]: e.target.value }))}
                    className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-white text-xs"
                  />
                </div>
              ))}
              {Object.keys(mappings).length === 0 && (
                <p className="text-xs text-slate-400">Pair with the engine to load editable mappings.</p>
              )}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
