import React, { useState } from 'react';
import {
  Activity,
  Cpu,
  Layers,
  ShieldAlert,
  Shield,
  ArrowUpRight,
  Sparkles,
  Zap,
  CheckCircle2,
  Filter,
} from 'lucide-react';
import { AgentHarness, HarnessType, OrchestrationTask } from '../../types';
import { FluidTaskCard } from '../FluidTaskCard';
import { CircularProgress } from '../CircularProgress';
import { HarnessVisualBadge } from '../VisualPipeline';

interface DashboardViewProps {
  tasks: OrchestrationTask[];
  harnesses: AgentHarness[];
  onSelectTask: (task: OrchestrationTask) => void;
  onOpenNewTask: () => void;
  onNavigateToTab: (tab: 'tasks' | 'harnesses' | 'approvals' | 'account') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tasks,
  harnesses,
  onSelectTask,
  onOpenNewTask,
  onNavigateToTab,
}) => {
  const [harnessFilter, setHarnessFilter] = useState<'all' | HarnessType>('all');

  const runningTasks = tasks.filter(t => t.status === 'running');
  const pendingApprovals = tasks.filter(t => t.status === 'waiting_approval');
  const activeHarnesses = harnesses.filter(h => h.status === 'active' || h.status === 'busy');

  const totalCpuAvg = Math.round(
    harnesses.reduce((acc, h) => acc + h.cpuUsage, 0) / (harnesses.length || 1)
  );

  const displayedTasks =
    harnessFilter === 'all'
      ? tasks.slice(0, 3)
      : tasks.filter(t => t.harnessType === harnessFilter).slice(0, 3);

  const harnessCategories: { type: 'all' | HarnessType; label: string }[] = [
    { type: 'all', label: 'All Fleets' },
    { type: 'container', label: 'Sandbox' },
    { type: 'browser', label: 'Browser' },
    { type: 'code', label: 'Code AST' },
    { type: 'swarm', label: 'Swarm' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4 text-slate-100 pb-20">
      {/* Hero Visual Telemetry Matrix */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Live Fleet Metrics
            </span>
          </div>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            {clusterConfigSummary(harnesses)}
          </span>
        </div>

        {/* 3 Visual Metric Tiles with Gauges */}
        <div className="grid grid-cols-3 gap-2.5">
          {/* Running Tasks Gauge */}
          <div
            onClick={() => onNavigateToTab('tasks')}
            className="p-3 rounded-2xl bg-slate-800/60 border border-slate-750/80 hover:border-slate-600 transition cursor-pointer flex flex-col items-center text-center group"
          >
            <CircularProgress value={(runningTasks.length / (tasks.length || 1)) * 100} size={42} strokeWidth={3.5} variant="emerald">
              <span className="text-xs font-mono font-bold text-white">{runningTasks.length}</span>
            </CircularProgress>
            <span className="text-[11px] font-semibold text-slate-200 mt-1.5 group-hover:text-emerald-400 transition font-mono">
              Active
            </span>
            <span className="text-[9px] text-slate-400 font-mono">of {tasks.length} total</span>
          </div>

          {/* Sandboxes Pods */}
          <div
            onClick={() => onNavigateToTab('harnesses')}
            className="p-3 rounded-2xl bg-slate-800/60 border border-slate-750/80 hover:border-slate-600 transition cursor-pointer flex flex-col items-center text-center group"
          >
            <CircularProgress value={(activeHarnesses.length / (harnesses.length || 1)) * 100} size={42} strokeWidth={3.5} variant="cyan">
              <span className="text-xs font-mono font-bold text-white">{activeHarnesses.length}</span>
            </CircularProgress>
            <span className="text-[11px] font-semibold text-slate-200 mt-1.5 group-hover:text-cyan-400 transition font-mono">
              Harnesses
            </span>
            <span className="text-[9px] text-slate-400 font-mono">sandboxes</span>
          </div>

          {/* Cluster CPU Load */}
          <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-750/80 flex flex-col items-center text-center">
            <CircularProgress value={totalCpuAvg} size={42} strokeWidth={3.5} variant={totalCpuAvg > 75 ? 'amber' : 'emerald'}>
              <span className="text-xs font-mono font-bold text-white">{totalCpuAvg}%</span>
            </CircularProgress>
            <span className="text-[11px] font-semibold text-slate-200 mt-1.5 font-mono">
              Load
            </span>
            <span className="text-[9px] text-slate-400 font-mono">Compute Avg</span>
          </div>
        </div>
      </div>

      {/* Critical Approval Banner if pending */}
      {pendingApprovals.length > 0 && (
        <div
          onClick={() => onNavigateToTab('approvals')}
          className="relative p-4 rounded-3xl bg-gradient-to-r from-rose-950/70 via-slate-900 to-amber-950/50 border border-rose-600/50 shadow-lg shadow-rose-950/20 cursor-pointer hover:border-rose-500 transition group overflow-hidden"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-mono text-[10px] font-bold">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
              <span>{pendingApprovals.length} BIOMETRIC GATE PENDING</span>
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
          <h4 className="font-bold text-sm text-white font-display">{pendingApprovals[0].title}</h4>
          <p className="text-xs text-slate-300 mt-1 line-clamp-1">
            {pendingApprovals[0].criticalApproval?.reason || 'Agent requires human authorization'}
          </p>
        </div>
      )}

      {/* Quick Launch Floating Strip */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-cyan-500/10 to-transparent border border-emerald-500/20 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-600 flex items-center justify-center text-slate-950 font-bold shrink-0 shadow-md shadow-emerald-500/20">
            <Sparkles className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-white font-display">Automate Work Task</h4>
            <p className="text-[11px] text-slate-400">Launch autonomous browser QA or container hotfix</p>
          </div>
        </div>
        <button
          onClick={onOpenNewTask}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-95 text-slate-950 font-bold text-xs shrink-0 active:scale-95 transition cursor-pointer shadow-md shadow-emerald-500/20 font-mono"
        >
          Launch
        </button>
      </div>

      {/* Visual Harness Filter Chips */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="font-bold text-sm text-slate-200 font-display">Active Pipelines</h3>
          <button
            onClick={() => onNavigateToTab('tasks')}
            className="text-xs text-emerald-400 hover:text-emerald-300 font-mono font-semibold"
          >
            All Tasks ({tasks.length}) →
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none mb-3">
          {harnessCategories.map(cat => (
            <button
              key={cat.type}
              onClick={() => setHarnessFilter(cat.type)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition cursor-pointer ${
                harnessFilter === cat.type
                  ? 'bg-emerald-400 text-slate-950 shadow-sm'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Fluid Visual Task Cards */}
        <div className="space-y-3">
          {displayedTasks.map(task => (
            <FluidTaskCard
              key={task.id}
              task={task}
              onClick={() => onSelectTask(task)}
            />
          ))}
        </div>
      </div>

      {/* Harness Pod Quick Matrix */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="font-bold text-sm text-slate-200 font-display">Harness Runtimes</h3>
          <button
            onClick={() => onNavigateToTab('harnesses')}
            className="text-xs text-emerald-400 hover:text-emerald-300 font-mono font-semibold"
          >
            Manage Fleet →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {harnesses.slice(0, 4).map(h => (
            <div
              key={h.id}
              onClick={() => onNavigateToTab('harnesses')}
              className="p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <HarnessVisualBadge type={h.type} showLabel />
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              </div>
              <p className="font-bold text-xs text-white truncate font-display">{h.name.split('(')[0]}</p>
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span>CPU {h.cpuUsage}%</span>
                <span className="text-slate-300">{h.activeContainers} pods</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Enterprise Account & Zero-Trust Security Tile */}
      <div
        onClick={() => onNavigateToTab('account')}
        className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition cursor-pointer flex items-center justify-between group select-none"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center font-mono font-bold text-xs">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-xs text-white group-hover:text-emerald-400 transition-colors font-display">
              Enterprise Cluster & Biometrics
            </h4>
            <p className="text-[11px] text-slate-400 font-mono">
              Hardware FIDO2 Auth • Zero-Trust Runtime
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-slate-400 group-hover:text-white transition font-mono text-xs">
          <span>Settings</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
};

function clusterConfigSummary(harnesses: AgentHarness[]) {
  const totalContainers = harnesses.reduce((acc, h) => acc + h.activeContainers, 0);
  return `${totalContainers} Pods Healthy`;
}
