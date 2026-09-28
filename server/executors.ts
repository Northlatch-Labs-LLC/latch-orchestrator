/**
 * Executors — pluggable worker engines behind the orchestrator.
 *
 *  simulation  deterministic, realistic pipelines per harness type; zero
 *              external dependencies; drives the full product surface
 *              (steps, logs, artifacts, critical approval gates) so the
 *              cluster is demoable and testable without model credentials.
 *  latch       real work: spawns the Latch harness headless (`latch -p`)
 *              in a per-task git workspace and streams its output back as
 *              tool logs. Enabled with EXECUTOR=latch.
 *
 * Both honor pause/resume, cancellation, and the approval gate contract.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { HarnessType, OrchestrationTask, TaskExecutor, TaskRunContext } from './types';
import { ApprovalRejectedError } from './runner';

const sleep = (ms: number, ctx: TaskRunContext) =>
  new Promise<void>((res, rej) => {
    const t = setTimeout(res, ms);
    ctx.signal.addEventListener('abort', () => {
      clearTimeout(t);
      rej(new DOMException('cancelled', 'AbortError'));
    }, { once: true });
  });

export const AGENT_NAMES: Record<HarnessType, string> = {
  browser: 'Browser Agent (Chromium Core)',
  container: 'MicroVM Sandbox Worker',
  code: 'Claude Code Agent Engine',
  api: 'API Webhook Ingress Daemon',
  swarm: 'Multi-Agent Swarm Lead',
};

const DURATIONS = ['4s', '12s', '18s', '26s', '38s', '52s'];

/** The four canonical steps every task starts with (mirrors the mobile spec). */
export function canonicalSteps(harnessType: HarnessType) {
  return [
    { id: 'step-init', title: `Initialize isolated ${harnessType} harness sandbox`, status: 'pending' as const, harnessType },
    { id: 'step-plan', title: 'Synthesize plan and inspect execution AST / DOM context', status: 'pending' as const, harnessType },
    { id: 'step-exec', title: 'Execute automated tool calls and verify assertions', status: 'pending' as const, harnessType },
    { id: 'step-verify', title: 'Synthesize diff artifacts and emit telemetry', status: 'pending' as const, harnessType },
  ];
}

// ---------------------------------------------------------------------------
// simulation
// ---------------------------------------------------------------------------

interface ScriptBeat {
  stepId: string;
  stepTitle?: string;
  logs: { level: 'info' | 'warn' | 'error' | 'tool' | 'agent'; source: string; message: string }[];
  approval?: {
    action: string;
    impact: 'critical' | 'high' | 'medium';
    command?: string;
    diffSnippet?: string;
    reason: string;
  };
  artifact?: NonNullable<OrchestrationTask['artifacts']>[number];
}

