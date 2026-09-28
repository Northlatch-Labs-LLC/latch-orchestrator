export type Priority = 'p0' | 'p1' | 'p2';
export type TaskStatus = 'running' | 'queued' | 'completed' | 'failed' | 'waiting_approval' | 'paused';
export type HarnessType = 'browser' | 'container' | 'code' | 'api' | 'swarm';
export type DevicePlatform = 'android' | 'ios' | 'fullscreen';
export type ThemeMode = 'dark' | 'light';

export interface UserAccount {
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
  plan: 'Enterprise Dedicated' | 'Pro Orchestrator' | 'Harness Free';
  organization: string;
  apiTokensCount: number;
  twoFactorEnabled: boolean;
  activeSessions: number;
}

export interface AgentHarness {
  id: string;
  name: string;
  type: HarnessType;
  version: string;
  status: 'active' | 'idle' | 'busy' | 'restarting';
  currentTask?: string;
  cpuUsage: number;
  memoryUsage: number;
  activeContainers: number;
  region: string;
  capabilities: string[];
}

export interface TaskStep {
  id: string;
  title: string;
  status: 'completed' | 'in_progress' | 'pending' | 'failed' | 'requires_approval';
  startedAt?: string;
  duration?: string;
  harnessType: HarnessType;
  details?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'tool' | 'agent' | 'human';
  source: string;
  message: string;
  payload?: Record<string, unknown>;
}

export interface OrchestrationTask {
  id: string;
  title: string;
  prompt: string;
  objective: string;
  priority: Priority;
  status: TaskStatus;
  harnessType: HarnessType;
  assignedAgent: string;
  createdAt: string;
  updatedAt: string;
  progress: number;
  steps: TaskStep[];
  logs: LogEntry[];
  artifacts?: {
    type: 'pr' | 'preview_url' | 'screenshot' | 'diff' | 'report';
    title: string;
    url?: string;
    content?: string;
  }[];
  criticalApproval?: {
    id: string;
    action: string;
    impact: 'critical' | 'high' | 'medium';
    command?: string;
    diffSnippet?: string;
    reason: string;
    requestedAt: string;
  };
  isSynced: boolean;
  isOfflineCreated?: boolean;
}

export interface PendingAction {
  id: string;
  timestamp: string;
  type: 'create_task' | 'approve_step' | 'reject_step' | 'pause_task' | 'resume_task' | 'cancel_task';
  payload: Record<string, unknown>;
  retryCount: number;
}

export interface PushNotificationItem {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  taskId?: string;
  isRead: boolean;
  requiresBiometric?: boolean;
}

export interface SecurityConfig {
  biometricsEnabled: boolean;
  biometricType: 'face' | 'fingerprint' | 'passkey';
  requireOnAppOpen: boolean;
  requireOnCriticalApproval: boolean;
  autoLockMinutes: number;
  lastUnlockedAt: number;
  pinFallback: string;
  fipsCompliant: boolean;
  hardwareEnclave: boolean;
}

export interface HarnessClusterConfig {
  endpoint: string;
  isDemoMode: boolean;
  apiKey: string;
  /** Auth surface state: signin (locked), demo (local simulation), operator (live cluster). */
  authMode?: 'signin' | 'demo' | 'operator';
  clusterRegion: string;
  status: 'connected' | 'offline' | 'reconnecting';
  lastPingMs: number;
  activeNodes: number;
}
