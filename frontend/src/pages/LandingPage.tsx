import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  Hand,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { MODULE_CATALOG } from '../types/modules';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

// Stylized 21-landmark SVG coordinates representing an open hand
const HAND_NODES: Array<[number, number, boolean]> = [
  [160, 290, false], // wrist
  [120, 258, false], [92, 224, false], [70, 192, false], [52, 160, true], // thumb
  [130, 198, false], [122, 142, false], [116, 100, false], [112, 62, true], // index
  [158, 190, false], [158, 126, false], [158, 80, false], [158, 40, true], // middle
  [186, 198, false], [194, 140, false], [200, 96, false], [205, 58, true], // ring
  [212, 214, false], [228, 170, false], [240, 134, false], [250, 102, true], // pinky
];

const HAND_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-space-950 bg-grid text-slate-100 relative overflow-hidden">
      {/* Ambient lighting blobs */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-cyan-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute top-40 -right-40 h-[520px] w-[520px] rounded-full bg-purple-600/20 blur-[140px]" />

      {/* Top nav */}
      <header className="relative z-10 max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-500 p-[1.5px]">
            <div className="h-full w-full rounded-[10px] bg-space-950 flex items-center justify-center">
              <Hand className="h-5 w-5 text-cyan-300" />
            </div>
          </div>
          <span className="font-display font-bold text-xl tracking-tight">
            GestureX <span className="text-cyan-400">AI</span>
          </span>
        </div>
        <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
          <a href="#features" className="hover:text-white transition">Features</a>
          <a href="#modules" className="hover:text-white transition">10 Modules</a>
          <a href="#architecture" className="hover:text-white transition">Architecture</a>
          <Link to="/about" className="hover:text-white transition">About</Link>
        </nav>
        <Link to="/dashboard">
          <Button size="sm">
            Launch GestureX <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </header>

      {/* Hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-12 pb-20 grid lg:grid-cols-2 gap-12 items-center">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
          <Badge tone="cyan" className="mb-5">
            <Sparkles className="h-3 w-3" /> Local-First Computer Vision Platform
          </Badge>
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.03]">
            <span className="text-gradient">GESTUREX AI</span>
          </h1>
          <p className="mt-4 font-display text-xl sm:text-2xl text-slate-200 font-medium">
            Control Your Digital World With Just Your Hands.
          </p>
          <p className="mt-4 text-slate-400 text-base sm:text-lg max-w-xl leading-relaxed">
            An intelligent computer vision platform combining 21-landmark MediaPipe tracking, a single-owner
            FastAPI engine, and 10 real-time interactive modules — processed locally on your laptop with zero
            cloud video uploads.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/dashboard">
              <Button size="lg">
                Launch GestureX <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#modules">
              <Button size="lg" variant="outline">
                Explore Features
              </Button>
            </a>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-4 max-w-md text-xs text-slate-400">
            <div className="glass-panel rounded-xl p-3">
              <div className="font-display text-lg font-bold text-white">21</div>
              <div>Hand Landmarks</div>
            </div>
            <div className="glass-panel rounded-xl p-3">
              <div className="font-display text-lg font-bold text-white">10</div>
              <div>Live Modules</div>
            </div>
            <div className="glass-panel rounded-xl p-3">
              <div className="font-display text-lg font-bold text-white">100%</div>
              <div>Local Privacy</div>
            </div>
          </div>
        </motion.div>

        {/* Animated 21-landmark hand visual */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7 }}
          className="flex justify-center"
        >
          <div className="relative glass-panel glass-panel-glow rounded-3xl p-8 w-full max-w-[420px]">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-3">
              <span>MEDIAPIPE_HAND_LANDMARKER</span>
              <span className="text-cyan-300">21 PTS • REALTIME</span>
            </div>
            <svg viewBox="0 0 320 330" className="w-full h-auto">
              <defs>
                <linearGradient id="handGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="55%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
              {HAND_EDGES.map(([a, b], i) => (
                <motion.line
                  key={i}
                  x1={HAND_NODES[a][0]}
                  y1={HAND_NODES[a][1]}
                  x2={HAND_NODES[b][0]}
                  y2={HAND_NODES[b][1]}
                  stroke="url(#handGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={{ opacity: 0.15 }}
                  animate={{ opacity: 0.92 }}
                  transition={{ duration: 0.7, delay: i * 0.03 }}
                />
              ))}
              {HAND_NODES.map(([cx, cy, isTip], idx) => (
                <g key={idx}>
                  {isTip && (
                    <motion.circle
                      cx={cx}
                      cy={cy}
                      r="11"
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="1.5"
                      initial={{ scale: 0.7, opacity: 0.6 }}
                      animate={{ scale: [0.8, 1.35, 0.8], opacity: [0.8, 0.15, 0.8] }}
                      transition={{ duration: 2.6, repeat: Infinity, delay: idx * 0.1 }}
                      style={{ transformOrigin: `${cx}px ${cy}px` }}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isTip ? 6 : 3.5}
                    fill={isTip ? '#ffffff' : '#38bdf8'}
                  />
                </g>
              ))}
            </svg>
            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>STATE: UNKNOWN → STABLE → EXECUTED</span>
              <span className="text-emerald-300">DISARMED</span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Core Technology Pillars */}
      <section id="features" className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">Engineered Like an AI Operating System</h2>
          <p className="mt-3 text-slate-400">
            One shared camera manager, strict command routing, explicit local pairing, and honest status reporting.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: Cpu, title: 'Shared CV Pipeline', desc: 'Single OpenCV capture owner feeds MediaPipe Hand Landmarker across all 10 modules.' },
            { icon: Zap, title: 'Stable State Machine', desc: 'Hold duration, exponential smoothing, cooldown, and deduplication stop duplicate triggers.' },
            { icon: Lock, title: 'Local-First Security', desc: 'Bound to 127.0.0.1 with pairing code auth, origin validation, and default DISARMED state.' },
            { icon: ShieldCheck, title: 'Hardware Interlocks', desc: 'ESP32 commands require acknowledgements and never bypass gas-emergency safety locks.' },
          ].map(({ icon: Icon, title, desc }) => (
            <GlassCard key={title} className="hover:border-cyan-400/35">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-white/10 flex items-center justify-center mb-4">
                <Icon className="h-5 w-5 text-cyan-300" />
              </div>
              <h3 className="font-display font-semibold text-white">{title}</h3>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">{desc}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Ten Module Previews */}
      <section id="modules" className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <Badge tone="purple" className="mb-3">Unified Ecosystem</Badge>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">10 Functional Vision Modules</h2>
          </div>
          <Link to="/dashboard" className="text-sm text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1.5">
            Open Control Center <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {MODULE_CATALOG.map((mod) => (
            <Link key={mod.id} to={mod.route}>
              <GlassCard className="h-full hover:border-cyan-400/40 group flex flex-col">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs text-cyan-400">{mod.number}</span>
                  <span className={`h-2 w-2 rounded-full bg-gradient-to-r ${mod.accent}`} />
                </div>
                <h3 className="font-display font-semibold text-white group-hover:text-cyan-200 transition">
                  {mod.shortName}
                </h3>
                <p className="text-xs text-slate-400 mt-2 flex-1 leading-relaxed">{mod.description}</p>
                <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{mod.requiresArm ? 'Requires ARM' : 'Browser Safe'}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-cyan-400 opacity-60 group-hover:translate-x-0.5 group-hover:opacity-100 transition" />
                </div>
              </GlassCard>
            </Link>
          ))}
        </div>
      </section>

      {/* Architecture comparison strip */}
      <section id="architecture" className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <GlassCard glow padding="lg" className="grid md:grid-cols-2 gap-8 items-center">
          <div>
            <Badge tone="green" className="mb-3"><Radio className="h-3 w-3" /> Real-Time Protocol</Badge>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Transparent Architecture. Zero Simulated Data.
            </h2>
            <p className="text-sm text-slate-400 mt-3 leading-relaxed">
              The React frontend connects over REST and an authenticated WebSocket (`/ws/gesture`) to the local
              Python FastAPI engine. If the engine, webcam, audio API, or ESP32 is offline, GestureX AI shows an
              honest diagnostic state instead of pretending it works.
            </p>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              ['Camera Ownership', 'Single shared OpenCV capture thread', 'No competing webcam sessions'],
              ['Desktop Safety', 'Default DISARMED + allowlists', 'Zero arbitrary shell execution'],
              ['Analytics', 'Real measured FPS & events', 'No fabricated mock metrics'],
              ['Public Hosting', 'Vercel / Netlify ready', 'Pairs explicitly to your local engine'],
            ].map(([k, v, sub]) => (
              <div key={k} className="rounded-xl bg-white/5 border border-white/10 px-4 py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold text-white">{k}</div>
                  <div className="text-slate-400">{sub}</div>
                </div>
                <div className="font-mono text-cyan-300 text-right">{v}</div>
              </div>
            ))}
          </div>
        </GlassCard>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            <span className="font-display font-semibold text-white">GestureX AI</span> — Your Hands. Your Commands. Your Digital World.
          </div>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-white">Dashboard</Link>
            <Link to="/live-studio" className="hover:text-white">Live Studio</Link>
            <Link to="/settings" className="hover:text-white">Settings</Link>
            <Link to="/about" className="hover:text-white">About</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
