import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, Shield, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { getEngineUrl, setEngineUrl } from '../services/config';
import { useGestureXStore } from '../store/useGestureXStore';
import { MODULE_CATALOG } from '../types/modules';
import type { AppSettings, ModuleId } from '../types/protocol';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { GlassCard } from '../components/ui/GlassCard';

export const Settings: React.FC = () => {
  const {
    settings,
    paired,
    theme,
    accent,
    animationIntensity,
    setSettings,
    setUiPrefs,
    addToast,
    setPairingModalOpen,
  } = useGestureXStore();

  const [draft, setDraft] = useState<AppSettings | null>(settings);
  const [engineUrlInput, setEngineUrlInput] = useState(getEngineUrl());
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    if (settings) setDraft(structuredClone(settings));
  }, [settings]);

  const handleSave = async () => {
    setEngineUrl(engineUrlInput);
    if (!paired || !draft) {
      addToast({ kind: 'info', title: 'Local UI preferences saved', message: 'Pair engine to persist backend settings.' });
      return;
    }
    try {
      const res = await api.updateSettings(draft);
      setSettings(res.settings);
      addToast({ kind: 'success', title: 'Settings Saved', message: 'Applied to local Python engine.' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Save Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const handleReset = async () => {
    setResetOpen(false);
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      const res = await api.resetSettings();
      setSettings(res.settings);
      setDraft(structuredClone(res.settings));
      addToast({ kind: 'info', title: 'Settings Reset to Defaults' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Reset Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const toggleDisabledModule = (id: ModuleId) => {
    if (!draft) return;
    const exists = draft.disabled_modules.includes(id);
    setDraft({
      ...draft,
      disabled_modules: exists
        ? draft.disabled_modules.filter((m) => m !== id)
        : [...draft.disabled_modules, id],
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Settings</h1>
          <p className="text-sm text-slate-400 mt-1">
            Configure camera, recognition thresholds, mouse control, smart home, appearance, and privacy.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" /> Reset Defaults
          </Button>
          <Button onClick={handleSave}>
            <Save className="h-4 w-4" /> Save Changes
          </Button>
        </div>
      </div>

      {/* Appearance & Engine Endpoint (always editable) */}
      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard>
          <h2 className="font-display font-semibold text-white mb-4">Appearance</h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Theme Mode</span>
              <div className="flex gap-2">
                {(['dark', 'light'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setUiPrefs({ theme: t })}
                    className={`rounded-lg px-3 py-1.5 text-xs capitalize border ${
                      theme === t ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' : 'border-white/10 text-slate-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Accent Color</span>
              <div className="flex gap-2">
                {(['cyan', 'blue', 'purple'] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setUiPrefs({ accent: a })}
                    className={`rounded-lg px-3 py-1.5 text-xs capitalize border ${
                      accent === a ? 'bg-purple-500/20 border-purple-400/50 text-white' : 'border-white/10 text-slate-400'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Animation Intensity</span>
              <select
                value={animationIntensity}
                onChange={(e) =>
                  setUiPrefs({ animationIntensity: e.target.value as 'full' | 'subtle' | 'minimal' })
                }
                className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white"
              >
                <option value="full">Full</option>
                <option value="subtle">Subtle</option>
                <option value="minimal">Minimal</option>
              </select>
            </div>
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="font-display font-semibold text-white mb-4">Local Engine Connection</h2>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Engine Base URL</label>
              <input
                type="url"
                value={engineUrlInput}
                onChange={(e) => setEngineUrlInput(e.target.value)}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-white"
              />
            </div>
            <p className="text-xs text-slate-400">
              Defaults to <code className="text-cyan-300">http://127.0.0.1:8000</code>. Public deployments never
              expose your engine automatically — pair explicitly using the console code.
            </p>
          </div>
        </GlassCard>
      </div>

      {!draft ? (
        <GlassCard className="p-8 text-center">
          <Shield className="h-8 w-8 text-slate-500 mx-auto mb-2" />
          <p className="text-sm text-slate-300">Pair with the local Python engine to edit camera, gesture, mouse, smart-home, and privacy settings.</p>
          <Button className="mt-4" size="sm" onClick={() => setPairingModalOpen(true)}>
            Pair Engine
          </Button>
        </GlassCard>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Camera */}
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Camera</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Camera Index</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={draft.camera.camera_index}
                  onChange={(e) => setDraft({ ...draft, camera: { ...draft.camera, camera_index: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Target FPS</span>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={draft.camera.target_fps}
                  onChange={(e) => setDraft({ ...draft, camera: { ...draft.camera, target_fps: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Width</span>
                <input
                  type="number"
                  min={320}
                  max={1920}
                  step={16}
                  value={draft.camera.width}
                  onChange={(e) => setDraft({ ...draft, camera: { ...draft.camera, width: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Height</span>
                <input
                  type="number"
                  min={240}
                  max={1080}
                  step={16}
                  value={draft.camera.height}
                  onChange={(e) => setDraft({ ...draft, camera: { ...draft.camera, height: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                />
              </label>
              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Performance Mode</span>
                <select
                  value={draft.camera.performance_mode}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      camera: {
                        ...draft.camera,
                        performance_mode: e.target.value as 'performance' | 'balanced' | 'high_quality',
                      },
                    })
                  }
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="performance">Performance Mode (lower CPU load)</option>
                  <option value="balanced">Balanced Mode</option>
                  <option value="high_quality">High-Quality Mode</option>
                </select>
              </label>
            </div>
          </GlassCard>

          {/* Gesture recognition */}
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Gesture Recognition</h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Detection Confidence</span>
                <span className="font-mono text-cyan-300">{draft.recognition.min_detection_confidence.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={draft.recognition.min_detection_confidence}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    recognition: { ...draft.recognition, min_detection_confidence: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
              <div className="flex justify-between">
                <span className="text-slate-300">Tracking Confidence</span>
                <span className="font-mono text-cyan-300">{draft.recognition.min_tracking_confidence.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={0.95}
                step={0.05}
                value={draft.recognition.min_tracking_confidence}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    recognition: { ...draft.recognition, min_tracking_confidence: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="space-y-1">
                  <span className="text-slate-400">Hold Duration (ms)</span>
                  <input
                    type="number"
                    value={draft.recognition.hold_duration_ms}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        recognition: { ...draft.recognition, hold_duration_ms: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">Cooldown (ms)</span>
                  <input
                    type="number"
                    value={draft.recognition.cooldown_ms}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        recognition: { ...draft.recognition, cooldown_ms: Number(e.target.value) },
                      })
                    }
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
              </div>
            </div>
          </GlassCard>

          {/* Mouse */}
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Virtual Mouse</h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Cursor Speed</span>
                <input
                  type="number"
                  step={0.1}
                  min={0.3}
                  max={3.0}
                  value={draft.mouse.cursor_speed}
                  onChange={(e) => setDraft({ ...draft, mouse: { ...draft.mouse, cursor_speed: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Smoothing (0.05–0.95)</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.05}
                  max={0.95}
                  value={draft.mouse.smoothing}
                  onChange={(e) => setDraft({ ...draft, mouse: { ...draft.mouse, smoothing: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Pinch Click Threshold</span>
                <input
                  type="number"
                  step={0.005}
                  min={0.02}
                  max={0.15}
                  value={draft.mouse.pinch_click_threshold}
                  onChange={(e) =>
                    setDraft({ ...draft, mouse: { ...draft.mouse, pinch_click_threshold: Number(e.target.value) } })
                  }
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Scroll Speed</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={draft.mouse.scroll_speed}
                  onChange={(e) => setDraft({ ...draft, mouse: { ...draft.mouse, scroll_speed: Number(e.target.value) } })}
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                />
              </label>
            </div>
          </GlassCard>

          {/* Smart Home */}
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-4">Smart Home (ESP32)</h2>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">ESP32 Base URL (e.g. http://192.168.1.50)</span>
                <input
                  type="text"
                  value={draft.smart_home.base_url}
                  onChange={(e) =>
                    setDraft({ ...draft, smart_home: { ...draft.smart_home, base_url: e.target.value } })
                  }
                  placeholder="http://192.168.1.50"
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-slate-400">Protocol</span>
                  <select
                    value={draft.smart_home.protocol}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        smart_home: { ...draft.smart_home, protocol: e.target.value as 'http' | 'mqtt' },
                      })
                    }
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                  >
                    <option value="http">HTTP (Recommended)</option>
                    <option value="mqtt">MQTT (Requires Broker)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">Auth Token {draft.smart_home.has_auth_token ? '(set)' : ''}</span>
                  <input
                    type="password"
                    value={draft.smart_home.auth_token}
                    onChange={(e) =>
                      setDraft({ ...draft, smart_home: { ...draft.smart_home, auth_token: e.target.value } })
                    }
                    placeholder="Optional bearer token"
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                  />
                </label>
              </div>
            </div>
          </GlassCard>

          {/* Module Enable/Disable */}
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-3">Enabled Modules</h2>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {MODULE_CATALOG.map((m) => {
                const enabled = !draft.disabled_modules.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleDisabledModule(m.id)}
                    className={`rounded-lg border px-3 py-2 text-left transition ${
                      enabled
                        ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                        : 'bg-slate-900 border-white/10 text-slate-500 line-through'
                    }`}
                  >
                    {m.shortName}
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Privacy */}
          <GlassCard>
            <h2 className="font-display font-semibold text-white mb-3">Privacy & Local Retention</h2>
            <div className="space-y-3 text-xs text-slate-300">
              <p>All webcam frames are processed locally inside your Python engine. No footage is uploaded or stored by default.</p>
              <label className="block space-y-1">
                <span className="text-slate-400">Analytics Retention (days)</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={draft.privacy.analytics_retention_days}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      privacy: { ...draft.privacy, analytics_retention_days: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-white"
                />
              </label>
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  try {
                    await api.clearAnalytics();
                    addToast({ kind: 'info', title: 'Local analytics data cleared' });
                  } catch (err) {
                    addToast({ kind: 'error', title: 'Failed to clear data', message: err instanceof Error ? err.message : '' });
                  }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear Local Analytics Data
              </Button>
            </div>
          </GlassCard>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset All Settings?"
        description="This restores camera, gesture recognition, mouse, smart-home, and module defaults in the local Python engine."
        confirmLabel="Reset Settings"
        danger
        onConfirm={handleReset}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
};
