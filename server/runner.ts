/**
 * TaskRunner — drives one orchestration task through its executor.
 *
 * Owns the step machine (pending → in_progress → completed/failed/
 * requires_approval), the critical-approval gate (the biometric sign-off
 * from the mobile app resolves it), pause/resume, cancellation, and crash
 * recovery (tasks found running/queued at boot are re-queued — append-only
 * state means replay is resume).
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import { OrchestrationTask, TaskExecutor, TaskRunContext } from './types';
import { Store } from './store';

type Resolve<T> = (v: T) => void;

export class TaskRunner {
  /** Active runners by task id — the control plane's handle into live tasks. */
  private static active = new Map<string, TaskRunner>();

  static get(taskId: string): TaskRunner | undefined {
    return TaskRunner.active.get(taskId);
  }

  /** Re-queue tasks that were mid-flight when the server last died. */
  static recover(store: Store, getExecutor: (task: OrchestrationTask) => TaskExecutor): void {
    for (const task of store.tasks) {
      if (task.status === 'running' || task.status === 'queued' || task.status === 'waiting_approval') {
        // A parked approval cannot survive a restart (the deferred is gone):
        // the pending step goes back to in_progress and the executor decides
        // whether to re-request the gate.
        if (task.status === 'waiting_approval') {
          task.status = 'running';
          task.criticalApproval = undefined;
          const step = task.steps.find((s) => s.status === 'requires_approval');
          if (step) step.status = 'in_progress';
          store.saveTask(task);
        }
        TaskRunner.spawn(store, task, getExecutor(task)).start();
      }
    }
  }

  private store: Store;
  private task: OrchestrationTask;
  private executor: TaskExecutor;
  private abort = new AbortController();
  private paused!: Promise<boolean>;
  private pausedResolve!: Resolve<boolean>;
  private approvalWaiter: { stepId: string; resolve: Resolve<boolean> } | null = null;

  private constructor(store: Store, task: OrchestrationTask, executor: TaskExecutor) {
    this.store = store;
    this.task = task;
    this.executor = executor;
    this.paused = new Promise<boolean>((res) => (this.pausedResolve = res));
    mkdirSync(path.join(store.dir, 'workspaces', task.id), { recursive: true });
  }

  static spawn(store: Store, task: OrchestrationTask, executor: TaskExecutor): TaskRunner {
    const runner = new TaskRunner(store, task, executor);
    TaskRunner.active.set(task.id, runner);
    return runner;
  }

  start(): void {
    this.run().catch(() => {}); // run() handles its own terminal states
  }

  private async run(): Promise<void> {
    const task = this.task;
    try {
      if (task.status === 'queued') this.patch({ status: 'running' });
      const ctx = this.makeContext();
      await this.executor.run(ctx);
      this.finish('completed', 100);
      this.store.audit('task_complete', task.id, { executor: this.executor.name }, 'system');
      this.emitNotification(
        'Workflow Succeeded',
        `${task.id} ${task.title} completed (100%).`,
        'success'
      );
    } catch (err) {
      const cancelled = this.abort.signal.aborted;
      const rejected = err instanceof ApprovalRejectedError;
      const message = cancelled
        ? 'Task cancelled by operator. Sandbox torn down.'
        : rejected
          ? (err as ApprovalRejectedError).message
          : `Worker error: ${err instanceof Error ? err.message : String(err)}`;
      this.log(cancelled ? 'warn' : 'error', 'orchestrator', message);
      this.failStep();
      this.finish('failed', undefined, message);
      this.store.audit('task_fail', task.id, { reason: message }, 'system');
      this.emitNotification(
        cancelled ? 'Task Cancelled' : rejected ? 'Action Aborted by User' : 'Task Failed',
        `${task.id}: ${message}`,
        'warning'
      );
    } finally {
      TaskRunner.active.delete(this.task.id);
    }
  }

  // ---- control-plane operations (called by the HTTP routes) ----------------

  approve(stepId: string): boolean {
    if (this.approvalWaiter?.stepId === stepId) {
      const { resolve } = this.approvalWaiter;
      this.approvalWaiter = null;
      resolve(true);
      return true;
    }
    return false;
  }

  reject(stepId: string): boolean {
    if (this.approvalWaiter?.stepId === stepId) {
      const { resolve } = this.approvalWaiter;
      this.approvalWaiter = null;
      resolve(false);
      return true;
    }
    return false;
  }

  pause(): boolean {
    if (this.task.status !== 'running') return false;
    this.patch({ status: 'paused' });
    return true;
  }

  resume(): boolean {
    if (this.task.status !== 'paused') return false;
    this.patch({ status: 'running' });
    this.pausedResolve(true);
    return true;
  }

  cancel(): boolean {
    if (['completed', 'failed'].includes(this.task.status)) return false;
    if (this.task.status === 'paused') {
      this.abort.abort();
      this.pausedResolve(false);
    } else {
      this.abort.abort();
    }
    if (this.approvalWaiter) {
      const { resolve } = this.approvalWaiter;
      this.approvalWaiter = null;
      resolve(false);
    }
    return true;
  }

  // ---- TaskRunContext --------------------------------------------------------

  private makeContext(): TaskRunContext {
    return {
      task: this.task,
      workspace: path.join(this.store.dir, 'workspaces', this.task.id),
      signal: this.abort.signal,
      log: (level, source, message, payload) => this.log(level, source, message, payload),
      patch: (update) => this.patch(update),
      stepDone: (stepId, duration, details) => {
        const step = this.task.steps.find((s) => s.id === stepId);
        if (step) {
          step.status = 'completed';
          if (duration) step.duration = duration;
          if (details) step.details = details;
        }
        this.store.saveTask(this.task);
        this.broadcast();
      },
      requestApproval: (approval, stepId) => this.gate(approval, stepId),
      waitWhilePaused: () => this.waitWhilePaused(),
    };
  }

  /** Park the task at a critical approval gate; resolves with the operator's answer. */
  private gate(
    approval: NonNullable<OrchestrationTask['criticalApproval']>,
    stepId: string
  ): Promise<boolean> {
    const step = this.task.steps.find((s) => s.id === stepId);
    if (step) step.status = 'requires_approval';
    this.patch({
      status: 'waiting_approval',
      criticalApproval: { ...approval, requestedAt: new Date().toISOString() },
    });
    this.log('warn', 'security_gate', `CRITICAL GATE: ${approval.action} requires human authorization.`);
    this.emitNotification(
      '🚨 CRITICAL APPROVAL NEEDED',
      `Task ${this.task.id} requires biometric sign-off: ${approval.action}.`,
      'critical',
      true
    );
    this.store.audit('approval_requested', this.task.id, { gate: approval.id }, 'system');
    return new Promise<boolean>((resolve) => {
      this.approvalWaiter = { stepId, resolve };
    });
  }

  private waitWhilePaused(): Promise<boolean> {
    if (this.task.status !== 'paused') return Promise.resolve(true);
    return this.paused;
  }

  // ---- shared mutations -------------------------------------------------------

  private patch(update: Partial<OrchestrationTask>): void {
    Object.assign(this.task, update);
    this.store.saveTask(this.task);
    this.broadcast();
  }

  private log(
    level: OrchestrationTask['logs'][number]['level'],
    source: string,
    message: string,
    payload?: Record<string, unknown>
  ): void {
    this.task.logs.push({
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toLocaleTimeString(),
      level,
      source,
      message,
      ...(payload ? { payload } : {}),
    });
    if (this.task.logs.length > 500) this.task.logs.splice(0, this.task.logs.length - 500);
    this.store.saveTask(this.task);
    this.broadcast();
  }

  private failStep(): void {
    const step = this.task.steps.find((s) => s.status === 'in_progress' || s.status === 'requires_approval');
    if (step) step.status = 'failed';
  }

  private finish(status: 'completed' | 'failed', progress?: number, failureMessage?: string): void {
    const update: Partial<OrchestrationTask> = {
      status,
      criticalApproval: undefined,
      ...(progress !== undefined ? { progress } : {}),
    };
    if (status === 'completed') {
      for (const s of this.task.steps) {
        if (s.status !== 'failed') s.status = 'completed';
      }
    }
    this.patch(update);
    if (failureMessage) this.task.logs.push({
      id: 'log-final-' + Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      level: 'error',
      source: 'orchestrator',
      message: failureMessage,
    });
    this.store.saveTask(this.task);
    this.broadcast();
  }

  private emitNotification(
    title: string,
    body: string,
    severity: 'critical' | 'warning' | 'info' | 'success',
    requiresBiometric = false
  ): void {
    this.store.pushNotification({ title, body, severity, taskId: this.task.id, requiresBiometric });
    this.broadcast('notifications');
  }

  private broadcast(event = 'tasks'): void {
    TaskRunner.emitter?.(event, this.task.id);
  }

  /** Wired by the server so runners can trigger SSE pushes without owning sockets. */
  static emitter: ((event: string, ref: string) => void) | null = null;
}

export class ApprovalRejectedError extends Error {
  constructor(stepTitle: string) {
    super(`Step rejected by operator. Task aborted safely to prevent production impact. (${stepTitle})`);
    this.name = 'ApprovalRejectedError';
  }
}
