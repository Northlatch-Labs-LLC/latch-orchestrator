/**
 * SignInView — the front door. Email + password (readable words, not tokens):
 * validated against the live cluster's /auth/login before anything unlocks.
 * Demo Mode stays for the zero-credential tour.
 */
import React, { useState } from 'react';
import { Fingerprint, Loader2, Lock, Mail, ShieldCheck, XCircle } from 'lucide-react';

import { HarnessClusterConfig } from '../../types';
import { StorageService } from '../../services/storage';

const DEFAULT_ENDPOINT = 'https://latch.gridframes.app/api/v1';

interface Props {
  onSignedIn: (config: HarnessClusterConfig) => void;
}

export function SignInView({ onSignedIn }: Props) {
  const existing = StorageService.getClusterConfig();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are both required.');
      return;
    }
    setBusy(true);
    const endpoint = (existing.endpoint || DEFAULT_ENDPOINT).replace(/\/+$/, '');
    try {
      const res = await fetch(`${endpoint}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({} as { error?: string }));
        setError(res.status === 423
          ? 'Too many attempts — locked for 5 minutes.'
          : detail.error || `Sign-in failed (${res.status}).`);
        setBusy(false);
        return;
      }
      const { token } = await res.json() as { token: string };
      const cfg: HarnessClusterConfig = {
        ...existing,
        endpoint,
        apiKey: token,
        isDemoMode: false,
        authMode: 'operator',
      };
      StorageService.saveClusterConfig(cfg);
      onSignedIn(cfg);
    } catch (err) {
      setError(`Cannot reach ${endpoint} — ${err instanceof Error ? err.message : 'network error'}`);
      setBusy(false);
    }
  };

  const demo = () => {
    const cfg = { ...existing, authMode: 'demo' as const, isDemoMode: true };
    StorageService.saveClusterConfig(cfg);
    onSignedIn(cfg);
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

        <form onSubmit={signIn} className="space-y-4">
          <div>
            <label className="text-[11px] text-slate-400 font-mono block mb-1.5 flex items-center gap-1.5">
              <Mail className="w-3 h-3" /> EMAIL
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@northlatch.com"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] text-slate-400 font-mono block mb-1.5 flex items-center gap-1.5">
              <Lock className="w-3 h-3" /> PASSWORD
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="your passphrase"
              className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30">
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-rose-300 font-mono leading-relaxed">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2"
          >
            {busy === true ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {busy ? 'Signing in…' : 'Sign in'}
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
          className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium text-sm transition cursor-pointer"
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
