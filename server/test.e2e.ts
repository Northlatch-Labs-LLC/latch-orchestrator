/**
 * End-to-end test — boots the real control plane as a child process and
 * drives the full product lifecycle over HTTP, exactly like the mobile app
 * would. Never touches port 8785 (uses 8791) and its own DATA_DIR.
 *
 *   npm run test:e2e
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 8791 hosts the Latch mock gateway on some dev machines — stay out of the way.
const PORT = 8797;
const BASE = `http://127.0.0.1:${PORT}/api/v1`;
const KEY = 'xl_live_demotoken_7f92b4981a';
const H = { 'content-type': 'application/json', authorization: `Bearer ${KEY}` };

const dataDir = mkdtempSync(path.join(tmpdir(), 'latch-orch-test-'));
let failures = 0;
let child: ReturnType<typeof spawn> | null = null;

function check(name: string, cond: boolean, detail = ''): void {
  const mark = cond ? 'PASS' : 'FAIL';
  if (!cond) failures++;
  console.log(`${mark}  ${name}${detail && !cond ? ` — ${detail}` : ''}`);
}

async function req(method: string, p: string, body?: unknown, headers: Record<string, string> = H) {
  const res = await fetch(BASE + p, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function waitFor(taskId: string, pred: (t: any) => boolean, timeoutMs = 45000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { json } = await req('GET', `/tasks/${taskId}`);
    if (pred(json)) return json;
    await new Promise(r => setTimeout(r, 400));
  }
  throw new Error(`timeout waiting for task ${taskId}`);
}

async function main() {
  child = spawn('npx', ['tsx', 'server/index.ts'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_DIR: dataDir,
      EXECUTOR: 'simulation',
      ORCHESTRATOR_API_KEY: 'testkey_e2e',
      OPERATOR_EMAIL: 'founder@northlatch.com',
      OPERATOR_PASSWORD: 'harbor-lantern-vintage-42',
      ALLOW_DEMO_KEY: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (d: Buffer) => process.stdout.write(`[server] ${d}`));
  child.stderr?.on('data', (d: Buffer) => process.stderr.write(`[server] ${d}`));

  // Wait for boot.
  const bootDeadline = Date.now() + 20000;
  while (Date.now() < bootDeadline) {
    try {
      const r = await fetch(`${BASE}/health`, { headers: H });
      if (r.ok) break;
    } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 300));
  }

  // 1. health + cluster
  const health = await req('GET', '/health');
  check('health ok', health.status === 200 && health.json.orchestrator === 'ok');

  const noauth = await req('GET', '/cluster', undefined, {});
  check('auth enforced (401 without key)', noauth.status === 401, `got ${noauth.status}`);
  const badkey = await req('GET', '/cluster', undefined, { 'content-type': 'application/json', authorization: 'Bearer wrong' });
  check('auth enforced (401 with wrong key)', badkey.status === 401, `got ${badkey.status}`);
  const cluster = await req('GET', '/cluster');
  check('cluster status', cluster.status === 200 && cluster.json.status === 'connected' && cluster.json.activeNodes >= 1);

  // 2. harness registry
  const harnesses = await req('GET', '/harnesses');
  check('harness registry seeded', harnesses.status === 200 && harnesses.json.length === 5 && harnesses.json[0].capabilities.length > 0);

  // 3. p2 api task completes end-to-end without any gate
  const created = await req('POST', '/tasks', {
    title: 'E2E: simple API poll',
    prompt: 'poll endpoint',
    objective: 'Verify the task pipeline completes unattended',
    priority: 'p2',
    harnessType: 'api',
  });
  check('task created (201)', created.status === 201 && /^TSK-\d+$/.test(created.json.id), JSON.stringify(created.json).slice(0, 200));
  check('task assigned agent', !!created.json.assignedAgent);
  const done = await waitFor(created.json.id, t => t.status === 'completed' || t.status === 'failed');
  check('p2 task completed unattended', done.status === 'completed' && done.progress === 100, `status=${done.status}`);
  check('p2 task has artifacts', Array.isArray(done.artifacts) && done.artifacts.length > 0);

  // 4. p0 container task hits the biometric gate; approve → completes
  const gated = await req('POST', '/tasks', {
    title: 'E2E: gated production rollout',
    prompt: 'merge to main',
    objective: 'Ship gated change',
    priority: 'p0',
    harnessType: 'container',
  });
  const atGate = await waitFor(gated.json.id, t => t.status === 'waiting_approval' && !!t.criticalApproval, 30000);
  check('p0 task parks at critical approval gate', !!atGate.criticalApproval?.command);
  const gateStep = atGate.steps.find((s: any) => s.status === 'requires_approval');

  const wrongStep = await req('POST', `/tasks/${gated.json.id}/approve`, { stepId: 'no-such-step' });
  check('approve with wrong stepId → 409', wrongStep.status === 409);

  const approved = await req('POST', `/tasks/${gated.json.id}/approve`, { stepId: gateStep.id });
  check('approve resolves the gate', approved.status === 200 && approved.json.ok === true);
  const gatedDone = await waitFor(gated.json.id, t => t.status === 'completed' || t.status === 'failed');
  check('approved task completes', gatedDone.status === 'completed', `status=${gatedDone.status}`);
  check('human approval logged', gatedDone.logs.some((l: any) => l.level === 'human' && /biometric/i.test(l.message)));

  // 5. p1 code task — reject path aborts safely
  const rejTask = await req('POST', '/tasks', {
    title: 'E2E: rejected rollout',
    prompt: '',
    objective: 'Should be rejected by operator',
    priority: 'p1',
    harnessType: 'code',
  });
  await waitFor(rejTask.json.id, t => t.status === 'waiting_approval', 30000);
  const rejStep = (await req('GET', `/tasks/${rejTask.json.id}`)).json.steps.find((s: any) => s.status === 'requires_approval');
  await req('POST', `/tasks/${rejTask.json.id}/reject`, { stepId: rejStep.id });
  const rejDone = await waitFor(rejTask.json.id, t => t.status === 'failed');
  check('rejected task aborts safely', rejDone.status === 'failed');

  // 6. pause / resume on a fresh p2 task
  const pausable = await req('POST', '/tasks', {
    title: 'E2E: pause/resume',
    prompt: '',
    objective: 'Operator flow control',
    priority: 'p2',
    harnessType: 'browser',
  });
  const paused = await req('POST', `/tasks/${pausable.json.id}/pause`);
  const pausedTask = (await req('GET', `/tasks/${pausable.json.id}`)).json;
  check('pause stops the worker', paused.status === 200 && pausedTask.status === 'paused');
  const resumed = await req('POST', `/tasks/${pausable.json.id}/resume`);
  check('resume restarts the worker', resumed.status === 200);
  const resumedDone = await waitFor(pausable.json.id, t => t.status === 'completed' || t.status === 'failed');
  check('resumed task completes', resumedDone.status === 'completed');

  // 7. offline sync replay with client-assigned id
  const synced = await req('POST', '/sync', {
    actions: [
      {
        id: 'act-e2e-1',
        timestamp: new Date().toISOString(),
        retryCount: 0,
        type: 'create_task',
        payload: {
          id: 'TSK-7777',
          title: 'Offline-created task',
          prompt: '',
          objective: 'Created offline on the phone',
          priority: 'p2',
          harnessType: 'api',
          status: 'running',
        },
      },
    ],
  });
  check('sync replays offline create_task', synced.status === 200 && synced.json.applied === 1);
  const adopted = await req('GET', '/tasks/TSK-7777');
  check('client task id adopted by cluster', adopted.status === 200 && adopted.json.id === 'TSK-7777');

  // 8. audit ledger: chain verifies; tampering breaks it
  const audit = await req('GET', '/audit');
  check('audit chain verifies', audit.json.chainOk === true && audit.json.records > 5, `records=${audit.json.records}`);

  // 9. SSE stream: hello + at least one tasks broadcast
  const sseGot = await new Promise<string[]>(resolve => {
    const events: string[] = [];
    fetch(`${BASE}/stream?api_key=${KEY}`).then(res => {
      if (!res.body) return resolve(events);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      const timer = setTimeout(() => resolve(events), 6000);
      const pump = (): void => {
        reader.read().then(({ done, value }) => {
          if (done) return;
          const text = dec.decode(value);
          for (const m of text.matchAll(/event: (\w+)/g)) if (!events.includes(m[1])) events.push(m[1]);
          if (events.includes('tasks')) {
            clearTimeout(timer);
            reader.cancel().catch(() => {});
            resolve(events);
            return;
          }
          pump();
        }).catch(() => resolve(events));
      };
      pump();
    }).catch(() => resolve(events));
  });
  check('SSE stream delivers tasks events', sseGot.includes('tasks'), `events=${sseGot.join(',')}`);

  // 10. notifications accumulated across the run
  const notifs = await req('GET', '/notifications');
  check('notifications accumulated', notifs.json.length >= 3);

  // 13. password auth (v1 Step 2)
  {
    const noH = { 'content-type': 'application/json' };
    const good = await req('POST', '/auth/login', { email: 'founder@northlatch.com', password: 'harbor-lantern-vintage-42' }, noH);
    check('password login succeeds', good.status === 200 && typeof good.json.token === 'string');
    const authed = await fetch(BASE + '/tasks', { headers: { authorization: `Bearer ${good.json.token}` } });
    check('session token authorizes /tasks', authed.status === 200);
    const bad = await req('POST', '/auth/login', { email: 'founder@northlatch.com', password: 'wrong-one' }, noH);
    const bad2 = await req('POST', '/auth/login', { email: 'founder@northlatch.com', password: 'wrong-two' }, noH);
    const bad3 = await req('POST', '/auth/login', { email: 'founder@northlatch.com', password: 'wrong-three' }, noH);
    check('three bad passwords trigger lockout', bad.status === 401 && bad2.status === 401 && bad3.status === 423, `got ${bad.status}/${bad2.status}/${bad3.status}`);
    const garbage = await fetch(BASE + '/tasks', { headers: { authorization: 'Bearer latch_garbage' } });
    check('garbage session token rejected', garbage.status === 401);
  }

  // 11. audit tamper detection (direct file edit breaks the chain)
  child.kill('SIGTERM');
  child = null;
  await new Promise(r => setTimeout(r, 500));
  const auditPath = path.join(dataDir, 'audit.jsonl');
  const lines = readFileSync(auditPath, 'utf8').split('\n').filter(Boolean);
  const rec = JSON.parse(lines[1]);
  check('audit records are hash-chained', !!rec.prevHash && !!rec.hash);
  rec.detail = { tampered: true };
  lines[1] = JSON.stringify(rec);
  writeFileSync(auditPath, lines.join('\n') + '\n');
  const { Store } = await import('./store');
  const [chainOk] = new Store(dataDir).verifyAudit();
  check('tampered audit chain fails verification', chainOk === false);

  // 12. crash recovery: state.json persists tasks across restart
  const stateFile = path.join(dataDir, 'state.json');
  check('state persisted for crash recovery', (() => {
    try {
      const state = JSON.parse(readFileSync(stateFile, 'utf8'));
      return Array.isArray(state.tasks) && state.tasks.length >= 5;
    } catch { return false; }
  })());


}

main()
  .catch(e => {
    failures++;
    console.error('E2E harness error:', e);
  })
  .finally(() => {
    if (child) child.kill('SIGTERM');
    try {
      rmSync(dataDir, { recursive: true, force: true });
    } catch { /* best effort */ }
    console.log(failures === 0 ? '\nALL E2E CHECKS PASSED' : `\n${failures} E2E CHECK(S) FAILED`);
    process.exit(failures === 0 ? 0 : 1);
  });
