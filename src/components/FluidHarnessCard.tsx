import React from 'react';
import { AgentHarness } from '../types';
import { Globe, Terminal, Cpu, Network, Shield, RefreshCw } from 'lucide-react';
import { Sparkline } from './CircularProgress';

interface FluidHarnessCardProps {
  harness: AgentHarness;
  onRestart?: () => void;
  isRestarting?: boolean;
}

export const FluidHarnessCard: React.FC<FluidHarnessCardProps> = ({
  harness,
  onRestart,
  isRestarting = false,
}) => {
  const getIcon = () => {
    switch (harness.type) {
      case 'browser':
        return <Globe className="w-5 h-5 text-cyan-400" />;
      case 'container':
        return <Terminal className="w-5 h-5 text-emerald-400" />;
      case 'code':
        return <Cpu className="w-5 h-5 text-purple-400" />;
      case 'swarm':
        return <Network className="w-5 h-5 text-amber-400" />;
      case 'api':
        return <Shield className="w-5 h-5 text-blue-400" />;
    }
  };

  const isBusy = harness.status === 'busy';

  return (
    <div className="relative p-4 rounded-3xl bg-slate-900 border border-slate-800/90 hover:border-slate-700 transition-all space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-800/90 border border-slate-700/80 flex items-center justify-center shrink-0 shadow-inner">
            {getIcon()}
          </div>
          <div>
            <h4 className="font-bold text-xs text-white leading-tight">{harness.name}</h4>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] font-mono text-slate-400">{harness.region.split(' ')[0]}</span>
              <span className="text-slate-600">•</span>
              <span className="text-[10px] font-mono text-slate-500">{harness.version}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono capitalize ${
              isRestarting
                ? 'bg-amber-500/15 text-amber-300'
                : isBusy
                ? 'bg-rose-500/15 text-rose-300'
                : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {isRestarting ? 'rebooting' : harness.status}
          </span>

          {onRestart && (
            <button
              onClick={onRestart}
              disabled={isRestarting}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              title="Restart sandbox pod"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRestarting ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Visual Live Gauges with Sparkline */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        {/* CPU Gauge */}
        <div className="p-2.5 rounded-2xl bg-slate-800/50 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 font-medium block">CPU Load</span>
            <span className="text-base font-bold font-mono text-white">{harness.cpuUsage}%</span>
          </div>
          <Sparkline
            data={[
              Math.max(10, harness.cpuUsage - 25),
              Math.max(15, harness.cpuUsage - 10),
              harness.cpuUsage,
              Math.min(95, harness.cpuUsage + 12),
              harness.cpuUsage,
            ]}
            color={harness.cpuUsage > 80 ? '#f43f5e' : '#10b981'}
            width={55}
            height={22}
          />
        </div>

        {/* RAM Gauge */}
        <div className="p-2.5 rounded-2xl bg-slate-800/50 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 font-medium block">Memory</span>
            <span className="text-base font-bold font-mono text-white">{harness.memoryUsage}%</span>
          </div>
          <Sparkline
            data={[
              Math.max(20, harness.memoryUsage - 15),
              harness.memoryUsage - 5,
              harness.memoryUsage + 5,
              harness.memoryUsage,
            ]}
            color="#06b6d4"
            width={55}
            height={22}
          />
        </div>
      </div>

      {/* Capabilities Badges */}
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {harness.capabilities.slice(0, 3).map((cap, idx) => (
          <span
            key={idx}
            className="px-2 py-0.5 rounded-lg bg-slate-800/70 border border-slate-750 text-[10px] text-slate-300 font-mono"
          >
            {cap}
          </span>
        ))}
        {harness.capabilities.length > 3 && (
          <span className="px-1.5 py-0.5 text-[10px] font-mono text-slate-500">
            +{harness.capabilities.length - 3} more
          </span>
        )}
      </div>
    </div>
  );
};
