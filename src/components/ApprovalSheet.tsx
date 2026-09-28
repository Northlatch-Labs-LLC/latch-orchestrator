import React, { useState } from 'react';
import { X, ShieldAlert, Check, Ban, Terminal, Code2, Lock } from 'lucide-react';
import confetti from 'canvas-confetti';
import { OrchestrationTask } from '../types';

interface ApprovalSheetProps {
  task: OrchestrationTask | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove: (taskId: string, stepId: string) => void;
  onReject: (taskId: string, stepId: string) => void;
}

export const ApprovalSheet: React.FC<ApprovalSheetProps> = ({
  task,
  isOpen,
  onClose,
  onApprove,
  onReject,
}) => {
  const [sliderVal, setSliderVal] = useState(0);

  if (!isOpen || !task || !task.criticalApproval) return null;

  const approval = task.criticalApproval;
  const criticalStep = task.steps.find(s => s.status === 'requires_approval') || task.steps[0];

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setSliderVal(val);
    if (val >= 90) {
      triggerApproval();
    }
  };

  const triggerApproval = () => {
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.8 },
      });
    } catch {
      // safe fallback
    }

    onApprove(task.id, criticalStep.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-t-[36px] bg-slate-900 border-t border-slate-800 shadow-2xl p-5 text-slate-100 flex flex-col max-h-[92vh] overflow-y-auto">
        <div className="w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-3 shrink-0" />

        {/* Warning Badge */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono font-semibold">
            <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" />
            <span>CRITICAL STEP APPROVAL</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h3 className="font-bold text-lg text-white mb-1">{approval.action}</h3>
        <p className="text-xs text-slate-400 mb-3">{task.title}</p>

        {/* Impact & Reason */}
        <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-750 text-xs space-y-2 mb-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Risk Severity:</span>
            <span className="font-mono text-rose-400 font-bold uppercase">{approval.impact}</span>
          </div>
          <p className="text-slate-300 leading-relaxed">{approval.reason}</p>
        </div>

        {/* Sensitive Command or Diff */}
        {approval.command && (
          <div className="mb-3">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 mb-1">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              <span>Target Execution Command:</span>
            </div>
            <pre className="p-3 rounded-2xl bg-black/80 font-mono text-[11px] text-cyan-300 border border-slate-800 overflow-x-auto">
              {approval.command}
            </pre>
          </div>
        )}

        {approval.diffSnippet && (
          <div className="mb-4">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 mb-1">
              <Code2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Diff Inspection:</span>
            </div>
            <pre className="p-3 rounded-2xl bg-black/80 font-mono text-[10px] text-emerald-400/90 border border-slate-800 overflow-x-auto leading-relaxed">
              {approval.diffSnippet}
            </pre>
          </div>
        )}

        {/* One-Handed Slide to Authorize Control */}
        <div className="mt-2 space-y-3">
          <div className="relative w-full h-14 bg-slate-800/90 rounded-2xl border border-slate-700/80 overflow-hidden flex items-center p-1 select-none">
            <div
              className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-emerald-500 to-cyan-500 opacity-20 pointer-events-none"
              style={{ width: `${sliderVal}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-slate-300 pointer-events-none">
              {sliderVal >= 80 ? 'Release to Authorize' : 'Slide to Biometric Authorize →'}
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={sliderVal}
              onChange={handleSliderChange}
              className="w-full h-full opacity-0 z-20 cursor-ew-resize"
            />
            <div
              className="absolute left-1.5 w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-bold shadow-md pointer-events-none transition-transform"
              style={{ transform: `translateX(${(sliderVal / 100) * 280}px)` }}
            >
              <Lock className="w-5 h-5 stroke-[2.5]" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={triggerApproval}
              className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Tap to Authorize</span>
            </button>
            <button
              onClick={() => {
                onReject(task.id, criticalStep.id);
                onClose();
              }}
              className="px-4 py-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              <span>Reject</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
