/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { NavigationTab } from './components/OneHandedControls';
import {
  AgentHarness,
  DevicePlatform,
  HarnessClusterConfig,
  OrchestrationTask,
  PendingAction,
  PushNotificationItem,
  SecurityConfig,
  ThemeMode,
  UserAccount,
} from './types';
import { StorageService } from './services/storage';
import { HarnessApiService } from './services/harnessApi';
import { NotificationService } from './services/notifications';
import { BiometricService } from './services/biometrics';
import { useOnlineStatus } from './hooks/useOnlineStatus';

// Components
import { DeviceFrame } from './components/DeviceFrame';
import { OneHandedControls } from './components/OneHandedControls';
import { SyncStatusBanner } from './components/SyncStatusBanner';
import { BiometricModal } from './components/BiometricModal';
import { NewTaskSheet } from './components/NewTaskSheet';
import { TaskDetailSheet } from './components/TaskDetailSheet';
import { ApprovalSheet } from './components/ApprovalSheet';
import { NotificationDrawer } from './components/NotificationDrawer';
import { LatchLogo } from './components/LatchLogo';

// Views
import { DashboardView } from './components/views/DashboardView';
import { TasksView } from './components/views/TasksView';
import { HarnessView } from './components/views/HarnessView';
import { ApprovalsView } from './components/views/ApprovalsView';
import { AccountSettingsView } from './components/views/AccountSettingsView';
import { SignInView } from './components/views/SignInView';

// Header icons
import { Bell, ShieldCheck } from 'lucide-react';

