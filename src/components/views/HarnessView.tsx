import React, { useState } from 'react';
import { AgentHarness, HarnessType } from '../../types';
import { FluidHarnessCard } from '../FluidHarnessCard';
import { Zap, ShieldCheck, Activity, Search, RefreshCw, Terminal, X, Check, Server, Cpu } from 'lucide-react';
import { CircularProgress } from '../CircularProgress';

interface HarnessViewProps {
  harnesses: AgentHarness[];
  onRestartHarness: (harnessId: string) => void;
}

export const HarnessView: React.FC<HarnessViewProps> = ({
  harnesses,
  onRestartHarness,
}) => {
  const [restartingId, setRestartingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | HarnessType>('all');
  const [inspectHarness, setInspectHarness] = useState<AgentHarness | null>(null);
  const [isRebootingAll, setIsRebootingAll] = useState(false);

  const handleRestart = (id: string) => {
    setRestartingId(id);
    onRestartHarness(id);
    setTimeout(() => {
      setRestartingId(null);
    }, 1500);
  };

  const handleRebootAll = () => {
    setIsRebootingAll(true);
    harnesses.forEach(h => onRestartHarness(h.id));
    setTimeout(() => {
      setIsRebootingAll(false);
    }, 1800);
  };

  const totalPods = harnesses.reduce((acc, h) => acc + h.activeContainers, 0);
  const avgCpu = Math.round(
    harnesses.reduce((acc, h) => acc + h.cpuUsage, 0) / (harnesses.length || 1)
  );
  const avgMem = Math.round(
    harnesses.reduce((acc, h) => acc + h.memoryUsage, 0) / (harnesses.length || 1)
  );

  const filteredHarnesses = harnesses.filter(h => {
    const matchesSearch =
      h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.id.toLowerCase().includes(search.toLowerCase()) ||
      h.capabilities.some(c => c.toLowerCase().includes(search.toLowerCase()));
    const matchesType = typeFilter === 'all' ? true : h.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const filterTabs: { id: 'all' | HarnessType; label: string }[] = [
    { id: 'all', label: 'All Fleets' },
    { id: 'container', label: 'Sandbox (microVM)' },
    { id: 'browser', label: 'Browser' },
    { id: 'code', label: 'Code AST' },
    { id: 'swarm', label: 'Swarm' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-slate-100 pb-20">
      {/* View Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-white font-display">Execution Fleet</h2>
          <p className="text-xs text-slate-400 font-medium">Isolated sandboxes & agent runtime layers</p>
        </div>
        <button
          onClick={handleRebootAll}
          disabled={isRebootingAll}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300 hover:text-white hover:border-slate-700 transition cursor-pointer active:scale-95 disabled:opacity-50"
          title="Rolling restart for all fleet pods"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRebootingAll ? 'animate-spin text-emerald-400' : ''}`} />
          <span className="hidden sm:inline">Rolling</span>
          <span>Reboot</span>
        </button>
      </div>

      {/* Cluster Telemetry Bar */}
      <div className="p-3.5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-800 shadow-xl grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-2xl bg-slate-800/60 border border-slate-750 flex flex-col items-center text-center">
          <span className="text-[10px] text-slate-400 font-mono">Active MicroVMs</span>
          <span className="text-base font-bold font-mono text-emerald-400 mt-0.5">{totalPods}</span>
          <span className="text-[9px] text-slate-500 font-mono">100% Healthy</span>
        </div>
        <div className="p-2.5 rounded-2xl bg-slate-800/60 border border-slate-750 flex flex-col items-center text-center">
          <span className="text-[10px] text-slate-400 font-mono">Cluster CPU</span>
          <span className="text-base font-bold font-mono text-cyan-400 mt-0.5">{avgCpu}%</span>
          <span className="text-[9px] text-slate-500 font-mono">Avg Utilization</span>
        </div>
        <div className="p-2.5 rounded-2xl bg-slate-800/60 border border-slate-750 flex flex-col items-center text-center">
          <span className="text-[10px] text-slate-400 font-mono">Memory Pool</span>
          <span className="text-base font-bold font-mono text-purple-400 mt-0.5">{avgMem}%</span>
          <span className="text-[9px] text-slate-500 font-mono">Allocated</span>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative w-full">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search pods, runtime versions, or capabilities..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition shadow-inner font-mono"
        />
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {filterTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setTypeFilter(tab.id)}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition cursor-pointer ${
              typeFilter === tab.id
                ? 'bg-emerald-400 text-slate-950 shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Fleet Cards */}
      <div className="space-y-3">
        {filteredHarnesses.map(h => (
          <div key={h.id} onClick={() => setInspectHarness(h)} className="cursor-pointer">
            <FluidHarnessCard
              harness={h}
              onRestart={() => handleRestart(h.id)}
              isRestarting={restartingId === h.id || h.status === 'restarting'}
            />
          </div>
        ))}
      </div>

      {/* Pod Terminal Inspector Modal */}
      {inspectHarness && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200 p-2 sm:p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-5 text-slate-100 flex flex-col max-h-[85vh] overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-sm text-white font-mono">{inspectHarness.name}</span>
              </div>
              <button
                onClick={() => setInspectHarness(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-3 space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between text-slate-400">
                <span>Pod ID:</span>
                <span className="text-white">{inspectHarness.id}</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Runtime Region:</span>
                <span className="text-cyan-400">{inspectHarness.region}</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Active MicroVMs:</span>
                <span className="text-emerald-400">{inspectHarness.activeContainers} isolated instances</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Uptime SLA:</span>
                <span className="text-emerald-400">99.98% Healthy</span>
              </div>
            </div>

            <div className="flex-1 bg-black/90 rounded-2xl border border-slate-800 p-3 font-mono text-[11px] text-cyan-300 overflow-y-auto space-y-1 my-2">
              <div className="text-slate-500">[init] booting microVM container kernel...</div>
              <div className="text-emerald-400">[ready] sandbox attached to bridge net0</div>
              <div className="text-slate-400">[harness] healthcheck ping: 200 OK (latency 11ms)</div>
              <div className="text-cyan-400">[agent] AST execution engine loaded: {inspectHarness.version}</div>
              <div className="text-slate-400">[metrics] CPU: {inspectHarness.cpuUsage}% | RAM: {inspectHarness.memoryUsage}%</div>
              <div className="text-emerald-400 animate-pulse">[status] listening for autonomous work dispatches...</div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                onClick={() => {
                  handleRestart(inspectHarness.id);
                  setInspectHarness(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reboot Pod</span>
              </button>
              <button
                onClick={() => setInspectHarness(null)}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-xs font-bold transition active:scale-95"
              >
                <span>Done</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
