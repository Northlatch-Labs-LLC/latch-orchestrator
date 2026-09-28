import React from 'react';
import { ShieldCheck, ShieldAlert, AlertTriangle, Terminal, Lock, ChevronRight } from 'lucide-react';
import { OrchestrationTask } from '../../types';
import { HarnessVisualBadge } from '../VisualPipeline';

interface ApprovalsViewProps {
  tasks: OrchestrationTask[];
  onOpenApproval: (task: OrchestrationTask) => void;
}

export const ApprovalsView: React.FC<ApprovalsViewProps> = ({
  tasks,
  onOpenApproval,
}) => {
  const pendingApprovals = tasks.filter(t => t.status === 'waiting_approval' && t.criticalApproval);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-slate-100 pb-20">
      <div>
        <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
          <span>Security Gates</span>
          {pendingApprovals.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-mono text-xs font-bold animate-pulse">
              {pendingApprovals.length}
            </span>
          )}
        </h2>
        <p className="text-xs text-slate-400 font-medium">Critical human-in-the-loop verification gates</p>
      </div>

      {pendingApprovals.length > 0 ? (
        <div className="space-y-3">
          {pendingApprovals.map(task => {
            const approval = task.criticalApproval!;
            return (
              <div
                key={task.id}
                onClick={() => onOpenApproval(task)}
                className="relative p-4 rounded-3xl bg-gradient-to-br from-rose-950/40 via-slate-900 to-slate-900 border border-rose-800/80 shadow-xl shadow-rose-950/20 hover:border-rose-600 transition-all cursor-pointer space-y-3 group"
              >
                {/* Header status */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HarnessVisualBadge type={task.harnessType} showLabel />
                    <span className="font-mono text-xs text-slate-400">{task.id}</span>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-mono text-[10px] font-bold border border-rose-500/30">
                    {approval.impact.toUpperCase()} RISK
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-white mb-1 group-hover:text-rose-300 transition-colors">
                    {approval.action}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                    {approval.reason}
                  </p>
                </div>

                {approval.command && (
                  <div className="p-2.5 rounded-xl bg-black/75 font-mono text-[11px] text-cyan-300 border border-slate-800 truncate flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{approval.command}</span>
                  </div>
                )}

                <div className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-950/40 group-hover:opacity-95 transition">
                  <Lock className="w-4 h-4 stroke-[2.5]" />
                  <span>Review & Biometric Authorize</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-20 text-center space-y-3">
          <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-white">All Clear — Zero Pending Gates</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-[260px] mx-auto">
              All agent orchestrations are executing safely inside autonomous sandbox bounds.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
