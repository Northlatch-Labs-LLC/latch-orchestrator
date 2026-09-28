import React, { useState } from 'react';
import { Wifi, WifiOff, RefreshCw, CheckCircle2, ChevronDown, ChevronUp, Server } from 'lucide-react';
import { HarnessClusterConfig, PendingAction } from '../types';

interface SyncStatusBannerProps {
  isOnline: boolean;
  pendingActions: PendingAction[];
  clusterConfig: HarnessClusterConfig;
  onSyncNow: () => void;
  isSyncing: boolean;
}

export const SyncStatusBanner: React.FC<SyncStatusBannerProps> = ({
  isOnline,
  pendingActions,
  clusterConfig,
  onSyncNow,
  isSyncing,
}) => {
  const [showQueueDetails, setShowQueueDetails] = useState(false);

  return (
    <div className="w-full shrink-0 z-20">
      {/* Primary Status Strip */}
      <div
        className={`px-3 py-1.5 flex items-center justify-between text-xs transition-colors border-b ${
          !isOnline
            ? 'bg-amber-950/80 border-amber-800 text-amber-200'
            : pendingActions.length > 0
            ? 'bg-cyan-950/70 border-cyan-800 text-cyan-200'
            : 'bg-slate-900/60 border-slate-800/60 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {!isOnline ? (
            <span className="flex items-center gap-1.5 text-amber-400 font-medium">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Offline Mode (Local Cache Active)</span>
            </span>
          ) : (
            <div className="flex items-center gap-2 text-slate-300 truncate">
              <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{clusterConfig.isDemoMode ? 'Demo Cluster' : 'Live xLaunch'}</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono hidden xs:inline">
                {clusterConfig.lastPingMs}ms
              </span>
            </div>
          )}
        </div>

        {/* Sync Action / Pending Badge */}
        <div className="flex items-center gap-1.5 shrink-0">
          {pendingActions.length > 0 && (
            <button
              onClick={() => setShowQueueDetails(!showQueueDetails)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[10px] hover:bg-amber-500/30 transition cursor-pointer"
            >
              <span>{pendingActions.length} queued</span>
              {showQueueDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}

          {isOnline && (
            <button
              onClick={onSyncNow}
              disabled={isSyncing}
              className={`p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer ${
                isSyncing ? 'animate-spin text-emerald-400' : ''
              }`}
              title="Force Sync with xLaunch Cluster"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Offline Queue Drawer */}
      {showQueueDetails && pendingActions.length > 0 && (
        <div className="bg-slate-900 border-b border-slate-800 p-3 text-xs animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-slate-200">Pending Local Actions (Offline-First)</span>
            <span className="text-[10px] text-slate-400 font-mono">Will auto-replay on reconnect</span>
          </div>

          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
            {pendingActions.map(action => (
              <div
                key={action.id}
                className="flex items-center justify-between p-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 font-mono text-[11px]"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="text-amber-400">⚡</span>
                  <span className="text-slate-300 capitalize truncate">
                    {action.type.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {new Date(action.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>

          {isOnline && (
            <button
              onClick={onSyncNow}
              disabled={isSyncing}
              className="mt-2 w-full py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-medium text-xs flex items-center justify-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sync Queued Actions Now</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
