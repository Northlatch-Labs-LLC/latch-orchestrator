import React from 'react';
import { LayoutDashboard, CheckSquare, Cpu, ShieldAlert, Rocket, Sparkles, User, ArrowLeft } from 'lucide-react';

export type NavigationTab = 'dashboard' | 'tasks' | 'harnesses' | 'approvals' | 'account';

interface OneHandedControlsProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  pendingApprovalsCount: number;
  onOpenNewTask: () => void;
}

export const OneHandedControls: React.FC<OneHandedControlsProps> = ({
  activeTab,
  onTabChange,
  pendingApprovalsCount,
  onOpenNewTask,
}) => {
  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(12);
      } catch {
        // Safe fallback
      }
    }
  };

  const handleTabSelect = (tab: NavigationTab) => {
    triggerHaptic();
    onTabChange(tab);
  };

  const navLeft: { tab: NavigationTab; label: string; icon: React.ReactNode }[] = [
    {
      tab: 'dashboard',
      label: 'Home',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      tab: 'tasks',
      label: 'Tasks',
      icon: <CheckSquare className="w-5 h-5" />,
    },
  ];

  const navRight: { tab: NavigationTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      tab: 'harnesses',
      label: 'Fleet',
      icon: <Cpu className="w-5 h-5" />,
    },
    {
      tab: 'approvals',
      label: 'Gates',
      icon: <ShieldAlert className="w-5 h-5" />,
      badge: pendingApprovalsCount,
    },
  ];

  const renderNavItem = (item: { tab: NavigationTab; label: string; icon: React.ReactNode; badge?: number }) => {
    const isActive = activeTab === item.tab;
    return (
      <button
        key={item.tab}
        onClick={() => handleTabSelect(item.tab)}
        aria-current={isActive ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center py-1.5 px-2 rounded-2xl transition-all cursor-pointer select-none group min-h-[50px] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
          isActive
            ? 'text-emerald-400 font-bold'
            : 'text-slate-400 hover:text-slate-200 active:scale-95'
        }`}
      >
        {/* Active Pill Glow */}
        {isActive && (
          <div className="absolute inset-x-1 inset-y-1 bg-emerald-500/10 rounded-xl border border-emerald-500/25 shadow-[0_0_12px_rgba(16,185,129,0.15)] animate-in fade-in duration-150" />
        )}

        <div className="relative z-10 flex items-center justify-center">
          {item.icon}

          {/* Badge for Pending Approvals / Gates */}
          {item.badge !== undefined && item.badge > 0 && (
            <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-[9px] font-bold text-white flex items-center justify-center shadow-[0_0_8px_rgba(244,63,94,0.7)] animate-pulse">
              {item.badge}
            </span>
          )}
        </div>

        <span className="text-[10px] tracking-tight mt-1 font-mono font-medium z-10 truncate">
          {item.label}
        </span>
      </button>
    );
  };

  return (
    <div className="relative w-full shrink-0 select-none z-30 pointer-events-auto">
      {/* Account Active Banner indicator when on settings */}
      {activeTab === 'account' && (
        <div className="px-4 py-1.5 bg-slate-900/90 border-t border-slate-800/80 backdrop-blur-md flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-300 font-mono text-[11px]">Account & Cluster Settings</span>
          </div>
          <button
            onClick={() => handleTabSelect('dashboard')}
            className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return Home</span>
          </button>
        </div>
      )}

      {/* Floating Center Action Button - Exactly Centered at 50% with Dedicated Pedestal Clearance */}
      <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex flex-col items-center">
        <button
          onClick={() => {
            triggerHaptic();
            onOpenNewTask();
          }}
          className="relative flex items-center justify-center w-13 h-13 rounded-full bg-gradient-to-tr from-emerald-500 via-teal-400 to-cyan-400 text-slate-950 shadow-[0_10px_25px_-5px_rgba(16,185,129,0.5),0_0_15px_rgba(20,184,166,0.3)] hover:scale-105 active:scale-90 transition-all cursor-pointer group border-4 border-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          title="Launch New Work Task"
        >
          {/* Ambient Breathing Ring */}
          <span className="absolute -inset-1.5 rounded-full bg-emerald-400/25 blur-sm animate-pulse group-hover:bg-emerald-400/45 transition-colors pointer-events-none" />
          <Rocket className="w-5 h-5 text-slate-950 stroke-[2.5] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform duration-200" />
          <span className="sr-only">Launch Task</span>
        </button>
      </div>

      {/* Symmetrical Ergonomic Navigation Dock */}
      <nav aria-label="Primary" className="w-full bg-slate-900/95 backdrop-blur-xl border-t border-slate-800/90 px-3 py-1.5 flex items-center justify-between shadow-2xl safe-bottom">
        {/* Left Section: Home & Tasks (50% of remainder width) */}
        <div className="flex-1 grid grid-cols-2 gap-1 items-center">
          {navLeft.map(renderNavItem)}
        </div>

        {/* Center Gap for Launch Button: Fixed 64px width, Dead Center */}
        <button
          type="button"
          aria-label="Launch new task"
          onClick={() => {
            triggerHaptic();
            onOpenNewTask();
          }}
          className="w-16 shrink-0 flex flex-col items-center justify-end pb-0.5 cursor-pointer group bg-transparent border-0 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
          title="Launch New Work Task"
        >
          <span className="text-[10px] font-bold tracking-wider text-emerald-400 uppercase font-mono mt-7 group-hover:text-emerald-300 transition-colors">
            Launch
          </span>
        </button>

        {/* Right Section: Fleet & Gates (50% of remainder width) */}
        <div className="flex-1 grid grid-cols-2 gap-1 items-center">
          {navRight.map(renderNavItem)}
        </div>
      </nav>
    </div>
  );
};
