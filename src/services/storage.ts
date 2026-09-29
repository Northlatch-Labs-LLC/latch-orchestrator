import {
  AgentHarness,
  HarnessClusterConfig,
  OrchestrationTask,
  PendingAction,
  PushNotificationItem,
  SecurityConfig,
  UserAccount,
} from '../types';

const STORAGE_KEYS = {
  TASKS: 'latch_tasks_v1',
  HARNESSES: 'latch_harnesses_v1',
  NOTIFICATIONS: 'latch_notifications_v1',
  PENDING_ACTIONS: 'latch_pending_actions_v1',
  SECURITY: 'latch_security_config_v1',
  CLUSTER: 'latch_cluster_config_v1',
  THEME: 'latch_theme_mode_v1',
  DEVICE: 'latch_device_mode_v1',
  USER_ACCOUNT: 'latch_user_account_v1',
};

export const DEFAULT_USER_ACCOUNT: UserAccount = {
  name: 'Alex Vance',
  email: 'operator@latch.xlaunch.work',
  role: 'Lead Infrastructure Engineer',
  plan: 'Enterprise Dedicated',
  organization: 'Apex Engineering Corp',
  apiTokensCount: 3,
  twoFactorEnabled: true,
  activeSessions: 2,
};

// Initial realistic harnesses mirroring the Latch cluster
export const INITIAL_HARNESSES: AgentHarness[] = [
  {
    id: 'harn-browser-01',
    name: 'Browser Harness (Headless Chromium)',
    type: 'browser',
    version: 'v2.14.0',
    status: 'active',
    currentTask: 'Autonomous QA & Visual Regression on PR #412',
    cpuUsage: 48,
    memoryUsage: 64,
    activeContainers: 4,
    region: 'us-east-1 (N. Virginia)',
    capabilities: ['DOM Inspector', 'Self-Healing Selectors', 'Session Video Capture', 'OAuth Flow Traversal'],
  },
  {
    id: 'harn-container-02',
    name: 'Container Sandbox (MicroVM Linux)',
    type: 'container',
    version: 'v3.2.1',
    status: 'busy',
    currentTask: 'Distributed Build & Vulnerability Patching',
    cpuUsage: 86,
    memoryUsage: 78,
    activeContainers: 8,
    region: 'us-central-1 (Iowa)',
    capabilities: ['Isolated Rootless Bash', 'Network Egress Guard', 'File Diff Generator', 'Docker in Docker'],
  },
  {
    id: 'harn-code-03',
    name: 'Code Agent Harness (AST & Claude Code)',
    type: 'code',
    version: 'v4.0.8',
    status: 'active',
    currentTask: 'Refactor Auth Middleware to WebAuthn FIDO2',
    cpuUsage: 34,
    memoryUsage: 42,
    activeContainers: 3,
    region: 'eu-west-1 (Ireland)',
    capabilities: ['Language Server Protocol', 'Symbol Graph Search', 'Git Rebase Automation', 'Lint Rule Enforcement'],
  },
  {
    id: 'harn-api-04',
    name: 'API & Webhook Bridge Harness',
    type: 'api',
    version: 'v1.9.0',
    status: 'idle',
    cpuUsage: 12,
    memoryUsage: 19,
    activeContainers: 1,
    region: 'us-east-1 (N. Virginia)',
    capabilities: ['Signature Verification', 'Dead Letter Queue Retries', 'Rate Limit Throttling', 'mTLS Proxy'],
  },
  {
    id: 'harn-swarm-05',
    name: 'Multi-Agent Swarm Orchestrator',
    type: 'swarm',
    version: 'v2.8.0',
    status: 'active',
    currentTask: 'Parallel Database Migration & Staging Verification',
    cpuUsage: 71,
    memoryUsage: 69,
    activeContainers: 6,
    region: 'us-east-1 (N. Virginia)',
    capabilities: ['Subagent Consensus', 'Task Splitting & Merging', 'Backpressure Handling', 'Shared Context Buffer'],
  },
];

