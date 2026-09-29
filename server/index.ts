/**
 * Latch Orchestrator — the control plane behind the mobile harness app.
 *
 *   GET  /api/v1/health              liveness (orchestrators use this)
 *   GET  /api/v1/cluster             cluster status the app's banner polls
 *   GET  /api/v1/tasks               all orchestration tasks
 *   GET  /api/v1/tasks/:id
 *   POST /api/v1/tasks               launch a task {title,prompt,objective,priority,harnessType}
 *   POST /api/v1/tasks/:id/approve   {stepId} — resolves the biometric gate
 *   POST /api/v1/tasks/:id/reject    {stepId}
 *   POST /api/v1/tasks/:id/pause | resume | cancel
 *   POST /api/v1/sync                {actions: PendingAction[]} — offline-first replay
 *   GET  /api/v1/harnesses           worker registry (the HarnessView)
 *   POST /api/v1/harnesses/:id/restart
 *   GET  /api/v1/notifications
 *   POST /api/v1/notifications/read  {ids?}
 *   GET  /api/v1/audit               hash-chained decision ledger
 *   GET  /api/v1/stream              SSE: tasks | notifications | harnesses | audit | heartbeat
 *
 * Auth: `Authorization: Bearer <key>`. Valid keys: $ORCHESTRATOR_API_KEY plus
 * the mobile app's demo token (unless ALLOW_DEMO_KEY=false). SSE authenticates
 * with `?api_key=` (EventSource cannot set headers).
 */
import { randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';

import { HarnessType, OrchestrationTask, PendingAction } from './types';
import { Store } from './store';
import { TaskRunner } from './runner';
import { TokenStore } from './tokens';
import { AGENT_NAMES, canonicalSteps, pickExecutor } from './executors';

const PORT = Number(process.env.PORT || 8785);
const DEMO_TOKEN = 'xl_live_demotoken_7f92b4981a';
const VERSION = '1.0.0';
const BOOT_TS = Date.now();
const IS_PROD = process.env.NODE_ENV === 'production';

const store = new Store();
const tokens = new TokenStore(store.dir);
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// ---- security headers + CORS ------------------------------------------------
const APP_ORIGIN = process.env.APP_ORIGIN || ''; // e.g. https://latch.gridframes.app
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Same-origin deploys (PWA served by this process) need no CORS at all;
  // dev (vite :3000 -> :8785) and pinned production origins are allow-listed.
  const allow = APP_ORIGIN ? APP_ORIGIN : req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', allow);
  if (APP_ORIGIN) res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// ---- auth -------------------------------------------------------------------
function safeEqual(a: string, b: string): boolean {
  // Constant-time compare; length leak is acceptable for random tokens.
  if (a.length !== b.length) return false;
  try {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
}

function authorized(req: Request): boolean {
  const key = (req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim() ||
    (req.query.api_key as string | undefined)?.trim() || '';
  const orchestratorKey = process.env.ORCHESTRATOR_API_KEY || '';
  // Production requires a configured key — never open, demo token disabled.
  if (IS_PROD && !orchestratorKey) return false;
  if (!key) return !orchestratorKey; // open in bare local dev only
  if (tokens.valid(key)) return true; // master or a live device token
  if (!IS_PROD && key === DEMO_TOKEN && process.env.ALLOW_DEMO_KEY !== 'false') return true;
  return false;
}

app.use('/api/v1', (req, res, next) => {
  // Pairing redeem is open by design: the single-use grant secret IS the
  // credential (10-min TTL). Everything else requires master/device token.
  if (req.path === '/pairing/redeem') { next(); return; }
  if (!authorized(req)) {
    res.status(401).json({ error: 'invalid or missing api key' });
    return;
  }
  next();
});

// ---- SSE broadcaster ---------------------------------------------------------
const sseClients = new Set<Response>();

function broadcast(event: string): void {
  const payload = (() => {
    switch (event) {
      case 'tasks': return store.tasks;
      case 'notifications': return store.notifications;
      case 'harnesses': return store.harnesses;
      case 'audit': return store.auditRecords(1);
      default: return { ok: true, ts: new Date().toISOString() };
    }
  })();
  for (const client of sseClients) {
    try {
      client.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

// ---- helpers -------------------------------------------------------------------

function refreshHarnessTelemetry(): void {
  const running = store.tasks.filter((t) => t.status === 'running' || t.status === 'waiting_approval');
  for (const h of store.harnesses) {
    const mine = running.filter((t) => t.harnessType === h.type);
    if (mine.length > 0) {
      h.status = 'busy';
      h.currentTask = mine[0].title;
      h.activeContainers = Math.max(1, mine.length);
      h.cpuUsage = Math.min(96, 30 + mine.length * 9 + Math.floor(Math.random() * 10));
      h.memoryUsage = Math.min(95, 35 + mine.length * 7 + Math.floor(Math.random() * 10));
    } else if (h.status !== 'restarting') {
      h.status = 'active';
      h.currentTask = undefined;
      h.activeContainers = Math.max(0, h.activeContainers - 1);
      h.cpuUsage = Math.max(6, Math.min(45, h.cpuUsage + (Math.random() * 12 - 6)) | 0);
      h.memoryUsage = Math.max(10, Math.min(60, h.memoryUsage + (Math.random() * 10 - 5)) | 0);
    }
  }
  store.saveHarnesses();
  broadcast('harnesses');
}

function launchTask(input: {
  title: string; prompt: string; objective: string;
  priority: OrchestrationTask['priority']; harnessType: HarnessType;
}, clientId?: string): OrchestrationTask {
  // Offline-first: adopt the client's task id when given, so the phone's
  // queued copy and the cluster's record converge on the same identity.
  const id = clientId && !store.task(clientId) ? clientId : store.nextTaskId();
  const now = new Date().toISOString();
  const task: OrchestrationTask = {
    id,
    title: input.title,
    prompt: input.prompt,
    objective: input.objective,
    priority: input.priority,
    status: 'queued',
    harnessType: input.harnessType,
    assignedAgent: AGENT_NAMES[input.harnessType],
    createdAt: now,
    updatedAt: now,
    progress: 5,
    steps: canonicalSteps(input.harnessType).map((s, i) =>
      i === 0 ? { ...s, status: 'pending' as const, startedAt: now } : { ...s }
    ),
    logs: [
      {
        id: 'log-init-' + randomUUID().slice(0, 8),
        timestamp: new Date().toLocaleTimeString(),
        level: 'info',
        source: 'orchestrator',
        message: `Task queued on orchestrator control plane [Priority ${input.priority.toUpperCase()}]`,
      },
      {
        id: 'log-harness-' + randomUUID().slice(0, 8),
        timestamp: new Date().toLocaleTimeString(),
        level: 'tool',
        source: `${input.harnessType}_harness`,
        message: `Attaching worker: ${AGENT_NAMES[input.harnessType]}...`,
      },
    ],
    isSynced: true,
  };
  store.saveTask(task);
  store.audit('task_create', id, { title: input.title, harnessType: input.harnessType, priority: input.priority });
  TaskRunner.spawn(store, task, pickExecutor()).start();
  broadcast('tasks');
  return task;
}

function applyAction(action: PendingAction): { ok: boolean; error?: string } {
  const p = action.payload as Record<string, string>;
  const task = store.task(p.taskId || (p as { id?: string }).id || '');
  switch (action.type) {
    case 'create_task': {
      const t = action.payload as unknown as OrchestrationTask;
      if (store.task(t.id)) return { ok: true }; // idempotent replay
      launchTask({
        title: t.title,
        prompt: t.prompt,
        objective: t.objective,
        priority: t.priority,
        harnessType: t.harnessType,
      }, t.id);
      return { ok: true };
    }
    case 'approve_step':
      if (!task) return { ok: false, error: 'unknown task' };
      return { ok: doApprove(task, p.stepId) };
    case 'reject_step':
      if (!task) return { ok: false, error: 'unknown task' };
      return { ok: doReject(task, p.stepId) };
    case 'pause_task':
      if (!task) return { ok: false, error: 'unknown task' };
      return { ok: TaskRunner.get(task.id)?.pause() ?? false };
    case 'resume_task':
      if (!task) return { ok: false, error: 'unknown task' };
      return { ok: TaskRunner.get(task.id)?.resume() ?? false };
    case 'cancel_task':
      if (!task) return { ok: false, error: 'unknown task' };
      return { ok: TaskRunner.get(task.id)?.cancel() ?? false };
    default:
      return { ok: false, error: 'unsupported action type' };
  }
}

function doApprove(task: OrchestrationTask, stepId: string): boolean {
  const runner = TaskRunner.get(task.id);
  const ok = runner ? runner.approve(stepId) : false;
  if (ok) {
    task.status = 'running';
    const step = task.steps.find((s) => s.id === stepId);
    if (step) step.status = 'in_progress';
    task.progress = Math.min(95, task.progress + 10);
    task.logs.push({
      id: 'log-' + Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      level: 'human',
      source: 'mobile_biometric_auth',
      message: 'Human-in-the-loop authorization granted. Executing sensitive command...',
    });
    store.saveTask(task);
    store.audit('approval_granted', task.id, { stepId });
    broadcast('tasks');
  }
  return ok;
}

function doReject(task: OrchestrationTask, stepId: string): boolean {
  const runner = TaskRunner.get(task.id);
  const ok = runner ? runner.reject(stepId) : false;
  if (ok) {
    store.audit('approval_rejected', task.id, { stepId });
    broadcast('tasks');
  }
  return ok;
}

// ---- routes ---------------------------------------------------------------------

const api = express.Router();

api.get('/health', (_req, res) => {
  res.json({ orchestrator: 'ok', version: VERSION, uptimeMs: Date.now() - BOOT_TS });
});

api.get('/cluster', (_req, res) => {
  res.json({
    endpoint: `/api/v1`,
    status: 'connected',
    clusterRegion: 'Global Mesh (us-east1 / eu-west1)',
    activeNodes: store.harnesses.length,
    lastPingMs: Math.round(8 + Math.random() * 30),
    version: VERSION,
    executor: pickExecutor().name,
    auditVerified: store.verifyAudit()[0],
    uptimeMs: Date.now() - BOOT_TS,
  });
});

api.get('/tasks', (_req, res) => res.json(store.tasks));

api.get('/tasks/:id', (req, res) => {
  const task = store.task(req.params.id);
  if (!task) {
    res.status(404).json({ error: 'unknown task' });
    return;
  }
  res.json(task);
});

api.post('/tasks', (req, res) => {
  const { title, prompt, objective, priority, harnessType } = req.body || {};
  if (!title || !objective || !harnessType) {
    res.status(400).json({ error: 'title, objective and harnessType are required' });
    return;
  }
  if (!AGENT_NAMES[harnessType as HarnessType]) {
    res.status(400).json({ error: `harnessType must be one of ${Object.keys(AGENT_NAMES).join('|')}` });
    return;
  }
  const task = launchTask({
    title: String(title),
    prompt: String(prompt || ''),
    objective: String(objective),
    priority: ['p0', 'p1', 'p2'].includes(priority) ? priority : 'p1',
    harnessType: harnessType as HarnessType,
  });
  store.pushNotification({
    title: 'Work Orchestration Launched',
    body: `[${task.id}] ${task.title} is now executing in ${task.harnessType} harness.`,
    severity: 'info',
    taskId: task.id,
  });
  broadcast('notifications');
  res.status(201).json(task);
});

api.post('/tasks/:id/approve', (req, res) => {
  const task = store.task(req.params.id);
  if (!task) {
    res.status(404).json({ error: 'unknown task' });
    return;
  }
  const stepId = (req.body || {}).stepId;
  if (doApprove(task, stepId)) res.json({ ok: true });
  else res.status(409).json({ ok: false, error: 'no pending approval gate for this step' });
});

api.post('/tasks/:id/reject', (req, res) => {
  const task = store.task(req.params.id);
  if (!task) {
    res.status(404).json({ error: 'unknown task' });
    return;
  }
  const stepId = (req.body || {}).stepId;
  if (doReject(task, stepId)) res.json({ ok: true });
  else res.status(409).json({ ok: false, error: 'no pending approval gate for this step' });
});

for (const op of ['pause', 'resume', 'cancel'] as const) {
  api.post(`/tasks/:id/${op}`, (req, res) => {
    const task = store.task(req.params.id);
    if (!task) {
      res.status(404).json({ error: 'unknown task' });
      return;
    }
    const runner = TaskRunner.get(task.id);
    const ok = op === 'pause' ? runner?.pause() : op === 'resume' ? runner?.resume() : runner?.cancel();
    if (!ok) {
      res.status(409).json({ ok: false, error: `cannot ${op} task in status ${task.status}` });
      return;
    }
    if (op === 'cancel') {
      task.status = 'failed';
      store.saveTask(task);
      store.audit('task_cancel', task.id);
    } else {
      store.audit(op === 'pause' ? 'task_pause' : 'task_resume', task.id);
    }
    broadcast('tasks');
    res.json({ ok: true });
  });
}

api.post('/sync', (req, res) => {
  const actions: PendingAction[] = Array.isArray((req.body || {}).actions) ? req.body.actions : [];
  const results = actions.map((action, i) => {
    try {
      const r = applyAction(action);
      return { index: i, type: action.type, ...r };
    } catch (e) {
      return { index: i, type: action.type, ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  });
  store.audit('sync', 'batch', { count: actions.length });
  broadcast('tasks');
  res.json({ applied: results.filter((r) => r.ok).length, results });
});

api.get('/harnesses', (_req, res) => res.json(store.harnesses));

api.post('/harnesses/:id/restart', (req, res) => {
  const h = store.harness(req.params.id);
  if (!h) {
    res.status(404).json({ error: 'unknown harness' });
    return;
  }
  h.status = 'restarting';
  h.cpuUsage = 10;
  h.memoryUsage = 25;
  store.saveHarnesses();
  broadcast('harnesses');
  store.audit('harness_restart', h.id);
  setTimeout(() => {
    h.status = 'active';
    h.cpuUsage = 25 + Math.floor(Math.random() * 30);
    h.memoryUsage = 40 + Math.floor(Math.random() * 20);
    store.saveHarnesses();
    store.pushNotification({
      title: 'Harness Pod Re-initialized',
      body: `Sandbox ${h.id} restarted cleanly with fresh microVM containers.`,
      severity: 'info',
    });
    broadcast('harnesses');
    broadcast('notifications');
  }, 1500);
  res.json({ ok: true });
});

api.get('/notifications', (_req, res) => res.json(store.notifications));

api.post('/notifications/read', (req, res) => {
  const ids: string[] | undefined = (req.body || {}).ids;
  res.json({ marked: store.markNotificationsRead(ids) });
});

api.get('/audit', (_req, res) => {
  const [ok, count] = store.verifyAudit();
  res.json({ chainOk: ok, records: count, tail: store.auditRecords(200) });
});


// ---- pairing + admin (FR-1/FR-2, EC-2/EC-3) -----------------------------------

// Unauthenticated by design: the grant secret IS the credential (single-use, 10 min).
api.post('/pairing/redeem', (req, res) => {
  const { pairingId, secret, label } = req.body || {};
  if (typeof pairingId !== 'string' || typeof secret !== 'string') {
    res.status(400).json({ error: 'pairingId and secret are required' });
    return;
  }
  const device = tokens.redeem(pairingId, secret, typeof label === 'string' && label ? label : 'device');
  if (!device) {
    res.status(401).json({ error: 'pairing grant invalid, expired, or already used' });
    return;
  }
  res.status(201).json({ token: device.token, label: device.label, endpoint: '/api/v1' });
});

api.post('/pairing', (req, res) => {
  if (!tokens.isMasterKey(String((req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()))) {
    res.status(403).json({ error: 'only the master token can create pairing grants' });
    return;
  }
  const grant = tokens.createGrant();
  res.status(201).json(grant);
});

api.get('/admin/tokens', (req, res) => {
  const key = String((req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim() || (req.query.api_key as string | undefined) || '');
  if (!tokens.isMasterKey(key)) {
    res.status(403).json({ error: 'admin: master token required' });
    return;
  }
  res.json({ master: Boolean(process.env.ORCHESTRATOR_API_KEY), devices: tokens.list() });
});

api.post('/admin/tokens/revoke', (req, res) => {
  const key = String((req.get('authorization') || '').replace(/^Bearer\s+/i, '').trim());
  if (!tokens.isMasterKey(key)) {
    res.status(403).json({ error: 'admin: master token required' });
    return;
  }
  const target = String((req.body || {}).token || '');
  if (!target) { res.status(400).json({ error: 'token (or prefix) required' }); return; }
  res.json({ revoked: tokens.revoke(target) });
});

api.get('/stream', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write(`event: hello\ndata: {"version":"${VERSION}"}\n\n`);
  sseClients.add(res);
  const hb = setInterval(() => {
    try {
      res.write(`event: heartbeat\ndata: {"ts":"${new Date().toISOString()}"}\n\n`);
    } catch {
      /* cleaned up on close */
    }
  }, 15000);
  req.on('close', () => {
    clearInterval(hb);
    sseClients.delete(res);
  });
});

app.use('/api/v1', api);

// Boot: recover mid-flight tasks, start telemetry ticker, listen.
TaskRunner.emitter = (event) => broadcast(event);
TaskRunner.recover(store, () => pickExecutor());
setInterval(refreshHarnessTelemetry, 5000);

// Unauthenticated edge healthcheck (Traefik/Docker probes never see the API).
app.get('/healthz', (_req, res) => {
  res.json({ orchestrator: 'ok', version: VERSION, uptimeMs: Date.now() - BOOT_TS, executor: pickExecutor().name });
});

// Production: serve the built PWA from this same origin (no CORS surface,
// one container, SSE-first). Dev keeps vite :3000 as the web surface.
if (IS_PROD) {
  const admin = path.join(import.meta.dirname, '..', 'admin');
  app.use(express.static(admin));
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.sendFile(path.join(admin, 'index.html'));
  });
}

let httpServer: import('node:http').Server | undefined;

if (process.env.ORCHESTRATOR_STANDALONE !== 'false') {
  httpServer = app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`[latch-orchestrator] control plane on http://127.0.0.1:${PORT}/api/v1 (executor: ${pickExecutor().name}${IS_PROD ? ', prod' : ''})`);
  });
  httpServer.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code === 'EADDRINUSE') {
      // eslint-disable-next-line no-console
      console.error(`[latch-orchestrator] port ${PORT} in use — is another control plane already running?`);
      process.exit(1);
    }
  });

  // Graceful shutdown: stop accepting, drain SSE + in-flight requests, flush.
  const shutdown = (signal: string) => {
    // eslint-disable-next-line no-console
    console.log(`[latch-orchestrator] ${signal} — draining`);
    for (const client of sseClients) {
      try { client.end(); } catch { /* already gone */ }
    }
    httpServer?.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// Silence unused-param lint in the global error fallthrough.
app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: 'internal orchestrator error' });
});

export { app, store };
