/**
 * Store — JSON-file persistence plus the hash-chained audit ledger.
 * Zero database: state.json survives restarts; audit.jsonl is append-only
 * and each record binds the previous record's sha256, so any edit or
 * deletion of history breaks chain verification.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, appendFileSync, writeFileSync, renameSync, fsyncSync, openSync, closeSync } from 'node:fs';
import path from 'node:path';

import { AgentHarness, AuditRecord, OrchestrationTask, PushNotificationItem } from './types';
import { INITIAL_HARNESSES } from '../src/services/storage';

/**
 * Deterministic JSON: every object level sorted by key. The hash binds the
 * FULL nested content — a replacer-array approach would silently drop
 * nested keys and leave `detail` payloads outside the chain.
 */
function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const obj = v as Record<string, unknown>;
  return '{' + Object.keys(obj).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',') + '}';
}

const CANON = stableStringify;

export function sha256(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}

interface PersistedState {
  tasks: OrchestrationTask[];
  harnesses: AgentHarness[];
  notifications: PushNotificationItem[];
  taskCounter: number;
}

export class Store {
  readonly dir: string;
  private statePath: string;
  private auditPath: string;
  private state: PersistedState;
  private auditTailHash = '';
  private auditCount = 0;

  constructor(dir?: string) {
    this.dir = dir || process.env.DATA_DIR || path.join(import.meta.dirname, 'data');
    mkdirSync(this.dir, { recursive: true });
    this.statePath = path.join(this.dir, 'state.json');
    this.auditPath = path.join(this.dir, 'audit.jsonl');
    this.state = this.load();
    this.loadAuditTail();
  }

  private load(): PersistedState {
    const fresh: PersistedState = {
      tasks: [],
      harnesses: structuredClone(INITIAL_HARNESSES),
      notifications: [],
      taskCounter: 9400,
    };
    if (!existsSync(this.statePath)) return fresh;
    try {
      const parsed = JSON.parse(readFileSync(this.statePath, 'utf8')) as Partial<PersistedState>;
      return { ...fresh, ...parsed };
    } catch {
      return fresh; // corrupt state file: start clean rather than crash the cluster
    }
  }

  private persist(): void {
    // Atomic snapshot: write to a sibling temp file, fsync, then rename over
    // state.json — a crash mid-write can never leave a torn state file (the
    // old-integrity guarantee the JSONL audit already has by being append-only).
    const tmp = this.statePath + '.tmp';
    const fd = openSync(tmp, 'w');
    try {
      writeFileSync(fd, JSON.stringify(this.state, null, 2));
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmp, this.statePath);
  }

  private loadAuditTail(): void {
    if (!existsSync(this.auditPath)) return;
    const lines = readFileSync(this.auditPath, 'utf8').split('\n').filter(Boolean);
    this.auditCount = lines.length;
    try {
      const last = JSON.parse(lines[lines.length - 1]) as AuditRecord;
      this.auditTailHash = last.hash;
    } catch {
      this.auditTailHash = '';
    }
  }

  // ---- tasks -------------------------------------------------------------

  get tasks(): OrchestrationTask[] {
    return this.state.tasks;
  }

  task(id: string): OrchestrationTask | undefined {
    return this.state.tasks.find((t) => t.id === id);
  }

  saveTask(task: OrchestrationTask): void {
    task.updatedAt = new Date().toISOString();
    const i = this.state.tasks.findIndex((t) => t.id === task.id);
    if (i >= 0) this.state.tasks[i] = task;
    else this.state.tasks.unshift(task);
    this.persist();
  }

  nextTaskId(): string {
    this.state.taskCounter += 1;
    const id = `TSK-${this.state.taskCounter}`;
    this.persist();
    return id;
  }

  // ---- harnesses -----------------------------------------------------------

  get harnesses(): AgentHarness[] {
    return this.state.harnesses;
  }

  harness(id: string): AgentHarness | undefined {
    return this.state.harnesses.find((h) => h.id === id);
  }

  saveHarnesses(): void {
    this.persist();
  }

  // ---- notifications -------------------------------------------------------

  get notifications(): PushNotificationItem[] {
    return this.state.notifications;
  }

  pushNotification(n: Omit<PushNotificationItem, 'id' | 'timestamp' | 'isRead'>): PushNotificationItem {
    const item: PushNotificationItem = {
      ...n,
      id: 'notif-' + Math.random().toString(36).slice(2, 10),
      timestamp: new Date().toISOString(),
      isRead: false,
    };
    this.state.notifications.unshift(item);
    if (this.state.notifications.length > 200) this.state.notifications.length = 200;
    this.persist();
    return item;
  }

  markNotificationsRead(ids?: string[]): number {
    let n = 0;
    for (const item of this.state.notifications) {
      if (!ids || ids.includes(item.id)) {
        if (!item.isRead) {
          item.isRead = true;
          n += 1;
        }
      }
    }
    this.persist();
    return n;
  }

  // ---- audit ledger ----------------------------------------------------------

  audit(kind: AuditRecord['kind'], ref: string, detail?: Record<string, unknown>, actor = 'api'): AuditRecord {
    const record: AuditRecord = {
      seq: this.auditCount + 1,
      ts: new Date().toISOString(),
      kind,
      actor,
      ref,
      detail: detail ?? {},
      prevHash: this.auditTailHash,
      hash: '',
    };
    record.hash = sha256(CANON({ ...record, hash: null }));
    appendFileSync(this.auditPath, JSON.stringify(record) + '\n');
    this.auditTailHash = record.hash;
    this.auditCount += 1;
    return record;
  }

  auditRecords(limit = 200): AuditRecord[] {
    if (!existsSync(this.auditPath)) return [];
    const lines = readFileSync(this.auditPath, 'utf8').split('\n').filter(Boolean);
    return lines.slice(-limit).map((l) => JSON.parse(l) as AuditRecord);
  }

  /** Verify the whole chain; returns [ok, records]. Tamper check for free. */
  verifyAudit(): [boolean, number] {
    if (!existsSync(this.auditPath)) return [true, 0];
    const lines = readFileSync(this.auditPath, 'utf8').split('\n').filter(Boolean);
    let prev = '';
    for (const line of lines) {
      const r = JSON.parse(line) as AuditRecord;
      const expected = sha256(CANON({ ...r, detail: r.detail ?? {}, hash: null }));
      if (r.prevHash !== prev || r.hash !== expected) return [false, lines.length];
      prev = r.hash;
    }
    return [true, lines.length];
  }
}
