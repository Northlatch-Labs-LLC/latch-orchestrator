import React, { useState } from 'react';
import {
  X,
  Play,
  Pause,
  AlertTriangle,
  CheckCircle2,
  Terminal,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  FileCode,
  Layers,
  Sparkles,
} from 'lucide-react';
import { OrchestrationTask } from '../types';
import { CircularProgress } from './CircularProgress';
import { VisualPipeline, HarnessVisualBadge } from './VisualPipeline';

interface TaskDetailSheetProps {
  task: OrchestrationTask | null;
  onClose: () => void;
  onTogglePause: (taskId: string) => void;
  onRequestApproval: (task: OrchestrationTask) => void;
  isOnline: boolean;
}

export const TaskDetailSheet: React.FC<TaskDetailSheetProps> = ({
  task,
  onClose,
  onTogglePause,
  onRequestApproval,
  isOnline,
}) => {
  const [activeTab, setActiveTab] = useState<'pipeline' | 'logs' | 'artifacts'>('pipeline');
  const [copiedId, setCopiedId] = useState(false);

  if (!task) return null;

  const handleCopyId = () => {
    navigator.clipboard.writeText(task.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const isApprovalNeeded = task.status === 'waiting_approval';
  const isDone = task.status === 'completed';

  const progressVariant = isApprovalNeeded ? 'rose' : isDone ? 'emerald' : 'cyan';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-t-[36px] bg-slate-900 border-t border-slate-800 shadow-2xl p-5 text-slate-100 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Handle Gesture Bar */}
        <div className="w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-3 shrink-0" />

        {/* Top Header Card */}
        <div className="flex items-start justify-between gap-3 mb-3 shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <HarnessVisualBadge type={task.harnessType} showLabel />
              <button
                onClick={handleCopyId}
                className="flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-white transition"
              >
                <span>{task.id}</span>
                {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>

            <h3 className="font-extrabold text-base text-white leading-snug">
              {task.title}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">{task.assignedAgent}</p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Graphical Progress Banner */}
        <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-750 flex items-center justify-between mb-3 shrink-0">
          <div className="flex items-center gap-3">
            <CircularProgress value={task.progress} size={44} strokeWidth={4} variant={progressVariant} />
            <div>
              <span className="text-xs font-bold text-white capitalize block">
                {task.status.replace('_', ' ')}
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {task.steps.filter(s => s.status === 'completed').length} of {task.steps.length} steps completed
              </span>
            </div>
          </div>

          <span
            className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase ${
              task.priority === 'p0'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
            }`}
          >
            {task.priority} Priority
          </span>
        </div>

        {/* Pending Critical Approval Callout */}
        {task.criticalApproval && (
          <div className="mb-3 p-3.5 rounded-2xl bg-rose-950/60 border border-rose-800/80 text-rose-200 shrink-0">
            <div className="flex items-center gap-2 text-rose-300 font-semibold text-xs mb-1">
              <AlertTriangle className="w-4 h-4 text-rose-400 animate-pulse shrink-0" />
              <span>Biometric Gate: Human Approval Required</span>
            </div>
            <p className="text-xs text-rose-100/90 mb-2 leading-relaxed">
              {task.criticalApproval.reason}
            </p>
            {task.criticalApproval.command && (
              <pre className="p-2 rounded-lg bg-black/60 font-mono text-[10px] text-cyan-300 overflow-x-auto mb-3">
                {task.criticalApproval.command}
              </pre>
            )}
            <button
              onClick={() => onRequestApproval(task)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-900/40 active:scale-95 transition cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
              <span>Authorize with Biometrics</span>
            </button>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-800 mb-3 shrink-0">
          <button
            onClick={() => setActiveTab('pipeline')}
            className={`flex-1 py-2 text-xs font-semibold border-b-2 transition ${
              activeTab === 'pipeline'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Visual Pipeline ({task.steps.length})
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`flex-1 py-2 text-xs font-semibold border-b-2 transition ${
              activeTab === 'logs'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Terminal Logs ({task.logs.length})
          </button>
          <button
            onClick={() => setActiveTab('artifacts')}
            className={`flex-1 py-2 text-xs font-semibold border-b-2 transition ${
              activeTab === 'artifacts'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Artifacts ({task.artifacts?.length || 0})
          </button>
        </div>

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-2 text-xs">
          {activeTab === 'pipeline' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-2xl bg-slate-800/40 border border-slate-800 mb-2">
                <VisualPipeline steps={task.steps} />
              </div>

              {task.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className="p-3 rounded-2xl bg-slate-800/60 border border-slate-750 flex items-start gap-3"
                >
                  <div className="mt-0.5 shrink-0">
                    {step.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : step.status === 'in_progress' ? (
                      <div className="w-4 h-4 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                    ) : step.status === 'requires_approval' ? (
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-600 flex items-center justify-center text-[9px] text-slate-400">
                        {idx + 1}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-200 text-xs">{step.title}</p>
                      {step.duration && (
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {step.duration}
                        </span>
                      )}
                    </div>
                    {step.details && (
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        {step.details}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="font-mono text-[11px] bg-black/75 p-3 rounded-2xl border border-slate-800 space-y-2">
              {task.logs.map(log => (
                <div key={log.id} className="flex items-start gap-2 leading-tight">
                  <span className="text-slate-500 shrink-0 text-[10px]">{log.timestamp}</span>
                  <span
                    className={`font-semibold shrink-0 uppercase text-[9px] px-1 rounded ${
                      log.level === 'tool'
                        ? 'text-cyan-300 bg-cyan-950/60'
                        : log.level === 'agent'
                        ? 'text-emerald-300 bg-emerald-950/60'
                        : log.level === 'warn'
                        ? 'text-rose-300 bg-rose-950/60'
                        : log.level === 'human'
                        ? 'text-amber-300 bg-amber-950/60'
                        : 'text-slate-400'
                    }`}
                  >
                    {log.level}
                  </span>
                  <span className="text-slate-300 break-all">{log.message}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'artifacts' && (
            <div className="space-y-2">
              {task.artifacts && task.artifacts.length > 0 ? (
                task.artifacts.map((art, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <FileCode className="w-4 h-4 text-cyan-400 shrink-0" />
                      <div className="truncate">
                        <p className="font-semibold text-slate-200 text-xs truncate">{art.title}</p>
                        <p className="text-[10px] text-slate-400 uppercase font-mono">{art.type}</p>
                      </div>
                    </div>
                    {art.url && (
                      <a
                        href={art.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-slate-500 text-xs">
                  No artifacts published yet for this task.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Actions Bar */}
        <div className="pt-3 border-t border-slate-800 flex items-center gap-2 shrink-0">
          <button
            onClick={() => onTogglePause(task.id)}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {task.status === 'paused' ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                <span>Resume Task</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>Pause Task</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