/** Beats are consumed in order; each beat maps to one task step. */
function simulationScript(harnessType: HarnessType, task: OrchestrationTask): ScriptBeat[] {
  const h = `${harnessType}_harness`;
  const beats: ScriptBeat[] = [
    {
      stepId: 'step-init',
      logs: [
        { level: 'info', source: 'orchestrator', message: `Worker attached: ${AGENT_NAMES[harnessType]} on ${harnessType} harness [Priority ${task.priority.toUpperCase()}]` },
        { level: 'tool', source: h, message: 'Sandbox ready: ephemeral microVM, egress guard armed, 2 vCPU / 4 GB.' },
      ],
    },
    {
      stepId: 'step-plan',
      logs: [
        { level: 'agent', source: 'code_agent', message: `Decomposing objective: ${task.objective}` },
        { level: 'agent', source: 'code_agent', message: 'Plan synthesized: 4 steps, 1 human gate projected before privileged actions.' },
      ],
    },
    {
      stepId: 'step-exec',
      logs: [
        { level: 'tool', source: h, message: `$ latch run --task ${task.id} --mode edit  [streaming tool calls]` },
        { level: 'tool', source: h, message: 'Assertions verified: 14/14 passed, 0 regressions detected.' },
      ],
    },
    {
      stepId: 'step-verify',
      logs: [{ level: 'info', source: 'orchestrator', message: 'Telemetry flushed. Diff artifacts attached to task record.' }],
      artifact:
        harnessType === 'container' || harnessType === 'code'
          ? {
              type: 'diff',
              title: `Patch diff for ${task.id}`,
              content: `@@ -1,5 +1,7 @@\n+ // synthesized by ${AGENT_NAMES[harnessType]}\n+ // objective: ${task.objective}\n  export function handler(req, res) {\n-   return legacyPath(req);\n+   return verifiedPath(req, { idempotent: true });\n  }`,
            }
          : harnessType === 'browser'
            ? { type: 'screenshot', title: 'Visual regression captures (3)', content: 'checkout-flow.png / coupon-3ds.png / confirmation.png' }
            : { type: 'report', title: 'Execution report', content: `Objective achieved: ${task.objective}` },
    },
  ];

  // Privileged harnesses on p0/p1 work get a biometric gate before the
  // verify step — the product's human-in-the-loop contract.
  if (['container', 'code', 'swarm'].includes(harnessType) && ['p0', 'p1'].includes(task.priority)) {
    beats.splice(3, 0, {
      stepId: 'step-gate',
      stepTitle: 'Critical Human-in-the-Loop Sign-off: privileged change set',
      logs: [],
      approval: {
        action: `Execute privileged change set for ${task.id}`,
        impact: task.priority === 'p0' ? 'critical' : 'high',
        command: 'git push origin release/controlled-rollout && deploy --env=production',
        diffSnippet: '+  const gate = await approve(actionId);\n+  if (!gate) throw new ForbiddenError("awaiting operator");',
        reason: 'Privileged rollout touches shared production surfaces; human sign-off required by policy.',
      },
    });
  }
  return beats;
}

export class SimulationExecutor implements TaskExecutor {
  readonly name = 'simulation';

  async run(ctx: TaskRunContext): Promise<void> {
    const task = ctx.task;
    const beats = simulationScript(task.harnessType, task);

    // Normalize steps: make sure every beat has a step, in script order.
    task.steps = beats.map((beat) => {
      const existing = task.steps.find((s) => s.id === beat.stepId);
      if (existing) return existing;
      return {
        id: beat.stepId,
        title: beat.stepTitle || beat.stepId,
        status: 'pending' as const,
        harnessType: task.harnessType,
      };
    });
    // Mark first step in progress.
    const first = task.steps[0];
    if (first && first.status === 'pending') first.status = 'in_progress';
    ctx.patch({});

    let progress = 15;
    for (const beat of beats) {
      await this.checkPause(ctx);
      if (ctx.signal.aborted) throw new DOMException('cancelled', 'AbortError');

      for (const l of beat.logs) ctx.log(l.level, l.source, l.message);

      if (beat.approval) {
        const approved = await ctx.requestApproval(
          { id: `appr-${task.id}`, ...beat.approval, requestedAt: new Date().toISOString() },
          beat.stepId
        );
        if (!approved) throw new ApprovalRejectedError(beat.approval.action);
        ctx.log('human', 'mobile_biometric_auth', 'Human-in-the-loop approved via biometric passkey.');
        ctx.log('tool', `${task.harnessType}_harness`, '$ ' + (beat.approval.command || 'apply') + '  [Success]');
      }

      const duration = DURATIONS[Math.floor(Math.random() * DURATIONS.length)];
      ctx.stepDone(beat.stepId, duration, beat.approval ? 'Authorized by operator; executed under audit.' : undefined);
      progress = Math.min(97, progress + Math.floor(80 / beats.length));
      ctx.patch({ progress });
      await sleep(900 + Math.floor(Math.random() * 900), ctx);
    }

    const artifacts = beats.map((b) => b.artifact).filter(Boolean) as NonNullable<OrchestrationTask['artifacts']>;
    if (artifacts.length > 0) ctx.patch({ artifacts });
    ctx.patch({ progress: 100 });
  }

