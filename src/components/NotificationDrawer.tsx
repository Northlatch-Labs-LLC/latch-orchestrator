import React, { useState } from 'react';
import {
  X,
  Bell,
  BellRing,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldCheck,
  Send,
  Volume2,
} from 'lucide-react';
import { PushNotificationItem } from '../types';
import { NotificationService } from '../services/notifications';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PushNotificationItem[];
  onSelectTask: (taskId: string) => void;
  onRefreshNotifications: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onSelectTask,
  onRefreshNotifications,
}) => {
  const [filter, setFilter] = useState<'all' | 'critical'>('all');
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission>(
    NotificationService.getPermissionStatus()
  );

  if (!isOpen) return null;

  const handleRequestPermission = async () => {
    const res = await NotificationService.requestPermission();
    setPermissionStatus(res);
  };

  const handleSendTestPush = async (severity: 'critical' | 'info' | 'success') => {
    if (severity === 'critical') {
      await NotificationService.sendPush(
        '🚨 CRITICAL GATE: Production Database Migration',
        'Multi-Agent Swarm has completed schema validation. Biometric sign-off required to apply migration on cluster us-east-1.',
        'critical',
        { taskId: 'TSK-9402', requiresBiometric: true }
      );
    } else if (severity === 'success') {
      await NotificationService.sendPush(
        'Workflow Succeeded (100%)',
        'PR #1084 merged. E2E browser tests verified in 42s with zero regressions.',
        'success',
        { taskId: 'TSK-9403' }
      );
    } else {
      await NotificationService.sendPush(
        'Worker Heartbeat Active',
        'Container Sandbox microVM pool healthy. 14 agent nodes operating within nominal CPU bounds.',
        'info'
      );
    }
    onRefreshNotifications();
  };

  const filteredNotifs =
    filter === 'critical'
      ? notifications.filter(n => n.severity === 'critical')
      : notifications;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-t-[36px] bg-slate-900 border-t border-slate-800 shadow-2xl p-5 text-slate-100 flex flex-col max-h-[90vh] overflow-hidden">
        <div className="w-12 h-1.5 rounded-full bg-slate-700 mx-auto mb-3 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-750 flex items-center justify-center text-cyan-400">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Status & Push Alerts</h3>
              <p className="text-xs text-slate-400">Critical mobile push notifications</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Web Push Permission Banner */}
        {permissionStatus !== 'granted' && (
          <div className="mb-3 p-3 rounded-2xl bg-cyan-950/50 border border-cyan-800/80 text-xs flex items-center justify-between gap-3 shrink-0">
            <div className="text-cyan-200">
              <p className="font-semibold text-white">Enable Real Push Alerts</p>
              <p className="text-[11px] text-cyan-300">Receive instant vibration and sound on critical status.</p>
            </div>
            <button
              onClick={handleRequestPermission}
              className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-md"
            >
              Enable
            </button>
          </div>
        )}

        {/* Test Push Triggers */}
        <div className="mb-3 p-3 rounded-2xl bg-slate-800/60 border border-slate-750 text-xs shrink-0">
          <span className="text-[11px] font-semibold text-slate-400 block mb-2 uppercase tracking-wider">
            Test Push Notification Pipeline
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => handleSendTestPush('critical')}
              className="flex-1 py-1.5 px-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold text-[11px] flex items-center justify-center gap-1 hover:bg-rose-500/25 active:scale-95 transition cursor-pointer"
            >
              <AlertTriangle className="w-3 h-3 text-rose-400" />
              <span>Critical Alert</span>
            </button>
            <button
              onClick={() => handleSendTestPush('success')}
              className="flex-1 py-1.5 px-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold text-[11px] flex items-center justify-center gap-1 hover:bg-emerald-500/25 active:scale-95 transition cursor-pointer"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>Milestone</span>
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 mb-3 shrink-0">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-xl text-xs font-medium transition cursor-pointer ${
              filter === 'all'
                ? 'bg-slate-700 text-white font-semibold'
                : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            All Alerts ({notifications.length})
          </button>
          <button
            onClick={() => setFilter('critical')}
            className={`px-3 py-1 rounded-xl text-xs font-medium transition cursor-pointer ${
              filter === 'critical'
                ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300 font-semibold'
                : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
            }`}
          >
            Critical Only
          </button>
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
          {filteredNotifs.length > 0 ? (
            filteredNotifs.map(notif => (
              <div
                key={notif.id}
                onClick={() => {
                  if (notif.taskId) {
                    onSelectTask(notif.taskId);
                    onClose();
                  }
                }}
                className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                  notif.severity === 'critical'
                    ? 'bg-rose-950/40 border-rose-800/70 hover:border-rose-600'
                    : notif.severity === 'success'
                    ? 'bg-emerald-950/30 border-emerald-800/50 hover:border-emerald-600'
                    : 'bg-slate-800/60 border-slate-750 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-white">
                    {notif.severity === 'critical' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : notif.severity === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    )}
                    <span className="truncate">{notif.title}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                    {notif.timestamp}
                  </span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed pl-5">
                  {notif.body}
                </p>
                {notif.taskId && (
                  <div className="mt-2 pl-5 flex items-center gap-1 text-[10px] text-cyan-400 font-mono">
                    <span>Target: {notif.taskId} → Tap to view</span>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="py-12 text-center text-slate-500 text-xs">
              No notifications matching filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