// Initial realistic orchestration tasks
export const INITIAL_TASKS: OrchestrationTask[] = [
  {
    id: 'TSK-9402',
    title: 'Deploy Hotfix: Patch Race Condition in Payment Webhook',
    prompt: 'Analyze sentry incident INC-892, isolate the idempotent lock failure in webhook receiver, generate git patch and run integration tests.',
    objective: 'Patch concurrency bug without downtime and deploy to production gateway.',
    priority: 'p0',
    status: 'waiting_approval',
    harnessType: 'container',
    assignedAgent: 'Code Agent Alpha-4 (Claude Code + Sandbox)',
    createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
    progress: 75,
    isSynced: true,
    steps: [
      {
        id: 'step-1',
        title: 'Spin up isolated MicroVM container with Redis replica',
        status: 'completed',
        duration: '14s',
        harnessType: 'container',
        details: 'Allocated ephemeral pod runner-7819 on us-central-1.',
      },
      {
        id: 'step-2',
        title: 'Reproduce race condition with 50 concurrent simulated webhooks',
        status: 'completed',
        duration: '42s',
        harnessType: 'container',
        details: 'Confirmed 2 duplicate charges simulated. Bug reproduced.',
      },
      {
        id: 'step-3',
        title: 'Generate distributed lock using Redlock algorithm',
        status: 'completed',
        duration: '28s',
        harnessType: 'code',
        details: 'Code diff created in src/webhooks/paymentHandler.ts (+18, -4 lines).',
      },
      {
        id: 'step-4',
        title: 'Critical Human-in-the-Loop Sign-off: Production Branch Merge',
        status: 'requires_approval',
        harnessType: 'container',
        details: 'Biometric authorization required to merge commit 9c8b7f1 to main and trigger zero-downtime rolling update.',
      },
      {
        id: 'step-5',
        title: 'Execute canary deploy & verify 0 HTTP 500s',
        status: 'pending',
        harnessType: 'container',
      },
    ],
    logs: [
      {
        id: 'log-1',
        timestamp: '14:22:10',
        level: 'info',
        source: 'orchestrator',
        message: 'Task initiated from webhook trigger [Sentry INC-892]',
      },
      {
        id: 'log-2',
        timestamp: '14:22:15',
        level: 'tool',
        source: 'container_harness',
        message: '$ git clone https://github.com/org/payments-engine.git --depth=1',
      },
      {
        id: 'log-3',
        timestamp: '14:23:01',
        level: 'agent',
        source: 'code_agent',
        message: 'Identified non-atomic Redis key check-and-set in src/webhooks/paymentHandler.ts:74',
      },
      {
        id: 'log-4',
        timestamp: '14:24:12',
        level: 'tool',
        source: 'container_harness',
        message: '$ npm test -- --runInBand tests/paymentConcurrency.test.ts [PASSED: 12/12]',
      },
      {
        id: 'log-5',
        timestamp: '14:25:00',
        level: 'warn',
        source: 'security_gate',
        message: 'CRITICAL GATE: High-privilege commit merge to production requires human biometric authorization.',
      },
    ],
    criticalApproval: {
      id: 'appr-9402',
      action: 'Execute Production Git Merge & Canary Rollout',
      impact: 'critical',
      command: 'git checkout main && git merge --ff-only fix/webhook-race-9402 && git push origin main',
      diffSnippet: `+  const lockAcquired = await redisLock.acquire(['lock:payment:' + idempotencyKey], 5000);
+  if (!lockAcquired) {
+    return res.status(409).json({ error: 'Concurrent transaction in progress' });
+  }`,
      reason: 'Deploying direct payment processor changes impacts live revenue transactions.',
      requestedAt: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
    },
    artifacts: [
      {
        type: 'pr',
        title: 'PR #1084: Idempotent Redis Lock for Payment Ingress',
        url: 'https://github.com/org/payments-engine/pull/1084',
      },
      {
        type: 'diff',
        title: 'Patch diff: paymentHandler.ts',
        content: `@@ -72,6 +72,12 @@
-   const existing = await db.findOrder(req.body.id);
+   const lock = await acquireLock(req.body.idempotencyKey);
+   if (!lock) throw new ConflictError();`,
      },
    ],
  },
  {
    id: 'TSK-9403',
    title: 'Autonomous Browser QA: End-to-End Checkout Flow Test',
    prompt: 'Use Browser Harness to run headless Chrome traversal across user checkout, coupon codes, and 3D Secure fallback.',
    objective: 'Validate zero checkout regressions before scheduled marketing launch.',
    priority: 'p1',
    status: 'running',
    harnessType: 'browser',
    assignedAgent: 'Browser Agent Lynx-2',
    createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    updatedAt: new Date().toISOString(),
    progress: 58,
    isSynced: true,
    steps: [
      {
        id: 'step-10',
        title: 'Launch Headless Chromium with viewport 390x844 (Mobile iPhone)',
        status: 'completed',
        duration: '4s',
        harnessType: 'browser',
      },
      {
        id: 'step-11',
        title: 'Emulate user flow: Cart -> Discount "LAUNCH2026" -> Shipping Form',
        status: 'completed',
        duration: '19s',
        harnessType: 'browser',
      },
      {
        id: 'step-12',
        title: 'Simulate Stripe 3DS OTP modal challenge & handle iframe callback',
        status: 'in_progress',
        harnessType: 'browser',
        details: 'Listening for DOM mutations inside #challengeFrame...',
      },
      {
        id: 'step-13',
        title: 'Capture visual regression screenshots & generate Lighthouse report',
        status: 'pending',
        harnessType: 'browser',
      },
    ],
    logs: [
      {
        id: 'log-10',
        timestamp: '14:38:02',
        level: 'info',
        source: 'browser_harness',
        message: 'Chromium 134 launched with GPU hardware acceleration disabled.',
      },
      {
        id: 'log-11',
        timestamp: '14:38:15',
        level: 'tool',
        source: 'browser_harness',
        message: 'Action: click([data-test="checkout-btn"]) => Navigation event detected: /checkout/step-2',
      },
      {
        id: 'log-12',
        timestamp: '14:38:32',
        level: 'agent',
        source: 'browser_agent',
        message: 'Detected promo code input. Applying voucher LAUNCH2026... verified $25.00 discount applied.',
      },
      {
        id: 'log-13',
        timestamp: '14:39:01',
        level: 'tool',
        source: 'browser_harness',
        message: 'Interacting with Stripe 3DS element: typing test OTP "123456"',
      },
    ],
  },
  {
    id: 'TSK-9398',
    title: 'Kubernetes Cluster Drift Remediation',
    prompt: 'Detect unmanaged config maps and reconcile ingress annotations in production cluster.',
    objective: 'Keep infrastructure strictly aligned with GitOps repository state.',
    priority: 'p1',
    status: 'completed',
    harnessType: 'container',
    assignedAgent: 'Infra DevOps Harness Worker',
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    progress: 100,
    isSynced: true,
    steps: [
      { id: 's-1', title: 'Fetch live cluster state via kube-api proxy', status: 'completed', duration: '12s', harnessType: 'container' },
      { id: 's-2', title: 'Compare AST of Helm values against cluster state', status: 'completed', duration: '24s', harnessType: 'code' },
      { id: 's-3', title: 'Apply reconciliation patch to 4 drifted ConfigMaps', status: 'completed', duration: '15s', harnessType: 'container' },
      { id: 's-4', title: 'Automated health verification check passed', status: 'completed', duration: '8s', harnessType: 'container' },
    ],
    logs: [
      { id: 'l-1', timestamp: '13:00:10', level: 'info', source: 'orchestrator', message: 'Triggered by GitOps sync ticker' },
      { id: 'l-2', timestamp: '13:00:45', level: 'info', source: 'container_harness', message: 'Reconciled 4 ConfigMaps with 0 errors' },
    ],
  },
  {
    id: 'TSK-9395',
    title: 'Daily Competitor Intelligence & Changelog Scrape',
    prompt: 'Scrape release notes from 6 developer tool competitors and summarize architectural shifts.',
    objective: 'Generate executive summary markdown in private repo.',
    priority: 'p2',
    status: 'completed',
    harnessType: 'swarm',
    assignedAgent: 'Research Swarm Fleet',
    createdAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 250).toISOString(),
    progress: 100,
    isSynced: true,
    steps: [
      { id: 's-10', title: 'Dispatch 6 parallel browser workers', status: 'completed', duration: '34s', harnessType: 'browser' },
      { id: 's-11', title: 'Extract changelogs and diff updates', status: 'completed', duration: '50s', harnessType: 'code' },
      { id: 's-12', title: 'Summarize strategic insights with LLM', status: 'completed', duration: '20s', harnessType: 'swarm' },
    ],
    logs: [
      { id: 'l-20', timestamp: '10:15:00', level: 'info', source: 'swarm', message: 'Extracted 14 changelog entries across 6 domains.' },
    ],
  },
];

