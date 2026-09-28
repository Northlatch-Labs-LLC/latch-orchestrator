/**
 * Server-side domain types. The orchestration contract is imported directly
 * from the app's src/types — one source of truth, no drift between the
 * control plane and the mobile client.
 */
import type { AgentHarness, HarnessType, LogEntry, OrchestrationTask, PendingAction, PushNotificationItem } from '../src/types';

export type { AgentHarness, HarnessType, LogEntry, OrchestrationTask, PendingAction, PushNotificationItem };

/** One hash-chained audit record (tamper-evident: hash binds prevHash). */
export interface AuditRecord {
  seq: number;
  ts: string;
  kind:
    | 'server_start'
    | 'task_create'
    | 'task_pause'
    | 'task_resume'
    | 'task_cancel'
    | 'approval_requested'
    | 'approval_granted'
    | 'approval_rejected'
    | 'harness_restart'
    | 'sync'
    | 'task_complete'
    | 'task_fail';
  actor: string; // 'api' | 'sync' | 'system'
  ref: string; // task id / harness id / batch id
  detail?: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

/** Signature every executor implements: drive one task to completion. */
export interface TaskRunContext {
  task: OrchestrationTask;
  /** Append a log entry to the task (persisted + pushed to clients). */
  log(level: LogEntry['level'], source: string, message: string, payload?: Record<string, unknown>): void;
  /** Patch task fields, persist, and broadcast to connected clients. */
  patch(update: Partial<OrchestrationTask>): void;
  /** Advance the step machine: mark step done, start the next, update progress. */
  stepDone(stepId: string, duration?: string, details?: string): void;
  /** Park the task at a critical approval gate and wait for the operator. */
  requestApproval(approval: NonNullable<OrchestrationTask['criticalApproval']>, stepId: string): Promise<boolean>;
  /** Resolve when the operator resumes a paused task; false if cancelled. */
  waitWhilePaused(): Promise<boolean>;
  /** Scratch workspace dir for this task (server/data/workspaces/<taskId>). */
  workspace: string;
  signal: AbortSignal;
}

export interface TaskExecutor {
  readonly name: string;
  run(ctx: TaskRunContext): Promise<void>;
}