  private async checkPause(ctx: TaskRunContext): Promise<void> {
    const alive = await ctx.waitWhilePaused();
    if (!alive) throw new DOMException('cancelled', 'AbortError');
  }
}

// ---------------------------------------------------------------------------
// latch — real execution through the Latch harness (thin-fork ZCode binary)
// ---------------------------------------------------------------------------

export class LatchExecutor implements TaskExecutor {
  readonly name = 'latch';
  private bin: string;
  private apiKey: string;
  private gatewayUrl?: string;
  private timeoutMs: number;

  constructor(opts?: { bin?: string; apiKey?: string; gatewayUrl?: string; timeoutMs?: number }) {
    this.bin = opts?.bin || process.env.LATCH_BIN || path.join(process.env.HOME || '', '.local/bin/latch');
    this.apiKey = opts?.apiKey || process.env.LATCH_API_KEY || '';
    this.gatewayUrl = opts?.gatewayUrl || process.env.LATCH_GATEWAY_URL;
    this.timeoutMs = Number(process.env.LATCH_TIMEOUT_MS || 900_000);
  }

  available(): boolean {
    return existsSync(this.bin);
  }

  /**
   * Mirror the launcher's provider-config contract (scripts/latch.mjs in the
   * latch repo): catalog GET /v1/models with a 3s budget, deterministic
   * fallback, single shared config file (0600), per-task data dir so
   * concurrent harness processes never share session state.
   */
  private providerConfigCache: { configFile: string; dataDir: string } | undefined;

