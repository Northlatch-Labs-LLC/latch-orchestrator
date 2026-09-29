import React from 'react';
import { Smartphone, Apple, Maximize2, Wifi, Battery, Sparkles } from 'lucide-react';
import { DevicePlatform, ThemeMode } from '../types';

interface DeviceFrameProps {
  platform: DevicePlatform;
  onPlatformChange: (p: DevicePlatform) => void;
  theme: ThemeMode;
  onThemeToggle: () => void;
  isReachabilityActive: boolean;
  onReachabilityToggle: () => void;
  children: React.ReactNode;
}

export const DeviceFrame: React.FC<DeviceFrameProps> = ({
  platform,
  onPlatformChange,
  theme,
  isReachabilityActive,
  onReachabilityToggle,
  children,
}) => {
  const isDark = theme === 'dark';

  // Production ships fullscreen: no simulator chrome, no platform toggles —
  // the app IS the surface. The framed simulator exists for local dev only.
  if (import.meta.env.PROD) {
    return (
      <div className={`min-h-screen w-full flex flex-col transition-colors duration-300 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}>
        {children}
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center justify-start transition-colors duration-300 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Top Device Simulator Bar - minimal & uncluttered */}
      <header className="w-full max-w-5xl px-4 py-2 flex items-center justify-between gap-3 text-xs border-b border-slate-800/40 z-30">
        <div className="flex items-center gap-2">
          {/* Brand pixel emblem icon */}
          <div className="w-5 h-5 rounded-md bg-[#0C1017] border border-slate-800 flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <rect x="5" y="5" width="2" height="2" fill="#34D399" />
              <rect x="8" y="8" width="2" height="2" fill="#34D399" />
              <rect x="11" y="11" width="2" height="2" fill="#34D399" />
              <rect x="8" y="14" width="2" height="2" fill="#34D399" />
              <rect x="5" y="17" width="2" height="2" fill="#34D399" />
              <rect x="17" y="5" width="2" height="2" fill="#34D399" />
              <rect x="14" y="8" width="2" height="2" fill="#34D399" />
              <rect x="14" y="14" width="2" height="2" fill="#34D399" />
              <rect x="17" y="17" width="2" height="2" fill="#34D399" />
            </svg>
          </div>
          <span className="font-mono font-bold text-xs tracking-tight text-white">
            xlaunch<span className="text-emerald-400">.work</span>
          </span>
        </div>

        {/* Device Switcher */}
        <div className="flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => onPlatformChange('android')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs transition cursor-pointer ${
              platform === 'android'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android</span>
          </button>

          <button
            onClick={() => onPlatformChange('ios')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs transition cursor-pointer ${
              platform === 'ios'
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Apple className="w-3.5 h-3.5" />
            <span>iOS</span>
          </button>

          <button
            onClick={() => onPlatformChange('fullscreen')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs transition cursor-pointer ${
              platform === 'fullscreen'
                ? 'bg-slate-700 text-white font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </button>
        </div>

        {/* Reachability trigger */}
        <button
          onClick={onReachabilityToggle}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono transition cursor-pointer ${
            isReachabilityActive
              ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
              : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
          }`}
          title="Reachability mode for one-thumb reach"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden md:inline">Reach</span>
        </button>
      </header>

      {/* Main Content Area */}
      <main className="w-full flex-1 flex items-center justify-center p-0 sm:p-4 overflow-hidden">
        {platform === 'fullscreen' ? (
          <div className="w-full h-full max-w-md mx-auto min-h-[92vh] flex flex-col relative overflow-hidden bg-slate-950 shadow-2xl">
            {children}
          </div>
        ) : (
          <div
            className={`relative w-full max-w-[400px] h-[844px] rounded-[52px] p-3 shadow-2xl transition-all duration-300 ${
              platform === 'android'
                ? 'bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border-[6px] border-slate-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)]'
                : 'bg-gradient-to-b from-slate-800 via-slate-850 to-slate-900 border-[7px] border-slate-700/70 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)]'
            }`}
          >
            <div className="relative w-full h-full rounded-[44px] overflow-hidden bg-slate-950 flex flex-col border border-slate-800/80">
              {/* Native Mobile Status Bar */}
              <div className="h-10 px-6 pt-1 flex items-center justify-between text-[12px] font-semibold text-slate-200 z-40 bg-slate-950/90 backdrop-blur-md shrink-0 select-none">
                <div className="flex items-center gap-1.5 font-mono">
                  <span>9:41</span>
                  {platform === 'android' && (
                    <span className="text-[10px] text-emerald-400 font-bold">5G</span>
                  )}
                </div>

                {/* Notch / Dynamic Island */}
                {platform === 'ios' ? (
                  <div className="flex items-center justify-between px-3 py-0.5 rounded-full bg-black border border-slate-800 min-w-[100px] h-6">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-[9px] font-mono text-emerald-300">xLaunch</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  </div>
                ) : (
                  <div className="w-3 h-3 rounded-full bg-black border border-slate-800" />
                )}

                <div className="flex items-center gap-1.5 text-slate-300">
                  <Wifi className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono">100%</span>
                  <Battery className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>

              {/* Dynamic Reachability Screen */}
              <div
                className={`flex-1 flex flex-col overflow-hidden reachability-shift relative ${
                  isReachabilityActive ? 'translate-y-[32%]' : ''
                }`}
              >
                {isReachabilityActive && (
                  <div
                    onClick={onReachabilityToggle}
                    className="absolute -top-10 left-0 right-0 h-10 bg-gradient-to-b from-amber-500/20 to-transparent flex items-center justify-center text-[11px] font-medium text-amber-300 cursor-pointer z-40"
                  >
                    Tap top area to exit Reachability Mode
                  </div>
                )}
                {children}
              </div>

              {/* Native Bottom System Bar / Home Indicator */}
              <div
                onClick={onReachabilityToggle}
                className="h-5 flex items-center justify-center bg-slate-950 shrink-0 cursor-pointer group select-none relative z-40"
              >
                <div className="w-28 h-1 rounded-full bg-slate-700 group-hover:bg-emerald-400 transition-colors" />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
