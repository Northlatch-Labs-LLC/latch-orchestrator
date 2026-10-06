/**
 * Latch protocol client — drives `latch app-server` (the harness's headless
 * surface) over NDJSON stdio: requests `{id, method, params}` correlated to
 * `{id, result|error}` responses, plus streamed `{method, params}` server
 * notifications (turn progress, tool calls, permission asks).
 *
 * This is the seam the orchestrator's latch-proto executor builds on: it
 * replaces one-shot `latch -p` runs with live sessions — streaming logs,
 * permission decisions (the biometric gate), and structured turn lifecycle.
 *
 * Probe (no orchestrator required):
 *   LATCH_GATEWAY_URL=… LATCH_API_KEY=… tsx server/latch-proto.ts probe
 */
import path from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';

export interface ProtoClientOptions {
  bin?: string;                 // latch binary or runtime .mjs; default LATCH_BIN or dist runtime
  cwd?: string;                 // per-task workspace
  env?: Record<string, string>; // LATCH_GATEWAY_URL / LATCH_API_KEY etc.
  onNotification?: (method: string, params: unknown) => void;
  requestTimeoutMs?: number;    // default 120_000
}

interface WireRequest { id: string; method: string; params?: unknown }
interface WireResponse { id?: string; result?: unknown; error?: { code?: number; message: string } }
interface WireNotification { method: string; params?: unknown }

export class LatchProtoClient {
  private proc: ChildProcessWithoutNullStreams | undefined;
  private nextId = 1;
  private readonly pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();

  constructor(private readonly options: ProtoClientOptions = {}) {}

  private findBin(): string {
    const explicit = this.options.bin || process.env.LATCH_BIN;
    if (explicit) return explicit;
    // Dev fallback: the installed product harness (latch SEA binary, kept
    // current by scripts/install.sh from the ~/Desktop/latch repo). The old
    // northlatch-harness checkout path predated the 2026-10-04 identity/auth
    // fixes and served ZCode-branded prompts — do not point back at it.
    return path.join(process.env.HOME || '', '.latch/bin/latch-harness');
  }

