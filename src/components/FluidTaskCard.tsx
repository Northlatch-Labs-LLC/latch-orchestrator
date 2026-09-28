import React from 'react';
import {
  Globe,
  Terminal,
  Cpu,
  Network,
  Shield,
  Activity,
  Play,
  Pause,
  AlertTriangle,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import { OrchestrationTask } from '../types';
import { CircularProgress } from './CircularProgress';
import { VisualPipeline, HarnessVisualBadge } from './VisualPipeline';

interface FluidTaskCardProps {
  task: OrchestrationTask;
  onClick: () => void;
  onTogglePause?: (e: React.MouseEvent) => void;
  compact?: boolean;
}

export const FluidTaskCard: React.FC<FluidTaskCardProps> = ({
  task,
  onClick,
  onTogglePause,
  compact = false,
}) => {
  const isApprovalNeeded = task.status === 'waiting_approval';
  const isRunning = task.status === 'running';
  const isDone = task.status === 'completed';

  const progressVariant = isApprovalNeeded
    ? 'rose'
    : isDone
    ? 'emerald'
    : task.priority === 'p0'
    ? 'amber'
    : 'cyan';

  // Dynamic visual background gradient based on state
  const bgStyle = isApprovalNeeded
    ? 'bg-gradient-to-br from-rose-950/40 via-slate-900 to-slate-900 border-rose-850/60 shadow-[0_8px_30px_rgba(244,63,94,0.12)]'
    : isRunning
    ? 'bg-gradient-to-br from-cyan-950/30 via-slate-900 to-slate-900/90 border-slate-800/90 shadow-[0_8px_25px_rgba(6,182,212,0.08)]'
    : isDone
    ? 'bg-gradient-to-br from-emerald-950/20 via-slate-900 to-slate-900 border-slate-800/80'
    : 'bg-slate-900 border-slate-800/80';

  return (
    <div
      onClick={onClick}
      className={`group relative rounded-3xl p-4 border transition-all duration-200 cursor-pointer hover:border-slate-700 active:scale-[0.985] ${bgStyle}`}
    >
      {/* Subtle glowing animated edge for active or critical approval */}
      {isApprovalNeeded && (
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
        </span>
      )}

      {/* Top Meta Bar */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          {/* Harness Emblem Badge */}
          <HarnessVisualBadge type={task.harnessType} showLabel={!compact} />

          <span className="text-[11px] font-mono text-slate-400 font-medium">
            {task.id}
          </span>

          {!task.isSynced && (
            <span className="px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-300 font-mono text-[9px]">
              Offline
            </span>
          )}
        </div>

        {/* Priority & Quick Actions */}
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider ${
              task.priority === 'p0'
                ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                : task.priority === 'p1'
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
            }`}
          >
            {task.priority}
          </span>

          {onTogglePause && !isDone && (
            <button
              onClick={onTogglePause}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              title={task.status === 'paused' ? 'Resume' : 'Pause'}
            >
              {task.status === 'paused' ? (
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Card Body with Radial Gauge & Title */}
      <div className="flex items-center gap-3.5 mb-3">
        <CircularProgress value={task.progress} size={46} strokeWidth={4} variant={progressVariant} />

        <div className="flex-1 min-w-0">
          <h4 className="font-bold text-sm text-white tracking-tight leading-snug line-clamp-2 group-hover:text-cyan-300 transition-colors">
            {task.title}
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5 font-medium truncate">
            {task.assignedAgent}
          </p>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all shrink-0" />
      </div>

      {/* Graphic Execution Pipeline Graph (Steps without heavy text) */}
      <div className="pt-2 border-t border-slate-800/60">
        <VisualPipeline steps={task.steps} compact />
      </div>

      {/* Actionable Banner for Critical Human Gate */}
      {isApprovalNeeded && task.criticalApproval && (
        <div className="mt-3 py-2 px-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-between text-xs text-rose-200">
          <span className="flex items-center gap-1.5 font-semibold text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            <span>Biometric Gate: {task.criticalApproval.action}</span>
          </span>
          <span className="text-[10px] font-bold uppercase text-rose-400 font-mono">
            Authorize →
          </span>
        </div>
      )}
    </div>
  );
};
