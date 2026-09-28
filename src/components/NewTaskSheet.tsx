import React, { useState } from 'react';
import { X, Sparkles, Rocket, Cpu, Globe, Terminal, Network, Shield } from 'lucide-react';
import { HarnessType, Priority } from '../types';

interface NewTaskSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (task: {
    title: string;
    prompt: string;
    objective: string;
    priority: Priority;
    harnessType: HarnessType;
  }) => void;
  isOnline: boolean;
}

const TEMPLATES = [
  {
    title: 'Deploy Hotfix & Verify Canary',
    prompt: 'Check sentry crash reports, patch null pointer in session handler, run tests and deploy canary.',
    objective: 'Prevent crash loop and restore 99.99% availability.',
    harnessType: 'container' as HarnessType,
    priority: 'p0' as Priority,
  },
  {
    title: 'Autonomous Browser QA Regression',
    prompt: 'Run full browser automation on signup and checkout flows, test coupon codes, capture DOM diffs.',
    objective: 'Ensure zero client checkout regressions before release.',
    harnessType: 'browser' as HarnessType,
    priority: 'p1' as Priority,
  },
  {
    title: 'Refactor Codebase: Migrate to FIDO2 WebAuthn',
    prompt: 'Refactor auth controller to replace password credentials with WebAuthn biometrics and passkeys.',
    objective: 'Enhance enterprise zero-trust security posture.',
    harnessType: 'code' as HarnessType,
    priority: 'p1' as Priority,
  },
  {
    title: 'Scrape Competitor Pricing & Updates',
    prompt: 'Scrape pricing pages across 5 developer platforms and build comparison matrix in markdown.',
    objective: 'Deliver weekly market intelligence report.',
    harnessType: 'swarm' as HarnessType,
    priority: 'p2' as Priority,
  },
];

export const NewTaskSheet: React.FC<NewTaskSheetProps> = ({
  isOpen,
  onClose,
  onSubmit,
  isOnline,
}) => {
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [objective, setObjective] = useState('');
  const [priority, setPriority] = useState<Priority>('p1');
  const [harnessType, setHarnessType] = useState<HarnessType>('container');

  if (!isOpen) return null;

  const handleApplyTemplate = (tpl: typeof TEMPLATES[0]) => {
    setTitle(tpl.title);
    setPrompt(tpl.prompt);
    setObjective(tpl.objective);
    setPriority(tpl.priority);
    setHarnessType(tpl.harnessType);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim()) return;

    onSubmit({
      title: title.trim(),
      prompt: prompt.trim(),
      objective: objective.trim() || 'Execute automated agent work orchestration.',
      priority,
      harnessType,
    });

    onClose();
  };

  const harnessOptions: { type: HarnessType; label: string; icon: React.ReactNode }[] = [
    { type: 'container', label: 'Container Sandbox', icon: <Terminal className="w-4 h-4" /> },
    { type: 'browser', label: 'Browser Harness', icon: <Globe className="w-4 h-4" /> },
    { type: 'code', label: 'Code Agent (AST)', icon: <Cpu className="w-4 h-4" /> },
    { type: 'swarm', label: 'Multi Swarm', icon: <Network className="w-4 h-4" /> },
    { type: 'api', label: 'API Bridge', icon: <Shield className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-t-[36px] bg-slate-900 border-t border-slate-800 shadow-2xl p-5 text-slate-100 flex flex-col max-h-[90vh] overflow-y-auto">
        {/* Handle bar for bottom sheet gesture visual */}
        <div className="w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-4 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-slate-950">
              <Rocket className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Launch Agent Orchestration</h3>
              <p className="text-xs text-slate-400">
                {isOnline ? 'Direct dispatch to xLaunch cluster' : '⚡ Offline: will queue and sync on connect'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Template Chips */}
        <div className="mb-4">
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
            Quick Templates
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {TEMPLATES.map((tpl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-750 border border-slate-700/60 text-xs text-slate-300 hover:text-white transition active:scale-95 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-cyan-400" />
                <span>{tpl.title.split(':')[0]}</span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Task Title */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              Task Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g., Automated End-to-End Visual QA"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          {/* Harness Environment */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">
              Execution Harness
            </label>
            <div className="grid grid-cols-2 gap-2">
              {harnessOptions.map(opt => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setHarnessType(opt.type)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition cursor-pointer ${
                    harnessType === opt.type
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 font-medium'
                      : 'bg-slate-800/60 border-slate-750 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className={harnessType === opt.type ? 'text-emerald-400' : 'text-slate-500'}>
                    {opt.icon}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Prompt / Instruction */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1">
              Agent Prompt & Directive
            </label>
            <textarea
              required
              rows={3}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder="Specify the exact instructions, target repositories, test specs, or commands for the harness..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition resize-none"
            />
          </div>

          {/* Priority */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">
              Priority
            </label>
            <div className="flex gap-2">
              {(['p0', 'p1', 'p2'] as Priority[]).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 py-1.5 rounded-xl border text-xs font-mono font-medium uppercase transition cursor-pointer ${
                    priority === p
                      ? p === 'p0'
                        ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                        : p === 'p1'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                      : 'bg-slate-800 border-slate-750 text-slate-400'
                  }`}
                >
                  {p === 'p0' ? 'P0 Critical' : p === 'p1' ? 'P1 High' : 'P2 Normal'}
                </button>
              ))}
            </div>
          </div>

          {/* Submit CTA */}
          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-95 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2 mt-4"
          >
            <Rocket className="w-4 h-4 stroke-[2.5]" />
            <span>{isOnline ? 'Launch Orchestration' : 'Queue in Offline Store'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