  start(): void {
    const bin = this.findBin();
    const isScript = /\.(mjs|cjs|js)$/.test(bin);
    this.proc = spawn(
      isScript ? process.execPath : bin,
      [...(isScript ? [bin] : []), 'app-server'],
      {
        cwd: this.options.cwd,
        env: { ...process.env, ...this.options.env },
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    ) as ChildProcessWithoutNullStreams;
    this.proc.stderr.on('data', (chunk: Buffer) => {
      // Diagnostics channel: boot warnings, provider errors. Surfaced, never fatal.
      const line = chunk.toString().trim();
      if (line) this.options.onNotification?.('stderr', { line });
    });
    const rl = createInterface({ input: this.proc.stdout });
    rl.on('line', (line) => {
      if (!line.trim()) return;
      let msg: WireResponse & WireNotification;
      try {
        msg = JSON.parse(line);
      } catch {
        this.options.onNotification?.('stdout', { line });
        return;
      }
      if (msg.id !== undefined && msg.method !== undefined) {
        // Server→client request (the protocol is bidirectional). The harness
        // asks the host for facts only the host owns; answer with headless
        // defaults — this is exactly what an orchestrator host is for.
        const result = this.answerServerRequest(msg.method);
        const response = { id: msg.id, result };
        this.proc!.stdin.write(JSON.stringify(response) + '\n');
        this.options.onNotification?.(msg.method, msg.params);
        return;
      }
      if (msg.id !== undefined && (msg.result !== undefined || msg.error !== undefined)) {
        const waiter = this.pending.get(String(msg.id));
        if (waiter) {
          this.pending.delete(String(msg.id));
          clearTimeout(waiter.timer);
          if (msg.error) waiter.reject(new Error(`${msg.error.code ?? 'ERR'}: ${msg.error.message}`));
          else waiter.resolve(msg.result);
        }
        return;
      }
      this.options.onNotification?.(msg.method, msg.params);
    });
  }

  /**
   * Server→client requests the orchestrator answers with headless defaults:
   * - session/requestRuntimePreferences — host-owned runtime facts
   *   (schema: zcodeSessionRuntimePreferencesResultSchema)
   */
  private answerServerRequest(method: string): unknown {
    if (method === 'session/requestRuntimePreferences') {
      return {
        nativeSearchEnhancementsEnabled: false,
        memoryEnabled: false,
        askUserQuestionAutoResolutionEnabled: true,
        modelContextBudgetStrategy: 'legacy',
      };
    }
    // Unknown client-directed request: a result (not an error) keeps the
    // session alive; the harness falls back to its own defaults.
    return {};
  }

  request<T = unknown>(method: string, params?: unknown, timeoutMs = this.options.requestTimeoutMs ?? 120_000): Promise<T> {
    if (!this.proc) throw new Error('proto client not started');
    const id = String(this.nextId++);
    const wire: WireRequest = { id, method, ...(params !== undefined ? { params } : {}) };
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`protocol request ${method} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
      this.proc!.stdin.write(JSON.stringify(wire) + '\n');
    });
  }

  notify(method: string, params?: unknown): void {
    if (!this.proc) throw new Error('proto client not started');
    const wire: WireNotification = { method, ...(params !== undefined ? { params } : {}) };
    this.proc.stdin.write(JSON.stringify(wire) + '\n');
  }

  async stop(): Promise<void> {
    if (!this.proc) return;
    for (const [, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(new Error('client stopped'));
    }
    this.pending.clear();
    await new Promise<void>((resolve) => {
      const proc = this.proc!;
      proc.once('exit', () => resolve());
      try { proc.stdin.end(); } catch { /* already closed */ }
      setTimeout(() => { try { proc.kill('SIGKILL'); } catch { /* gone */ } resolve(); }, 3000).unref();
    });
  }
}

/** Boot a session in `cwd` and return the sessionId. */
export async function createSession(
  client: LatchProtoClient,
  cwd: string,
): Promise<string> {
  const result = await client.request<{ sessionId?: string; session?: { id?: string } } | string>('session/create', {
    workspace: { workspacePath: cwd, workspaceKey: 'latch-orchestrator' },
    titleGenerationEnabled: false,
  });
  if (typeof result === 'string') return result;
  return result.sessionId ?? result.session?.id ?? '';
}

// ---- probe -------------------------------------------------------------------

async function probe(): Promise<void> {
  const cwd = process.env.PROBE_CWD || '/tmp/latch-proto-probe';
  const events: string[] = [];
  const client = new LatchProtoClient({
    cwd,
    onNotification: (method, params) => {
      events.push(method);
      const detail = JSON.stringify(params ?? {}).slice(0, 160);
      console.log(`[notif] ${method} ${detail}`);
    },
  });
  client.start();
  try {
    const caps = await client.request('runtime/capabilities', {}, 20000).catch((e: Error) => `(${e.message})`);
    console.log('[probe] runtime/capabilities ->', JSON.stringify(caps).slice(0, 200));
    const createResult = await client.request<Record<string, unknown>>('session/create', {
      workspace: { workspacePath: cwd, workspaceKey: 'latch-orchestrator' },
      titleGenerationEnabled: false,
    });
    console.log('[probe] session/create raw ->', JSON.stringify(createResult).slice(0, 400));
    const sessionId = String(createResult.sessionId ?? (createResult.session as { id?: string } | undefined)?.id
      ?? (JSON.stringify(createResult).match(/sess_[0-9a-f-]+/) ?? [''])[0]);
    if (sessionId) {
      const send = await client.request('session/send', {
        sessionId,
        content: process.env.PROBE_PROMPT || 'Reply with exactly: LATCH PROTO OK',
      }, 90_000);
      console.log('[probe] session/send ->', JSON.stringify(send).slice(0, 300));
      await client.request('session/close', { sessionId }, 10000).catch(() => undefined);
    }
    console.log(`[probe] notifications observed: ${[...new Set(events)].join(', ') || 'none'}`);
    console.log('PROBE-DONE');
  } finally {
    await client.stop();
  }
}

if (process.argv[1] && process.argv[1].endsWith('latch-proto.ts') && process.argv.includes('probe')) {
  probe().catch((e: Error) => {
    console.error('[probe] fatal:', e.message);
    process.exit(1);
  });
}
