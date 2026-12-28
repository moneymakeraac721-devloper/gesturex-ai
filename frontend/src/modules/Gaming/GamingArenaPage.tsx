import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { GlassCard } from '../../components/ui/GlassCard';

type GameTab = 'rps' | 'reaction' | 'target';
type Difficulty = 'easy' | 'medium' | 'hard';
type Move = 'rock' | 'paper' | 'scissors';

const REACTION_TARGETS = ['open_palm', 'fist', 'one_finger', 'two_fingers', 'three_fingers'];

export const GamingArenaPage: React.FC = () => {
  const { currentGesture, hands, activeModule } = useGestureXStore();
  const [tab, setTab] = useState<GameTab>('rps');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  // --- Game A: Rock Paper Scissors ---
  const [rpsScore, setRpsScore] = useState({ player: 0, ai: 0, draws: 0 });
  const [rpsRound, setRpsRound] = useState<{ player: Move | null; ai: Move | null; result: string }>({
    player: null,
    ai: null,
    result: 'Show Fist (Rock), Open Palm (Paper), or Two Fingers (Scissors)',
  });
  const [rpsCountdown, setRpsCountdown] = useState<number | null>(null);

  const playRpsRound = useCallback(
    (forcedMove?: Move) => {
      const gestureToMove: Record<string, Move> = { fist: 'rock', open_palm: 'paper', two_fingers: 'scissors' };
      const playerMove = forcedMove || gestureToMove[currentGesture.name];
      if (!playerMove) {
        setRpsRound({ player: null, ai: null, result: 'No valid RPS gesture detected — try Fist, Palm, or Two Fingers.' });
        return;
      }
      const choices: Move[] = ['rock', 'paper', 'scissors'];
      const aiMove = choices[Math.floor(Math.random() * 3)];
      let result = 'Draw!';
      if (playerMove === aiMove) {
        setRpsScore((s) => ({ ...s, draws: s.draws + 1 }));
      } else if (
        (playerMove === 'rock' && aiMove === 'scissors') ||
        (playerMove === 'paper' && aiMove === 'rock') ||
        (playerMove === 'scissors' && aiMove === 'paper')
      ) {
        result = 'You Win!';
        setRpsScore((s) => ({ ...s, player: s.player + 1 }));
      } else {
        result = 'AI Wins!';
        setRpsScore((s) => ({ ...s, ai: s.ai + 1 }));
      }
      setRpsRound({ player: playerMove, ai: aiMove, result });
    },
    [currentGesture.name],
  );

  useEffect(() => {
    if (rpsCountdown === null) return;
    if (rpsCountdown === 0) {
      setRpsCountdown(null);
      playRpsRound();
      return;
    }
    const id = window.setTimeout(() => setRpsCountdown((c) => (c !== null ? c - 1 : null)), 850);
    return () => window.clearTimeout(id);
  }, [rpsCountdown, playRpsRound]);

  // --- Game B: Reaction Challenge ---
  const [reactRunning, setReactRunning] = useState(false);
  const [reactTarget, setReactTarget] = useState<string>('open_palm');
  const [reactStartTs, setReactStartTs] = useState<number>(0);
  const [reactScore, setReactScore] = useState(0);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);

  const nextReaction = () => {
    const next = REACTION_TARGETS[Math.floor(Math.random() * REACTION_TARGETS.length)];
    setReactTarget(next);
    setReactStartTs(performance.now());
  };

  useEffect(() => {
    if (!reactRunning || tab !== 'reaction') return;
    if (currentGesture.name === reactTarget && currentGesture.confidence >= 0.6) {
      const elapsed = Math.round(performance.now() - reactStartTs);
      setLastReactionMs(elapsed);
      setReactScore((s) => s + 1);
      nextReaction();
    }
  }, [currentGesture, reactRunning, reactTarget, reactStartTs, tab]);

  // --- Game C: Target Aiming ---
  const [targetRunning, setTargetRunning] = useState(false);
  const [targetScore, setTargetScore] = useState(0);
  const [targetPos, setTargetPos] = useState({ x: 50, y: 50 });
  const hitCooldown = useRef(0);
  const primary = hands[0];
  const pointer = primary?.landmarks?.[8]
    ? { x: primary.landmarks[8].x * 100, y: primary.landmarks[8].y * 100 }
    : { x: 50, y: 50 };
  const palmScale =
    primary?.landmarks?.[0] && primary?.landmarks?.[9]
      ? Math.max(
          0.05,
          Math.hypot(primary.landmarks[0].x - primary.landmarks[9].x, primary.landmarks[0].y - primary.landmarks[9].y),
        )
      : 1;
  const pinched = Boolean(primary && primary.pinch_thumb_index / palmScale < 0.33);
  const targetRadius = difficulty === 'easy' ? 14 : difficulty === 'medium' ? 10 : 7;

  useEffect(() => {
    if (!targetRunning || tab !== 'target' || activeModule !== 'gaming') return;
    if (!pinched) return;
    const now = performance.now();
    if (now - hitCooldown.current < 350) return;
    const dist = Math.hypot(pointer.x - targetPos.x, pointer.y - targetPos.y);
    if (dist <= targetRadius + 2) {
      hitCooldown.current = now;
      setTargetScore((s) => s + 1);
      setTargetPos({
        x: 12 + Math.random() * 76,
        y: 16 + Math.random() * 68,
      });
    }
  }, [pinched, pointer.x, pointer.y, targetPos, targetRadius, targetRunning, tab, activeModule]);

  return (
    <div>
      <ModuleHeader
        moduleId="gaming"
        extra={
          <Badge tone="green">Browser-Isolated • Zero OS Commands</Badge>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex gap-2">
          {[
            { id: 'rps', label: 'Rock Paper Scissors', icon: Trophy },
            { id: 'reaction', label: 'Reaction Challenge', icon: Zap },
            { id: 'target', label: 'Target Aiming', icon: Crosshair },
          ].map(({ id, label, icon: Icon }) => (
            <Button key={id} size="sm" variant={tab === id ? 'primary' : 'secondary'} onClick={() => setTab(id as GameTab)}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </Button>
          ))}
        </div>
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as Difficulty)}
          className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs text-white"
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          {tab === 'rps' && (
            <GlassCard className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">Rock • Paper • Scissors</h2>
                <div className="flex gap-2 text-xs font-mono">
                  <Badge tone="cyan">You: {rpsScore.player}</Badge>
                  <Badge tone="purple">AI: {rpsScore.ai}</Badge>
                  <Badge tone="slate">Draws: {rpsScore.draws}</Badge>
                </div>
              </div>
              <div className="rounded-2xl bg-space-950 border border-white/10 p-8 text-center">
                <div className="font-display text-4xl font-bold text-gradient">
                  {rpsCountdown !== null ? rpsCountdown : rpsRound.result}
                </div>
                <div className="mt-4 text-sm text-slate-300">
                  {rpsRound.player ? `You: ${rpsRound.player.toUpperCase()}  vs  AI: ${rpsRound.ai?.toUpperCase()}` : 'Press Start Round to begin'}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setRpsCountdown(3)}>
                  <Play className="h-4 w-4" /> Start Round (3s Timer)
                </Button>
                <Button variant="secondary" onClick={() => playRpsRound('rock')}>Manual Rock</Button>
                <Button variant="secondary" onClick={() => playRpsRound('paper')}>Manual Paper</Button>
                <Button variant="secondary" onClick={() => playRpsRound('scissors')}>Manual Scissors</Button>
                <Button variant="ghost" onClick={() => setRpsScore({ player: 0, ai: 0, draws: 0 })}>
                  <RotateCcw className="h-4 w-4" /> Reset Score
                </Button>
              </div>
            </GlassCard>
          )}

          {tab === 'reaction' && (
            <GlassCard className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">Gesture Reaction Speed</h2>
                <div className="flex gap-2">
                  <Badge tone="cyan">Hits: {reactScore}</Badge>
                  <Badge tone="purple">{lastReactionMs != null ? `${lastReactionMs} ms` : '—'}</Badge>
                </div>
              </div>
              <div className="rounded-2xl bg-space-950 border border-white/10 p-10 text-center">
                <div className="text-xs text-slate-400 uppercase tracking-widest mb-2">Perform This Gesture</div>
                <div className="font-display text-4xl font-bold text-white">
                  {reactRunning ? reactTarget.replace('_', ' ').toUpperCase() : 'READY'}
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setReactRunning((r) => !r);
                    if (!reactRunning) nextReaction();
                  }}
                >
                  {reactRunning ? 'Pause' : 'Start Challenge'}
                </Button>
                <Button variant="ghost" onClick={() => { setReactScore(0); setLastReactionMs(null); }}>
                  Reset
                </Button>
              </div>
            </GlassCard>
          )}

          {tab === 'target' && (
            <GlassCard className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">Gesture Target Arena</h2>
                <div className="flex gap-2">
                  <Badge tone="cyan">Score: {targetScore}</Badge>
                  <Button size="sm" onClick={() => setTargetRunning((r) => !r)}>
                    {targetRunning ? 'Pause' : 'Start'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setTargetScore(0);
                      setTargetPos({ x: 50, y: 50 });
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div
                className="relative h-80 rounded-2xl bg-space-950 border border-white/10 overflow-hidden cursor-crosshair"
                onClick={(e) => {
                  if (!targetRunning) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const cx = ((e.clientX - rect.left) / rect.width) * 100;
                  const cy = ((e.clientY - rect.top) / rect.height) * 100;
                  if (Math.hypot(cx - targetPos.x, cy - targetPos.y) <= targetRadius + 2) {
                    setTargetScore((s) => s + 1);
                    setTargetPos({ x: 12 + Math.random() * 76, y: 16 + Math.random() * 68 });
                  }
                }}
              >
                {targetRunning && (
                  <div
                    className="absolute rounded-full bg-gradient-to-br from-pink-500 to-purple-500 border-2 border-white shadow-[0_0_24px_rgba(236,72,153,0.7)] transition-all duration-150"
                    style={{
                      width: `${targetRadius * 2}%`,
                      aspectRatio: '1',
                      left: `${targetPos.x}%`,
                      top: `${targetPos.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                  />
                )}
                {hands[0] && (
                  <div
                    className={`pointer-events-none absolute h-5 w-5 rounded-full border-2 ${pinched ? 'bg-cyan-400 border-white scale-125' : 'border-cyan-300'}`}
                    style={{ left: `${pointer.x}%`, top: `${pointer.y}%`, transform: 'translate(-50%, -50%)' }}
                  />
                )}
              </div>
              <p className="text-xs text-slate-400">Aim with your index finger and pinch thumb+index to hit targets (or click directly).</p>
            </GlassCard>
          )}
        </div>

        <CameraViewport compact mode="annotated" />
      </div>
    </div>
  );
};