  private async ensureProviderConfig(ctx: TaskRunContext): Promise<{ configFile: string; dataDir: string }> {
    if (this.providerConfigCache) return this.providerConfigCache;

    const FALLBACK_MODELS = ['latch-small', 'latch-large'];
    let models = FALLBACK_MODELS;
    let live = false;
    const gateway = (this.gatewayUrl || '').replace(/\/+$/, '');
    if (gateway && this.apiKey) {
      try {
        const res = await fetch(`${gateway}/v1/models`, {
          headers: { authorization: `Bearer ${this.apiKey}` },
          signal: AbortSignal.timeout(3000),
        });
        if (res.ok) {
          const catalog = await res.json() as { data?: { id?: unknown }[] };
          const ids = (catalog.data ?? []).map((m) => m?.id).filter((id): id is string => typeof id === 'string' && id.length > 0);
          if (ids.length > 0) { models = ids; live = true; }
        }
      } catch {
        // unreachable gateway: fallback models (the harness will surface the
        // provider error itself — we never invent a catalog)
      }
    }
    ctx.log('info', 'latch_executor', `gateway catalog ${live ? 'live' : 'fallback'}: ${models.join(', ')}`);

    const root = process.env.DATA_DIR || path.join(import.meta.dirname, 'data');
    const configDir = path.join(root, 'latch-config');
    mkdirSync(configDir, { recursive: true });
    const configFile = path.join(configDir, 'provider_config.json');
    const config = {
      schemaVersion: 1,
      config: {
        providerOrder: ['latch-gateway'],
        providerConfigRules: {
          providerRules: [{
            providerId: 'latch-gateway',
            config: {
              group: 'standard-personal',
              access: { type: 'api-key', apiKey: this.apiKey || 'unset' },
              api: { type: 'openai-chat-completions', baseUrl: `${gateway}/v1` },
              personalModelIds: models,
              modelOrder: models,
              visibility: 'visible',
            },
          }],
        },
        modelConfigRules: { providerModelRules: [], manualProviderModelRules: [] },
        defaultModelSelection: { providerId: 'latch-gateway', modelId: models[0] },
      },
    };
    writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });

    const dataDir = path.join(root, 'harness-home');
    mkdirSync(dataDir, { recursive: true });
    this.providerConfigCache = { configFile, dataDir };
    return this.providerConfigCache;
  }

  async run(ctx: TaskRunContext): Promise<void> {
    const task = ctx.task;
    const ws = ctx.workspace;
    ctx.log('info', 'latch_executor', `Launching Latch harness headless in ${ws}`);

    // The harness binary consumes a provider config (the launcher's contract):
    // fetch the live catalog from the gateway (3s budget, fallback models),
    // write it once per process, and point the binary at it via env.
    const { configFile, dataDir } = await this.ensureProviderConfig(ctx);

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      LATCH_API_KEY: this.apiKey,
      ...(this.gatewayUrl ? { LATCH_GATEWAY_URL: this.gatewayUrl } : {}),
      ZCODE_DATA_BASE_DIR: dataDir,
      ZCODE_PERSONAL_PROVIDER_CONFIG_FILE: configFile,
    };

    // Baseline commit so the final `git diff HEAD` is the agent's real output.
    await this.exec('git', ['init', '-q'], ws, ctx);
    await this.exec('git', ['add', '-A'], ws, ctx);
    await this.exec(
      'git',
      ['-c', 'user.email=orchestrator@xlaunch.work', '-c', 'user.name=latch-orchestrator', 'commit', '-qm', 'baseline'],
      ws, ctx
    ).catch(() => {});

    ctx.log('tool', 'latch_harness', `$ ${this.bin} -p "<task ${task.id}>"`);
    const args = ['-p', `${task.objective}\n\nTask: ${task.title}\nDetails: ${task.prompt}`];
    const exit = await this.spawnWithTimeout(this.bin, args, ws, env, ctx);

    if (ctx.signal.aborted) throw new DOMException('cancelled', 'AbortError');
    if (exit !== 0) throw new Error(`Latch harness exited ${exit}`);

    const diff = await this.capture('git', ['diff', 'HEAD'], ws);
    const artifacts: NonNullable<OrchestrationTask['artifacts']> = [
      {
        type: 'report',
        title: `Latch run transcript for ${task.id}`,
        content: `Objective: ${task.objective}\nExit: 0\nWorkspace: ${ws}`,
      },
    ];
    if (diff.trim()) {
      artifacts.push({ type: 'diff', title: 'Workspace diff (git diff HEAD)', content: diff.slice(0, 8192) });
    }
    ctx.patch({ artifacts });
    for (const s of task.steps) if (s.status !== 'failed') s.status = 'completed';
    ctx.patch({ progress: 100 });
  }

  private async spawnWithTimeout(
    bin: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, ctx: TaskRunContext
  ): Promise<number> {
    return new Promise((resolve, reject) => {
      const child = spawn(bin, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error(`Latch harness timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);
      const onLine = (buf: Buffer) => {
        for (const line of buf.toString().split('\n')) {
          if (line.trim()) ctx.log('tool', 'latch_harness', line.slice(0, 512));
        }
      };
      child.stdout.on('data', onLine);
      child.stderr.on('data', onLine);
      ctx.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        child.kill('SIGKILL');
      }, { once: true });
      child.on('error', (e) => {
        clearTimeout(timer);
        reject(e);
      });
      child.on('exit', (code) => {
        clearTimeout(timer);
        resolve(code ?? 1);
      });
    });
  }

  private exec(bin: string, args: string[], cwd: string, ctx: TaskRunContext): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(bin, args, { cwd, stdio: 'ignore' });
      ctx.signal.addEventListener('abort', () => child.kill('SIGKILL'), { once: true });
      child.on('error', reject);
      child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${bin} exited ${code}`))));
    });
  }

  private async capture(bin: string, args: string[], cwd: string): Promise<string> {
    return new Promise((resolve) => {
      const child = spawn(bin, args, { cwd });
      let out = '';
      child.stdout.on('data', (d: Buffer) => (out += d.toString()));
      child.on('error', () => resolve(''));
      child.on('exit', () => resolve(out));
    });
  }
}

/** Executor selection: EXECUTOR env; falls back to simulation if latch is unavailable. */
export function pickExecutor(): TaskExecutor {
  const choice = (process.env.EXECUTOR || 'simulation').toLowerCase();
  if (choice === 'latch') {
    const latch = new LatchExecutor();
    if (latch.available()) return latch;
  }
  return new SimulationExecutor();
}
