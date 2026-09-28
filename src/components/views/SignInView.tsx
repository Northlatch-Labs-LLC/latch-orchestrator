/**
 * SignInView — the app's front door. The orchestrator is token-gated in
 * production (fail-closed), so the operator signs in here once: the token is
 * validated against the live cluster before anything is stored, then the app
 * unlocks. Demo Mode stays available with zero credentials.
 */
import React, { useState } from 'react';
import { Fingerprint, Loader2, Lock, ShieldCheck, Wifi, XCircle } from 'lucide-react';

import { HarnessClusterConfig } from '../../types';
import { StorageService } from '../../services/storage';

const DEFAULT_ENDPOINT = 'https://latch.gridframes.app/api/v1';

interface Props {
  onSignedIn: (config: HarnessClusterConfig) => void;
}

export function SignInView({ onSignedIn }: Props) {
  const existing = StorageService.getClusterConfig();
  const [endpoint, setEndpoint] = useState(existing.endpoint || DEFAULT_ENDPOINT);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState<'' | 'connect' | 'demo'>('');
  const [error, setError] = useState('');

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedEndpoint = endpoint.trim().replace(/\/+$/, '');
    const trimmedToken = token.trim();
    if (!trimmedEndpoint || !trimmedToken) {
      setError('Endpoint and operator token are both required.');
      return;
    }
    setBusy('connect');
    try {
      // Validate BEFORE storing: a bad token must never unlock the app.
      const res = await fetch(`${trimmedEndpoint}/cluster`, {
        headers: { authorization: `Bearer ${trimmedToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        setError(res.status === 401
          ? 'Token rejected by the cluster (401). Check the operator token.'
          : `Cluster answered ${res.status} — check the endpoint URL.`);
        setBusy('');
        return;
      }
      const base = { ...existing, endpoint: trimmedEndpoint, apiKey: trimmedToken, isDemoMode: false, authMode: 'operator' as const };
      StorageService.saveClusterConfig(base);
      onSignedIn(base);
    } catch (err) {
      setError(`Cannot reach ${trimmedEndpoint} — ${err instanceof Error ? err.message : 'network error'}`);
      setBusy('');
    }
  };

  const demo = () => {
    const base = { ...existing, authMode: 'demo' as const, isDemoMode: true };
    StorageService.saveClusterConfig(base);
    setBusy('demo');
    onSignedIn(base);
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
            <Fingerprint className="w-8 h-8 text-cyan-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Latch Orchestrator</h1>
          <p className="text-xs text-slate-400 font-mono mt-1">AI workforce command surface</p>
        </div>

        <form onSubmit={connect} className="space-y-4">
          <div>
            <label className="text-[11px] text-slate-400 font-mono block mb-1.5 flex items-center gap-1.5">
              <Wifi className="w-3 h-3" /> CLUSTER ENDPOINT
            </label>
            <input
              type="url"
              value={endpoint}
              onChange={e => setEndpoint(e.target.value)}
              placeholder={DEFAULT_ENDPOINT}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 font-mono block mb-1.5 flex items-center gap-1.5">
              <Lock className="w-3 h-3" /> OPERATOR TOKEN
            </label>
            <input
              type="password"
              value={token}
              onChange={e => setToken(e.target.value)}
              placeholder="orch_…"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            <p className="text-[10px] text-slate-500 mt-1.5 font-mono">
              Issued at deploy time — gf-host: /data/latch-orchestrator/.env
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30">
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-300 font-mono leading-relaxed">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy !== ''}
            className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2"
          >
            {busy === 'connect' ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {busy === 'connect' ? 'Verifying token…' : 'Sign in'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <div className="h-px bg-slate-800 flex-1" />
          <span className="text-[10px] text-slate-500 font-mono">OR</span>
          <div className="h-px bg-slate-800 flex-1" />
        </div>

        <button
          type="button"
          onClick={demo}
          disabled={busy !== ''}
          className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-300 font-medium text-sm transition cursor-pointer"
        >
          Continue in Demo Mode
        </button>
        <p className="text-center text-[10px] text-slate-500 font-mono mt-3">
          Demo mode runs local simulations — no cluster, no credentials.
        </p>
      </div>
    </div>
  );
}
