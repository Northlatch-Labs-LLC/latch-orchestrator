import React from 'react';
import { HarnessType, TaskStatus } from '../types';
import { Globe, Terminal, Cpu, Network, Shield, AlertTriangle, CheckCircle2, Play, Pause, Clock } from 'lucide-react';

interface VisualPipelineProps {
  steps: {
    id: string;
    title: string;
    status: 'completed' | 'in_progress' | 'pending' | 'failed' | 'requires_approval';
    harnessType: HarnessType;
  }[];
  compact?: boolean;
}

export const VisualPipeline: React.FC<VisualPipelineProps> = ({ steps, compact = false }) => {
  return (
    <div className="flex items-center gap-1.5 w-full py-1">
      {steps.map((step, idx) => {
        const isDone = step.status === 'completed';
        const isCurrent = step.status === 'in_progress';
        const isApproval = step.status === 'requires_approval';
        const isFailed = step.status === 'failed';

        return (
          <React.Fragment key={step.id}>
            {/* Step node pill/bubble */}
            <div
              className={`relative flex items-center justify-center transition-all ${
                compact ? 'w-6 h-6 rounded-lg' : 'w-7 h-7 rounded-xl'
              } ${
                isDone
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : isCurrent
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.4)] animate-pulse'
                  : isApproval
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.4)] animate-bounce'
                  : isFailed
                  ? 'bg-rose-950 text-rose-400 border border-rose-800'
                  : 'bg-slate-800/80 text-slate-500 border border-slate-700/60'
              }`}
              title={step.title}
            >
              {isDone ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : isApproval ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : isCurrent ? (
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              ) : (
                <span className="text-[10px] font-mono">{idx + 1}</span>
              )}
            </div>

            {/* Connecting Trace Line */}
            {idx < steps.length - 1 && (
              <div
                className={`flex-1 h-1 rounded-full transition-colors ${
                  isDone
                    ? 'bg-emerald-500/60'
                    : isCurrent
                    ? 'bg-gradient-to-r from-cyan-400 to-slate-800'
                    : 'bg-slate-800'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const HarnessVisualBadge: React.FC<{ type: HarnessType; showLabel?: boolean }> = ({
  type,
  showLabel = false,
}) => {
  const configs: Record<HarnessType, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
    browser: {
      label: 'Browser',
      icon: <Globe className="w-3.5 h-3.5 text-cyan-400" />,
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10 border-cyan-500/30',
    },
    container: {
      label: 'Sandbox',
      icon: <Terminal className="w-3.5 h-3.5 text-emerald-400" />,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/30',
    },
    code: {
      label: 'Code AST',
      icon: <Cpu className="w-3.5 h-3.5 text-purple-400" />,
      color: 'text-purple-400',
      bg: 'bg-purple-500/10 border-purple-500/30',
    },
    swarm: {
      label: 'Swarm',
      icon: <Network className="w-3.5 h-3.5 text-amber-400" />,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/30',
    },
    api: {
      label: 'API Bridge',
      icon: <Shield className="w-3.5 h-3.5 text-blue-400" />,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border-blue-500/30',
    },
  };

  const c = configs[type] || configs.container;

  return (
    <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-mono ${c.bg}`}>
      {c.icon}
      {showLabel && <span className={`font-semibold ${c.color}`}>{c.label}</span>}
    </div>
  );
};
