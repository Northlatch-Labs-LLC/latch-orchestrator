/**
 * HarnessApiService — the seam between the mobile UI and the Latch
 * Orchestrator control plane.
 *
 * Two modes, same interface:
 *  • connected (cluster reachable, demo mode off) — actions hit the real
 *    orchestrator REST API; the SSE stream converges local state; offline
 *    actions replay through POST /sync.
 *  • demo / offline — the original self-contained simulation: localStorage
 *    state machine with optimistic updates, so the product is fully
 *    explorable with zero infrastructure.
 */
import { LogEntry, OrchestrationTask, PendingAction, TaskStatus } from '../types';
import { NotificationService } from './notifications';
import { StorageService } from './storage';
import { OrchestratorClient, StreamHandlers } from './orchestrator';

export class HarnessApiService {
  // ------------------------------------------------------------------
  // realtime (used by App on mount)
  // ------------------------------------------------------------------

  static connectRealtime(handlers: StreamHandlers): () => void {
    return OrchestratorClient.connectRealtime(handlers);
  }

  /**
   * Sync all pending offline actions to the cluster (POST /sync when
   * connected; local replay in demo mode).
   */
  static async syncPendingActions(): Promise<{ syncedCount: number; errors: string[] }> {
    const actions = StorageService.getPendingActions();
    if (actions.length === 0) {
      return { syncedCount: 0, errors: [] };
    }

    if (await OrchestratorClient.probe()) {
      const errors: string[] = [];
      let syncedCount = 0;
      try {
        const res = await OrchestratorClient.post<{ applied: number; results: { index: number; ok: boolean; error?: string }[] }>(
          '/sync',
          { actions }
        );
        syncedCount = res.applied;
        for (const r of res.results) {
          if (!r.ok) errors.push(`Action ${actions[r.index]?.type} failed: ${r.error || 'rejected'}`);
        }
        // Converge local state from the cluster.
        const [tasks, notifications] = await Promise.all([
          OrchestratorClient.get<OrchestrationTask[]>('/tasks'),
          OrchestratorClient.get<unknown[]>('/notifications').catch(() => null),
        ]);
        StorageService.saveTasks(tasks);
        if (notifications) StorageService.saveNotifications(notifications as never);
        StorageService.clearPendingActions();
      } catch (err) {
        errors.push(`Sync failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (syncedCount > 0) {
        NotificationService.sendPush(
          'Offline Sync Completed',
          `Successfully synchronized ${syncedCount} queued action(s) with the orchestrator cluster.`,
          'success'
        );
      }
      return { syncedCount, errors };
    }

    return this.replayActionsLocally(actions);
  }

  /** Legacy local replay (demo / cluster unreachable). */
  private static async replayActionsLocally(actions: PendingAction[]): Promise<{ syncedCount: number; errors: string[] }> {
    let syncedCount = 0;
    const errors: string[] = [];

    for (const action of [...actions]) {
      try {
        await this.executeAction(action);
        StorageService.removePendingAction(action.id);
        syncedCount++;
      } catch (err: unknown) {
        errors.push(`Action ${action.type} failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // Mark all tasks as synced
    const tasks = StorageService.getTasks();
    const updatedTasks = tasks.map(t => ({ ...t, isSynced: true }));
    StorageService.saveTasks(updatedTasks);

    if (syncedCount > 0) {
      NotificationService.sendPush(
        'Offline Sync Completed',
        `Successfully synchronized ${syncedCount} queued action(s) with xLaunch cluster.`,
        'success'
      );
    }

    return { syncedCount, errors };
  }

  private static async executeAction(action: PendingAction): Promise<void> {
    const tasks = StorageService.getTasks();

    switch (action.type) {
      case 'create_task': {
        const newTask = action.payload as unknown as OrchestrationTask;
        const exists = tasks.some(t => t.id === newTask.id);
        if (!exists) {
          tasks.unshift({ ...newTask, isSynced: true, isOfflineCreated: false });
          StorageService.saveTasks(tasks);
        }
        break;
      }
      case 'approve_step': {
        const { taskId, stepId } = action.payload as { taskId: string; stepId: string };
        const task = tasks.find(t => t.id === taskId);
        if (task) {
          const step = task.steps.find(s => s.id === stepId);
          if (step) {
            step.status = 'completed';
          }
          task.status = 'running';
          task.criticalApproval = undefined;
          task.progress = Math.min(100, task.progress + 20);
          task.logs.push({
            id: 'log-' + Date.now(),
            timestamp: new Date().toLocaleTimeString(),
            level: 'human',
            source: 'mobile_biometric_auth',
            message: 'Human-in-the-loop approved via biometric passkey.',
          });
          StorageService.saveTasks(tasks);
        }
        break;
      }
      case 'reject_step': {
        const { taskId, stepId } = action.payload as { taskId: string; stepId: string };
        const task = tasks.find(t => t.id === taskId);
        if (task) {
          const step = task.steps.find(s => s.id === stepId);
          if (step) {
            step.status = 'failed';
          }
          task.status = 'failed';
          task.criticalApproval = undefined;
          task.logs.push({
            id: 'log-' + Date.now(),
            timestamp: new Date().toLocaleTimeString(),
            level: 'human',
            source: 'mobile_auth',
            message: 'Action rejected by operator.',
          });
          StorageService.saveTasks(tasks);
        }
        break;
      }
      case 'pause_task': {
        const { taskId } = action.payload as { taskId: string };
        const task = tasks.find(t => t.id === taskId);
        if (task) {
          task.status = 'paused';
          StorageService.saveTasks(tasks);
        }
        break;
      }
      case 'resume_task': {
        const { taskId } = action.payload as { taskId: string };
        const task = tasks.find(t => t.id === taskId);
        if (task) {
          task.status = 'running';
          StorageService.saveTasks(tasks);
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------------
  // launch
  // ------------------------------------------------------------------

  /**
   * Launch new task orchestration. Local task first (offline-first, instant
   * UI), then the cluster adopts it — same task id on both sides.
   */
  static async launchTask(params: {
    title: string;
    prompt: string;
    objective: string;
    priority: OrchestrationTask['priority'];
    harnessType: OrchestrationTask['harnessType'];
    isOnline: boolean;
  }): Promise<OrchestrationTask> {
    const local = this.buildLocalTask(params);

    if (params.isOnline && OrchestratorClient.connected) {
      try {
        const server = await OrchestratorClient.post<OrchestrationTask>('/tasks', {
          title: params.title,
          prompt: params.prompt,
          objective: params.objective,
          priority: params.priority,
          harnessType: params.harnessType,
        });
        // Replace the local copy with the cluster's authoritative record.
        const tasks = StorageService.getTasks().filter(t => t.id !== local.id);
        tasks.unshift(server);
        StorageService.saveTasks(tasks);
        return server;
      } catch {
        // Cluster call failed — keep the local copy and queue it for sync.
        StorageService.queueAction({
          type: 'create_task',
          payload: local as unknown as Record<string, unknown>,
        });
        return local;
      }
    }

    const tasks = StorageService.getTasks();
    tasks.unshift(local);
    StorageService.saveTasks(tasks);

    if (!params.isOnline) {
      StorageService.queueAction({
        type: 'create_task',
        payload: local as unknown as Record<string, unknown>,
      });
    }

    NotificationService.sendPush(
      'Work Orchestration Launched',
      `[${local.id}] ${local.title} is now executing in ${params.harnessType} harness.`,
      'info',
      { taskId: local.id }
    );

    return local;
  }

  private static buildLocalTask(params: {
    title: string; prompt: string; objective: string;
    priority: OrchestrationTask['priority']; harnessType: OrchestrationTask['harnessType'];
    isOnline: boolean;
  }): OrchestrationTask {
    const id = `TSK-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();

    const agentNames: Record<OrchestrationTask['harnessType'], string> = {
      browser: 'Browser Agent (Chromium Core)',
      container: 'MicroVM Sandbox Worker',
      code: 'Claude Code Agent Engine',
      api: 'API Webhook Ingress Daemon',
      swarm: 'Multi-Agent Swarm Lead',
    };

    const initialSteps = [
      {
        id: 'step-init',
        title: `Initialize isolated ${params.harnessType} harness sandbox`,
        status: 'in_progress' as const,
        harnessType: params.harnessType,
        startedAt: now,
      },
      {
        id: 'step-plan',
        title: 'Synthesize plan and inspect execution AST / DOM context',
        status: 'pending' as const,
        harnessType: params.harnessType,
      },
      {
        id: 'step-exec',
        title: 'Execute automated tool calls and verify assertions',
        status: 'pending' as const,
        harnessType: params.harnessType,
      },
      {
        id: 'step-verify',
        title: 'Synthesize diff artifacts and emit telemetry',
        status: 'pending' as const,
        harnessType: params.harnessType,
      },
    ];

    const initialLogs: LogEntry[] = [
      {
        id: 'log-init',
        timestamp: new Date().toLocaleTimeString(),
        level: 'info',
        source: 'orchestrator',
        message: `Task queued on mobile device [Priority ${params.priority.toUpperCase()}]`,
      },
      {
        id: 'log-harness',
        timestamp: new Date().toLocaleTimeString(),
        level: 'tool',
        source: `${params.harnessType}_harness`,
        message: `Attaching worker: ${agentNames[params.harnessType]}...`,
      },
    ];

    return {
      id,
      title: params.title,
      prompt: params.prompt,
      objective: params.objective,
      priority: params.priority,
      status: 'running',
      harnessType: params.harnessType,
      assignedAgent: agentNames[params.harnessType],
      createdAt: now,
      updatedAt: now,
      progress: 15,
      steps: initialSteps,
      logs: initialLogs,
      isSynced: params.isOnline,
      isOfflineCreated: !params.isOnline,
    };
  }

  // ------------------------------------------------------------------
  // approvals
  // ------------------------------------------------------------------

  /**
   * Approve critical step. Connected → POST /tasks/:id/approve (the cluster
   * unblocks the worker). Demo → the legacy simulated completion.
   */
  static async approveStep(taskId: string, stepId: string, isOnline: boolean): Promise<void> {
    const tasks = StorageService.getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    if (isOnline && OrchestratorClient.connected) {
      try {
        await OrchestratorClient.post(`/tasks/${taskId}/approve`, { stepId });
      } catch {
        // Offline race: queue for replay when the cluster is back.
        StorageService.queueAction({ type: 'approve_step', payload: { taskId, stepId } });
      }
      this.applyLocalApproval(task, stepId);
      StorageService.saveTasks(tasks);
      return;
    }

    if (!isOnline) {
      this.applyLocalApproval(task, stepId);
      task.isSynced = false;
      StorageService.queueAction({ type: 'approve_step', payload: { taskId, stepId } });
      StorageService.saveTasks(tasks);
      return;
    }

    // Demo mode (online but no cluster): optimistic + simulated completion.
    this.applyLocalApproval(task, stepId);
    task.progress = Math.min(95, task.progress + 20);
    task.logs.push({
      id: 'log-' + Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      level: 'human',
      source: 'biometric_guard',
      message: 'Human-in-the-loop authorization granted. Executing sensitive command...',
    });
    task.logs.push({
      id: 'log-next-' + Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      level: 'tool',
      source: 'container_harness',
      message: '$ git push origin main && deploy --env=production [Success: Build #2891 dispatched]',
    });
    StorageService.saveTasks(tasks);

    // Mark final step completed after simulated delay
    setTimeout(() => {
      const currentTasks = StorageService.getTasks();
      const curr = currentTasks.find(t => t.id === taskId);
      if (curr) {
        curr.progress = 100;
        curr.status = 'completed';
        curr.steps.forEach(s => {
          if (s.status === 'pending' || s.status === 'in_progress') s.status = 'completed';
        });
        curr.logs.push({
          id: 'log-done-' + Date.now(),
          timestamp: new Date().toLocaleTimeString(),
          level: 'info',
          source: 'orchestrator',
          message: 'Canary rollout verified: 0 errors detected. Task successfully completed.',
        });
        StorageService.saveTasks(currentTasks);

        NotificationService.sendPush(
          'Production Deployment Succeeded',
          `Hotfix ${taskId} deployed and verified in production without regressions.`,
          'success',
          { taskId }
        );
      }
    }, 2500);
  }

  private static applyLocalApproval(task: OrchestrationTask, stepId: string): void {
    task.status = 'running';
    const step = task.steps.find(s => s.id === stepId);
    if (step) step.status = 'completed';
    task.criticalApproval = undefined;
  }

  /**
   * Reject critical step. Connected → POST /tasks/:id/reject (the cluster
   * aborts the worker safely).
   */
  static async rejectStep(taskId: string, stepId: string, isOnline: boolean): Promise<void> {
    const tasks = StorageService.getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    task.status = 'failed';
    const step = task.steps.find(s => s.id === stepId);
    if (step) step.status = 'failed';
    task.criticalApproval = undefined;
    task.logs.push({
      id: 'log-' + Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      level: 'human',
      source: 'operator_decision',
      message: 'Step rejected by operator. Task aborted safely to prevent production impact.',
    });

    if (isOnline && OrchestratorClient.connected) {
      StorageService.saveTasks(tasks);
      try {
        await OrchestratorClient.post(`/tasks/${taskId}/reject`, { stepId });
      } catch {
        StorageService.queueAction({ type: 'reject_step', payload: { taskId, stepId } });
      }
    } else {
      if (!isOnline) {
        task.isSynced = false;
        StorageService.queueAction({ type: 'reject_step', payload: { taskId, stepId } });
      }
      StorageService.saveTasks(tasks);
    }

    NotificationService.sendPush(
      'Action Aborted by User',
      `Critical step for ${taskId} was rejected. Sandbox halted.`,
      'warning',
      { taskId }
    );
  }

  // ------------------------------------------------------------------
  // pause / resume
  // ------------------------------------------------------------------

  /** Toggle task status (Pause / Resume) — mirrored to the cluster when connected. */
  static toggleTaskPause(taskId: string, isOnline: boolean): TaskStatus {
    const tasks = StorageService.getTasks();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return 'running';

    const newStatus: TaskStatus = task.status === 'paused' ? 'running' : 'paused';
    task.status = newStatus;
    task.logs.push({
      id: 'log-' + Date.now(),
      timestamp: new Date().toLocaleTimeString(),
      level: 'info',
      source: 'operator_control',
      message: `Task ${newStatus === 'paused' ? 'paused' : 'resumed'} from mobile harness.`,
    });

    if (isOnline && OrchestratorClient.connected) {
      StorageService.saveTasks(tasks);
      const path = newStatus === 'paused' ? 'pause' : 'resume';
      OrchestratorClient.post(`/tasks/${taskId}/${path}`).catch(() => {
        StorageService.queueAction({
          type: newStatus === 'paused' ? 'pause_task' : 'resume_task',
          payload: { taskId },
        });
      });
      return newStatus;
    }

    if (!isOnline) {
      task.isSynced = false;
      StorageService.queueAction({
        type: newStatus === 'paused' ? 'pause_task' : 'resume_task',
        payload: { taskId },
      });
    }

    StorageService.saveTasks(tasks);
    return newStatus;
  }
}
