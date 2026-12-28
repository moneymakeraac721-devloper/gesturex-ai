import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, Copy, Cpu, Trash2, Volume2 } from 'lucide-react';
import { api } from '../../services/api';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/GlassCard';

export const SignLanguagePage: React.FC = () => {
  const { hands, lastModuleResult, paired, addToast, setPairingModalOpen } = useGestureXStore();
  const [info, setInfo] = useState<{
    vocabulary: Record<string, string>;
    disclaimer: string;
    total_samples: number;
    label_counts: Record<string, number>;
    model: { version: string; validation_accuracy: number; train_count: number; val_count: number; labels: string[] } | null;
  } | null>(null);
  const [label, setLabel] = useState('HELLO');
  const [transcript, setTranscript] = useState<string[]>([]);
  const [lastAppended, setLastAppended] = useState('');

  const refresh = async () => {
    if (!paired) return;
    try {
      const data = await api.signInfo();
      setInfo(data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void refresh();
  }, [paired]);

  const isMine = lastModuleResult?.module === 'sign_language';
  const liveSign = isMine ? String(lastModuleResult?.sign || '') : '';
  const liveConf = isMine ? Number(lastModuleResult?.confidence ?? 0) : 0;
  const liveSource = isMine ? String(lastModuleResult?.source || '') : '';

  const appendSign = () => {
    if (!liveSign) return;
    setTranscript((t) => [...t, liveSign]);
    setLastAppended(liveSign);
  };

  const speakText = () => {
    const text = transcript.join(' ') || liveSign;
    if (!text) return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    } else {
      addToast({ kind: 'warning', title: 'Text-to-Speech unavailable in this browser' });
    }
  };

  const copyText = async () => {
    const text = transcript.join(' ');
    if (!text) return;
    await navigator.clipboard.writeText(text);
    addToast({ kind: 'success', title: 'Copied recognized text' });
  };

  const captureSample = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    const hand = hands[0];
    if (!hand || hand.landmarks.length !== 21) {
      addToast({ kind: 'warning', title: 'No hand detected', message: 'Place one hand in frame before capturing.' });
      return;
    }
    try {
      await api.captureSignSample(label, hand.landmarks);
      await refresh();
      addToast({ kind: 'success', title: `Captured sample for ${label}` });
    } catch (err) {
      addToast({ kind: 'error', title: 'Capture failed', message: err instanceof Error ? err.message : '' });
    }
  };

  const trainModel = async () => {
    if (!paired) {
      setPairingModalOpen(true);
      return;
    }
    try {
      const res = await api.trainSignModel(0.25, 3);
      await refresh();
      addToast({
        kind: 'success',
        title: `Model ${res.version} trained`,
        message: `Validation accuracy: ${res.validation_accuracy}% (${res.train_count} train / ${res.val_count} val)`,
      });
    } catch (err) {
      addToast({ kind: 'error', title: 'Training failed', message: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div>
      <ModuleHeader moduleId="sign_language" />

      <div className="mb-5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-100">
        <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
        <span>
          <strong>Documented Scope:</strong>{' '}
          {info?.disclaimer ||
            'Recognizes a small documented set of static hand poses and custom captured landmark samples. Does NOT claim full sign language translation (no motion grammar or facial markers).'}
        </span>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <CameraViewport compact mode="annotated" />

          <GlassCard>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="text-xs text-slate-400">Live Prediction</div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="font-display text-3xl font-bold text-white">{liveSign || '—'}</span>
                  {liveSign && <Badge tone="cyan">{Math.round(liveConf * 100)}%</Badge>}
                  {liveSource && <Badge tone="purple">{liveSource}</Badge>}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="primary" onClick={appendSign} disabled={!liveSign}>
                  Add Word
                </Button>
                <Button size="sm" variant="secondary" onClick={speakText}>
                  <Volume2 className="h-3.5 w-3.5" /> Speak
                </Button>
                <Button size="sm" variant="secondary" onClick={copyText}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setTranscript([])}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <div className="rounded-xl bg-space-950 border border-white/10 p-4 min-h-[76px] text-base text-cyan-200 font-medium">
              {transcript.length > 0 ? transcript.join(' ') : <span className="text-slate-500 text-sm">Recognized sign words appear here...</span>}
            </div>
            {lastAppended && (
              <div className="text-[11px] text-slate-500 mt-2">Last added: {lastAppended}</div>
            )}
          </GlassCard>
        </div>

        <div className="space-y-5">
          <GlassCard className="space-y-3">
            <h2 className="font-display font-semibold text-white text-sm">Dataset & Custom Classifier</h2>
            <div className="flex gap-2">
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value.toUpperCase())}
                placeholder="SIGN LABEL"
                className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-mono text-white"
              />
              <Button size="sm" onClick={captureSample}>
                <Camera className="h-3.5 w-3.5" /> Capture
              </Button>
            </div>
            <div className="text-xs text-slate-400">
              Total samples: <strong className="text-white">{info?.total_samples ?? 0}</strong>
            </div>
            {info && Object.keys(info.label_counts).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(info.label_counts).map(([lbl, cnt]) => (
                  <Badge key={lbl} tone="slate">{lbl}: {cnt}</Badge>
                ))}
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <Button size="sm" variant="outline" className="flex-1" onClick={trainModel}>
                <Cpu className="h-3.5 w-3.5" /> Train k-NN
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await api.clearSignDataset();
                    await refresh();
                    addToast({ kind: 'info', title: 'Dataset cleared' });
                  } catch {
                    // ignore
                  }
                }}
              >
                Clear
              </Button>
            </div>
            {info?.model && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-3 text-xs text-emerald-200">
                <div>Model: <strong>{info.model.version}</strong></div>
                <div>Validation Accuracy: <strong>{info.model.validation_accuracy}%</strong></div>
                <div className="text-[11px] text-emerald-300/80">
                  {info.model.train_count} train / {info.model.val_count} validation samples
                </div>
              </div>
            )}
          </GlassCard>

          <GlassCard>
            <h2 className="font-display font-semibold text-white text-sm mb-2">Baseline Static Vocabulary</h2>
            <div className="space-y-1.5 text-xs max-h-56 overflow-y-auto">
              {Object.entries(
                info?.vocabulary || {
                  HELLO: 'Open palm',
                  STOP: 'Closed fist',
                  ONE: 'Index finger',
                  PEACE: 'Two fingers',
                  THREE: 'Three fingers',
                  FOUR: 'Four fingers',
                  OK: 'Thumb-index pinch',
                  YES: 'Thumbs up',
                  NO: 'Thumbs down',
                },
              ).map(([word, desc]) => (
                <div key={word} className="flex justify-between gap-2 px-2 py-1.5 rounded-lg bg-white/[0.03]">
                  <span className="font-mono text-cyan-300">{word}</span>
                  <span className="text-slate-400 text-right">{desc}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
