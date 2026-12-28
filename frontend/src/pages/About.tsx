import React from 'react';
import { AlertTriangle, Cpu, Layers, Lock, ShieldCheck } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { GlassCard } from '../components/ui/GlassCard';

export const About: React.FC = () => {
  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <Badge tone="cyan" className="mb-3">About GestureX AI</Badge>
        <h1 className="font-display text-3xl font-bold text-white">Your Hands. Your Commands. Your Digital World.</h1>
        <p className="text-sm text-slate-400 mt-2 max-w-3xl leading-relaxed">
          GestureX AI is a local-first computer vision and hand gesture control platform unifying 10 real-time
          interactive modules under a single futuristic workspace. Designed to run cleanly on ordinary laptops
          without uploading camera footage to external servers.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <GlassCard>
          <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-3">
            <Layers className="h-4 w-4 text-cyan-400" /> System Architecture
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            A single shared OpenCV camera manager feeds MediaPipe Tasks Vision <code className="text-cyan-300">HandLandmarker</code>{' '}
            (21 landmarks per hand, up to 2 hands). Normalized finger-state geometry and a temporal state machine
            (<code className="text-purple-300">UNKNOWN → DETECTED → STABLE → EXECUTED → COOLDOWN</code>) dispatch events
            through a single-active-module Command Router over an authenticated REST + WebSocket protocol.
          </p>
        </GlassCard>

        <GlassCard>
          <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-3">
            <Cpu className="h-4 w-4 text-purple-400" /> Core Technology Stack
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              'React 18', 'Vite', 'TypeScript', 'Tailwind CSS', 'Framer Motion',
              'Three.js', 'React Three Fiber', 'Recharts', 'Zustand',
              'Python 3.11–3.13', 'FastAPI', 'Uvicorn', 'WebSockets',
              'OpenCV', 'MediaPipe Tasks', 'NumPy', 'PyAutoGUI', 'Pycaw',
            ].map((t) => (
              <Badge key={t} tone="slate">{t}</Badge>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-3">
            <Lock className="h-4 w-4 text-emerald-400" /> Security & Privacy
          </h2>
          <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
            <li>Local engine binds to <code>127.0.0.1</code> by default.</li>
            <li>Explicit pairing code exchanges for short-lived HMAC-signed tokens.</li>
            <li>Default automation state is <strong>DISARMED</strong>; global emergency stop is <code>Ctrl+Shift+X</code>.</li>
            <li>Desktop Assistant enforces a strict allowlist — no arbitrary shell commands.</li>
            <li>Webcam frames stay local; footage is never uploaded or stored by default.</li>
          </ul>
        </GlassCard>

        <GlassCard>
          <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-amber-400" /> Known Limitations & Honest Scope
          </h2>
          <ul className="text-xs text-slate-300 space-y-1.5 list-disc list-inside">
            <li>System volume via Pycaw is Windows-only; other OSes display an honest unsupported status.</li>
            <li>Sign Language module recognizes a small documented set of static hand poses, not full ASL/ISL translation.</li>
            <li>ESP32 smart-home control requires physical hardware configured on your local network.</li>
            <li>A publicly hosted website cannot access a local Python engine until installed and explicitly paired.</li>
          </ul>
        </GlassCard>
      </div>

      <GlassCard className="flex items-center gap-3 text-xs text-slate-400">
        <ShieldCheck className="h-5 w-5 text-cyan-400 shrink-0" />
        <span>
          Built as a modular, production-structured computer vision project. All analytics, tracking metrics, and
          hardware connection states reflect actual runtime measurements.
        </span>
      </GlassCard>
    </div>
  );
};