export const INITIAL_NOTIFICATIONS: PushNotificationItem[] = [
  {
    id: 'notif-1',
    title: '🚨 CRITICAL APPROVAL NEEDED',
    body: 'Task TSK-9402 requires biometric sign-off to execute production git merge.',
    timestamp: '2 mins ago',
    severity: 'critical',
    taskId: 'TSK-9402',
    isRead: false,
    requiresBiometric: true,
  },
  {
    id: 'notif-2',
    title: 'Browser Harness Active',
    body: 'Autonomous QA flow reached Step 3 (Stripe 3DS payment verification).',
    timestamp: '12 mins ago',
    severity: 'info',
    taskId: 'TSK-9403',
    isRead: false,
  },
  {
    id: 'notif-3',
    title: 'Workflow Succeeded',
    body: 'Kubernetes Cluster Drift Remediation completed successfully (100%).',
    timestamp: '1 hour ago',
    severity: 'success',
    taskId: 'TSK-9398',
    isRead: true,
  },
];

export const DEFAULT_SECURITY: SecurityConfig = {
  biometricsEnabled: true,
  biometricType: 'fingerprint',
  requireOnAppOpen: false, // Default false to allow immediate friendly exploration, can toggle
  requireOnCriticalApproval: true,
  autoLockMinutes: 5,
  lastUnlockedAt: Date.now(),
  pinFallback: '1234',
  fipsCompliant: true,
  hardwareEnclave: true,
};

