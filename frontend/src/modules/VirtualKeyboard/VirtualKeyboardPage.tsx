import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Delete, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { sendEngineWsMessage } from '../../services/wsBridge';
import { useGestureXStore } from '../../store/useGestureXStore';
import { CameraViewport } from '../../components/camera/CameraViewport';
import { ModuleHeader } from '../../components/modules/ModuleHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { GlassCard } from '../../components/ui/GlassCard';

const ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'D_SKIP', 'F', 'G', 'H', 'J', 'K', 'L', ';'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/'],
].map((r) => r.filter((k) => k !== 'D_SKIP'));

export const VirtualKeyboardPage: React.FC = () => {
  const { hands, currentGesture, activeModule, paired, armed, emergencyStopped, addToast } = useGestureXStore();
  const [text, setText] = useState('');
  const [shift, setShift] = useState(false);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [externalEnabled, setExternalEnabled] = useState(false);
  const [confirmExternal, setConfirmExternal] = useState(false);
  const lastSelectTs = useRef(0);
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (emergencyStopped || !armed) {
      if (emergencyStopped) setExternalEnabled(false);
    }
  }, [emergencyStopped, armed]);

  const pressKey = useCallback(
    (k: string) => {
      let out = k;
      let wsChar: string | null = null;
      if (k === 'SPACE') {
        out = ' ';
        wsChar = ' ';
      } else if (k === 'ENTER') {
        out = '\n';
        wsChar = '\n';
      } else if (k === 'BACK') {
        setText((t) => t.slice(0, -1));
        if (externalEnabled && armed) sendEngineWsMessage({ type: 'vk_char', char: '\b' });
        return;
      } else if (k === 'SHIFT') {
        setShift((s) => !s);
        return;
      } else {
        out = shift ? k.toUpperCase() : k.toLowerCase();
        wsChar = out;
        if (shift) setShift(false);
      }
      setText((t) => t + out);
      if (wsChar && externalEnabled && armed) {
        sendEngineWsMessage({ type: 'vk_char', char: wsChar });
      }
    },
    [shift, externalEnabled, armed],
  );

  // Map index finger pointing over keyboard bounds to highlight key
  useEffect(() => {
    if (activeModule !== 'virtual_keyboard' || !hands[0]?.landmarks?.[8] || !boardRef.current) return;
    const tip = hands[0].landmarks[8];
    const rect = boardRef.current.getBoundingClientRect();
    const px = rect.left + tip.x * rect.width;
    const py = rect.top + tip.y * rect.height;
    const el = document.elementFromPoint(px, py) as HTMLElement | null;
    const keyVal = el?.getAttribute?.('data-vkey');
    if (keyVal) setHighlighted(keyVal);

    const now = performance.now();
    if (currentGesture.state === 'EXECUTED' && now - lastSelectTs.current > 450) {
      if (currentGesture.name === 'pinch_index' && keyVal) {
        lastSelectTs.current = now;
        pressKey(keyVal);
      } else if (currentGesture.name === 'open_palm') {
        lastSelectTs.current = now;
        pressKey('SPACE');
      } else if (currentGesture.name === 'two_fingers') {
        lastSelectTs.current = now;
        pressKey('BACK');
      }
    }
  }, [hands, currentGesture, activeModule, pressKey]);

  const toggleExternal = async (enable: boolean) => {
    if (enable) {
      setConfirmExternal(true);
      return;
    }
    setExternalEnabled(false);
    if (paired) await api.setExternalTyping(false, false).catch(() => {});
  };

  const confirmEnableExternal = async () => {
    setConfirmExternal(false);
    try {
      if (paired) await api.setExternalTyping(true, true);
      setExternalEnabled(true);
      addToast({ kind: 'warning', title: 'External typing opt-in enabled (still requires ARM).' });
    } catch (err) {
      addToast({ kind: 'error', title: 'Failed', message: err instanceof Error ? err.message : '' });
    }
  };

  return (
    <div>
      <ModuleHeader
        moduleId="virtual_keyboard"
        extra={
          <Button
            size="sm"
            variant={externalEnabled ? 'outline' : 'secondary'}
            onClick={() => toggleExternal(!externalEnabled)}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {externalEnabled ? 'External Typing: ON' : 'Browser Only (Safe)'}
          </Button>
        }
      />

      <div className="grid xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3 space-y-4">
          <GlassCard>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Text Preview</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await navigator.clipboard.writeText(text);
                    addToast({ kind: 'success', title: 'Copied text' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setText('')}>
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </Button>
              </div>
            </div>
            <div className="rounded-xl bg-space-950 border border-white/10 p-4 min-h-[76px] font-mono text-base text-cyan-200 whitespace-pre-wrap">
              {text || <span className="text-slate-600 text-sm">Point at keys and pinch (or click) to type...</span>}
            </div>
          </GlassCard>

          <GlassCard>
            <div ref={boardRef} className="space-y-2 select-none">
              {ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex justify-center gap-1.5 flex-wrap">
                  {row.map((k) => {
                    const isHi = highlighted === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        data-vkey={k}
                        onClick={() => pressKey(k)}
                        className={`h-11 min-w-[40px] sm:min-w-[48px] px-2 rounded-xl font-mono text-sm border transition ${
                          isHi
                            ? 'bg-cyan-500/30 border-cyan-300 text-white scale-105 shadow-glowCyan'
                            : 'bg-slate-900/90 border-white/10 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        {shift ? k.toUpperCase() : k.toLowerCase()}
                      </button>
                    );
                  })}
                </div>
              ))}
              <div className="flex justify-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  data-vkey="SHIFT"
                  onClick={() => pressKey('SHIFT')}
                  className={`h-11 px-4 rounded-xl text-xs font-semibold border ${
                    shift ? 'bg-purple-500/30 border-purple-400 text-white' : 'bg-slate-900 border-white/10 text-slate-300'
                  }`}
                >
                  SHIFT
                </button>
                <button
                  type="button"
                  data-vkey="SPACE"
                  onClick={() => pressKey('SPACE')}
                  className="h-11 px-16 rounded-xl text-xs font-semibold bg-slate-900 border border-white/10 text-slate-200 hover:bg-slate-800"
                >
                  SPACE
                </button>
                <button
                  type="button"
                  data-vkey="BACK"
                  onClick={() => pressKey('BACK')}
                  className="h-11 px-4 rounded-xl text-xs font-semibold bg-slate-900 border border-white/10 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Delete className="h-3.5 w-3.5" /> Back
                </button>
                <button
                  type="button"
                  data-vkey="ENTER"
                  onClick={() => pressKey('ENTER')}
                  className="h-11 px-4 rounded-xl text-xs font-semibold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30"
                >
                  ENTER
                </button>
              </div>
            </div>
          </GlassCard>
        </div>

        <div className="space-y-4">
          <CameraViewport compact mode="annotated" />
          <GlassCard className="space-y-2 text-xs">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-display font-semibold text-white">Keyboard Gestures</h3>
              <Badge tone="cyan">{highlighted || '—'}</Badge>
            </div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Point</span><span>Highlight Key</span></div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Pinch</span><span>Press Key</span></div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Open Palm</span><span>Space</span></div>
            <div className="flex justify-between text-slate-300"><span className="text-cyan-300">Two Fingers</span><span>Backspace</span></div>
          </GlassCard>
        </div>
      </div>

      <ConfirmDialog
        open={confirmExternal}
        title="Enable External Application Typing?"
        description="By default, Virtual Keyboard types ONLY inside this browser preview. Enabling external typing allows keystrokes to be sent to other OS applications when GestureX AI is ARMED."
        confirmLabel="Enable External Typing"
        onConfirm={confirmEnableExternal}
        onCancel={() => setConfirmExternal(false)}
      />
    </div>
  );
};
