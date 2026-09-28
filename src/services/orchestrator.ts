/**
 * OrchestratorClient — REST + SSE client for the Latch Orchestrator control
 * plane (server/index.ts). Offline-first: every call is fire-and-forget with
 * graceful failure; the local task store remains the source of truth for the
 * UI, and the cluster converges it via the sync API and SSE broadcasts.
 */
import { AgentHarness, HarnessClusterConfig, OrchestrationTask, PendingAction, PushNotificationItem } from '../types';
import { StorageService } from './storage';

export interface StreamHandlers {
  onTasks?: (tasks: OrchestrationTask[]) => void;
  onNotifications?: (items: PushNotificationItem[]) => void;
  onHarnesses?: (items: AgentHarness[]) => void;
  onStatus?: (status: HarnessClusterConfig['status']) => void;
}

export class OrchestratorClient {
  private static es: EventSource | null = null;
  private static reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  static get connected(): boolean {
    const cfg = StorageService.getClusterConfig();
    return !cfg.isDemoMode;
  }

  private static url(path: string, query?: Record<string, string>): string {
    const base = StorageService.getClusterConfig().endpoint.replace(/\/+$/, '');
    const qs = query ? '?' + new URLSearchParams(query).toString() : '';
    return `${base}${path}${qs}`;
  }

  private static headers(): Record<string, string> {
    const h: Record<string, string> = { 'content-type': 'application/json' };
    const key = StorageService.getClusterConfig().apiKey;
    if (key) h.authorization = `Bearer ${key}`;
    return h;
  }

  /** Quick reachability probe against /cluster (1.5s budget, like the app banner). */
  static async probe(timeoutMs = 1500): Promise<boolean> {
    if (!this.connected) return false;
    try {
      const res = await fetch(this.url('/cluster'), {
        headers: this.headers(),
        signal: AbortSignal.timeout(timeoutMs),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  static async get<T>(path: string): Promise<T> {
    const res = await fetch(this.url(path), { headers: this.headers() });
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return res.json() as Promise<T>;
  }

  static async post<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(this.url(path), {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body ?? {}),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(`POST ${path} → ${res.status} ${(detail as { error?: string }).error || ''}`.trim());
    }
    return res.json() as Promise<T>;
  }

  /**
   * Subscribe to the cluster's SSE stream. Returns a dispose function.
   * Reconnects with backoff; reports status transitions via onStatus.
   */
  static connectRealtime(handlers: StreamHandlers): () => void {
    let disposed = false;

    const open = async () => {
      if (disposed) return;
      const ok = await this.probe();
      if (disposed) return;
      handlers.onStatus?.(ok ? 'connected' : 'offline');
      if (!ok) {
        this.reconnectTimer = setTimeout(open, 8000); // demo/offline: retry quietly
        return;
      }
      const key = StorageService.getClusterConfig().apiKey;
      const es = new EventSource(this.url('/stream', key ? { api_key: key } : {}));
      this.es = es;
      const apply = (e: MessageEvent) => {
        try {
          return JSON.parse(e.data);
        } catch {
          return null;
        }
      };
      es.addEventListener('tasks', (e) => {
        const tasks = apply(e) as OrchestrationTask[];
        if (Array.isArray(tasks)) {
          StorageService.saveTasks(tasks);
          handlers.onTasks?.(tasks);
        }
      });
      es.addEventListener('notifications', (e) => {
        const items = apply(e) as PushNotificationItem[];
        if (Array.isArray(items)) {
          StorageService.saveNotifications(items);
          handlers.onNotifications?.(items);
        }
      });
      es.addEventListener('harnesses', (e) => {
        const items = apply(e) as AgentHarness[];
        if (Array.isArray(items)) handlers.onHarnesses?.(items);
      });
      es.onerror = () => {
        es.close();
        this.es = null;
        if (disposed) return;
        handlers.onStatus?.('reconnecting');
        this.reconnectTimer = setTimeout(open, 5000);
      };
    };

    void open();
    return () => {
      disposed = true;
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.es?.close();
      this.es = null;
    };
  }
}
