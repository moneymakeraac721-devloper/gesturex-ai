import React, { useState } from 'react';
import { KeyRound, Lock, Server, X } from 'lucide-react';
import { api } from '../../services/api';
import { getEngineUrl, saveToken, setEngineUrl } from '../../services/config';
import { useGestureXStore } from '../../store/useGestureXStore';
import { Button } from '../ui/Button';

export const PairingModal: React.FC = () => {
  const { pairingModalOpen, setPairingModalOpen, setToken, setEngineReachable, addToast, disconnectSession, paired } =
    useGestureXStore();
  const [url, setUrl] = useState(getEngineUrl());
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!pairingModalOpen) return null;

  const handlePair = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setEngineUrl(url);
      await api.health();
      setEngineReachable(true);
      const res = await api.pair(code.trim().toUpperCase());
      saveToken(res.token, res.expires_at);
      setToken(res.token);
      setPairingModalOpen(false);
      setCode('');
      addToast({
        kind: 'success',
        title: 'Engine Paired',
        message: 'Authenticated WebSocket connection established.',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to pair with local Python engine.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-md rounded-2xl p-6 border border-cyan-400/25 shadow-2xl relative">
        <button
          type="button"
          onClick={() => setPairingModalOpen(false)}
          className="absolute right-4 top-4 text-slate-400 hover:text-white"
          aria-label="Close pairing dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center">
            <Lock className="h-5 w-5 text-cyan-300" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Pair Local Engine</h2>
            <p className="text-xs text-slate-400">Local-first authentication protects your webcam & desktop</p>
          </div>
        </div>

        <form onSubmit={handlePair} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Server className="h-3.5 w-3.5 text-cyan-400" /> Engine URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="http://127.0.0.1:8000"
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5 text-purple-400" /> Pairing Code
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Enter 6-character code from backend console"
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 px-3.5 py-2.5 text-sm font-mono tracking-widest uppercase text-white focus:border-purple-400 focus:outline-none"
              required
            />
            <p className="mt-1.5 text-[11px] text-slate-400">
              Start the engine with <code className="text-cyan-300">scripts/start_windows.bat</code> or{' '}
              <code className="text-cyan-300">python backend/run.py</code> and copy the{' '}
              <strong>LOCAL PAIRING CODE</strong> printed in its terminal.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/35 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            {paired ? (
              <Button variant="ghost" size="sm" onClick={disconnectSession}>
                Disconnect
              </Button>
            ) : (
              <span className="text-[11px] text-slate-400">Default state: DISARMED</span>
            )}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setPairingModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Pairing...' : 'Pair & Connect'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