export default function App() {
  const isOnline = useOnlineStatus();

  // App-level state
  const [tasks, setTasks] = useState<OrchestrationTask[]>(() => StorageService.getTasks());
  const [harnesses, setHarnesses] = useState<AgentHarness[]>(() => StorageService.getHarnesses());
  const [notifications, setNotifications] = useState<PushNotificationItem[]>(() =>
    StorageService.getNotifications()
  );
  const [pendingActions, setPendingActions] = useState<PendingAction[]>(() =>
    StorageService.getPendingActions()
  );
  const [securityConfig, setSecurityConfig] = useState<SecurityConfig>(() =>
    StorageService.getSecurityConfig()
  );
  const [clusterConfig, setClusterConfig] = useState<HarnessClusterConfig>(() =>
    StorageService.getClusterConfig()
  );
  const [userAccount, setUserAccount] = useState<UserAccount>(() =>
    StorageService.getUserAccount()
  );

  // Platform & UI modes
  const [platform, setPlatform] = useState<DevicePlatform>('android');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [isReachabilityActive, setIsReachabilityActive] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Modals & Sheets
  const [selectedTask, setSelectedTask] = useState<OrchestrationTask | null>(null);
  const [isNewTaskOpen, setIsNewTaskOpen] = useState<boolean>(false);
  const [approvalTask, setApprovalTask] = useState<OrchestrationTask | null>(null);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState<boolean>(false);

  // Biometric Lock modal
  const [isBiometricLocked, setIsBiometricLocked] = useState<boolean>(() =>
    BiometricService.isLocked()
  );
  const [biometricReason, setBiometricReason] = useState<string>('Unlock Latch Orchestrator');
  const [biometricSuccessAction, setBiometricSuccessAction] = useState<(() => void) | null>(null);

  // Auto-sync pending actions on reconnect
  useEffect(() => {
    if (isOnline && pendingActions.length > 0) {
      handleSyncNow();
    }
  }, [isOnline]);

  // Realtime cluster subscription: probe the control plane and stream task /
  // notification / harness updates into app state. Falls back silently in
  // demo mode or when the cluster is unreachable.
  useEffect(() => {
    const dispose = HarnessApiService.connectRealtime({
      onTasks: updated => {
        setTasks(updated);
        setPendingActions(StorageService.getPendingActions());
      },
      onNotifications: items => setNotifications(items),
      onHarnesses: items => setHarnesses(items),
      onStatus: status =>
        setClusterConfig(prev => {
          if (prev.status === status) return prev;
          const next = { ...prev, status };
          StorageService.saveClusterConfig(next);
          return next;
        }),
    });
    return dispose;
  }, [clusterConfig.endpoint, clusterConfig.isDemoMode]);

  // Periodic heartbeat update
  useEffect(() => {
    const interval = setInterval(() => {
      setTasks(prevTasks => {
        let changed = false;
        const updated = prevTasks.map(task => {
          if (task.status === 'running' && task.progress < 95) {
            changed = true;
            return {
              ...task,
              progress: Math.min(95, task.progress + Math.floor(Math.random() * 4) + 1),
              updatedAt: new Date().toISOString(),
            };
          }
          return task;
        });
        if (changed) {
          StorageService.saveTasks(updated);
          return updated;
        }
        return prevTasks;
      });
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  // Sync handler
  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      await HarnessApiService.syncPendingActions();
      setPendingActions(StorageService.getPendingActions());
      setTasks(StorageService.getTasks());
    } finally {
      setIsSyncing(false);
    }
  };

  // Launch Task handler
  const handleLaunchTask = async (params: {
    title: string;
    prompt: string;
    objective: string;
    priority: OrchestrationTask['priority'];
    harnessType: OrchestrationTask['harnessType'];
  }) => {
    const newTask = await HarnessApiService.launchTask({
      ...params,
      isOnline,
    });

    setTasks(StorageService.getTasks());
    setPendingActions(StorageService.getPendingActions());
    setNotifications(StorageService.getNotifications());
    setSelectedTask(newTask);
  };

  // Toggle pause/resume
  const handleTogglePause = (taskId: string) => {
    HarnessApiService.toggleTaskPause(taskId, isOnline);
    setTasks(StorageService.getTasks());
    setPendingActions(StorageService.getPendingActions());

    if (selectedTask?.id === taskId) {
      const current = StorageService.getTasks().find(t => t.id === taskId);
      if (current) setSelectedTask(current);
    }
  };

  // Critical step approval with biometric gate check
  const handleRequestApproval = (task: OrchestrationTask) => {
    if (securityConfig.requireOnCriticalApproval && securityConfig.biometricsEnabled) {
      setBiometricReason(`Authorize action on ${task.id}`);
      setBiometricSuccessAction(() => () => {
        setApprovalTask(task);
      });
      setIsBiometricLocked(true);
    } else {
      setApprovalTask(task);
    }
  };

  // Approve step execution
  const handleApproveStep = async (taskId: string, stepId: string) => {
    await HarnessApiService.approveStep(taskId, stepId, isOnline);
    setTasks(StorageService.getTasks());
    setPendingActions(StorageService.getPendingActions());
    setNotifications(StorageService.getNotifications());

    if (selectedTask?.id === taskId) {
      const current = StorageService.getTasks().find(t => t.id === taskId);
      if (current) setSelectedTask(current);
    }
  };

  // Reject step
  const handleRejectStep = async (taskId: string, stepId: string) => {
    await HarnessApiService.rejectStep(taskId, stepId, isOnline);
    setTasks(StorageService.getTasks());
    setPendingActions(StorageService.getPendingActions());
    setNotifications(StorageService.getNotifications());

    if (selectedTask?.id === taskId) {
      const current = StorageService.getTasks().find(t => t.id === taskId);
      if (current) setSelectedTask(current);
    }
  };

  // Restart harness
  const handleRestartHarness = (harnessId: string) => {
    setHarnesses(prev =>
      prev.map(h => {
        if (h.id === harnessId) {
          return {
            ...h,
            status: 'restarting',
            cpuUsage: 10,
            memoryUsage: 25,
          };
        }
        return h;
      })
    );

    setTimeout(() => {
      setHarnesses(prev =>
        prev.map(h => {
          if (h.id === harnessId) {
            return {
              ...h,
              status: 'active',
              cpuUsage: Math.floor(25 + Math.random() * 30),
              memoryUsage: Math.floor(40 + Math.random() * 20),
            };
          }
          return h;
        })
      );
      NotificationService.sendPush(
        'Harness Pod Re-initialized',
        `Sandbox ${harnessId} restarted cleanly with fresh microVM containers.`,
        'info'
      );
      setNotifications(StorageService.getNotifications());
    }, 1500);
  };

  const pendingApprovalsCount = tasks.filter(
    t => t.status === 'waiting_approval' && t.criticalApproval
  ).length;

  const unreadNotifsCount = notifications.filter(n => !n.isRead).length;

  // Operator sign-in is NEVER shown at boot — the product opens straight in
  // (local cluster). This renders only when the user explicitly chooses
  // "Sign in as operator" from Account; sign-out returns to local mode.
  if (clusterConfig.authMode === 'signin') {
    return <SignInView onSignedIn={cfg => setClusterConfig(cfg)} />;
  }

  return (
    <DeviceFrame
      platform={platform}
      onPlatformChange={setPlatform}
      theme={theme}
      onThemeToggle={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
      isReachabilityActive={isReachabilityActive}
      onReachabilityToggle={() => setIsReachabilityActive(prev => !prev)}
    >
      <div className="flex-1 flex flex-col h-full bg-slate-950 text-slate-100 overflow-hidden relative">
        {/* Sleek, Non-Clustered Brand App Bar */}
        <header className="px-4 py-2 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between shrink-0 z-20">
          {/* Logo & Brand Wordmark - click to return to Dashboard */}
          <button
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 hover:opacity-90 transition cursor-pointer select-none"
            title="Return to Live Telemetry"
          >
            <LatchLogo size={24} />
            <div className="flex items-center">
              <span className="font-mono font-bold text-sm tracking-tight text-white">
                latch
              </span>
              <span className="text-emerald-400 font-mono font-bold text-sm">.work</span>
            </div>
            <span className="hidden xs:inline-flex items-center gap-1 ml-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-mono text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>v2.4</span>
            </span>
          </button>

          {/* Quick Header Actions: Notifications + Direct User Avatar to Account */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsNotifDrawerOpen(true)}
              aria-label={unreadNotifsCount > 0 ? `Notifications, ${unreadNotifsCount} unread` : 'Notifications'}
              className="relative p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
              title="Push Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadNotifsCount > 0 && (
                <span aria-hidden="true" className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 text-[8px] font-bold text-white flex items-center justify-center animate-pulse">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {/* Direct Avatar Header Button -> Toggles User Account & Settings */}
            <button
              onClick={() => setActiveTab(activeTab === 'account' ? 'dashboard' : 'account')}
              className={`flex items-center gap-1.5 p-1 pr-2 rounded-full border transition cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 ring-2 ring-emerald-500/20 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300'
              }`}
              title={activeTab === 'account' ? 'Close Account Settings' : 'Open User Account & Settings'}
            >
              <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-[10px]">
                {userAccount.name.split(' ').map(n => n[0]).join('')}
              </div>
              <span className="text-[11px] font-mono font-medium hidden xs:inline">
                {activeTab === 'account' ? 'Settings ✕' : 'Account'}
              </span>
            </button>
          </div>
        </header>

        {/* Real-time Sync & Connectivity Banner */}
        <SyncStatusBanner
          isOnline={isOnline}
          pendingActions={pendingActions}
          clusterConfig={clusterConfig}
          onSyncNow={handleSyncNow}
          isSyncing={isSyncing}
        />

        {/* View Switcher based on One-Handed Tab */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {activeTab === 'dashboard' && (
            <DashboardView
              tasks={tasks}
              harnesses={harnesses}
              onSelectTask={task => setSelectedTask(task)}
              onOpenNewTask={() => setIsNewTaskOpen(true)}
              onNavigateToTab={tab => setActiveTab(tab)}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              tasks={tasks}
              onSelectTask={task => setSelectedTask(task)}
              onTogglePause={handleTogglePause}
              onOpenNewTask={() => setIsNewTaskOpen(true)}
            />
          )}

          {activeTab === 'harnesses' && (
            <HarnessView
              harnesses={harnesses}
              onRestartHarness={handleRestartHarness}
            />
          )}

          {activeTab === 'approvals' && (
            <ApprovalsView
              tasks={tasks}
              onOpenApproval={task => handleRequestApproval(task)}
            />
          )}

          {activeTab === 'account' && (
            <AccountSettingsView
              userAccount={userAccount}
              onUpdateAccount={partial => {
                const updated = { ...userAccount, ...partial };
                StorageService.saveUserAccount(updated);
                setUserAccount(updated);
              }}
              securityConfig={securityConfig}
              onUpdateSecurity={cfg => {
                const updated = BiometricService.updateConfig(cfg);
                setSecurityConfig(updated);
              }}
              clusterConfig={clusterConfig}
              onUpdateCluster={cfg => {
                const updated = { ...clusterConfig, ...cfg };
                StorageService.saveClusterConfig(updated);
                setClusterConfig(updated);
              }}
              theme={theme}
              onThemeToggle={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
              onTriggerBiometricTest={() => {
                setBiometricReason('Verify hardware biometric sensor');
                setBiometricSuccessAction(null);
                setIsBiometricLocked(true);
              }}
              onClose={() => setActiveTab('dashboard')}
            />
          )}
        </div>

        {/* Ergonomic One-Handed Bottom Navigation Controls */}
        <OneHandedControls
          activeTab={activeTab}
          onTabChange={setActiveTab}
          pendingApprovalsCount={pendingApprovalsCount}
          onOpenNewTask={() => setIsNewTaskOpen(true)}
        />

        {/* Modals & Bottom Sheets */}
        <NewTaskSheet
          isOpen={isNewTaskOpen}
          onClose={() => setIsNewTaskOpen(false)}
          onSubmit={handleLaunchTask}
          isOnline={isOnline}
        />

        <TaskDetailSheet
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onTogglePause={handleTogglePause}
          onRequestApproval={handleRequestApproval}
          isOnline={isOnline}
        />

        <ApprovalSheet
          task={approvalTask}
          isOpen={!!approvalTask}
          onClose={() => setApprovalTask(null)}
          onApprove={handleApproveStep}
          onReject={handleRejectStep}
        />

        <NotificationDrawer
          isOpen={isNotifDrawerOpen}
          onClose={() => setIsNotifDrawerOpen(false)}
          notifications={notifications}
          onSelectTask={taskId => {
            const t = tasks.find(item => item.id === taskId);
            if (t) setSelectedTask(t);
          }}
          onRefreshNotifications={() => setNotifications(StorageService.getNotifications())}
        />

        {/* Enterprise Biometric Lock Modal */}
        <BiometricModal
          isOpen={isBiometricLocked}
          reason={biometricReason}
          securityConfig={securityConfig}
          onSuccess={() => {
            setIsBiometricLocked(false);
            if (biometricSuccessAction) {
              biometricSuccessAction();
              setBiometricSuccessAction(null);
            }
          }}
          onCancel={() => {
            setIsBiometricLocked(false);
            setBiometricSuccessAction(null);
          }}
          isDismissable={!securityConfig.requireOnAppOpen}
        />
      </div>
    </DeviceFrame>
  );
}