export const DEFAULT_CLUSTER: HarnessClusterConfig = {
  // Default control plane: the Latch Orchestrator on gridframes (team Orchestrator).
  // Canonical URL is the xlaunch.work zone; latch.gridframes.app 301s here.
  endpoint: 'https://latch.xlaunch.work/api/v1',
  isDemoMode: true,
  apiKey: 'xl_live_demotoken_7f92b4981a',
  authMode: 'demo',
  clusterRegion: 'Local Control Plane (127.0.0.1)',
  status: 'connected',
  lastPingMs: 24,
  activeNodes: 14,
};

export class StorageService {
  static getTasks(): OrchestrationTask[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TASKS);
      if (!data) {
        this.saveTasks(INITIAL_TASKS);
        return INITIAL_TASKS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_TASKS;
    }
  }

  static saveTasks(tasks: OrchestrationTask[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    } catch (e) {
      console.warn('Failed to save tasks to localStorage', e);
    }
  }

  static getHarnesses(): AgentHarness[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HARNESSES);
      if (!data) {
        this.saveHarnesses(INITIAL_HARNESSES);
        return INITIAL_HARNESSES;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_HARNESSES;
    }
  }

  static saveHarnesses(harnesses: AgentHarness[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.HARNESSES, JSON.stringify(harnesses));
    } catch (e) {
      console.warn('Failed to save harnesses', e);
    }
  }

  static getNotifications(): PushNotificationItem[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
      if (!data) {
        this.saveNotifications(INITIAL_NOTIFICATIONS);
        return INITIAL_NOTIFICATIONS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_NOTIFICATIONS;
    }
  }

  static saveNotifications(notifications: PushNotificationItem[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
    } catch (e) {
      console.warn('Failed to save notifications', e);
    }
  }

  static getPendingActions(): PendingAction[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PENDING_ACTIONS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static savePendingActions(actions: PendingAction[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.PENDING_ACTIONS, JSON.stringify(actions));
    } catch (e) {
      console.warn('Failed to save pending actions', e);
    }
  }

  static queueAction(action: Omit<PendingAction, 'id' | 'timestamp' | 'retryCount'>): PendingAction {
    const actions = this.getPendingActions();
    const newAction: PendingAction = {
      ...action,
      id: 'act-' + Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      retryCount: 0,
    };
    actions.push(newAction);
    this.savePendingActions(actions);
    return newAction;
  }

  static removePendingAction(id: string): void {
    const actions = this.getPendingActions().filter(a => a.id !== id);
    this.savePendingActions(actions);
  }

  static clearPendingActions(): void {
    localStorage.removeItem(STORAGE_KEYS.PENDING_ACTIONS);
  }

  static getSecurityConfig(): SecurityConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SECURITY);
      return data ? { ...DEFAULT_SECURITY, ...JSON.parse(data) } : DEFAULT_SECURITY;
    } catch {
      return DEFAULT_SECURITY;
    }
  }

  static saveSecurityConfig(cfg: SecurityConfig): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SECURITY, JSON.stringify(cfg));
    } catch (e) {
      console.warn('Failed to save security config', e);
    }
  }

  static getClusterConfig(): HarnessClusterConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CLUSTER);
      if (!data) return DEFAULT_CLUSTER;
      const cfg = { ...DEFAULT_CLUSTER, ...JSON.parse(data) };
      // The product opens straight in. A stored 'signin' mode from the old
      // gated builds is migrated to local mode; the operator sign-in screen
      // is reachable only from Account → "Sign in as operator".
      if (cfg.authMode === 'signin' && !cfg.apiKey) {
        cfg.authMode = 'demo';
        this.saveClusterConfig(cfg);
      }
      return cfg;
    } catch {
      return DEFAULT_CLUSTER;
    }
  }

  static saveClusterConfig(cfg: HarnessClusterConfig): void {
    try {
      localStorage.setItem(STORAGE_KEYS.CLUSTER, JSON.stringify(cfg));
    } catch (e) {
      console.warn('Failed to save cluster config', e);
    }
  }

  static getUserAccount(): UserAccount {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USER_ACCOUNT);
      return data ? { ...DEFAULT_USER_ACCOUNT, ...JSON.parse(data) } : DEFAULT_USER_ACCOUNT;
    } catch {
      return DEFAULT_USER_ACCOUNT;
    }
  }

  static saveUserAccount(account: UserAccount): void {
    try {
      localStorage.setItem(STORAGE_KEYS.USER_ACCOUNT, JSON.stringify(account));
    } catch (e) {
      console.warn('Failed to save user account', e);
    }
  }
}
